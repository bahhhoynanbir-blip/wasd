'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const { P, ensure } = require('./src/paths');
const store = require('./src/store');
const auth = require('./src/auth');
const mojang = require('./src/mojang');
const javaMod = require('./src/java');
const mods = require('./src/mods');
const library = require('./src/library');
const servers = require('./src/servers');
const launch = require('./src/launch');
const options = require('./src/options');
const { download } = require('./src/util');
const skin = require('./src/skin');

let win = null;
let game = null;          // çalışan oyun süreci
let busy = false;         // kurulum/başlatma sürüyor
let loginToken = 0;       // iptal için
let userStopped = false;

const send = (ch, payload) => { if (win && !win.isDestroyed()) win.webContents.send(ch, payload); };
const bundledDir = () => (app.isPackaged ? path.join(process.resourcesPath, 'bundled-mods') : path.join(__dirname, 'bundled-mods'));

function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 760, minWidth: 1000, minHeight: 620,
    frame: false, backgroundColor: '#0b0816', show: false,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false },
  });
  win.removeMenu();
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', e => e.preventDefault());
}

function handle(name, fn) {
  ipcMain.handle(name, async (_e, ...args) => {
    try { return { ok: true, data: await fn(...args) }; }
    catch (e) { return { ok: false, error: e && e.message ? e.message : String(e) }; }
  });
}

