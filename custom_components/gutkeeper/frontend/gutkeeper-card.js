// Dashboard-Karte: zeigt ein GutKeeper-Bild in den Farben des Home-Assistant-Designs.
// Das SVG landet in einem <img>: Dort führt der Browser nie Skripte aus, egal was der Server liefert.
const COLORS = {
  '--gk-text': '--primary-text-color',
  '--gk-muted': '--secondary-text-color',
  '--gk-line': '--divider-color',
};
const TEXT = {
  de: { pick: 'Wähle in den Karteneinstellungen ein GutKeeper-Bild.', gone: 'Das GutKeeper-Bild ist gerade nicht verfügbar.', entity: 'Bild', desc: 'Statistik aus GutKeeper: heute, 7 Tage oder 30 Tage' },
  en: { pick: 'Choose a GutKeeper image in the card settings.', gone: 'The GutKeeper image is not available right now.', entity: 'Image', desc: 'Statistics from GutKeeper: today, 7 days or 30 days' },
};
const textFor = (lang) => (String(lang || navigator.language).startsWith('de') ? TEXT.de : TEXT.en);
const ours = (hass) => Object.keys(hass.states).filter((id) => id.startsWith('image.') && hass.entities?.[id]?.platform === 'gutkeeper');

class GutKeeperCard extends HTMLElement {
  setConfig(config) {
    if (config.entity && !String(config.entity).startsWith('image.')) throw new Error('entity: image.…');
    this._config = config;
    this._shown = undefined;
    if (this._hass) this._update();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._config) this._update();
  }

  connectedCallback() { if (this._hass && this._config) { this._shown = undefined; this._update(); } }

  disconnectedCallback() { this._release(); }

  getCardSize() { return 4; }

  getGridOptions() { return { columns: 12, min_columns: 6 }; }

  static getConfigForm() {
    return {
      schema: [{ name: 'entity', required: true, selector: { entity: { filter: { integration: 'gutkeeper', domain: 'image' } } } }],
      computeLabel: () => textFor().entity,
    };
  }

  static getStubConfig(hass) {
    const ids = ours(hass);
    return { entity: ids.find((id) => hass.entities[id].translation_key === 'week') || ids[0] || '' };
  }

  _build() {
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = '<style>ha-card{overflow:hidden;cursor:pointer}img{display:block;width:100%}p{margin:0;padding:16px;color:var(--secondary-text-color)}[hidden]{display:none}</style><ha-card><img alt="" hidden><p></p></ha-card>';
    this._img = root.querySelector('img');
    this._note = root.querySelector('p');
    root.querySelector('ha-card').addEventListener('click', () => {
      if (this._config.entity) this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: this._config.entity }, bubbles: true, composed: true }));
    });
  }

  _release() { if (this._blob) URL.revokeObjectURL(this._blob); this._blob = null; }

  _message(text) { this._img.hidden = true; this._note.hidden = false; this._note.textContent = text; }

  _update() {
    if (!this.shadowRoot) this._build();
    const t = textFor(this._hass.locale?.language), id = this._config.entity, state = this._hass.states[id];
    const picture = state?.attributes.entity_picture;
    // hass kommt bei jeder Änderung irgendeiner Entität: nur neu laden, wenn sich dieses Bild oder das Design geändert hat
    const key = !id ? 'none' : [id, state?.state, this._hass.themes?.darkMode, this._hass.themes?.theme].join('|');
    if (key === this._shown) return;
    this._shown = key;
    if (!id) { this._message(t.pick); return; }
    if (!picture || state.state === 'unavailable') { this._message(t.gone); return; }
    this._load(key, picture, state.attributes.friendly_name || 'GutKeeper').catch(() => { if (key === this._shown) { this._shown = undefined; this._message(t.gone); } });
  }

  async _load(key, picture, alt) {
    const r = await fetch(picture);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const svg = new DOMParser().parseFromString(await r.text(), 'image/svg+xml').documentElement;
    if (svg.nodeName !== 'svg') throw new Error('kein SVG');
    if (key !== this._shown || !this.isConnected) return; // inzwischen überholt
    const css = getComputedStyle(this);
    svg.style.setProperty('--gk-bg', 'transparent');
    for (const [to, from] of Object.entries(COLORS)) { const v = css.getPropertyValue(from).trim(); if (v) svg.style.setProperty(to, v); }
    this._release();
    this._blob = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }));
    this._img.src = this._blob;
    this._img.alt = alt;
    this._img.hidden = false; this._note.hidden = true;
  }
}

window.customCards = window.customCards || [];
window.customCards.push({ type: 'gutkeeper-card', name: 'GutKeeper', description: textFor().desc, preview: true, documentationURL: 'https://github.com/JamDevLab/GutKeeper/blob/main/docs/HOME-ASSISTANT.md' });
// Home Assistant lädt diese Datei vor der eigenen Oberfläche und tauscht danach window.customElements aus: Eine zu frühe Anmeldung ginge verloren
customElements.whenDefined('home-assistant').then(() => {
  if (!customElements.get('gutkeeper-card')) customElements.define('gutkeeper-card', GutKeeperCard);
});
