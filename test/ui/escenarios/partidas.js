'use strict';
/* Partidas: los motivos en la ventana del Bo3 se guardan y las marcas van en columnas fijas en todas las filas. */
module.exports = {
  desc: 'Bo3 con motivos y filas de Partidas alineadas',
  steps: c => [
    c.start(),
    // Un Bo3 tuyo (si no hay, una partida suelta) con sus motivos.
    c.J(`(async () => { const g = groupBo3(M.filter(x => x.me)).find(g => g.games.length >= 2) || groupBo3(M.filter(x => x.me))[0]; window.__ids = g ? g.games.map(x => x.id) : []; if (g) await openSet(window.__ids); return window.__ids.length; })()`, 2000),
    c.A(`(() => { if (!window.__ids.length) return 'OK (sin partidas)'; const n = document.querySelectorAll('#modalBox .rwhy').length; return n === window.__ids.length ? 'OK motivos en cada partida (' + n + ')' : 'FALLO bloques de motivos: ' + n; })()`),
    c.J(`(() => { const r = document.querySelector('#modalBox .rwhy'); if (!r) return 0; window.__rid = r.dataset.rwid; window.__had = (r.querySelector('[data-rwk=macro]').classList.contains('on')); r.querySelector('[data-rwk=macro]').click(); return 1; })()`, 1500),
    c.A(`(async () => { if (!window.__rid) return 'OK (sin partidas)'; const g = await api.get(window.__rid); const has = !!(g.review && (g.review.why || []).includes('macro')); return has !== window.__had ? 'OK motivo guardado' : 'FALLO el motivo no se ha guardado'; })()`),
    c.J(`(() => { const r = document.querySelector('#modalBox .rwhy'); if (r) r.scrollIntoView(); return 1; })()`, 400),
    c.C('bo3'),
    // Marcas variadas en las últimas partidas y la lista de Partidas.
    c.J(`(async () => { closeModal(); const L = M.filter(x => x.me).sort((a, b) => b.endedAt - a.endedAt).slice(0, 8);
      const K = [{ r: 'good', a: 'done' }, { r: 'bad', a: true }, { r: 'meh' }, { a: true }, { r: 'good' }, { a: 'done' }, { r: 'bad', a: 'done' }, null];
      for (let i = 0; i < L.length; i++) { L[i].mark = K[i]; await api.setMark(L[i].id, K[i]); }
      F.scope = 'all'; F.reg = 'all'; show('dash'); return L.length; })()`, 2500),
    c.J(`document.querySelector('[data-dtab=games]').click(); 1`, 2000),
    // Mismas columnas en todas las filas (salvo en pantallas estrechas, donde las marcas van debajo).
    c.A(`(() => { const rows = [...document.querySelectorAll('.dmatch')].slice(0, 10).filter(r => r.querySelector('.mkcol').children.length); if (!rows.length) return 'OK (sin partidas)'; const xs = rows.map(r => Math.round(r.querySelector('.mkcol').getBoundingClientRect().left)); return new Set(xs).size === 1 ? 'OK marcas en la misma columna (' + rows.length + ' filas)' : 'FALLO columnas distintas: ' + xs.join(' '); })()`),
    c.A(`(() => { const g = [...document.querySelectorAll('.mkg2')]; if (!g.length) return 'OK (sin marcas)'; const first = g.map(x => (x.querySelector('.mki.an') ? 'an' : '?')); return first.every(x => x === 'an') ? 'OK el análisis va primero' : 'FALLO orden de las marcas'; })()`),
    c.J(`(() => { const d = document.querySelector('.dsec.dday'); if (d) d.scrollIntoView(); return 1; })()`, 500),
    c.C('partidas')
  ]
};
