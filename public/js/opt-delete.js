// Optionen: Daten löschen
import { t } from './i18n.js';
import { S } from './state.js';
import { activeEntries, activeFoods, persist, persistFoods, scheduleSync, sync, unsyncedCount, wipeFoods } from './store.js';
import { confirmUnsynced } from './admin.js';
import { refreshViews } from './ui.js';
import { LS, el, nE, openOverlay } from './util.js';
import { renderData } from './data.js';
import { btn, card } from './opt-ui.js';

export async function wipeAll() {
  S.foods = {}; S.foodSeq = 0; persistFoods(); // „Alle Daten“ umfasst auch das Essen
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

export function confirmWipeFoods() {
  const n = activeFoods().length;
  const close = () => ov.remove();
  const cancel = el('button', { type: 'button' }, t('Abbrechen'));
  const del = el('button', { type: 'button', class: 'danger' }, t('Endgültig löschen'));
  cancel.addEventListener('click', close);
  del.addEventListener('click', async () => { close(); if (!(await confirmUnsynced(unsyncedCount('food')))) return; wipeFoods(); S.dataMsg = t('Essensdaten wurden gelöscht.'); refreshViews(); renderData(); });
  const sheet = el('div', { class: 'sheet', role: 'alertdialog', 'aria-label': t('Essensdaten löschen') },
    el('h2', {}, t('Essensdaten löschen?')),
    el('p', { class: 'warn' }, S.standalone ? t('Alle Essens-Einträge ({n}) werden von diesem Gerät entfernt. Deine Stuhl-Einträge bleiben unverändert.', { n })
      : t('Alle Essens-Einträge ({n}) werden auf diesem Gerät, auf dem Server und auf allen anderen Geräten entfernt. Deine Stuhl-Einträge bleiben unverändert.', { n })),
    el('div', { class: 'btns' }, cancel, del));
  const ov = openOverlay(sheet, close);
}

export const deleteCard = () => card(t('Daten löschen'),
  el('p', {}, S.standalone ? t('Entfernt alle Einträge von diesem Gerät.') : t('Entfernt alle Einträge auf dem Handy, dem Server und anderen Geräten. Server-Backups bleiben erhalten.')),
  el('div', { class: 'drow' }, btn(t('Alle Daten löschen …'), confirmWipe, 'danger')),
  ...(activeFoods().length ? [el('div', { class: 'dsep' }), el('p', {}, t('Nur das Essen (Stuhl-Einträge bleiben erhalten):')), el('div', { class: 'drow' }, btn(t('Essensdaten löschen …'), confirmWipeFoods, 'danger'))] : []));
