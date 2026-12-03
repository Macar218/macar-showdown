'use strict';
/* Partidas: los motivos en la ventana del Bo3 se guardan y las marcas van en columnas fijas en todas las filas. */
module.exports = {
  desc: 'Bo3 con motivos y filas de Partidas alineadas',
  steps: c => [
    c.start(),
    // Al acabar una partida tuya sale sola su ventana (la del Bo3 con las que lleva); una vez por partida.
    c.J(`(async () => { const s = M.filter(x => x.me && x.result).sort((a, b) => b.endedAt - a.endedAt)[0]; window.__last = s || null; if (!s) return 0; localStorage.setItem('msMarkAsked', '[]'); closeModal(); await askMarks(s); return 1; })()`, 1500),
    c.A(`(() => { if (!window.__last) return 'OK (sin partidas)'; const k = document.querySelector('#modalBox .mkask b'); return !$('#modal').classList.contains('hide') && k ? 'OK sale al acabar: ' + k.textContent : 'FALLO no sale la ventana al acabar'; })()`),
    c.J(`(async () => { closeModal(); if (window.__last) await askMarks(window.__last); return 1; })()`, 800),
    c.A(`(() => { if (!window.__last) return 'OK (sin partidas)'; return $('#modal').classList.contains('hide') ? 'OK solo una vez' : 'FALLO sale otra vez'; })()`),
    // Si acaba con otra ventana abierta, no la tapa: sale al cerrarla.
    c.J(`(async () => { if (!window.__last) return 0; localStorage.setItem('msMarkAsked', '[]'); await P.openInfo('Garchomp'); await askMarks(window.__last); window.__info = !!document.querySelector('#dxQ'); closeModal(); return 1; })()`, 1500),
    c.A(`(() => { if (!window.__last) return 'OK (sin partidas)'; return window.__info && !$('#modal').classList.contains('hide') && document.querySelector('#modalBox .mkask') ? 'OK sale al cerrar la otra ventana' : 'FALLO no sale después: ' + window.__info; })()`),
    c.J(`(() => { closeModal(); return 1; })()`, 300),
    // Un Bo3 tuyo (si no hay, una partida suelta) con sus motivos.
    c.J(`(async () => { const g = groupBo3(M.filter(x => x.me)).find(g => g.games.length >= 2) || groupBo3(M.filter(x => x.me))[0]; window.__ids = g ? g.games.map(x => x.id) : []; if (g) await openSet(window.__ids); return window.__ids.length; })()`, 2000),
    c.A(`(() => { if (!window.__ids.length) return 'OK (sin partidas)'; const n = document.querySelectorAll('#modalBox .rwhy').length; return n === window.__ids.length ? 'OK motivos en cada partida (' + n + ')' : 'FALLO bloques de motivos: ' + n; })()`),
    // Motivos más sencillos: en una derrota lo mal hecho, en una victoria lo bien hecho; el resto con «+ Más».
    c.A(`(() => { const r = document.querySelector('#modalBox .rwhy'); if (!r) return 'OK (sin partidas)'; const first = r.querySelector('[data-rwk]').dataset.rwk, res = r.dataset.rwres; return (res === 'win' ? first === 'gplay' : first === 'play') ? 'OK primero ' + first + ' (' + res + ')' : 'FALLO el primero es ' + first + ' (' + res + ')'; })()`),
    c.J(`(() => { const m = document.querySelector('#modalBox .rwhy [data-rwmore]'); if (m) m.click(); return !!m; })()`, 500),
    c.A(`(() => { const r = document.querySelector('#modalBox .rwhy'); if (!r) return 'OK (sin partidas)'; return r.querySelector('[data-rwk=macro]') && r.querySelector('[data-rwk=gteam]') && !r.querySelector('[data-rwmore]') ? 'OK con «+ Más» salen todos' : 'FALLO «+ Más» no abre el resto'; })()`),
    c.J(`(() => { const r = document.querySelector('#modalBox .rwhy'); if (!r) return 0; window.__rid = r.dataset.rwid; window.__had = (r.querySelector('[data-rwk=macro]').classList.contains('on')); r.querySelector('[data-rwk=macro]').click(); return 1; })()`, 1500),
    c.A(`(async () => { if (!window.__rid) return 'OK (sin partidas)'; const g = await api.get(window.__rid); const has = !!(g.review && (g.review.why || []).includes('macro')); return has !== window.__had ? 'OK motivo guardado' : 'FALLO el motivo no se ha guardado'; })()`),
    // Lo que marques en el visor sale en la ventana sin cerrarla.
    c.J(`(async () => { if (!window.__rid) return 0; const x = M.find(y => y.id === window.__rid); const r = { why: [...new Set([...((x.review || {}).why || []), 'luck'])], lesson: (x.review || {}).lesson || '' }; await api.setReview(x.id, r); x.review = r; document.dispatchEvent(new CustomEvent('ms:match', { detail: { id: x.id } })); return 1; })()`, 600),
    c.A(`(() => { if (!window.__rid) return 'OK (sin partidas)'; const b = document.querySelector('#modalBox .rwhy[data-rwid="' + window.__rid + '"] [data-rwk=luck]'); return b && b.classList.contains('on') ? 'OK la ventana se actualiza sola' : 'FALLO la ventana no se actualiza'; })()`),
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
    c.C('partidas'),
    // La barra de estado: «🔍 Por analizar» deja solo esas (filas en amarillo) y «Todas» lo quita.
    c.J(`(() => { const b = document.querySelector('[data-dgst=analyze]'); window.__np = b ? +b.querySelector('b').textContent : -1; if (b) b.click(); return 1; })()`, 1200),
    c.A(`(() => { const rows = [...document.querySelectorAll('.dmatch')]; if (!window.__np) return 'OK (ninguna por analizar)'; return rows.length && rows.every(r => r.classList.contains('mk-pend')) && document.querySelector('[data-dgst=analyze]').classList.contains('on') ? 'OK solo las por analizar (' + rows.length + ' filas, ' + window.__np + ' partidas)' : 'FALLO filtro por analizar: ' + rows.length + ' filas'; })()`),
    c.C('partidas_por_analizar'),
    c.J(`(() => { document.querySelector('[data-dgst=""]').click(); return 1; })()`, 1000),
    c.A(`(() => !Stats.fList(F.mark).length ? 'OK «Todas» quita el filtro' : 'FALLO sigue el filtro')()`),
    // Ventana del set: las marcas grandes.
    c.J(`(async () => { const g = groupBo3(M.filter(x => x.me))[0]; if (g) await openSet(g.games.map(x => x.id)); return 1; })()`, 1500),
    c.A(`(() => { const b = document.querySelector('#modalBox .mka2'); if (!b) return 'OK (sin partidas)'; return b.getBoundingClientRect().height >= 38 ? 'OK marcas grandes en la ventana' : 'FALLO marcas pequeñas'; })()`),
    c.C('set_marcas'),
    c.J('closeModal(); 1', 400)
  ]
};
