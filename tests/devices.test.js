// Tests für den Abgleich auf dem Gerät: „Alle Daten löschen“, mehrere Tabs, Kontowechsel in einem anderen Tab, lokaler Speicher
// Aufruf: npm test
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = (f) => fs.readFileSync(path.join(__dirname, '../public/js', f), 'utf8');
const load = (code) => import('data:text/javascript;base64,' + Buffer.from(`${code}\n// ${Math.random()}`).toString('base64'));
const noImports = (f) => src(f).split('\n').filter((l) => !l.startsWith('import ')).join('\n');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const e = (id, over = {}) => ({ id, date: '2026-11-10', time: '08:30', consistency: 4, updated_at: 5, deleted: 0, ...over });
const byId = (...list) => Object.fromEntries(list.map((x) => [x.id, x]));
const state = (over = {}) => ({ entries: {}, foods: {}, remote: {}, remoteMeta: {}, seq: 0, foodSeq: 0, epoch: 'e1', foodOn: true, medOn: false, config: { localMonths: 0 }, ...over });

// store.js ohne Importe: Speicher, Verbindung und Kanal zwischen den Tabs kommen aus st
async function loadStore(st) {
  st.ls = st.ls || {}; st.timeouts = [];
  globalThis.__st = st;
  const m = await load(`const __st = globalThis.__st, S = __st.S, LS = { get: (k, d) => (k in __st.ls ? __st.ls[k] : d), set: (k, v) => { __st.ls[k] = v; return true; } }, DEV = LS, serverConn = () => null, uid = () => 'neu-00000001', t = (s) => s, MED = 6, PREFIX = 'gutkeeper.';
const vault = {}, toast = () => {}, applyUrgeColor = () => {}, refreshSoft = () => {}, $ = () => ({}), document = { dispatchEvent: () => {} }, ymd = (d) => d.toISOString().slice(0, 10), okId = () => true, monthFloor = (d) => d;
const prefsOut = async () => null, prefsIn = async () => ({}), handleUnauthorized = () => {}, onModeMismatch = async () => {}, BroadcastChannel = __st.Channel;
const setTimeout = (fn, ms) => { __st.timeouts.push(ms); return 0; }, clearTimeout = () => {};
const apiFetch = async (url, o) => ({ ok: true, status: 200, json: async () => structuredClone(await __st.server(url, JSON.parse(o.body))) });\n` + noImports('store.js'));
  delete globalThis.__st;
  return m;
}
async function loadWipe(S, store, ls) {
  globalThis.__w = { S, store, ls };
  const m = await load(`const { S, store, ls } = globalThis.__w, { persist, persistFoods, scheduleSync, sync } = store, LS = { get: (k, d) => (k in ls ? ls[k] : d), set: (k, v) => { ls[k] = v; } };
const t = (s) => s, refreshViews = () => {}, renderData = () => {}, card = () => {}, btn = () => {}, el = () => {};\n` + noImports('opt-delete.js'));
  delete globalThis.__w;
  return m;
}

test('Alle Daten löschen während eines laufenden Abgleichs: nichts taucht wieder auf', async () => {
  const S = state({ entries: byId(e('alt-00000001')), seq: 3 });
  const st = { S };
  let release; const slow = new Promise((r) => { release = r; });
  st.server = async (url, body) => {
    if (url === '/api/wipe') return { epoch: 'e2' };
    if (!release.done) { await slow; return { epoch: 'e1', seq: 4, changes: [e('alt-00000002')], foodSeq: 2, foodChanges: [{ id: 'essen-0001', date: '2026-11-10', time: '12:00', text: 'Brot', updated_at: 5 }] }; }
    return { epoch: 'e2', seq: 0, changes: [], foodSeq: 0, foodChanges: [], since: body.since };
  };
  const store = await loadStore(st), { wipeAll } = await loadWipe(S, store, st.ls);
  const running = store.sync();
  await wait(5);
  S.remote = byId(e('alt-00000003', { date: '2020-01-01' })); S.remoteMeta = { x: { ok: true } };
  await wipeAll();
  assert.deepEqual(S.remote, {}, 'auch nachgeladene ältere Einträge verschwinden');
  store.addEntry({ date: '2026-11-11', time: '09:00', consistency: 3 }); // direkt nach dem Löschen neu eingetragen
  release(); release.done = true; await running;
  await store.sync();
  assert.deepEqual(Object.keys(S.entries), ['neu-00000001'], 'nur der neue Eintrag bleibt');
  assert.deepEqual(S.foods, {});
  assert.equal(S.foodSeq, 0);
});

