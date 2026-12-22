// Zurück-Taste und Wischgeste: Jede „Ebene“ (Fenster, Unterseite der Optionen, anderer Tab) legt einen Eintrag im Browser-Verlauf an.
// Die Zurück-Geste schließt dann zuerst die oberste Ebene, statt die App zu verlassen. Gezählt wird nur die Tiefe (history.state.dp),
// deshalb funktioniert es auch, wenn eine Ebene auf anderem Weg (Knopf, Tipp daneben) geschlossen wird.
const stack = [];

try { history.replaceState({ dp: 0 }, ''); } catch { /* ohne Verlauf (z. B. Test) */ }

// Der Schritt zurück im Verlauf kommt verzögert an. Öffnet sich vorher schon die nächste Ebene (z. B. „Speichern“ direkt nach einem Dialog),
// würde er sie gleich wieder schließen. Solange er aussteht, werden neue Einträge deshalb nur gezählt (late) und danach angelegt.
let going = 0, late = 0;
function goBack() {
  clearTimeout(going); going = setTimeout(settle, 500); // falls der Browser kein popstate meldet
  try { history.go(-1); } catch { /* egal */ }
}
function settle() {
  clearTimeout(going); going = 0;
  for (; late; late--) { try { history.pushState({ dp: stack.length - late + 1 }, ''); } catch { /* egal */ } }
}

// Ebene anmelden; fn wird aufgerufen, wenn der Nutzer „zurück“ geht. Rückgabe: Funktion, die die Ebene wieder abmeldet (wenn sie anders geschlossen wurde).
export function pushBack(fn) {
  const e = { fn };
  stack.push(e);
  if (going) late++;
  else try { history.pushState({ dp: stack.length }, ''); } catch { /* egal */ }
  return () => {
    const i = stack.indexOf(e);
    if (i < 0) return; // schon per „zurück“ geschlossen
    stack.splice(i, 1);
    if (late) late--; else goBack();
  };
}

export const backDepth = () => stack.length;

// Android-App (Capacitor): Die WebView beendet die App bei „zurück“ von selbst, solange kein Plugin die Taste übernimmt.
// Mit dem Plugin „App“ schließen wir die oberste Ebene selbst und beenden die App erst, wenn keine mehr offen ist.
try {
  const cap = window.Capacitor, App = cap && cap.isNativePlatform && cap.isNativePlatform() && cap.Plugins && cap.Plugins.App;
  if (App && App.addListener) {
    App.addListener('backButton', () => {
      if (!stack.length) { App.exitApp(); return; }
      const e = stack.pop();
      if (late) late--; else goBack(); // den Verlaufseintrag der Ebene mit entfernen
      try { e.fn(); } catch { /* egal */ }
    });
  }
} catch { /* ohne Plugin */ }

window.addEventListener('popstate', (ev) => {
  const d = (ev.state && ev.state.dp) || 0;
  if (going) { if (d <= stack.length - late) settle(); return; } // eigener Schritt, keine Geste des Nutzers
  while (stack.length > d) { const e = stack.pop(); try { e.fn(); } catch { /* egal */ } }
});
