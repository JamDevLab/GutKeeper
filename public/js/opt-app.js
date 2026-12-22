// Optionen: App-Einstellungen dieses Geräts, Essen, Installation, Icon
import { LANG, setLang, t } from './i18n.js';
import { LANGS } from './langs.js';
import { S } from './state.js';
import { activeFoods, activeMeds, paintDot, setIntake, sync } from './store.js';
import { canPrompt, inApk, isInstalled, isIos, promptInstall, secure } from './pwa.js';
import { applyTheme, applyUrgeColor, refreshViews, toast } from './ui.js';
import { plugin } from './native.js';
import { el, nF, nM, DEV } from './util.js';
import { renderData } from './data.js';
import { card } from './opt-ui.js';
import { syncQuickAdd } from './quickadd.js';

// Essen bzw. Medikamente ein-/ausschalten (standardmäßig aus; Ausschalten blendet nur aus und löscht nichts)
function intakeCard(key, title, text, count) {
  const prop = key + 'On';
  const mk = (label, v) => {
    const b = el('button', { type: 'button', class: 'chip' + (S[prop] === v ? ' on' : '') }, label);
    b.addEventListener('click', async () => { if (S[prop] === v) return; if (await setIntake(key, v)) { refreshViews(); renderData(); } });
    return b;
  };
  return card(title, el('p', {}, text + (S.standalone ? '' : ' ' + t('Die Einstellung gilt für alle Geräte, die auf diesen Server zugreifen.'))),
    el('div', { class: 'chips' }, mk(t('An'), true), mk(t('Aus'), false)),
    ...(S[prop] ? [el('p', { class: 'bk-2 mt' }, count())] : []));
}
export const foodCard = () => intakeCard('food', t('Essen aufzeichnen'), t('Optional: Neben dem Stuhl auch grob eintragen, was du gegessen hast (z. B. „Pizza“). Im Verlauf siehst du dann zu jedem Eintrag, was du in den Stunden davor gegessen hast. Ausschalten blendet alles aus und löscht nichts.'), () => nF(activeFoods().length));
export const medCard = () => intakeCard('med', t('Medikamente aufzeichnen'), t('Optional: Einnahmen mit Name und Dosis eintragen, z. B. „Ibuprofen 400 mg“. Sie erscheinen im Verlauf und auf Wunsch im PDF-Bericht. Die App erinnert nicht an die Einnahme und prüft keine Wechselwirkungen. Ausschalten blendet alles aus und löscht nichts.'), () => nM(activeMeds().length));

// Als App installieren (PWA): Knopf, wenn der Browser es anbietet (nur über HTTPS), sonst ein Hinweis
function installRow(row) {
  if (inApk() || isInstalled()) return [];
  const title = t('Als App installieren');
  if (canPrompt()) {
    const b = el('button', { type: 'button', class: 'dbtn primary' }, t('Installieren'));
    b.addEventListener('click', async () => { await promptInstall(); renderData(); });
    return [row(title, el('div', { class: 'drow' }, b), t('Legt ein Symbol auf dem Startbildschirm an; die App öffnet ohne Browserleiste.'))];
  }
  const hint = isIos() ? t('Safari: Teilen-Symbol, dann „Zum Home-Bildschirm“.')
    : !secure() ? t('Der Browser bietet die Installation nur über HTTPS an.')
      : t('Im Browser-Menü: „App installieren“ oder „Zum Startbildschirm hinzufügen“.');
  return [row(title, el('p', { class: 'bk-2' }, hint))];
}
addEventListener('gutkeeper-installable', () => { if (S.tab === 'data') renderData(); });

