'use strict';
// Arkadaş listesi (yerel) ve LAN paylaşımı için bu bilgisayarın adresleri. Sunucu/hesap gerektirmez.
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { P } = require('./paths');

const FILE = () => path.join(P.root, 'friends.json');
const ADDR = /^[A-Za-z0-9.\-]{1,253}(:\d{1,5})?$/;

function list() {
  try { const a = JSON.parse(fs.readFileSync(FILE(), 'utf8')); return Array.isArray(a) ? a : []; } catch { return []; }
}

function save(arr) { fs.mkdirSync(P.root, { recursive: true }); fs.writeFileSync(FILE(), JSON.stringify(arr, null, 2)); }

function normAddr(a) {
  a = String(a || '').trim();
  if (!ADDR.test(a)) throw new Error('Adres geçersiz. Örnek: 192.168.1.20:54321');
  const m = a.match(/:(\d+)$/);
  if (m && (+m[1] < 1 || +m[1] > 65535)) throw new Error('Port 1-65535 olmalı');
  return a;
}

function add({ name, addr, note }) {
  name = String(name || '').trim().slice(0, 32);
  if (!name) throw new Error('Arkadaş adı boş olamaz');
  const arr = list();
  const f = { id: crypto.randomBytes(6).toString('hex'), name, addr: addr ? normAddr(addr) : '', note: String(note || '').slice(0, 80) };
  arr.push(f); save(arr); return f;
}

function update(id, { addr }) {
  const arr = list(); const f = arr.find(x => x.id === id);
  if (!f) throw new Error('Arkadaş bulunamadı');
  f.addr = addr ? normAddr(addr) : ''; save(arr); return f;
}

function remove(id) { save(list().filter(x => x.id !== id)); return true; }

/** Dünyayı LAN'a açınca arkadaşların bağlanacağı olası adresler (yerel ağ, Radmin/ZeroTier/Hamachi dahil). */
function localAddrs() {
  const out = [];
  for (const [name, arr] of Object.entries(os.networkInterfaces())) {
    for (const i of arr || []) if (i.family === 'IPv4' && !i.internal) out.push({ iface: name, ip: i.address });
  }
  return out;
}

module.exports = { list, add, update, remove, localAddrs, normAddr };
