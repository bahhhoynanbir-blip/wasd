'use strict';
const fs = require('fs');
const path = require('path');
const { P } = require('./paths');
const { getJson, download } = require('./util');
const { readJson, writeJson } = require('./store');
const mods = require('./mods');

const MODRINTH = () => process.env.DENEZO_MODRINTH || 'https://api.modrinth.com/v2';
const CF = () => process.env.DENEZO_CURSEFORGE || 'https://api.curseforge.com';
// Üç tür: mod, kaynak paketi, shader paketi. Her türün kendi klasörü ve kayıt dosyası var.
const TYPES = {
  mod: { dir: () => P.mods, mr: 'mod', cf: 6, exts: /\.jar(\.disabled)?$/i },
  resourcepack: { dir: () => P.resourcepacks, mr: 'resourcepack', cf: 12, exts: /\.zip(\.disabled)?$/i },
  shader: { dir: () => P.shaderpacks, mr: 'shader', cf: 6552, exts: /\.zip(\.disabled)?$/i },
};
const typeOf = t => TYPES[t || 'mod'] || (() => { throw new Error('Bilinmeyen tür: ' + t); })();
const REC = type => path.join(typeOf(type).dir(), '.denezo-library.json');
const loadRec = type => readJson(REC(type), {});
const saveRec = (r, type) => writeJson(REC(type), r);

function cfHeaders(key) {
  if (!key) throw new Error('CurseForge için API anahtarı gerekli (Ayarlar > Kütüphane).');
  return { 'x-api-key': key, Accept: 'application/json' };
}

// ------------------------------------------------------------ arama

async function searchModrinth(q, gameVersion, offset, type) {
  const f = [['project_type:' + typeOf(type).mr], ['versions:' + gameVersion]];
  if (!type || type === 'mod') f.splice(1, 0, ['categories:fabric']);
  const facets = JSON.stringify(f);
  const index = q ? 'relevance' : 'downloads';
  const url = `${MODRINTH()}/search?query=${encodeURIComponent(q || '')}&facets=${encodeURIComponent(facets)}&limit=20&offset=${offset | 0}&index=${index}`;
  const j = await getJson(url);
  return (j.hits || []).map(h => ({
    source: 'modrinth', id: h.project_id, slug: h.slug, name: h.title, summary: h.description,
    author: h.author, downloads: h.downloads, icon: h.icon_url || '', url: `https://modrinth.com/${typeOf(type).mr}/${h.slug}`,
  }));
}

async function searchCurseForge(q, gameVersion, offset, key, type) {
  const loader = !type || type === 'mod' ? '&modLoaderType=4' : '';
  const url = `${CF()}/v1/mods/search?gameId=432&classId=${typeOf(type).cf}${loader}&gameVersion=${encodeURIComponent(gameVersion)}`
    + `&searchFilter=${encodeURIComponent(q || '')}&sortField=${q ? 1 : 2}&sortOrder=desc&pageSize=20&index=${offset | 0}`;
  const j = await getJson(url, { headers: cfHeaders(key) });
  return (j.data || []).map(m => ({
    source: 'curseforge', id: String(m.id), slug: m.slug, name: m.name, summary: m.summary,
    author: m.authors && m.authors[0] ? m.authors[0].name : '', downloads: m.downloadCount,
    icon: m.logo ? m.logo.thumbnailUrl : '', url: (m.links && m.links.websiteUrl) || '',
    restricted: m.allowModDistribution === false,
  }));
}

async function search({ source, query, gameVersion, offset, curseforgeKey, type }) {
  const out = [];
  const notes = [];
  if (source !== 'curseforge') {
    try { out.push(...await searchModrinth(query, gameVersion, offset, type)); } catch (e) { notes.push('Modrinth: ' + e.message); }
  }
  if (source !== 'modrinth') {
    if (curseforgeKey) {
      try { out.push(...await searchCurseForge(query, gameVersion, offset, curseforgeKey, type)); } catch (e) { notes.push('CurseForge: ' + e.message); }
    } else if (source === 'curseforge') {
      notes.push('CurseForge için Ayarlar sayfasından API anahtarı gir.');
    }
  }
  const rec = loadRec(type);
  const have = new Set(Object.keys(rec));
  for (const m of out) m.installed = have.has(m.source + ':' + m.id);
  if (source === 'all') out.sort((a, b) => (b.downloads || 0) - (a.downloads || 0));
  return { results: out, notes };
}

// ------------------------------------------------------------ kurulum

function isManagedSlug(slug) {
  const m = readJson(path.join(P.mods, '.denezo-managed.json'), {});
  return !!m[slug];
}

