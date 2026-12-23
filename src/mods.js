'use strict';
const fs = require('fs');
const path = require('path');
const { P } = require('./paths');
const { getJson, download } = require('./util');
const { readJson, writeJson } = require('./store');

const MODRINTH = process.env.DENEZO_MODRINTH || 'https://api.modrinth.com/v2';

const CATALOG = [
  { id: 'fabric-api', slug: 'fabric-api', name: 'Fabric API', desc: 'Gerekli. DenezoEsp ve diğer modlar buna dayanır.', required: true },
  { id: 'sodium', slug: 'sodium', name: 'Sodium', desc: 'Çizim motorunu hızlandırır, FPS artırır.', required: true },
  { id: 'lithium', slug: 'lithium', name: 'Lithium', desc: 'Oyun mantığını (fizik, yapay zeka) optimize eder.' },
  { id: 'iris', slug: 'iris', name: 'Iris Shaders', desc: 'Shader desteği. Sodium ile birlikte kullanılır.', needs: 'sodium' },
  { id: 'modmenu', slug: 'modmenu', name: 'Mod Menu', desc: 'Oyun içinde mod listesi.' },
  { id: 'ferrite-core', slug: 'ferrite-core', name: 'FerriteCore', desc: 'Bellek kullanımını azaltır.', perf: true },
  { id: 'modernfix', slug: 'modernfix', name: 'ModernFix', desc: 'Açılışı hızlandırır, bellek ve takılma sorunlarını giderir.', perf: true },
  { id: 'entityculling', slug: 'entityculling', name: 'Entity Culling', desc: 'Görünmeyen varlıkları çizmez.', perf: true },
  { id: 'immediatelyfast', slug: 'immediatelyfast', name: 'ImmediatelyFast', desc: 'Arayüz ve yazı çizimini hızlandırır.', perf: true },
  { id: 'dynamic-fps', slug: 'dynamic-fps', name: 'Dynamic FPS', desc: 'Pencere arka plandayken FPS ve CPU kullanımını düşürür.', perf: true },
  { id: 'c2me', slug: 'c2me-fabric', name: 'C2ME', desc: 'Harita (chunk) üretimi ve yüklemeyi çok çekirdekte yapar.', perf: true },
  { id: 'scalablelux', slug: 'scalablelux', name: 'ScalableLux', desc: 'Işık hesabını hızlandırır.', perf: true },
  { id: 'noisium', slug: 'noisium', name: 'Noisium', desc: 'Dünya üretimini hızlandırır.', perf: true },
  { id: 'moreculling', slug: 'moreculling', name: 'More Culling', desc: 'Görünmeyen yüzleri ve nesneleri çizmez.', perf: true },
  { id: 'badoptimizations', slug: 'badoptimizations', name: 'BadOptimizations', desc: 'Küçük ama yaygın darboğazları giderir.', perf: true },
  { id: 'krypton', slug: 'krypton', name: 'Krypton', desc: 'Ağ yığınını optimize eder.', perf: true },
];

const MANAGED = () => path.join(P.mods, '.denezo-managed.json');

async function latestFile(slug, gameVersion) {
  const q = `loaders=${encodeURIComponent('["fabric"]')}&game_versions=${encodeURIComponent(JSON.stringify([gameVersion]))}`;
  const vs = await getJson(`${MODRINTH}/project/${slug}/version?${q}`);
  if (!Array.isArray(vs) || !vs.length) throw new Error(`${slug} için ${gameVersion} sürümü bulunamadı`);
  const v = vs.find(x => x.version_type === 'release') || vs[0];
  const f = v.files.find(x => x.primary) || v.files[0];
  return { url: f.url, filename: f.filename, sha1: f.hashes && f.hashes.sha1, version: v.version_number };
}

function wantedIds(settings) {
  const want = new Set(CATALOG.filter(m => m.required).map(m => m.id));
  for (const m of CATALOG) {
    if (m.required) continue;
    if (settings.boostMods === true && m.perf) { want.add(m.id); continue; }
    if (settings.mods && settings.mods[m.id]) { want.add(m.id); if (m.needs) want.add(m.needs); }
  }
  return want;
}

/**
 * Seçili modları indirir, eski sürümlerini ve kapatılanları siler.
 * Kullanıcının kendi eklediği jar'lara dokunmaz.
 */
const crypto = require('crypto');
const { iconFor } = require('./modicon');
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

