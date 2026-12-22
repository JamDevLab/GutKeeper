// Ansicht „Verlauf“: die Einträge (Auswertungen stehen in der Statistik)
import { LOC, t } from './i18n.js';
import { describeEntry, mealLabel } from './constants.js';
import { openDetail } from './detail.js';
import { openSheet } from './edit.js';
import { buildFilters, flt, foodMatch, getRange, inRange, isWarn, periodLabel, stoolsAfter } from './filters.js';
import { S } from './state.js';
import { ensureRemote, remoteNeed, remoteNote } from './remote.js';
import { openFoodSheet } from './food.js';
import { intakeOn, isMed, setDeleted, setFoodDeleted, shownIntake } from './store.js';
import { toast } from './ui.js';
import { $, ICON, addDays, el, fmtN, nF, nM, parseD, todayStr, ymd, DEV, openOverlay } from './util.js';

export function dayLabel(ds) {
  const today = todayStr();
  const full = parseD(ds).toLocaleDateString(LOC, { day: '2-digit', month: '2-digit', year: 'numeric' });
  if (ds === today) return `${t('Heute')}, ${full}`;
  if (ds === ymd(addDays(new Date(), -1))) return `${t('Gestern')}, ${full}`;
  return `${parseD(ds).toLocaleDateString(LOC, { weekday: 'short' })} ${full}`;
}

export const ACT_W = 148;
export function closeOpen(except) {
  if (S.openRow && S.openRow !== except) { S.openRow.classList.remove('open'); S.openRow.style.transform = ''; S.openRow = null; }
}
// Knöpfe hinter einer aufgeschobenen Zeile: schon beim Loslassen auslösen. Ein „click“ fällt auf Android oft aus,
// wenn der Tipp zugleich ein letztes Nachschwingen der Liste anhält; dann musste man zweimal tippen.
export function onAct(btn, fn) {
  let x = 0, y = 0, at = 0;
  btn.addEventListener('pointerdown', (ev) => { x = ev.clientX; y = ev.clientY; });
  btn.addEventListener('pointerup', (ev) => {
    if (ev.pointerType === 'mouse' || Math.abs(ev.clientX - x) > 10 || Math.abs(ev.clientY - y) > 10) return;
    at = Date.now(); fn();
  });
  btn.addEventListener('click', () => { if (Date.now() - at > 600) fn(); }); // Maus und Tastatur
}
export function attachSwipe(c, onTap) {
  let sx = 0, sy = 0, base = 0, dx = 0, lock = null, active = false;
  c.addEventListener('pointerdown', (ev) => {
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    if (ev.target.closest && ev.target.closest('.ibtn')) return;
    active = true; lock = null; sx = ev.clientX; sy = ev.clientY;
    base = c.classList.contains('open') ? -ACT_W : 0; dx = base;
    closeOpen(c);
  });
  c.addEventListener('pointermove', (ev) => {
    if (!active) return;
    const mx = ev.clientX - sx, my = ev.clientY - sy;
    if (!lock && (Math.abs(mx) > 8 || Math.abs(my) > 8)) {
      lock = Math.abs(mx) > Math.abs(my) ? 'x' : 'y';
      if (lock === 'x') { try { c.setPointerCapture(ev.pointerId); } catch {} c.style.transition = 'none'; }
      else active = false;
    }
    if (lock === 'x') {
      dx = Math.max(-ACT_W, Math.min(0, base + mx));
      c.style.transform = `translateX(${dx}px)`;
    }
  });
  const end = (cancelled) => {
    if (!active) return; active = false;
    if (lock === 'x') {
      c.style.transition = '';
      const open = dx < -ACT_W / 2;
      c.classList.toggle('open', open);
      c.style.transform = open ? `translateX(${-ACT_W}px)` : '';
      S.openRow = open ? c : null;
    } else if (!lock && !cancelled) {
      if (c.classList.contains('open')) closeOpen(); else onTap();
    }
  };
  c.addEventListener('pointerup', () => end(false));
  c.addEventListener('pointercancel', () => end(true));
}

