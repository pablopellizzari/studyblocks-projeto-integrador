import { once } from 'node:events';
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { startApi } from '../api/server.mjs';
import { Store } from '../electron/store.mjs';
import { StudyEngine } from '../shared/domain.mjs';

// This profile is intentionally separate from the database managed by the desktop process.
const dataDir = resolve(process.env.STUDYBLOCKS_API_DATA_DIR ||
  join(process.env.LOCALAPPDATA || homedir(), 'Studyblocks Integrador API'));
mkdirSync(dataDir, { recursive: true });
const store = new Store(join(dataDir, 'studyblocks.sqlite'));
try {
  const engine = new StudyEngine(store.read(), () => Date.now(), state => store.write(state));
  const { server, url } = await startApi({ engine, port: 3210 });
  console.log(`Swagger: ${url}/docs/`);
  const stop = () => server.close();
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  await once(server, 'close');
} finally {
  store.close();
}
