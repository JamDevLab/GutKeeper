// Optionen: Zugang für die Statistik-Bilder in Home Assistant (nur wenn der Server sie erlaubt: STATS_IMAGES=1)
import { t } from './i18n.js';
import { S } from './state.js';
import { toast } from './ui.js';
import { el, openOverlay } from './util.js';
import { renderData } from './data.js';
import { api, btn, card } from './opt-ui.js';

const setKey = async (on) => {
  try {
    const r = await api('/api/account/image-key', { method: 'POST', body: JSON.stringify({ on }) });
    S.me.imgKey = on;
    return r;
  } catch { toast(t('Server nicht erreichbar')); return null; }
};

function showKey(key) {
  const copy = () => (navigator.clipboard ? navigator.clipboard.writeText(key) : Promise.reject())
    .then(() => toast(t('Schlüssel kopiert')), () => toast(t('Kopieren nicht möglich. Bitte markiere den Schlüssel und kopiere ihn selbst.')));
  const ok = el('button', { type: 'button' }, t('Fertig'));
  const sheet = el('div', { class: 'sheet', role: 'dialog', 'aria-label': t('Zugangsschlüssel') }, el('h2', {}, t('Zugangsschlüssel')),
    el('p', {}, t('Trage ihn in Home Assistant bei der Integration GutKeeper ein. Er wird nur dieses eine Mal angezeigt.')),
    el('div', { class: 'codebox', style: 'word-break: break-all; user-select: all; -webkit-user-select: all' }, key),
    el('div', { class: 'drow' }, btn(t('Kopieren'), copy, 'primary')), el('div', { class: 'btns' }, ok));
  const ov = openOverlay(sheet, () => {}); // nicht durch Tippen daneben schließen: der Schlüssel wird nur einmal angezeigt
  ok.addEventListener('click', () => ov.remove());
}

const create = async () => { const r = await setKey(true); renderData(); if (r) showKey(r.key); };

export const imagesCard = () => {
  if (S.standalone || !S.me || S.me.imgKey === undefined) return null;
  const head = t('Statistik in Home Assistant');
  if (S.dataKey || S.needKey) return card(head, el('p', {}, t('Mit Ende-zu-Ende-Verschlüsselung nicht möglich: Der Server kann deine Einträge nicht lesen und deshalb keine Bilder daraus erstellen.')));
  const on = S.me.imgKey;
  return card(head,
    el('p', {}, t('Home Assistant kann Bilder mit deiner Statistik anzeigen: Anzahl, Durchschnitt, Bristol-Typ und letzter Stuhlgang. Blut, Schmerzen, Notizen, Essen und Medikamente sind nicht enthalten.')),
    el('p', { class: 'bk-2' }, t('Wer dein Home Assistant öffnen kann, kann diese Bilder sehen. Der Schlüssel öffnet nur die Bilder, nicht dein Konto. Ein neues Passwort sperrt ihn.')),
    el('p', { class: 'bk-2' }, on ? t('Zugang aktiv. Ein neuer Schlüssel ersetzt den bisherigen.') : t('Kein Zugang eingerichtet.')),
    el('div', { class: 'drow' }, on
      ? [btn(t('Neuer Schlüssel'), create), btn(t('Zugang sperren'), async () => { if (await setKey(false)) toast(t('Zugang gesperrt')); renderData(); }, 'danger')]
      : btn(t('Zugang erstellen'), create, 'primary')));
};
