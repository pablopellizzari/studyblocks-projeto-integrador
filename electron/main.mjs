import { app, BrowserWindow, ipcMain, screen, Tray, Menu, nativeImage, Notification, dialog, globalShortcut, powerMonitor, shell } from 'electron';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { StudyEngine, validateBackup, sessionDeletion } from '../shared/domain.mjs';
import { Store } from './store.mjs';
import { startApi } from '../api/server.mjs';
import { dragPoint, dragBounds } from '../shared/window-drag.mjs';
import { petWidgetHeight, subjectMenuLayout } from '../shared/widget-layout.mjs';
import { subjectToDelete } from '../shared/subjects.mjs';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const profileDir = path.resolve(process.env.STUDYBLOCKS_DATA_DIR || path.join(app.getPath('appData'), 'Studyblocks Integrador Entrega'));
fs.mkdirSync(profileDir, { recursive: true });
app.setPath('userData', profileDir);
const testMode = process.env.STUDYBLOCKS_TEST === '1';
const sizes = { full: [1180, 820], minimal: [500, 218], pet: [240] };
let win, tray, store, engine, mode = 'full', timer, checkpointTimer, quitting = false;
let placement = {}, drag = null, appliedPetHeight, subjectMenuBounds = null;
let apiStartup;
const dataDir = app.getPath('userData');
const placementFile = path.join(dataDir, 'window.json');
const state = () => { const snapshot = engine.snapshot(); return { ...snapshot, mode, desktop: true, dataPath: dataDir, dailyQuote: store.quoteOfDay(snapshot.now) }; };
const broadcast = () => { if (win && !win.isDestroyed())
    win.webContents.send('state:updated', state()); };
async function openApiDocs() {
    // The HTTP API and the window share one engine, so edits never compete for separate copies of the database.
    apiStartup ??= startApi({ engine, onChange: publish }).catch(error => {
        apiStartup = undefined;
        throw error;
    });
    const { url } = await apiStartup;
    await shell.openExternal(url + '/docs/');
}
function publish() {
    if (mode === 'pet' && appliedPetHeight !== petWidgetHeight(engine.state.settings, engine.state.active)) {
        setMode('pet', { anchorBottom: true });
    }
    else
        broadcast();
}
const remember = () => { if (!win || win.isDestroyed())
    return; placement[mode] = subjectMenuBounds ?? win.getBounds(); fs.writeFileSync(placementFile, JSON.stringify({ mode, bounds: placement })); };
