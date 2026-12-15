'use strict';
/* 0.36.7: objetivos de la sesión de uno en uno en el menú, Resumen del equipo más claro y velocidades solo donde cuadran con el set. */
const G = (spe, item) => `Garchomp @ ${item}\\nAbility: Rough Skin\\nEVs: 32 Atk / ${spe} Spe\\nJolly Nature\\n- Earthquake\\n- Dragon Claw\\n- Protect\\n- Swords Dance\\n\\nFroslass-Mega @ Froslassite\\nAbility: Cursed Body\\nEVs: 2 HP / 32 SpA / 32 Spe\\nTimid Nature\\n- Blizzard\\n- Shadow Ball\\n- Aurora Veil\\n- Protect`;
const side = `document.querySelector('#sessTimer')`;
module.exports = {
  desc: 'Objetivos de uno en uno, Resumen y velocidades por set (0.36.7)',
  steps: c => [
    c.start(''),
    c.J(`(async () => { await Sess.open(''); await DB.set('sesiones', []); const s = await Sess.create({ type: 'tbp', goal: 'Acabar toda la info de los Arquetypes\\nJugar con los Arquetypes', day: Season.today(), planMin: 120 }, true); window.__s = s.id; show('inicio'); await Home.bar(); return 1; })()`, 1500),
    c.A(`(() => { const t = ${side}.textContent; return /Acabar toda/.test(t) && !/Jugar con los/.test(t) && /1\\/2/.test(t) ? 'OK solo el primero' : 'FALLO objetivos: ' + t; })()`),
    c.C('objetivo_1'),
    c.J(`(() => { ${side}.querySelector('[data-sbgok]').click(); return 1; })()`, 1200),
    c.A(`(async () => { const t = ${side}.textContent, g = Season.goalsOf((await Sess.list()).find(x => x.id === window.__s)); return !/Acabar toda/.test(t) && /Jugar con los/.test(t) && g[0].ok === true && g[1].ok === null ? 'OK sale el siguiente' : 'FALLO siguiente: ' + t + JSON.stringify(g); })()`),
    c.C('objetivo_2'),
    c.J(`(() => { ${side}.querySelector('[data-sbgback]').click(); return 1; })()`, 1200),
    c.A(`(() => /Acabar toda/.test(${side}.textContent) ? 'OK vuelve al anterior' : 'FALLO volver')()`),
    c.J(`(() => { ${side}.querySelector('[data-sbgok]').click(); return 1; })()`, 1200),
    c.J(`(() => { ${side}.querySelector('[data-sbgok]').click(); return 1; })()`, 1200),
    c.A(`(() => /2\\/2/.test(${side}.textContent) && !${side}.querySelector('[data-sbgok]') ? 'OK todos cumplidos' : 'FALLO todos: ' + ${side}.textContent)()`),
    c.J(`(async () => { await Sess.open(''); await DB.set('sesiones', []); return 1; })()`, 600),
    // Velocidades: t1 y t2 con Garchomp a la misma velocidad; t3 a otra.
    c.J(`(async () => { const L = (await P.teams()).filter(t => !/^spd/.test(t.id)).map(t => ({ ...t, spd: {} })), reg = P.regCur(); const mk = (id, x, spd) => ({ id, name: id, side: 'me', notes: '', reg, text: x, ...(spd ? { spd } : {}) }); await DB.set('equipos', [mk('spdA', '${G(32, 'Life Orb')}', { garchomp: { note: '', list: [{ foe: 'Volcarona', inv: 'max', cond: 'n' }] } }), mk('spdB', '${G(32, 'Focus Sash')}'), mk('spdC', '${G(10, 'Life Orb')}'), ...L]); await MyTeam.fixSpd(true); await MyTeam.spdSync(); show('equipo'); return 1; })()`, 1500),
    c.A(`(async () => { const r = async id => { const t = await P.teamById(id); return MyTeam.spdRows(t, P.parseTeam(t.text).sets[0]).rows.map(o => o.from || 'propia').join(); }; const st = (await P.teamById('spdA')).spd.garchomp.list[0].st, v = [await r('spdA'), await r('spdB'), await r('spdC')]; return st === 169 && v[0] === 'propia' && v[1] === 'spdA' && v[2] === '' ? 'OK velocidades donde cuadran' : 'FALLO velocidades: ' + st + JSON.stringify(v); })()`),
    c.J(`(() => { document.querySelector('[data-tsel="spdB"]').click(); return 1; })()`, 2000),
    c.A(`(() => { const x = document.querySelector('.tbovc'); const q = s => x.querySelector(s); return q('.tbovna .up') && q('.tbovna .dn') && x.querySelectorAll('.tbovsp > span').length === 6 && x.querySelectorAll('.tbovmv.t-Ground, .tbovmv.t-Dragon').length === 2 ? 'OK Resumen claro' : 'FALLO Resumen'; })()`),
    c.C('resumen_2'),
    c.J(`(() => { const x = document.querySelector('#tbSrc'); x.value = 'Wolfe · https://pokepast.es/abc123'; x.dispatchEvent(new Event('change', { bubbles: true })); x.scrollIntoView({ block: 'center' }); return 1; })()`, 1200),
    c.A(`(async () => { const t = await P.teamById('spdB'); await P.saveTeam({ id: t.id, name: t.name, side: 'me', text: t.text }); const u = await P.teamById('spdB'); return /Wolfe/.test(u.src) && document.querySelector('[data-tbsrc]') ? 'OK fuente guardada y con Abrir' : 'FALLO fuente: ' + u.src; })()`),
    c.C('fuente'),
    c.A(`(async () => { const x = document.querySelector('#tbNotes'), h = () => x.clientHeight, w = () => new Promise(r => setTimeout(r, 150)); const h0 = h(); x.value = Array.from({ length: 5 }, (_, i) => 'Línea ' + i).join('\\n'); await w(); const h5 = h(); x.value = Array.from({ length: 14 }, (_, i) => 'Línea ' + i).join('\\n'); await w(); const h14 = h(); return h0 === h5 && h14 > h5 * 2 && x.scrollHeight <= x.clientHeight + 1 ? 'OK notas enteras: ' + [h0, h5, h14] : 'FALLO notas: ' + [h0, h5, h14, x.scrollHeight]; })()`),
    c.C('notas_enteras'),
    c.A(`(async () => { const L = [...document.querySelectorAll('.tbovc')]; L[0].scrollIntoView(); if (document.querySelector('.tbov .tbovad')) return 'FALLO la habilidad sigue en el Resumen'; const out = [], box = () => document.querySelector('#msTip'); for (const q of ['.tbovab [data-tip]', '.tbovk[data-tip]', '.tbovmv[data-tip]']) { const x = L[0].querySelector(q); x.dispatchEvent(new PointerEvent('pointerover', { bubbles: true })); const b = box(), r = b.getBoundingClientRect(); out.push(b.classList.contains('on') && b.querySelector('span') && b.querySelector('span').textContent.length > 10 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight ? 'ok' : 'mal ' + q); } const t = box().textContent, h = L[0].querySelector('.tbovsp > span').offsetHeight; return out.join() === 'ok,ok,ok' && h <= 34 ? 'OK al pasar el ratón: ' + t + ' · puntos ' + h + 'px' : 'FALLO ratón: ' + out + ' ' + h; })()`),
    c.J(`(() => { document.querySelector('.tbovmv[data-tip]').dispatchEvent(new PointerEvent('pointerover', { bubbles: true })); return 1; })()`, 300),
    c.C('habilidades'),
    c.J(`(() => { document.querySelector('.tbovc[data-tslot="0"]').click(); return 1; })()`, 2500),
    c.A(`(async () => { const t = () => [...document.querySelectorAll('.tbinfo .tbovad')].map(x => x.textContent).join(' | '), a = t(), s = document.querySelector('#tbAb'), v = s.value; if (a.length < 10 || document.querySelector('#msTip.on')) return 'FALLO habilidad en el Pokémon: ' + a; if (s.options.length > 1) { const set = async y => { const q = document.querySelector('#tbAb'); q.value = y; q.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 900)); }; await set([...s.options].map(o => o.value).find(y => y !== v)); const b = t(); await set(v); if (a === b || t() !== a) return 'FALLO no cambia con la habilidad: ' + b; } return 'OK habilidad en el Pokémon: ' + a.slice(0, 90); })()`),
    c.C('habilidad_dentro'),
    c.A(`(() => { const r = document.querySelectorAll('.spdedit .spdrow'); return r.length === 1 && r[0].querySelector('.mtcfrom') && !r[0].querySelector('[data-spddel]') ? 'OK compartida, solo para ver' : 'FALLO compartida: ' + r.length; })()`),
    // Cambiar los puntos de A: la suya deja de salir y se puede usar con la nueva.
    c.J(`(async () => { const t = await P.teamById('spdA'); await P.saveTeam({ ...t, text: '${G(10, 'Life Orb')}' }); document.querySelector('[data-tsel="spdA"]').click(); await new Promise(r => setTimeout(r, 1200)); document.querySelector('.tbovc[data-tslot="0"]').click(); return 1; })()`, 2500),
    c.A(`(() => !document.querySelector('.spdedit .spdrow') && document.querySelector('.spdhid') ? 'OK no cuadra: no sale' : 'FALLO debía esconderse')()`),
    c.J(`(() => { document.querySelector('.spdhid').scrollIntoView({ block: 'center' }); return 1; })()`, 500),
    c.C('velocidad_oculta'),
    c.J(`(() => { document.querySelector('[data-spduse]').click(); return 1; })()`, 1500),
    c.A(`(() => document.querySelectorAll('.spdedit .spdrow').length === 1 && !document.querySelector('.spdhid') ? 'OK puesta con la nueva' : 'FALLO usar con esta')()`),
    // Un cálculo con grupo, compartido con otro Pokémon: allí sale sin el grupo.
    c.A(`(async () => { const reg = P.regCur(), PC = [{ id: 'pg1', side: 'me', reg, text: 'Kingambit @ Black Glasses\\nAbility: Defiant\\nEVs: 32 Atk\\nAdamant Nature\\n- Sucker Punch', calcs: [{ t: '32+ Atk Black Glasses Kingambit Sucker Punch vs. 0 HP / 0 Def Garchomp: 80-95 (43.7 - 51.9%)', k: 'off', g: 'Sucker Punch' }] }]; const own = P.parseSet(PC[0].text), g = P.parseSet('${G(32, 'Life Orb')}'.split('\\n\\n')[0]); const a = P.myCalcs(PC, own.species, own), b = P.myCalcs(PC, g.species, g), s = P.sharedCalcs(PC, g); return Object.values(a.g)[0] === 'Sucker Punch' && b.def.length === 1 && !Object.keys(b.g).length && s.length === 1 && !s[0].c.g && PC[0].calcs[0].g ? 'OK compartido sin grupo' : 'FALLO grupo: ' + JSON.stringify([a.g, b, s]); })()`),
    c.J(`(async () => { await DB.set('equipos', (await P.teams()).filter(t => !/^spd/.test(t.id))); return 1; })()`, 500)
  ]
};
