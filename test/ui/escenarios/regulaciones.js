'use strict';
/* Regulaciones: una nueva en Temporada que empieza hoy pasa a ser la actual (Ajustes, Equipo, Mi PC, Calculadora y Dashboard); copiar un equipo a ella. */
const NEW = 'gen9championsvgc2027regma';
module.exports = {
  desc: 'Regulaciones enlazadas con Inicio y copiar equipos',
  steps: c => [
    c.start(),
    c.J(`(async () => { window.__mine = (await P.teams()).filter(t => t.side === 'me' && P.regOf(t) === P.regCur()).length; show('dash'); return 1; })()`, 2000),
    c.A(`(() => (document.querySelector('.dregsel') || {}).value === P.regCur() ? 'OK Dashboard en la regulación actual' : 'FALLO selector del Dashboard')()`),
    c.C('dash'),
    // Nueva regulación en Temporada, desde hoy, con su formato.
    c.J(`show('inicio'); Home.state.tab = 'temp'; Home.render(); 1`, 1500),
    c.J(`document.querySelector('[data-hm=regnew]').click(); 1`, 1200),
    c.A(`(() => (document.querySelector('#rfFormat') || {}).value === P.regId(SET.reg.id) ? 'OK formato prerrellenado' : 'FALLO formato: ' + (document.querySelector('#rfFormat') || {}).value)()`),
    c.C('dialogo'),
    c.J(`(() => { const set = (id, v) => { const e = document.querySelector(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }; set('#rfName', 'M-A'); set('#rfStart', Season.today()); set('#rfFormat', '${NEW}'); document.querySelector('[data-rf=save]').click(); return 1; })()`, 2500),
    c.A(`(() => P.regCur() === '${NEW}' && P.regId(SET.reg.id) === '${NEW}' && F.reg === '${NEW}' ? 'OK la nueva es la actual (Ajustes y Dashboard)' : 'FALLO actual ' + P.regCur() + ' · ajustes ' + SET.reg.id + ' · dash ' + F.reg)()`),
    c.J(`show('equipo'); 1`, 2000),
    c.A(`(() => document.querySelectorAll('.tbitem').length === 0 ? 'OK sin equipos en la nueva' : 'FALLO equipos en la nueva: ' + document.querySelectorAll('.tbitem').length)()`),
    c.C('equipo_nueva'),
    c.J(`show('pc'); 1`, 2000),
    c.A(`(async () => (await P.pcReg()).length === 0 ? 'OK Mi PC vacío en la nueva' : 'FALLO Mi PC en la nueva: ' + (await P.pcReg()).length)()`),
    c.C('pc_nueva'),
    c.J(`show('ajustes'); 1`, 1500),
    c.A(`(() => document.querySelector('#regToHome') && !document.querySelector('#regSel') ? 'OK Ajustes la sigue' : 'FALLO Ajustes')()`),
    // Copiar tu equipo de la anterior a la nueva desde el Teambuilder.
    c.J(`(async () => { const old = (await P.teams()).find(t => t.side === 'me' && P.regOf(t) !== '${NEW}'); window.__old = old ? old.id : ''; if (!old) return 'sin equipos'; P.setRegView(P.regOf(old)); show('equipo'); await new Promise(r => setTimeout(r, 1200)); Team.select ? Team.select(old.id) : 0; await new Promise(r => setTimeout(r, 300)); document.querySelector('#tbReg').click(); await new Promise(r => setTimeout(r, 700)); document.querySelector('#rcTo').value = '${NEW}'; document.querySelector('#rcGo').click(); return 1; })()`, 2000),
    c.A(`(async () => { if (!window.__old) return 'OK (sin equipos que copiar)'; const L = (await P.teams()).filter(t => P.regOf(t) === '${NEW}' && t.side === 'me'); const box = (await P.pcList()).filter(x => P.regOf(x) === '${NEW}'); const still = (await P.teamById(window.__old)); return L.length === 1 && box.length > 0 && still && P.regOf(still) !== '${NEW}' ? 'OK equipo copiado con ' + box.length + ' sets; el original sigue' : 'FALLO copiar: ' + L.length + ' equipos, ' + box.length + ' sets'; })()`),
    c.J(`closeModal(); P.setRegView(''); show('equipo'); 1`, 2000),
    c.C('equipo_copiado'),
    c.J(`show('calc'); 1`, 2500),
    c.A(`(() => document.querySelector('#calcPage [data-regview]') ? 'OK selector en la Calculadora' : 'FALLO sin selector en la Calculadora')()`),
    c.C('calculadora')
  ]
};
