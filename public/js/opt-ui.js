// Optionen: gemeinsame Bausteine der Karten
import { LOC } from './i18n.js';
import { handleUnauthorized } from './auth.js';
import { S } from './state.js';
import { apiFetch } from './net.js';
import { el, pad } from './util.js';
import { renderData } from './data.js';

// Meldung oben auf der Seite zeigen
export const show = (m) => { S.dataMsg = m; renderData(); };
export const card = (title, ...kids) => el('div', { class: 'dcard' }, el('h3', {}, title), ...kids);
export const btn = (label, fn, cls = '') => { const b = el('button', { type: 'button', class: 'dbtn ' + cls }, label); b.addEventListener('click', fn); return b; };
export const exRow = (title, hint, ...btns) => el('div', { class: 'exrow' }, el('b', {}, title), el('p', { class: 'bk-2' }, hint), el('div', { class: 'drow' }, ...btns));
// Auswahl-Chips: ein Wert aus mehreren; danach wird die Seite neu gezeichnet
export const chipSet = (opts, cur, pick) => el('div', { class: 'chips' }, opts.map(([v, l]) => {
  const b = el('button', { type: 'button', class: 'chip' + (cur === v ? ' on' : '') }, l);
  b.addEventListener('click', () => { pick(v); renderData(); }); return b;
}));
// Aufklappbarer Bereich für Seltenes; der Zustand bleibt beim Neuzeichnen erhalten
const moreOpen = {};
export const more = (key, title, ...kids) => {
  const d = el('details', { class: 'more' }, el('summary', {}, title), ...kids);
  d.open = !!moreOpen[key]; d.addEventListener('toggle', () => { moreOpen[key] = d.open; });
  return d;
};
export async function api(path, opts = {}) {
  const ctrl = new AbortController();
  const to = setTimeout(() => ctrl.abort(), 6000);
  try {
    const r = await apiFetch(path, { ...opts, signal: ctrl.signal, headers: { 'Content-Type': 'application/json' } });
    if (r.status === 401) { handleUnauthorized(); throw new Error('HTTP 401'); }
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(to); }
}
export const fmtDT = (ms) => {
  const d = new Date(ms), same = d.getFullYear() === new Date().getFullYear();
  return `${d.toLocaleDateString(LOC, { weekday: 'short' }).replace('.', '')} ${d.toLocaleDateString(LOC, { day: '2-digit', month: '2-digit', year: same ? undefined : '2-digit' })} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