// Zuletzt gespeicherte oder wiederhergestellte Zeile einmal sanft einblenden
function markNew(wrap, id) {
  if (S.justAdded !== id) return;
  S.justAdded = null; wrap.classList.add('row-new');
  setTimeout(() => wrap.classList.remove('row-new'), 600);
}
// Gelöschte Zeile klappt zusammen, danach wird die Liste neu gezeichnet
function collapse(wrap, done) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { done(); return; }
  wrap.style.height = wrap.offsetHeight + 'px'; void wrap.offsetHeight;
  wrap.classList.add('row-gone');
  setTimeout(done, 220);
}

export function rowEl(e) {
  const { stool, name, parts, onlyLuft, urgeAt } = describeEntry(e);
  const edit = el('button', { class: 'e', 'aria-label': t('Bearbeiten'), html: ICON.edit });
  const del = el('button', { class: 'd', 'aria-label': t('Löschen'), html: ICON.trash });
  const c = el('div', { class: 'srow' },
    el('div', { class: 'time' }, e.time),
    el('div', { class: 'badge c' + e.consistency }, stool ? String(e.consistency) : '–'),
    el('div', { class: 'txt' },
      el('div', { class: 't1' }, el('span', { class: 'nm' }, name),
        e.blood ? el('span', { class: 'pill' }, t('Blut')) : null, e.mucus ? el('span', { class: 'pill mu' }, t('Schleim')) : null,
        e.luft && !onlyLuft ? el('span', { class: 'pill lf' }, t('Luft')) : null),
      // Drang leicht/mittel/stark farbig (gelb bis rot), alles andere bleibt grau
      parts.length ? el('div', { class: 't2' }, ...parts.flatMap((p, i) => [i ? ' · ' : '', i === urgeAt && e.urge ? el('span', { class: 'urge u' + e.urge }, p) : p])) : null,
      e.note ? el('div', { class: 'rnote', hidden: true }, e.note) : null),
    e.note ? el('button', { type: 'button', class: 'ibtn', 'aria-label': t('Notiz anzeigen'), html: ICON.info }) : null);
  const infoBtn = c.querySelector('.ibtn');
  if (infoBtn) infoBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const n = c.querySelector('.rnote'); n.hidden = !n.hidden; infoBtn.classList.toggle('on', !n.hidden);
  });
  const wrap = el('div', { class: 'swrap' }, el('div', { class: 'acts' }, edit, del), c);
  // Mit Essen oder Medikamenten: Tippen öffnet die Detailansicht (Essen davor, Stift zum Bearbeiten); sonst direkt das Bearbeiten-Fenster
  const openRow = () => (intakeOn() ? openDetail('stool', e.id) : openSheet(e.id));
  attachSwipe(c, openRow); rowKeys(c, openRow, del);
  onAct(edit, () => { closeOpen(); openSheet(e.id); });
  onAct(del, () => {
    closeOpen();
    collapse(wrap, () => { setDeleted(e.id, true); renderHist(); });
    toast(t('Eintrag gelöscht'), t('Rückgängig'), () => { setDeleted(e.id, false); S.justAdded = e.id; renderHist(); });
  });
  markNew(wrap, e.id);
  return wrap;
}

// Tastatur-Alternative zum Wischen/Tippen: Zeile ist fokussierbar, Enter/Leertaste öffnet, Entf löscht (Mit der Maus geht auch Ziehen wie beim Wischen)
function rowKeys(c, open, del) {
  c.tabIndex = 0; c.setAttribute('role', 'button');
  c.addEventListener('keydown', (ev) => {
    if (ev.target !== c) return; // nicht, wenn der Fokus auf dem Info-Knopf in der Zeile liegt
    if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); open(); }
    else if (ev.key === 'Delete') { ev.preventDefault(); del.click(); }
  });
}

