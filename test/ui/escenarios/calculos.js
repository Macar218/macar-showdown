'use strict';
/* Cálculos de Mi PC: título, copiar varios y pegarlos en otro Pokémon, y los que salen en Jugar contra los rivales de la partida. */
module.exports = {
  desc: 'Cálculos: título, copiar/pegar y contra los rivales',
  steps: c => [
    c.start(),
    // Dos sets tuyos: Charizard con 3 cálculos y Garchomp sin ninguno.
    c.J(`(async () => {
      const rg = P.regCur();
      const a = await P.pcAdd(P.cleanSet({ ...P.blankMon('Charizard'), item: 'Charizardite Y', moves: ['Heat Wave', 'Solar Beam', 'Protect', ''] }), { name: 'Zard prueba', reg: rg });
      const b = await P.pcAdd(P.cleanSet({ ...P.blankMon('Garchomp'), item: 'Choice Scarf', moves: ['Earthquake', 'Dragon Claw', 'Rock Slide', 'Protect'] }), { name: 'Chomp prueba', reg: rg });
      window.__a = a.item.id; window.__b = b.item.id;
      const L = (await P.pcList()).map(x => x.id === window.__a ? { ...x, calcs: [
        { t: '252+ SpA Charizard-Mega-Y Heat Wave vs. 4 HP / 0 SpD Incineroar in Sun: 58-69%', k: 'off', at: 1 },
        { t: '252+ Atk Kingambit Kowtow Cleave vs. 4 HP / 0 Def Charizard-Mega-Y: 40-48%', k: 'def', at: 2 },
        { t: '252+ SpA Charizard-Mega-Y Solar Beam vs. 0 HP / 0 SpD Pelipper: 90-106%', k: 'off', at: 3 }] } : x);
      await DB.set('pc', L); show('pc'); return 1; })()`, 2000),
    c.J(`(() => { const b = document.querySelector('[data-psel="' + window.__a + '"]'); if (b) b.click(); return !!b; })()`, 1200),
    // Título: ✎ en el primero, escribirlo y Enter.
    c.J(`(() => { const b = document.querySelector('[data-pcname="0"]'); if (b) b.click(); return !!b; })()`, 600),
    c.J(`(() => { const i = document.querySelector('#pdCalcName'); i.value = 'Heat Wave al Incineroar'; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return 1; })()`, 1000),
    c.A(`(async () => { const x = (await P.pcList()).find(y => y.id === window.__a); return x.calcs[0].n === 'Heat Wave al Incineroar' ? 'OK título guardado' : 'FALLO título: ' + JSON.stringify(x.calcs[0]); })()`),
    // Seleccionar dos (casillas), copiar, ir a Garchomp y pegar.
    c.J(`(() => { for (const i of ['0', '1']) { const k = document.querySelector('[data-pcck="' + i + '"]'); k.checked = true; k.dispatchEvent(new Event('change', { bubbles: true })); } return 1; })()`, 800),
    c.C('calculos_seleccion'),
    c.J(`(() => { document.querySelector('[data-pccopy]').click(); return 1; })()`, 800),
    c.J(`(() => { const b = document.querySelector('[data-psel="' + window.__b + '"]'); if (b) b.click(); return !!b; })()`, 1200),
    c.J(`(() => { const b = document.querySelector('[data-pcpaste]'); if (b) b.click(); return !!b; })()`, 1200),
    c.A(`(async () => { const x = (await P.pcList()).find(y => y.id === window.__b); const c = x.calcs || []; return c.length === 2 && c.some(z => z.n === 'Heat Wave al Incineroar') ? 'OK 2 cálculos pegados (con su título)' : 'FALLO pegar: ' + JSON.stringify(c); })()`),
    c.C('calculos_pegados'),
    // En Jugar: de Charizard, solo los cálculos contra los rivales de la partida (Incineroar y Kingambit sí; Pelipper no está).
    c.A(`(async () => { const out = P.calcsVs(await P.pcList(), 'Charizard-Mega-Y', ['Incineroar', 'Kingambit', 'Rillaboom'], P.regCur()); const f = out.map(o => o.foe + ':' + o.k).join(','); return f === 'Incineroar:off,Kingambit:def' ? 'OK contra los rivales: ' + f : 'FALLO contra los rivales: ' + f; })()`),
    // Equipo → Resumen: añadir, editar, cambiar de lado y quitar cálculos.
    c.J(`(async () => { const t = await P.saveTeam({ name: 'Equipo cálculos', side: 'me', text: 'Charizard @ Charizardite Y\\nAbility: Blaze\\n- Heat Wave\\n- Solar Beam\\n- Protect\\n\\nGarchomp @ Choice Scarf\\nAbility: Rough Skin\\n- Earthquake\\n- Rock Slide' }); window.__t = t.id; await Sess.useTeam(t.id); show('miequipo'); return 1; })()`, 2000),
    c.J(`(() => { document.querySelector('[data-mtcadd="off"]').click(); return 1; })()`, 800),
    c.J(`(() => { $('#mtcN').value = 'OHKO al Pelipper'; $('#mtcT').value = '252+ SpA Charizard-Mega-Y Solar Beam vs. 0 HP / 0 SpD Pelipper: 100-118%'; document.querySelector('[data-mtcsave]').click(); return 1; })()`, 1200),
    c.A(`(() => { const r = [...document.querySelectorAll('.mtcrow')].map(x => x.textContent); return r.some(t => t.includes('OHKO al Pelipper')) ? 'OK añadido en Tu equipo (' + r.length + ')' : 'FALLO añadir: ' + r.join(' | '); })()`),
    c.C('calculos_miequipo'),
    c.J(`(() => { const r = [...document.querySelectorAll('.mtcrow')].find(x => x.textContent.includes('OHKO al Pelipper')); r.querySelector('[data-mtced]').click(); return 1; })()`, 800),
    c.J(`(() => { $('#mtcN').value = 'Solar al Pelipper'; $('#mtcT').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return 1; })()`, 1200),
    c.J(`(() => { const r = [...document.querySelectorAll('.mtcrow')].find(x => x.textContent.includes('Solar al Pelipper')); r.querySelector('[data-mtcflip]').click(); return 1; })()`, 1200),
    c.A(`(() => { const d = [...document.querySelectorAll('h3.mtck.def ~ .mtcl .mtcrow, h3.mtck.def + .mtcl .mtcrow')].map(x => x.textContent); return d.some(t => t.includes('Solar al Pelipper')) ? 'OK editado y pasado a defensivos' : 'FALLO editar/cambiar: ' + d.join(' | '); })()`),
    c.J(`(() => { const r = [...document.querySelectorAll('.mtcrow')].find(x => x.textContent.includes('Solar al Pelipper')); r.querySelector('[data-mtcdel]').click(); return 1; })()`, 1200),
    c.A(`(async () => { const n = [...document.querySelectorAll('.mtcrow')].filter(x => x.textContent.includes('Solar al Pelipper')).length; return n === 0 ? 'OK quitado' : 'FALLO quitar'; })()`),
    c.J(`(async () => { localStorage.removeItem('msCalcClip'); await DB.set('equipos', (await P.teams()).filter(t => t.id !== window.__t)); const L = (await P.pcList()).filter(x => x.id !== window.__a && x.id !== window.__b); await DB.set('pc', L); return 1; })()`, 500)
  ]
};
