// Statistik-Bilder für Home Assistant: Inhalt der SVGs und der eigene Zugangsschlüssel
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { render, range, TYPE_COLORS } = require('../server/stats-image');

const ROOT = path.join(__dirname, '..');
const PW = 'Sehr-geheim-123';
const procs = [];
after(() => procs.forEach((p) => p.kill()));

const NOW = new Date(2026, 10, 10, 18, 0);
const e = (date, time, consistency = 4, over = {}) => ({ date, time, consistency, ...over });
const texts = (svg) => [...svg.matchAll(/<text[^>]*>([^<]*)</g)].map((m) => m[1]);
const blocks = (svg) => TYPE_COLORS.slice(1).reduce((n, c) => n + svg.split(`fill="${c}"`).length - 1, 0);

test('Bild „Heute“: Anzahl, letzter Stuhlgang, leere Daten, viele Einträge', () => {
  const t = texts(render('today', [e('2026-11-09', '21:00'), e('2026-11-10', '08:30', 3), e('2026-11-10', '14:10', 0)], { now: NOW }));
  assert.ok(t.includes('1'), 'Einträge ohne Stuhl zählen nicht'); assert.ok(t.includes('Heute, 08:30'));
  assert.ok(texts(render('today', [e('2026-11-09', '21:00')], { now: NOW })).includes('Gestern, 21:00'));
  assert.ok(texts(render('today', [e('2026-11-09', '21:00')], { now: NOW, lang: 'en' })).includes('Yesterday, 21:00'));
  assert.ok(texts(render('today', [], { now: NOW })).includes('Keiner in den letzten 60 Tagen'));
  const many = render('today', Array.from({ length: 9 }, () => e('2026-11-10', '08:00')), { now: NOW });
  assert.ok(texts(many).includes('+3')); assert.equal(blocks(many), 6);
});

