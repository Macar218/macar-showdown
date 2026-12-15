'use strict';
/* 0.36.7: poner y quitar Pokémon en la Calculadora desde la propia página, y ataques de área con 1 o 2 objetivos. */
const V = `document.querySelector('#v-calc')`;
const clic = sel => `(() => { const b = ${V}.querySelector(${JSON.stringify(sel)}); if (!b) return 'FALLO no está ' + ${JSON.stringify(sel)}; b.click(); return 1; })()`;
const st = `CalcStudy.state()`;
const busca = t => `(() => { const i = ${V}.querySelector('#cpkQ'); i.value = '${t}'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); return 1; })()`;
module.exports = {
  desc: 'Calculadora: selector de Pokémon en la página y objetivos de los ataques de área (0.36.7)',
  steps: c => [
    c.start(''),
    c.J(`(() => { show('calc'); return 1; })()`, 2500),
    c.J(`(() => { const b = ${V}.querySelector('[data-cmode=team]'); if (b) b.click(); return 1; })()`, 900), c.J(`(() => { const b = ${V}.querySelector('[data-cteamsave=undo]'); if (b) b.click(); return 1; })()`, 900), // el perfil de pruebas recuerda cómo quedó
    // Los números, contra el motor: con 2 objetivos ×0,75; con 1, el daño entero.
    c.A(`(() => { const g = { ...P.blankMon('Garchomp'), nature: 'Jolly', sp: [0, 32, 0, 0, 0, 32], item: '', ability: 'Rough Skin' }, i = { ...P.blankMon('Incineroar'), sp: [32, 0, 0, 0, 0, 0], nature: 'Hardy', item: '', ability: 'Blaze' }; const f = P.blankField(), d = (m, o) => { const r = P.damage(g, i, m, f, 'me', o); return r.lo + '-' + r.hi; }; const r = [d('Earthquake'), d('Earthquake', { single: true }), d('Rock Slide'), d('Rock Slide', { single: true }), d('Dragon Claw') === d('Dragon Claw', { single: true })]; return r.join() === '138-164,186-222,70-84,94-112,true' ? 'OK 1 y 2 objetivos: ' + r.join(' ') : 'FALLO objetivos: ' + r.join(' '); })()`),
    c.A(`(() => { const a = { ...P.blankMon('Indeedee-F'), sp: [0, 0, 0, 32, 0, 0] }, b = { ...P.blankMon('Garchomp') }; const f = { ...P.blankField(), terrain: 'Psychic' }, f0 = P.blankField(); const x = P.damage(a, b, 'Expanding Force', f), y = P.damage(a, b, 'Expanding Force', f, 'me', { single: true }), z = P.damage(a, b, 'Expanding Force', f0), w = P.damage(a, b, 'Expanding Force', f0, 'me', { single: true }); return y.hi > x.hi * 1.25 && z.hi === w.hi && !/1 target/.test(w.desc) && /1 target/.test(y.desc) ? 'OK Expanding Force' : 'FALLO Expanding Force: ' + [x.hi, y.hi, z.hi, w.hi]; })()`),
    c.A(`(async () => { const m = { ...P.blankMon('Porygon-Z'), nature: 'Modest', sp: [0, 0, 0, 32, 0, 0], item: '', ability: 'Adaptability' }, d = { ...P.blankMon('Garchomp'), sp: [0, 0, 0, 0, 0, 0], nature: 'Hardy', item: '' }; await P.dex(); const r = P.damage(m, d, 'Tri Attack', P.blankField()); return P.SPECIES.includes('Porygon-Z') && [['Porygon-Z', 'Porygon-Z'], ['Kommo-o', 'Kommo-o'], ['Ninetales-Alola', 'Ninetales'], ['Floette-Mega', P.baseSpecies('Floette-Eternal')]].every(([a, b]) => P.baseSpecies(a) === b || a === 'Floette-Mega') && P.calcHas('Porygon-Z Tri Attack vs. Garchomp', 'Porygon-Z') && r.lo === 118 && r.hi === 140 && P.abilitiesOf('Porygon-Z').includes('Adaptability') ? 'OK Porygon-Z: ' + P.abilitiesOf('Porygon-Z') : 'FALLO Porygon-Z: ' + [r && r.lo, r && r.hi, P.abilitiesOf('Porygon-Z')]; })()`),
    // En un combate se cuentan solos: rival con 2, con 1 y Earthquake con tu compañero en pie.
    c.A(`(async () => { const el = document.createElement('div'); document.body.append(el); const mon = (species, fainted) => ({ species, name: species, hp: fainted ? 0 : 100, fainted: !!fainted, moves: species === 'Garchomp' ? ['Earthquake', 'Rock Slide', 'Dragon Claw', 'Protect'] : [], boosts: {} }); let turn = 1; const mk = (fa, aa) => ({ ok: true, battle: { id: 'b1', format: '', turn: turn++, me: { team: [mon('Garchomp'), mon('Whimsicott', aa)], active: [0, 1], cond: {} }, foe: { team: [mon('Incineroar'), mon('Sneasler', fa)], active: [0, 1], cond: {} }, pseudo: [], weather: '' } }); let cur = mk(false, false); const K = makeCalc({ root: el, key: 'msPruebaObj', live: true, source: async () => cur }); await K.init(); await new Promise(r => setTimeout(r, 1500)); const see = async mv => { K.tick(); await new Promise(r => setTimeout(r, 500)); const b = el.querySelector('[data-smv="me|' + mv + '"]'); if (!b) return '?'; b.click(); const p = el.querySelector('[data-ctg][aria-pressed=true]'); return p ? p.dataset.ctg : '0'; }; const r = [await see('Rock Slide'), await see('Earthquake'), await see('Dragon Claw')]; cur = mk(true, false); r.push(await see('Rock Slide'), await see('Earthquake')); cur = mk(true, true); r.push(await see('Earthquake')); K.setOpen(false); el.remove(); localStorage.removeItem('msPruebaObj'); return r.join() === '2,2,0,1,2,1' ? 'OK combate: objetivos contados solos' : 'FALLO combate objetivos: ' + r.join(); })()`),
    // El selector: se abre en la página, se pone uno con Intro y sigue abierto.
    c.J(`(() => { const b = ${V}.querySelector('[data-cclear=foe]'); if (b) b.click(); return 1; })()`, 1000),
    c.J(clic('[data-add=foe]'), 1000),
    c.J(busca('garch'), 700), c.J(busca('incin'), 700), c.J(busca('sneas'), 700),
    c.A(`(() => { const s = ${st}, n = s.foe.map(m => P.baseSpecies(m.species)); const open = !!${V}.querySelector('.cpkpanel.foe'); return n.join() === 'Garchomp,Incineroar,Sneasler' && s.foeActive.length === 2 && open && document.activeElement.id === 'cpkQ' ? 'OK puestos 3 seguidos' : 'FALLO poner: ' + n + ' ' + s.foeActive + ' ' + open + ' ' + document.activeElement.id; })()`),
    c.C('selector_rival'),
    c.J(clic('[data-cpk="sp:Garchomp"]'), 1000),
    c.A(`(() => { const n = ${st}.foe.map(m => P.baseSpecies(m.species)); return n.join() === 'Incineroar,Sneasler' ? 'OK quitado con otro clic' : 'FALLO quitar: ' + n; })()`),
    // Los tuyos: quitar uno del equipo y volver a ponerlo lo deja como estaba (sin «Has cambiado el equipo»).
    c.J(clic('[data-add=me]'), 1200),
    c.A(`(async () => { const w = ms => new Promise(r => setTimeout(r, ms)), s = () => ${st}; const n0 = s().me.map(m => m.species).join(), b = () => [...${V}.querySelectorAll('.cpkpanel.me .pkcell.on')]; if (b().length < 6) return 'FALLO marcados: ' + b().length; const k = b()[2].dataset.cpk; b()[2].click(); await w(700); const n1 = s().me.length; [...${V}.querySelectorAll('.cpkpanel.me .pkcell')].find(x => x.dataset.cpk === k).click(); await w(700); const n2 = s().me.map(m => m.species).join(); return n1 === 5 && n2 === n0 && !${V}.querySelector('[data-cteamsave=upd]') ? 'OK quitar y volver a poner' : 'FALLO volver: ' + n1 + ' ' + n0 + ' / ' + n2; })()`),
    c.C('selector_tuyo'),
    c.J(clic('[data-cpkclose]'), 600),
    // La arena: × lo retira del campo; «+ Poner» abre el selector.
    c.J(`(() => { [...${V}.querySelectorAll('.sprrow.foe [data-strip]')].find(x => !x.classList.contains('act')).click(); return 1; })()`, 600),
    c.A(`(async () => { ${V}.querySelector('[data-cout^=foe]').click(); await new Promise(r => setTimeout(r, 400)); const s = ${st}; return s.foe.length === 2 && s.foeActive.length === 1 && ${V}.querySelector('.armon.put [data-strip^=foe]') ? 'OK retirado del campo' : 'FALLO arena: ' + s.foeActive; })()`),
    // 1 objetivo elegido a mano, y un cálculo guardado así se abre igual.
    c.J(`(async () => { CalcStudy.load('me', { ...P.blankMon('Garchomp'), nature: 'Jolly', sp: [0, 32, 0, 0, 0, 32], moves: ['Earthquake', 'Rock Slide', 'Dragon Claw', 'Protect'] }); return 1; })()`, 900),
    c.J(clic('[data-smv="me|Earthquake"]'), 500),
    // Vaciar el campo de los dos lados y poner solo uno.
    c.A(`(async () => { const w = () => new Promise(r => setTimeout(r, 600)), q = x => ${V}.querySelector(x); while (q('[data-cout]')) { q('[data-cout]').click(); await w(); } CalcStudy.tick(); await w(); const e = [${st}.meActive.length, ${st}.foeActive.length, ${V}.querySelectorAll('.armon:not(.empty)').length]; window.__vacio = 1; return e.join() === '0,0,0' && ${st}.me.length > 1 ? 'OK campo vacío' : 'FALLO vaciar campo: ' + e; })()`),
    c.C('campo_vacio'),
    c.J(clic('[data-ctab=multi]'), 900), c.J(clic('[data-ctab=dmg]'), 700),
    c.A(`(async () => { const w = () => new Promise(r => setTimeout(r, 600)), s = () => ${st}; ${V}.querySelector('.armon.put [data-strip^=foe]').click(); await w(); const g = s().me.findIndex(m => m.species === 'Garchomp'); ${V}.querySelector('.armon.put [data-strip="me:' + g + '"]').click(); await w(); return s().meActive.join() === String(g) && s().foeActive.length === 1 && ${V}.querySelectorAll('.armon:not(.empty)').length === 2 ? 'OK uno contra uno' : 'FALLO 1v1: ' + s().meActive + ' / ' + s().foeActive; })()`),
    c.J(clic('[data-smv="me|Earthquake"]'), 500),
    c.J(clic('[data-ctg="1"]'), 700),
    c.A(`(() => { const t = ${V}.querySelector('.sddesc').textContent; const m = P.parseSet('Garchomp\\nJolly Nature\\nEVs: 32 Atk / 32 Spe\\n- Earthquake'), r = P.calcSets(t, 'off', m); return /\\(1 target\\)$/.test(t) && r && r.field.tg === 1 && P.calcMove(t) === 'Earthquake' && P.calcKO(t) ? 'OK 1 objetivo: ' + t : 'FALLO 1 objetivo: ' + t; })()`),
    c.J(`(() => { const r = ${V}.querySelector('.ctgt'); r.scrollIntoView({ block: 'center' }); return 1; })()`, 500),
    c.C('un_objetivo'),
    c.J(clic('[data-ctg="2"]'), 500),
    c.J(clic('[data-cclear=me]'), 1000),
    c.A(`(() => { return ${st}.me.length === 0 && !${V}.querySelector('[data-cteamsave=upd]') && ${V}.querySelector('[data-cteamsave=undo]') ? 'OK vaciado, con Deshacer y sin guardar vacío' : 'FALLO vaciar: ' + ${st}.me.length; })()`),
    c.C('vacio'),
    c.J(clic('[data-cteamsave=undo]'), 1000),
    c.A(`(() => ${st}.me.length === 6 ? 'OK equipo de vuelta' : 'FALLO deshacer: ' + ${st}.me.length)()`),
    // Porygon-Z (motor de la 0.36.8): sin set común todavía, pero se pone y se le pueden elegir sus ataques.
    c.J(clic('[data-add=foe]'), 900),
    c.J(busca('porygon-z'), 900),
    c.J(clic('[data-cpkclose]'), 500),
    c.J(clic('[data-cmv="foe:0"]'), 700),
    c.J(clic('[data-pickmove="Tri Attack"]'), 700),
    c.A(`(() => { const m = ${st}.foe.find(x => x.species === 'Porygon-Z'), t = ${V}.querySelector('.sddesc').textContent; return m && m.moves[0] === 'Tri Attack' && /Porygon-Z Tri Attack vs\\. /.test(t) ? 'OK Porygon-Z en la calculadora: ' + t : 'FALLO Porygon-Z: ' + t; })()`),
    c.C('porygonz'),
    // Naturaleza con + y −: botones y escrita en los puntos; siempre una naturaleza que existe y con el desplegable a juego.
    c.J(`(async () => { CalcStudy.load('me', { ...P.blankMon('Garchomp'), nature: 'Hardy', sp: [0, 0, 0, 0, 0, 0], moves: ['Earthquake', 'Rock Slide', 'Dragon Claw', 'Protect'] }); return 1; })()`, 900),
    c.A(`(async () => { const w = () => new Promise(r => setTimeout(r, 250)), m = () => { const s = ${st}; return s.me[s.S.selMe]; }, out = []; const put = async (a, k) => { ${V}.querySelector('[data-nat' + a + '="me:' + k + '"]').click(); await w(); const sel = ${V}.querySelector('[data-ce="me:nature"]').value; out.push(sel === m().nature ? sel : 'MAL ' + sel + '/' + m().nature); }; await put('p', 'spe'); await put('p', 'atk'); await put('m', 'spe'); await put('p', 'spe'); const key = async (i, v, k) => { const x = ${V}.querySelector('[data-ce="me:sp:' + i + '"]'); x.focus(); x.value = v; x.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); await w(); }; await key(1, '32', '+'); await key(2, '4', '-'); const a = document.activeElement.dataset.ce; out.push(m().nature, m().sp.join('/'), a); for (const mv of [['Moonblast', 'Dazzling Gleam'], ['Earthquake', 'Rock Slide']]) { const q = { nature: 'Hardy', moves: mv }; P.setNature(q, 'spe'); out.push(q.nature); } return out.join() === 'Jolly,Adamant,Brave,Timid,Lonely,0/32/4/0/0/0,me:sp:2,Timid,Jolly' ? 'OK naturaleza con + y −: ' + out : 'FALLO naturaleza: ' + out; })()`),
    c.J(`(() => { ${V}.querySelector('.c2me .c2stats').scrollIntoView({ block: 'center' }); return 1; })()`, 500),
    c.C('naturaleza'),
    // Lo más usado de TODOS los Pokémon (Macar Dex): ninguno sin ataques, objetos ni repartos; y el editor los enseña arriba.
    c.A(`(async () => { const D = await P.dex(), U = await P.usage(), L = Object.keys(D.abil).map(k => [k, P.spOf(k)]).filter(x => x[1]).map(x => x[1].name), bad = [], out = []; for (const n of L) { const u = P.usageOf(U, n), s = P.spreadChoices(U, n); if (!u || !u.moves.length || !u.abilities.length || !u.items.length || !s.length || s.some(x => x.sp.some(v => v > 32) || x.sp.reduce((a, b) => a + b, 0) > 66)) bad.push(n); if (u && u.moves.some(x => !P.moveOf(x[0]) || !P.moveInfo(x[0]))) out.push(n); } return L.length > 350 && !bad.length && !out.length ? 'OK lo más usado de ' + L.length : 'FALLO uso: ' + L.length + ' sin datos: ' + bad + ' / ataques raros: ' + out; })()`),
    c.J(`(async () => { CalcStudy.load('foe', { ...P.blankMon('Heatran') }); return 1; })()`, 900),
    c.J(clic('[data-edit=foe]'), 1500),
    c.A(`(() => { const b = document.querySelector('#modalBox .edused'); if (!b) return 'FALLO sin lo más usado'; const n = x => b.querySelectorAll(x).length, r = [n('[data-spread]'), n('[data-uitem]'), n('[data-uab]'), n('[data-umove]')]; b.querySelector('[data-spread]').click(); const on = document.querySelector('#modalBox [data-spread].on'); const sp = [...document.querySelectorAll('#modalBox [data-sp]')].map(x => +x.value).reduce((x, y) => x + y, 0); return r[0] >= 4 && r[1] >= 3 && r[2] >= 1 && r[3] >= 8 && on && sp > 60 ? 'OK editor: ' + r + ' · ' + b.querySelector('.nolang').textContent : 'FALLO editor: ' + r + ' ' + sp; })()`),
    c.C('editor_usados'),
    c.J(`(() => { document.querySelector('#mClose').click(); return 1; })()`, 400),
  ]
};
