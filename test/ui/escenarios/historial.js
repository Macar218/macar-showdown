'use strict';
/* 0.36.2: historial de versiones (Ajustes, la versión del menú y el aviso de novedades tras actualizar). */
module.exports = {
  desc: 'Historial de versiones (0.36.2)',
  steps: c => [
    c.start(''),
    c.J(`(() => { localStorage.removeItem('msNavMini'); document.body.classList.remove('navmini'); return 1; })()`, 300),
    c.J(`(() => { show('ajustes'); return 1; })()`, 1200),
    c.J(`(() => { document.querySelector('#v-ajustes [data-chlopen]').click(); return 1; })()`, 1000),
    c.A(`(() => { const n = document.querySelectorAll('#modalBox details.chlver').length, cur = document.querySelector('#modalBox details.chlcur'); return n >= 80 && cur && cur.open && cur.dataset.chlv === SET.version ? 'OK ' + n + ' versiones, la tuya marcada' : 'FALLO historial: ' + n; })()`),
    c.C('historial'),
    c.J(`(() => { document.querySelector('#modalBox [data-chlk="del"]').click(); return 1; })()`, 600),
    c.A(`(() => { const li = [...document.querySelectorAll('#modalBox .chlul li')]; return li.length && li.every(x => x.classList.contains('k-del')) ? 'OK filtro Quitado (' + li.length + ')' : 'FALLO filtro'; })()`),
    c.J(`(() => { document.querySelector('#modalBox [data-chlk=""]').click(); const q = document.querySelector('#chlQ'); q.value = 'Bo3'; q.dispatchEvent(new Event('input', { bubbles: true })); return 1; })()`, 600),
    c.A(`(() => { const li = [...document.querySelectorAll('#modalBox .chlul li')]; return li.length && li.every(x => /bo3/i.test(x.textContent)) && document.activeElement && document.activeElement.id === 'chlQ' ? 'OK buscar (' + li.length + ')' : 'FALLO buscar'; })()`),
    c.C('historial_buscar'),
    c.J(`(() => { $('#mClose').click(); $('#appVer').click(); return 1; })()`, 800),
    c.A(`(() => !document.querySelector('#modal').classList.contains('hide') && document.querySelector('#chlBody') ? 'OK la versión del menú lo abre' : 'FALLO versión del menú')()`),
    c.J(`(() => { $('#mClose').click(); localStorage.setItem('msLastVer', '0.0.1'); Hist.afterUpdate(); return 1; })()`, 600),
    c.A(`(() => { const b = document.querySelector('#undoToast.on [data-chlopen]'); return b && b.dataset.chlopen === SET.version ? 'OK aviso de novedades' : 'FALLO sin aviso'; })()`),
    c.J(`(() => { document.querySelector('#undoToast [data-chlopen]').click(); return 1; })()`, 800),
    c.A(`(() => { const o = [...document.querySelectorAll('#modalBox details.chlver[open]')].map(d => d.dataset.chlv); return o.length === 1 && o[0] === SET.version ? 'OK Novedades abre solo tu versión' : 'FALLO abiertas: ' + o; })()`),
    c.J(`(() => { Hist.afterUpdate(); return 1; })()`, 300),
    c.J(`(() => { $('#mClose').click(); return 1; })()`, 300),
    // Pulsar la versión no pliega el menú (antes contaba como clic en una zona vacía del menú).
    c.A(`(() => !document.body.classList.contains('navmini') ? 'OK el menú sigue abierto' : 'FALLO el menú se plegó')()`),
  ],
};
