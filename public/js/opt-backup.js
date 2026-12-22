// Optionen: Sichern, Importieren, Erinnerung, automatisches Backup, Gerät wechseln
import { LOC, t } from './i18n.js';
import { loadRemote } from './remote.js';
import { S } from './state.js';
import { activeFoods, activeMeds, cutoff, viewEntries } from './store.js';
import { exportCsv, exportJson, exportJsonEncrypted, importFile, exportFoodCsv, exportMedCsv, sorted } from './transfer.js';
import { askAutoPassword, askWhole, askSheet } from './admin.js';
import { bioEnabled, bioUnlock } from './bio.js';
import { refreshViews, toast } from './ui.js';
import { DAYS_MAX, KEEP_MAX, KEEP_OPTIONS, autoAvailable, autoDays, autoEncAvailable, autoEncrypted, autoFolder, autoKeep, autoPassword, autoState, clearAutoPassword, isCustomDays, isCustomKeep, runAutoBackup, setAutoDays, setAutoKeep } from './autobackup.js';
import { REMIND_MAX, REMIND_OPTIONS, backupDue, isCustomRemind, remindDays, setRemindDays } from './bkprefs.js';
import { lockOn } from './applock.js';
import { $, LS, el, openOverlay } from './util.js';
import { renderData } from './data.js';
import { btn, card, chipSet, exRow, more, show } from './opt-ui.js';
import { askOldPin } from './opt-lock.js';

export const pickFile = (file) => { S.stayOnReturn = Date.now(); file.click(); }; // nach der Auswahl auf dieser Seite bleiben (siehe app.js)
export function fileInput(done = renderData) {
  const file = el('input', { type: 'file', accept: '.json,.csv,text/csv,application/json', hidden: true });
  file.addEventListener('change', async () => {
    const f = file.files[0]; if (!f) return;
    let failed = false;
    try { S.dataMsg = await importFile(f); } catch (err) { S.dataMsg = t('Import fehlgeschlagen: ') + err.message; failed = !!err.message; }
    file.value = ''; refreshViews(); done();
    // Die Meldung steht oben auf der Seite; dorthin scrollen, damit man sie sieht (Fehler zusätzlich als Hinweis unten)
    const l = $('#vData .list'); if (l && S.dataMsg) l.scrollTop = 0;
    if (failed) toast(S.dataMsg);
  });
  return file;
}
// Backup-Passwort anzeigen: bei eingeschalteter App-Sperre erst Fingerabdruck/Gesicht oder PIN
async function showAutoPassword() {
  if (lockOn() && !((bioEnabled() && (await bioUnlock())) || (await askOldPin(t('Passwort anzeigen'))))) return;
  const pw = await autoPassword();
  if (!pw) { toast(t('Dieses Passwort wurde vor dem Update festgelegt und ist nicht gespeichert. Lege es unter „Passwort ändern“ neu fest, dann lässt es sich anzeigen.')); return; }
  const close = () => ov.remove();
  const ok = el('button', { type: 'button', class: 'primary' }, t('Schließen'));
  ok.addEventListener('click', close);
  const sheet = el('div', { class: 'sheet', role: 'dialog', 'aria-label': t('Backup-Passwort') },
    el('h2', {}, t('Backup-Passwort')), el('p', { class: 'pwshow' }, pw), el('div', { class: 'btns' }, ok));
  const ov = openOverlay(sheet, close);
}

// Einträge für den Export: mit Server immer alle, auch die älteren, die nicht auf dem Gerät liegen. null = abgebrochen.
// Ist der Server nicht erreichbar, bleibt nur ein lokales Backup; das wird erst nach einer Rückfrage erstellt.
async function exportEntries() {
  if (S.standalone || !cutoff()) return sorted(); // alles liegt auf dem Gerät
  let ok = false;
  if (!S.offline) {
    toast(t('Lade alle Einträge …'));
    const need = { key: 'export-all', from: '0000-01-01', to: '9999-12-31' };
    delete S.remoteMeta[need.key]; await loadRemote(need);
    ok = !!(S.remoteMeta[need.key] && S.remoteMeta[need.key].ok);
  }
  if (ok) return viewEntries().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const v = await askSheet({ title: t('Server nicht erreichbar'), ok: t('Lokales Backup erstellen'),
    text: t('Ohne Server ist nur ein lokales Backup möglich. Es enthält nur die Einträge, die auf diesem Gerät liegen; ältere fehlen.') });
  return v ? sorted() : null;
}