// App-Einstellungen dieses Geräts: Darstellung, Sprache, Start
export function appCard() {
  const chips = (opts, isOn, pick) => el('div', { class: 'chips' }, opts.map(([v, label]) => {
    const b = el('button', { type: 'button', class: 'chip' + (isOn(v) ? ' on' : '') }, label);
    b.addEventListener('click', () => pick(v)); return b;
  }));
  const row = (label, kid, hint) => el('div', { class: 'setrow' }, el('div', { class: 'setlbl' }, label), kid, hint ? el('p', { class: 'bk-2' }, hint) : null);
  const theme = DEV.get('theme', null) || null;
  return el('div', { class: 'dcard' }, el('h3', {}, t('App')),
    row(t('Darstellung'), chips([[null, t('Automatisch')], ['light', t('Hell')], ['dark', t('Dunkel')]], (v) => theme === v, (v) => { DEV.set('theme', v); applyTheme(v); renderData(); })),
    row('Sprache / Language', chips(LANGS.map((l) => [l.code, l.name]), (v) => LANG === v, (v) => { if (LANG !== v) setLang(v); })),
    row(t('Stuhldrang im Verlauf farbig'), chips([[true, t('An')], [false, t('Aus')]], (v) => DEV.get('urgeColor', true) === v, (v) => { DEV.set('urgeColor', v); applyUrgeColor(); renderData(); }),
      t('Der Stuhldrang in der Verlaufsliste wird gelb, orange oder rot hervorgehoben.')),
    row(t('Beim Öffnen mit „Erfassen“ starten'), chips([[true, t('An')], [false, t('Aus')]], (v) => DEV.get('homeOnOpen', true) === v, (v) => { DEV.set('homeOnOpen', v); renderData(); }),
      t('Auch wenn die App nur im Hintergrund war.')),
    ...(S.standalone ? [] : [
      row(t('Nur auf diesem Gerät (Offline-Modus)'), chips([[true, t('An')], [false, t('Aus')]], (v) => S.offline === v, (v) => {
        if (S.offline === v) return;
        S.offline = v; DEV.set('offline', v); paintDot(); if (!v) sync(); renderData();
      }), t('Kein Abgleich mit dem Server: Einträge bleiben auf diesem Gerät, bis du den Modus ausschaltest. Dann werden sie gesendet.')),
      row(t('Warnen, wenn Daten nur auf diesem Gerät liegen'), chips([[true, t('An')], [false, t('Aus')]], (v) => DEV.get('warnUnsynced', true) === v, (v) => { DEV.set('warnUnsynced', v); renderData(); }),
        t('Vor dem Löschen von Einträgen, die noch nicht auf dem Server sind.')),
    ]),
    ...iconRow(row),
    ...installRow(row));
}

// Icon auf dem Startbildschirm (nur Android-App): feste Varianten in der APK, umgeschaltet über das Plugin AppIcon
const ICON_SETS = [['bristol', 'Bristol'], ['ring', 'Kranz'], ['guard', 'Wächter'], ['crest', 'Wappen'], ['classic', 'Klassisch'], ['shield', 'Schild'], ['list', 'Liste'], ['diary', 'Tagebuch']];
function iconRow(row) {
  const P = plugin('AppIcon');
  if (!P) return [];
  const box = el('div', { class: 'iconpick' });
  const paint = (cur) => box.replaceChildren(...ICON_SETS.map(([v, label]) => {
    const b = el('button', { type: 'button', class: 'iconopt' + (cur === v ? ' on' : ''), 'aria-pressed': String(cur === v) },
      el('img', { src: `icons/${v}/icon-192.png`, alt: '', width: 48, height: 48 }), el('span', {}, t(label)));
    b.addEventListener('click', async () => {
      if (cur === v) return;
      try { await P.set({ icon: v }); paint(v); syncQuickAdd(); // die Einträge im Icon-Menü hängen am aktiven Icon
        toast(t('Icon geändert. Der Startbildschirm zeigt es nach wenigen Sekunden.')); } catch { toast(t('Das hat nicht geklappt.')); }
    });
    return b;
  }));
  paint(null);
  P.get().then((r) => paint(r && r.icon)).catch(() => {});
  return [row(t('Icon auf dem Startbildschirm'), box, t('„Wächter“, „Wappen“, „Schild“, „Liste“ und „Tagebuch“ sind neutral und verraten nicht, wofür die App ist.'))];
}
