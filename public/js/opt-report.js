// Optionen: PDF-Bericht
import { LOC, fileBase, isDe, t } from './i18n.js';
import { getRange } from './filters.js';
import { loadRemote, needFor, remoteStatus } from './remote.js';
import { buildReport } from './report.js';
import { S } from './state.js';
import { activeEntries, activeFoods, activeMeds } from './store.js';
import { download } from './transfer.js';
import { askSheet } from './admin.js';
import { LS, addDays, diffDays, parseD, el, stampStr, todayStr, ymd, DEV } from './util.js';
import { renderData } from './data.js';
import { api } from './opt-ui.js';
import { prefsOn } from './prefs.js';

export const rep = { from: null, to: null };
const repMode = () => (['short', 'normal', 'full'].includes(DEV.get('reportMode', 'normal')) ? DEV.get('reportMode', 'normal') : 'normal');
export function reportCard() {
  const today = todayStr();
  if (!rep.from) { const r = getRange(); rep.from = r.from; rep.to = r.to > today ? today : r.to; }
  const f = el('input', { type: 'date', class: 'dt', value: rep.from, 'aria-label': t('Von') });
  const tt = el('input', { type: 'date', class: 'dt', value: rep.to, 'aria-label': t('Bis') });
  f.addEventListener('change', () => { if (f.value) rep.from = f.value; });
  tt.addEventListener('change', () => { if (tt.value) rep.to = tt.value; });
  const quick = (label, from) => {
    const b = el('button', { type: 'button', class: 'chip' }, label);
    b.addEventListener('click', async () => { rep.from = await from(); rep.to = today; renderData(); });
    return b;
  };
  // „Alles“: ältester Eintrag auf Gerät UND Server (die Server-Angabe wird bei Bedarf geholt, sonst gälte nur der lokale Zeitraum)
  const first = async () => {
    if (!S.standalone && !S.serverInfo) { try { S.serverInfo = await api('/api/storage'); } catch { /* Server nicht erreichbar: nur lokale Einträge */ } }
    const dates = [S.serverInfo && S.serverInfo.entries.first, activeEntries().map((e) => e.date).sort()[0]].filter(Boolean).sort();
    return dates[0] || today;
  };
  const go = el('button', { type: 'button', class: 'dbtn primary' }, t('PDF erstellen'));
  go.addEventListener('click', async () => {
    let [a, b] = [rep.from, rep.to]; if (a > b) [a, b] = [b, a];
    // Angaben für den Bericht: Name/Geburtsdatum nur im PDF, Essen optional; auf Wunsch auf diesem Gerät gemerkt
    const info = LS.get('reportInfo', null) || null;
    const hasFood = S.foodOn || activeFoods().length > 0, hasMed = S.medOn || activeMeds().length > 0, hasNote = !!String(LS.get('reportNote', '') || '').trim();
    const v = await askSheet({ title: t('PDF-Bericht'), focus: false, ok: t('PDF erstellen'),
      text: t('Name und Geburtsdatum sind freiwillig und erscheinen nur im PDF, z. B. für die Arztpraxis.'),
      fields: [{ name: 'name', label: t('Name (optional)'), value: (info && info.name) || '' }, { name: 'birth', label: t('Geburtsdatum (optional)'), value: (info && info.birth) || '' },
        ...(hasNote ? [{ name: 'note', type: 'toggle', label: t('Notizen und Fragen einbeziehen'), value: !!(info && info.note) }] : []),
        ...(hasFood ? [{ name: 'food', type: 'toggle', label: t('Essen einbeziehen'), value: !!(info && info.food) }] : []),
        ...(hasMed ? [{ name: 'med', type: 'toggle', label: t('Medikamente einbeziehen'), value: info && info.med !== undefined ? info.med : S.medOn }] : []),
        { name: 'bw', type: 'toggle', label: t('Schwarz-Weiß (für Drucker ohne Farbe)'), value: !!(info && info.bw) },
        { name: 'password', type: 'password', label: t('Passwort für das PDF (optional)'), value: '' },
        { name: 'keep', type: 'toggle', label: prefsOn() ? t('Angaben merken') : t('Angaben auf diesem Gerät merken'), value: !!info }] });
    if (!v) return;
    const opts = { name: v.name.trim().slice(0, 60), birth: v.birth.trim().slice(0, 20), food: !!v.food, ...(hasMed ? { med: !!v.med } : {}), bw: !!v.bw, note: !!v.note };
    LS.set('reportInfo', v.keep ? opts : null); // das Passwort wird nie gespeichert
    opts.password = v.password || '';
    opts.note = v.note ? LS.get('reportNote', '') || '' : ''; // nur wenn angekreuzt
    // auch der gleich lange Zeitraum davor wird gebraucht (Vergleich in der Zusammenfassung)
    const span = diffDays(a, b > today ? today : b) + 1, pa = ymd(addDays(parseD(a), -span));
    const need = needFor(pa, b); // Zeitraum reicht über den lokal gespeicherten Bereich hinaus: vom Server nachladen
    let missing = false;
    if (need && remoteStatus(need) !== 'ok') {
      S.dataMsg = t('Lade ältere Einträge vom Server …'); renderData();
      await loadRemote(need); missing = remoteStatus(need) !== 'ok';
    }
    const mode = repMode();
    const { blob, count } = await buildReport(a, b, mode, opts);
    const modeName = { short: isDe ? 'kurz' : 'short', normal: 'normal', full: isDe ? 'ausfuehrlich' : 'detailed' }[mode];
    download(`${fileBase()}-${isDe ? 'bericht' : 'report'}-${modeName}-${a}_${b}-${stampStr()}.pdf`, blob, 'application/pdf');
    S.dataMsg = (count ? (count === 1 ? t('PDF mit 1 Eintrag erstellt.') : t('PDF mit {n} Einträgen erstellt.', { n: count.toLocaleString(LOC) })) : t('PDF erstellt (keine Einträge im Zeitraum).'))
      + (missing ? ' ' + t('Ältere Einträge konnten nicht vom Server geladen werden, der Bericht enthält nur lokale Einträge.') : '');
    renderData();
  });
  // Hinweis nur, wenn der Zeitraum über die lokal gespeicherten Monate hinausgeht
  const hint = el('p', { class: 'bk-2 rep-hint' }, t('Ältere Einträge werden beim Erstellen vom Server geladen.'));
  const updHint = () => { let [a, b] = [rep.from, rep.to]; if (a > b) [a, b] = [b, a]; hint.hidden = S.standalone || !needFor(a, b); };
  f.addEventListener('change', updHint); tt.addEventListener('change', updHint); updHint();
  // Notiz für die Arztpraxis: jederzeit hier aufschreiben, wird sofort gespeichert (verschlüsselt, nie exportiert; auf andere Geräte nur mit „Einstellungen abgleichen“)
  const note = el('textarea', { class: 'askin', rows: 4, maxlength: 800, placeholder: t('z. B. Fragen für den nächsten Termin'), 'aria-label': t('Notizen und Fragen für die Arztpraxis') });
  note.value = LS.get('reportNote', '') || '';
  note.addEventListener('input', () => LS.set('reportNote', note.value));
  // kompakte Seite: eigene Klasse „rep-card“ (siehe style.css), die Überschrift steht schon im Seitenkopf
  return el('div', { class: 'dcard rep-card' },
    el('div', { class: 'setlbl' }, t('Umfang')),
    el('div', { class: 'chips' }, [['short', t('Kurz')], ['normal', t('Normal')], ['full', t('Ausführlich')]].map(([v, label]) => {
      const b = el('button', { type: 'button', class: 'chip' + (repMode() === v ? ' on' : '') }, label);
      b.addEventListener('click', () => { DEV.set('reportMode', v); renderData(); }); return b;
    })),
    el('p', { class: 'bk-2 rep-desc' }, { short: t('Alle Auswertungen, von den Einträgen nur die Auffälligkeiten.'), normal: t('Alle Auswertungen und alle Einträge als kompakte Tabelle mit Notizen.'), full: t('Alle Auswertungen und alle Einträge, jede Angabe in eigener Spalte.') }[repMode()]),
    el('div', { class: 'setlbl' }, t('Zeitraum')),
    el('div', { class: 'chips rep-chips' }, quick(t('4 Wochen'), () => ymd(addDays(new Date(), -27))), quick(t('3 Monate'), () => ymd(addDays(new Date(), -90))), quick(t('Alles'), first)),
    el('div', { class: 'sub rep-sub' }, f, el('span', { class: 'sep' }, t('bis')), tt),
    hint,
    el('div', { class: 'setlbl' }, t('Notizen und Fragen für die Arztpraxis')), note,
    el('p', { class: 'bk-2' }, (prefsOn() ? t('Wird automatisch gespeichert und mit deinen Geräten abgeglichen.') : t('Wird automatisch gespeichert, nur auf diesem Gerät.')) + ' ' + t('Beim Erstellen wählst du, ob die Notiz oben ins PDF kommt. Nie im Export.')),
    el('div', { class: 'drow' }, go));
}
