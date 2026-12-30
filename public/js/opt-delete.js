// Optionen: Daten löschen
import { t } from './i18n.js';
import { S } from './state.js';
import { activeEntries, activeFoods, activeMeds, persist, persistFoods, scheduleSync, sync, unsyncedCount, wipeFoods } from './store.js';
import { confirmUnsynced } from './admin.js';
import { refreshViews } from './ui.js';
import { LS, el, nE, nF, nM, openOverlay } from './util.js';
import { renderData } from './data.js';
import { btn, card } from './opt-ui.js';

export async function wipeAll() {
  S.foods = {}; S.foodSeq = 0; S.remote = {}; S.remoteMeta = {}; persistFoods(); // „Alle Daten“ umfasst auch Essen und Medikamente
  if (S.standalone) { S.entries = {}; persist(); S.dataMsg = t('Alle Daten wurden gelöscht.'); refreshViews(); renderData(); return; }
  S.entries = {}; S.seq = 0; LS.set('wipe', true); persist();
  S.dataMsg = t('Alle Daten wurden gelöscht.');
  if (!S.syncing) await sync(); else scheduleSync(300);
  if (LS.get('wipe', false)) S.dataMsg = t('Auf dem Handy gelöscht. Der Server wird beim nächsten Sync geleert.');
  refreshViews(); renderData();
}
export function confirmWipe() {
  const n = activeEntries().length;
  const close = () => ov.remove();
  const cancel = el('button', { type: 'button' }, t('Abbrechen'));
  const del = el('button', { type: 'button', class: 'danger' }, t('Endgültig löschen'));
  cancel.addEventListener('click', close);
  del.addEventListener('click', async () => { close(); if (await confirmUnsynced(unsyncedCount())) wipeAll(); });
  const sheet = el('div', { class: 'sheet', role: 'alertdialog', 'aria-label': t('Alle Daten löschen') },
    el('h2', {}, t('Alle Daten löschen?')),
    el('p', { class: 'warn' }, S.standalone
      ? (n === 1 ? t('{x} wird von diesem Gerät entfernt. Das lässt sich nicht rückgängig machen, sichere die Daten vorher als JSON-Backup.', { x: nE(n) }) : t('{x} werden von diesem Gerät entfernt. Das lässt sich nicht rückgängig machen, sichere die Daten vorher als JSON-Backup.', { x: nE(n) }))
      : (n === 1 ? t('{x} wird auf diesem Handy, auf dem Server und auf allen anderen Geräten entfernt. Server-Backups bleiben erhalten, du kannst sie danach unter „Daten“ zurückspielen oder einzeln löschen.', { x: nE(n) }) : t('{x} werden auf diesem Handy, auf dem Server und auf allen anderen Geräten entfernt. Server-Backups bleiben erhalten, du kannst sie danach unter „Daten“ zurückspielen oder einzeln löschen.', { x: nE(n) }))),
    el('div', { class: 'btns' }, cancel, del));
  const ov = openOverlay(sheet, close);
}

function confirmWipeFoods(med) {
  const n = (med ? activeMeds() : activeFoods()).length, title = med ? t('Medikamente löschen') : t('Essensdaten löschen');
  const close = () => ov.remove();
  const cancel = el('button', { type: 'button' }, t('Abbrechen'));
  const del = el('button', { type: 'button', class: 'danger' }, t('Endgültig löschen'));
  cancel.addEventListener('click', close);
  del.addEventListener('click', async () => { close(); if (!(await confirmUnsynced(unsyncedCount('food')))) return; wipeFoods(med); S.dataMsg = med ? t('Medikamente wurden gelöscht.') : t('Essensdaten wurden gelöscht.'); refreshViews(); renderData(); });
  const what = med ? nM(n) : nF(n);
  const sheet = el('div', { class: 'sheet', role: 'alertdialog', 'aria-label': title }, el('h2', {}, title + '?'),
    el('p', { class: 'warn' }, S.standalone ? t('Von diesem Gerät entfernt: {x}. Deine Stuhl-Einträge bleiben unverändert.', { x: what })
      : t('Auf diesem Gerät, auf dem Server und auf allen anderen Geräten entfernt: {x}. Deine Stuhl-Einträge bleiben unverändert.', { x: what })),
    el('div', { class: 'btns' }, cancel, del));
  const ov = openOverlay(sheet, close);
}

export const deleteCard = () => card(t('Daten löschen'),
  el('p', {}, S.standalone ? t('Entfernt alle Einträge von diesem Gerät.') : t('Entfernt alle Einträge auf dem Handy, dem Server und anderen Geräten. Server-Backups bleiben erhalten.')),
  el('div', { class: 'drow' }, btn(t('Alle Daten löschen …'), confirmWipe, 'danger')),
  ...(activeFoods().length ? [el('div', { class: 'dsep' }), el('p', {}, t('Nur das Essen (Stuhl-Einträge bleiben erhalten):')), el('div', { class: 'drow' }, btn(t('Essensdaten löschen …'), () => confirmWipeFoods(false), 'danger'))] : []),
  ...(activeMeds().length ? [el('div', { class: 'dsep' }), el('p', {}, t('Nur die Medikamente:')), el('div', { class: 'drow' }, btn(t('Medikamente löschen …'), () => confirmWipeFoods(true), 'danger'))] : []));
