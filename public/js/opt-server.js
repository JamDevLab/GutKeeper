// Optionen: Server-Backups, Server-Verbindung und Status
import { t } from './i18n.js';
import { loadRemote } from './remote.js';
import { S } from './state.js';
import { activeEntries, cutoff, pendingCount, persist, persistFoods, scheduleSync, sync } from './store.js';
import { askSheet, call, errMsg } from './admin.js';
import { cleanServerUrl, serverConn } from './net.js';
import { vault } from './vault.js';
import { refreshViews, toast } from './ui.js';
import { autoAvailable } from './autobackup.js';
import { remindDays } from './bkprefs.js';
import { isNative } from './native.js';
import { LS, el, nE, openOverlay, DEV, clearLocalAccount, releaseToBase } from './util.js';
import { renderData } from './data.js';
import { api, btn, card, fmtDT } from './opt-ui.js';

export const fmtSize = (b) => (b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1)} MB`);
export const bkKind = (n) => (/-auto\.db(\.enc\.json)?$/.test(n) ? t('automatisch') : /-vor-restore\.db(\.enc\.json)?$/.test(n) ? t('vor Wiederherstellung') : t('manuell'));

export function confirmRestore(b, done) {
  const close = () => ov.remove();
  const cancel = el('button', { type: 'button' }, t('Abbrechen'));
  const go = el('button', { type: 'button', class: 'danger' }, t('Wiederherstellen'));
  cancel.addEventListener('click', close);
  go.addEventListener('click', async () => {
    close();
    S.dataMsg = t('Bitte warten …'); renderData();
    const r = await call('POST', '/api/restore', { name: b.name }); // ohne Zeitlimit: große Backups brauchen länger, der Server macht nach einem Abbruch trotzdem weiter
    S.dataMsg = r.status === 200 ? t('Backup vom {d} wiederhergestellt ({n}).', { d: fmtDT(b.mtime), n: nE(r.json.count) }) : errMsg(r);
    if (r.status === 200) { if (!S.syncing) await sync(); else scheduleSync(200); }
    refreshViews(); renderData();
  });
  const sheet = el('div', { class: 'sheet', role: 'alertdialog', 'aria-label': t('Backup wiederherstellen') },
    el('h2', {}, t('Backup wiederherstellen?')),
    el('p', { class: 'warn' }, t('Der Stand vom {d} ({n}) ersetzt die aktuellen Daten auf dem Server und auf allen Geräten. Noch nicht synchronisierte Änderungen auf diesem Gerät bleiben erhalten und werden danach gesendet. Vorher legt der Server automatisch einen Sicherungspunkt vom jetzigen Stand an.', { d: fmtDT(b.mtime), n: b.count == null ? '?' : nE(b.count) })),
    el('div', { class: 'btns' }, cancel, go));
  const ov = openOverlay(sheet, close);
}

export function confirmDeleteBackup(b, done) {
  const close = () => ov.remove();
  const cancel = el('button', { type: 'button' }, t('Abbrechen'));
  const go = el('button', { type: 'button', class: 'danger' }, t('Backup löschen'));
  cancel.addEventListener('click', close);
  go.addEventListener('click', async () => {
    close();
    try { await api('/api/backups/' + encodeURIComponent(b.name), { method: 'DELETE' }); toast(t('Backup gelöscht')); }
    catch { toast(t('Löschen fehlgeschlagen – Server nicht erreichbar?')); }
    done();
  });
  const sheet = el('div', { class: 'sheet', role: 'alertdialog', 'aria-label': t('Backup löschen') },
    el('h2', {}, t('Backup löschen?')),
    el('p', { class: 'warn' }, t('Das Backup vom {d} ({n}) wird vom Server entfernt. Deine aktuellen Daten bleiben unverändert.', { d: fmtDT(b.mtime), n: b.count == null ? '?' : nE(b.count) })),
    el('div', { class: 'btns' }, cancel, go));
  const ov = openOverlay(sheet, close);
}

// Eigenständige Version mit einem Server verbinden (auch aus dem geführten Einstieg).
// Bei einem Fehler öffnet sich der Dialog erneut mit der eingegebenen Adresse und der Meldung, statt die Eingabe zu verwerfen
export const connectServer = async (last = '', error = '') => {
  const v = await askSheet({
    title: t('Mit Server verbinden'),
    text: t('Adresse deines GutKeeper-Servers, z. B. https://gutkeeper.example.org. Die Einträge dieses Geräts werden zum Server übertragen. Der Server muss diese App in der Einstellung CORS_ORIGINS erlauben ({o}).', { o: location.origin }) + (autoAvailable() || remindDays() ? ' ' + t('Mit Server sichert der Server die Daten. Backup-Erinnerung und automatische Backups auf diesem Gerät entfallen dann.') : ''),
    fields: [{ name: 'url', label: t('Server-Adresse'), required: true, value: last }], ok: t('Verbinden'), error,
  });
  if (!v) return;
  const retry = (m) => connectServer(v.url, m);
  const url = cleanServerUrl(v.url);
  if (!url) return retry(t('Ungültige Adresse.'));
  if (location.protocol === 'https:' && url.startsWith('http:') && isNative()) { // Android-App: http ist erlaubt, wenn sie dafür gebaut wurde (tools/android-http.js); vorher warnen
    const ok = await askSheet({ title: t('Unverschlüsselte Verbindung'), danger: true, ok: t('Trotzdem verbinden'),
      text: t('Dieser Server ist nur über http erreichbar. Anmeldung und Einträge laufen dann unverschlüsselt durch dein Netz. Nutze das nur im eigenen, vertrauenswürdigen Heimnetz. Mit Ende-zu-Ende-Verschlüsselung bleiben die Einträge selbst geschützt.') });
    if (!ok) return;
  } else if (location.protocol === 'https:' && url.startsWith('http:')) return retry(t('Diese App läuft über HTTPS und erreicht keinen unverschlüsselten http://-Server. Bitte die https://-Adresse verwenden.'));
  toast(t('Verbinde …'));
  try {
    const ctrl = new AbortController(), to = setTimeout(() => ctrl.abort(), 8000);
    const r = await fetch(url + '/api/health', { credentials: 'omit', signal: ctrl.signal }); clearTimeout(to);
    const j = await r.json();
    if (!r.ok || j.status !== 'ok') throw new Error('health');
  } catch { return retry(isNative() && url.startsWith('http:') ? t('Keine Verbindung. Bei http muss die App dafür gebaut sein (siehe Anleitung, tools/android-http.js). Außerdem muss der Server die App in CORS_ORIGINS erlauben ({o}).', { o: location.origin }) : t('Keine Verbindung. Adresse prüfen. Der Server muss diese App in CORS_ORIGINS erlauben ({o}).', { o: location.origin })); }
  DEV.set('server', { url, adopt: true }); DEV.set('config', null); DEV.set('session', null);
  location.reload();
};

// Eigenständige Version (auch Android-App): mit einem GutKeeper-Server verbinden bzw. wieder trennen
export function serverLinkCard() {
  const conn = serverConn();
  const msg = (m) => { S.dataMsg = m; renderData(); };
  const disconnect = async () => {
    const v = await askSheet({
      title: t('Server trennen'),
      text: t('Danach arbeitet die App wieder nur mit den Daten auf diesem Gerät. Der Server und seine Daten bleiben unverändert.'),
      fields: [{ type: 'choice', name: 'all', label: t('Daten'), value: 'all', options: [['all', t('Alles vom Server laden')], ['local', t('Nur das behalten, was auf dem Gerät ist')]] }],
      ok: t('Trennen'),
    });
    if (!v) return;
    if (v.all === 'all') {
      if (S.offline) return msg(t('Im Offline-Modus nicht möglich.')); // sonst fehlten ältere Einträge auf dem Gerät, ohne dass es jemand merkt
      msg(t('Lade alle Einträge …'));
      if (pendingCount() && S.online && !S.offline) await sync();
      if (cutoff()) { // das Gerät speichert nur die letzten Monate: den Rest vom Server holen
        const need = { key: 'disconnect-all', from: '0000-01-01', to: '9999-12-31' };
        delete S.remoteMeta[need.key]; await loadRemote(need);
        if (!S.remoteMeta[need.key] || !S.remoteMeta[need.key].ok) return msg(t('Server nicht erreichbar. Die Verbindung bleibt bestehen.'));
        for (const e of Object.values(S.remote)) if (!e.deleted && !S.entries[e.id]) S.entries[e.id] = { ...e };
      }
    }
    for (const e of Object.values(S.entries)) delete e._d;
    for (const f of Object.values(S.foods)) delete f._d;
    S.seq = 0; S.epoch = null; S.foodSeq = 0; LS.set('seq', 0); LS.set('epoch', null); LS.set('foodSeq', 0); LS.set('wipe', false);
    persist(); persistFoods();
    if (S.dataKey) { await vault.clearDataKey(); S.dataKey = null; } // lokal liegen die Daten im Klartext (im verschlüsselten Geräte-Speicher)
    await vault.flush();
    const uid = S.user && S.user.id;
    if (uid) { await releaseToBase(uid); await clearLocalAccount(uid); }
    DEV.set('server', null); DEV.set('config', null); DEV.set('session', null); DEV.set('offline', false);
    location.reload();
  };
  return conn
    ? card(t('Server-Verbindung'), el('p', {}, t('Verbunden mit {u}', { u: conn.url })), ...(conn.url.startsWith('http:') ? [el('p', { class: 'warn' }, t('Die Verbindung ist nicht verschlüsselt (http). Nutze sie nur im vertrauenswürdigen Heimnetz.'))] : []), el('p', { class: 'bk-2' }, t('Abgleich, Anmeldung und Server-Funktionen laufen über diese Adresse.')), el('div', { class: 'drow' }, btn(t('Server trennen …'), disconnect, 'danger')))
    : card(t('Server-Verbindung'), el('p', {}, t('Diese App speichert alles nur auf diesem Gerät. Du kannst sie mit deinem eigenen GutKeeper-Server verbinden (Abgleich zwischen Geräten, Backups). Vorhandene Einträge werden übertragen.')), el('div', { class: 'drow' }, btn(t('Mit Server verbinden …'), () => connectServer(), 'primary')));
}

export const statusCard = () => { const active = activeEntries().length, pend = pendingCount(); return card(t('Status'),
  el('p', {}, (S.offline ? `${t('{n} gespeichert', { n: nE(active) })} · ${t('Offline-Modus')} · ${t('{p} nicht gesendet', { p: pend })}` : `${t('{n} gespeichert', { n: nE(active) })} · ${pend ? t('{p} warten auf Sync', { p: pend }) : t('alles gesendet')} · ${S.online ? t('Server erreichbar') : t('Server nicht erreichbar')}`)),
  el('div', { class: 'drow' }, btn(t('Jetzt synchronisieren'), () => { toast(t('Synchronisiere …')); sync(); }))); };
