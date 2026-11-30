'use strict';
/* Funciones clave: copia de seguridad, PDF del Documento, Mi PC con Deshacer, puntos en el Teambuilder y daño en la calculadora. */
module.exports = {
  desc: 'Copia, PDF, Mi PC, Teambuilder y calculadora',
  steps: c => [
    c.start(),
    // Copia de seguridad (sin diálogo en pruebas).
    c.J(`show('ajustes'); 1`, 2000),
    c.J(`document.querySelector('#bkSave').click(); 1`, 5000),
    c.A(`(() => { const t = (document.querySelector('#bkMsg') || {}).textContent || ''; return /\\d/.test(t) && !/no se ha podido|could not/i.test(t) ? 'OK copia de seguridad: ' + t.slice(0, 80) : 'FALLO copia: ' + t; })()`),
    // PDF del Documento.
    c.J(`show('doc'); 1`, 3000),
    c.J(`(() => { const b = document.querySelector('#dPdf'); if (b) b.click(); return !!b; })()`, 12000),
    c.A(`(() => { const t = (document.querySelector('#dMsg') || {}).textContent || ''; if (!document.querySelector('#dPdf')) return 'OK (sin equipo para el Documento)'; return /PDF/.test(t) && !/No se ha podido|could not/i.test(t) ? 'OK PDF: ' + t : 'FALLO PDF: ' + t; })()`),
    c.C('documento'),
    // Mi PC: añadir un set, borrarlo y deshacerlo con Ctrl+Z.
    c.J(`(async () => { const r = await P.pcAdd(P.cleanSet({ ...P.blankMon('Pikachu'), item: 'Light Ball', moves: ['Thunderbolt', 'Protect', '', ''] }), { name: 'Pika de prueba' }); window.__pc = r.ok ? r.item.id : ''; show('pc'); return r.ok; })()`, 2000),
    c.J(`(async () => { if (!window.__pc) return 0; const b = document.querySelector('[data-psel="' + window.__pc + '"]'); if (b) b.click(); await new Promise(r => setTimeout(r, 800)); const d = document.querySelector('[data-pdel="' + window.__pc + '"]'); if (d) d.click(); return !!d; })()`, 1500),
    c.A(`(async () => (await P.pcList()).some(x => x.id === window.__pc) ? 'FALLO el set no se ha borrado' : 'OK set borrado')()`),
    c.J(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })); 1`, 1500),
    c.A(`(async () => (await P.pcList()).some(x => x.id === window.__pc) ? 'OK Ctrl+Z lo devuelve' : 'FALLO Ctrl+Z no lo devuelve')()`),
    c.C('pc_deshacer'),
    // Teambuilder: + de puntos sube 1 y la página no se mueve.
    c.J(`show('equipo'); 1`, 2500),
    c.J(`(() => { const v = document.querySelector('#v-equipo'); v.scrollTop = 200; window.__top = v.scrollTop; const n = document.querySelector('[data-spnum]'); window.__sp = n ? +n.value : null; const inc = document.querySelector('[data-spinc], [data-spdec]'); window.__inc = inc && inc.dataset.spinc != null; if (inc) inc.click(); return !!inc; })()`, 1200),
    c.A(`(() => { if (window.__sp == null) return 'OK (sin equipo)'; const v = document.querySelector('#v-equipo'), n = document.querySelector('[data-spnum]'); const moved = Math.abs(v.scrollTop - window.__top) > 2; return !moved && +n.value !== window.__sp ? 'OK puntos cambiados sin mover la página' : 'FALLO puntos ' + window.__sp + '→' + n.value + ' · scroll ' + window.__top + '→' + v.scrollTop; })()`),
    // Teambuilder: deshacer el cambio de puntos.
    c.J(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })); 1`, 1500),
    // Calculadora: con tu equipo y un rival sale el daño.
    c.J(`(async () => { show('calc'); await new Promise(r => setTimeout(r, 2500)); Calc.showRivals([{ ...P.blankMon('Incineroar'), item: 'Sitrus Berry', moves: ['Fake Out', 'Flare Blitz', 'Parting Shot', 'Knock Off'] }]); return 1; })()`, 3000),
    c.A(`(() => { const t = (document.querySelector('#calcPage') || {}).innerText || ''; return /\\d+(,\\d)?\\s*-\\s*\\d+(,\\d)?%|\\d+(\\.\\d)? - \\d+(\\.\\d)?%/.test(t) ? 'OK la calculadora da daño' : 'FALLO sin daño en la calculadora'; })()`),
    c.A(`(() => { const b = document.querySelector('#calcPage .sdmv[title]'); const t = b ? b.title : ''; return /·/.test(t) ? 'OK al pasar por un ataque: ' + t.split('\\n')[0] + (t.includes('\\n') ? ' + descripción' : '') : 'FALLO sin la ayuda del ataque: ' + t; })()`),
    c.C('calculadora')
  ]
};
