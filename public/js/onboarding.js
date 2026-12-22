// Geführter Einstieg (optional): ein Vollbild-Dialog mit den wichtigsten Einstellungen beim ersten Start.
// Standardmäßig an; abschalten kann ihn der Betreiber: Server über ONBOARDING=0 (/api/config meldet onboarding: false), serverlose Version/APK beim Bauen
// (ONBOARDING=0 bei build:static bzw. build-apk lässt den Meta-Tag „gutkeeper-onboarding“ weg, siehe net.js).
// Er erscheint einmal je Konto und Gerät (mit „Einstellungen abgleichen“ einmal je Konto): Das Merkzeichen „onboarded“ liegt im kontobezogenen Speicher (LS, Namensraum je Konto).
// Alle Einstellungen nutzen die vorhandenen Funktionen der Optionen; hier steht nur der Ablauf.
import { askAutoPassword, askNewPin, passwordForm } from './admin.js';
import { lockAvailable, lockOn, setPin } from './applock.js';
import { KEEP_OPTIONS, autoAvailable, autoDays, autoEncAvailable, autoEncrypted, autoFolder, autoKeep, clearAutoPassword, setAutoDays, setAutoKeep } from './autobackup.js';
import { refreshMe } from './auth.js';
import { bioDisable, bioEnable, bioEnabled, bioHintMsg, bioSupported, bioUnavailableMsg } from './bio.js';
import { remindDays, setRemindDays } from './bkprefs.js';
import { enableFlow } from './e2ee-ui.js';
import { supported as e2eeSupported } from './e2ee.js';
import { LANG, appName, langChosen, setLang, t } from './i18n.js';
import { LANGS } from './langs.js';
import { onboardingBaked } from './net.js';
import { S } from './state.js';
import { fileInput, pickFile } from './opt-backup.js';
import { connectServer } from './opt-server.js';
import { setPrefsSync } from './opt-storage.js';
import { prefsOn } from './prefs.js';
import { canPrompt, inApk, isInstalled, isIos, promptInstall } from './pwa.js';
import { activeEntries, activeFoods, activeMeds, intakeOn, setIntake, sync } from './store.js';
import { applyTheme, refreshViews, toast } from './ui.js';
import { DEV, ICON, LS, el, nE, openOverlay } from './util.js';

// Eingeschaltet? Eingebaut (Build) oder vom Server gemeldet (auch bei einer mit Server verbundenen App)
export const onboardingOn = () => onboardingBaked || !!(S.config && S.config.onboarding);
const isDone = () => !!LS.get('onboarded', false);
// Nach einem Sprachwechsel im Einstieg (Neuladen): wieder beim Sprachschritt weitermachen, ohne Einblend-Animation
const RESUME = 'gutkeeper.onbLang';
let resume = (() => { try { const v = sessionStorage.getItem(RESUME) || ''; sessionStorage.removeItem(RESUME); return v; } catch { return ''; } })(); // '1' oder 'all' (erneut gezeigt)
const markDone = () => LS.set('onboarded', true);

