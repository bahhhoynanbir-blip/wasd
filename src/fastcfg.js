'use strict';
// Mod ayarlarını "en hızlı" yapar ve oyunu kasan seçenekleri kapatır. Sadece bilinen anahtarlara dokunur; diğerleri korunur.
const fs = require('fs');
const path = require('path');
const { P } = require('./paths');

// Sodium: en hızlı ayarlar. Bilinmeyen anahtarlar Sodium tarafından yok sayılır.
const SODIUM = {
  quality: { weather_quality: 'FAST', leaves_quality: 'FAST', enable_vignette: false, use_quad_normals_for_shading: false },
  performance: {
    chunk_builder_threads: 0, always_defer_chunk_updates_v2: true, animate_only_visible_textures: true,
    use_entity_culling: true, use_fog_occlusion: true, use_block_face_culling: true, use_no_error_g_l_context: true,
  },
  advanced: { enable_memory_tracing: false, use_advanced_staging_buffers: true, cpu_render_ahead_limit: 3 },
};

function deepMerge(dst, src) {
  for (const [k, v] of Object.entries(src)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) dst[k] = deepMerge(dst[k] && typeof dst[k] === 'object' ? dst[k] : {}, v);
    else dst[k] = v;
  }
  return dst;
}

function writeMerged(file, patch) {
  let cur = {};
  try { cur = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* yok ya da bozuk: baştan */ }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(deepMerge(cur, patch), null, 2));
}

/** Oyunu kasan seçenekler: hızlı grafik, AO, gölge, parçacık, uzak varlıklar. */
const LAG_OPTIONS = {
  graphicsMode: '0',          // hızlı
  ao: 'false',
  entityShadows: 'false',
  particles: '2',             // en az
  biomeBlendRadius: '0',
  entityDistanceScaling: '0.5',
  mipmapLevels: '0',
  maxFps: '260',              // sınırsız
  enableVsync: 'false',
  renderClouds: '"false"',
  fancyGraphics: 'false',
};
// Sadece düşürülür (kullanıcı zaten daha düşükse dokunulmaz)
const CAPS = { renderDistance: 10, simulationDistance: 8 };

// "Kaliteyi koru" modunda sadece görüntüyü bozmayan ayarlar uygulanır.
const SAFE_KEYS = ['maxFps', 'enableVsync'];

function applyLagOptions(keep) {
  const file = path.join(P.game, 'options.txt');
  let lines = [];
  try { lines = fs.readFileSync(file, 'utf8').split(/\r?\n/); } catch { /* yok */ }
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  for (const [k, v] of Object.entries(LAG_OPTIONS)) {
    if (keep && !SAFE_KEYS.includes(k)) continue;
    const i = lines.findIndex(l => l.startsWith(k + ':'));
    if (i >= 0) lines[i] = `${k}:${v}`; else lines.push(`${k}:${v}`);
  }
  for (const [k, cap] of Object.entries(keep ? {} : CAPS)) {
    const i = lines.findIndex(l => l.startsWith(k + ':'));
    const cur = i >= 0 ? parseInt(lines[i].slice(k.length + 1), 10) : NaN;
    if (!(cur <= cap)) { if (i >= 0) lines[i] = `${k}:${cap}`; else lines.push(`${k}:${cap}`); }
  }
  fs.mkdirSync(P.game, { recursive: true });
  fs.writeFileSync(file, lines.join('\n') + '\n');
}

/** settings.autoFast açıksa uygular. Dönen: yapılan işlerin listesi. */
function apply(settings) {
  const done = [];
  if (!settings.autoFast) return done;
  const keep = settings.keepQuality !== false;
  const sod = keep ? { performance: SODIUM.performance, advanced: SODIUM.advanced } : SODIUM;
  writeMerged(path.join(P.config, 'sodium-options.json'), sod); done.push(keep ? 'Sodium hız ayarları (kalite korunur)' : 'Sodium en hızlı');
  applyLagOptions(keep); done.push(keep ? 'FPS sınırı ve VSync kapatıldı (grafik kalitesi aynı)' : 'Kasan oyun ayarları kapatıldı');
  return done;
}

module.exports = { apply, applyLagOptions, SODIUM, LAG_OPTIONS };
