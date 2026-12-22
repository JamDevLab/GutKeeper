// Optionen: „Über“, Updates und Versionsvergleich
import { LOC, appName, isDe, t } from './i18n.js';
import { S } from './state.js';
import { inApk } from './pwa.js';
import { appVersion, serverConn } from './net.js';
import { cmpVersion, versionMismatch } from './version.js';
import { restartOnboarding } from './onboarding.js';
import { toast, updateShown } from './ui.js';
import { ICON, el, openOverlay } from './util.js';

// Web-App aus dem Cache neu laden: holt geänderte Dateien vom eigenen Server bzw. Webspace (nur Web-App; die APK bekommt Updates über eine neue APK)
async function checkUpdate() {
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) { toast(t('Updates werden hier nicht unterstützt.')); return; }
  toast(t('Suche nach Updates …'));
  try { await reg.update(); } catch { toast(t('Server nicht erreichbar.')); return; }
  if (reg.installing || reg.waiting) { toast(t('Neue Version wird geladen …')); return; }
  setTimeout(() => { if (!updateShown()) toast(t('Du hast die neueste Version.')); }, 1500);
}

// Hinweis, wenn die verbundene App und der Server nicht zusammenpassen (leer = alles in Ordnung)
export function versionWarning() {
  const srv = S.config && S.config.version, kind = serverConn() ? versionMismatch(appVersion, srv) : '';
  if (kind === 'newer') return t('Die App ({a}) ist neuer als der Server ({s}). Aktualisiere zuerst den Server, sonst funktionieren manche Funktionen nicht.', { a: appVersion, s: srv });
  if (kind === 'major') return t('App ({a}) und Server ({s}) haben unterschiedliche Hauptversionen. Aktualisiere beide auf dieselbe Version.', { a: appVersion, s: srv });
  return '';
}

