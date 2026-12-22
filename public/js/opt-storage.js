// Optionen: Speicherverbrauch und „Daten auf diesem Gerät“
import { t } from './i18n.js';
import { S } from './state.js';
import { activeEntries, cutoff, keepMonths, persist, purgeOld, scheduleSync } from './store.js';
import { vault } from './vault.js';
import { refreshViews, toast } from './ui.js';
import { prefsOn, startPrefs, stopPrefs } from './prefs.js';
import { LS, el, fmtBytes, fmtD, nE, nF } from './util.js';
import { renderData } from './data.js';
import { api, card } from './opt-ui.js';

const monthsLabel = (m) => (m === 0 ? t('alles') : m % 12 === 0 && m >= 24 ? t('{n} Jahre', { n: m / 12 }) : t('{n} Monate', { n: m }));
const setKeep = (m) => {
  const old = keepMonths(); S.keepOverride = m; LS.set('keep', m);
  if (!m || (old && m > old)) { S.seq = 0; persist(); } // mehr Daten gewünscht: beim nächsten Abgleich vom Server nachladen
  purgeOld(); persist(); S.dataMsg = m ? t('Dieses Gerät speichert jetzt {x}.', { x: monthsLabel(m) }) : t('Dieses Gerät speichert jetzt alle Einträge.');
  scheduleSync(0); refreshViews(); renderData();
};
export const deviceCard = () => {
  const active = activeEntries().length;
  const cut = cutoff(), def = S.config && Number.isFinite(S.config.localMonths) ? S.config.localMonths : 12;
  const opts = [...new Set([def, 12, 36, 0])].sort((x, y) => (x || 1e9) - (y || 1e9));
  return card(t('Daten auf diesem Gerät'),
    el('p', {}, t('Wie weit zurück soll dieses Gerät Einträge speichern? Ältere bleiben auf dem Server und können bei bestehender Verbindung trotzdem angesehen werden.')),
    el('div', { class: 'chips' }, opts.map((m) => {
      const b = el('button', { type: 'button', class: 'chip' + (keepMonths() === m ? ' on' : '') }, m === 0 ? t('Alles') : monthsLabel(m));
      b.addEventListener('click', () => setKeep(m)); return b;
    })),
    el('p', { class: 'bk-2 mt' }, `${t('{n} gespeichert', { n: nE(active) })}${cut ? ' ' + t('seit {d}', { d: fmtD(cut) }) : ''}. ${t('Standard des Servers: {x}.', { x: def ? monthsLabel(def) : t('alles') })}`),
    ...(cut ? [
      el('p', { class: 'mt' }, t('Ältere Zeiträume in Verlauf, Statistik und Bericht:')),
      el('div', { class: 'chips' }, [[true, t('Automatisch laden')], [false, t('Nur auf Tipp')]].map(([v, l]) => {
        const b = el('button', { type: 'button', class: 'chip' + (S.remoteAuto === v ? ' on' : '') }, l);
        b.addEventListener('click', () => { S.remoteAuto = v; LS.set('remote', v); renderData(); }); return b;
      })),
      el('p', { class: 'bk-2 mt' }, t('Dabei werden nur die gewünschten Einträge komprimiert übertragen und nicht auf dem Gerät gespeichert. Grobe Größe: ein Monat etwa 3 KB, ein Jahr etwa 40 KB, alle 4.600 Einträge etwa 150 KB. Im WLAN oder per VPN daheim kostet das kein Mobilfunk-Datenvolumen; per Mobilfunk zählt es dazu. Ohne Verbindung fehlen die älteren Einträge.')),
    ] : []));
};

