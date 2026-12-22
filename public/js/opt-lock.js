// Optionen: App-Sperre (PIN, Fingerabdruck) und „Vorschau verbergen“
import { t } from './i18n.js';
import { showLock } from './auth.js';
import { S } from './state.js';
import { askNewPin, askSheet } from './admin.js';
import { bioDisable, bioEnable, bioEnabled, bioHintMsg, bioNeedPinMsg, bioSupported, bioUnavailableMsg } from './bio.js';
import { toast } from './ui.js';
import { privacyAvailable, privacyOn, setPrivacy } from './native.js';
import { checkPin, lockAfter, lockAvailable, lockOn, removePin, setLockAfter, setPin } from './applock.js';
import { el } from './util.js';
import { renderData } from './data.js';
import { btn, card, chipSet } from './opt-ui.js';

// Aktuelle PIN der App-Sperre abfragen und prüfen (true = richtig)
export async function askOldPin(title) {
  const v = await askSheet({ title, fields: [{ name: 'p', type: 'password', pin: true, label: t('Aktuelle PIN'), required: true }], ok: t('Weiter') });
  if (!v) return false;
  const r = await checkPin(v.p);
  if (r.ok) return true;
  toast(r.wait ? t('Zu viele Versuche. Bitte {s} Sekunden warten.', { s: r.wait }) : t('Falsche PIN.'));
  return false;
}
const bioRow = (forceOff = false) => {
  // Fingerabdruck / Gesicht (ersetzt auf diesem Gerät das Eintippen der PIN)
  const bioHint = el('p', { class: 'bk-2' }, bioHintMsg());
  const bioChip = (label, v) => {
    const b = el('button', { type: 'button', class: 'chip' + (bioEnabled() === v ? ' on' : '') }, label);
    b.addEventListener('click', async () => {
      if (bioEnabled() === v) return;
      if (!v) { bioDisable(); renderData(); return; }
      const m = await bioEnable();
      if (m) toast(m); else S.dataMsg = t('Fingerabdruck/Gesicht ist eingerichtet.');
      renderData();
    });
    return b;
  };
  const bioChips = el('div', { class: 'chips' }, bioChip(t('An'), true), bioChip(t('Aus'), false));
  bioSupported().then((ok) => { if (!forceOff && !ok && !bioEnabled()) { bioHint.textContent = bioUnavailableMsg(); bioChips.querySelectorAll('.chip').forEach((c) => { c.disabled = true; }); } });
  if (forceOff) { bioChips.querySelectorAll('.chip').forEach((c) => { c.disabled = true; }); bioHint.textContent = bioNeedPinMsg(); }
  return el('div', { class: 'setrow' }, el('div', { class: 'setlbl' }, t('Mit Fingerabdruck / Gesicht entsperren')), bioChips, bioHint);
};
// ---- App-Sperre (lokale PIN dieses Geräts, in jedem Betrieb optional; geht nie an den Server) ----
export const appLockCard = () => {
  if (!lockAvailable()) return card(t('App-Sperre'), el('p', {}, t('Nicht verfügbar: Dafür braucht es HTTPS oder die App.')));
  if (!lockOn()) {
    return card(t('App-Sperre'), el('p', {}, t('Schützt die App mit einer PIN, falls jemand dein entsperrtes Handy in die Hand nimmt. Die Einträge werden dadurch nicht verschlüsselt.')),
      ...(S.standalone ? [] : [el('p', { class: 'bk-2' }, t('Die PIN gilt nur auf diesem Gerät und geht nie an den Server. Mit dem Server-Passwort lässt sie sich zurücksetzen.'))]),
      el('div', { class: 'drow' }, btn(t('PIN festlegen …'), async () => { const p = await askNewPin(t('PIN festlegen')); if (p) { await setPin(p); S.dataMsg = t('Die App-Sperre ist eingeschaltet.'); renderData(); } }, 'primary')), bioRow(true));
  }
  const after = lockAfter();
  const chips = el('div', { class: 'chips' }, [[0, t('Sofort')], [60, t('Nach 1 Minute')], [300, t('Nach 5 Minuten')]].map(([v, l]) => {
    const b = el('button', { type: 'button', class: 'chip' + (after === v ? ' on' : '') }, l);
    b.addEventListener('click', () => { setLockAfter(v); renderData(); }); return b;
  }));
  return card(t('App-Sperre'), el('p', {}, t('Die App ist mit einer PIN gesperrt.')),
    el('div', { class: 'setrow' }, el('div', { class: 'setlbl' }, t('Sperren')), chips, el('p', { class: 'bk-2' }, t('Wann die App nach dem Verlassen wieder nach der PIN fragt.'))),
    bioRow(),
    el('div', { class: 'drow mt' },
      btn(t('Jetzt sperren'), () => showLock()),
      btn(t('PIN ändern …'), async () => { if (!(await askOldPin(t('PIN ändern')))) return; const p = await askNewPin(t('Neue PIN')); if (p) { await setPin(p); S.dataMsg = t('Die PIN wurde geändert.'); renderData(); } }),
      btn(t('Sperre ausschalten …'), async () => { if (await askOldPin(t('Sperre ausschalten'))) { removePin(); bioDisable(); S.dataMsg = t('Die App-Sperre ist ausgeschaltet.'); renderData(); } }, 'danger')));
};
export const privacyCard = () => !privacyAvailable() ? null : card(t('Vorschau verbergen'),
  el('p', {}, t('Verbirgt den Inhalt der App im App-Wechsler von Android. Screenshots sind dann ebenfalls gesperrt.')),
  chipSet([[true, t('An')], [false, t('Aus')]], privacyOn(), setPrivacy));