test('Bilder „7 Tage“ und „30 Tage“: Zeitraum, Durchschnitt, ein Block je Stuhlgang', () => {
  const rows = [e('2026-10-11', '08:00', 7), e('2026-10-12', '08:00', 6), e('2026-11-03', '08:00', 1), e('2026-11-04', '08:00', 2), e('2026-11-10', '09:00', 4), e('2026-11-11', '09:00', 4)];
  const week = render('week', rows, { now: NOW }), month = render('month', rows, { now: NOW });
  assert.equal(blocks(week), 2, 'nur 4. bis 10. November'); assert.ok(texts(week).includes('3,0')); assert.ok(texts(week).includes('0,3'));
  assert.equal(blocks(month) - 7, 4, 'ab 12. Oktober, ohne die 7 Farben der Legende');
  assert.ok(texts(render('week', rows, { now: NOW, lang: 'en' })).includes('3.0'));
  for (const v of ['today', 'week', 'month']) assert.doesNotMatch(render(v, Array.from({ length: 200 }, () => e('2026-11-10', '08:00')), { now: NOW }), /NaN|undefined|="-/);
});

test('Zeitraum stimmt auch über die Umstellung auf Winterzeit', () => {
  assert.deepEqual(range(new Date(2026, 9, 26, 0, 30)), { from: '2026-08-28', to: '2026-10-26' });
});

test('Blut, Schmerzen und Notizen stehen nicht im Bild', () => {
  const plain = [e('2026-11-10', '08:30')], full = [e('2026-11-10', '08:30', 4, { blood: 1, pain: 3, mucus: 1, note: 'GEHEIM' })];
  for (const v of ['today', 'week', 'month']) assert.equal(render(v, full, { now: NOW }), render(v, plain, { now: NOW }));
});

function start(env, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dp-'))) {
  const port = 9600 + Math.floor(Math.random() * 300);
  return new Promise((resolve, reject) => {
    const p = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(ROOT, 'server/index.js')], { env: { ...process.env, DATA_DIR: dir, PORT: String(port), ALLOW_ANY: '1', ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    procs.push(p);
    let out = '';
    const on = (d) => { out += d; if (out.includes('läuft auf Port')) resolve({ base: `http://127.0.0.1:${port}`, dir, token: (out.match(/Einmal-Code für die Einrichtung: (\w+)/) || [])[1], stop: () => new Promise((r) => { p.once('exit', r); p.kill(); }) }); };
    p.stdout.on('data', on); p.stderr.on('data', on); p.on('exit', (c) => reject(new Error(`Server beendet: ${c}\n${out}`)));
  });
}
function client(base) {
  let cookie = '';
  return async (method, url, body) => {
    const r = await fetch(base + url, { method, headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: body && JSON.stringify(body) });
    if (r.headers.get('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0];
    return { status: r.status, json: await r.json().catch(() => null) };
  };
}
const image = (base, key, url = '/api/image/week.svg') => fetch(base + url, { headers: key ? { Authorization: `Bearer ${key}` } : {} });

test('Zugang: nur mit STATS_IMAGES, nur Bilder, je Konto, sperrbar', async () => {
  const s = await start({ MULTIUSER: '1', STATS_IMAGES: '1' });
  const jam = client(s.base), bob = client(s.base);
  await jam('POST', '/api/setup', { secret: s.token, name: 'jam', password: PW });
  await jam('POST', '/api/admin/users', { name: 'bob', password: PW }); await bob('POST', '/api/login', { name: 'bob', password: PW });
  assert.equal((await jam('GET', '/api/me')).json.imgKey, false);
  assert.equal((await image(s.base)).status, 401); assert.equal((await image(s.base, 'gki_' + 'A'.repeat(43))).status, 401);
  assert.equal((await client(s.base)('POST', '/api/account/image-key', { on: true })).status, 401, 'Zugang nur angemeldet erstellen');

  const today = range().to;
  await jam('POST', '/api/sync', { since: 0, changes: [{ id: 'eintrag-0001', date: today, time: '00:00', consistency: 4, urge: 1, amount: 2, updated_at: Date.now() }] });
  const kJam = (await jam('POST', '/api/account/image-key', { on: true })).json.key, kBob = (await bob('POST', '/api/account/image-key', { on: true })).json.key;
  const svg = await image(s.base, kJam);
  assert.equal(svg.status, 200); assert.match(svg.headers.get('content-type'), /^image\/svg\+xml/);
  assert.equal(blocks(await svg.text()), 1); assert.equal(blocks(await (await image(s.base, kBob)).text()), 0, 'Bob sieht nur seine Daten');
  const info = await (await image(s.base, kJam, '/api/image/info')).json(), other = await (await image(s.base, kBob, '/api/image/info')).json();
  assert.equal(info.name, 'jam'); assert.notEqual(info.id, other.id);
  assert.equal((await image(s.base, kJam, '/api/image/constructor.svg')).status, 404);
  for (const u of ['/api/me', '/api/entries', '/api/export.csv']) assert.equal((await image(s.base, kJam, u)).status, 401, `der Schlüssel öffnet ${u} nicht`);
  assert.ok(!fs.readFileSync(path.join(s.dir, 'gutkeeper.db')).includes(kJam) && !fs.readFileSync(path.join(s.dir, 'gutkeeper.db-wal')).includes(kJam), 'der Schlüssel steht nicht im Klartext in der Datenbank');

  const k2 = (await jam('POST', '/api/account/image-key', { on: true })).json.key;
  assert.equal((await image(s.base, kJam)).status, 401, 'ein neuer Schlüssel ersetzt den alten'); assert.equal((await image(s.base, k2)).status, 200);
  await jam('POST', '/api/account/password', { current: PW, next: PW + 'x' });
  assert.equal((await image(s.base, k2)).status, 401, 'neues Passwort sperrt den Zugang');
  await bob('POST', '/api/account/image-key', { on: false });
  assert.equal((await image(s.base, kBob)).status, 401);

  const k3 = (await jam('POST', '/api/account/image-key', { on: true })).json.key;
  const on = await jam('POST', '/api/e2ee/enable', { key: JSON.stringify({ v: 1, t: 'recovery', salt: 'aaaa', iv: 'bbbb', data: 'cccc' }), entries: [{ id: 'eintrag-0001', date: today, time: '00:00', blob: 'A'.repeat(40), updated_at: Date.now() }], foods: [] });
  assert.equal(on.status, 200, JSON.stringify(on.json));
  assert.equal((await image(s.base, k3)).status, 401, 'Ende-zu-Ende-Verschlüsselung sperrt den Zugang');
  assert.equal((await jam('POST', '/api/account/image-key', { on: true })).status, 409);
  const k4 = (await bob('POST', '/api/account/image-key', { on: true })).json.key;
  await s.stop();

  const off = await start({ MULTIUSER: '1' }, s.dir);
  assert.equal((await image(off.base, k4)).status, 404, 'ohne STATS_IMAGES keine Bilder');
  const again = client(off.base); await again('POST', '/api/login', { name: 'bob', password: PW });
  assert.ok(!('imgKey' in (await again('GET', '/api/me')).json));
  await off.stop();
  const single = await start({ STATS_IMAGES: '1' }, s.dir);
  assert.equal((await image(single.base, k4)).status, 401, 'Einzelnutzer: nur das Hauptkonto');
  await single.stop();
});