// Speicherverbrauch: Gerät und Server
export const storageCard = () => {
  const active = activeEntries().length;
  const LIMIT = 5 * 1024 * 1024; // grobe Obergrenze des Browser-Speichers (localStorage)
  const idb = vault.mode === 'idb'; // verschlüsselter Speicher (IndexedDB): keine 5-MB-Grenze
  let used = 0;
  if (idb) used = JSON.stringify(S.entries).length + JSON.stringify(S.foods).length;
  else for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('gutkeeper.')) used += k.length + localStorage.getItem(k).length; }
  const bar = (f) => el('div', { class: 'stor-bar' }, el('i', { style: `width:${Math.max(1, Math.min(100, f * 100))}%` }));
  const block = (title, ...kids) => el('div', { class: 'stor-b' }, el('div', { class: 'stor-t' }, title), ...kids);
  const cut = cutoff();
  const local = block(t('Auf diesem Gerät'), ...(idb ? [] : [bar(used / LIMIT)]),
    el('p', { class: 'bk-2' }, `${idb ? fmtBytes(used) : t('{a} von ca. {b}', { a: fmtBytes(used), b: fmtBytes(LIMIT) })} · ${nE(active)}${cut ? ' ' + t('seit {d}', { d: fmtD(cut) }) : ''}`),
    el('p', { class: 'bk-2' }, idb ? t('Verschlüsselt gespeichert (IndexedDB).') : t('Unverschlüsselt im Browser-Speicher. Mit HTTPS wird der lokale Speicher automatisch verschlüsselt.')));
  // Die asynchronen Angaben werden beim erneuten Zeichnen sofort aus dem Zwischenspeicher gesetzt, damit die Höhe der Seite (und damit die Scrollposition) stabil bleibt
  const showUsage = (u) => { if (u) local.append(el('p', { class: 'bk-2' }, t('Browser-Speicher der App insgesamt: {x} (inkl. App-Dateien)', { x: fmtBytes(u) }))); };
  if (S.usageCache) showUsage(S.usageCache);
  if (navigator.storage && navigator.storage.estimate) {
    navigator.storage.estimate().then((e) => { if (e.usage && !S.usageCache) showUsage(e.usage); S.usageCache = e.usage || 0; }).catch(() => {});
  }
  if (S.standalone) return card(t('Speicherverbrauch'), local);
  const server = block(t('Auf dem Server'), el('p', { class: 'bk-2' }, t('Lade …')));
  // Normale Nutzer bekommen nur ihre eigenen Zahlen (kein db/backups/disk, siehe server/storage.js): die Angaben sind optional
  const fill = (i) => {
    const range = i.entries.first ? ` (${fmtD(i.entries.first)} – ${fmtD(i.entries.last)})` : '';
    const rows = [];
    if (i.db != null) rows.push(t('Datenbank: {a} · {b}', { a: fmtBytes(i.db), b: nE(i.entries.active) + range }));
    else rows.push(nE(i.entries.active) + range);
    if (i.backups) rows.push(t('Backups: {a} in {n} {u}', { a: fmtBytes(i.backups.bytes), n: i.backups.count, u: i.backups.count === 1 ? t('Datei') : t('Dateien') }));
    if (S.medOn && i.foods) rows.push(t('Essen und Medikamente: {n}', { n: nE(i.foods.active) }));
    else if (S.foodOn && i.foods) rows.push(t('Essen: {n}', { n: nF(i.foods.active) }));
    if (i.entries.active > active) rows.push(t('{n} nur auf dem Server (älter als der Speicher-Zeitraum dieses Geräts)', { n: nE(i.entries.active - active) }));
    server.replaceChildren(el('div', { class: 'stor-t' }, t('Auf dem Server')),
      ...(i.disk ? [bar((i.disk.total - i.disk.free) / i.disk.total)] : []),
      ...rows.map((r) => el('p', { class: 'bk-2' }, r)),
      ...(i.disk ? [el('p', { class: 'bk-2' }, t('Datenträger: {a} frei von {b}', { a: fmtBytes(i.disk.free), b: fmtBytes(i.disk.total) }))] : []));
  };
  // Eine unerwartete Antwort darf die Seite nie leer lassen: Zwischenspeicher verwerfen, Platzhalter zeigen
  const safeFill = (i) => { try { fill(i); } catch { S.serverInfo = null; server.replaceChildren(el('div', { class: 'stor-t' }, t('Auf dem Server')), el('p', { class: 'bk-2' }, t('Server nicht erreichbar.'))); } };
  if (S.serverInfo) safeFill(S.serverInfo); // zuletzt bekannter Stand, wird gleich aktualisiert
  api('/api/storage').then((i) => { S.serverInfo = i; safeFill(i); })
    .catch(() => { if (!S.serverInfo) server.replaceChildren(el('div', { class: 'stor-t' }, t('Auf dem Server')), el('p', { class: 'bk-2' }, t('Server nicht erreichbar.'))); });
  return card(t('Speicherverbrauch'), local, server);
};

// Einstellungen zwischen den Geräten eines Kontos abgleichen (prefs.js), standardmäßig aus
export async function setPrefsSync(on) {
  if (S.offline) { toast(t('Im Offline-Modus nicht möglich.')); return; }
  let r;
  try { r = await api('/api/settings', { method: 'POST', body: JSON.stringify({ prefs: on }) }); } catch { toast(t('Server nicht erreichbar')); return; }
  if (typeof r.prefs !== 'boolean') { toast(t('Der Server kennt diese Einstellung noch nicht. Aktualisiere zuerst den Server.')); return; }
  if (r.prefs) startPrefs(); else stopPrefs();
  scheduleSync(0);
}
export const prefsCard = () => card(t('Einstellungen abgleichen'),
  el('p', {}, t('Überträgt auch deine Schlagwörter, angehefteten Speisen und Medikamente, Ansichtseinstellungen, die Notiz für die Arztpraxis und die Angaben für den PDF-Bericht auf deine anderen Geräte.')),
  el('div', { class: 'chips' }, [[true, t('An')], [false, t('Aus')]].map(([v, l]) => { const b = el('button', { type: 'button', class: 'chip' + (prefsOn() === v ? ' on' : '') }, l); b.addEventListener('click', () => { if (prefsOn() !== v) setPrefsSync(v).then(renderData); }); return b; })),
  el('p', { class: 'bk-2 mt' }, (S.dataKey ? t('Auch diese Daten sind Ende-zu-Ende-verschlüsselt.') : t('Diese Daten liegen dann lesbar auf dem Server, auch Name und Geburtsdatum, falls gemerkt.')) + ' '
    + t('PIN, Fingerabdruck, Backup-Passwort, Darstellung und Sprache bleiben auf dem jeweiligen Gerät. Ausschalten löscht die Kopie auf dem Server.')));