async function installModrinth(id, gameVersion, depth, state) {
  const key = 'modrinth:' + id;
  if (state.seen.has(key)) return;
  state.seen.add(key);
  const rec = loadRec('mod');
  if (rec[key] && fs.existsSync(path.join(P.mods, rec[key].file))) return;

  const proj = await getJson(`${MODRINTH()}/project/${id}`);
  if (isManagedSlug(proj.slug)) return;
  const q = `loaders=${encodeURIComponent('["fabric"]')}&game_versions=${encodeURIComponent(JSON.stringify([gameVersion]))}`;
  const vs = await getJson(`${MODRINTH()}/project/${proj.id}/version?${q}`);
  if (!Array.isArray(vs) || !vs.length) throw new Error(`${proj.title}: ${gameVersion} için Fabric sürümü yok`);
  const v = vs.find(x => x.version_type === 'release') || vs[0];
  const f = v.files.find(x => x.primary) || v.files[0];

  if (depth < 3) {
    for (const d of v.dependencies || []) {
      if (d.dependency_type !== 'required' || !d.project_id) continue;
      try { await installModrinth(d.project_id, gameVersion, depth + 1, state); }
      catch (e) { state.warnings.push(`Bağımlılık kurulamadı: ${e.message}`); }
    }
  }
  await download(f.url, path.join(P.mods, f.filename), { sha1: f.hashes && f.hashes.sha1 });
  const r = loadRec('mod');
  r[key] = { source: 'modrinth', id: proj.id, name: proj.title, file: f.filename, version: v.version_number };
  saveRec(r, 'mod');
  state.installed.push(proj.title);
}

async function installCurseForge(id, gameVersion, key, depth, state) {
  const rk = 'curseforge:' + id;
  if (state.seen.has(rk)) return;
  state.seen.add(rk);
  const rec = loadRec('mod');
  if (rec[rk] && fs.existsSync(path.join(P.mods, rec[rk].file))) return;
  const h = cfHeaders(key);

  const mod = await getJson(`${CF()}/v1/mods/${id}`, { headers: h });
  const m = mod.data;
  if (isManagedSlug(m.slug)) return;
  const files = await getJson(`${CF()}/v1/mods/${id}/files?gameVersion=${encodeURIComponent(gameVersion)}&modLoaderType=4&pageSize=20`, { headers: h });
  const list = (files.data || []).sort((a, b) => new Date(b.fileDate) - new Date(a.fileDate));
  const f = list.find(x => x.releaseType === 1) || list[0];
  if (!f) throw new Error(`${m.name}: ${gameVersion} için Fabric dosyası yok`);

  let url = f.downloadUrl;
  if (!url) {
    try { url = (await getJson(`${CF()}/v1/mods/${id}/files/${f.id}/download-url`, { headers: h })).data; } catch { url = null; }
  }
  if (!url) {
    throw new Error(`${m.name}: yazarı API ile indirmeye izin vermiyor. Siteden elle indir: ${(m.links && m.links.websiteUrl) || 'curseforge.com'}`);
  }
  if (depth < 3) {
    for (const d of f.dependencies || []) {
      if (d.relationType !== 3) continue;
      try { await installCurseForge(String(d.modId), gameVersion, key, depth + 1, state); }
      catch (e) { state.warnings.push(`Bağımlılık kurulamadı: ${e.message}`); }
    }
  }
  const sha1 = (f.hashes || []).find(x => x.algo === 1);
  await download(url, path.join(P.mods, f.fileName), { sha1: sha1 && sha1.value });
  const r = loadRec('mod');
  r[rk] = { source: 'curseforge', id: String(id), name: m.name, file: f.fileName, version: f.displayName || '' };
  saveRec(r, 'mod');
  state.installed.push(m.name);
}

