'use strict';
/* Dashboard: la evolución de tus errores por semana (Hábitos) y victorias por arquetipo rival (Rivales). */
module.exports = {
  desc: 'Evolución de errores y arquetipos',
  steps: c => [
    c.start(),
    // Motivos en algunas partidas recientes para que haya datos.
    c.J(`(async () => { const L = M.filter(x => x.me).sort((a, b) => b.endedAt - a.endedAt).slice(0, 6); const W = [['macro', 'predict'], ['macro'], ['detail'], ['gplay'], ['macro', 'luck'], ['predict']];
      for (let i = 0; i < L.length; i++) { const r = { why: W[i], lesson: '' }; L[i].review = r; await api.setReview(L[i].id, r); }
      F.scope = 'all'; F.reg = 'all'; show('dash'); return L.length; })()`, 2500),
    c.J(`document.querySelector('[data-dtab=hab]').click(); 1`, 2000),
    c.A(`(() => { if (!M.some(x => x.me)) return 'OK (sin partidas)'; const g = document.querySelector('.dtrend .dtrg'); return g && g.querySelectorAll('.dtrl').length >= 1 ? 'OK evolución de errores (' + g.querySelectorAll('.dtrl').length + ' errores)' : 'FALLO sin evolución de errores'; })()`),
    c.J(`(() => { const t = document.querySelector('.dtrend'); if (t) t.scrollIntoView(); return 1; })()`, 500),
    c.C('habitos'),
    c.J(`document.querySelector('[data-dtab=riv]').click(); 1`, 3000),
    c.A(`(() => { if (!M.some(x => x.me)) return 'OK (sin partidas)'; const n = document.querySelectorAll('.darchrow').length; return n ? 'OK arquetipos (' + n + ')' : 'FALLO sin arquetipos'; })()`),
    c.C('rivales'),
    // Tus tendencias (Tu equipo): las partidas de antes se releen con el lector nuevo y sale el índice.
    c.J(`document.querySelector('[data-dtab=team]').click(); 1`, 3000),
    c.A(`(() => { const all = M.filter(x => x.me && x.result), con = all.filter(x => Array.isArray(Stats.mine(x).act)); if (!all.length) return 'OK (sin partidas)'; if (con.length < all.length) return 'FALLO ' + (all.length - con.length) + ' partidas sin leer de nuevo'; const i = document.querySelector('.tndidx b'), rows = document.querySelectorAll('.tndrow, .tndt1').length; return i && rows ? 'OK tendencias: índice ' + i.textContent + ', ' + rows + ' filas, ' + con.length + ' partidas' : 'FALLO sin tendencias'; })()`),
    c.J(`(() => { const t = document.querySelector('.tndtop'); if (t) t.scrollIntoView(); return 1; })()`, 600),
    c.C('tendencias'),
    c.J(`(() => { const t = document.querySelector('.tndgrid'); if (t) t.scrollIntoView(); return 1; })()`, 600),
    c.C('tendencias2')
  ]
};