// Backup mit Passwort (AES-256-GCM); beim Import fragt die App danach
const encryptedBackup = async () => {
  const entries = await exportEntries(); if (!entries) return;
  const v = await askSheet({ title: t('Verschlüsselt sichern'), text: t('Die Datei lässt sich nur mit diesem Passwort öffnen. Vergisst du es, sind die Daten darin verloren.'),
    fields: [{ name: 'a', type: 'password', label: t('Passwort'), required: true }, { name: 'b', type: 'password', label: t('Passwort wiederholen'), required: true }], ok: t('Sichern'),
    // Fehler direkt im Dialog zeigen; das Fenster bleibt offen
    check: (x) => (x.a.length < 8 ? t('Das Passwort braucht mindestens {n} Zeichen.', { n: 8 }) : x.a !== x.b ? t('Die Passwörter stimmen nicht überein.') : '') });
  if (!v) return;
  try { show(await exportJsonEncrypted(v.a, entries)); } catch (e) { show(e.message); }
};
const lastBk = () => LS.get('lastBackup', 0), daysSince = () => Math.floor((Date.now() - lastBk()) / 86400000);
export const backupIsDue = () => S.standalone && backupDue();
export const backupWarning = () => (backupIsDue()
  ? el('div', { class: 'dmsg' }, lastBk() ? t('Dein letztes Backup ist {n} Tage alt.', { n: daysSince() }) : t('Du hast noch kein Backup gemacht.'), ' ' + t('Die Daten liegen nur auf diesem Gerät – sichere sie regelmäßig als JSON-Datei.')) : null);