/** Kaynak/shader paketi: tek dosya, bağımlılık yok. Tam sürüm yoksa en yeniyi kurar ve uyarır. */
async function installPack(source, id, gameVersion, key, type, state) {
  const dir = typeOf(type).dir();
  fs.mkdirSync(dir, { recursive: true });
  let name, file, url, sha1, version = '', pid = id;
  if (source === 'modrinth') {
    const proj = await getJson(`${MODRINTH()}/project/${id}`);
    pid = proj.id; name = proj.title;
    let vs = await getJson(`${MODRINTH()}/project/${proj.id}/version?game_versions=${encodeURIComponent(JSON.stringify([gameVersion]))}`);
    if (!Array.isArray(vs) || !vs.length) {
      vs = await getJson(`${MODRINTH()}/project/${proj.id}/version`);
      if (!Array.isArray(vs) || !vs.length) throw new Error(`${name}: indirilebilir sürüm yok`);
      state.warnings.push(`${name}: ${gameVersion} için özel sürüm yok, en yeni sürüm kuruldu (çalışmayabilir)`);
    }
    const v = vs.find(x => x.version_type === 'release') || vs[0];
    const f = v.files.find(x => x.primary) || v.files[0];
    file = f.filename; url = f.url; sha1 = f.hashes && f.hashes.sha1; version = v.version_number;
  } else {
    const h = cfHeaders(key);
    const m = (await getJson(`${CF()}/v1/mods/${id}`, { headers: h })).data;
    name = m.name;
    const files = await getJson(`${CF()}/v1/mods/${id}/files?gameVersion=${encodeURIComponent(gameVersion)}&pageSize=20`, { headers: h });
    const list = (files.data || []).sort((a, b) => new Date(b.fileDate) - new Date(a.fileDate));
    const f = list.find(x => x.releaseType === 1) || list[0];
    if (!f) throw new Error(`${name}: ${gameVersion} için dosya yok`);
    url = f.downloadUrl;
    if (!url) { try { url = (await getJson(`${CF()}/v1/mods/${id}/files/${f.id}/download-url`, { headers: h })).data; } catch { url = null; } }
    if (!url) throw new Error(`${name}: yazarı API ile indirmeye izin vermiyor. Siteden elle indir: ${(m.links && m.links.websiteUrl) || 'curseforge.com'}`);
    const h1 = (f.hashes || []).find(x => x.algo === 1);
    file = f.fileName; sha1 = h1 && h1.value; version = f.displayName || '';
  }
  file = path.basename(file);
  await download(url, path.join(dir, file), { sha1 });
  const r = loadRec(type);
  r[source + ':' + pid] = { source, id: String(pid), name, file, version };
  saveRec(r, type);
  state.installed.push(name);
  state.files.push(file);
}

async function install({ source, id, gameVersion, curseforgeKey, type }) {
  type = type || 'mod';
  const state = { seen: new Set(), installed: [], warnings: [], files: [], type };
  if (type !== 'mod') {
    if (source !== 'modrinth' && source !== 'curseforge') throw new Error('Bilinmeyen kaynak');
    await installPack(source, id, gameVersion, curseforgeKey, type, state);
    return state;
  }
  fs.mkdirSync(P.mods, { recursive: true });
  if (source === 'modrinth') await installModrinth(id, gameVersion, 0, state);
  else if (source === 'curseforge') await installCurseForge(id, gameVersion, curseforgeKey, 0, state);
  else throw new Error('Bilinmeyen kaynak');
  return state;
}

function list(type) {
  type = type || 'mod';
  if (type === 'mod') {
    const rec = loadRec('mod');
    const byFile = {};
    for (const r of Object.values(rec)) byFile[r.file] = r;
    return mods.listMods().map(m => {
      const base = m.enabled ? m.file : m.file.slice(0, -'.disabled'.length);
      const r = byFile[base];
      return { ...m, source: r ? r.source : (m.managed ? 'denezo' : 'local'), title: r ? r.name : m.name, version: r ? r.version : '' };
    });
  }
  const t = typeOf(type), dir = t.dir();
  fs.mkdirSync(dir, { recursive: true });
  const byFile = {};
  for (const r of Object.values(loadRec(type))) byFile[r.file] = r;
  return fs.readdirSync(dir).filter(f => t.exts.test(f)).sort((a, b) => a.localeCompare(b)).map(f => {
    const enabled = !/\.disabled$/i.test(f);
    const base = enabled ? f : f.slice(0, -'.disabled'.length);
    const r = byFile[base];
    return { file: f, name: base.replace(/\.zip$/i, ''), enabled, managed: false, source: r ? r.source : 'local', title: r ? r.name : base.replace(/\.zip$/i, ''), version: r ? r.version : '' };
  });
}

function safeIn(dir, f) {
  const b = path.basename(f);
  if (b !== f || b.includes('..')) throw new Error('Geçersiz dosya adı');
  return path.join(dir, b);
}

function toggle(type, file, enabled) {
  type = type || 'mod';
  if (type === 'mod') return mods.setEnabled(file, enabled);
  const from = safeIn(typeOf(type).dir(), file);
  const to = enabled ? from.replace(/\.disabled$/i, '') : from.replace(/(\.zip)?$/i, '.zip').replace(/(\.disabled)?$/, '.disabled');
  if (from !== to && fs.existsSync(from)) fs.renameSync(from, to);
}

function remove(file, type) {
  type = type || 'mod';
  const base = file.replace(/\.disabled$/i, '');
  if (type === 'mod') mods.removeMod(file);
  else fs.rmSync(safeIn(typeOf(type).dir(), file), { force: true });
  const rec = loadRec(type);
  for (const [k, r] of Object.entries(rec)) if (r.file === base) delete rec[k];
  saveRec(rec, type);
}

function addLocal(src, type) {
  type = type || 'mod';
  if (type === 'mod') return mods.addLocal(src);
  if (!/\.zip$/i.test(src)) throw new Error('Sadece .zip dosyaları eklenir');
  const dir = typeOf(type).dir();
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(src, path.join(dir, path.basename(src)));
}

module.exports = { search, install, list, remove, toggle, addLocal, TYPES };