test('Auf einem anderen Gerät gelöscht: auch die live geladenen älteren Einträge verschwinden', async () => {
  const S = state({ entries: byId(e('alt-00000001')), remote: byId(e('alt-00000002', { date: '2020-01-01' })), remoteMeta: { x: { ok: true } } });
  const store = await loadStore({ S, server: async () => ({ reset: true, epoch: 'e2' }) });
  await store.sync();
  assert.deepEqual([S.entries, S.remote, S.remoteMeta], [{}, {}, {}]);
});

test('Der erste Abgleich mit vielen Daten bekommt mehr Zeit als ein laufender', async () => {
  for (const [seq, ms] of [[0, 60000], [7, 8000]]) {
    const st = { S: state({ seq }), server: async () => ({ epoch: 'e1', seq, changes: [], foodSeq: 0, foodChanges: [] }) };
    await (await loadStore(st)).sync();
    assert.equal(st.timeouts[0], ms);
  }
});

test('Zwei Tabs: ein Eintrag aus dem einen Tab wird vom anderen nicht überschrieben', async () => {
  const open = [];
  class Channel {
    constructor() { open.push(this); }
    postMessage(d) { for (const c of open) if (c !== this && c.onmessage) c.onmessage({ data: structuredClone(d) }); }
  }
  const disk = {}, a = state({ standalone: true }), b = state({ standalone: true });
  const one = await loadStore({ S: a, Channel, ls: disk }), two = await loadStore({ S: b, Channel, ls: disk });
  one.addEntry({ date: '2026-11-10', time: '08:00', consistency: 4 });
  two.setDeleted(Object.keys(a.entries)[0], false); // der zweite Tab kennt den Eintrag schon
  two.addFood({ date: '2026-11-10', time: '12:00', text: 'Brot' });
  assert.equal(disk.entries['neu-00000001'].consistency, 4);
  assert.equal(a.foods['neu-00000001'].text, 'Brot');
});

test('Anmeldung mit einem anderen Konto in einem zweiten Tab: der alte Tab sendet nichts mehr und lädt neu', async () => {
  const mem = new Map([['gutkeeper.session', JSON.stringify({ id: 1 })]]);
  let sent = 0, reloads = 0;
  globalThis.__n = { mem, fetch: async () => { sent++; return {}; }, reload: () => { reloads++; } };
  const util = src('util.js'), a = util.indexOf('const session ='), z = util.indexOf('export const storeFor');
  const code = `const { mem, fetch, reload } = globalThis.__n, localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, v) }, BASE = 'gutkeeper.', DATA_KEYS = [], vault = {}, location = { reload }, document = { querySelector: () => null };\n`;
  const { apiFetch } = await load(code + util.slice(a, z) + noImports('net.js'));
  await apiFetch('/api/sync');
  assert.equal(sent, 1);
  mem.set('gutkeeper.session', JSON.stringify({ id: 2 }));
  await assert.rejects(apiFetch('/api/sync'));
  assert.deepEqual([sent, reloads], [1, 1]);
  delete globalThis.__n;
});

