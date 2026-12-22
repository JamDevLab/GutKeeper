// Schnellzugriff: Icon-Menü (langer Druck) und Widgets der Android-App bzw. das Icon-Menü der installierten Web-App öffnen direkt eine Eingabe.
import { capModes, paintCapMode } from './capture.js';
import { t } from './i18n.js';
import { plugin } from './native.js';
import { S } from './state.js';
import { activeEntries } from './store.js';
import { showTab, toast } from './ui.js';
import { addDays, ymd } from './util.js';

const LABELS = { stool: t('Stuhl'), food: t('Essen'), med: t('Medikament') };

function openAdd(mode) {
  const stats = mode === 'stats'; // Tipp auf das Statistik-Widget
  if (!stats && !Object.hasOwn(LABELS, mode)) return;
  S.quickAt = Date.now(); // app.js: danach nicht auf „Stuhl“ zurückspringen
  document.querySelectorAll('.overlay:not(.onbov)').forEach((o) => o.remove());
  if (stats) { showTab('stat'); return; }
  const on = capModes().includes(mode);
  if (!on) toast(t('„{x}“ ist ausgeschaltet. Einschalten unter Optionen → App.', { x: LABELS[mode] }), null, null, 3500);
  S.capMode = on ? mode : 'stool';
  showTab('cap'); paintCapMode();
}

// Icon-Menü und Widget zeigen nur, was eingeschaltet ist
export function syncQuickAdd() {
  const P = plugin('QuickAdd');
  if (P) P.configure({ items: capModes().map((mode) => ({ mode, label: LABELS[mode] })) }).catch(() => {});
}

// Zahlen für das Statistik-Widget: Anzahl und Summe der Bristol-Typen je Tag, dazu der letzte Stuhlgang. Keine Notizen, kein Blut, keine Schmerzen.
// Das Plugin speichert sie nur, wenn es ein solches Widget gibt.
export function widgetStats(entries, now) {
  const from = ymd(addDays(now, -6)), end = `${ymd(now)} 23:59`, days = {};
  let last = '';
  for (const e of entries) {
    const at = `${e.date} ${e.time}`;
    if (!(e.consistency > 0) || at > end) continue;
    if (at > last) last = at;
    if (e.date >= from) { const d = days[e.date] || (days[e.date] = [0, 0]); d[0]++; d[1] += e.consistency; }
  }
  return { days, last };
}
let timer = 0;
function pushStats() {
  clearTimeout(timer);
  timer = setTimeout(() => { plugin('QuickAdd').stats(widgetStats(activeEntries(), new Date())).catch(() => {}); }, 400);
}

export function initQuickAdd() {
  const web = new URLSearchParams(location.search).get('add');
  if (web) { try { history.replaceState(history.state, '', location.pathname); } catch { /* egal */ } openAdd(web); }
  document.addEventListener('gutkeeper:flags', syncQuickAdd);
  const P = plugin('QuickAdd');
  if (!P) return;
  P.addListener('add', (e) => openAdd(e && e.mode)); // App läuft schon
  pushStats();
  document.addEventListener('gutkeeper:data', pushStats);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pushStats(); }); // Widget kam inzwischen dazu
  P.take().then((r) => { if (r && r.mode) openAdd(r.mode); }).catch(() => {}); // App wurde darüber gestartet
  syncQuickAdd();
}
