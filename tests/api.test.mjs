import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { request as httpRequest } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createApiServer } from '../api/server.mjs';
import { Store } from '../electron/store.mjs';
import { StudyEngine } from '../shared/domain.mjs';

const subjects = '/api/materias';
const math = { name: 'Matemática', color: '#b49af4', goal: 10 };

async function listen(options) {
  // Exercise real HTTP framing without requiring a TCP firewall exception in test environments.
  const name = `studyblocks-${randomUUID()}`;
  const socketPath = process.platform === 'win32' ? `\\\\.\\pipe\\LOCAL\\${name}` : join(tmpdir(), `${name}.sock`);
  const authority = '127.0.0.1:3210';
  const server = createApiServer({ ...options, authority });
  const ready = once(server, 'listening');
  server.listen(socketPath);
  await ready;
  function send(path, method = 'GET', data, headers = {}) {
    const body = data === undefined ? undefined : JSON.stringify(data);
    return new Promise((resolve, reject) => {
      const request = httpRequest({ socketPath, path, method, headers: {
        Host: authority,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }),
        ...headers
      } }, response => {
        const chunks = [];
        response.on('data', chunk => chunks.push(chunk));
        response.on('error', reject);
        response.on('end', () => resolve(new Response(chunks.length ? Buffer.concat(chunks) : null, {
          status: response.statusCode, headers: response.headers
        })));
      });
      request.on('error', reject);
      request.end(body);
    });
  }
  return { server, send };
}

test('API faz CRUD de matérias, persiste em SQLite e protege registros vinculados', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'studyblocks-integrador-'));
  const file = join(folder, 'studyblocks.sqlite');
  const store = new Store(file);
  const engine = new StudyEngine(store.read(), () => Date.now(), state => store.write(state));
  let changes = 0;
  let api;
  try {
    api = await listen({ engine, onChange: () => changes++ });
    assert.deepEqual(await (await api.send(subjects)).json(), []);

    const created = await api.send(subjects, 'POST', math);
    assert.equal(created.status, 201);
    const subject = await created.json();
    assert.equal(subject.name, math.name);
    const resource = created.headers.get('Location');
    assert.deepEqual(await (await api.send(resource)).json(), subject);
    assert.equal((await api.send(subjects, 'POST', math)).status, 409);

    const updated = { ...math, name: 'Álgebra', goal: 12 };
    const put = await api.send(resource, 'PUT', updated);
    assert.equal(put.status, 200);
    assert.deepEqual(await put.json(), { ...subject, ...updated });
    const reopened = new Store(file);
    try {
      assert.deepEqual(reopened.read().subjects, [{ ...subject, ...updated }]);
    } finally { reopened.close(); }

    const spare = await api.send(subjects, 'POST', { ...math, name: 'Rascunho' });
    const spareUrl = spare.headers.get('Location');
    assert.equal((await api.send(spareUrl, 'DELETE')).status, 204);
    assert.equal((await api.send(spareUrl)).status, 404);
    engine.run('timer.start', { subjectId: subject.id, kind: 'study' });
    assert.equal((await api.send(resource, 'DELETE')).status, 409);
    engine.run('timer.finish');
    assert.equal((await api.send(resource, 'DELETE')).status, 409);
    assert.equal(store.read().sessions[0].subjectId, subject.id);
    assert.equal(changes, 4);
  } finally {
    if (api) {
      const closed = once(api.server, 'close');
      api.server.close();
      await closed;
    }
    store.close();
    rmSync(folder, { recursive: true, force: true });
  }
});

test('Swagger local publica o contrato e API rejeita entradas inválidas', async () => {
  const api = await listen({ engine: new StudyEngine() });
  try {
    const docs = await api.send('/docs/');
    assert.equal(docs.status, 200);
    assert.match(await docs.text(), /swagger-ui-bundle\.js/);
    assert.equal((await api.send('/docs/swagger-ui-bundle.js')).status, 200);
    const specification = await (await api.send('/openapi.json')).json();
    assert.equal(specification.openapi, '3.0.3');
    assert.equal(specification.paths[subjects].post.operationId, 'criarMateria');
    assert.equal(specification.paths[subjects + '/{id}'].delete.operationId, 'excluirMateria');

    assert.equal((await api.send(subjects, 'POST', { ...math, goal: 0 })).status, 400);
    assert.equal((await api.send(subjects, 'POST', { ...math, extra: true })).status, 400);
    assert.equal((await api.send(subjects, 'POST', 'inválido', { 'Content-Type': 'text/plain' })).status, 415);
    assert.equal((await api.send(subjects, 'POST', { ...math, name: 'm'.repeat(17000) })).status, 413);
    assert.equal((await api.send(subjects, 'GET', undefined, { Origin: 'https://example.org' })).status, 403);
    assert.equal((await api.send(subjects, 'GET', undefined, { Host: 'example.org' })).status, 403);
    assert.equal((await api.send(subjects, 'DELETE')).status, 405);
    assert.deepEqual(await (await api.send(subjects)).json(), []);
  } finally {
    const closed = once(api.server, 'close');
    api.server.close();
    await closed;
  }
});
