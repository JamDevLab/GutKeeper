// Bild-Zugang: ein eigener Schlüssel je Konto, der ausschließlich die Statistik-Bilder öffnet (STATS_IMAGES=1).
// In der Datenbank steht nur der SHA-256-Hash; bei 256 zufälligen Bits ist kein langsamer Hash und keine Sperre gegen Raten nötig.
const crypto = require('node:crypto');
const cfg = require('./config');
const { U, q } = require('./db');
const { INSTANCE } = require('./instance');
const img = require('./stats-image');

const hash = (v) => crypto.createHash('sha256').update(v).digest('hex');
const RE_KEY = /^Bearer (gki_[A-Za-z0-9_-]{43})$/;

function create(user) {
  const key = 'gki_' + crypto.randomBytes(32).toString('base64url');
  U.setImgKey(user.id, hash(key));
  return key;
}
const revoke = (user) => U.setImgKey(user.id, '');

function owner(req) {
  const m = RE_KEY.exec(String(req.headers.authorization || ''));
  const u = m && U.byImgKey(hash(m[1]));
  if (!u || u.disabled || u.e2ee) return null;
  return cfg.MULTIUSER || u.id === U.owner().id ? u : null; // Einzelnutzer: nur das Hauptkonto
}

// Antwort auf /api/image/…: { code, json } oder { code, svg }
function handle(req, url) {
  if (!cfg.STATS_IMAGES || req.method !== 'GET') return { code: 404, json: { error: 'not-found' } };
  const u = owner(req);
  if (!u) return { code: 401, json: { error: 'key' } };
  const name = url.pathname.slice('/api/image/'.length);
  // id: bleibt für dasselbe Konto gleich, damit Home Assistant es nicht doppelt einrichtet
  if (name === 'info') return { code: 200, json: { id: hash(`${INSTANCE}:${u.id}`).slice(0, 24), name: cfg.MULTIUSER ? u.name : '', version: cfg.VERSION, views: Object.keys(img.VIEWS) } };
  const view = name.replace(/\.svg$/, '');
  if (!name.endsWith('.svg') || !Object.hasOwn(img.VIEWS, view)) return { code: 404, json: { error: 'not-found' } };
  const now = new Date(), { from, to } = img.range(now);
  return { code: 200, svg: img.render(view, q.range.all(u.id, from, to), { lang: url.searchParams.get('lang') === 'de' ? 'de' : 'en', now }) };
}

module.exports = { create, revoke, handle };
