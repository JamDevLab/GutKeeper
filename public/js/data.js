// Tab „Optionen“: Startseite mit Menü und Suche, darunter die Unterseiten (Karten in opt-*.js)
import { t } from './i18n.js';
import { S } from './state.js';
import { accountDeleteAvailable, accountDeleteCard } from './account.js';
import { accountCard, adminCards, logoutSheet, pwTempCard, usersCards } from './admin.js';
import { encryptionCards, keyBanner } from './e2ee-ui.js';
import { paintBadge, syncNav } from './ui.js';
import { $, ICON, el } from './util.js';
import { btn, card } from './opt-ui.js';
import { appLockCard, privacyCard } from './opt-lock.js';
import { aboutCard, versionWarning } from './opt-about.js';
import { serverLinkCard, statusCard } from './opt-server.js';
import { deleteCard } from './opt-delete.js';
import { reportCard } from './opt-report.js';
import { appCard, foodCard, medCard } from './opt-app.js';
import { saveCard, remindCard, importCard, moveCard, backupWarning, backupIsDue } from './opt-backup.js';
import { imagesCard } from './opt-images.js';
import { storageCard, deviceCard, prefsCard } from './opt-storage.js';

export function renderData() {
  const root = $('#vData');
  const oldList = root.querySelector('.list'), keepTop = oldList ? oldList.scrollTop : 0, keepPage = oldList && oldList.dataset.page; // dieselbe Seite neu zeichnen (z. B. nach einem Tipp auf eine Auswahl): Position behalten
  root.replaceChildren();
  const solo = S.standalone, due = backupIsDue(), bkWarn = backupWarning();
  const accountDelCard = () => (accountDeleteAvailable() ? accountDeleteCard(card, btn) : null);
  // ---- Aufbau des Tabs „Optionen“: Startseite mit Menü, darunter Unterseiten ----
  const multi = !!(S.config && S.config.multi);
  const isAdmin = !multi || !!(S.user && S.user.role === 'admin');
  const hasLogin = !solo && !(S.config && S.config.auth === 'none'); // Anmeldung am Server (Passwort); die App-Sperre gibt es immer
  const go = (p) => { S.optPage = p; S.dataMsg = ''; renderData(); const l = $('#vData .list'); if (l) l.scrollTop = 0; };
  const menuRow = (title, sub, p) => {
    const b = el('button', { type: 'button', class: 'menurow' + (p === 'backup' && due ? ' alert' : '') }, el('span', { class: 'mr-t' }, el('b', {}, title), el('span', { class: 'bk-2' }, sub)), el('i', { class: 'chev', html: ICON.right }));
    b.addEventListener('click', () => go(p));
    return b;
  };
  const home = () => {
    const acct = multi && S.user ? el('div', { class: 'acctbar' }, el('div', { class: 'avatar' }, (S.user.name || '?').slice(0, 1).toUpperCase()),
      el('div', { class: 'ab-t' }, el('b', {}, S.user.name), el('span', { class: 'bk-2' }, S.user.role === 'admin' ? t('Admin') : t('Nutzer'))), btn(t('Abmelden …'), logoutSheet)) : null;
    const menu = el('div', { class: 'menu' },
      menuRow(t('PDF-Bericht'), t('Für Arzttermine, zum Drucken oder Senden'), 'report'),
      menuRow(t('Sicherung und Import'), t('Export, Import, Backups'), 'backup'),
      ...(solo ? [menuRow(t('Gerät wechseln'), t('Daten auf ein neues Handy übertragen'), 'move')] : []),
      menuRow(t('App'), t('Essen, Medikamente, Darstellung, Sprache'), 'app'),
      menuRow(multi ? t('Konto und Sicherheit') : t('Sicherheit'), hasLogin ? t('Passwort, Sperre, Abmelden') : t('Sperre, Fingerabdruck'), 'account'),
      ...(!solo ? [menuRow(t('Verschlüsselung'), S.dataKey ? t('Ende-zu-Ende aktiv') : t('Ende-zu-Ende'), 'encryption')] : []),
      menuRow(solo ? t('Speicher') : t('Speicher und Server'), solo ? t('Speicher auf diesem Gerät') : t('Status, Speicher, Zeitraum'), 'storage'),
      ...(multi && isAdmin ? [menuRow(t('Benutzerverwaltung'), t('Konten und Passwörter'), 'users')] : []),
      ...(!solo && isAdmin ? [menuRow(t('Administration'), multi ? t('Server-Backups, Gesamt-Export') : t('Server-Backups'), 'admin')] : []),
      menuRow(t('Über'), t('Version, Lizenz, Updates'), 'help'));
    // Löschen steht abgesetzt am Ende, damit man es nicht versehentlich antippt
    const dzHead = el('h3', { class: 'dzh' }, t('Gefahrenzone'));
    const dz = el('div', { class: 'menu dz' }, menuRow(t('Daten löschen'), accountDeleteAvailable() ? t('Einträge, Essen, Medikamente oder Konto') : t('Einträge, Essen oder Medikamente'), 'delete'));
    // Suche in den Optionen: findet Einstellungen nach Stichwort und springt auf die passende Seite
    const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const idx = () => [
      [t('PDF-Bericht'), 'pdf bericht arzt arztpraxis zeitraum report doctor kurz ausfuehrlich drucken', 'report'],
      [t('Sichern (Export)'), 'backup sicherung sichern json csv export datei tabelle server', 'backup'],
      [t('Erinnerung und Automatik'), 'erinnerung automatisch auto backup sicherung taeglich woechentlich intervall passwort', 'backup', () => solo],
      [t('Importieren'),'import einlesen datei json csv wiederherstellen restore zusammenfuehren', 'backup'],
      [t('Darstellung (hell / dunkel)'), 'darstellung design hell dunkel dark light theme modus', 'app'],
      [t('Sprache'), 'sprache language deutsch english englisch', 'app'],
      [t('Stuhldrang im Verlauf farbig'), 'stuhldrang drang farbe farbig verlauf gelb orange rot urge color', 'app'],
      [t('Beim Öffnen mit „Erfassen“ starten'), 'start oeffnen erfassen startseite', 'app'],
      [t('Als App installieren'), 'installieren app pwa startbildschirm homescreen install', 'app'],
      [t('Essen aufzeichnen'), 'essen mahlzeit food ernaehrung', 'app'],
      [t('Medikamente aufzeichnen'), 'medikament medikamente tabletten medizin arznei dosis einnahme medication medicine', 'app'],
      [t('Einstellungen abgleichen'), 'einstellungen abgleichen sync geraete schlagwoerter notiz uebertragen settings', 'storage', () => !solo],
      [t('Einführung noch einmal zeigen'), 'einfuehrung einstieg hilfe tutorial erste schritte onboarding', 'help'],
      [t('Passwort ändern'), 'passwort aendern password anmeldung abmelden logout sitzung geraete', 'account', () => hasLogin],
      [t('App-Sperre (PIN)'), 'sperre pin lock app sperren', 'account'],
      [t('Statistik in Home Assistant'), 'home assistant smart home dashboard bilder statistik zugang schluessel', 'account', () => !!S.me && S.me.imgKey !== undefined],
      [t('Fingerabdruck / Gesicht'), 'fingerabdruck gesicht biometrie finger face', 'account'],
      [t('Gerät wechseln'), 'geraet wechseln umziehen neues handy uebertragen datei verschluesselt', 'move', () => solo],
      [t('Verschlüsselung'), 'verschluesselung ende-zu-ende e2ee wiederherstellungscode code schluessel encryption', 'encryption', () => !solo],
      [t('Status und Synchronisation'), 'status sync synchronisieren server verbindung erreichbar', 'storage', () => !solo],
      [t('Speicherverbrauch'), 'speicher verbrauch platz groesse storage', 'storage'],
      [t('Server-Verbindung'), 'server verbinden trennen verbindung adresse apk app cors', 'storage', () => S.staticBuild],
      [t('Zeitraum auf diesem Gerät'), 'zeitraum monate geraet speicher kuerzen lokal aeltere eintraege laden', 'storage', () => !solo],
      [t('Server-Backups'), 'server backup sicherung zurueckspielen wiederherstellen', 'admin'],
      [t('Benutzerverwaltung'), 'benutzer konten nutzer passwort sperren admin', 'users'],
      [t('Alle Daten löschen'), 'loeschen daten alles entfernen zuruecksetzen reset', 'delete'],
      [t('Essensdaten löschen'), 'essen loeschen food', 'delete'],
      [t('Konto löschen'), 'konto loeschen account zuruecksetzen reset passwort abmelden neu anfangen', 'delete', () => accountDeleteAvailable()],
      [t('Über'), 'ueber version lizenz agpl hinweis about update aktualisieren', 'help'],
    ];
    const searchBox = (hide) => {
      const input = el('input', { type: 'search', class: 'optsearch', placeholder: t('Einstellungen suchen …'), 'aria-label': t('Einstellungen suchen'), autocomplete: 'off', enterkeyhint: 'search' });
      const out = el('div', { class: 'menu srch', hidden: true });
      input.addEventListener('input', () => {
        const q = norm(input.value).split(/\s+/).filter(Boolean);
        out.replaceChildren(); out.hidden = !q.length;
        hide.forEach((n) => { if (n && n.nodeType) n.hidden = !!q.length; });
        if (!q.length) return;
        const hits = idx().filter(([label, kw, p, cond]) => (!cond || cond()) && allowed(p) && q.every((w) => norm(`${label} ${kw}`).includes(w)));
        out.append(...(hits.length ? hits.map(([label, , p]) => menuRow(label, pages[p][0], p)) : [el('p', { class: 'bk-2 nores' }, t('Nichts gefunden.'))]));
      });
      return el('div', { class: 'optsearchw' }, input, out);
    };
    const kb = keyBanner();
    const verWarn = versionWarning() ? el('div', { class: 'dmsg' }, versionWarning()) : null;
    return [searchBox([acct, verWarn, bkWarn, kb, menu, dzHead, dz]), acct, verWarn, bkWarn, kb, menu, dzHead, dz];
  };
  const pages = {
    report: [t('PDF-Bericht'), () => [reportCard()]],
    backup: [t('Sicherung und Import'), () => [saveCard(), remindCard(), importCard()]],
    app: [t('App'), () => [foodCard(), medCard(), appCard()]],
    move: [t('Gerät wechseln'), () => [moveCard()]],
    account: [multi ? t('Konto und Sicherheit') : t('Sicherheit'), () => [...(hasLogin ? [pwTempCard(), accountCard()] : []), appLockCard(), imagesCard(), privacyCard()]],
    storage: [solo ? t('Speicher') : t('Speicher und Server'), () => [S.staticBuild ? serverLinkCard() : null, solo ? null : statusCard(), storageCard(), solo ? null : prefsCard(), solo ? null : deviceCard()]],
    encryption: [t('Verschlüsselung'), () => encryptionCards()],
    users: [t('Benutzerverwaltung'), () => usersCards()],
    admin: [t('Administration'), () => adminCards()],
    delete: [t('Daten löschen'), () => [deleteCard(), accountDelCard()]],
    help: [t('Über'), () => [aboutCard()]],
  };
  const allowed = (p) => p === 'home' || (pages[p] && !(p === 'encryption' && solo) && !(p === 'users' && !(multi && isAdmin)) && !(p === 'admin' && (solo || !isAdmin)) && !(p === 'move' && !solo));
  let page = S.optPage || 'home';
  if (!allowed(page)) page = S.optPage = 'home';
  syncNav(); paintBadge();
  const msg = S.dataMsg ? el('div', { class: 'dmsg' }, S.dataMsg) : null;
  if (page === 'home') root.append(el('div', { class: 'list' }, msg, ...home().filter(Boolean)));
  else {
    const [title, build] = pages[page];
    const back = el('button', { type: 'button', class: 'backrow' }, el('span', { html: ICON.left }), el('span', {}, t('Optionen')));
    back.addEventListener('click', () => go('home'));
    root.append(el('div', { class: 'list' }, el('div', { class: 'pagehead' }, back, el('h2', {}, title)), msg, ...build().flat().filter(Boolean)));
  }
  const list = root.querySelector('.list');
  list.dataset.page = page;
  if (oldList && keepPage !== page) list.classList.add(page === 'home' ? 'pg-back' : 'pg-fwd'); // Unterseite gleitet von rechts herein, zurück von links
  if (keepPage === page && keepTop) {
    // Karten wie „Daten auf diesem Gerät“ füllen sich asynchron und sind anfangs kürzer: ein Platzhalter hält die Höhe, sonst wird scrollTop zu klein begrenzt
    const spacer = el('div', { 'aria-hidden': 'true' });
    spacer.style.height = Math.max(0, keepTop + list.clientHeight - list.scrollHeight) + 'px';
    list.append(spacer); list.scrollTop = keepTop;
    setTimeout(() => { if (spacer.isConnected) spacer.remove(); }, 2500);
  }
}