/**
 * Kilitli paket: DenezoClient-*.jar launcher'a ait ayrı klasörde (locked-mods) durur ve oyuna
 * -Dfabric.addMods ile eklenir. Oyuncunun mods klasöründe görünmez, oradan silinemez.
 * Her açılışta içerik hash'i kontrol edilir: değişmiş ya da silinmişse yeniden yazılır.
 */
function syncLocked(bundledDir) {
  fs.mkdirSync(P.locked, { recursive: true });
  if (lockState().removed) {           // anahtarla kaldırıldı: tekrar kurulmaz (Geri yükle ile döner)
    for (const f of fs.readdirSync(P.locked)) if (isLocked(f)) fs.rmSync(path.join(P.locked, f), { force: true });
    if (fs.existsSync(P.mods)) for (const f of fs.readdirSync(P.mods)) if (isLocked(f)) fs.rmSync(path.join(P.mods, f), { force: true });
    return;
  }
  const want = fs.readdirSync(bundledDir).filter(f => isLocked(f) && f.toLowerCase().endsWith('.jar'));
  for (const f of fs.readdirSync(P.locked)) if (!want.includes(f)) fs.rmSync(path.join(P.locked, f), { force: true });
  for (const f of want) {
    const src = path.join(bundledDir, f), dst = path.join(P.locked, f);
    if (!fs.existsSync(dst) || sha(dst) !== sha(src)) fs.copyFileSync(src, dst);
  }
  // mods klasöründe kalmış (eski sürümden) kopyalar çift yükleme hatası verir: temizle
  if (fs.existsSync(P.mods)) for (const f of fs.readdirSync(P.mods)) if (isLocked(f)) fs.rmSync(path.join(P.mods, f), { force: true });
}

const LOCK_SALT = 'denezo-lock-v1', LOCK_HASH = '15c7c96490f46a2b2aa6d41f78f208c738ebd2de10f232435655c9eccb54196c';
const LOCKSTATE = () => path.join(P.root, 'lock-state.json');
function lockState() { const s = readJson(LOCKSTATE(), {}); return { unlocked: !!s.unlocked, removed: !!s.removed }; }
function setLockState(st) { writeJson(LOCKSTATE(), { unlocked: !!st.unlocked, removed: !!st.removed }); }

/** Anahtar doğruysa kilitli paket silinebilir olur. Anahtar kodda düz yazı olarak durmaz (scrypt özeti). */
function unlock(code) {
  const got = crypto.scryptSync(String(code || '').trim(), LOCK_SALT, 32);
  if (!crypto.timingSafeEqual(got, Buffer.from(LOCK_HASH, 'hex'))) return false;
  setLockState({ ...lockState(), unlocked: true });
  return true;
}

/** Kilidi geri kapatır; kaldırılmış paket varsa geri yüklenir. */
function relock(bundledDir) {
  setLockState({ unlocked: false, removed: false });
  if (bundledDir && fs.existsSync(bundledDir)) syncLocked(bundledDir);
}

/** Kaldırılmış paketi geri yükler (kilit açık kalır). */
function restoreLocked(bundledDir) {
  setLockState({ ...lockState(), removed: false });
  if (bundledDir && fs.existsSync(bundledDir)) syncLocked(bundledDir);
}

/** Zorunlu paketler: Denezo Client modu, Sodium, Fabric API. Hepsi kurulu değilse oyun başlamaz. */
function requiredStatus(bundledDir) {
  const managed = readJson(MANAGED(), {});
  const items = CATALOG.filter(m => m.required).map(m => ({
    id: m.id, name: m.name, desc: m.desc,
    installed: !!(managed[m.id] && fs.existsSync(path.join(P.mods, managed[m.id]))),
  }));
  const hasBundle = !!(bundledDir && fs.existsSync(bundledDir) && fs.readdirSync(bundledDir).some(f => isLocked(f) && /\.jar$/i.test(f)));
  const st = lockState();
  if (hasBundle && !st.removed) {
    items.unshift({ id: 'denezoclient', name: 'Denezo Client modu', desc: 'Ana menü, Sağ Shift modül listesi, Şeytan Kanatları, Fullbright. Launcher ile gelir.', installed: lockedJars().length > 0 });
  }
  return { items, ready: items.every(i => i.installed) };
}

function lockedJars() {
  if (!fs.existsSync(P.locked)) return [];
  return fs.readdirSync(P.locked).filter(f => isLocked(f) && f.toLowerCase().endsWith('.jar')).map(f => path.join(P.locked, f));
}