// ------------------------------------------------------------ genel
handle('app:state', () => ({
  version: app.getVersion(),
  account: auth.publicAccount(auth.loadAccount()),
  settings: store.getSettings(),
  running: !!game, busy,
  bundled: fs.existsSync(bundledDir()) ? fs.readdirSync(bundledDir()).filter(f => /\.jar$/i.test(f)) : [],
}));
handle('settings:set', patch => store.setSettings(patch || {}));
handle('win:min', () => win.minimize());
handle('win:max', () => (win.isMaximized() ? win.unmaximize() : win.maximize()));
handle('win:close', () => win.close());
handle('open:url', url => { if (/^https:\/\//.test(url)) shell.openExternal(url); });
handle('open:folder', which => { ensure(); return shell.openPath(which === 'mods' ? P.mods : which === 'resourcepacks' ? P.resourcepacks : which === 'shaderpacks' ? P.shaderpacks : which === 'logs' ? P.logs : P.game); });

handle('pick:image', async () => {
  const r = await dialog.showOpenDialog(win, { filters: [{ name: 'Resim', extensions: ['png', 'jpg', 'jpeg', 'webp'] }], properties: ['openFile'] });
  if (r.canceled || !r.filePaths[0]) return null;
  const dest = path.join(P.root, 'background' + path.extname(r.filePaths[0]).toLowerCase());
  ensure();
  fs.copyFileSync(r.filePaths[0], dest);
  store.setSettings({ background: dest });
  return dest;
});
handle('pick:java', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'] });
  if (r.canceled || !r.filePaths[0]) return null;
  store.setSettings({ javaPath: r.filePaths[0] });
  return r.filePaths[0];
});
handle('pick:modjar', async (type = 'mod') => {
  const isMod = type === 'mod';
  const r = await dialog.showOpenDialog(win, { filters: [{ name: isMod ? 'Mod (.jar)' : 'Paket (.zip)', extensions: [isMod ? 'jar' : 'zip'] }], properties: ['openFile', 'multiSelections'] });
  if (r.canceled) return 0;
  ensure();
  for (const f of r.filePaths) library.addLocal(f, type);
  return r.filePaths.length;
});

// ------------------------------------------------------------ hesap
let pending = null;
handle('auth:start', async () => {
  const s = store.getSettings();
  const dev = await auth.startDeviceLogin(s.clientId);
  pending = { dev, id: ++loginToken, clientId: s.clientId };
  shell.openExternal(dev.verification_uri).catch(() => {});
  return { code: dev.user_code, url: dev.verification_uri, seconds: dev.expires_in };
});
handle('auth:wait', async () => {
  if (!pending) throw new Error('Önce giriş başlat');
  const mine = pending;
  const tokens = await auth.pollDeviceLogin(mine.clientId, mine.dev, () => loginToken !== mine.id);
  const acc = await auth.finishLogin(tokens);
  pending = null;
  return acc;
});
handle('auth:offline', name => auth.offlineLogin(name));
handle('auth:cancel', () => { loginToken++; pending = null; });
handle('auth:logout', () => auth.logout());
handle('skin:get', () => skin.current(auth.loadAccount(), store.getSettings()));
handle('skin:byName', async name => {
  name = String(name || '').trim();
  const found = await skin.lookup(name);
  if (!found) throw new Error(`'${name}' adında bir Minecraft hesabı veya skini bulunamadı`);
  store.setSettings({ skinName: name, skinMode: 'auto' });
  return true;
});
handle('skin:reset', () => { store.setSettings({ skinName: '', skinMode: 'auto' }); return true; });
handle('skin:none', () => { store.setSettings({ skinMode: 'none' }); return true; });
handle('skin:model', m => { store.setSettings({ skinModel: m === 'slim' ? 'slim' : 'default' }); return true; });
handle('pick:skin', async () => {
  const r = await dialog.showOpenDialog(win, { filters: [{ name: 'Skin (PNG)', extensions: ['png'] }], properties: ['openFile'] });
  if (r.canceled || !r.filePaths[0]) return false;
  skin.useFile(r.filePaths[0]);
  store.setSettings({ skinMode: 'file' });
  return true;
});

// ------------------------------------------------------------ sunucular, dünyalar, tuşlar
handle('servers:list', () => servers.list());
handle('servers:save', s => servers.save(s));
handle('servers:remove', id => servers.remove(id));
handle('servers:reveal', id => servers.reveal(id));
handle('worlds:list', () => servers.worlds());
handle('keys:get', () => options.getKeys());
handle('keys:set', c => options.setKeys(c));
handle('keys:reset', () => options.resetKeys());
handle('keys:code', ({ code, button }) => (code ? options.codeToKey(code) : options.mouseToKey(button)));

// ------------------------------------------------------------ kütüphane
handle('lib:search', args => library.search({ ...args, gameVersion: store.getSettings().gameVersion, curseforgeKey: store.getSettings().curseforgeKey }));
handle('lib:install', async args => {
  const s = store.getSettings();
  const r = await library.install({ ...args, gameVersion: s.gameVersion, curseforgeKey: s.curseforgeKey });
  // kaynak paketi oyunda kendiliğinden açık olsun; shader için Iris + Sodium açılır ve paket seçilir
  if (r.type === 'resourcepack') for (const f of r.files) options.enableResourcePack(f);
  if (r.type === 'shader' && r.files.length) {
    store.setSettings({ mods: { iris: true, sodium: true } });
    options.selectShaderPack(r.files[0]);
    r.warnings.push('Shader için Iris ve Sodium açıldı. Oyuna girince shader seçili gelir.');
  }
  return r;
});
handle('lib:list', type => library.list(type));
handle('lib:toggle', ({ file, enabled, type }) => library.toggle(type, file, enabled));
handle('lib:remove', ({ file, type }) => library.remove(file, type));
handle('lib:catalog', () => mods.CATALOG);
handle('req:status', () => mods.requiredStatus(bundledDir()));
handle('req:install', async () => {
  const s = store.getSettings();
  const warn = await mods.syncMods(s, bundledDir(), (stage, done, total, text) => send('play:progress', { stage, done, total, text }));
  return { warnings: warn, status: mods.requiredStatus(bundledDir()) };
});
handle('prof:get', () => require('./src/profile').read());
handle('prof:unlock', ({ code } = {}) => require('./src/profile').unlockFounder(code));
handle('prof:lock', () => require('./src/profile').lockFounder());
handle('prof:add', ({ amount } = {}) => require('./src/profile').addDp(amount));
handle('fr:list', () => require('./src/friends').list());
handle('fr:add', o => require('./src/friends').add(o || {}));
handle('fr:update', ({ id, addr } = {}) => require('./src/friends').update(id, { addr }));
handle('fr:remove', id => require('./src/friends').remove(id));
handle('fr:addrs', () => require('./src/friends').localAddrs());
handle('imp:detect', () => require('./src/import').detect());
handle('imp:run', ({ ids } = {}) => require('./src/import').run(Array.isArray(ids) ? ids : []));
handle('maint:scan', () => require('./src/maint').scan());
handle('maint:clean', ({ ids } = {}) => require('./src/maint').clean(Array.isArray(ids) ? ids : []));
handle('lock:state', () => ({ ...mods.lockState(), hasBundled: fs.existsSync(bundledDir()) && fs.readdirSync(bundledDir()).some(f => mods.isLocked(f)) }));
handle('lock:unlock', ({ code }) => mods.unlock(code));
handle('lock:relock', () => mods.relock(bundledDir()));
handle('lock:restore', () => mods.restoreLocked(bundledDir()));

// ------------------------------------------------------------ performans / mod doktoru
const doctor = require('./src/doctor');
const perf = require('./src/perf');
const gpu = require('./src/gpu');
const fastcfg = require('./src/fastcfg');

function runDoctor(s, autoFix) {
  return doctor.run({
    gameVersion: s.gameVersion, autoFix,
    installMod: slug => library.install({ source: 'modrinth', id: slug, gameVersion: s.gameVersion }),
    updateMod: async (slug, oldFile) => {
      const f = await mods.latestFile(slug, s.gameVersion);
      const dest = require('path').join(require('./src/paths').P.mods, f.filename);
      if (dest === oldFile) return false;
      await require('./src/util').download(f.url, dest, { sha1: f.sha1 });
      require('fs').renameSync(oldFile, oldFile + '.disabled');
      return true;
    },
  });
}
handle('mods:doctor', autoFix => runDoctor(store.getSettings(), autoFix !== false));
handle('perf:preset', name => {
  const cur = store.getSettings();
  return store.setSettings(perf.presetPatch(name, cur));
});
handle('gpu:list', () => gpu.list());

// ------------------------------------------------------------ oyna
handle('play:stop', () => { if (game) { userStopped = true; game.kill(); } });

handle('play:start', async (quick = {}) => {
  if (busy || game) throw new Error('Oyun zaten çalışıyor veya hazırlanıyor');
  busy = true;
  userStopped = false;
  try {
    ensure();
    const s = store.getSettings();
    const prog = (stage, done, total, text) => send('play:progress', { stage, done, total, text });

    prog('auth', 0, 1, 'Hesap doğrulanıyor');
    const account = await auth.getLaunchAccount(s.clientId);
    prog('version', 0, 1, 'Sürüm bilgisi alınıyor');
    const ver = await mojang.resolveVersion(s.gameVersion);
    const install = await mojang.installGame(ver, prog);
    const javaMajor = (ver.javaVersion && ver.javaVersion.majorVersion) || 21;
    const java = await javaMod.ensureJava(s, javaMajor, prog);
    const warnings = await mods.syncMods(s, bundledDir(), prog);
    if (warnings.length) send('play:warn', warnings);
    if (s.autoFixMods) {
      prog('doctor', 0, 1, 'Modlar kontrol ediliyor');
      const rep = await runDoctor(s, true);
      if (rep.fixed) send('play:warn', rep.issues.filter(i => i.fixed).map(i => `${i.mod}: ${i.text}`));
    }
    try { fastcfg.apply(s); } catch (e) { send('play:warn', ['Hızlı ayarlar yazılamadı: ' + e.message]); }
    try { await gpu.apply(java, s.gpuPref); } catch (e) { send('play:warn', ['Ekran kartı tercihi yazılamadı: ' + e.message]); }
    try { perf.applyOptions(s); } catch (e) { send('play:warn', ['options.txt ayarlanamadı: ' + e.message]); }

    if (quick.server) servers.touch(quick.server);
    const args = launch.buildArgs({ ver, account, settings: s, install, quick });
    send('play:progress', { stage: 'run', done: 1, total: 1, text: 'Oyun başlatılıyor' });
    game = launch.start(java, args, { DENEZO_LAUNCHER: servers.gameEnv(s) },
      line => send('play:log', line),
      code => {
        game = null;
        send('play:exit', { code, stopped: userStopped });
        if (win && !win.isDestroyed() && !win.isVisible()) win.show();
      });
    send('play:started', {});
    if (s.highPriority && game && game.pid) { try { require('os').setPriority(game.pid, require('os').constants.priority.PRIORITY_ABOVE_NORMAL); } catch { /* yetki yok */ } }
    if (s.closeOnLaunch) win.minimize();
    return true;
  } finally {
    busy = false;
  }
});

app.whenReady().then(() => { ensure(); try { require('./src/maint').autoTrim(14); } catch { /* önemsiz */ } createWindow(); });
app.on('window-all-closed', () => { if (game) game.kill(); app.quit(); });