// Kleiner Ersatz für IndexedDB (nur, was vault.js benutzt)
function fakeIdb() {
  const stores = { keys: new Map(), data: new Map() };
  const later = (o, fn) => { queueMicrotask(() => { o.result = fn(); if (o.onsuccess) o.onsuccess(); }); return o; };
  const db = { transaction: () => {
    const t = { objectStore: (n) => ({ get: (k) => later({}, () => stores[n].get(k)), getAll: () => later({}, () => [...stores[n].values()]),
      put: (r) => { stores[n].set(r.id || r.k, r); }, add: (r) => { stores[n].set(r.id || r.k, r); }, delete: (k) => { stores[n].delete(k); }, clear: () => { stores[n].clear(); } }) };
    setTimeout(() => t.oncomplete && t.oncomplete(), 0);
    return t;
  } };
  return { open: () => later({}, () => db) };
}

test('Lokaler Speicher: Einträge aus einer Sitzung ohne den verschlüsselten Speicher werden übernommen und der Klartext gelöscht', async () => {
  const mem = new Map();
  globalThis.__v = { mem, idb: fakeIdb() };
  const cipher = 'data:text/javascript;base64,' + Buffer.from(src('cipher.js')).toString('base64');
  const code = `const localStorage = { getItem: (k) => (globalThis.__v.mem.has(k) ? globalThis.__v.mem.get(k) : null), setItem: (k, v) => globalThis.__v.mem.set(k, v), removeItem: (k) => globalThis.__v.mem.delete(k) }, indexedDB = globalThis.__v.idb, addEventListener = () => {};\n`
    + src('vault.js').replace('./cipher.js', cipher).replace('globalThis.indexedDB', 'indexedDB').replace('timeout(6000)', 'new Promise(() => {})');
  const open = async () => (await load(code)).vault;
  const v1 = await open();
  assert.equal(v1.mode, 'idb');
  v1.set('entries', byId(e('a-00000001', { note: 'alt' }), e('b-00000001', { updated_at: 9, note: 'neuer' }))); v1.set('seq', 12);
  await v1.flush();
  // Ausweichbetrieb (Speicher antwortete nicht rechtzeitig): localStorage mit leerem Stand begonnen
  mem.set('gutkeeper.entries', JSON.stringify(byId(e('b-00000001', { note: 'älter' }), e('c-00000001', { _d: 1 }))));
  mem.set('gutkeeper.foods', JSON.stringify(byId({ id: 'essen-0001', text: 'Brot', updated_at: 5, _d: 1 })));
  mem.set('gutkeeper.seq', '0');
  const v2 = await open(), got = v2.get('entries', {});
  assert.deepEqual(Object.keys(got).sort(), ['a-00000001', 'b-00000001', 'c-00000001']);
  assert.equal(got['b-00000001'].note, 'neuer', 'der neuere Stand gewinnt');
  assert.equal(v2.get('foods', {})['essen-0001'].text, 'Brot');
  assert.equal(v2.get('seq', 0), 12, 'der Abgleichstand gehört zum verschlüsselten Speicher');
  assert.deepEqual([...mem.keys()], [], 'kein Klartext mehr im localStorage');
  const v3 = await open();
  assert.equal(Object.keys(v3.get('entries', {})).length, 3, 'auch nach dem nächsten Start noch da');
  delete globalThis.__v;
});

test('Ende-zu-Ende-Verschlüsselung: meldet der Server sie als ausgeschaltet, bleibt der Schlüssel, bis man zustimmt', async () => {
  const S = { dataKey: 'schluessel', needKey: false, e2eeServer: true };
  let cleared = 0, asked = 0;
  globalThis.__e = { S, vault: { clearDataKey: async () => { cleared++; } } };
  const { onModeMismatch, hooks } = await load(`const { S, vault } = globalThis.__e, monthFloor = null;\n` + noImports('e2ee.js'));
  hooks.confirmPlain = () => { asked++; };
  await onModeMismatch({ mode: true, e2ee: false });
  await onModeMismatch({ mode: true, e2ee: false });
  assert.deepEqual([S.dataKey, cleared, asked], ['schluessel', 0, 1], 'nur einmal fragen, bis dahin nichts lesbar senden');
  delete globalThis.__e;
});
