import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { SubjectError } from '../shared/subjects.mjs';

const loopback = '127.0.0.1';
const subjectsPath = '/api/materias';
const maxBodyBytes = 16 * 1024;
const secureHeaders = {
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store'
};

const documents = new Map([
  ['/docs/', ['docs.html', 'text/html; charset=utf-8']],
  ['/docs/init.js', ['swagger-init.js', 'text/javascript; charset=utf-8']],
  ['/docs/swagger-ui.css', ['vendor/swagger-ui/swagger-ui.css', 'text/css; charset=utf-8']],
  ['/docs/swagger-ui-bundle.js', ['vendor/swagger-ui/swagger-ui-bundle.js', 'text/javascript; charset=utf-8']],
  ['/docs/swagger-ui-bundle.js.LICENSE.txt', ['vendor/swagger-ui/swagger-ui-bundle.js.LICENSE.txt', 'text/plain; charset=utf-8']],
  ['/openapi.json', ['openapi.json', 'application/json; charset=utf-8']]
]);

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function json(response, status, body, headers = {}) {
  response.writeHead(status, { ...secureHeaders, 'Content-Type': 'application/json; charset=utf-8', ...headers });
  response.end(JSON.stringify(body));
}

async function subjectInput(request) {
  if (request.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new RequestError(415, 'Use Content-Type: application/json.');
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > maxBodyBytes) {
      request.resume();
      throw new RequestError(413, 'O corpo da requisição excede 16 KiB.');
    }
    chunks.push(chunk);
  }

  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new RequestError(400, 'JSON inválido.');
  }
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).some(key => !['name', 'color', 'goal'].includes(key))) {
    throw new RequestError(400, 'Envie um objeto com nome, cor e meta nos campos name, color e goal.');
  }
  const { name, color, goal } = body;
  return { name, color, goal };
}

async function routeSubjects(request, response, pathname, engine, onChange) {
  const match = /^\/api\/materias(?:\/([^/]+))?$/.exec(pathname);
  if (!match) throw new RequestError(404, 'Rota não encontrada.');
  let id;
  try { id = match[1] && decodeURIComponent(match[1]); }
  catch { throw new RequestError(400, 'Identificador inválido.'); }
  const allowed = id ? ['GET', 'PUT', 'DELETE'] : ['GET', 'POST'];
  if (!allowed.includes(request.method)) {
    return json(response, 405, { erro: 'Método não permitido.' }, { Allow: allowed.join(', ') });
  }

  switch (request.method) {
    case 'GET':
      return json(response, 200, id ? engine.subject(id) : engine.state.subjects);
    case 'POST': {
      const input = await subjectInput(request);
      const result = engine.run('subject.save', input);
      const subject = result.subjects.at(-1);
      onChange();
      return json(response, 201, subject, { Location: `${subjectsPath}/${encodeURIComponent(subject.id)}` });
    }
    case 'PUT': {
      const input = await subjectInput(request);
      engine.run('subject.save', { ...input, id });
      onChange();
      return json(response, 200, engine.subject(id));
    }
    case 'DELETE':
      engine.run('subject.delete', { id });
      onChange();
      response.writeHead(204, secureHeaders);
      response.end();
  }
}

export function createApiServer({ engine, authority: boundAuthority, onChange = () => {}, onError = console.error }) {
  async function handle(request, response) {
    // Loopback plus Host and Origin checks keep browser requests on the local Swagger page.
    const authority = boundAuthority ?? `${loopback}:${server.address().port}`;
    if (request.headers.host !== authority ||
        (request.headers.origin && request.headers.origin !== `http://${authority}`)) {
      throw new RequestError(403, 'A API aceita somente o endereço local publicado pelo Studyblocks.');
    }
    if (!request.url?.startsWith('/') || request.url.startsWith('//')) throw new RequestError(400, 'URL inválida.');

    const { pathname } = new URL(request.url, `http://${authority}`);
    if (request.method === 'GET' && (pathname === '/' || pathname === '/docs')) {
      response.writeHead(302, { ...secureHeaders, Location: '/docs/' });
      return response.end();
    }
    const document = documents.get(pathname);
    if (document && request.method === 'GET') {
      const [file, contentType] = document;
      const bytes = await readFile(new URL(file, import.meta.url));
      response.writeHead(200, { ...secureHeaders, 'Content-Type': contentType });
      return response.end(bytes);
    }
    await routeSubjects(request, response, pathname, engine, onChange);
  }

  const server = createServer((request, response) => {
    handle(request, response).catch(error => {
      if (error instanceof RequestError || error instanceof SubjectError) {
        json(response, error.status, { erro: error.message });
      } else {
        onError(error);
        json(response, 500, { erro: 'Não foi possível processar a operação.' });
      }
    });
  });
  return server;
}

export async function startApi({ port = 0, ...options }) {
  const server = createApiServer(options);
  const ready = once(server, 'listening');
  server.listen(port, loopback);
  await ready;
  return { server, url: `http://${loopback}:${server.address().port}` };
}
