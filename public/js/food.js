// Essen und Medikamente (beide optional): erfassen und bearbeiten. Ein Medikament ist ein Essens-Eintrag mit der Mahlzeit MED.
import { MED, MEALS, defaultMeal } from './constants.js';
import { dtRow, inFuture, futureMsg, pressable, sheetHead } from './form.js';
import { renderHist } from './history.js';
import { t } from './i18n.js';
import { S } from './state.js';
import { addFood, getFood, isMed, recentFoods, updateFood } from './store.js';
import { toast } from './ui.js';
import { ICON, LS, el, openOverlay, playAnim } from './util.js';
import { hasToken, toggleToken } from './notetags.js';

const TXT = {
  food: { key: 'foodPins', name: t('Essen'), hint: t('Was hast du gegessen? z. B. Pizza'), empty: t('Bitte beschreibe kurz, was du gegessen hast'), max: (n) => t('Höchstens {n} angeheftete Speisen', { n }), edit: t('Essen bearbeiten') },
  med: { key: 'medPins', name: t('Medikament'), hint: t('Name und Dosis, z. B. Ibuprofen 400 mg'), empty: t('Bitte gib das Medikament ein'), max: (n) => t('Höchstens {n} angeheftete Medikamente', { n }), edit: t('Medikament bearbeiten') },
};

// Mahlzeit wählen (erneutes Tippen hebt die Auswahl wieder auf)
function mealChips(s) {
  const wrap = el('div', { class: 'chips mealchips' });
  const btns = MEALS.map((m) => {
    const b = el('button', { type: 'button', class: 'chip' }, m.label);
    b.addEventListener('click', () => { s.meal = s.meal === m.v ? 0 : m.v; wrap.paint(); });
    wrap.append(b); return b;
  });
  wrap.paint = () => btns.forEach((b, i) => b.classList.toggle('on', s.meal === MEALS[i].v));
  wrap.paint();
  return wrap;
}
// Textfeld mit kleinem ×-Knopf zum Leeren (nur sichtbar, wenn etwas drinsteht). onChange: z. B. Vorschläge neu markieren
function foodText(s, x, onChange) {
  const ta = el('textarea', { class: 'note-ta food-ta', rows: 3, maxlength: 200, placeholder: x.hint, 'aria-label': x.name });
  const clr = el('button', { type: 'button', class: 'ta-clear', html: ICON.x, 'aria-label': t('Text leeren'), title: t('Text leeren') });
  const wrap = el('div', { class: 'ta-wrap' }, ta, clr);
  wrap.paint = () => { clr.hidden = !ta.value; };
  wrap.set = (v) => { ta.value = v; s.text = v; wrap.paint(); onChange && onChange(); };
  ta.value = s.text || '';
  ta.addEventListener('input', () => { s.text = ta.value; wrap.paint(); onChange && onChange(); });
  clr.addEventListener('mousedown', (ev) => ev.preventDefault()); // Fokus (und Tastatur) bleibt im Textfeld
  clr.addEventListener('click', () => { wrap.set(''); ta.focus(); });
  wrap.ta = ta; wrap.paint();
  return wrap;
}

// Angeheftete Speisen und Medikamente (je Konto auf diesem Gerät), stehen vor den zuletzt eingetragenen
const PIN_MAX = 12;
// Noch nie etwas angeheftet oder gelöst (kein gespeicherter Wert): Vorgabe aus data/settings.json („foodPins“, Server)
const getPins = (x) => {
  let v = LS.get(x.key, null);
  if (!Array.isArray(v) && x === TXT.food) v = S.config && S.config.foodPins;
  return Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()).slice(0, PIN_MAX) : [];
};
const samePin = (a, b) => a.toLowerCase() === b.toLowerCase();
function togglePin(x, txt) {
  const pins = getPins(x);
  if (pins.some((p) => samePin(p, txt))) { LS.set(x.key, pins.filter((p) => !samePin(p, txt))); toast(t('„{x}“ gelöst', { x: txt })); return; }
  if (pins.length >= PIN_MAX) { toast(x.max(PIN_MAX)); return; }
  LS.set(x.key, [...pins, txt]); toast(t('„{x}“ angeheftet', { x: txt }));
}
const group = (label, kid) => el('div', { class: 'grp' }, el('div', { class: 'lbl' }, label), kid);

