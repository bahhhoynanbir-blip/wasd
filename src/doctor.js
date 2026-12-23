'use strict';
// Mod doktoru: mods klasöründeki Fabric modlarının fabric.mod.json dosyalarını okur,
// eksik/uyumsuz bağımlılıkları, çakışmaları ve yinelenen modları bulur; istenirse kendisi düzeltir.
// Hiçbir şey silmez: sorunlu modu ".disabled" yapar (Kütüphane'den tekrar açılabilir).
const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');
const { P } = require('./paths');

const PROTECT = new Set(['fabric-api', 'fabric', 'denezoesp', 'sodium', 'lithium']);
const KNOWN_CONFLICTS = [['sodium', 'optifabric'], ['sodium', 'optifine']]; // [korunan, kapatılan]

// ------------------------------------------------------------ sürüm karşılaştırma

function parse(v) {
  const s = String(v).split('+')[0];
  const i = s.indexOf('-');
  const main = i >= 0 ? s.slice(0, i) : s;
  return { n: main.split('.').map(x => { const k = parseInt(x, 10); return Number.isFinite(k) ? k : 0; }), pre: i >= 0 ? s.slice(i + 1) : null };
}

function cmp(a, b) {
  const x = parse(a), y = parse(b);
  const len = Math.max(x.n.length, y.n.length);
  for (let i = 0; i < len; i++) {
    const d = (x.n[i] || 0) - (y.n[i] || 0);
    if (d) return d < 0 ? -1 : 1;
  }
  if (x.pre === y.pre) return 0;
  if (x.pre === null) return 1;
  if (y.pre === null) return -1;
  return x.pre < y.pre ? -1 : 1;
}

function one(version, c) {
  c = c.trim();
  if (c === '' || c === '*') return true;
  let m = /^(>=|<=|>|<|=)\s*(.+)$/.exec(c);
  if (m) {
    const d = cmp(version, m[2]);
    return m[1] === '>=' ? d >= 0 : m[1] === '<=' ? d <= 0 : m[1] === '>' ? d > 0 : m[1] === '<' ? d < 0 : d === 0;
  }
  m = /^\^(.+)$/.exec(c);
  if (m) {
    const p = parse(m[1]).n;
    const upper = p[0] > 0 ? [p[0] + 1] : p[1] > 0 ? [0, (p[1] || 0) + 1] : [0, 0, (p[2] || 0) + 1];
    return cmp(version, m[1]) >= 0 && cmp(version, upper.join('.')) < 0;
  }
  m = /^~(.+)$/.exec(c);
  if (m) {
    const p = parse(m[1]).n;
    const upper = p.length >= 2 ? [p[0], p[1] + 1] : [p[0] + 1];
    return cmp(version, m[1]) >= 0 && cmp(version, upper.join('.')) < 0;
  }
  if (/[xX*]/.test(c)) {
    const want = c.split('.');
    const have = String(version).split('+')[0].split('.');
    for (let i = 0; i < want.length; i++) {
      if (/^[xX*]$/.test(want[i])) return true;
      if (parseInt(have[i], 10) !== parseInt(want[i], 10)) return false;
    }
    return true;
  }
  return cmp(version, c) === 0;
}

/** Fabric aralığı: metin ("&gt;=1.0 &lt;2"), "||" ile VEYA, boşlukla VE; ya da bunların dizisi (VEYA). */
function satisfies(version, range) {
  const alts = (Array.isArray(range) ? range : [range]).flatMap(r => String(r).split('||'));
  return alts.some(alt => alt.trim().split(/\s+/).filter(Boolean).every(c => one(version, c)) || alt.trim() === '');
}

// ------------------------------------------------------------ tarama

function readMod(file) {
  try {
    const e = new AdmZip(file).getEntry('fabric.mod.json');
    if (!e) return { file, nonFabric: true, name: path.basename(file) };
    const j = JSON.parse(e.getData().toString('utf8').replace(/^\uFEFF/, ''));
    const asObj = o => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
    return {
      file, id: String(j.id), version: String(j.version || '0'), name: j.name || j.id,
      depends: asObj(j.depends), breaks: asObj(j.breaks),
      provides: Array.isArray(j.provides) ? j.provides.map(String) : [],
    };
  } catch (e) {
    return { file, broken: true, name: path.basename(file), error: e.message };
  }
}

function scan(dir) {
  let names = [];
  try { names = fs.readdirSync(dir); } catch { return []; }
  return names.filter(f => /\.jar$/i.test(f)).map(f => readMod(path.join(dir, f)));
}

// ------------------------------------------------------------ doktor

