import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron as electron } from '@playwright/test';

const profile = mkdtempSync(join(tmpdir(), 'studyblocks-desktop-'));
let app;
try {
  app = await electron.launch({
    args: ['.'],
    env: { ...process.env, STUDYBLOCKS_TEST: '1', STUDYBLOCKS_DATA_DIR: profile }
  });
  const page = await app.firstWindow();
  await page.getByRole('button', { name: 'Matérias', exact: true }).click();
  await page.getByRole('button', { name: 'Nova matéria', exact: true }).click();
  await page.getByRole('textbox', { name: 'Nome da matéria' }).fill('Física');
  await page.getByRole('button', { name: 'Criar matéria', exact: true }).click();
  await page.getByRole('heading', { name: 'Física', exact: true }).waitFor();

  await page.getByRole('button', { name: 'Editar Física', exact: true }).click();
  await page.getByRole('textbox', { name: 'Nome da matéria' }).fill('Física experimental');
  await page.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await page.getByRole('heading', { name: 'Física experimental', exact: true }).waitFor();

  // Confirm only the disposable record created in this test profile.
  await app.evaluate(({ dialog }) => { dialog.showMessageBox = async () => ({ response: 1 }); });
  await page.getByRole('button', { name: 'Excluir Física experimental', exact: true }).click();
  await page.getByRole('heading', { name: 'Física experimental', exact: true }).waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(async () => (await window.studyblocks.getState()).subjects), []);
  console.log('CRUD de matérias verificado no desktop.');
} finally {
  await app?.close();
  rmSync(profile, { recursive: true, force: true });
}
