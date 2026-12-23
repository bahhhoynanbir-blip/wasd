'use strict';
// Windows "Grafik ayarları" tercihi: javaw.exe için yüksek performanslı (ayrı) veya güç tasarruflu ekran kartı seçer.
const { execFile } = require('child_process');

const KEY = 'HKCU\\Software\\Microsoft\\DirectX\\UserGpuPreferences';

function run(cmd, args, exec = execFile) {
  return new Promise((resolve, reject) => {
    exec(cmd, args, { windowsHide: true, timeout: 15000 }, (err, stdout) => (err ? reject(err) : resolve(String(stdout || ''))));
  });
}

/** pref: 0 = Windows karar versin, 1 = güç tasarrufu, 2 = yüksek performans */
async function apply(exePath, pref, { platform = process.platform, exec = execFile } = {}) {
  if (platform !== 'win32' || !exePath) return false;
  pref = Number(pref) | 0;
  if (pref === 0) {
    try { await run('reg', ['delete', KEY, '/v', exePath, '/f'], exec); } catch { /* zaten yok */ }
    return true;
  }
  if (pref !== 1 && pref !== 2) throw new Error('Geçersiz ekran kartı tercihi');
  await run('reg', ['add', KEY, '/v', exePath, '/t', 'REG_SZ', '/d', `GpuPreference=${pref};`, '/f'], exec);
  return true;
}

async function list({ platform = process.platform, exec = execFile } = {}) {
  if (platform !== 'win32') return [];
  try {
    const out = await run('powershell', ['-NoProfile', '-Command', 'Get-CimInstance Win32_VideoController | ForEach-Object { $_.Name }'], exec);
    return out.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  } catch { return []; }
}

module.exports = { apply, list, KEY };