// Essen und Medikamente im Verlauf
export function foodRowEl(f) {
  const med = isMed(f);
  const edit = el('button', { class: 'e', 'aria-label': t('Bearbeiten'), html: ICON.edit });
  const del = el('button', { class: 'd', 'aria-label': t('Löschen'), html: ICON.trash });
  const c = el('div', { class: 'srow food' },
    el('div', { class: 'time' }, f.time),
    el('div', { class: 'badge fb', html: med ? ICON.pill : ICON.food }),
    el('div', { class: 'txt' }, el('div', { class: 't1' }, el('span', { class: 'nm wrapname' }, f.text || '–')), f.meal ? el('div', { class: 't2' }, med ? t('Medikament') : mealLabel(f.meal)) : null));
  const wrap = el('div', { class: 'swrap' }, el('div', { class: 'acts' }, edit, del), c);
  const openRow = () => openDetail('food', f.id);
  attachSwipe(c, openRow); rowKeys(c, openRow, del);
  onAct(edit, () => { closeOpen(); openFoodSheet(f.id); });
  onAct(del, () => {
    closeOpen();
    collapse(wrap, () => { setFoodDeleted(f.id, true); renderHist(); });
    toast(med ? t('Medikament gelöscht') : t('Essen gelöscht'), t('Rückgängig'), () => { setFoodDeleted(f.id, false); S.justAdded = f.id; renderHist(); });
  });
  markNew(wrap, f.id);
  return wrap;
}
const AFTER = [12, 24, 48]; // Zeitfenster für Stuhlgänge nach dem gesuchten Essen (Stunden)
const afterH = () => (AFTER.includes(DEV.get('histAfter', 48)) ? DEV.get('histAfter', 48) : 48);
function foodSearch(kind) { // Suche nach Essen; bei „Beides“ zusätzlich die Stuhlgänge im gewählten Zeitfenster danach
  const input = el('input', { type: 'search', class: 'optsearch', placeholder: searchName(kind) + ' …', 'aria-label': searchName(kind), autocomplete: 'off', enterkeyhint: 'search', value: S.histQ });
  input.addEventListener('input', () => { S.histQ = input.value; renderHist(true); });
  if (kind !== 'both') return input;
  // Zeitfenster als kleiner Knopf rechts im Suchfeld; die Wahl im eigenen Fenster statt im Android-Auswahlmenü des <select>
  const sel = el('button', { type: 'button', class: 'aftersel', 'aria-label': t('Dazu Stuhlgänge in den Stunden danach:') + ' ' + t('{n} Std danach', { n: afterH() }), 'aria-haspopup': 'dialog' }, t('+{n} h', { n: afterH() }));
  sel.insertAdjacentHTML('beforeend', ICON.down);
  sel.addEventListener('click', () => {
    let ov = null;
    const chips = el('div', { class: 'chips' }, AFTER.map((h) => {
      const b = el('button', { type: 'button', class: 'chip' + (afterH() === h ? ' on' : '') }, t('{n} Std', { n: h }));
      b.addEventListener('click', () => { DEV.set('histAfter', h); ov.remove(); renderHist(); });
      return b;
    }));
    ov = pickSheet(t('Stuhlgänge danach'), chips);
  });
  return el('div', { class: 'searchbox' }, input, sel);
}
function pickSheet(title, body) { // Fenster von unten für Zeitraum und Anzeige; Änderungen gelten sofort, „Fertig“ schließt nur
  const done = el('button', { type: 'button', class: 'primary' }, t('Fertig'));
  const sheet = el('div', { class: 'sheet fsheet', role: 'dialog', 'aria-label': title }, el('h2', {}, title), body, el('div', { class: 'btns' }, done));
  const ov = openOverlay(sheet, () => ov.remove());
  done.addEventListener('click', () => ov.remove());
  return ov;
}
function periodSheet() { // Inhalt wie die Zeitraum-Leiste der Statistik (buildFilters), nur im Fenster
  const box = el('div', { class: 'filters' });
  let ov = null;
  const fill = (partial) => {
    renderHist();
    if (partial) return; // Datumsfeld: nicht neu aufbauen, sonst bricht die Eingabe ab
    if (ov && ['7', '30', 'all'].includes(flt.mode)) { ov.remove(); return; } // ohne weitere Einstellung gleich schließen
    box.replaceChildren(...buildFilters(fill).childNodes);
  };
  box.replaceChildren(...buildFilters(fill).childNodes);
  ov = pickSheet(t('Zeitraum'), box);
}
function kindSheet() {
  let ov = null;
  const chips = el('div', { class: 'chips' }, kinds().map(([v, label]) => {
    const b = el('button', { type: 'button', class: 'chip' + (curKind() === v ? ' on' : '') }, label);
    b.addEventListener('click', () => {
      S.histKind = v; DEV.set('histKind', v);
      if (v === 'stool') { S.histSearch = false; S.histQ = ''; } // die Suche gilt dem Essen: bei „Stuhl“ zuklappen statt still ignorieren
      renderHist(); ov.remove();
    });
    return b;
  }));
  ov = pickSheet(t('Anzeigen'), chips);
}
const kinds = () => (!intakeOn() ? [['stool', t('Stuhl')]] : [['stool', t('Stuhl')], ['both', S.foodOn && S.medOn ? t('Alles') : t('Beides')],
  ...(S.foodOn ? [['food', t('Essen')]] : []), ...(S.medOn ? [['med', t('Medikamente')]] : [])]);