// Quellcode und Fehlermeldungen (öffnet im Browser; in der Android-App öffnet Capacitor externe Adressen im System-Browser)
const REPO = 'https://github.com/JamDevLab/GutKeeper';
// Links als Liste wie in den Einstellungen anderer Apps: Titel, kurze Erklärung, Symbol für „öffnet extern“
// Neueste veröffentlichte Version auf GitHub abfragen. Nur auf Tippen (keine automatische Anfrage an Dritte), ohne Anmeldung.
// Das Ergebnis erscheint in einem Fenster. Verglichen wird, was hier läuft: die App selbst (APK bzw. serverlose Web-App)
// und/oder der Server, dessen Dateien die Web-App lädt (Docker).
async function checkGithub() {
  toast(t('Frage GitHub …'));
  let rel;
  try {
    const r = await fetch('https://api.github.com/repos/JamDevLab/GutKeeper/releases/latest', { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (r.status === 404) { toast(t('Auf GitHub ist noch keine Version veröffentlicht.')); return; }
    if (!r.ok) throw new Error(String(r.status));
    rel = await r.json();
  } catch { toast(t('GitHub ist nicht erreichbar. Später noch einmal versuchen.')); return; }
  const latest = String(rel.tag_name || '').replace(/^v/i, '');
  const date = rel.published_at ? new Date(rel.published_at).toLocaleDateString(LOC) : '';
  const srvVer = S.config && S.config.version;
  const url = rel.html_url || REPO + '/releases/latest';
  const behind = (v) => v && cmpVersion(v, latest) < 0;
  const appOld = S.staticBuild && behind(appVersion), srvOld = (!S.staticBuild || serverConn()) && behind(srvVer);
  const body = [el('p', { class: 'bk-2' }, date ? t('Neueste Version {v} vom {d}', { v: latest, d: date }) : t('Neueste Version: {v}', { v: latest }))];
  if (!appOld && !srvOld) body.push(el('p', {}, t('Du bist auf dem neuesten Stand.')));
  if (appOld && inApk()) body.push(el('p', {}, t('Neue App-Version {v}: Lade die APK aus dem Release herunter und installiere sie über die alte (die Daten bleiben erhalten).', { v: latest })));
  else if (appOld) body.push(el('p', {}, t('Neue Version {v}: Lade die Web-Version (ZIP) aus dem Release und ersetze die Dateien auf deinem Webspace.', { v: latest })));
  if (srvOld) body.push(el('p', {}, t('Neue Server-Version {v} (läuft: {s}). Aktualisieren mit Docker:', { v: latest, s: srvVer })), el('code', { class: 'cmd' }, 'docker compose pull && docker compose up -d'));
  const close = () => ov.remove();
  const shut = el('button', { type: 'button' }, t('Schließen'));
  const open = el('a', { class: 'primary', href: url, target: '_blank', rel: 'noopener noreferrer' }, appOld || srvOld ? t('Zum Release') : t('Änderungen ansehen'));
  shut.addEventListener('click', close);
  const sheet = el('div', { class: 'sheet ghsheet', role: 'dialog', 'aria-label': t('Updates') },
    el('h2', {}, appOld || srvOld ? t('Update verfügbar') : t('Kein Update nötig')), ...body, el('div', { class: 'btns' }, shut, open));
  const ov = openOverlay(sheet, close);
}

// Zeile im Stil der Links, aber als Knopf (öffnet nichts Externes)
const actRow = (title, sub, onClick) => { const b = el('button', { type: 'button', class: 'menurow' }, el('span', { class: 'mr-t' }, el('b', {}, title), el('span', { class: 'bk-2' }, sub)), el('i', { class: 'chev', html: ICON.right })); b.addEventListener('click', onClick); return b; };

const extRow = (title, sub, href) => el('a', { class: 'menurow', href, target: '_blank', rel: 'noopener noreferrer' },
  el('span', { class: 'mr-t' }, el('b', {}, title), el('span', { class: 'bk-2' }, sub)), el('i', { class: 'chev', html: ICON.ext }));
export function aboutCard() {
  const name = appName(S.config);
  const srvVer = S.config && S.config.version;
  const verText = appVersion ? `${t('Version')} ${appVersion}${serverConn() ? ` · ${t('Server')} ${srvVer || '?'}` : ''} · ` : srvVer ? `${t('Version')} ${srvVer} · ` : '';
  const warn = versionWarning();
  return el('div', { class: 'dcard about' }, el('h3', {}, t('Über {name}', { name })),
    el('p', {}, `GutKeeper · ${verText}${t('Lizenz: GNU AGPL-3.0 · Copyright © 2026 JamDevLab')}`),
    ...(warn ? [el('p', { class: 'warn' }, warn)] : []),
    el('div', { class: 'menu about-links' },
      actRow(t('Einführung noch einmal zeigen'), t('Die ersten Schritte mit den wichtigsten Einstellungen'), restartOnboarding),
      actRow(t('Nach Updates suchen'), t('Fragt github.com nach der neuesten Version, nur beim Tippen'), checkGithub),
      ...('serviceWorker' in navigator && !inApk() ? [actRow(t('Web-App neu laden'), t('Holt geänderte Dateien vom eigenen Server'), checkUpdate)] : []),
      extRow(t('Fehler melden oder Idee vorschlagen'), t('GitHub-Issues'), REPO + '/issues/new/choose'),
      extRow(t('Neuigkeiten'), t('Änderungen je Version'), REPO + (isDe ? '/blob/main/CHANGELOG.de.md' : '/blob/main/CHANGELOG.md')),
      extRow(t('Quellcode'), 'github.com/JamDevLab/GutKeeper', REPO)),
    el('p', { class: 'bk-2' }, t('Hinweis: Dieses Tagebuch dient der eigenen Aufzeichnung und ersetzt keine ärztliche Beratung, Untersuchung oder Diagnose. Bei Blut im Stuhl, anhaltenden Beschwerden oder Unsicherheit wende dich bitte an eine Ärztin oder einen Arzt. Die Nutzung erfolgt auf eigene Verantwortung, es wird keine Haftung übernommen.')));
}