// Kilitli paket: Denezo Client modu. Her açılışta kurulur; kapatılamaz, silinemez.
const LOCKED = /^DenezoClient-.*\.jar(\.disabled)?$/i;
const isLocked = f => LOCKED.test(path.basename(String(f)));

async function syncMods(settings, bundledDir, progress = () => {}) {
  fs.mkdirSync(P.mods, { recursive: true });
  const managed = readJson(MANAGED(), {});
  const want = wantedIds(settings);
  const warnings = [];
  const next = {};

  let i = 0;
  for (const m of CATALOG) {
    if (!want.has(m.id)) continue;
    progress('mods', i++, want.size, m.name);
    try {
      const f = await latestFile(m.slug, settings.gameVersion);
      await download(f.url, path.join(P.mods, f.filename), { sha1: f.sha1 });
      next[m.id] = f.filename;
    } catch (e) {
      if (managed[m.id] && fs.existsSync(path.join(P.mods, managed[m.id]))) {
        next[m.id] = managed[m.id];
        warnings.push(`${m.name} güncellenemedi, eski sürüm kullanılıyor (${e.message})`);
      } else {
        warnings.push(`${m.name} indirilemedi: ${e.message}`);
      }
    }
  }

  // DenezoEsp ve yanına konan jar'lar
  const bundled = {};
  if (bundledDir && fs.existsSync(bundledDir)) {
    syncLocked(bundledDir);
    for (const f of fs.readdirSync(bundledDir)) {
      if (!f.toLowerCase().endsWith('.jar')) continue;
      if (isLocked(f)) continue;   // kilitli paket mods klasörüne konmaz (syncLocked)
      if (!settings.bundled) continue;
      fs.copyFileSync(path.join(bundledDir, f), path.join(P.mods, f));
      bundled[f] = true;
      next['bundled:' + f] = f;
    }
  }

  // artık istenmeyen yönetilen dosyaları sil
  const keep = new Set(Object.values(next));
  for (const [k, file] of Object.entries(managed)) {
    if (keep.has(file)) continue;
    fs.rmSync(path.join(P.mods, file), { force: true });
    fs.rmSync(path.join(P.mods, file + '.disabled'), { force: true });
  }
  writeJson(MANAGED(), next);
  progress('mods', want.size, want.size, 'Modlar hazır');
  return warnings;
}

function listMods() {
  fs.mkdirSync(P.mods, { recursive: true });
  const managed = Object.values(readJson(MANAGED(), {}));
  const out = [];
  for (const f of fs.readdirSync(P.mods)) {
    const enabled = f.toLowerCase().endsWith('.jar');
    if (!enabled && !f.toLowerCase().endsWith('.jar.disabled')) continue;
    const base = enabled ? f : f.slice(0, -'.disabled'.length);
    out.push({ file: f, name: base.replace(/\.jar$/i, ''), enabled, managed: managed.includes(base), locked: isLocked(base), icon: iconFor(path.join(P.mods, f)) });
  }
  for (const j of lockedJars()) { const f = path.basename(j); out.push({ file: f, name: f.replace(/\.jar$/i, ''), enabled: true, managed: true, locked: true, canRemove: lockState().unlocked, icon: iconFor(j) }); }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

function safeName(f) {
  const b = path.basename(f);
  if (b !== f || b.includes('..')) throw new Error('Geçersiz dosya adı');
  return b;
}

function setEnabled(file, enabled) {
  const f = safeName(file);
  if (isLocked(f)) return;   // kilitli paket
  const from = path.join(P.mods, f);
  const to = enabled ? path.join(P.mods, f.replace(/\.disabled$/i, '')) : path.join(P.mods, f.replace(/(\.jar)?$/i, '.jar') + '.disabled');
  if (from !== to && fs.existsSync(from)) fs.renameSync(from, to);
}

function removeMod(file) {
  if (isLocked(file)) {          // kilitli paket: sadece anahtar girildiyse kaldırılır
    if (!lockState().unlocked) return false;
    for (const j of lockedJars()) fs.rmSync(j, { force: true });
    setLockState({ unlocked: true, removed: true });
    return true;
  }
  fs.rmSync(path.join(P.mods, safeName(file)), { force: true });
}

function addLocal(src) {
  if (!/\.jar$/i.test(src)) throw new Error('Sadece .jar dosyaları eklenir');
  fs.copyFileSync(src, path.join(P.mods, path.basename(src)));
}

module.exports = { requiredStatus, isLocked, lockedJars, lockState, unlock, relock, restoreLocked, CATALOG, syncMods, listMods, setEnabled, removeMod, addLocal, latestFile };
