'use strict';
/* Añadir un torneo (desde Torneos y desde el Calendario con «Lo voy a jugar»): la app no se queda bloqueada. Solo a mano. */
module.exports = {
  desc: 'Añadir un torneo',
  steps: c => [
    c.start(),
    c.J(`show('inicio'); Home.state.tab = 'torneos'; Home.render(); 1`, 1500),
    c.J(`(() => { const b = document.querySelector('[data-hm=tnew]'); if (b) b.click(); return !!b; })()`, 1500),
    c.J(`(() => { document.querySelector('#tfName').value = 'Regional de prueba'; document.querySelector('#tfDate').value = '2026-12-12'; const t = document.querySelector('#tfTier'); t.value = 'regional'; t.dispatchEvent(new Event('change', { bubbles: true })); document.querySelector('#tfPlace').value = '20'; document.querySelector('#tfPlayers').value = '300'; document.querySelector('#tfPlace').dispatchEvent(new Event('input', { bubbles: true })); return 1; })()`, 800),
    c.C('torneo_form'),
    c.J(`(() => { const t0 = Date.now(); document.querySelector('[data-tf=save]').click(); window.__t0 = t0; return 1; })()`, 3000),
    c.A(`(() => { const open = !document.querySelector('#modal').classList.contains('hide'); return open ? 'FALLO la ventana sigue abierta' : 'OK guardado y cerrado en ' + (Date.now() - window.__t0) + ' ms'; })()`),
    c.C('torneo_guardado'),
    c.J(`Home.state.tab = 'cal'; Home.state.month = '2026-11'; Home.state.day = '2026-11-28'; Home.render(); 1`, 1500),
    c.J(`(() => { const b = document.querySelector('[data-hm=offadd]'); if (b) b.click(); return !!b; })()`, 1500),
    c.J(`(() => { const b = document.querySelector('[data-tf=save]'); if (b) b.click(); return !!b; })()`, 3000),
    c.A(`(() => !document.querySelector('#modal').classList.contains('hide') ? 'FALLO la ventana sigue abierta (calendario)' : 'OK guardado desde el Calendario')()`),
    c.J(`Home.state.tab = 'semana'; Home.state.week = '2026-11-23'; Home.render(); 1`, 1500),
    c.J(`Home.state.tab = 'torneos'; Home.render(); 1`, 1500),
    c.C('torneos_lista'),
    c.A(`(() => 'OK la app responde: ' + document.querySelectorAll('#v-inicio .hmtour, #v-inicio tr').length)()`)
  ]
};
