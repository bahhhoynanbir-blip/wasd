'use strict';
// Denezo profili: D Point bakiyesi, sahip olunan kozmetikler, kurucu rozeti.
// Dosya oyunla paylaşılır (game/config/denezo-profile.json); HMAC imzası dosyanın kazara/basit değişikliğini yakalar.
// NOT: İstemci tarafı bir ekonomi gerçek güvenlik değildir; anahtar mod içinde durur. Gerçek koruma sunucu ister.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { P } = require('./paths');

const KEY = 'denezo-profile-v1-k7Qx';
const SALT = 'denezo-founder-v1';
const HASH = '5cc4ed6d25b7edc8adc6da882857d833d5167b8ac323d397e9b64ede6b202b9e';

const file = () => path.join(P.config, 'denezo-profile.json');

function sign(p) {
  const owned = [...(p.owned || [])].sort().join(',');
  return crypto.createHmac('sha256', KEY).update(`${p.dp}|${owned}|${p.founder ? 1 : 0}`).digest('hex');
}

function blank() { return { dp: 0, owned: [], founder: false }; }

/** İmza bozuksa (elle düzenlenmişse) profil sıfırlanır. */
function read() {
  try {
    const j = JSON.parse(fs.readFileSync(file(), 'utf8'));
    const p = { dp: Math.max(0, Math.floor(Number(j.dp) || 0)), owned: Array.isArray(j.owned) ? j.owned.map(String) : [], founder: j.founder === true };
    if (j.sig !== sign(p)) return blank();
    return p;
  } catch { return blank(); }
}

function write(p) {
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  fs.writeFileSync(file(), JSON.stringify({ ...p, sig: sign(p) }, null, 2));
  return p;
}

function checkCode(code) {
  const got = crypto.scryptSync(String(code || '').trim(), SALT, 32);
  return crypto.timingSafeEqual(got, Buffer.from(HASH, 'hex'));
}

/** Doğru kodla kurucu olur (kurucu rozeti + D Point ekleme yetkisi). */
function unlockFounder(code) {
  if (!checkCode(code)) return false;
  const p = read(); p.founder = true; write(p); return true;
}

function lockFounder() { const p = read(); p.founder = false; write(p); return true; }

function addDp(n) {
  const p = read();
  if (!p.founder) throw new Error('Sadece kurucu D Point ekleyebilir');
  n = Math.floor(Number(n));
  if (!Number.isFinite(n) || n < 1 || n > 1e9) throw new Error('Miktar 1 ile 1.000.000.000 arasında olmalı');
  p.dp += n; write(p); return p;
}

module.exports = { read, write, sign, unlockFounder, lockFounder, addDp, checkCode };
