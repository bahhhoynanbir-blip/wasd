'use strict';
const fs = require('fs');
const path = require('path');
const { P } = require('./paths');

// ------------------------------------------------------------ JVM profilleri

const G1 = heapMb => [
  '-XX:+UseG1GC', '-XX:+ParallelRefProcEnabled', '-XX:MaxGCPauseMillis=50', '-XX:+UnlockExperimentalVMOptions',
  '-XX:+DisableExplicitGC', '-XX:G1NewSizePercent=30', '-XX:G1MaxNewSizePercent=40',
  `-XX:G1HeapRegionSize=${heapMb >= 6144 ? 16 : 8}M`, '-XX:G1ReservePercent=20', '-XX:G1HeapWastePercent=5',
  '-XX:G1MixedGCCountTarget=4', '-XX:InitiatingHeapOccupancyPercent=15', '-XX:G1MixedGCLiveThresholdPercent=90',
  '-XX:G1RSetUpdatingPauseTimePercent=5', '-XX:SurvivorRatio=32', '-XX:+PerfDisableSharedMem', '-XX:MaxTenuringThreshold=1',
];

/** profile: default | g1 | zgc. Dönen dizi -Xmx ile başlar. */
function jvmFlags(profile, ramMb, javaMajor = 21) {
  const ram = Math.max(1024, Number(ramMb) || 4096);
  // Kaliteye dokunmayan ortak ayarlar: büyük JIT önbelleği (çok modlu paketlerde yeniden derlemeyi azaltır),
  // IPv4 tercihi (LAN / Radmin / ZeroTier bağlantısını hızlandırır ve sorunlarını azaltır)
  const base = ['-Dfile.encoding=UTF-8', '-XX:ReservedCodeCacheSize=400M', '-Djava.net.preferIPv4Stack=true'];
  if (profile === 'g1') return [`-Xmx${ram}M`, `-Xms${ram}M`, ...G1(ram), ...base];
  if (profile === 'zgc') {
    // Nesil destekli ZGC Java 21-22'de bayrakla açılır; 23+ varsayılan olduğundan bayrak verilmez.
    const z = ['-XX:+UseZGC'];
    if (javaMajor >= 21 && javaMajor < 23) z.push('-XX:+ZGenerational');
    return [`-Xmx${ram}M`, `-Xms${Math.round(ram / 2)}M`, ...z, '-XX:+DisableExplicitGC', ...base];
  }
  return [`-Xmx${ram}M`, `-Xms${Math.min(1024, Math.round(ram / 4))}M`, '-XX:+UseG1GC', ...base];
}

/** Mod sayısına ve bilgisayarın RAM'ine göre oyun belleği (MB). Sistem RAM'inin yarısını ve 12 GB'ı geçmez. */
function autoRam(totalMb, modCount) {
  const want = 3072 + 45 * Math.max(0, modCount | 0);
  const cap = Math.min(12288, Math.floor((Number(totalMb) || 8192) * 0.5));
  return Math.max(2048, Math.min(want, cap)) - (Math.max(2048, Math.min(want, cap)) % 256);
}

// ------------------------------------------------------------ hazır ayarlar

const PRESETS = {
  standard: {
    label: 'Standart',
    settings: { jvmProfile: 'default', tuneOptions: false, perfPreset: 'standard' },
    mods: {},
  },
  balanced: {
    label: 'Dengeli',
    settings: { jvmProfile: 'g1', tuneOptions: true, perfPreset: 'balanced', renderDistance: 12, simDistance: 8, maxFps: 144, vsync: false, lowDetail: false },
    mods: { sodium: true, lithium: true, 'ferrite-core': true, modernfix: true },
  },
  max: {
    label: 'Maksimum',
    settings: { jvmProfile: 'g1', tuneOptions: true, perfPreset: 'max', renderDistance: 8, simDistance: 5, maxFps: 260, vsync: false, lowDetail: true },
    mods: { sodium: true, lithium: true, 'ferrite-core': true, modernfix: true, entityculling: true, immediatelyfast: true, 'dynamic-fps': true, krypton: true },
  },
};

function presetPatch(name, current) {
  const p = PRESETS[name];
  if (!p) throw new Error('Bilinmeyen hazır ayar: ' + name);
  return { ...p.settings, mods: { ...(current && current.mods), ...p.mods } };
}

// ------------------------------------------------------------ options.txt

/** maxFps 260 = sınırsız. Sadece kesin bildiğimiz anahtarlar yazılır; diğer satırlar korunur. */
function optionLines(s) {
  const o = {
    renderDistance: clamp(s.renderDistance, 2, 32, 12),
    simulationDistance: clamp(s.simDistance, 5, 32, 8),
    maxFps: clamp(s.maxFps, 10, 260, 260),
    enableVsync: s.vsync ? 'true' : 'false',
  };
  if (s.lowDetail) {
    o.entityShadows = 'false';
    o.particles = '2';
    o.biomeBlendRadius = '0';
    o.mipmapLevels = '0';
  }
  return o;
}

function clamp(v, lo, hi, def) {
  const n = Number(v);
  return Math.max(lo, Math.min(hi, Number.isFinite(n) && v !== '' && v != null ? Math.round(n) : def));
}

function applyOptions(settings) {
  if (!settings.tuneOptions) return false;
  const file = path.join(P.game, 'options.txt');
  let lines = [];
  try { lines = fs.readFileSync(file, 'utf8').split(/\r?\n/); } catch { /* yok */ }
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  for (const [k, v] of Object.entries(optionLines(settings))) {
    const i = lines.findIndex(l => l.startsWith(k + ':'));
    if (i >= 0) lines[i] = `${k}:${v}`; else lines.push(`${k}:${v}`);
  }
  fs.mkdirSync(P.game, { recursive: true });
  fs.writeFileSync(file, lines.join('\n') + '\n');
  return true;
}

module.exports = { autoRam, jvmFlags, PRESETS, presetPatch, optionLines, applyOptions };
