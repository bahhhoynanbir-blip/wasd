'use strict';
// Normal .minecraft klasöründen ayar, sunucu listesi, paketler ve (isteğe bağlı) dünyaları kopyalar. Var olan dosyanın üstüne YAZMAZ.
const fs = require('fs');
const path = require('path');
const { P } = require('./paths');

const ITEMS = [
  { id: 'options', name: 'Oyun ayarları (options.txt)', rel: 'options.txt' },
  { id: 'servers', name: 'Sunucu listesi', rel: 'servers.dat' },
  { id: 'resourcepacks', name: 'Doku paketleri', rel: 'resourcepacks' },
  { id: 'shaderpacks', name: 'Shader paketleri', rel: 'shaderpacks' },
  { id: 'saves', name: 'Dünyalar', rel: 'saves' },
];

function source() {
  if (process.env.DENEZO_MC_DIR) return process.env.DENEZO_MC_DIR;
  const base = process.env.APPDATA || path.join(process.env.HOME || '.', '.config');
  return path.join(base, '.minecraft');
}

function bytes(p) {
  let t = 0;
  try {
    const st = fs.lstatSync(p);
    if (st.isSymbolicLink()) return 0;
    if (!st.isDirectory()) return st.size;
    for (const e of fs.readdirSync(p)) t += bytes(path.join(p, e));
  } catch { /* yok */ }
  return t;
}

function detect() {
  const src = source();
  return ITEMS.map(i => {
    const f = path.join(src, i.rel);
    return { id: i.id, name: i.name, found: fs.existsSync(f), bytes: fs.existsSync(f) ? bytes(f) : 0 };
  });
}

// Var olanı korur: aynı adlı dosya/klasör hedefte varsa atlanır.
function copyNew(from, to) {
  let n = 0;
  const st = fs.lstatSync(from);
  if (st.isSymbolicLink()) return 0;
  if (st.isDirectory()) {
    fs.mkdirSync(to, { recursive: true });
    for (const e of fs.readdirSync(from)) n += copyNew(path.join(from, e), path.join(to, e));
    return n;
  }
  if (fs.existsSync(to)) return 0;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  return 1;
}

function run(ids) {
  const src = source();
  const done = {};
  for (const i of ITEMS) {
    if (!ids.includes(i.id)) continue;
    const f = path.join(src, i.rel);
    if (!fs.existsSync(f)) { done[i.id] = 0; continue; }
    done[i.id] = copyNew(f, path.join(P.game, i.rel));
  }
  return done;
}

module.exports = { detect, run, source };
