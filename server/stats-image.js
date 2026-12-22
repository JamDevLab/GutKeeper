// Statistik-Bilder (SVG) für Dashboards wie Home Assistant: nur Anzahl, Durchschnitt, Bristol-Typ und letzter Stuhlgang.
// Blut, Schmerzen, Notizen, Essen und Medikamente kommen bewusst nicht vor.
// Die Farben sind CSS-Variablen mit Vorgabe: Die Home-Assistant-Karte setzt dort die Farben des Dashboards ein.
const VIEWS = { today: 1, week: 7, month: 30 };
const LAST_DAYS = 60; // so weit zurück wird der letzte Stuhlgang gesucht
const W = 480;
const TYPE_COLORS = ['', '#8b5a33', '#b07a3e', '#6fa577', '#2f9a72', '#d9a62e', '#e07b2c', '#c9503f']; // wie in der App
const onType = (n) => (n === 1 || n === 7 ? '#ffffff' : '#0f1514'); // lesbare Ziffer auf der Typfarbe

const TEXT = {
  de: { loc: 'de-DE', today: 'Heute', week: 'Letzte 7 Tage', month: 'Letzte 30 Tage', count: ['Stuhlgang', 'Stuhlgänge'], perDay: 'pro Tag', avg: 'Ø Typ', last: 'Letzter Stuhlgang', yesterday: 'Gestern', none: 'Keiner in den letzten 60 Tagen', type: 'Typ' },
  en: { loc: 'en-GB', today: 'Today', week: 'Last 7 days', month: 'Last 30 days', count: ['Bowel movement', 'Bowel movements'], perDay: 'per day', avg: 'Avg. type', last: 'Last bowel movement', yesterday: 'Yesterday', none: 'None in the last 60 days', type: 'Type' },
};

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayBefore = (now, n) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - n, 12); // mittags: Sommerzeit verschiebt den Tag nicht
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const counted = (t, n) => t.count[n === 1 ? 0 : 1];
const avg = (rows) => rows.reduce((s, e) => s + e.consistency, 0) / rows.length;

const text = (x, y, s, { size = 15, cls = 'm', anchor = 'start', weight = 400 } = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}" class="${cls}" text-anchor="${anchor}" font-weight="${weight}">${esc(s)}</text>`;
const block = (x, y, w, h, type, digit) => `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(5, h / 2).toFixed(1)}" fill="${TYPE_COLORS[type]}"/>`
  + (digit ? `<text x="${(x + w / 2).toFixed(1)}" y="${(y + h / 2 + 5).toFixed(1)}" font-size="14" font-weight="600" text-anchor="middle" fill="${onType(type)}">${type}</text>` : '');

// Der Zeitraum einer Abfrage, die für jedes Bild reicht
const range = (now = new Date()) => ({ from: ymd(dayBefore(now, LAST_DAYS - 1)), to: ymd(now) });

function todayBody(rows, t, now) {
  const today = rows.filter((e) => e.date === ymd(now));
  const last = rows[rows.length - 1];
  const day = !last ? '' : last.date === ymd(now) ? t.today : last.date === ymd(dayBefore(now, 1)) ? t.yesterday
    : new Date(`${last.date}T12:00`).toLocaleDateString(t.loc, { weekday: 'short', day: 'numeric', month: 'numeric' });
  const MAX = 6, shown = today.slice(-MAX); // sehr viele Einträge: die neuesten, davor „+n“
  const dots = shown.map((e, i) => block(W - 24 - (shown.length - i) * 34 + 6, 24, 28, 28, e.consistency, true)).join('');
  const rest = today.length > MAX ? text(W - 24 - MAX * 34 - 2, 43, `+${today.length - MAX}`, { anchor: 'end' }) : '';
  return { h: 170, body: text(24, 42, t.today) + dots + rest
    + text(24, 100, today.length, { size: 50, cls: 't', weight: 700 }) + text(24, 132, counted(t, today.length))
    + text(200, 100, last ? `${day}, ${last.time}` : '–', { size: 24, cls: 't', weight: 600 }) + text(200, 132, last ? t.last : t.none) };
}

function periodBody(view, rows, t, now) {
  const n = VIEWS[view], days = Array.from({ length: n }, (_, i) => dayBefore(now, n - 1 - i));
  const perDay = days.map((d) => rows.filter((e) => e.date === ymd(d)));
  const all = perDay.flat(), num = (v) => v.toLocaleString(t.loc, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const TOP = 104, BOTTOM = 216, step = (W - 48) / n, gap = view === 'week' ? 10 : 3;
  const most = Math.max(4, ...perDay.map((r) => r.length)), cell = (BOTTOM - TOP) / most;
  const bars = perDay.map((r, i) => {
    const x = 24 + i * step + gap / 2, w = step - gap;
    if (!r.length) return `<rect x="${x.toFixed(1)}" y="${BOTTOM - 3}" width="${w.toFixed(1)}" height="3" rx="1.5" class="l"/>`;
    return r.map((e, k) => block(x, BOTTOM - (k + 1) * cell, w, Math.max(1.5, cell - 3), e.consistency, view === 'week' && cell >= 20)).join('');
  }).join('');
  const mid = (i) => 24 + (i + 0.5) * step;
  const labels = view === 'week'
    ? days.map((d, i) => text(mid(i).toFixed(1), 238, d.toLocaleDateString(t.loc, { weekday: 'short' }).replace('.', ''), { size: 14, anchor: 'middle' })).join('')
    : [[0, 'start', 24], [n - 1, 'end', W - 24]].map(([i, anchor, x]) => text(x, 238, days[i].toLocaleDateString(t.loc, { day: 'numeric', month: 'numeric' }), { size: 14, anchor })).join('');
  // Im Monat sind die Blöcke zu schmal für Ziffern: Legende
  const legend = view === 'week' ? '' : text(190, 238, t.type, { size: 14, anchor: 'end' }) + [1, 2, 3, 4, 5, 6, 7].map((c, i) => block(200 + i * 24, 223, 20, 20, c, true)).join('');
  const kpi = (x, value, label) => text(x, 70, value, { size: 26, cls: 't', weight: 700 }) + text(x, 91, label, { size: 14 });
  return { h: 256, body: text(24, 34, t[view]) + kpi(24, String(all.length), counted(t, all.length)) + kpi(200, num(all.length / n), t.perDay)
    + kpi(340, all.length ? num(avg(all)) : '–', t.avg) + bars + labels + legend };
}

// entries: nach Datum und Uhrzeit sortiert (q.range); Einträge ohne Stuhl zählen nicht
function render(view, entries, { lang = 'de', now = new Date() } = {}) {
  const t = TEXT[lang] || TEXT.en, rows = entries.filter((e) => e.consistency > 0 && e.date <= ymd(now));
  const { h, body } = view === 'today' ? todayBody(rows, t, now) : periodBody(view, rows, t, now);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${h}" width="${W}" height="${h}" role="img" font-family="system-ui, Roboto, 'Segoe UI', sans-serif"><title>GutKeeper: ${esc(t[view])}</title>`
    + '<style>.b{fill:var(--gk-bg,#18221f)}.t{fill:var(--gk-text,#e8efed)}.m{fill:var(--gk-muted,#93a5a0)}.l{fill:var(--gk-line,#26332f)}</style>'
    + `<rect width="${W}" height="${h}" class="b"/>${body}</svg>`;
}

module.exports = { VIEWS, TYPE_COLORS, range, render };
