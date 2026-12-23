'use strict';
const fs = require('fs');
const { P, ensure } = require('./paths');

const DEFAULTS = {
  ramMb: 4096,
  autoRam: true,          // mod sayısına ve bilgisayar RAM'ine göre otomatik bellek
  javaPath: '',
  clientId: '',
  autoServer: '',
  closeOnLaunch: false,
  gameVersion: '1.21.11',
  mods: { sodium: true, lithium: true, iris: false, modmenu: false },
  bundled: true,
  background: '',
  curseforgeKey: '',
  autoRejoin: true,
  rejoinDelay: 5,
  rejoinMax: 10,
  jvmProfile: 'default',
  tuneOptions: false,
  perfPreset: 'standard',
  renderDistance: 12,
  simDistance: 8,
  maxFps: 260,
  vsync: false,
  lowDetail: false,
  gpuPref: 0,
  autoFixMods: true,
  skinName: '',
  skinModel: 'default',
  skinMode: 'auto',
  highPriority: true,
  autoFast: true, boostMods: true, keepQuality: true, calm: false,   // mod ayarlarını en hızlıya al, kasan oyun ayarlarını kapat
};

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}

function writeJson(file, obj) {
  ensure();
  fs.mkdirSync(require('path').dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2));
  fs.renameSync(tmp, file);
}

function getSettings() {
  const s = readJson(P.settings, {});
  return { ...DEFAULTS, ...s, mods: { ...DEFAULTS.mods, ...(s.mods || {}) } };
}

function setSettings(patch) {
  const cur = getSettings();
  const next = { ...cur, ...patch, mods: { ...cur.mods, ...(patch.mods || {}) } };
  next.ramMb = Math.max(1024, Math.min(32768, Math.round(Number(next.ramMb) || 4096)));
  writeJson(P.settings, next);
  return next;
}

module.exports = { getSettings, setSettings, readJson, writeJson, DEFAULTS };