// Auswahl-Chips (wie in den Optionen). cur() liefert den tatsächlichen Zustand, pick() darf scheitern (dann bleibt die alte Auswahl).
function chips(opts, cur, pick) {
  const row = el('div', { class: 'chips', role: 'group' });
  const paint = () => row.querySelectorAll('.chip').forEach((b, i) => { const on = opts[i][0] === cur(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  for (const [v, label] of opts) {
    const b = el('button', { type: 'button', class: 'chip' }, label);
    b.addEventListener('click', async () => { if (cur() !== v) await pick(v); paint(); });
    row.append(b);
  }
  paint();
  return row;
}
const lbl = (text) => el('div', { class: 'setlbl' }, text);
const para = (text, cls = '') => el('p', { class: cls }, text);
const dbtn = (label, fn, cls = '') => { const b = el('button', { type: 'button', class: 'dbtn ' + cls }, label); b.addEventListener('click', fn); return b; };

// Die Schritte: can() = hier möglich, needed() = noch nicht eingestellt (beim erneuten Zeigen aus „Über“ zählt nur can()), info = nur Text.
// Für die letzte Seite: value() = aktueller Stand in wenigen Worten, where() = Seite in den Optionen (Name wie im Menü, siehe data.js)
const multi = () => !!(S.config && S.config.multi);
const onOff = (v) => (v ? t('An') : t('Aus'));
const STEPS = [
  { // Sprache und Darstellung. Ein Sprachwechsel lädt die App neu; der Einstieg steht danach wieder auf diesem Schritt, jetzt in der
    // neuen Sprache (Merker in sessionStorage), und der Neustart wird ausgeblendet statt sichtbar zu flackern.
    lang: true,
    needed: () => !langChosen || resume || DEV.get('theme', undefined) === undefined,
    title: () => t('Sprache und Darstellung'),
    value: () => `${LANGS.find((l) => l.code === LANG).name}, ${{ light: t('Hell'), dark: t('Dunkel') }[DEV.get('theme', null)] || t('Automatisch')}`,
    where: () => t('App'),
    render(box, ctx) {
      let want = LANG;
      box.append(lbl('Sprache / Language'), chips(LANGS.map((l) => [l.code, l.name]), () => want, (v) => {
        want = v; // Auswahl sofort zeigen, nicht erst nach dem Neuladen
        try { sessionStorage.setItem(RESUME, ctx.all ? 'all' : '1'); } catch { /* ohne Merker beginnt der Einstieg nach dem Neuladen von vorn */ }
        document.documentElement.classList.add('reloading');
        setTimeout(() => setLang(v), 160);
      }), el('div', { class: 'setrow' }, lbl(t('Darstellung')),
        chips([[null, t('Automatisch')], ['light', t('Hell')], ['dark', t('Dunkel')]], () => DEV.get('theme', null) || null, (v) => { DEV.set('theme', v); applyTheme(v); }),
        para(t('„Automatisch“ folgt der Einstellung deines Geräts.'), 'bk-2')));
    },
  },
  { // Kurz erklärt: was die App kann und wo die Daten liegen
    info: true,
    title: () => t('Willkommen bei {name}', { name: appName(S.config) }),
    render(box) {
      const row = (icon, name, text) => el('div', { class: 'onb-row' }, el('span', { class: 'onb-ic', html: icon }), el('div', {}, el('b', {}, name), el('div', { class: 'bk-2' }, text)));
      box.append(para(t('Ein Tagebuch für deinen Stuhlgang, mit dem du Muster erkennst und beim Arzttermin genaue Angaben hast.')),
        row(ICON.plus, t('Erfassen'), t('Ein Eintrag dauert wenige Sekunden. Die Konsistenz wählst du nach der Bristol-Skala von 1 (hart) bis 7 (flüssig).')),
        row(ICON.list, t('Verlauf'), t('Alle Einträge nach Tagen. Antippen zum Bearbeiten, nach links wischen zum Löschen.')),
        row(ICON.stats, t('Statistik'), t('Häufigkeit, Konsistenz, Kalender und Rückblick.')),
        row(ICON.gear, t('Optionen'), t('PDF-Bericht für die Arztpraxis, Sicherung und alle Einstellungen.')),
        para(S.standalone ? t('Deine Einträge bleiben auf diesem Gerät.') : t('Deine Einträge liegen auf diesem Gerät und auf deinem Server. Er sichert sie täglich automatisch.'), 'onb-where-data'));
    },
  },
  { // Schon Daten vorhanden? (Gerätewechsel, eigener Server)
    can: () => S.standalone,
    needed: () => !activeEntries().length,
    title: () => t('Hast du schon Einträge?'),
    value: () => (activeEntries().length ? t('{n} gespeichert', { n: nE(activeEntries().length) }) : t('Neu begonnen')),
    where: () => t('Sicherung und Import'),
    render(box, ctx) {
      if (activeEntries().length) box.append(para(t('{n} gespeichert', { n: nE(activeEntries().length) }) + '.'));
      const file = fileInput(ctx.rerender);
      box.append(para(t('Beim Wechsel von einem anderen Gerät kannst du deine Einträge gleich übernehmen. Sonst geht es einfach weiter.')),
        el('div', { class: 'drow' }, dbtn(t('Backup-Datei einlesen …'), () => pickFile(file)), dbtn(t('Mit Server verbinden …'), () => connectServer())), file);
    },
  },
  { // Eigenes Passwort (nur Konten, die der Admin angelegt bzw. deren Passwort er zurückgesetzt hat: er kennt es noch)
    can: () => !!(S.me && S.me.pwTemp),
    title: () => t('Eigenes Passwort festlegen'),
    value: () => (S.me && S.me.pwTemp ? t('Noch nicht geändert') : t('Geändert')),
    where: () => t('Konto und Sicherheit'),
    render(box, ctx) {
      if (!(S.me && S.me.pwTemp)) { box.append(para(t('Passwort geändert. Auf anderen Geräten musst du dich neu anmelden.'))); return; }
      const msg = para('', 'warn');
      msg.hidden = true;
      box.append(para(t('Dein Passwort wurde vom Admin vergeben, er kennt es also. Lege ein eigenes fest, damit nur du es kennst.')), msg,
        passwordForm((m, ok) => { if (ok) ctx.rerender(); else { msg.textContent = m; msg.hidden = false; } }));
    },
  },
  { // Essen und Medikamente (schon an, z. B. durch FOOD_DEFAULT oder vorhandene Einträge: nichts zu fragen)
    needed: () => !intakeOn() && !activeFoods().length && !activeMeds().length,
    title: () => t('Was möchtest du aufzeichnen?'),
    value: () => [t('Stuhl'), ...(S.foodOn ? [t('Essen')] : []), ...(S.medOn ? [t('Medikamente')] : [])].join(', '),
    where: () => t('App'),
    render(box) {
      const onOffChips = (key, cur) => chips([[true, t('An')], [false, t('Aus')]], cur, async (v) => { if (await setIntake(key, v)) refreshViews(); });
      box.append(para(t('Der Stuhlgang ist immer dabei. Zusätzlich möglich:')),
        el('div', { class: 'setrow' }, lbl(t('Essen')), onOffChips('food', () => S.foodOn), para(t('Grobe Angaben wie „Pizza“. Im Verlauf siehst du zu jedem Eintrag, was du davor gegessen hast.'), 'bk-2')),
        el('div', { class: 'setrow' }, lbl(t('Medikamente')), onOffChips('med', () => S.medOn), para(t('Einnahmen mit Name und Dosis, auf Wunsch auch im PDF-Bericht. Die App erinnert nicht an die Einnahme.'), 'bk-2')));
    },
  },
  { // App-Sperre (lokale PIN), danach optional Fingerabdruck/Gesicht
    can: lockAvailable,
    needed: () => !lockOn(),
    title: () => t('App-Sperre (optional)'),
    value: () => (lockOn() ? (bioEnabled() ? t('PIN und Fingerabdruck / Gesicht') : t('PIN')) : t('Nicht eingerichtet')),
    where: () => (multi() ? t('Konto und Sicherheit') : t('Sicherheit')),
    render(box, ctx) {
      if (!lockOn()) {
        box.append(para(t('Schützt die App mit einer PIN, falls jemand dein entsperrtes Handy in die Hand nimmt. Du musst sie dann vor dem Eintragen eingeben, das dauert jedes Mal etwas länger. Die Einträge werden dadurch nicht verschlüsselt.')),
          ...(S.standalone ? [] : [para(t('Die PIN gilt nur auf diesem Gerät und geht nie an den Server. Mit dem Server-Passwort lässt sie sich zurücksetzen.'), 'bk-2')]),
          el('div', { class: 'drow' }, dbtn(t('PIN festlegen …'), async () => {
            const p = await askNewPin(t('PIN festlegen'));
            if (p) { await setPin(p); ctx.rerender(); }
          }))); // bewusst nicht hervorgehoben: Schnelles Eintragen ist wichtiger
        return;
      }
      box.append(para(t('Die App-Sperre ist eingeschaltet.')));
      const bio = el('div', { class: 'setrow' });
      box.append(bio);
      bioSupported().then((ok) => {
        if (!bio.isConnected) return; // der Schritt wurde inzwischen verlassen
        if (!ok && !bioEnabled()) { bio.append(para(bioUnavailableMsg(), 'bk-2')); return; }
        bio.append(lbl(t('Mit Fingerabdruck / Gesicht entsperren')),
          chips([[true, t('An')], [false, t('Aus')]], bioEnabled, async (v) => {
            if (!v) { bioDisable(); return; }
            const m = await bioEnable();
            if (m) toast(m);
          }),
          para(bioHintMsg(), 'bk-2'));
      });
    },
  },
  { // Ende-zu-Ende-Verschlüsselung (nur mit Server, falls möglich und noch aus)
    can: () => !S.standalone && !S.offline && e2eeSupported() && !S.needKey && (S.e2eeServer === false || !!S.dataKey),
    needed: () => !S.dataKey,
    title: () => t('Ende-zu-Ende-Verschlüsselung'),
    value: () => (S.dataKey ? t('An') : t('Nicht eingerichtet')),
    where: () => t('Verschlüsselung'),
    render(box, ctx) {
      if (S.dataKey) { box.append(para(t('Verschlüsselung ist eingeschaltet.'))); return; }
      box.append(para(t('Optional: Deine Einträge werden auf diesem Gerät verschlüsselt, bevor sie zum Server gehen. Der Server und seine Backups sehen dann nur unlesbaren Text. Dafür bekommst du einen Wiederherstellungscode, den du sicher aufbewahren musst.')),
        el('div', { class: 'drow' }, dbtn(t('Verschlüsselung einschalten …'), async () => { await enableFlow(); if (S.dataKey) ctx.rerender(); }, 'primary')));
    },
  },
  { // Einstellungen zwischen Geräten abgleichen (nur mit Server)
    can: () => !S.standalone && !S.offline && !!S.me && S.me.prefs !== undefined,
    needed: () => !prefsOn(),
    title: () => t('Einstellungen abgleichen'),
    value: () => onOff(prefsOn()),
    where: () => t('Speicher und Server'),
    render(box) {
      box.append(para(t('Deine Einträge sind auf allen Geräten gleich. Auf Wunsch gilt das auch für Schlagwörter, angeheftete Speisen, Ansichtseinstellungen und die Angaben für den PDF-Bericht.')),
        chips([[true, t('An')], [false, t('Aus')]], prefsOn, setPrefsSync),
        para(S.dataKey ? t('Auch diese Daten sind Ende-zu-Ende-verschlüsselt.') : t('Diese Daten liegen dann lesbar auf dem Server, auch Name und Geburtsdatum, falls gemerkt.'), 'bk-2'));
    },
  },
  { // Backups ohne Server: Erinnerung und in der Android-App das automatische Backup (mit Server sichert dieser, siehe Willkommen)
    can: () => S.standalone,
    needed: () => DEV.get('bkRemind', undefined) === undefined && DEV.get('autoBk', undefined) === undefined,
    title: () => t('Backups'),
    value: () => {
      const d = remindDays(), parts = [d ? t('Erinnerung nach {n} Tagen', { n: d }) : t('Erinnerung aus')];
      if (autoAvailable() && autoDays() > 0) parts.push(t('automatisches Backup an'));
      return parts.join(', ');
    },
    where: () => t('Sicherung und Import'),
    render(box, ctx) {
      box.append(para(t('Deine Einträge liegen nur auf diesem Gerät. Geht es verloren oder wird die App gelöscht, sind sie weg. Sichere sie deshalb ab und zu als Datei mit Passwort (Optionen → Sicherung und Import) und lege sie woanders ab, z. B. in einer Cloud oder auf dem PC.')),
        el('div', { class: 'setrow' }, lbl(t('Backup-Erinnerung')),
          chips([[0, t('Aus')], [7, t('{n} Tage', { n: 7 })], [14, t('{n} Tage', { n: 14 })], [30, t('{n} Tage', { n: 30 })]], remindDays, setRemindDays),
          para(t('Zeigt beim Öffnen der App einen Hinweis und einen roten Punkt am Tab „Optionen“.'), 'bk-2')));
      if (!autoAvailable()) return;
      const on = autoDays() > 0;
      box.append(el('div', { class: 'setrow' }, lbl(t('Automatisches Backup')),
        chips([[0, t('Aus')], [7, t('Wöchentlich')], [1, t('Täglich')]], autoDays, (v) => { setAutoDays(v); ctx.rerender(); }),
        ...(on ? [lbl(t('Anzahl behalten')), chips(KEEP_OPTIONS.map((n) => [n, String(n)]), autoKeep, setAutoKeep),
          ...(autoEncAvailable() ? [lbl(t('Verschlüsselung')), chips([[true, t('Mit Passwort')], [false, t('Aus')]], autoEncrypted,
            async (v) => { if (v) await askAutoPassword(); else await clearAutoPassword(); })] : [])] : []),
        para(t('Speichert beim Öffnen der App eine Datei im Ordner Dokumente/{f} und behält die letzten {n}; ältere werden gelöscht.', { n: autoKeep(), f: autoFolder() }), 'bk-2'),
        para(t('Tipp: Mit Passwort ist die Datei verschlüsselt. Sie bleibt auch erhalten, wenn die App gelöscht wird, liegt aber auf dem Handy. Kopiere sie ab und zu woanders hin.'), 'bk-2')));
    },
  },
  { // Schneller eintragen: Widget und Icon-Menü (Android-App) bzw. Installation der Web-App
    info: true,
    can: () => inApk() || (isInstalled() ? !isIos() : canPrompt() || isIos()),
    title: () => t('Schneller eintragen'),
    render(box, ctx) {
      if (inApk()) {
        box.append(para(t('Auf dem Startbildschirm geht es ohne Umweg zum Eintrag:')),
          el('ul', { class: 'onb-list' }, el('li', {}, t('Widgets: lange auf eine freie Stelle drücken, „Widgets“ wählen und GutKeeper suchen. Es gibt Knöpfe für neue Einträge und eine Statistik.')), el('li', {}, t('Icon-Menü: lange auf das App-Icon drücken.'))),
          para(t('Das Statistik-Widget zeigt Zahlen offen auf dem Startbildschirm, auch bei eingeschalteter App-Sperre. Knöpfe und Menü zeigen keine Einträge.'), 'bk-2'));
      } else if (isInstalled()) box.append(para(t('Auf Android: Drücke lange auf das App-Icon, um direkt einen Eintrag zu beginnen.')));
      else if (canPrompt()) box.append(para(t('Als App installiert startet GutKeeper vom Startbildschirm und ohne Browserleiste.')), el('div', { class: 'drow' }, dbtn(t('Installieren'), async () => { await promptInstall(); ctx.rerender(); }, 'primary')));
      else box.append(para(t('Safari: Teilen-Symbol, dann „Zum Home-Bildschirm“.')));
    },
  },
];

// Letzte Seite: nur das, was die Schritte oben abgedeckt haben (die gezeigten Schritte), und wo man es später ändert (Menü „Optionen“)
function finalPage(box, steps) {
  box.append(para(t('Das hast du eingestellt. Ändern kannst du alles jederzeit im Tab „Optionen“:')),
    el('ul', { class: 'onb-where' }, steps.filter((s) => !s.info).map((s) => el('li', {}, el('div', {}, el('b', {}, s.title()), ' · ', s.value()),
      el('div', { class: 'bk-2' }, t('Ändern unter Optionen → {p}', { p: s.where() }))))));
}

const possible = (s) => !s.can || s.can();
let starting = false;
// Dialog zeigen, falls eingeschaltet, noch nicht erledigt und die App nicht gesperrt ist. Aufruf nach dem Start und nach jedem Entsperren/Anmelden.
export async function maybeOnboard() {
  const all = resume === 'all';
  if (starting || (!all && (!onboardingOn() || isDone())) || S.locked || document.querySelector('.onbov')) return;
  starting = true;
  try {
    // Mit Server zuerst den Kontostand holen (Essen, Verschlüsselung), sonst fragt der Dialog nach Dingen, die schon eingestellt sind
    if (!S.standalone && !S.offline) {
      await refreshMe();
      if (S.me && S.me.prefs) await sync(); // Einstellungen anderer Geräte übernehmen, auch „Einstieg erledigt“
      if (S.locked || (!all && isDone())) return;
    }
    const steps = STEPS.filter((s) => possible(s) && (all || !s.needed || s.needed()));
    if (steps.every((s) => s.info)) { markDone(); return; }
    open(steps, all);
  } finally { starting = false; resume = ''; }
}
// Aus „Über“: alle möglichen Schritte noch einmal, auch schon eingestellte
export const restartOnboarding = () => open(STEPS.filter(possible), true);

function open(steps, all) {
  const resumed = !!resume;
  let i = resumed ? Math.max(0, steps.findIndex((s) => s.lang)) : 0;
  const total = steps.length;
  const stepLbl = el('span', { class: 'onb-step' });
  const skipAll = el('button', { type: 'button', class: 'onb-skipall' }, t('Alles überspringen'));
  const bar = el('div', { class: 'onb-bar', 'aria-hidden': 'true' }, steps.map(() => el('i')));
  const body = el('div', { class: 'onb-body' });
  const note = el('p', { class: 'onb-note' }, t('Alles lässt sich später unter Optionen ändern.')); // auf der letzten Seite steht das ausführlicher im Text
  const back = el('button', { type: 'button', class: 'onb-back' }, t('Zurück'));
  const skip = el('button', { type: 'button' }, t('Überspringen'));
  const next = el('button', { type: 'button', class: 'primary' }, t('Weiter'));
  const btns = el('div', { class: 'btns' }, back, skip, next);
  const sheet = el('div', { class: 'sheet onb', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('Erste Schritte') },
    el('div', { class: 'onb-top' }, stepLbl, skipAll), bar,
    note, body, btns);
  // Jeder Ausgang (Fertig, „Alles überspringen“, Zurück-Taste/Wischgeste, Esc) markiert den Einstieg als erledigt und schließt ihn.
  // Zurück-Taste = „Alles überspringen“: Wer die App so verlässt, will ihn nicht, und er soll nicht bei jedem Start wiederkommen.
  const finish = () => { markDone(); if (ov.isConnected) ov.remove(); };
  const ov = openOverlay(sheet, finish);
  ov.classList.add('onbov');
  if (resumed) ov.classList.add('noanim');
  skipAll.addEventListener('click', finish);
  // Esc schließt nur, wenn der Einstieg das oberste Fenster ist (nicht ein darüberliegender Dialog wie die PIN-Eingabe)
  document.addEventListener('keydown', function esc(ev) {
    if (!ov.isConnected) { document.removeEventListener('keydown', esc); return; }
    if (ev.key === 'Escape' && [...document.querySelectorAll('.overlay')].pop() === ov) finish();
  });
  const draw = () => {
    const last = i >= total;
    body.replaceChildren();
    const box = el('div', { class: 'dcard' });
    const head = el('h2', { tabindex: '-1' }, last ? t('Fertig') : steps[i].title());
    body.append(head, box);
    if (last) finalPage(box, steps); else steps[i].render(box, { rerender: draw, all });
    stepLbl.textContent = last ? '' : t('Schritt {i} von {n}', { i: i + 1, n: total });
    bar.querySelectorAll('i').forEach((x, k) => x.classList.toggle('on', k <= i));
    skipAll.hidden = last; skip.hidden = last || !!steps[i].info; note.hidden = last; back.hidden = i === 0; // vor dem ersten Schritt gibt es kein Zurück
    next.textContent = last ? t('Fertig') : t('Weiter');
    head.focus({ preventScroll: true }); // Bildschirmleser lesen die neue Überschrift vor
  };
  const go = (d = 1) => { i = Math.max(0, Math.min(total, i + d)); draw(); body.scrollTop = 0; }; // die Liste enthält nur anwendbare Schritte: der vorherige ist immer i - 1
  skip.addEventListener('click', () => go(1));
  back.addEventListener('click', () => go(-1));
  next.addEventListener('click', () => { if (i >= total) finish(); else go(1); });
  draw();
}
