'use strict';
/* A mano: el resumen del domingo con la semana de tu última partida (copia de tus datos). Escribe el texto en la consola. */
module.exports = {
  desc: 'Resumen del domingo con datos reales',
  steps: c => [
    c.start(''),
    c.J(`(async () => { const ms = M.filter(x => x.me && x.endedAt).sort((a, b) => b.endedAt - a.endedAt); const t = new Date(ms[0].endedAt), d = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); await P.dex(); show('inicio'); Home.state.tab = 'semana'; Home.state.week = Season.weekOf(d); Home.render(); return 1; })()`, 2000),
    c.J(`(() => { document.querySelector('[data-hmwsum]').click(); return 1; })()`, 2000),
    c.A(`(() => { const v = document.querySelector('[data-hmw="note"]').value; console.log('RESUMEN ' + v); return /· Partidas: \\d+/.test(v) ? 'OK con partidas' : 'FALLO ' + v; })()`),
    c.C('resumen_real'),
  ],
};