const lastBkText = () => (!lastBk() ? t('Letzter Export: noch keiner') : daysSince() < 1 ? t('Letzter Export: heute') : daysSince() === 1 ? t('Letzter Export: gestern') : t('Letzter Export: vor {n} Tagen', { n: daysSince() }));
// Automatisches Backup (nur Android-App): Datei in „Dokumente/GutKeeper“
const autoRow = () => {
  const st = autoState();
  const stat = !st ? null : st.ok ? t('Letztes automatisches Backup: {d}', { d: new Date(st.at).toLocaleString(LOC, { dateStyle: 'short', timeStyle: 'short' }) })
    : t('Automatisches Backup fehlgeschlagen: {e}', { e: st.error });
  const enc = autoEncrypted(), on = autoDays() > 0;
  // Passwort festlegen (askAutoPassword in admin.js); anzeigen erst nach PIN/Fingerabdruck, falls die App-Sperre an ist
  const askAutoPw = async () => { if (await askAutoPassword()) renderData(); };
  const pickEnc = (v) => { if (v && !enc) askAutoPw(); else if (!v && enc) clearAutoPassword().then(renderData); };
  // „Eigene“: Zahl über das Eingabefenster; der gewählte Wert steht dann auf dem Chip
  const customDays = isCustomDays(), customKeep = isCustomKeep();
  const pickDays = async (v) => { if (v !== 'custom') return setAutoDays(v); const n = await askWhole({ title: t('Eigenes Intervall'), text: t('Alle wie viele Tage soll ein Backup angelegt werden?'), label: t('Tage (1 bis {n})', { n: DAYS_MAX }), max: DAYS_MAX, value: autoDays() || '' }); if (n) { setAutoDays(n); renderData(); } };
  const pickKeep = async (v) => { if (v !== 'custom') return setAutoKeep(v); const n = await askWhole({ title: t('Eigene Anzahl'), text: t('Wie viele automatische Backups sollen aufbewahrt werden? Ältere werden gelöscht.'), label: t('Anzahl (1 bis {n})', { n: KEEP_MAX }), max: KEEP_MAX, value: autoKeep() }); if (n) { setAutoKeep(n); renderData(); } };
  return el('div', { class: 'setrow' }, el('div', { class: 'setlbl' }, t('Automatisches Backup')),
    chipSet([[0, t('Aus')], [7, t('Wöchentlich')], [1, t('Täglich')], ['custom', customDays ? t('Eigene: alle {n} Tage', { n: autoDays() }) : t('Eigene')]], customDays ? 'custom' : autoDays(), pickDays),
    ...(on ? [
      el('div', { class: 'setlbl' }, t('Anzahl behalten')),
      chipSet([...KEEP_OPTIONS.map((n) => [n, String(n)]), ['custom', customKeep ? t('Eigene: {n}', { n: autoKeep() }) : t('Eigene')]], customKeep ? 'custom' : autoKeep(), pickKeep),
      ...(autoEncAvailable() ? [el('div', { class: 'setlbl' }, t('Verschlüsselung')), chipSet([[true, t('Mit Passwort')], [false, t('Aus')]], enc, pickEnc)]
        : [el('p', { class: 'warn' }, t('Verschlüsselte Backups gehen hier nicht: Das Gerät kann den Schlüssel nicht sicher speichern. Die Dateien werden unverschlüsselt gespeichert.'))]),
      ...(enc && !autoEncAvailable() ? [el('p', { class: 'warn' }, t('Das Backup-Passwort ist nicht mehr verfügbar. Es wird nichts gesichert, bis du es neu festlegst.'))] : []),
    ] : []),
    el('p', { class: 'bk-2' }, t('Speichert beim Öffnen der App eine Datei im Ordner Dokumente/{f} und behält die letzten {n}; ältere werden gelöscht.', { n: autoKeep(), f: autoFolder() }) + ' '
      + (enc ? t('Die Dateien sind mit deinem Backup-Passwort verschlüsselt. Beim Import fragt die App danach.') : t('Die Datei ist nicht verschlüsselt und für andere Apps mit Dateizugriff lesbar.'))),
    ...(stat ? [el('p', { class: st && !st.ok ? 'warn' : 'bk-2' }, stat)] : []),
    el('div', { class: 'drow' }, btn(t('Jetzt sichern'), async () => {
      const r = await runAutoBackup(true);
      toast(r === true ? t('Backup gespeichert: {f}', { f: (autoState() || {}).name || '' }) : r === false ? t('Backup fehlgeschlagen: {e}', { e: (autoState() || {}).error || '' }) : t('Nichts gesichert: Es gibt noch keine Einträge.'));
      renderData();
    }),
      ...(enc ? [btn(t('Passwort anzeigen'), showAutoPassword), btn(t('Passwort ändern'), askAutoPw)] : [])));
};
// Roter Punkt an dem, was man antippen soll, solange ein Backup fällig ist (wie am Tab „Optionen“)
const dotted = (b) => { if (backupIsDue()) b.classList.add('alert'); return b; };
export const saveCard = () => { const solo = S.standalone, hasFood = S.foodOn || activeFoods().length, hasMed = S.medOn || activeMeds().length; return card(t('Sichern (Export)'),
  el('p', { class: 'bk-2' }, lastBkText() + ' ' + t('(auf diesem Gerät)')),
  ...(solo ? [el('p', {}, t('Deine Einträge liegen nur auf diesem Gerät. Sichere sie regelmäßig als Datei und bewahre sie woanders auf, z. B. in einer Cloud oder auf dem PC.'))] : [el('p', { class: 'bk-2' }, t('Mit Server werden auch ältere Einträge gesichert, die nicht auf diesem Gerät liegen.'))]),
  el('div', { class: 'drow' }, dotted(btn(t('Als JSON mit Passwort'), encryptedBackup, 'primary'))),
  el('p', { class: 'bk-2' }, t('Eine Datei mit allen Einträgen, auch Essen und Medikamenten. Lässt sich später wieder vollständig einlesen. Beim Import fragt die App nach dem Passwort.')),
  more('nopw', t('Ohne Passwort sichern'),
    exRow(t('JSON ohne Passwort'), t('Jeder, der die Datei bekommt, kann sie lesen. Nur sinnvoll, wenn sie auf deinem eigenen Gerät bleibt.'),
      btn(t('Ohne Passwort sichern'), async () => { const l = await exportEntries(); if (l) show(await exportJson(l)); }))),
  more('fmt', t('Weitere Formate'),
    exRow(t('Als Tabelle'), hasFood || hasMed ? t('CSV für Tabellenprogramme. Essen und Medikamente sind eigene Dateien, beim Import werden sie automatisch erkannt.') : t('CSV für Tabellenprogramme.'),
      btn(hasFood || hasMed ? t('Stuhl (CSV)') : t('CSV'), async () => { const l = await exportEntries(); if (l) show(await exportCsv(l)); }), ...(hasFood ? [btn(t('Essen (CSV)'), async () => show(await exportFoodCsv()))] : []), ...(hasMed ? [btn(t('Medikamente (CSV)'), async () => show(await exportMedCsv()))] : [])))); };
