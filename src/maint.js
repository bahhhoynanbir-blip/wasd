'use strict';
// Disk bakımı: klasör boyutlarını gösterir, sadece güvenli olanları (log, çökme raporu) temizler.
const fs = require('fs');
const path = require('path');
const { P } = require('./paths');

function targets() {
  return [
    { id: 'logs', name: 'Oyun günlükleri', dir: path.join(P.game, 'logs'), safe: true },
    { id: 'crash', name: 'Çökme raporları', dir: path.join(P.game, 'crash-reports'), safe: true },
    { id: 'llogs', name: 'Launcher günlükleri', dir: P.logs, safe: true },
    { id: 'shots', name: 'Ekran görüntüleri', dir: path.join(P.game, 'screenshots'), safe: false },
    { id: 'saves', name: 'Dünyalar (saves)', dir: path.join(P.game, 'saves'), safe: false },
    { id: 'mods', name: 'Modlar', dir: P.mods, safe: false },
    { id: 'runtime', name: 'Java çalışma ortamı', dir: P.runtime, safe: false },
    { id: 'versions', name: 'Sürümler', dir: P.versions, safe: false },
    { id: 'libraries', name: 'Kütüphaneler', dir: P.libraries, safe: false },
    { id: 'assets', name: 'Oyun varlıkları', dir: P.assets, safe: false },
  ];
}

function size(dir) {
  let total = 0;
  const stack = [dir];
  while (stack.length) {
    const d = stack.pop();
    let ents;
    try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { continue; }
    for (const e of ents) {
      const f = path.join(d, e.name);
      if (e.isSymbolicLink()) continue;
      if (e.isDirectory()) stack.push(f);
      else { try { total += fs.statSync(f).size; } catch { /* yok */ } }
    }
  }
  return total;
}

function scan() {
  return targets().map(t => ({ id: t.id, name: t.name, safe: t.safe, bytes: size(t.dir) }));
}

/** Sadece safe: true olan hedefler temizlenir; klasörün kendisi kalır. latest.log açık oyunda kilitliyse atlanır. */
function clean(ids) {
  let freed = 0;
  for (const t of targets()) {
    if (!t.safe || !ids.includes(t.id)) continue;
    let ents;
    try { ents = fs.readdirSync(t.dir, { withFileTypes: true }); } catch { continue; }
    for (const e of ents) {
      const f = path.join(t.dir, e.name);
      if (e.isSymbolicLink()) continue;
      const before = e.isDirectory() ? size(f) : (() => { try { return fs.statSync(f).size; } catch { return 0; } })();
      try { fs.rmSync(f, { recursive: true, force: true }); freed += before; } catch { /* kullanımda */ }
    }
  }
  return freed;
}

/** Açılışta: 14 günden eski günlükleri sessizce siler. */
function autoTrim(days = 14) {
  const limit = Date.now() - days * 86400000;
  let n = 0;
  for (const t of targets()) {
    if (!['logs', 'crash', 'llogs'].includes(t.id)) continue;
    let ents;
    try { ents = fs.readdirSync(t.dir, { withFileTypes: true }); } catch { continue; }
    for (const e of ents) {
      const f = path.join(t.dir, e.name);
      try { if (!e.isSymbolicLink() && fs.statSync(f).mtimeMs < limit) { fs.rmSync(f, { recursive: true, force: true }); n++; } } catch { /* kullanımda */ }
    }
  }
  return n;
}

module.exports = { scan, clean, autoTrim };
