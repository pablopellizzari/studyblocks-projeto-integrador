import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { basename, delimiter, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const [classpath, javaHome, version] = process.argv.slice(2);
const archiveName = `swagger-ui-${version}.jar`;
const archive = classpath?.split(delimiter).find(file => basename(file) === archiveName);
assert.ok(archive, `Dependência ausente no classpath do Maven: ${archiveName}`);

const project = fileURLToPath(new URL('../', import.meta.url));
const target = resolve(project, 'target');
mkdirSync(target, { recursive: true });
const scratch = mkdtempSync(join(target, 'swagger-'));
const prefix = `META-INF/resources/webjars/swagger-ui/${version}`;
const assets = ['swagger-ui.css', 'swagger-ui-bundle.js', 'swagger-ui-bundle.js.LICENSE.txt'];
const jar = join(javaHome, 'bin', process.platform === 'win32' ? 'jar.exe' : 'jar');

try {
  execFileSync(jar, ['--extract', '--file', resolve(archive), ...assets.map(name => `${prefix}/${name}`)], { cwd: scratch });
  for (const name of assets) {
    const dependency = readFileSync(join(scratch, prefix, name));
    const bundled = readFileSync(join(project, 'api', 'vendor', 'swagger-ui', name));
    assert.ok(dependency.equals(bundled), `Swagger UI publicado diverge da dependência Maven: ${name}`);
  }
  console.log(`Swagger UI ${version}: arquivos locais conferidos com o WebJar do Maven.`);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
