'use strict';
/*
 * 0.36.1: resumen del domingo. En la Semana, «📋 Resumen de la semana» escribe en la nota un resumen con los datos de esa semana.
 */
module.exports = {
  desc: 'Resumen del domingo (0.36.1)',
  steps: c => [
    c.start(''),
    c.J(`(async () => { await DB.set('sesiones', []); const k = Season.weekOf(Season.today()); window.__k = k; await (async () => { const p = (await DB.get('plan')) || {}; p.weeks = p.weeks || {}; p.weeks[k] = { ...(p.weeks[k] || {}), note: 'Lo mío', target: 3 }; await DB.set('plan', p); })(); const s = await Sess.create({ type: 'oplay', goal: 'Diez partidas', day: k, planMin: 60 }, false); await Sess.update(s.id, { state: 'done', min: { tb: 0, play: 60, serious: 0, an: 0 } }); show('inicio'); Home.state.tab = 'semana'; Home.state.week = k; Home.render(); return 1; })()`, 1800),
    c.A(`(() => { const b = document.querySelector('[data-hmwsum]'); return b && /Resumen de la semana|Week summary/.test(b.textContent) ? 'OK botón del resumen' : 'FALLO sin botón'; })()`),
    c.J(`(() => { document.querySelector('[data-hmwsum]').click(); return 1; })()`, 1500),
    c.A(`(() => { const v = document.querySelector('[data-hmw="note"]').value; return v.startsWith('Lo mío') && /📋 (Resumen de la semana|Week summary)/.test(v) && /· (Horas: 1 h de 1 h previstas|Hours: 1 h of 1 h planned)/.test(v) && /· (Sesiones: 1 hechas de 1 previstas|Sessions: 1 done of 1 planned)/.test(v) ? 'OK resumen debajo de tu nota' : 'FALLO texto: ' + v; })()`),
    c.J(`(() => { document.querySelector('[data-hmwsum]').click(); return 1; })()`, 1500),
    c.A(`(() => { const v = document.querySelector('[data-hmw="note"]').value; return (v.match(/📋/g) || []).length === 1 && v.startsWith('Lo mío') ? 'OK rehacerlo no lo duplica' : 'FALLO duplicado: ' + v; })()`),
    c.J(`new Promise(r => setTimeout(r, 900)).then(() => 1)`, 300),
    c.A(`(async () => { const p = await DB.get('plan'); const n = (p.weeks[window.__k] || {}).note || ''; return /📋/.test(n) ? 'OK se guarda en la nota' : 'FALLO no guardado: ' + n; })()`),
    c.J(`(() => { document.querySelector('[data-hmw="note"]').scrollIntoView({ block: 'center' }); return 1; })()`, 500),
    c.C('resumen_domingo'),
    c.J(`(async () => { await DB.set('sesiones', []); const p = await DB.get('plan'); delete p.weeks[window.__k]; await DB.set('plan', p); return 1; })()`, 500),
  ],
};
