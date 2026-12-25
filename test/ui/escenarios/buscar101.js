'use strict';
/* 1.0.1: un cálculo solo sale si tu Pokémon lleva el ataque, los cálculos llegan a su caja de Mi PC y «Buscar cálculos». */
const F = mv => `Floette-Eternal @ Floettite\\nAbility: Flower Veil\\nEVs: 16 HP / 18 SpA / 32 Spe\\nModest Nature\\n- ${mv}\\n- Protect\\n- Calm Mind\\n- Draining Kiss`;
const MB = '18+ SpA Fairy Aura Floette-Mega Moonblast vs. 0 HP / 0 SpD Garchomp: 200-240 (109.2 - 131.1%) -- guaranteed OHKO';
const DG = '18+ SpA Fairy Aura Floette-Mega Dazzling Gleam vs. 0 HP / 0 SpD Garchomp: 130-154 (71 - 84.1%) -- guaranteed 2HKO';
const DEF = '32+ Atk Sneasler Dire Claw vs. 16 HP / 0 Def Floette-Mega: 160-190 (96.9 - 115.1%) -- 81.3% chance to OHKO';
const wait = ms => `await new Promise(r => setTimeout(r, ${ms}));`;
module.exports = {
  desc: 'Cálculos por ataque, Mi PC al día y Buscar cálculos (1.0.1)',
  steps: c => [
    c.start(''),
    c.J(`(async () => { window.__eq = await P.teams(); window.__pc = await P.pcList(); const reg = P.regCur(), mk = (id, x) => ({ id, name: id, side: 'me', notes: '', reg, text: x, up: 1 }); await DB.set('pc', []); await DB.set('equipos', [mk('conMB', '${F('Moonblast')}'), mk('sinMB', '${F('Dazzling Gleam')}')]); show('pc'); return 1; })()`, 1500),
    // Pegar en el Teambuilder del equipo sin Moonblast: va a su caja y no a la del otro equipo.
    c.J(`(() => { show('equipo'); return 1; })()`, 1500),
    c.J(`(() => { document.querySelector('[data-tsel="sinMB"]').click(); return 1; })()`, 1500),
    c.J(`(() => { document.querySelector('.tbovc[data-tslot="0"]').click(); return 1; })()`, 2000),
    c.J(`(() => { document.querySelector('#mtcPaste').value = '${MB}\\n${DG}\\n${DEF}'; document.querySelector('[data-mtcpaste]').click(); return 1; })()`, 2000),
    c.A(`(async () => { const L = await P.pcList(), n = id => (L.find(x => String(x.auto).startsWith(id + '|')).calcs || []).length, r = [...document.querySelectorAll('#tbCalcs .mtcrow')].map(x => x.textContent).join('|'), m = document.querySelector('.mtcbmsg').textContent; return n('conMB') === 0 && n('sinMB') === 3 && !/Moonblast/.test(r) && /Dazzling/.test(r) && /Dire Claw/.test(r) && /1 (no cuadra|does not)/.test(m) ? 'OK en su caja y sin Moonblast: ' + m : 'FALLO pegar: ' + [n('conMB'), n('sinMB'), m, r]; })()`),
    c.C('teambuilder'),
    // En Mi PC, el del otro equipo enseña el que recibe (guardado en sinMB) y no el Dazzling Gleam.
    c.J(`(async () => { show('pc'); ${wait(900)} const x = (await P.pcList()).find(y => String(y.auto).startsWith('conMB|')); document.querySelector('[data-psel="' + x.id + '"]').click(); return 1; })()`, 1200),
    c.A(`(() => { const L = [...document.querySelectorAll('.pcdetail .pccalc')].map(x => x.textContent); return L.length === 2 && /Moonblast/.test(L[0]) && /Dire Claw/.test(L[1]) && L.every(x => /↔/.test(x) && /sinMB/.test(x)) ? 'OK sale en Mi PC, con de quién es' : 'FALLO Mi PC: ' + JSON.stringify(L); })()`),
    c.C('mipc_antes'),
    c.J(`(() => { document.querySelector('[data-pcfind]').click(); return 1; })()`, 1500),
    c.A(`(async () => { const x = (await P.pcList()).find(y => String(y.auto).startsWith('conMB|')), t = (x.calcs || []).map(z => z.t), m = document.querySelector('.pcfmsg').textContent; return t.length === 2 && /Moonblast/.test(t.join()) && !/Dazzling/.test(t.join()) && !document.querySelector('.pcdetail .mtcfrom') && /^2 /.test(m) ? 'OK buscados: ' + m : 'FALLO buscar: ' + JSON.stringify([t, m]); })()`),
    c.C('mipc_buscados'),
    c.J(`(() => { document.querySelector('[data-pcfind]').click(); return 1; })()`, 1000),
    c.A(`(() => /Nada nuevo|Nothing new/.test(document.querySelector('.pcfmsg').textContent) ? 'OK sin repetir' : 'FALLO repetidos')()`),
    // Cambiar el set del equipo: Mi PC se pone al día sin reiniciar y conserva los cálculos aunque cambie la forma del nombre.
    c.A(`(async () => { const t = await P.teamById('conMB'); await P.saveTeam({ ...t, text: '${F('Light of Ruin')}'.replace('Floette-Eternal', 'Floette-Mega') }); show('inicio'); show('pc'); ${wait(1200)} const L = (await P.pcList()).filter(y => String(y.auto).startsWith('conMB|')); return L.length === 1 && /Light of Ruin/.test(L[0].text) && L[0].calcs.length === 2 && /pcmiss/.test(document.querySelector('.pcdetail').innerHTML) ? 'OK al día' : 'FALLO al día: ' + JSON.stringify(L.map(x => [x.auto, x.text, (x.calcs || []).length])); })()`),
    // Quitar en el Teambuilder: no reaparece el mismo de otro equipo.
    c.J(`(async () => { show('equipo'); ${wait(1200)} document.querySelector('[data-tsel="sinMB"]').click(); ${wait(1200)} document.querySelector('.tbovc[data-tslot="0"]').click(); ${wait(1200)} [...document.querySelectorAll('#tbCalcs .mtcrow')].find(x => /Dire Claw/.test(x.textContent)).querySelector('[data-mtcdel]').click(); return 1; })()`, 1500),
    c.A(`(() => !/Dire Claw/.test(document.querySelector('#tbCalcs').textContent) ? 'OK quitado del todo' : 'FALLO reaparece')()`),
    // Desde la Calculadora: va solo al set que cuadra; con otros puntos, crea un set nuevo.
    c.A(`(async () => { const t = await P.teamById('sinMB'), m = P.parseTeam(t.text).sets[0]; const go = async sp => { await Calc.fromCalc({ t: '${DG}', k: 'off', mine: { ...m, sp }, teamId: '' }); show('calc'); ${wait(1500)} document.querySelector('#v-calc [data-sdkeep="me"]').click(); ${wait(900)} }; const n0 = (await P.pcList()).length; await go(m.sp); const L1 = await P.pcList(), a = L1.filter(x => (x.calcs || []).some(c => /Dazzling Gleam vs. 0 HP .* Garchomp/.test(c.t) && c.at > Date.now() - 5000)); Calc.load('me', { ...m, sp: [32, 0, 0, 2, 0, 32], src: 'pc' }); show('calc'); ${wait(1500)} document.querySelector('#v-calc [data-sdkeep="me"]').click(); ${wait(900)} const L2 = await P.pcList(), f = L2.find(x => !L1.some(y => y.id === x.id)); return L1.length === n0 && a.length === 1 && /^sinMB/.test(a[0].auto) && L2.length === n0 + 1 && f.calcs.length === 1 && P.calcFits(f.calcs[0], P.parseSet(f.text)) ? 'OK de la Calculadora a su set' : 'FALLO calculadora: ' + JSON.stringify([n0, L1.length, L2.length, a.map(x => x.auto), f]); })()`),
    // Con los datos de verdad (copia): lo que pone el botón cuadra siempre.
    c.J(`(async () => { await DB.set('equipos', window.__eq); await DB.set('pc', window.__pc); return 1; })()`, 800),
    c.A(`(async () => { const PC = await P.pcList(), t0 = performance.now(), r = P.findCalcs(PC), ms = Math.round(performance.now() - t0); let bad = 0; for (const x of r.list) if (r.by[x.id]) { const m = P.parseSet(x.text); for (const y of x.calcs.slice(-r.by[x.id])) if (!P.calcFits(y, m)) bad++; } const hid = PC.filter(x => (x.side || 'me') === 'me').map(x => { const m = P.parseSet(x.text); return (x.calcs || []).filter(y => !P.calcFits(y, m)).map(y => x.box + '/' + m.species + ': ' + y.t.slice(0, 80) + ' [' + m.moves.join(',') + '|' + m.sp.join('/') + '|' + m.item + ']'); }).flat(); return (bad ? 'FALLO ' : 'OK ') + r.added + ' en ' + r.sets + ' sets, ' + ms + ' ms, mal ' + bad + '; ocultos ' + hid.length + ' ## ' + hid.join(' ## '); })()`),
    c.J(`(() => { show('pc'); return 1; })()`, 1000),
    c.C('mipc_real')
  ]
};
