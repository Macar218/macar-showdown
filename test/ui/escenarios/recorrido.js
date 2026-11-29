'use strict';
/* Recorrido: todas las pantallas y pestañas de la app, el tutorial y la otra ventana. Sin errores ni nada que se salga. */
const view = (c, v, tag, wait = 2000) => [c.J(`show('${v}'); 1`, wait), c.C(tag || v)];
const click = (c, sel, tag, wait = 1500) => [c.J(`(() => { const b = document.querySelector(${JSON.stringify(sel)}); if (b) b.click(); return !!b; })()`, wait), c.C(tag)];
module.exports = {
  desc: 'Todas las pantallas y pestañas',
  steps: c => [
    c.start("localStorage.removeItem('msHomeTab');"),
    c.A(`(() => { const v = document.querySelector('#appVer'); return v && /^v\\d+\\.\\d+\\.\\d+/.test(v.textContent) && v.offsetParent ? 'OK versión a la vista: ' + v.textContent : 'FALLO versión: ' + (v && v.textContent); })()`),
    // Inicio y sus pestañas.
    ...['hoy', 'semana', 'cal', 'temp', 'torneos'].flatMap(k => [c.J(`show('inicio'); Home.state.tab = '${k}'; Home.render(); 1`, 1500), c.C(`inicio_${k}`)]),
    // Jugar.
    ...view(c, 'jugar', 'jugar', 4000),
    // Dashboard y sus pestañas.
    c.J(`F.scope = 'all'; show('dash'); 1`, 2000),
    ...['res', 'games', 'riv', 'team', 'hab'].flatMap(k => click(c, `[data-dtab=${k}]`, `dash_${k}`, 2000)),
    // Equipo y sus 6 pestañas.
    ...['miequipo', 'equipo', 'mu', 'estudio', 'opt', 'doc'].flatMap(v => view(c, v, `equipo_${v}`, 2500)),
    // Mi PC: sets y Team Box.
    ...view(c, 'pc', 'pc_sets'),
    ...click(c, '[data-ptab=teams]', 'pc_teambox'),
    // Calculadora: Daño, Multicalc y Árbol.
    ...view(c, 'calc', 'calc_dano', 2500),
    ...click(c, '#calcPage [data-ctab=multi]', 'calc_multi', 2000),
    ...click(c, '#calcPage [data-ctab=tree]', 'calc_arbol', 2000),
    c.J(`(() => { const b = document.querySelector('#calcPage [data-ctab=dmg]'); if (b) b.click(); return 1; })()`, 1000),
    // Macar Dex y Ajustes.
    ...view(c, 'dex', 'dex', 3000),
    ...view(c, 'ajustes', 'ajustes'),
    // Tutorial entero (14 pasos).
    c.J(`(() => { const b = document.querySelector('[data-tourstart]'); if (b) b.click(); return !!b; })()`, 1500),
    ...Array.from({ length: 14 }, (_, i) => c.J(`(() => { const b = document.querySelector('[data-tour=next]'); if (b) b.click(); return !!b; })()`, 900)),
    c.A(`(() => !document.querySelector('.tourcard') || !document.querySelector('.tourcard').offsetParent ? 'OK tutorial completo' : 'FALLO el tutorial no se cierra al final')()`),
    c.J(`(() => { const b = document.querySelector('[data-tour=end]'); if (b) b.click(); return 1; })()`, 800),
    // La otra ventana.
    { js: `location.href = location.pathname + '?w=2&view=dash'; 1`, wait: 9000 },
    c.C('otra_dash'),
    ...['inicio', 'equipo', 'pc', 'calc'].flatMap(v => view(c, v, `otra_${v}`, 2500))
  ]
};
