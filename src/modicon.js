'use strict';
// Mod jar'ından ikonunu çıkarır (fabric.mod.json > icon). Data URL döner; bulamazsa ''.
const fs = require('fs');
const AdmZip = require('adm-zip');

const cache = new Map();   // dosya -> { mtime, url }
const MAX = 160 * 1024;

function pick(icon) {
  if (typeof icon === 'string') return icon;
  if (icon && typeof icon === 'object') {
    const keys = Object.keys(icon).map(Number).filter(Number.isFinite).sort((a, b) => b - a);
    // 128 civarı yeterli: en büyüğü değil, 256'dan küçük en büyüğü
    const k = keys.find(n => n <= 256) || keys[keys.length - 1];
    return k ? icon[String(k)] : '';
  }
  return '';
}

function iconFor(file) {
  try {
    const st = fs.statSync(file);
    const c = cache.get(file);
    if (c && c.mtime === st.mtimeMs) return c.url;
    let url = '';
    const zip = new AdmZip(file);
    const meta = zip.getEntry('fabric.mod.json');
    if (meta) {
      const j = JSON.parse(meta.getData().toString('utf8').replace(/^\uFEFF/, ''));
      const p = String(pick(j.icon) || '').replace(/^\/+/, '');
      const e = p && zip.getEntry(p);
      if (e && !e.isDirectory) {
        const buf = e.getData();
        if (buf.length <= MAX && /\.png$/i.test(p)) url = 'data:image/png;base64,' + buf.toString('base64');
      }
    }
    cache.set(file, { mtime: st.mtimeMs, url });
    return url;
  } catch { return ''; }
}

module.exports = { iconFor };
