'use strict';
/*
 * Macar Showdown · tamaño de la app (0.36.10).
 * Ctrl + / Ctrl − / Ctrl 0 acercan o alejan toda la app, como en un navegador; se recuerda en <userData>/zoom.json.
 * Con el cursor dentro de Showdown, esas teclas siguen cambiando solo Showdown (main.js): su tamaño no lo toca la app.
 * Tope: que quepa el diseño (700 px de ancho y 440 de alto, ya ampliado). Si la ventana encoge, se aplica el tope sin olvidar lo elegido.
 */
const fs = require('fs');
const MIN = 0.6, MAX = 2, MIN_W = 700, MIN_H = 440;
const r1 = z => Math.round(z * 10) / 10;

/** 1 = acercar, -1 = alejar, 0 = al 100 %, null = otra tecla. */
function zoomKey(input) {
  if (!input || input.type !== 'keyDown' || !(input.control || input.meta) || input.alt) return null;
  const k = input.key, c = input.code;
  if (k === '+' || k === '=' || c === 'NumpadAdd') return 1;
  if (k === '-' || c === 'NumpadSubtract') return -1;
  if (k === '0' || c === 'Numpad0') return 0;
  return null;
}
/** El mayor tamaño con el que el diseño cabe en una ventana de w × h. */
const capOf = (w, h) => Math.max(1, Math.min(MAX, Math.floor(Math.min(w / MIN_W, h / MIN_H) * 10 + 1e-6) / 10));
const step = (z, d, cap) => (d === 0 ? 1 : r1(Math.max(MIN, Math.min(cap, z + d * 0.1))));

class AppZoom {
  constructor(file) {
    this.file = file; this.wins = new Set(); this.z = 1;
    try { const z = +JSON.parse(fs.readFileSync(file, 'utf8')).z; if (z >= MIN && z <= MAX) this.z = r1(z); } catch (e) { /* el 100 % */ }
  }
  cap(w) { const [a, b] = w.getContentSize(); return capOf(a, b); }
  /** guests: los webviews que siguen el tamaño de la app (la Macar Dex). */
  apply(w, show) {
    if (!w || w.isDestroyed()) return;
    const z = Math.min(this.z, this.cap(w));
    w.webContents.setZoomFactor(z);
    for (const g of w.__zoomGuests || []) if (!g.isDestroyed()) g.setZoomFactor(z);
    w.webContents.send('ms:appZoom', { z, show: !!show });
  }
  key(w, event, input) {
    const d = zoomKey(input);
    if (d == null || !w || w.isDestroyed()) return false;
    event.preventDefault();
    this.z = step(Math.min(this.z, this.cap(w)), d, this.cap(w));
    try { fs.writeFileSync(this.file, JSON.stringify({ z: this.z })); } catch (e) { /* no se recuerda */ }
    for (const x of this.wins) this.apply(x, x === w);
    return true;
  }
  attach(w) {
    this.wins.add(w); w.__zoomGuests = new Set();
    w.on('closed', () => this.wins.delete(w));
    w.webContents.on('before-input-event', (e, i) => this.key(w, e, i));
    w.webContents.on('did-finish-load', () => this.apply(w));
    let t = null;
    w.on('resize', () => { if (this.z <= 1) return; clearTimeout(t); t = setTimeout(() => this.apply(w), 150); });
  }
  guest(w, contents, follow) {
    contents.on('before-input-event', (e, i) => this.key(w, e, i));
    if (!follow) return;
    w.__zoomGuests.add(contents);
    contents.once('destroyed', () => w.__zoomGuests.delete(contents));
    contents.on('did-finish-load', () => { if (!contents.isDestroyed() && !w.isDestroyed()) contents.setZoomFactor(Math.min(this.z, this.cap(w))); });
  }
}
module.exports = { AppZoom, zoomKey, capOf, step };