async function run({ gameVersion, dir = P.mods, autoFix = true, installMod, updateMod } = {}) {
  const issues = [];
  const seen = new Set();
  const add = (mod, text, fixed) => { const k = mod + '|' + text; if (!seen.has(k)) { seen.add(k); issues.push({ mod, text, fixed }); } };
  const triedInstall = new Set(), triedUpdate = new Set();
  let scanned = 0;

  for (let round = 0; round < 6; round++) {
    const all = scan(dir);
    scanned = all.length;
    for (const m of all) {
      if (m.broken && !seen.has('b' + m.file)) { seen.add('b' + m.file); add(m.name, 'jar okunamadı (bozuk olabilir): ' + m.error, false); }
      if (m.nonFabric && !seen.has('n' + m.file)) { seen.add('n' + m.file); add(m.name, 'Fabric modu değil (Forge/NeoForge için yapılmış olabilir), kullanılmaz', false); }
    }
    const mods = all.filter(m => m.id);
    let changed = false;
    const off = (m, why) => {
      if (m.gone || /DenezoClient-[^\\/]*\.jar$/i.test(m.file)) return;   // kilitli Denezo paketi kapatılmaz
      m.gone = true;
      if (autoFix) {
        const to = m.file + '.disabled';
        try { fs.rmSync(to, { force: true }); fs.renameSync(m.file, to); changed = true; add(m.name, why + ' → kapatıldı', true); }
        catch (e) { add(m.name, why + ' (kapatılamadı: ' + e.message + ')', false); }
      } else add(m.name, why + ' → kapatılması önerilir', false);
    };
    const live = () => mods.filter(m => !m.gone);

    // 1) yinelenen modlar: en yeni sürüm kalır
    const byId = new Map();
    for (const m of live()) { if (!byId.has(m.id)) byId.set(m.id, []); byId.get(m.id).push(m); }
    for (const list of byId.values()) {
      if (list.length < 2) continue;
      list.sort((a, b) => cmp(b.version, a.version));
      for (const old of list.slice(1)) off(old, `aynı mod birden fazla kez kurulu (${old.id} ${old.version}), en yenisi kalır`);
    }
    // 2) bilinen çakışmalar
    for (const [keep, drop] of KNOWN_CONFLICTS) {
      const k = live().find(m => m.id === keep || m.provides.includes(keep));
      const d = live().find(m => m.id === drop || m.provides.includes(drop));
      if (k && d) off(d, `${k.name} ile birlikte çalışmaz`);
    }
    // 3) sağlananlar
    const provided = new Map([['minecraft', gameVersion]]);
    for (const m of live()) { provided.set(m.id, m.version); for (const p of m.provides) provided.set(p, m.version); }
    const hasFabricApi = provided.has('fabric-api') || provided.has('fabric');
    const isProvided = id => provided.has(id) || id === 'fabricloader' || id === 'java' || (hasFabricApi && /^fabric(-|$)/.test(id));
    const skipVersion = id => id === 'fabricloader' || id === 'java' || (/^fabric-.+/.test(id) && id !== 'fabric-api');

    // 4) bağımlılıklar
    for (const m of live()) {
      for (const [dep, range] of Object.entries(m.depends)) {
        if (dep === 'java' || dep === 'fabricloader') continue;
        if (!isProvided(dep)) {
          if (autoFix && installMod && !triedInstall.has(dep)) {
            triedInstall.add(dep);
            try { await installMod(dep); add(m.name, `eksik bağımlılık '${dep}' kuruldu`, true); changed = true; continue; }
            catch { /* kurulamadı: aşağıda kapatılır */ }
          }
          if (triedInstall.has(dep) && !autoFix) continue;
          off(m, `gerekli '${dep}' bulunamadı`);
          continue;
        }
        if (skipVersion(dep) || satisfies(provided.get(dep), range)) continue;
        const need = Array.isArray(range) ? range.join(' veya ') : range;
        if (dep === 'minecraft') { off(m, `Minecraft ${gameVersion} ile uyumsuz (ister: ${need})`); continue; }
        const holder = live().find(x => x.id === dep || x.provides.includes(dep));
        if (autoFix && updateMod && holder && !triedUpdate.has(dep)) {
          triedUpdate.add(dep);
          try { if (await updateMod(dep, holder.file)) { add(m.name, `'${dep}' güncellendi (ister: ${need})`, true); changed = true; continue; } }
          catch { /* güncellenemedi */ }
        }
        off(m, `'${dep}' sürümü uyumsuz (var: ${provided.get(dep)}, ister: ${need})`);
      }
    }
    // 5) açık çakışmalar (breaks)
    for (const m of live()) {
      for (const [x, range] of Object.entries(m.breaks)) {
        if (!provided.has(x) || x === 'minecraft' || !satisfies(provided.get(x), range)) continue;
        const other = live().find(o => o !== m && (o.id === x || o.provides.includes(x)));
        if (!other) continue;
        const victim = PROTECT.has(m.id) && !PROTECT.has(other.id) ? other : m;
        off(victim, `${victim === m ? other.name : m.name} ile çakışıyor`);
      }
    }
    if (!changed || !autoFix) break;
  }
  return { issues, scanned, fixed: issues.filter(i => i.fixed).length };
}

module.exports = { run, scan, satisfies, cmp, readMod };
