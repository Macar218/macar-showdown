'use strict';
/* Cálculos de Mi PC: título, copiar varios y pegarlos en otro Pokémon, y los que salen en Jugar contra los rivales de la partida. */
const BLK = `* 32+ SpA Charizard-Mega-Y Ancient Power vs. 32 HP / 0 SpD Charizard-Mega-Y: 156-188 (84.3 - 101.6%) -- 6.25% chance to OHKO
* +2 32+ Atk Black Glasses Kingambit Sucker Punch vs. 32 HP / 25 Def Charizard-Mega-Y: 159-187 (85.9 - 101%) -- 6.25% chance to OHKO

* +1 0 SpA Archaludon Electro Shot vs. 32 HP / 0 SpD Charizard-Mega-Y: 158-186 (85.4 - 100.5%) -- 6.25% chance to OHKO

* 28+ Atk Mystic Water Adaptability Basculegion Wave Crash vs. 32 HP / 25 Def Charizard-Mega-Y in Sun: 156-184 (84.3 - 99.4%) -- guaranteed 2HKO
* 32+ Atk Excadrill Rock Slide vs. 32 HP / 25 Def Charizard-Mega-Y: 144-172 (77.8 - 92.9%) -- guaranteed 2HKO
* 32 SpA Gardevoir-Mega Helping Hand Expanding Force (120 BP) vs. 32 HP / 0 SpD Charizard-Mega-Y in Psychic Terrain: 159-187 (85.9 - 101%) -- 6.25% chance to OHKO

* 32 Atk Life Orb Garchomp Rock Slide vs. 32 HP / 25 Def Charizard-Mega-Y: 161-192 (87 - 103.7%) -- 18.75% chance to OHKO`;
// Como lo tiene el usuario en su documento: encabezados de grupo (se ignoran) y cálculos de los dos lados.
const BLK2 = `Cálculos defensivos
Sobrevive o queda debilitado según el roll
* 32+ Atk Tough Claws Lycanroc-Dusk Accelerock vs. 32 HP / 25 Def Charizard-Mega-Y: 180-216 (97.2 - 116.7%) -- 75% chance to OHKO
* 28+ Atk Life Orb Adaptability Basculegion Wave Crash vs. 32 HP / 25 Def Charizard-Mega-Y in Sun: 166-198 (89.7 - 107%) -- 37.5% chance to OHKO
* 32 Atk Aerodactyl Rock Slide vs. 32 HP / 25 Def Charizard-Mega-Y: 168-196 (90.8 - 105.9%) -- 25% chance to OHKO
* 32 SpA Gholdengo Power Gem vs. 32 HP / 0 SpD Charizard-Mega-Y: 168-200 (90.8 - 108.1%) -- 43.75% chance to OHKO
* 31 Atk Life Orb Garchomp Rock Tomb vs. 32 HP / 25 Def Charizard-Mega-Y: 177-208 (95.6 - 112.4%) -- 68.75% chance to OHKO
* 17 SpA Pelipper Weather Ball (100 BP Water) vs. 32 HP / 0 SpD Charizard-Mega-Y in Rain: 168-200 (90.8 - 108.1%) -- 50% chance to OHKO
Cálculos ofensivos
Debilita 80%+ de las veces
* 8 SpA Mega Charizard Y Heat Wave vs. 24 HP / 0 SpD Mega Metagross in Sun: 174-206 (97.2 - 115%) -- 87.5% chance to OHKO
* 8 SpA Charizard-Mega-Y Weather Ball (100 BP Fire) vs. 2 HP / 0 SpD Alakazam-Mega in Sun: 127-150 (96.2 - 113.6%) -- 81.25% chance to OHKO
Debilita depende del roll
* 8 SpA Charizard-Mega-Y Weather Ball (100 BP Fire) vs. 32 HP / 0 SpD Raichu-Mega-Y in Sun: 160-189 (95.8 - 113.1%) -- 75% chance to OHKO
* 8 SpA Charizard-Mega-Y Weather Ball (100 BP Fire) vs. 16 HP / 0 SpD Sneasler in Sun: 160-189 (93.5 - 110.5%) -- 62.5% chance to OHKO
No debilita en 80%+ de las veces
* 8 SpA Charizard-Mega-Y Ancient Power vs. 13 HP / 0 SpD Volcarona: 136-164 (78.6 - 94.7%) -- guaranteed 2HKO`;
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
    c.A(`(async () => { const out = P.calcsVs((await P.pcList()).filter(x => x.id === window.__a), 'Charizard-Mega-Y', ['Incineroar', 'Kingambit', 'Rillaboom'], P.regCur()); const f = out.map(o => o.foe + ':' + o.k).join(','); return f === 'Incineroar:off,Kingambit:def' ? 'OK contra los rivales: ' + f : 'FALLO contra los rivales: ' + f; })()`),
    // Construir equipo: la caja de cálculos del Pokémon elegido (pegar, editar, cambiar de lado y quitar).
    c.J(`(async () => { const t = await P.saveTeam({ name: 'Equipo cálculos', side: 'me', text: 'Charizard @ Charizardite Y\\nAbility: Blaze\\n- Heat Wave\\n- Solar Beam\\n- Protect\\n\\nGarchomp @ Choice Scarf\\nAbility: Rough Skin\\n- Earthquake\\n- Rock Slide' }); window.__t = t.id; await Sess.useTeam(t.id); Team.select(t.id, 0); show('equipo'); return 1; })()`, 2500),
    c.J(`(() => { $('#mtcPN').value = ''; $('#mtcPaste').value = 'OHKO al Pelipper: 252+ SpA Charizard-Mega-Y Solar Beam vs. 0 HP / 0 SpD Pelipper: 100-118%'; document.querySelector('[data-mtcpaste]').click(); return 1; })()`, 1500),
    c.A(`(() => { const r = [...document.querySelectorAll('#tbCalcs .mtcrow')].map(x => x.textContent); return r.some(t => t.includes('OHKO al Pelipper')) ? 'OK pegado en Construir equipo (' + r.length + ')' : 'FALLO pegar en el Teambuilder: ' + r.join(' | '); })()`),
    c.J(`(() => { $('#tbCalcs').scrollIntoView({ block: 'start' }); return 1; })()`, 500),
    c.C('calculos_teambuilder'),
    c.J(`(() => { const r = [...document.querySelectorAll('#tbCalcs .mtcrow')].find(x => x.textContent.includes('OHKO al Pelipper')); r.querySelector('[data-mtced]').click(); return 1; })()`, 1000),
    c.J(`(() => { $('#mtcN').value = 'Solar al Pelipper'; $('#mtcT').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return 1; })()`, 1500),
    c.A(`(() => { const t = [...document.querySelectorAll('#tbCalcs .mtcrow')].map(x => x.textContent); return t.some(x => x.includes('Solar al Pelipper')) && !document.querySelector('#tbCalcs [data-mtcflip], #v-pc [data-pcflip]') ? 'OK editado (sin ⇅: el lado lo dice el texto)' : 'FALLO editar: ' + t.join(' | '); })()`),
    // Espejo (Charizard contra Charizard): el lado cuyo reparto coincide con el tuyo. Título con «Título: cálculo». Un Kingambit rival no es el tuyo.
    c.A(`(() => { const mir = '32+ SpA Charizard-Mega-Y Ancient Power vs. 32 HP / 0 SpD Charizard-Mega-Y: 156-188 (84.3 - 101.6%)'; const bulky = P.parseSet('Charizard @ Charizardite Y\\nAbility: Blaze\\nEVs: 32 HP / 25 Def / 8 SpA / 1 Spe\\nTimid Nature\\n- Heat Wave'), special = P.parseSet('Charizard @ Charizardite Y\\nAbility: Blaze\\nEVs: 2 HP / 32 SpA / 32 Spe\\nModest Nature\\n- Heat Wave'); const a = P.calcSide(mir, 'Charizard', 'off', bulky), b = P.calcSide(mir, 'Charizard', 'def', special); const l = P.calcLine('OHKO al Pelipper: 252+ SpA Charizard-Mega-Y Solar Beam vs. 0 HP / 0 SpD Pelipper: 100-118%'), l2 = P.calcLine(mir); const team = [bulky, P.parseSet('Kingambit @ Occa Berry\\nAbility: Defiant\\nEVs: 32 HP / 2 Atk / 32 SpD\\nAdamant Nature\\n- Kowtow Cleave'), special]; team.push(P.parseSet('Whimsicott @ Focus Sash\\nAbility: Prankster\\n- Moonblast')); const as = MyTeam.assignCalcs([{ t: '+2 32+ Atk Black Glasses Kingambit Sucker Punch vs. 2 HP / 0 Def Charizard-Mega-Y: 159-187 (85.9 - 101%)', n: '' }], team, 3); const own = MyTeam.assignCalcs([{ t: '8 SpA Charizard-Mega-Y Heat Wave vs. 32 HP / 32 SpD Kingambit in Sun: 60-71%', n: '' }], team, 0); return a === 'def' && b === 'off' && l.n === 'OHKO al Pelipper' && l.t.startsWith('252+') && !l2.n && as[0].i === 2 && as[0].k === 'def' && own[0].i === 0 && own[0].k === 'off' ? 'OK espejo por reparto, título por línea y Kingambit rival al Charizard que encaja' : 'FALLO lado/título/detección: ' + [a, b, l.n, l2.n, JSON.stringify(as), JSON.stringify(own)].join(' · '); })()`),
    c.J(`(() => { const r = [...document.querySelectorAll('#tbCalcs .mtcrow')].find(x => x.textContent.includes('Solar al Pelipper')); r.querySelector('[data-mtcdel]').click(); return 1; })()`, 1500),
    c.A(`(() => [...document.querySelectorAll('#tbCalcs .mtcrow')].some(x => x.textContent.includes('Solar al Pelipper')) ? 'FALLO quitar' : 'OK quitado')()`),
    // Pegar un bloque con varios cálculos (viñetas y líneas en blanco): uno por línea, en su lado.
    c.J(`(() => { window.__blk = ${JSON.stringify(BLK)}; $('#mtcPN').value = ''; $('#mtcPaste').value = window.__blk; document.querySelector('[data-mtcpaste]').click(); return 1; })()`, 2000),
    c.A(`(async () => { const x = (await P.pcList()).find(y => y.id === window.__a); const L = (x.calcs || []).filter(z => /Charizard-Mega-Y( in [^:]+)?: 1[4-9]\\d-/.test(z.t)); const d = L.filter(z => z.k === 'def').length; return L.length === 7 && d === 7 ? 'OK bloque pegado: 7 cálculos defensivos' : 'FALLO bloque: ' + L.length + ' / def ' + d + ' · ' + L.map(z => z.k + ' ' + z.t.slice(0, 30)).join(' | '); })()`),
    c.C('calculos_bloque'),
    // De todo el equipo desde la pestaña de Charizard: el que no nombra a Charizard va a Garchomp (ofensivo).
    c.J(`(() => { $('#mtcPaste').value = '* 32 Atk Life Orb Garchomp Earthquake vs. 4 HP / 0 Def Incineroar: 60-71% -- guaranteed 2HKO'; document.querySelector('[data-mtcpaste]').click(); return 1; })()`, 2000),
    c.A(`(async () => { const hit = (await P.pcList()).filter(x => { const s = P.parseSet(x.text); return s && P.baseSpecies(s.species) === 'Garchomp' && (x.calcs || []).some(c => c.t.includes('Garchomp Earthquake vs. 4 HP') && c.k === 'off'); }); const m = (document.querySelector('.mtcbmsg') || {}).textContent || ''; return hit.length && /Garchomp/.test(m) ? 'OK detectado: a Garchomp, ofensivo · ' + m : 'FALLO detectar: ' + hit.length + ' · ' + m; })()`),
    // El documento entero (con encabezados): cada uno a su lado y por grupos (80 %+, según el roll, al revés).
    c.J(`(() => { window.__blk2 = ${JSON.stringify(BLK2)}; $('#mtcPaste').value = window.__blk2; document.querySelector('[data-mtcpaste]').click(); return 1; })()`, 2000),
    c.A(`(() => { const ORD = ['good2', 'good', 'mid', 'bad', 'bad2', 'none']; const dmg = r => { const m = r.querySelector('.mtct > span.nolang').textContent.match(/([\d.]+)\s*-\s*([\d.]+)\s*%/g); if (!m) return 1e9; const x = m[m.length - 1].match(/([\d.]+)\s*-\s*([\d.]+)/); return +x[2] * 1000 + +x[1]; }; const out = []; let ok = true; for (const sec of ['off', 'def']) { const mtcl = document.querySelector('#tbCalcs h3.mtck.' + sec + ' + .mtcl'); if (!mtcl) continue; let last = -1, prev = -Infinity; for (const el of mtcl.children) { if (el.classList.contains('cmove')) { last = 99; prev = -Infinity; continue; } if (el.classList.contains('cband')) { const b = el.className.split(' ')[1], o = ORD.indexOf(b); if (last !== 99 && o <= last) ok = false; last = o; prev = -Infinity; out.push(sec + ':' + b); continue; } const d = dmg(el) * (sec === 'off' ? -1 : 1); if (d < prev) ok = false; prev = d; } } return ok && out.length >= 4 && !document.querySelectorAll('#tbCalcs .cmove').length ? 'OK grupos de KO en orden (' + out.join(',') + ') ; defensivos de menor a mayor y ofensivos de mayor a menor' : 'FALLO orden: ' + out.join(','); })()`),
    // Un grupo tuyo: la línea de encabezado («Contra Trick Room») agrupa los cálculos que la siguen.
    c.J(`(() => { $('#mtcPaste').value = 'Contra Trick Room\\n* 8 SpA Charizard-Mega-Y Heat Wave vs. 32 HP / 0 SpD Hatterene in Sun: 150-178 (90 - 106%) -- 37.5% chance to OHKO'; document.querySelector('[data-mtcpaste]').click(); return 1; })()`, 2000),
    c.A(`(() => { const h = [...document.querySelectorAll('#tbCalcs .cmove')].map(x => x.textContent); const r = [...document.querySelectorAll('#tbCalcs .mtcrow')].find(x => x.textContent.includes('Hatterene')); const col = r && r.querySelector('.cme') && r.querySelector('.cmvn') && r.querySelector('.cfoe') && r.querySelector('.cmvn').textContent === 'Heat Wave'; const plain = r && r.querySelector('.mtct > span.nolang').textContent === '8 SpA Charizard-Mega-Y Heat Wave vs. 32 HP / 0 SpD Hatterene in Sun: 150-178 (90 - 106%) -- 37.5% chance to OHKO'; return h.join() === 'Contra Trick Room' && col && plain ? 'OK grupo tuyo y colores (ataque, tu Pokémon, rival) sin cambiar el texto' : 'FALLO grupo/colores: ' + h.join('|') + ' ' + col + ' ' + plain; })()`),
    // Construir equipo: las notas del equipo antes de los cálculos y, debajo, las velocidades (calculadora: superas / no superas).
    c.A(`(() => { const n = document.querySelector('#v-equipo .tbnotes'), k = document.querySelector('#tbCalcs'); return n && k && (n.compareDocumentPosition(k) & Node.DOCUMENT_POSITION_FOLLOWING) ? 'OK notas antes de los cálculos' : 'FALLO orden notas/cálculos'; })()`),
    c.J(`(() => { $('#spdFoe').value = 'Garchomp'; $('#spdFoe').dispatchEvent(new Event('input', { bubbles: true })); $('#spdInv').value = 'zero'; $('#spdCond').value = 'n'; document.querySelector('[data-spdadd]').click(); return 1; })()`, 1500),
    c.J(`(() => { $('#spdFoe').value = 'Garchomp'; $('#spdInv').value = 'zero'; $('#spdCond').value = 'tr'; document.querySelector('[data-spdadd]').click(); return 1; })()`, 1500),
    c.J(`(() => { $('#spdFoe').value = 'Garchomp'; $('#spdInv').value = 'max'; $('#spdCond').value = 'tw'; document.querySelector('[data-spdadd]').click(); return 1; })()`, 1500),
    c.A(`(() => { const r = [...document.querySelectorAll('.spdedit .spdrow')].map(x => x.className.split(' ')[1]); return r.length === 3 && r.includes('out') && r.includes('under') ? 'OK velocidades: ' + r.join(',') : 'FALLO velocidades: ' + r.join(','); })()`),
    // Editar uno: velocidad exacta (Garchomp Adamant a 163) y una nota.
    c.J(`(() => { const r = [...document.querySelectorAll('.spdedit .spdrow')].find(x => !x.querySelector('.spdcond')); r.querySelector('[data-spded]').click(); return 1; })()`, 1200),
    c.J(`(() => { $('#spdInv').value = 'cus'; $('#spdInv').dispatchEvent(new Event('change', { bubbles: true })); $('#spdVal').value = '163'; $('#spdVal').dispatchEvent(new Event('input', { bubbles: true })); $('#spdLbl').value = 'Adamant'; document.querySelector('[data-spdadd]').click(); return 1; })()`, 1500),
    c.A(`(() => { const r = [...document.querySelectorAll('.spdedit .spdrow')]; const ad = r.find(x => x.textContent.includes('Adamant')); return r.length === 3 && ad && /120\\s*vs\\s*163/.test(ad.textContent) && ad.classList.contains('under') ? 'OK editado: Garchomp Adamant a 163, no lo superas' : 'FALLO editar velocidad: ' + r.map(x => x.textContent).join(' | '); })()`),
    c.A(`(async () => { const d = await Doc.generate(await P.teamById(window.__t), false); const h = d.pages.flatMap(p => p.blocks).filter(b => b.type === 'spd').map(b => b.html).join(''); return /dspd/.test(h) && /Adamant/.test(h) && /163/.test(h) ? 'OK velocidades en el Documento' : 'FALLO velocidades en el Documento'; })()`),
    c.J(`(() => { $('.spdedit').scrollIntoView({ block: 'start' }); return 1; })()`, 500),
    c.C('calculos_velocidad'),
    c.A(`(async () => { const d = await Doc.generate({ id: 'tx', name: 'x', side: 'me', text: 'Garchomp @ Life Orb\\nAbility: Rough Skin\\nEVs: 32 Atk / 32 Spe\\nJolly Nature\\n- Earthquake' }, false); const h = d.pages.flatMap(p => p.blocks).map(b => b.html).join(''); return /class="nup"[^>]*>Vel/.test(h) && /class="ndown"[^>]*>AtE/.test(h) ? 'OK Documento: Vel en verde, AtE en rojo (Jolly)' : 'FALLO naturaleza en el Documento'; })()`),
    // Resumen: solo para mirar (sin editar) y un botón para ir a editarlos.
    c.J(`(() => { show('miequipo'); return 1; })()`, 2000),
    c.A(`(() => { const n = document.querySelectorAll('#v-miequipo .mtcrow').length, ed = document.querySelectorAll('#v-miequipo [data-mtced], #v-miequipo [data-mtcdel]').length; return n >= 10 && !ed && document.querySelector('[data-mtgoedit]') && document.querySelectorAll('#v-miequipo .spdview .spdrow').length === 3 ? 'OK Resumen solo para mirar (' + n + ')' : 'FALLO Resumen: ' + n + ' filas, ' + ed + ' botones'; })()`),
    c.A(`(() => { const ch = [...document.querySelectorAll("#v-miequipo .spdview .spdme .spdmech")].map(x => x.textContent); const n = ch.find(t => /^(Normal|Choice Scarf)/.test(t)), tw = ch.find(t => /^Tailwind/.test(t)); return n && tw && parseInt(tw.replace(/\\D+/, "")) === 2 * parseInt(n.replace(/\\D+/, "")) ? "OK velocidad propia en Resumen: " + ch.join(" | ") : "FALLO velocidad propia: " + ch.join(" | "); })()`),
    c.A(`(() => { const t = { text: "Venusaur @ Life Orb\\nAbility: Chlorophyll\\nEVs: 32 Spe\\nTimid Nature\\n- Giga Drain\\n\\nTorkoal @ Charcoal\\nAbility: Drought\\n- Eruption\\n- Trick Room\\n\\nWhimsicott @ Focus Sash\\nAbility: Prankster\\n- Tailwind\\n" }; const m = P.parseTeam(t.text).sets[0], L = MyTeam.spdMe(t, m), g = k => L.find(o => o.lbl.startsWith(k)) || {}; return g("Normal").v && g("Chlorophyll").v === 2 * g("Normal").v && /Torkoal/.test(g("Chlorophyll").src) && /Whimsicott/.test(g("Tailwind").src) && /Torkoal/.test(g("Trick Room").src) ? "OK velocidad según el equipo" : "FALLO velocidad según el equipo: " + JSON.stringify(L); })()`),
    c.A(`(() => { const a = P.calcSide("20+ Atk Sneasler Dire Claw vs. 16 HP / 13 Def Floette-Mega: 140-168 (84.8 - 101.8%)", "Floette-Mega"), b = P.calcSide("32+ SpA Life Orb Glimmora Sludge Bomb vs. 16 HP / 0 SpD Mega Floette: 159-190 (96.3 - 115.1%)", "Floette-Mega"), c2 = P.calcSide("15+ SpA Fairy Aura Floette-Mega Light of Ruin vs. 32 HP / 0 SpD Rillaboom: 244-288", "Floette-Mega"); return a === "def" && b === "def" && c2 === "off" ? "OK Floette-Mega: defensivo y ofensivo bien" : "FALLO Floette-Mega: " + [a, b, c2]; })()`),
    c.A(`(() => { const sets = P.parseTeam('Floette-Mega @ Floettite\\nAbility: Fairy Aura\\n- Moonblast\\n\\nBasculegion @ Mystic Water\\nAbility: Adaptability\\n- Wave Crash\\n\\nKingambit @ Occa Berry\\nAbility: Defiant\\n- Kowtow Cleave').sets; const t = '15+ SpA Fairy Aura Floette-Mega Light of Ruin vs. 0 HP / 0 SpD Basculegion: 231-273 (118.4 - 140%) -- guaranteed OHKO'; const a = MyTeam.assignCalcs([{ t }], sets, 0)[0]; return a.i === 0 && a.k === 'off' ? 'OK pegar: el cálculo de Floette-Mega contra Basculegion va a Floette' : 'FALLO pegar Floette: ' + JSON.stringify(a); })()`),
    c.J(`(async () => { const id = 'tfx' + Date.now(), text = 'Floette-Mega @ Floettite\\nAbility: Fairy Aura\\n- Moonblast\\n\\nBasculegion @ Mystic Water\\nAbility: Adaptability\\n- Wave Crash'; const T = await P.teams(); await DB.set('equipos', [...T, { id, name: 'FX', side: 'me', text, reg: P.regCur() }]); const L = await P.pcList(); const t = '15+ SpA Fairy Aura Floette-Mega Light of Ruin vs. 0 HP / 0 SpD Basculegion: 231-273 (118.4 - 140%) -- guaranteed OHKO', d = '252 Atk Kingambit Kowtow Cleave vs. 0 HP / 0 Def Basculegion: 100-120 (50 - 60%)'; await DB.set('pc', [{ id: 'pfx1', side: 'me', box: 'FX', text: 'Basculegion @ Mystic Water\\nAbility: Adaptability\\n- Wave Crash', reg: P.regCur(), auto: id + '|basculegion', calcs: [{ t, k: 'def' }, { t: d, k: 'def' }] }, ...L]); window.__fx = id; return 1; })()`, 400),
    c.A(`(async () => { const n = await MyTeam.fixForms(true); const L = await P.pcList(), b = L.find(x => x.id === 'pfx1'), f = L.find(x => x.id !== 'pfx1' && /^Floette/.test(x.text) && (x.calcs || []).some(c => c.t.includes("Light of Ruin vs. 0 HP / 0 SpD Basculegion"))); return b.calcs.length === 1 && /Kingambit/.test(b.calcs[0].t) && f && f.calcs.find(c => /Basculegion/.test(c.t)).k === 'off' ? 'OK arreglo: el cálculo de Floette pasa de Basculegion a Floette (' + n + ')' : 'FALLO arreglo: ' + n + ' ' + JSON.stringify([b && b.calcs, f && f.calcs]); })()`),
    // Un cálculo guardado → la Calculadora (botón 🧮): tu Pokémon de tu equipo, el rival como dice el texto, el ataque y el campo.
    c.J(`(async () => { const id = 'tgo' + Date.now(), text = 'Floette-Mega @ Floettite\\nAbility: Flower Veil\\nEVs: 32 HP / 2 Def / 32 SpA\\nModest Nature\\n- Light of Ruin\\n- Moonblast\\n- Protect\\n- Calm Mind\\n\\nBasculegion @ Mystic Water\\nAbility: Adaptability\\n- Wave Crash'; const T = await P.teams(); await DB.set('equipos', [...T, { id, name: 'GO', side: 'me', text, reg: P.regCur() }]); const L = await P.pcList(); await DB.set('pc', [{ id: 'pgo1', side: 'me', box: 'GO', text: 'Floette-Mega @ Floettite\\nAbility: Flower Veil\\nEVs: 32 HP / 2 Def / 32 SpA\\nModest Nature\\n- Light of Ruin\\n- Moonblast\\n- Protect\\n- Calm Mind', reg: P.regCur(), auto: id + '|floettemega', calcs: [{ t: '15+ SpA Fairy Aura Floette-Mega Light of Ruin vs. 0 HP / 0 SpD Basculegion: 231-273 (118.4 - 140%) -- guaranteed OHKO', k: 'off' }, { t: '+1 32+ Atk Life Orb Garchomp Earthquake vs. 32 HP / 2 Def Floette-Mega in Sand through Reflect: 40-48 (24.2 - 29%)', k: 'def' }] }, ...L]); window.__go = id; Calc.reloadTeams(); return 1; })()`, 800),
    c.J(`MyTeam.openCalc('pgo1|1'); 1`, 3000),
    c.A(`(() => { const st = CalcStudy.state(), S = st.S, f = st.foe[S.selFoe] || {}, m = st.me[S.selMe] || {}; const d = (document.querySelector('#calcPage .sddesc') || {}).textContent || ''; return VIEW === 'calc' && S.teamMe === window.__go && /Floette/.test(m.species) && f.species === 'Garchomp' && f.item === 'Life Orb' && f.sp[1] === 32 && f.nature === 'Adamant' && f.boosts.atk === 1 && S.selMove && S.selMove[0] === 'foe' && S.selMove[1] === 'Earthquake' && st.field.weather === 'Sand' && st.field.me.ref && /Garchomp Earthquake vs/.test(d) ? 'OK cálculo defensivo en la Calculadora: ' + d.slice(0, 120) : 'FALLO cálculo a la Calculadora: ' + JSON.stringify({ v: VIEW, tm: S.teamMe === window.__go, m: m.species, f: [f.species, f.item, f.sp, f.nature, f.boosts], mv: S.selMove, fi: st.field.weather, ref: st.field.me.ref, d }); })()`),
    c.C('calc_desde_calculo'),
    c.J(`MyTeam.openCalc('pgo1|0'); 1`, 3000),
    c.A(`(() => { const st = CalcStudy.state(), S = st.S, f = st.foe[S.selFoe] || {}; const d = (document.querySelector('#calcPage .sddesc') || {}).textContent || ''; return f.species === 'Basculegion' && /Fairy Aura/.test(d) && S.selMove[0] === 'me' && S.selMove[1] === 'Light of Ruin' && !st.field.weather && /Light of Ruin vs/.test(d) ? 'OK cálculo ofensivo en la Calculadora: ' + d.slice(0, 120) : 'FALLO ofensivo a la Calculadora: ' + JSON.stringify({ f: f.species, mv: S.selMove, w: st.field.weather, d }); })()`),
    c.A(`(() => { const n = document.querySelector('#v-miequipo .mtc .mtnotes'); return n && !document.querySelector('#mtNotes') ? 'OK notas del equipo bajo los movimientos, solo para leer' : 'FALLO notas en Resumen'; })()`),
    c.C('calculos_miequipo'),
    c.C('calculos_grupos'),
    // Jugar: pestaña «Tu equipo» del panel lateral, con la ficha y los cálculos por grupos.
    c.J(`(() => { show('jugar'); if ($('#calcPanel').classList.contains('closed')) $('#calcToggle').click(); document.querySelector('[data-cpane="team"]').click(); return 1; })()`, 2000),
    c.A(`(() => { const t = $('#teamSide'); return !t.classList.contains('hide') && $('#calcBody').classList.contains('hide') && t.querySelectorAll('.tsdpk').length === 2 && t.querySelectorAll('.cband').length >= 4 && t.querySelectorAll('.cmove').length === 1 ? 'OK Tu equipo en Jugar' : 'FALLO Tu equipo en Jugar: ' + t.textContent.slice(0, 200); })()`),
    c.C('calculos_jugar_equipo'),
    c.J(`(() => { document.querySelector('[data-tsdsel="1"]').click(); return 1; })()`, 1000),
    c.A(`(() => $('#teamSide .tsdmon').textContent.includes('Garchomp') ? 'OK Garchomp en el lateral' : 'FALLO elegir otro')()`),
    c.A(`(() => { const r = [...document.querySelectorAll('#teamSide .mtcrow')]; const spr = r.filter(x => x.querySelector('.cdeco img')).length, ko = r.filter(x => x.querySelector('.cko[data-ko]')).length; return r.length && spr >= r.length - 1 && ko === r.length ? 'OK sprite del rival y resultado en ' + spr + '/' + r.length : 'FALLO sprites/resultado ' + spr + ' ' + ko + '/' + r.length; })()`),
    // El Documento: la hoja de Charizard con sus cálculos ordenados (grupos, ataque, rival) y el texto intacto.
    c.A(`(async () => { const t = await P.teamById(window.__t), d = await Doc.generate(t, false); const b = d.pages.flatMap(p => p.blocks).find(x => x.type === 'calcs' && /Charizard/.test(x.calcs || '')); const box = document.createElement('div'); box.innerHTML = b ? b.html : ''; const n = box.querySelectorAll('li.dcalc').length, bands = box.querySelectorAll('li.dband').length, mv = box.querySelectorAll('li.dmvh').length, txt = [...box.querySelectorAll('li.dcalc')].every(li => / vs\\.? /.test(li.textContent) && !/OHKO.*OHKO/.test(li.textContent.replace(/chance to OHKO|guaranteed OHKO/, ''))); return n >= 10 && bands >= 3 && mv >= 1 && txt ? 'OK Documento ordenado: ' + n + ' cálculos, ' + bands + ' grupos, ' + mv + ' ataques' : 'FALLO Documento: ' + n + ' ' + bands + ' ' + mv + ' ' + txt; })()`),
    c.J(`(() => { show('doc'); return 1; })()`, 3000),
    c.J(`(() => { const b = $('#dGen'); if (b) b.click(); return 1; })()`, 3000),
    c.J(`(() => { const l = [...document.querySelectorAll('#v-doc [data-page], #v-doc .dtoc a, #v-doc .dtoc button, #v-doc [data-pg]')].find(x => /Charizard/.test(x.textContent)); if (l) l.click(); return !!l; })()`, 1500),
    c.J(`(() => { const d = document.querySelector('#v-doc .dcl .dband'); if (d) d.scrollIntoView({ block: 'start' }); return !!d; })()`, 800),
    c.C('calculos_documento'),
    c.A(`(async () => { const d = await Doc.generate(await P.teamById(window.__t), false); return d.pages.some(p => p.title === 'Cálculos más importantes') && d.pages.some(p => p.blocks.some(b => /Cálculos más importantes|Most important calcs/.test(b.html))) ? 'OK «Cálculos más importantes» en el Documento' : 'FALLO título del Documento'; })()`),
    // Matchups: el cuadro «A tener en cuenta» enseña 5 líneas y, si hay más, sale la barra.
    c.J(`(() => { show('mu'); return 1; })()`, 2000),
    c.J(`(() => { const b = document.querySelector('[data-muadd="blank"]'); if (b) b.click(); return !!b; })()`, 1500),
    c.J(`(() => { const t = document.querySelector('.munotes textarea[data-mf="notes"]'); if (!t) return 0; t.value = Array.from({ length: 12 }, (_, i) => 'Línea ' + (i + 1) + ': qué vigilar en este matchup y cómo jugarlo.').join('\\n'); t.dispatchEvent(new Event('input', { bubbles: true })); return 1; })()`, 800),
    c.A(`(() => { const t = document.querySelector('.munotes textarea[data-mf="notes"]'); if (!t) return 'FALLO sin matchup'; const lh = parseFloat(getComputedStyle(t).lineHeight), lines = (t.clientHeight - 16) / lh; return lines > 4.6 && lines < 5.6 && t.scrollHeight > t.clientHeight + 20 ? 'OK 5 líneas a la vista y barra desde la 6.ª (' + lines.toFixed(1) + ')' : 'FALLO cuadro: ' + lines.toFixed(1) + ' líneas, ' + t.clientHeight + ' / ' + t.scrollHeight; })()`),
    c.C('calculos_matchups'),
    c.J(`(() => { document.querySelector('[data-cpane="calc"]').click(); return !$('#calcBody').classList.contains('hide') ? 1 : 0; })()`, 500),
    // En Mi PC, en Garchomp (automático): el de Garchomp atacando va a ofensivos.
    c.J(`(() => { show('pc'); return 1; })()`, 1500),
    c.J(`(() => { if ($('#pdCalc')) return 1; const b = document.querySelector('[data-psel="' + window.__b + '"]'); if (b) b.click(); return !!b; })()`, 1200),
    c.J(`(() => { $('#pdCalc').value = window.__blk; document.querySelector('[data-pcadd]').click(); return 1; })()`, 1500),
    c.A(`(async () => { const x = (await P.pcList()).find(y => y.id === window.__b); const g = (x.calcs || []).find(z => z.t.startsWith('32 Atk Life Orb Garchomp')); return (x.calcs || []).length >= 9 && g && g.k === 'off' ? 'OK Mi PC: 7 más, el de Garchomp en ofensivos' : 'FALLO Mi PC: ' + (x.calcs || []).length + ' ' + JSON.stringify(g); })()`),
    c.J(`(async () => { localStorage.removeItem('msCalcClip'); await DB.set('equipos', (await P.teams()).filter(t => t.id !== window.__t)); const L = (await P.pcList()).filter(x => x.id !== window.__a && x.id !== window.__b); await DB.set('pc', L); return 1; })()`, 500)
  ]
};