const curKind = () => (kinds().some(([v]) => v === S.histKind) ? S.histKind : 'stool'); // die gemerkte Wahl kann inzwischen ausgeschaltet sein
const searchName = (kind) => (kind === 'med' || !S.foodOn ? t('Medikament suchen') : kind === 'food' || !S.medOn ? t('Essen suchen') : t('Essen oder Medikament suchen'));
const pill = (label, aria, fn) => { // Filter als Pille mit Pfeil; öffnet ein Auswahlfenster
  const b = el('button', { type: 'button', class: 'chip fpill', 'aria-label': aria, 'aria-haspopup': 'dialog' }, label);
  b.insertAdjacentHTML('beforeend', ICON.down);
  b.addEventListener('click', fn);
  return b;
};
function pillRow() { // eine Zeile: Zeitraum, Anzeige (Stuhl/Beides/Essen) und die Lupe für die Essen-Suche
  const lab = periodLabel();
  const row = el('div', { class: 'chips kindchips' }, pill(lab, t('Zeitraum') + ': ' + lab, periodSheet));
  if (!intakeOn()) return row;
  const kl = kinds().find(([v]) => v === curKind())[1];
  row.append(pill(kl, t('Anzeigen') + ': ' + kl, kindSheet));
  if (S.histWarn) return row;
  const lens = el('button', { type: 'button', class: 'chip lens' + (S.histSearch ? ' on' : ''), 'aria-label': searchName(curKind()), 'aria-expanded': String(S.histSearch), html: ICON.search + (S.histSearch ? ICON.up : '') }); // Pfeil nach oben: ein Tipp klappt die Suche wieder zu
  lens.addEventListener('click', () => {
    S.histSearch = !S.histSearch; S.histQ = '';
    if (S.histSearch && curKind() === 'stool') { S.histKind = 'both'; DEV.set('histKind', 'both'); } // Suche gilt dem Essen
    renderHist();
    if (S.histSearch) { const i = $('#vHist input[type=search]'); if (i) i.focus(); }
  });
  row.append(lens);
  return row;
}

