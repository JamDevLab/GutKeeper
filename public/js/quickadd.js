// Schnellzugriff: Icon-Menü (langer Druck) und Widget der Android-App bzw. das Icon-Menü der installierten Web-App öffnen direkt eine Eingabe.
import { capModes, paintCapMode } from './capture.js';
import { t } from './i18n.js';
import { plugin } from './native.js';
import { S } from './state.js';
import { showTab, toast } from './ui.js';

const LABELS = { stool: t('Stuhl'), food: t('Essen'), med: t('Medikament') };

function openAdd(mode) {
  if (!Object.hasOwn(LABELS, mode)) return;
  S.quickAt = Date.now(); // app.js: danach nicht auf „Stuhl“ zurückspringen
  document.querySelectorAll('.overlay:not(.onbov)').forEach((o) => o.remove());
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

export function initQuickAdd() {
  const web = new URLSearchParams(location.search).get('add');
  if (web) { try { history.replaceState(history.state, '', location.pathname); } catch { /* egal */ } openAdd(web); }
  document.addEventListener('gutkeeper:flags', syncQuickAdd);
  const P = plugin('QuickAdd');
  if (!P) return;
  P.addListener('add', (e) => openAdd(e && e.mode)); // App läuft schon
  P.take().then((r) => { if (r && r.mode) openAdd(r.mode); }).catch(() => {}); // App wurde darüber gestartet
  syncQuickAdd();
}