// Erinnerung und automatisches Backup: eigener Bereich, nur ohne Server
export const remindCard = () => (!S.standalone ? null : card(autoAvailable() ? t('Erinnerung und Automatik') : t('Backup-Erinnerung'),
    el('div', { class: 'setrow' }, ...(autoAvailable() ? [el('div', { class: 'setlbl' }, t('Backup-Erinnerung'))] : []),
      chipSet([[0, t('Aus')], ...REMIND_OPTIONS.map((n) => [n, t('{n} Tage', { n })]), ['custom', isCustomRemind() ? t('Eigene: {n} Tage', { n: remindDays() }) : t('Eigene')]],
        isCustomRemind() ? 'custom' : remindDays(), async (v) => {
          if (v !== 'custom') return setRemindDays(v);
          const n = await askWhole({ title: t('Eigene Erinnerung'), text: t('Nach wie vielen Tagen ohne Backup soll die App erinnern?'), label: t('Tage (1 bis {n})', { n: REMIND_MAX }), max: REMIND_MAX, value: remindDays() || '' });
          if (n) setRemindDays(n);
          renderData();
        }),
      el('p', { class: 'bk-2' }, t('Zeigt beim Öffnen der App einen Hinweis und einen roten Punkt am Tab „Optionen“.'))),
    ...(autoAvailable() ? [autoRow()] : [])));
export const importCard = () => { const file = fileInput(); return card(t('Importieren'),
  el('p', {}, t('Liest eine JSON- oder CSV-Datei ein. Vorhandene Einträge bleiben erhalten, doppelte werden übersprungen.')),
  el('p', { class: 'bk-2' }, t('Angenommen werden nur JSON-Backups und CSV-Dateien. Vor dem Import siehst du eine Vorschau, erst dann wird etwas übernommen.')),
  more('imp', t('Beim Import'),
    el('div', { class: 'chips' }, [['merge', t('Zusammenführen')], ['new', t('Als neue Einträge (neue IDs)')]].map(([v, l]) => {
      const b = el('button', { type: 'button', class: 'chip' + (S.importMode === v ? ' on' : '') }, l);
      b.addEventListener('click', () => { S.importMode = v; renderData(); }); return b;
    })),
    el('p', { class: 'bk-2' }, S.importMode === 'new' ? t('Neue IDs: Nichts wird überschrieben, alles kommt als neue Einträge dazu (gleiche Einträge zur selben Zeit werden übersprungen).') : t('Zusammenführen: Einträge mit gleicher ID werden aktualisiert, wenn die Datei neuer ist.'))),
  el('div', { class: 'drow' }, btn(t('Datei wählen …'), () => pickFile(file), 'primary')),
  el('p', { class: 'bk-2 mt' }, t('Felder wie Drang, Blut oder Luft dürfen leer sein.')), file); };
export const moveCard = () => { const file = fileInput(); return card(t('Auf ein neues Gerät übertragen'),
  el('p', {}, t('Ohne Server wandern die Daten per Datei. Das geht in drei Schritten.')),
  exRow(t('1. Auf dem alten Gerät'), t('Sichere alle Einträge in einer Datei. Mit Passwort ist sie geschützt, falls sie unterwegs in einer Cloud oder in einem Postfach liegt.'),
    btn(t('Mit Passwort sichern'), encryptedBackup, 'primary')),
  exRow(t('2. Datei übertragen'), t('Schicke sie dir selbst, z. B. per Teilen-Menü, E-Mail, Cloud oder USB. Installiere die App auf dem neuen Gerät.')),
  exRow(t('3. Auf dem neuen Gerät'), t('Wähle hier die Datei aus. Bei einer verschlüsselten Datei fragt die App nach dem Passwort.'), btn(t('Datei wählen …'), () => pickFile(file), 'primary')),
  el('p', { class: 'bk-2 mt' }, t('Danach kannst du auf dem alten Gerät die Einträge löschen.')), file); };
