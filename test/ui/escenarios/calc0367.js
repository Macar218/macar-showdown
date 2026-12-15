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
    // Los números, contra el motor: con 2 objetivos ×0,75; con 1, el daño entero.
    c.A(`(() => { const g = { ...P.blankMon('Garchomp'), nature: 'Jolly', sp: [0, 32, 0, 0, 0, 32], item: '', ability: 'Rough Skin' }, i = { ...P.blankMon('Incineroar'), sp: [32, 0, 0, 0, 0, 0], nature: 'Hardy', item: '', ability: 'Blaze' }; const f = P.blankField(), d = (m, o) => { const r = P.damage(g, i, m, f, 'me', o); return r.lo + '-' + r.hi; }; const r = [d('Earthquake'), d('Earthquake', { single: true }), d('Rock Slide'), d('Rock Slide', { single: true }), d('Dragon Claw') === d('Dragon Claw', { single: true })]; return r.join() === '138-164,186-222,70-84,94-112,true' ? 'OK 1 y 2 objetivos: ' + r.join(' ') : 'FALLO objetivos: ' + r.join(' '); })()`),
    c.A(`(() => { const a = { ...P.blankMon('Indeedee-F'), sp: [0, 0, 0, 32, 0, 0] }, b = { ...P.blankMon('Garchomp') }; const f = { ...P.blankField(), terrain: 'Psychic' }, f0 = P.blankField(); const x = P.damage(a, b, 'Expanding Force', f), y = P.damage(a, b, 'Expanding Force', f, 'me', { single: true }), z = P.damage(a, b, 'Expanding Force', f0), w = P.damage(a, b, 'Expanding Force', f0, 'me', { single: true }); return y.hi > x.hi * 1.25 && z.hi === w.hi && !/1 target/.test(w.desc) && /1 target/.test(y.desc) ? 'OK Expanding Force' : 'FALLO Expanding Force: ' + [x.hi, y.hi, z.hi, w.hi]; })()`),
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
    c.A(`(async () => { ${V}.querySelector('[data-cout^=foe]').click(); await new Promise(r => setTimeout(r, 400)); const s = ${st}; return s.foe.length === 2 && s.foeActive.length === 1 && ${V}.querySelector('.armon.put') && !${V}.querySelector('[data-cout^=foe]') ? 'OK retirado del campo' : 'FALLO arena: ' + s.foeActive; })()`),
    // 1 objetivo elegido a mano, y un cálculo guardado así se abre igual.
    c.J(`(async () => { CalcStudy.load('me', { ...P.blankMon('Garchomp'), nature: 'Jolly', sp: [0, 32, 0, 0, 0, 32], moves: ['Earthquake', 'Rock Slide', 'Dragon Claw', 'Protect'] }); return 1; })()`, 900),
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
    c.A(`(() => ${st}.me.length === 6 ? 'OK equipo de vuelta' : 'FALLO deshacer: ' + ${st}.me.length)()`)
  ]
};
