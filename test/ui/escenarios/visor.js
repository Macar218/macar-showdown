'use strict';
/* Visor de replays: se abre desde «Lo que te has llevado» y desde las partidas del Calendario; el apunte mal / comentar / bien. */
module.exports = {
  desc: 'Abrir replays desde Inicio y apuntar en el visor',
  steps: c => [
    c.start("localStorage.setItem('msRvCalc','0');"),
    c.J(`(async () => { const s = M.filter(x => x.me && x.turns > 4).sort((a, b) => b.endedAt - a.endedAt)[0]; window.__s = s ? s.id : ''; if (s) { s.review = { ...(s.review || {}), lesson: 'Prueba: no gastar Protect en el turno 1' }; } show('inicio'); Home.state.tab = 'hoy'; Home.render(); return window.__s; })()`, 2000),
    c.J(`(() => { const li = document.querySelector('.hfles li[data-view="' + window.__s + '"]'); if (li) li.click(); return !!li; })()`, 8000),
    c.A(`(() => !window.__s ? 'OK (sin partidas)' : Viewer.isOpen() ? 'OK la replay se abre desde Lo que te has llevado' : 'FALLO no se abre el visor')()`),
    c.C('visor'),
    // Solo comentar: sin motivo, entra en las notas con su turno.
    c.J(`(() => { if (!Viewer.isOpen()) return 0; document.querySelector('[data-rvkind=none]').click(); const t = document.querySelector('#rvAddTxt'); t.value = 'Probar Tera antes'; t.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('[data-rvadd]').click(); return 1; })()`, 1200),
    c.A(`(() => !window.__s ? 'OK (sin partidas)' : /Probar Tera antes/.test(document.querySelector('#rvNotes').value) ? 'OK comentario en las notas' : 'FALLO el comentario no está en las notas')()`),
    // «Marcar como analizada», grande.
    c.A(`(() => { if (!window.__s) return 'OK (sin partidas)'; const b = document.querySelector('.rvdone'); if (!b) return 'FALLO sin el botón de analizada'; const h = b.getBoundingClientRect().height; return h >= 38 ? 'OK botón de analizada grande (' + Math.round(h) + ' px)' : 'FALLO botón pequeño: ' + Math.round(h) + ' px'; })()`),
    c.J(`(() => { const b = document.querySelector('.rvdone'); if (b) b.scrollIntoView(); return 1; })()`, 400),
    c.C('visor_analizada'),
    c.J(`(() => { if (Viewer.isOpen()) Viewer.close(); show('inicio'); Home.state.tab = 'cal'; Home.render(); return 1; })()`, 1500),
    c.J(`(() => { const d = [...document.querySelectorAll('.hmday')].find(x => x.querySelector('.hmdm')); if (d) d.click(); return !!d; })()`, 1500),
    c.J(`(() => { const b = document.querySelector('.hmdmx'); if (b) b.click(); return !!b; })()`, 8000),
    c.A(`(() => !document.querySelector('.hmdmx') ? 'OK (sin partidas este mes)' : Viewer.isOpen() ? 'OK la replay se abre desde el Calendario' : 'FALLO no se abre desde el Calendario')()`),
    c.C('visor_calendario'),
    c.J(`(() => { if (Viewer.isOpen()) Viewer.close(); return 1; })()`, 800)
  ]
};
