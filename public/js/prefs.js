// Einstellungen zwischen Geräten abgleichen (optional, je Konto). Sie reisen im normalen Abgleich mit; bei Ende-zu-Ende-Verschlüsselung als Chiffretext.
// Jeder Wert trägt den Zeitpunkt seiner Änderung, der neuere gewinnt. Änderungen erkennt collect() durch Vergleich mit dem zuletzt bekannten Stand,
// deshalb müssen die Stellen, die Einstellungen speichern, davon nichts wissen.
// Nicht dabei: PIN, Fingerabdruck, Backup-Passwort (bleiben immer auf dem Gerät), Darstellung und Sprache (je Gerät gewählt).
import { open, seal } from './cipher.js';
import { S } from './state.js';
import { DEV, LS } from './util.js';

const KEYS = {
  noteTags: LS, foodPins: LS, medPins: LS, reportInfo: LS, reportNote: LS, onboarded: LS,
  histAfter: DEV, foodWin: DEV, urgeColor: DEV, homeOnOpen: DEV, reportMode: DEV, rewindOpts: DEV, rewindDesign: DEV,
};
const AAD = 'prefs';
const empty = () => ({ rev: 0, v: {}, t: {}, s: {}, o: {} }); // v: letzter Stand, t: Änderungszeit, s: Änderungszeit auf dem Server, o: Werte neuerer Versionen
const load = () => ({ ...empty(), ...LS.get('prefState', null) });

function collect(st, now) {
  for (const [k, from] of Object.entries(KEYS)) {
    const cur = JSON.stringify(from.get(k, undefined));
    if (cur !== undefined && cur !== st.v[k]) { st.v[k] = cur; st.t[k] = now; }
  }
}
const dirty = (st) => Object.keys(st.t).some((k) => st.t[k] !== st.s[k]);
const payload = (st) => ({ ...st.o, ...Object.fromEntries(Object.keys(st.t).map((k) => [k, { v: JSON.parse(st.v[k]), t: st.t[k] }])) });

// Einschalten: Dieses Gerät gibt den Stand vor. Ausschalten: Der Server löscht seine Kopie, die Geräte behalten ihre Werte.
export function startPrefs() { const st = empty(); collect(st, Date.now()); LS.set('prefState', st); LS.set('prefsOn', true); }
export function stopPrefs() { LS.set('prefState', null); LS.set('prefsOn', false); }
export const prefsOn = () => !!LS.get('prefsOn', false);

let sentT = null; // Änderungszeiten des gerade gesendeten Stands
export async function prefsOut() {
  sentT = null;
  if (!prefsOn()) return { rev: 0 };
  const st = load(); collect(st, Date.now()); LS.set('prefState', st);
  if (!dirty(st)) return { rev: st.rev };
  sentT = { ...st.t };
  const p = payload(st);
  return { rev: st.rev, data: S.dataKey ? await seal(S.dataKey, p, AAD) : JSON.stringify(p) };
}

// Antwort des Servers übernehmen. Liefert { changed: Werte übernommen, again: eigene Werte müssen noch gesendet werden }
export async function prefsIn(res) {
  const no = { changed: false, again: false };
  if (res === undefined) return no; // älterer Server
  if (res === null) { if (prefsOn()) stopPrefs(); return no; }
  const st = load();
  // Auf einem anderen Gerät eingeschaltet: Bei der ersten Begegnung gewinnt der Server, eigene Werte füllen nur Lücken
  if (!prefsOn()) { collect(st, 0); LS.set('prefsOn', true); }
  if (res.data === undefined) {
    if (sentT && res.rev === st.rev + 1) { st.s = sentT; st.rev = res.rev; }
    LS.set('prefState', st); return no;
  }
  collect(st, Date.now()); // seit dem Absenden geändert
  let got = {};
  if (res.data) { try { got = S.dataKey ? await open(S.dataKey, res.data, AAD) : JSON.parse(res.data); } catch { return no; } }
  st.s = {}; st.o = {};
  let changed = false;
  for (const [k, x] of Object.entries(got || {})) {
    if (!x || typeof x !== 'object' || !Number.isFinite(x.t)) continue;
    if (!Object.hasOwn(KEYS, k)) { st.o[k] = x; continue; }
    st.s[k] = x.t;
    if (x.v === undefined || (st.t[k] !== undefined && st.t[k] >= x.t)) continue;
    st.v[k] = JSON.stringify(x.v); st.t[k] = x.t; KEYS[k].set(k, x.v); changed = true;
  }
  st.rev = res.rev; LS.set('prefState', st);
  return { changed, again: dirty(st) };
}
