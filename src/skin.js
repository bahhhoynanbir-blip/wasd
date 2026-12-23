'use strict';
// Skin: Microsoft hesabında Mojang'dan gelir. Çevrimdışı hesapta kullanıcı adından Mojang'da arar
// (o adın gerçek skini varsa) ya da kendi PNG dosyası seçilir. Sadece kendi ekranında önizleme içindir;
// çevrimdışı sunucuda başkalarına görünen skin sunucuya bağlıdır.
const fs = require('fs');
const path = require('path');
const { P } = require('./paths');
const { getJson, download } = require('./util');

const API = () => process.env.DENEZO_MOJANG_API || 'https://api.mojang.com';
const SESSION = () => process.env.DENEZO_MOJANG_SESSION || 'https://sessionserver.mojang.com';

function checkPng(buf) {
  if (buf.length < 100 || buf.readUInt32BE(0) !== 0x89504e47) throw new Error('Bu bir PNG dosyası değil');
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  if (w !== 64 || (h !== 64 && h !== 32)) throw new Error(`Skin 64x64 (veya eski 64x32) olmalı, bu ${w}x${h}`);
  return { w, h };
}

/** Kullanıcı adından { url, model } bulur; yoksa null. */
async function lookup(name) {
  if (!/^[A-Za-z0-9_]{3,16}$/.test(name || '')) throw new Error('Geçersiz kullanıcı adı');
  let prof;
  try { prof = await getJson(`${API()}/users/profiles/minecraft/${encodeURIComponent(name)}`); } catch { return null; }
  if (!prof || !prof.id) return null;
  const j = await getJson(`${SESSION()}/session/minecraft/profile/${prof.id}`);
  const prop = (j.properties || []).find(p => p.name === 'textures');
  if (!prop) return null;
  const tex = JSON.parse(Buffer.from(prop.value, 'base64').toString('utf8'));
  const s = tex.textures && tex.textures.SKIN;
  if (!s || !s.url) return null;
  return { url: s.url, model: s.metadata && s.metadata.model === 'slim' ? 'slim' : 'default' };
}

const dataUrl = file => 'data:image/png;base64,' + fs.readFileSync(file).toString('base64');

/** Gösterilecek skin: { dataUrl, model, source } ya da null (arayüz kendi varsayılanını çizer). */
async function current(account, settings) {
  if (!account) return null;
  const cache = path.join(P.root, 'skin.png');
  if (account.type !== 'offline') {
    if (!account.skinUrl) return null;
    try { await download(account.skinUrl, cache); } catch { /* önbellek */ }
    return fs.existsSync(cache) ? { dataUrl: dataUrl(cache), model: account.skinModel, source: 'microsoft' } : null;
  }
  if (settings.skinMode === 'file' && fs.existsSync(P.customSkin)) {
    return { dataUrl: dataUrl(P.customSkin), model: settings.skinModel === 'slim' ? 'slim' : 'default', source: 'file' };
  }
  if (settings.skinMode === 'none') return null;
  const who = settings.skinName || account.name;
  const off = path.join(P.root, 'skin-' + who.toLowerCase() + '.png');
  try {
    const found = await lookup(who);
    if (found) { await download(found.url, off); fs.writeFileSync(off + '.json', JSON.stringify({ model: found.model })); }
  } catch { /* ağ yok: önbellek */ }
  if (!fs.existsSync(off)) return null;
  let model = 'default';
  try { model = JSON.parse(fs.readFileSync(off + '.json', 'utf8')).model; } catch { /* varsayılan */ }
  return { dataUrl: dataUrl(off), model, source: 'name' };
}

function useFile(src) {
  const buf = fs.readFileSync(src);
  checkPng(buf);
  fs.mkdirSync(P.root, { recursive: true });
  fs.writeFileSync(P.customSkin, buf);
}

module.exports = { lookup, current, useFile, checkPng };
