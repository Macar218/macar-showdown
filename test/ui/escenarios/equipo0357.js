'use strict';
/*
 * 0.35.7: sesiones (Hacerla antes, reparto propio, 80 % = hecha), símbolo físico/especial, cálculos solo si cuadran con el set,
 * repartos en el Teambuilder, Formato Showdown, Resumen del equipo con notas por Pokémon y esas notas en Jugar.
 */
module.exports = {
  desc: 'Sesiones y equipo (0.35.7)',
  steps: c => [
    c.start(''),
    // 1) Hacerla antes: dos previstas el mismo día; ↑ en la segunda la pone primera (en la Semana).
    c.J(`(async () => { await Sess.open(''); await DB.set('sesiones', []); const d = Season.today(); const a = await Sess.create({ type: 'play', goal: 'Primera', day: d, planMin: 60 }, false); const b = await Sess.create({ type: 'tbp', goal: 'Segunda', day: d, planMin: 90 }, false); window.__a = a.id; window.__b = b.id; show('inicio'); Home.state.tab = 'semana'; Home.render(); return 1; })()`, 1500),
    c.J(`(() => { document.querySelector('[data-hm="up"][data-id="' + window.__b + '"]').click(); return 1; })()`, 1200),
    c.A(`(() => { const ids = [...document.querySelectorAll('.hmbday.today .hmbs [data-hm="edit"]')].map(x => x.dataset.id); return ids[0] === window.__b && ids[1] === window.__a ? 'OK Hacerla antes cambia el orden' : 'FALLO orden: ' + JSON.stringify(ids); })()`),
    // 2) Reparto propio en la ventana de la sesión.
    c.J(`(async () => { await Home.sessDialog(window.__b); return 1; })()`, 900),
    c.A(`(() => { const v = ['tb', 'play'].map(p => (document.querySelector('[data-sfpl="' + p + '"]') || {}).value); return v[0] === '30' && v[1] === '60' ? 'OK reparto por defecto 30 / 60' : 'FALLO reparto por defecto: ' + v; })()`),
    c.J(`(() => { const t = document.querySelector('[data-sfpl="tb"]'); t.value = '45'; t.dispatchEvent(new Event('input', { bubbles: true })); const p = document.querySelector('[data-sfpl="play"]'); p.value = '45'; p.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('#modalBox [data-sf="save"]').click(); return 1; })()`, 1200),
    c.A(`(async () => { const s = (await Sess.list()).find(x => x.id === window.__b); return s.planSplit && s.planSplit.tb === 45 && s.planSplit.play === 45 && s.planMin === 90 ? 'OK reparto propio guardado' : 'FALLO reparto propio: ' + JSON.stringify([s.planSplit, s.planMin]); })()`),
    // 3) Al 80 %: una de 1 h hecha en 50' cuenta 1 h (y se ve el efectivo).
    c.J(`(async () => { const s = await Sess.create({ type: 'oplay', goal: '', day: Season.today(), planMin: 60 }, false); await Sess.update(s.id, { state: 'done', min: { tb: 0, play: 50, serious: 0, an: 0 } }); window.__c = s.id; Home.render(); return 1; })()`, 1500),
    c.A(`(async () => { const w = Season.week(Season.weekOf(Season.today()), await Sess.list(), await DB.get('plan'), [], ''); const f = document.querySelector('.hmfull'); return Math.round(w.doneH * 60) === 60 && Math.round(w.effH * 60) === 50 && f && document.querySelector('.hmeff') ? 'OK 50 de 60 cuenta 1 h (efectivo 50)' : 'FALLO 80 %: ' + [w.doneH * 60, w.effH * 60, !!f]; })()`),
    c.J(`(() => { document.querySelector('.hmbday.today').scrollIntoView({ block: 'center' }); return 1; })()`, 600),
    c.C('semana_orden_y_80'),
    c.J(`(async () => { await DB.set('sesiones', []); return 1; })()`, 500),
    // 4) Cálculos solo si cuadran con el set.
    c.A(`(() => { const m = P.parseTeam('Garchomp @ Life Orb\\nAbility: Rough Skin\\nEVs: 2 HP / 32 Atk / 32 Spe\\nJolly Nature\\n- Earthquake').sets[0]; const t = '32 Atk Life Orb Garchomp Earthquake vs. 0 HP / 0 Def Incineroar: 50-60 (25 - 30%)'; const b = { ...m, item: 'Choice Band' }, n = { ...m, nature: 'Adamant' }, d = '0 Atk Incineroar Flare Blitz vs. 2 HP / 0 Def Garchomp: 40-48 (20 - 24%)'; return P.calcFits({ t }, m) && !P.calcFits({ t }, b) && !P.calcFits({ t }, n) && P.calcFits({ t: d, k: 'def' }, m) && !P.calcFits({ t: d, k: 'def' }, { ...m, sp: [32, 32, 0, 0, 0, 2] }) ? 'OK cálculos por set (objeto, naturaleza y puntos)' : 'FALLO calcFits'; })()`),
    // 4b) Compartidos (0.35.8): un cálculo guardado en Basculegion contra un Pikachu sale en tu Pikachu si su set cuadra.
    c.J(`(async () => { const L = await P.pcList(); await DB.set('pc', [{ id: 'psh1', side: 'me', name: '', notes: '', text: 'Basculegion @ Choice Specs\\nAbility: Adaptability\\nEVs: 32 SpA\\nModest Nature\\n- Hydro Pump', reg: P.regCur(), calcs: [{ t: '32+ SpA Choice Specs Basculegion Hydro Pump vs. 2 HP / 0 SpD Pikachu: 120-142 (105 - 124%) -- guaranteed OHKO', k: 'off' }] }, ...L]); return 1; })()`, 600),
    c.A(`(async () => { const PC = await P.pcReg(P.regCur()); const ok = P.parseSet('Pikachu @ Light Ball\\nAbility: Static\\nEVs: 2 HP / 32 SpA / 32 Spe\\nTimid Nature\\n- Thunderbolt'), no = P.parseSet('Pikachu @ Light Ball\\nAbility: Static\\nEVs: 32 HP / 32 SpD\\nCalm Nature\\n- Thunderbolt'); const a = P.myCalcs(PC, ok.species, ok), b = P.myCalcs(PC, no.species, no), sh = MyTeam.calcsOfFor ? null : null; return a.def.some(t => /Basculegion Hydro Pump/.test(t)) && !b.def.some(t => /Basculegion Hydro Pump/.test(t)) ? 'OK cálculo compartido: sale en el Pikachu que cuadra y no en el otro' : 'FALLO compartidos: ' + JSON.stringify([a.def, b.def]); })()`),
    c.J(`(async () => { await DB.set('pc', (await P.pcList()).filter(x => x.id !== 'psh1')); return 1; })()`, 500),
    // 5) Teambuilder: primero el Resumen; pulsar uno lo abre; notas de ese Pokémon; repartos; símbolo de categoría.
    c.J(`(async () => { const T = (await P.teamsReg()).filter(t => t.side === 'me' && P.parseTeam(t.text).sets.length >= 2); window.__t = T[0] && T[0].id; show('equipo'); await new Promise(r => setTimeout(r, 300)); document.querySelector('[data-tsel="' + window.__t + '"]').click(); return 1; })()`, 2500),
    c.A(`(async () => { const t = await P.teamById(window.__t), n = P.parseTeam(t.text).sets.length; return document.querySelectorAll('.tbovc').length === n && document.querySelector('.tbovt.on') && document.querySelector('#tbNotes') && !document.querySelector('#tbSpc') ? 'OK Resumen primero (' + n + ')' : 'FALLO Resumen: ' + document.querySelectorAll('.tbovc').length + '/' + n; })()`),
    c.A(`(() => !document.querySelector('#teamHub [data-hub="miequipo"]') && document.querySelector('#teamHub [data-hub="equipo"]') ? 'OK sin la pestaña Resumen en el índice' : 'FALLO índice de Equipo')()`),
    c.C('tb_resumen'),
    c.J(`(() => { document.querySelector('.tbovc[data-tslot="0"]').click(); return 1; })()`, 2500),
    c.A(`(() => document.querySelector('#tbSpc') && document.querySelector('#tbMNotes') && document.querySelector('.tbed .mvci') ? 'OK editor con notas del Pokémon y símbolos de categoría' : 'FALLO editor: ' + [!!document.querySelector('#tbSpc'), !!document.querySelector('#tbMNotes'), !!document.querySelector('.tbed .mvci')])()`),
    c.J(`(() => { const x = document.querySelector('#tbMNotes'); x.value = 'Nota de prueba del Pokémon'; x.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`, 1200),
    c.A(`(async () => { const t = await P.teamById(window.__t), m = P.parseTeam(t.text).sets[0]; return P.monNote(t, m.species) === 'Nota de prueba del Pokémon' ? 'OK nota del Pokémon guardada' : 'FALLO nota: ' + JSON.stringify(t.mnotes); })()`),
    c.A(`(() => { const L = document.querySelectorAll('.tbspr .chipbtn'); return L.length >= 2 ? 'OK repartos: ' + L.length + ' · ' + L[0].textContent.trim() : 'FALLO sin repartos: ' + ((document.querySelector('.tbspr') || {}).textContent || 'nada'); })()`),
    c.J(`(() => { window.__chip = document.querySelector('.tbspr .chipbtn:not(.on)'); window.__chipI = window.__chip && +window.__chip.dataset.tbspr; window.__chip && window.__chip.click(); return 1; })()`, 1500),
    c.A(`(async () => { if (window.__chipI == null) return 'OK (todos los repartos ya puestos)'; const t = await P.teamById(window.__t), m = P.parseTeam(t.text).sets[0], s = P.spreadChoices(await P.usage(), m.species)[window.__chipI]; return s && m.nature === s.nature && s.sp.every((v, j) => v === m.sp[j]) ? 'OK reparto puesto: ' + m.nature + ' ' + m.sp.join('/') : 'FALLO reparto: ' + JSON.stringify([m.nature, m.sp, s]); })()`),
    c.C('tb_editor'),
    c.A(`(() => { const s = P.spreadChoices(null, 'Torkoal'); return s.length === 4 && s[2].lbl === 'Trick Room' ? 'OK plantillas sin datos de uso' : 'FALLO plantillas: ' + JSON.stringify(s); })()`),
    // 6) Formato Showdown: se abre con el texto, se cambia y se guarda.
    c.J(`(() => { document.querySelector('#tbCopy').click(); return 1; })()`, 1000),
    c.A(`(async () => { const t = await P.teamById(window.__t), x = document.querySelector('#sdTxt'); return x && x.value.trim() === t.text.trim() && document.querySelector('#sdCopy') && document.querySelector('#sdSave') ? 'OK Formato Showdown abierto' : 'FALLO Formato Showdown'; })()`),
    c.C('tb_formato_showdown'),
    c.J(`(() => { const x = document.querySelector('#sdTxt'); window.__nick = 'Probador'; const L = x.value.split('\\n'); L[0] = window.__nick + ' (' + L[0].split(' @ ')[0].replace(/ \\(.*\\)$/, '').replace(/^.*\\((.*)\\)$/, '$1') + ')' + (L[0].includes(' @ ') ? ' @ ' + L[0].split(' @ ')[1] : ''); x.value = L.join('\\n'); document.querySelector('#sdSave').click(); return 1; })()`, 1500),
    c.A(`(async () => { const t = await P.teamById(window.__t), m = P.parseTeam(t.text).sets[0]; return m.nick === window.__nick && document.querySelector('#modal').classList.contains('hide') ? 'OK equipo cambiado desde el texto' : 'FALLO guardar el texto: ' + t.text.split('\\n')[0]; })()`),
    c.J(`(async () => { const t = await P.teamById(window.__t); const S = P.parseTeam(t.text).sets; S[0].nick = ''; t.text = P.exportTeam(S); await P.saveTeam(t); return 1; })()`, 500),
    // 7) Jugar: «Tu equipo» con el Resumen (los 6 con sus notas) y la nota en la ficha.
    c.J(`(async () => { await Sess.useTeam(window.__t); show('jugar'); if ($('#calcPanel').classList.contains('closed')) $('#calcToggle').click(); document.querySelector('[data-cpane="team"]').click(); await new Promise(r => setTimeout(r, 600)); document.querySelector('#teamSide [data-tsdsel="-1"]').click(); return 1; })()`, 2000),
    c.A(`(async () => { const t = await P.teamById(window.__t), n = P.parseTeam(t.text).sets.length; const el = $('#teamSide'); return el.querySelectorAll('.tsdovr').length === n && /Nota de prueba del Pokémon/.test(el.textContent) ? 'OK Resumen y notas en Jugar' : 'FALLO Jugar: ' + el.querySelectorAll('.tsdovr').length + '/' + n; })()`),
    c.C('jugar_resumen_notas'),
    c.J(`(() => { document.querySelector('#teamSide .tsdovr[data-tsdsel="0"]').click(); return 1; })()`, 1000),
    c.A(`(() => document.querySelector('#teamSide .tsdnote') && /Nota de prueba/.test(document.querySelector('#teamSide .tsdnote').textContent) ? 'OK nota en la ficha de Jugar' : 'FALLO nota en la ficha')()`),
    c.C('jugar_ficha_nota')
  ]
};