export const viewKey = () => JSON.stringify([flt.mode, flt.month, flt.year, flt.from, flt.to, curKind(), !!S.histWarn, S.histQ, afterH()]);
export function renderHist(partial = false) {
  const root = $('#vHist');
  const oldList = $('.list', root), key = viewKey();
  const prevScroll = oldList && oldList.dataset.key === key ? oldList.scrollTop : 0; // Scrollposition nur bei gleicher Ansicht behalten
  const keep = partial && $('.filters', root); // Filterfelder behalten, damit das Tippen im Datumsfeld nicht unterbrochen wird
  if (keep) root.querySelectorAll('.summary, .list, .remote-note').forEach((n) => n.remove()); else root.replaceChildren();
  S.openRow = null;
  const range = getRange(), { days } = range;
  const need = remoteNeed(range), again = () => { if (S.tab === 'hist') renderHist(true); };
  ensureRemote(need, again);
  const note = remoteNote(need, again);
  const kind = curKind(); // was angezeigt wird: Stuhl, beides, nur Essen oder nur Medikamente
  const q = kind === 'stool' || S.histWarn || !S.histSearch ? '' : S.histQ.trim(); // Essen-Suche
  let list = inRange().filter((e) => !S.histWarn || isWarn(e)).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  const foods = kind === 'stool' || S.histWarn ? [] : shownIntake().filter((f) => (kind === 'both' || isMed(f) === (kind === 'med')) && f.date >= range.from && f.date <= range.to && (!q || foodMatch(f, q)));
  if (q && kind === 'both') list = stoolsAfter(list, foods, afterH());
  const cnt = (k) => list.filter((e) => e[k]).length;
  const stools = list.filter((e) => e.consistency > 0).length;
  const [blood, mucus, pain, luft] = [cnt('blood'), cnt('mucus'), cnt('pain'), cnt('luft')];
  const warnChip = S.histWarn ? el('button', { type: 'button', class: 'chip on wchip' }, t('Auffälligkeiten'), el('span', { class: 'x', 'aria-hidden': 'true' }, ' ×')) : null;
  if (warnChip) { warnChip.setAttribute('aria-label', t('Filter Auffälligkeiten entfernen')); warnChip.addEventListener('click', () => { S.histWarn = false; renderHist(); }); }
  const nMed = foods.filter(isMed).length, nFood = foods.length - nMed;
  const summary = (kind === 'food' || kind === 'med') && !S.histWarn ? el('div', { class: 'summary' }, el('span', {}, kind === 'med' ? nM(nMed) : nF(nFood))) : el('div', { class: 'summary' },
    warnChip,
    el('span', {}, el('b', {}, stools.toLocaleString(LOC)), ' ' + (stools === 1 ? t('Stuhlgang') : t('Stuhlgänge'))),
    S.histWarn || q ? null : el('span', {}, t('Ø') + ' ', el('b', {}, fmtN(stools / days)), ' ' + t('pro Tag')), // gefiltert ergibt ein Tagesschnitt keinen Sinn
    blood ? el('span', {}, el('b', {}, blood + '×'), ' ' + t('Blut')) : null,
    mucus ? el('span', {}, el('b', {}, mucus + '×'), ' ' + t('Schleim')) : null,
    pain ? el('span', {}, el('b', {}, pain + '×'), ' ' + t('Schmerzen')) : null,
    luft ? el('span', {}, el('b', {}, luft + '×'), ' ' + t('Luft')) : null,
    ...(kind === 'both' ? [[nFood, t('Essen')], [nMed, t('Medikamente')]].filter(([n]) => n).map(([n, x]) => el('span', {}, el('b', {}, n + '×'), ' ' + x)) : []));

  const body = el('div', { class: 'list' });
  const all = [...(kind === 'food' || kind === 'med' ? [] : list).map((e) => ({ e, d: e.date, k: e.date + e.time })), ...foods.map((f) => ({ f, d: f.date, k: f.date + f.time }))].sort((a, b) => b.k.localeCompare(a.k));
  if (!all.length) body.append(el('div', { class: 'empty' }, q ? t('Nichts mit „{q}“ in diesem Zeitraum.', { q }) : t('Keine Einträge in diesem Zeitraum.')));
  const byDay = new Map();
  for (const x of all) { if (!byDay.has(x.d)) byDay.set(x.d, []); byDay.get(x.d).push(x); }
  const dayList = [...byDay]; let idx = 0;
  // Bei vielen Einträgen (Tausende) wird die Liste stückweise aufgebaut
  const more = (n = 120) => {
    let c = 0;
    while (idx < dayList.length && c < n) {
      const [d, items] = dayList[idx++];
      const nodes = [el('div', { class: 'day' }, el('span', {}, dayLabel(d)), el('span', {}, items.length + '×')),
        el('div', { class: 'card' }, items.map((x) => (x.e ? rowEl(x.e) : foodRowEl(x.f))))];
      if (note && note.parentNode === body) note.before(...nodes); else body.append(...nodes); // Hinweis bleibt ganz unten
      c += items.length;
    }
    return idx < dayList.length;
  };
  more();
  body.addEventListener('scroll', () => { if (body.scrollTop + body.clientHeight > body.scrollHeight - 700) more(); });
  if (note) body.append(note); // Hinweis zu älteren Einträgen steht am Ende der Seite, damit er nichts verdeckt
  body.dataset.key = key;
  const parts = [summary, body].filter(Boolean);
  if (keep) root.append(...parts); else { const filters = el('div', { class: 'filters' }, pillRow()); if (intakeOn() && S.histSearch && kind !== 'stool' && !S.histWarn) filters.append(foodSearch(kind)); root.append(filters, ...parts); }
  while (body.scrollHeight < prevScroll + body.clientHeight + 300 && more()); // Scrollposition nach Änderungen halten
  body.scrollTop = prevScroll;
}
