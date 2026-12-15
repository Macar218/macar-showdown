'use strict';
/* 0.36.10: Ctrl + / Ctrl − / Ctrl 0 cambian el tamaño de toda la app; Showdown se queda con el suyo. Puntos juntos en el Resumen. */
const K = (...ctrl) => ({ ctrl, wait: 900 });
module.exports = {
  desc: 'Tamaño de la app con Ctrl + / − / 0',
  steps: c => {
    const tope = Math.max(1, Math.min(2, Math.floor(Math.min(innerW(c.w) / 700, innerH(c.h) / 440) * 10) / 10));
    return [
      c.start(''), K('0'),
      c.J(`(() => { window.__w = innerWidth; window.__sd = document.querySelector('#sd').getZoomFactor(); return __w + ' ' + devicePixelRatio; })()`, 100),
      K('+'),
      c.A(`(() => { const r = __w / innerWidth, b = document.querySelector('#appZoom'); return Math.abs(r - ${Math.min(1.1, tope)}) < 0.02 && b.classList.contains('on') && b.textContent === '${Math.round(Math.min(1.1, tope) * 100)} %' && document.querySelector('#sd').getZoomFactor() === __sd ? 'OK Ctrl + acerca: ' + b.textContent : 'FALLO Ctrl +: ' + r + ' ' + (b && b.textContent) + ' Showdown ' + document.querySelector('#sd').getZoomFactor() + '/' + __sd; })()`),
      K(...Array(12).fill('+')),
      c.A(`(() => { const r = __w / innerWidth; return Math.abs(r - ${tope}) < 0.03 ? 'OK tope ' + r.toFixed(2) + ' (' + innerWidth + 'x' + innerHeight + ')' : 'FALLO tope: ' + r + ' y era ${tope}'; })()`),
      ...['inicio', 'jugar', 'dash', 'equipo', 'pc', 'calc', 'dex', 'ajustes'].flatMap(v => [c.J(`(() => { show('${v}'); return 1; })()`, 1500), c.C('cerca_' + v)]),
      K('-', '-'),
      c.A(`(() => { const r = __w / innerWidth; return Math.abs(r - ${Math.max(0.8, tope - 0.2)}) < 0.03 ? 'OK Ctrl − aleja' : 'FALLO Ctrl −: ' + r; })()`),
      K('0'),
      c.A(`(() => innerWidth === __w && document.querySelector('#sd').getZoomFactor() === __sd ? 'OK Ctrl 0' : 'FALLO Ctrl 0: ' + innerWidth)()`),
      c.J(`(() => { show('equipo'); document.querySelector('[data-tsel]').click(); return 1; })()`, 2000),
      c.A(`(() => { const s = document.querySelector('.tbovsp'); const a = s.firstElementChild.getBoundingClientRect(), b = s.lastElementChild.getBoundingClientRect(); return a.width <= 41 && b.right - a.left <= 260 ? 'OK puntos juntos: ' + Math.round(b.right - a.left) + 'px' : 'FALLO puntos: ' + a.width; })()`),
      c.C('puntos')
    ];
  }
};
function innerW(w) { return w - 16; }
function innerH(h) { return h - 39; }
