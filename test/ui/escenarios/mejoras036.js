'use strict';
/*
 * 0.36: hora de la sesión con aviso, y 🧮 en los cálculos que no cuadran (rehacerlos con el set de ahora).
 */
module.exports = {
  desc: 'Hora y aviso de sesión, rehacer cálculos (0.36)',
  steps: c => [
    c.start(''),
    // 1) Una sesión de hoy con hora (hace un minuto): se ve la hora y sale el aviso una sola vez.
    c.J(`(async () => { await DB.set('sesiones', []); localStorage.removeItem('msSessAviso'); const n = new Date(Date.now() - 60000), hm = String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0'); window.__hm = hm; const s = await Sess.create({ type: 'play', goal: 'Con hora', day: Season.today(), planMin: 60 }, false); await Sess.update(s.id, { time: hm }); window.__s = s.id; show('inicio'); Home.state.tab = 'semana'; Home.state.week = Season.weekOf(Season.today()); Home.render(); return 1; })()`, 1500),
    c.A(`(() => { const h = document.querySelector('.hmbday.today .hmbhr'); return h && h.textContent === window.__hm ? 'OK la hora sale en la Semana' : 'FALLO sin hora en la Semana'; })()`),
    c.J(`(async () => { await Home.sessDialog(window.__s); return 1; })()`, 900),
    c.A(`(() => { const t = document.querySelector('#sfTime'); return t && t.value === window.__hm ? 'OK campo Hora en la ventana' : 'FALLO campo Hora: ' + (t && t.value); })()`),
    c.J(`(() => { const t = document.querySelector('#sfTime'); t.value = '09:30'; document.querySelector('[data-sf=save]').click(); return 1; })()`, 1200),
    c.A(`(async () => { const s = (await Sess.list()).find(x => x.id === window.__s); return s.time === '09:30' ? 'OK la hora se guarda' : 'FALLO hora guardada: ' + s.time; })()`),
    c.J(`(async () => { await Sess.update(window.__s, { time: window.__hm }); await window.__sessAviso(); return 1; })()`, 800),
    c.A(`(() => { const S = JSON.parse(localStorage.getItem('msSessAviso') || '{}'), t = document.querySelector('#undoToast'); return Object.keys(S).some(k => k.startsWith(window.__s)) && t && /sesión|session/.test(t.textContent) ? 'OK aviso de la sesión' : 'FALLO sin aviso: ' + JSON.stringify(S); })()`),
    c.J(`(async () => { document.querySelector('#undoToast').textContent = ''; await window.__sessAviso(); return 1; })()`, 600),
    c.A(`(() => document.querySelector('#undoToast').textContent === '' ? 'OK no avisa dos veces' : 'FALLO avisa otra vez')()`),
    c.J(`(async () => { await DB.set('sesiones', []); localStorage.removeItem('msSessAviso'); return 1; })()`, 500),
    // 2) Un cálculo que no cuadra (otro objeto): en «no cuadran» lleva 🧮 y abre la Calculadora con tu set de ahora.
    c.J(`(async () => { const t = await P.saveTeam({ name: 'Prueba 0.36', side: 'me', text: 'Garchomp @ Life Orb\\nAbility: Rough Skin\\nEVs: 2 HP / 32 Atk / 32 Spe\\nJolly Nature\\n- Earthquake\\n- Dragon Claw' }); window.__t = t.id; const L = await P.pcList(); await DB.set('pc', [...L, { id: 'p036', side: 'me', name: '', notes: '', text: 'Garchomp @ Choice Band\\nAbility: Rough Skin\\nEVs: 2 HP / 32 Atk / 32 Spe\\nJolly Nature\\n- Earthquake', reg: P.regCur(), auto: t.id + '|garchomp', calcs: [{ t: '32+ Atk Choice Band Garchomp Earthquake vs. 0 HP / 0 Def Incineroar: 90-106 (44 - 52%) -- guaranteed 3HKO', k: 'off' }] }]); Team.select(t.id, 0); show('equipo'); return 1; })()`, 2500),
    c.A(`(() => { const b = document.querySelector('#tbCalcs .mtcmiss [data-calcgo]'); return b && b.dataset.calcgo.split('|').length === 4 ? 'OK 🧮 en los que no cuadran' : 'FALLO sin botón en no cuadran'; })()`),
    c.J(`(() => { document.querySelector('#tbCalcs .mtcmiss details, #tbCalcs details.mtcmiss') && (document.querySelector('#tbCalcs details.mtcmiss').open = true); return 1; })()`, 400),
    c.C('no_cuadran_rehacer'),
    c.J(`(() => { document.querySelector('#tbCalcs .mtcmiss [data-calcgo]').click(); return 1; })()`, 3000),
    c.A(`(() => { const st = CalcStudy.state(), me = (st.me || [])[st.S.selMe] || {}; return document.querySelector('#v-calc.on') && me.species === 'Garchomp' && me.item === 'Life Orb' ? 'OK abre la Calculadora con el set de ahora (Life Orb)' : 'FALLO en la Calculadora: ' + JSON.stringify([me.species, me.item]); })()`),
    c.C('rehacer_calculadora'),
    c.J(`(async () => { await DB.set('pc', (await P.pcList()).filter(x => x.id !== 'p036')); await DB.set('equipos', (await P.teams()).filter(x => x.id !== window.__t)); return 1; })()`, 500),
  ],
};