// Eingabe im Tab „Erfassen“ (Datum und Uhrzeit kommen aus derselben Leiste wie beim Stuhl)
export function buildFoodBox(cap, onSaved, med = false) {
  const x = med ? TXT.med : TXT.food, meal0 = () => (med ? MED : defaultMeal(cap.time));
  const s = { meal: meal0(), text: '' };
  const meal = mealChips(s);
  const recent = el('div', { class: 'chips note-chips' });
  const ta = foodText(s, x, () => markRecent());
  // Vorschläge: angeheftete zuerst (mit Nadel), dann die zuletzt gegessenen. Tippen = hinzufügen/entfernen (wie die Notiz-Schlagwörter),
  // lange drücken = anheften/lösen
  const recentBox = el('div', { class: 'grp' }, el('div', { class: 'lbl' }, t('Vorschläge'), el('span', { class: 'lbl-hint' }, t('Lange drücken: anheften'))), recent);
  const markRecent = () => recent.querySelectorAll('.chip').forEach((b) => b.classList.toggle('on', hasToken(s.text, b.dataset.v)));
  const drawRecent = () => {
    const pins = getPins(x);
    const rest = recentFoods(med).filter((r) => !pins.some((p) => samePin(p, r)));
    recent.replaceChildren(...[...pins.map((p) => [p, true]), ...rest.map((r) => [r, false])].map(([txt, pinned]) => {
      const b = el('button', { type: 'button', class: 'chip' + (pinned ? ' pinned' : ''), 'data-v': txt, title: pinned ? t('Angeheftet (lange drücken zum Lösen)') : '' },
        pinned ? el('i', { class: 'pinmark', html: ICON.pin }) : null, txt);
      pressable(b, () => ta.set(toggleToken(s.text, txt)), () => { togglePin(x, txt); drawRecent(); });
      return b;
    }));
    recentBox.hidden = !pins.length && !rest.length;
    markRecent();
  };
  const save = el('button', { type: 'button', class: 'save', html: ICON.check + '<span>' + t('Speichern') + '</span>' });
  save.addEventListener('click', () => {
    if (!s.text.trim()) { toast(x.empty); ta.ta.focus(); return; }
    if (inFuture(cap)) { toast(futureMsg()); return; }
    const f = addFood({ date: cap.date, time: cap.time, meal: s.meal, text: s.text }); if (f && f.id) S.justAdded = f.id; playAnim(save, 'saved');
    if (navigator.vibrate) navigator.vibrate(25);
    ta.set('');
    onSaved && onSaved(); box.refresh();
    toast(t('Gespeichert'));
  });
  const box = el('div', { class: 'capbox' },
    el('div', { class: 'form foodform' }, med ? el('div', { class: 'lbl' }, x.name) : group(t('Mahlzeit'), meal), ta, recentBox),
    el('div', { class: 'saverow' }, save));
  // Mahlzeit passend zur Uhrzeit vorschlagen, solange noch nichts getippt wurde
  box.refresh = () => { if (!s.text) s.meal = meal0(); meal.paint(); drawRecent(); };
  box.draft = () => !!s.text.trim(); // es steht schon etwas im Textfeld
  box.refresh();
  return box;
}

// Eintrag bearbeiten (Fenster)
export function openFoodSheet(id) {
  const f = getFood(id); if (!f) return;
  const s = { date: f.date, time: f.time, meal: f.meal || 0, text: f.text || '' };
  const med = isMed(f), x = med ? TXT.med : TXT.food;
  const dt = dtRow(s), meal = mealChips(s), ta = foodText(s, x);
  const close = () => ov.remove();
  const cancel = el('button', { type: 'button' }, t('Abbrechen'));
  const save = el('button', { type: 'button', class: 'primary' }, t('Speichern'));
  cancel.addEventListener('click', close);
  save.addEventListener('click', () => {
    if (!s.text.trim()) { toast(x.empty); return; }
    if (inFuture(s)) { toast(futureMsg()); return; }
    updateFood(id, s); close(); renderHist(); toast(t('Geändert'));
  });
  const sheet = el('div', { class: 'sheet', role: 'dialog', 'aria-label': x.edit },
    sheetHead(x.edit, close), el('div', { class: 'row' }, dt),
    el('div', { class: 'form foodform' }, med ? null : group(t('Mahlzeit'), meal), ta), el('div', { class: 'btns' }, cancel, save));
  const ov = openOverlay(sheet, close);
}