function closeSubjectMenu() {
    if (!subjectMenuBounds)
        return;
    const bounds = subjectMenuBounds;
    subjectMenuBounds = null;
    win.setBounds(bounds);
}
function setMode(next, { anchorBottom = false } = {}) {
    if (!sizes[next])
        throw new Error('Visualização inválida.');
    if (drag) {
        drag = null;
        remember();
    }
    if (win.isVisible())
        remember();
    closeSubjectMenu();
    mode = next;
    const area = screen.getDisplayMatching(win.getBounds()).workArea;
    const [desiredW, baseHeight] = sizes[mode], desiredH = mode === 'pet' ? petWidgetHeight(engine.state.settings, engine.state.active) : baseHeight, width = Math.min(desiredW, area.width), height = Math.min(desiredH, area.height);
    if (mode === 'pet')
        appliedPetHeight = desiredH;
    const last = placement[mode];
    const x = Math.round(Math.max(area.x, Math.min((last?.x ?? area.x + area.width - width - 24), area.x + area.width - width)));
    const preferredY = anchorBottom && last ? last.y + last.height - height : (last?.y ?? area.y + (area.height - height) / 2);
    const y = Math.round(Math.max(area.y, Math.min(preferredY, area.y + area.height - height)));
    win.setBounds({ x, y, width, height });
    win.setResizable(false);
    broadcast();
    remember();
}
function notifyTarget() {
    if (!testMode && Notification.isSupported())
        new Notification({ title: `${engine.state.settings.petName}: meta do bloco atingida!`, body: 'Bom trabalho! O timer continua contando. Encerre quando estiver pronto.', silent: true, icon: path.join(root, 'public/icon.png') }).show();
}
function createWindow() {
    win = new BrowserWindow({ width: 1180, height: 820, show: false, frame: false, transparent: true, backgroundColor: '#00000000', resizable: false, maximizable: false, title: 'Studyblocks', icon: path.join(root, 'public/icon.png'), alwaysOnTop: engine.state.settings.alwaysOnTop, webPreferences: { preload: path.join(root, 'electron/preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false, spellcheck: false } });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (e, url) => { if (url !== win.webContents.getURL())
        e.preventDefault(); });
    win.webContents.on('render-process-gone', () => { closeSubjectMenu(); engine.recover(); });
    win.on('close', () => { if (!quitting) {
        engine.shutdown();
        remember();
        quitting = true;
        app.quit();
    } });
    win.on('moved', () => { if (win.isVisible() && !drag)
        remember(); });
    win.on('blur', () => { if (drag) {
        drag = null;
        remember();
    } });
    win.once('ready-to-show', () => { setMode(mode); if (!testMode)
        win.show(); });
    if (process.env.STUDYBLOCKS_DEV_URL)
        win.loadURL(process.env.STUDYBLOCKS_DEV_URL);
    else
        win.loadFile(path.join(root, 'dist/index.html'));
}
function trusted(event) { if (event.sender !== win.webContents)
    throw new Error('Origem inválida.'); }
function installHandlers() {
    ipcMain.handle('state:get', event => { trusted(event); return state(); });
    ipcMain.handle('state:action', async (event, action, payload) => {
        trusted(event);
        try {
            if (action === 'subject.delete') {
                const subject = subjectToDelete(engine.state, payload?.id);
                const { response } = await dialog.showMessageBox(win, {
                    type: 'question', title: 'Excluir matéria', message: `Excluir ${subject.name}?`,
                    detail: 'Esta ação remove a matéria definitivamente.',
                    buttons: ['Cancelar', 'Excluir matéria'], defaultId: 0, cancelId: 0, noLink: true
                });
                if (response !== 1)
                    return { ok: true, canceled: true, state: state() };
                payload = { id: subject.id };
            }
            if (action === 'timer.discard') {
                const active = engine.state.active;
                if (!active)
                    throw new Error('Não há bloco em andamento.');
                const result = await dialog.showMessageBox(win, { type: 'question', title: 'Descartar esta sessão?', message: 'Descartar o bloco atual?', detail: 'O tempo e a anotação deste bloco serão removidos. Esta sessão não vai entrar no histórico nem render XP.', buttons: ['Continuar sessão', 'Descartar sessão'], defaultId: 0, cancelId: 0, noLink: true });
                if (result.response !== 1)
                    return { ok: true, canceled: true, state: state() };
                payload = { id: active.id };
            }
            if (action === 'session.delete') {
                const impact = sessionDeletion(engine.state, payload?.id), item = impact.session;
                const subject = engine.subject(item.subjectId), date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(item.startedAt);
                const kind = { study: 'Foco', review: 'Revisão de erros', break: 'Descanso' }[item.kind];
                const minutes = Math.floor(item.seconds / 60), seconds = item.seconds % 60;
                const details = [`${kind} · ${subject.name}\n${date} · ${minutes} min ${seconds} s`,
                    'O tempo e a anotação deste bloco serão excluídos do histórico.',
                    item.kind === 'break' ? 'Descansos não rendem XP.' : `${impact.xpRemoved} XP ${impact.xpRemoved === 1 ? 'será removido' : 'serão removidos'} de ${subject.name}.`,
                    impact.afterLevel < impact.beforeLevel ? `O nível da matéria passará de ${impact.beforeLevel} para ${impact.afterLevel}.` : '',
                    impact.linkedBreaks ? `${impact.linkedBreaks === 1 ? 'O descanso vinculado também será excluído' : 'Os descansos vinculados também serão excluídos'}.` : '',
                    'Esta ação não pode ser desfeita.'].filter(Boolean).join('\n\n');
                const result = await dialog.showMessageBox(win, { type: 'question', title: 'Excluir bloco do histórico?', message: 'Excluir este bloco realizado?', detail: details, buttons: ['Manter bloco', 'Excluir bloco'], defaultId: 0, cancelId: 0, noLink: true });
                if (result.response !== 1)
                    return { ok: true, canceled: true, state: state() };
                payload = { id: item.id };
            }
            engine.run(action, payload);
            if (action === 'settings.save') {
                win.setAlwaysOnTop(engine.state.settings.alwaysOnTop);
            }
            publish();
            return { ok: true, state: state() };
        }
        catch (error) {
            return { ok: false, error: error.message };
        }
    });
    ipcMain.handle('window:action', async (event, action, payload) => {
        trusted(event);
        switch (action) {
            case 'subject-menu.open': {
                const bounds = subjectMenuBounds ?? win.getBounds();
                const layout = subjectMenuLayout(bounds, screen.getDisplayMatching(bounds).workArea, payload);
                subjectMenuBounds = bounds;
                win.setBounds(layout.bounds);
                return layout;
            }
            case 'subject-menu.close':
                closeSubjectMenu();
                break;
            case 'drag.start':
                if (mode === 'pet') {
                    const bounds = win.getBounds(), area = screen.getDisplayMatching(bounds).workArea;
                    // Reuse logical mode dimensions; fractional DPI can round getBounds up by one.
                    bounds.width = Math.min(sizes.pet[0], area.width);
                    bounds.height = Math.min(petWidgetHeight(engine.state.settings, engine.state.active), area.height);
                    drag = { point: dragPoint(payload), bounds };
                }
                break;
            case 'drag.move':
                if (mode === 'pet' && drag) {
                    const point = dragPoint(payload);
                    win.setBounds(dragBounds(drag, point, screen.getDisplayNearestPoint(point).workArea));
                }
                break;
            case 'drag.end':
                if (drag) {
                    drag = null;
                    remember();
                }
                break;
            case 'mode':
                setMode(payload);
                break;
            case 'minimize':
                drag = null;
                closeSubjectMenu();
                win.minimize();
                break;
            case 'hide':
                drag = null;
                remember();
                closeSubjectMenu();
                win.hide();
                break;
            case 'close':
                win.close();
                break;
            case 'data':
                shell.openPath(dataDir);
                break;
            case 'api-docs':
                await openApiDocs();
                break;
            default: throw new Error('Ação de janela inválida.');
        }
        return { mode };
    });
    ipcMain.handle('backup:action', async (event, action) => {
        trusted(event);
        try {
            if (action === 'export') {
                const result = await dialog.showSaveDialog(win, { title: 'Exportar meu universo de estudos', defaultPath: `Studyblocks-backup-${new Date().toISOString().slice(0, 10)}.json`, filters: [{ name: 'Backup Studyblocks', extensions: ['json'] }] });
                if (result.canceled)
                    return { canceled: true };
                const backup = engine.checkpoint();
                backup.active = null;
                fs.writeFileSync(result.filePath, JSON.stringify(backup, null, 2));
                return { ok: true, message: 'Backup exportado. A sessão em andamento continua no aplicativo.' };
            }
            if (action === 'import') {
                if (engine.state.active)
                    throw new Error('Encerre o bloco atual antes de restaurar um backup.');
                const result = await dialog.showOpenDialog(win, { title: 'Restaurar backup do Studyblocks', properties: ['openFile'], filters: [{ name: 'Backup Studyblocks', extensions: ['json'] }] });
                if (result.canceled)
                    return { canceled: true };
                const file = result.filePaths[0];
                if (fs.statSync(file).size > 25 * 1024 * 1024)
                    throw new Error('O backup deve ter até 25 MB.');
                const restored = validateBackup(JSON.parse(fs.readFileSync(file, 'utf8')));
                const confirm = await dialog.showMessageBox(win, { type: 'question', buttons: ['Cancelar', 'Restaurar'], defaultId: 0, cancelId: 0, title: 'Restaurar seu backup?', message: 'As matérias, sessões e configurações atuais serão substituídas.', detail: 'Uma cópia de segurança do estado atual será guardada na pasta de dados.' });
                if (confirm.response !== 1)
                    return { canceled: true };
                fs.writeFileSync(path.join(dataDir, `antes-da-restauracao-${Date.now()}.json`), JSON.stringify(engine.checkpoint(), null, 2));
                engine.state = restored;
                engine.persist();
                win.setAlwaysOnTop(restored.settings.alwaysOnTop);
                engine.emit('restored');
                publish();
                return { ok: true, message: 'Backup restaurado.' };
            }
            throw new Error('Operação inválida.');
        }
        catch (error) {
            return { ok: false, error: error instanceof SyntaxError ? 'Não foi possível ler o arquivo de backup.' : error.message };
        }
    });
}
if (!testMode && !app.requestSingleInstanceLock())
    app.quit();
else {
    app.on('second-instance', () => { if (win) {
        win.show();
        win.focus();
    } });
    app.whenReady().then(() => {
        fs.mkdirSync(dataDir, { recursive: true });
        try {
            const saved = JSON.parse(fs.readFileSync(placementFile, 'utf8'));
            if (sizes[saved.mode])
                mode = saved.mode;
            placement = saved.bounds || {};
        }
        catch { /* Primeira execução. */ }
        store = new Store(path.join(dataDir, 'studyblocks.sqlite'));
        engine = new StudyEngine(store.read(), () => Date.now(), s => store.write(s));
        engine.syncRoutine();
        engine.recover();
        installHandlers();
        createWindow();
        if (!testMode) {
            tray = new Tray(nativeImage.createFromPath(path.join(root, 'public/icon.png')));
            tray.setToolTip('Studyblocks — seu universo de estudos');
            tray.setContextMenu(Menu.buildFromTemplate([{ label: 'Visualização completa', click: () => { setMode('full'); win.show(); } }, { label: 'Visualização reduzida', click: () => { setMode('minimal'); win.show(); } }, { label: 'Visualização mínima', click: () => { setMode('pet'); win.show(); } }, { type: 'separator' }, { label: 'Pausar / retomar', click: () => { if (engine.state.active) {
                        engine.run('timer.toggle');
                        broadcast();
                    } } }, { label: 'Sair e salvar', click: () => win.close() }]));
            tray.on('double-click', () => { win.show(); win.focus(); });
            globalShortcut.register('CommandOrControl+Shift+Space', () => { if (engine.state.active) {
                engine.run('timer.toggle');
                broadcast();
            } });
            globalShortcut.register('CommandOrControl+Shift+M', () => { const modes = Object.keys(sizes); setMode(modes[(modes.indexOf(mode) + 1) % 3]); win.show(); });
        }
        powerMonitor.on('suspend', () => { if (engine.state.active?.running) {
            engine.run('timer.toggle');
            broadcast();
        } });
        powerMonitor.on('lock-screen', () => { if (engine.state.active?.running) {
            engine.run('timer.toggle');
            broadcast();
        } });
        timer = setInterval(() => { if (engine.tick())
            notifyTarget(); broadcast(); }, 1000);
        checkpointTimer = setInterval(() => { if (engine.state.active?.running)
            engine.persist(); }, 5000);
    }).catch(error => { dialog.showErrorBox('Studyblocks não pôde iniciar', `${error.message}\nSeus dados foram preservados em ${dataDir}.`); app.quit(); });
    app.on('before-quit', () => { if (engine) {
        engine.shutdown();
        engine.persist();
    } clearInterval(timer); clearInterval(checkpointTimer); globalShortcut.unregisterAll(); tray?.destroy(); });
    app.on('will-quit', () => { void apiStartup?.then(({ server }) => server.close()).catch(() => { }); });
    app.on('will-quit', () => store?.close());
    app.on('window-all-closed', () => app.quit());
}
