'use strict';
/*
 * Macar Showdown · Tu equipo.
 * El equipo con el que juegas, montado: cada Pokémon con su objeto, habilidad y movimientos. Arriba se cambia por
 * otro de tus equipos; abajo se actualiza con un Pokepaste (sus partidas se quedan) o se guarda como equipo nuevo.
 * Tu usuario de Showdown, copiarlo o subirlo a Pokepaste y abrirlo en el Teambuilder.
 */
/* global $, esc, spr, api, P, SET, VIEWS, show, Calc, Team, Start, Sess, load, I18N, Undo, DB, newId */

const MyTeam = (() => {
  const V = { msg: '', ok: true, paste: '', url: '', link: '', sel: 0, name: '', ed: null, cbmsg: '' };

  /** Los cálculos de Mi PC de un Pokémon (sin repetir), con dónde están para poder cambiarlos: [{ id, i, c, k }]. */
  function calcsOf(PC, species, m) {
    const id = P.monKey(species), seen = new Set(), out = [];
    for (const x of PC) {
      if ((x.side || 'me') !== 'me') continue;
      const s = P.parseSet(x.text);
      if (!s || s.bad || P.monKey(s.species) !== id) continue;
      (x.calcs || []).forEach((c, i) => { if (seen.has(c.t)) return; seen.add(c.t); out.push({ id: x.id, i, c, k: P.calcRole(c, s.species, s), fit: !m || P.calcFits(c, m) }); });
    }
    // Compartidos (0.35.8): de otro Pokémon tuyo, en los que sale este con un set que cuadra (from = de quién son).
    if (m) for (const o of P.sharedCalcs(PC, m)) { if (seen.has(o.c.t)) continue; seen.add(o.c.t); out.push({ ...o, fit: true }); }
    return out;
  }
  /** Cambia los cálculos de un set de Mi PC (`fn` recibe la lista y la devuelve cambiada). */
  async function editCalcs(pcId, fn) {
    const L = (await P.pcList()).slice(), j = L.findIndex(x => x.id === pcId);
    if (j < 0) return false;
    L[j] = { ...L[j], calcs: fn((L[j].calcs || []).slice()), up: Date.now() };
    await DB.set('pc', L);
    return true;
  }
  /**
   * Un cálculo de Mi PC a la Calculadora (botón 🧮 de cada cálculo): tu Pokémon como está en tu equipo (el de su caja o,
   * si no, el que juegas), el rival como dice el texto, el ataque y el campo.
   */
  async function openCalc(ref) {
    const [pid, i, tid0, sp0] = String(ref).split('|'), x = (await P.pcList()).find(y => y.id === pid), c = x && (x.calcs || [])[+i];
    const s = c && P.parseSet(x.text);
    if (!s || s.bad) return false;
    // Con equipo y Pokémon (0.36): ese Pokémon como está ahora en ese equipo (rehacer un cálculo que no cuadra, o uno compartido).
    if (tid0 && sp0) {
      const t = await P.teamById(tid0), m = t && P.parseTeam(t.text).sets.find(y => P.monKey(y.species) === P.monKey(sp0));
      if (m) { show('calc'); return Calc.fromCalc({ t: c.t, k: P.calcWhere(c.t, m) || P.calcRole(c, s.species, s), mine: m, teamId: t.id }); }
    }
    const same = t => t && P.parseTeam(t.text).sets.find(m => P.monKey(m.species) === P.monKey(s.species));
    let mine = s, teamId = '';
    for (const tid of [String(x.auto || '').split('|')[0], SET.teamId]) { const t = tid && await P.teamById(tid), m = same(t); if (m) { mine = m; teamId = t.id; break; } }
    // Primero la página (al venir de Equipo, la Calculadora sigue a ese equipo) y luego el cálculo encima.
    show('calc');
    return Calc.fromCalc({ t: c.t, k: P.calcRole(c, s.species, s), mine, teamId });
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-calcgo]'); if (b) { e.stopPropagation(); openCalc(b.dataset.calcgo); } }, true);
  /**
   * El set de Mi PC donde van los cálculos nuevos de este Pokémon: la caja de tu equipo (si no está, se crea). Nunca el de
   * otro equipo (1.0.1): los cálculos de un Pokémon acababan en el del mismo nombre de otro equipo.
   */
  async function pcFor(team, m) {
    if (typeof PC !== 'undefined') await PC.sync();
    const L = (await P.pcList()).slice(), key = `${team.id}|${P.toID(m.species)}`;
    const hit = L.find(x => x.auto === key);
    if (hit) return hit.id;
    const bx = String(team.name || '').slice(0, 40);
    const v = { id: newId('s'), name: '', notes: '', side: 'me', box: bx, abox: bx, text: P.exportSet(P.cleanSet(m)), reg: P.regOf(team), up: Date.now(), auto: key };
    await DB.set('pc', [v, ...L]);
    return v.id;
  }
  /**
   * Arreglo (0.34.15): hasta ahora, al pegar cálculos, un Pokémon cuyo nombre en el cálculo no es el de su base en el
   * motor (Floette-Mega → «Floette-Eternal») no se reconocía y el cálculo iba a otro de tu equipo que salía en él (su
   * Kingambit, Basculegion…). Los que atacan con ese Pokémon de tu equipo y no con el suyo se pasan a él. Sin marca:
   * después de pasarlos ya no queda nada que mover.
   */
  let fixed = false;
  async function fixForms(force) {
    if (fixed && !force) return 0;
    fixed = true;
    const teams = await P.teams(), L = (await P.pcList()).slice(), moves = [];
    let changed = false;
    L.forEach((x, j) => {
      const [tid] = String(x.auto || '').split('|'), team = tid && teams.find(t => t && t.id === tid);
      if (!team || !(x.calcs || []).length) return;
      const own = P.parseSet(x.text);
      if (!own || own.bad) return;
      const sets = P.parseTeam(team.text).sets, ob = P.toID(P.baseSpecies(own.species)), keep = [];
      for (const c of x.calcs) {
        const mm = String(c.t || '').match(/^(.*?)\svs\.?\s(.*?)(?::\s|$)/i);
        const y = mm && !P.calcHas(mm[1], own.species) && sets.find(s => P.toID(P.baseSpecies(s.species)) !== ob && P.calcHas(mm[1], s.species) && !mm[1].toLowerCase().includes(P.baseSpecies(s.species).toLowerCase()));
        if (y) moves.push({ team, y, c }); else keep.push(c);
      }
      if (keep.length !== x.calcs.length) { L[j] = { ...x, calcs: keep, up: Date.now() }; changed = true; }
    });
    if (!changed) return 0;
    await DB.set('pc', L);
    for (const { team, y, c } of moves) {
      const id = await pcFor(team, y);
      await editCalcs(id, C => (C.some(z => z.t === c.t) ? C : [...C, { ...c, k: 'off' }]));
    }
    return moves.length;
  }

  /*
   * ---------- Cálculos de un Pokémon, por grupos ----------
   * En Resumen y en Jugar solo para mirar; en Construir equipo (`edit`) se pegan (de uno o de todo el equipo: la app
   * detecta de qué Pokémon es cada uno y si es ofensivo o defensivo), se editan, cambian de lado y se quitan.
   */
  function calcLists(PC, m, edit, tid) {
    const go = o => `${o.id}|${o.i}${tid ? `|${tid}|${m.species}` : ''}`;
    // Solo los que cuadran con este set (puntos, naturaleza, objeto y habilidad que dice el texto); los demás no salen (0.36.3).
    // Los de la caja de este equipo primero: así ✎ y × cambian los suyos y no los de otro equipo.
    const own = x => (tid && String(x.auto || '').startsWith(`${tid}|`) ? 0 : 1);
    const all = calcsOf(PC.slice().sort((a, b) => own(a) - own(b)), m.species, m).filter(o => o.fit);
    const form = o => `<div class="mtcform"><input id="mtcG" maxlength="60" placeholder="Grupo (opcional)" value="${esc(o.c.g || '')}" title="Un grupo tuyo, p. ej. «Daño con Aqua Jet»; vacío = en los grupos de KO"><input id="mtcN" maxlength="80" placeholder="Título (opcional)" value="${esc(o.c.n || '')}"><input id="mtcT" maxlength="400" value="${esc(o.c.t)}"><button class="btn sm primary" data-mtcsave="${o.id}:${o.i}">Guardar</button><button class="btn sm" data-mtccancel="1">Cancelar</button></div>`;
    const row = (o, b) => (edit && V.ed === `${o.id}:${o.i}` ? form(o) : `<div class="mtcrow cb-${P.calcBand(o.c.t, o.k) || 'none'}">${P.calcDeco(o.c.t, o.k)}<span class="mtct">${o.c.n ? `<b class="nolang">${esc(o.c.n)}</b>` : ''}<span class="nolang">${P.calcHTML(o.c.t, o.k)}</span>${o.from ? `<em class="mtcfrom" title="${typeof I18N !== 'undefined' && I18N.lang === 'en' ? `Saved in your ${esc(o.from)}: it also applies to this one, because its set matches the calc` : `Guardado en tu ${esc(o.from)}: también vale para este, porque su set cuadra con el cálculo`}">↔ <span class="nolang">${esc(o.from)}</span></em>` : ''}</span><button class="dbtn calcgo" data-calcgo="${go(o)}" title="Abrirlo en la Calculadora para analizarlo">🧮</button>${edit && !o.from ? `<button class="dbtn" data-mtced="${o.id}:${o.i}" title="Editar el cálculo, su grupo o su título">✎</button><button class="dbtn" data-mtcdel="${o.id}:${o.i}" title="Quitar">×</button>` : ''}</div>`);
    const list = k => { const L = all.filter(o => o.k === k); return `<div class="mtcsec"><h3 class="mtck ${k}">${k === 'off' ? 'Cálculos ofensivos clave' : 'Cálculos defensivos clave'} <span class="note">${L.length || ''}</span></h3>${L.length ? `<div class="mtcl">${P.calcBands(L, k).map(g => `${P.groupHead(g)}${P.bandHead(g)}${g.L.map(o => row(o, g.b)).join('')}`).join('')}</div>` : `<p class="note">${edit ? 'Ninguno todavía.' : k === 'off' ? 'Ninguno. Añádelos en Construir equipo o, en la Calculadora, «Cálculo a Mi PC».' : 'Ninguno. Añádelos en Construir equipo o, en la Calculadora, «Cálculo a Mi PC».'}</p>`}</div>`; };
    const LG = typeof I18N !== 'undefined' && I18N.lang === 'en' ? ['Your Pokémon', 'Move', 'Opponent', 'Result'] : ['Tu Pokémon', 'Ataque', 'Rival', 'Resultado'];
    return `${all.length ? `<div class="calclegend nolang"><span class="cme">${LG[0]}</span><span class="cmvn">${LG[1]}</span><span class="cfoe">${LG[2]}</span><span class="cres">${LG[3]}</span></div>` : ''}<div class="mtcsecs${edit ? '' : ' ro'}">${list('off')}${list('def')}</div>`;
  }
  /** La caja de cálculos del Teambuilder para el Pokémon elegido (`slot`) de `team`. */
  async function calcBox(team, slot) {
    const sets = P.parseTeam(team.text).sets, m = sets[slot];
    if (!m || !m.species) return '';
    const PC = await P.pcReg(P.regOf(team));
    return `<div class="card mtcalcs calcedit" data-team="${esc(team.id)}" data-slot="${slot}"><h2>Cálculos de <span class="nolang">${esc(m.species)}</span> <span class="note">· se guardan en Mi PC</span></h2>
      <div class="cbpaste"><textarea id="mtcPaste" rows="3" placeholder="Pega aquí tus cálculos, uno por línea (de este Pokémon o de todo el equipo): la app detecta de qué Pokémon es cada uno y si es ofensivo o defensivo"></textarea>
        <div class="row-btns"><input id="mtcPN" maxlength="60" placeholder="Grupo (opcional)" value="${esc(V.cbg || '')}" style="width:200px" title="Un grupo tuyo para estos cálculos, p. ej. «Daño con Aqua Jet»"><button class="btn sm primary" data-mtcpaste="1">Guardar cálculos</button>${V.cbmsg ? `<span class="okmsg mtcbmsg">${V.cbmsg}</span>` : ''}</div><p class="note cbtip">Se ordenan solos en los grupos de KO (100 %, 75 %, roll…) y, dentro, por daño (defensivos de menor a mayor, ofensivos de mayor a menor). Para un grupo tuyo (p. ej. «Daño con Aqua Jet»), pon una línea con su nombre encima de sus cálculos o escríbelo en «Grupo». Ofensivo o defensivo lo decide la app según dónde sale tu Pokémon.</p></div>
      ${calcLists(PC, m, true, team.id)}</div>`;
  }
  /**
   * Reparte los cálculos pegados ([{ t, n }]) entre los Pokémon del equipo. Cada uno va a un solo Pokémon: el elegido si
   * sale en el cálculo; si no, el de tu equipo que sale y más se parece (reparto y objeto: un Kingambit rival con otro
   * reparto no es el tuyo); si no sale ninguno, el elegido. El lado: dónde sale tu Pokémon (en un espejo, por el reparto).
   */
  function assignCalcs(T, sets, slot) {
    const out = [];
    for (const o of T) {
      const t = o.t, mm = t.match(/^(.*?)\svs\.?\s(.*?)(?::\s|$)/i), hits = [];
      if (mm) sets.forEach((x, i) => {
        if (!P.calcHas(mm[1], x.species) && !P.calcHas(mm[2], x.species)) return;
        const k = P.calcSide(t, x.species, 'def', x), seg = k === 'off' ? mm[1] : mm[2];
        let sc = P.spreadScore(P.spreadOf(seg), x);
        if (x.item && seg.toLowerCase().includes(x.item.toLowerCase())) sc += 3;
        hits.push({ i, k, sc });
      });
      // Si sale el que tienes elegido, es suyo (lo pegas en su pestaña). Si no, el de tu equipo que más encaja.
      const h = hits.find(z => z.i === slot) || hits.sort((a, b) => b.sc - a.sc)[0] || { i: slot, k: P.calcSide(t, (sets[slot] || {}).species, 'off', sets[slot]) };
      out.push({ i: h.i, t, n: o.n, g: o.g, k: h.k });
    }
    return out;
  }

  /*
   * ---------- Velocidades de cada Pokémon (los que superas y los que no) ----------
   * Se guardan en el equipo: team.spd[id del Pokémon] = { note, list: [{ foe, inv, cond }] }. El resultado se calcula al
   * pintarlo (si cambias los puntos de tu Pokémon, se pone al día solo). En el Teambuilder se añaden con la calculadora;
   * en Resumen, Jugar y el Documento solo se ven.
   */
  const SPD_INV = [['max', '32+ Vel (máx.)'], ['neu', '32 Vel neutra'], ['zero', '0 Vel neutra'], ['min', '0− Vel (mín.)'], ['use', 'El más usado'], ['cus', 'Personalizada (vel. exacta)']];
  const SPD_COND = [['n', 'Normal'], ['tw', 'Tu Tailwind'], ['ftw', 'Su Tailwind'], ['tr', 'Trick Room'], ['sc', 'Él con Choice Scarf'], ['me1', 'Tú +1'], ['foe1', 'Él −1 (Icy Wind…)']];
  const spdKey = m => P.toID(P.baseSpecies((m && m.species) || ''));
  let SU = null, ST = null;
  function spdLoad() { if (SU === null) { SU = false; Promise.all([P.usage(), P.tour()]).then(([u, t]) => { SU = u; ST = t; }).catch(() => {}); } }
  /** El set del rival con la inversión elegida (o el más usado, si hay datos). */
  function spdFoe(foe, inv) {
    const sp = P.calcSpecies(foe);
    if (!sp) return null;
    if (inv === 'use' && SU) { const s = P.tourSet(ST, SU, sp) || P.usageSet(SU, sp); if (s) return s; }
    const m = P.blankMon(sp), i = P.STATS.indexOf('spe');
    m.sp = [0, 0, 0, 0, 0, 0]; m.sp[i] = inv === 'zero' || inv === 'min' ? 0 : 32;
    m.nature = inv === 'max' || inv === 'use' ? 'Timid' : inv === 'min' ? 'Brave' : 'Hardy';
    return m;
  }
  /** Tu velocidad y la suya con la condición; res = out (te mueves antes), tie o under. */
  function spdCalc(me, e) {
    // Con «Vel. exacta» (p. ej. Garchomp Adamant a 163) manda ese número; si no, el reparto elegido.
    const v = Math.round(+e.v || 0), r = v > 0 ? P.calcSpecies(e.foe) && {} : spdFoe(e.foe, e.inv);
    if (!me || !r) return null;
    let a = P.speed(me, null, 'me'), b = v > 0 ? v : P.speed(r, null, 'foe');
    if (e.cond === 'tw') a *= 2;
    if (e.cond === 'ftw') b *= 2;
    if (e.cond === 'sc') b = Math.floor(b * 1.5);
    if (e.cond === 'me1') a = Math.floor(a * 1.5);
    if (e.cond === 'foe1') b = Math.floor(b * 2 / 3);
    const tr = e.cond === 'tr';
    const res = a === b ? 'tie' : (a > b) !== tr ? 'out' : 'under';
    return { a, b, res, sp: P.calcSpecies(e.foe) };
  }
  const SPD_RES = new Proxy({}, { get: (_, r) => ((typeof I18N !== 'undefined' && I18N.lang === 'en') ? { out: 'Faster', tie: 'Speed tie', under: 'Slower' } : { out: 'Superas', tie: 'Empate', under: 'No superas' })[r] });
  const condLbl = c => (SPD_COND.find(x => x[0] === c) || ['', ''])[1];
  const invLbl = c => (SPD_INV.find(x => x[0] === c) || ['', ''])[1];
  /*
   * Lo que compone tu equipo para la velocidad de un Pokémon: normal (con su Scarf si la lleva), Tailwind, Trick Room,
   * subidas que lleva (Dragon Dance…) y su habilidad (Swift Swim, Chlorophyll, Unburden…), con quién del equipo lo pone.
   * Se calcula siempre con P.speed (los mismos números que la calculadora).
   */
  const SPD_UP = { 'Dragon Dance': 1, 'Flame Charge': 1, Trailblaze: 1, 'Quiver Dance': 1, 'Rapid Spin': 1, 'Aqua Step': 1, 'Esper Wing': 1, 'Victory Dance': 1, Agility: 2, 'Shell Smash': 2, 'Shift Gear': 2, 'Rock Polish': 2, Autotomize: 2 };
  const SPD_AB = { 'Swift Swim': ['Rain', ['Drizzle', 'Primordial Sea'], ['Rain Dance'], 'lluvia', 'rain'], Chlorophyll: ['Sun', ['Drought', 'Orichalcum Pulse', 'Desolate Land'], ['Sunny Day'], 'sol', 'sun'], 'Sand Rush': ['Sand', ['Sand Stream'], ['Sandstorm'], 'arena', 'sand'], 'Slush Rush': ['Snow', ['Snow Warning'], ['Snowscape'], 'nieve', 'snow'], 'Surge Surfer': ['', ['Electric Surge', 'Hadron Engine'], ['Electric Terrain'], 'Electric Terrain', 'Electric Terrain'] };
  function spdMe(team, m) {
    const en = typeof I18N !== 'undefined' && I18N.lang === 'en', L = (es, e) => en ? e : es;
    const sets = (team ? P.parseTeam(team.text).sets : []).filter(x => x && x.species);
    const mv = x => (x.moves || []).filter(Boolean);
    const who = fn => sets.filter(fn).map(x => x.species);
    const base = P.speed({ ...m, boosts: {} }, null, 'me'), out = [];
    out.push({ k: 'n', lbl: m.item === 'Choice Scarf' ? 'Choice Scarf' : 'Normal', v: base });
    if (m.item === 'Choice Scarf') out.push({ k: 'n', lbl: L('Sin Scarf', 'No Scarf'), v: P.speed({ ...m, item: '', boosts: {} }, null, 'me') });
    const tw = who(x => mv(x).includes('Tailwind'));
    out.push({ k: 'tw', lbl: 'Tailwind', v: base * 2, src: tw.join(', ') });
    const tr = who(x => mv(x).includes('Trick Room'));
    if (tr.length) out.push({ k: 'tr', lbl: 'Trick Room', v: base, src: tr.join(', '), tip: L('cuanto más lento, antes', 'slower moves first') });
    mv(m).filter(x => SPD_UP[x]).forEach(x => { const b = SPD_UP[x]; out.push({ k: 'up', lbl: `+${b} ${x}`, v: P.speed({ ...m, boosts: { spe: b } }, null, 'me') }); out.push({ k: 'up', lbl: `+${b} ${x} + Tailwind`, v: P.speed({ ...m, boosts: { spe: b } }, null, 'me') * 2 }); });
    const ab = P.megaAbility(m), A = SPD_AB[ab];
    if (A) {
      const v = P.speed({ ...m, boosts: {} }, A[0] ? { weather: A[0] } : { terrain: 'Electric' }, 'me');
      out.push({ k: 'ab', lbl: `${ab} (${L(A[3], A[4])})`, v, src: who(x => A[1].includes(x.ability) || A[2].some(z => mv(x).includes(z))).join(', ') });
      out.push({ k: 'ab', lbl: `${ab} + Tailwind`, v: v * 2 });
    } else if (ab === 'Unburden') out.push({ k: 'ab', lbl: L('Unburden (sin objeto)', 'Unburden (item used)'), v: P.speed({ ...m, boosts: {}, abilityOn: true }, null, 'me') });
    else if (ab === 'Speed Boost') out.push({ k: 'ab', lbl: L('Speed Boost (turno 2)', 'Speed Boost (turn 2)'), v: P.speed({ ...m, boosts: { spe: 1 } }, null, 'me') });
    else if (ab === 'Quick Feet') out.push({ k: 'ab', lbl: L('Quick Feet (con estado)', 'Quick Feet (statused)'), v: P.speed({ ...m, boosts: {}, status: 'brn' }, null, 'me') });
    return out;
  }
  function spdMeHTML(team, m) {
    return `<div class="spdme">${spdMe(team, m).map(o => `<span class="spdmech ${o.k}"${o.tip ? ` title="${esc(o.tip)}"` : ''}><small class="nolang">${esc(o.lbl)}</small><b class="nolang">${o.v}</b>${o.src ? `<i class="nolang">${esc(o.src)}</i>` : ''}</span>`).join('')}</div>`;
  }
  /*
   * 0.36.7: como los cálculos, una velocidad sale solo si cuadra con el set. Cada una recuerda la velocidad de tu Pokémon al
   * guardarla (`st`, con su Scarf o Mega): sale en todos tus equipos (de cualquier regulación: la velocidad no cambia) con ese
   * Pokémon a esa velocidad, y no sale donde va a otra. SPT = tus equipos (spdSync antes de pintar).
   */
  let SPT = [];
  const mySpe = m => P.speed({ ...m, boosts: {} }, null, 'me');
  const spdSame = (x, y) => x.foe === y.foe && x.inv === y.inv && x.cond === y.cond && (+x.v || 0) === (+y.v || 0);
  async function spdSync() { SPT = (await P.teams()).filter(t => t && t.side === 'me'); }
  const spdSet = (team, k) => P.parseTeam(team.text).sets.find(x => x && x.species && spdKey(x) === k);
  /** Las que salen con este set (propias, y de otros equipos con `from`) y cuántas propias no (`hid`). */
  function spdRows(team, m) {
    const k = spdKey(m), v = mySpe(m), own = (((team && team.spd) || {})[k] || {}).list || [];
    const rows = own.map((e, i) => ({ e, i })).filter(o => o.e.st == null || o.e.st === v), hid = own.length - rows.length;
    for (const t of SPT) {
      const L = team && t.id !== team.id ? ((t.spd || {})[k] || {}).list || [] : [];
      if (!L.length) continue;
      const s = L.some(e => e.st == null) ? spdSet(t, k) : null, tv = s ? mySpe(s) : null;
      for (const e of L) if ((e.st == null ? tv : e.st) === v && !rows.some(o => spdSame(o.e, e))) rows.push({ e, i: -1, from: t.name });
    }
    return { rows: rows.map(o => ({ ...o, c: spdCalc(m, o.e) })).filter(o => o.c), hid };
  }
  /** Una vez: las velocidades de antes de la 0.36.7 se quedan con la velocidad que tiene ahora ese Pokémon en su equipo. */
  let spdFixed = false;
  async function fixSpd(force) {
    if (spdFixed && !force) return 0;
    spdFixed = true; // load() lo llama tras cada cambio: sin esto, guardar aquí podría repetirse sin fin
    let n = 0;
    for (const t of await P.teams()) {
      let ch = false; const spd = { ...(t.spd || {}) };
      for (const k of Object.keys(spd)) {
        const L = (spd[k] && spd[k].list) || [];
        if (!L.some(e => e.st == null)) continue;
        const s = spdSet(t, k); if (!s) continue;
        const v = mySpe(s);
        spd[k] = { ...spd[k], list: L.map(e => (e.st == null ? { ...e, st: v } : e)) }; ch = true;
      }
      if (ch) { const now = await P.teamById(t.id); if (now && now.text === t.text) { await P.saveTeam({ ...now, spd }); n++; } }
    }
    return n;
  }
  /** La lista de velocidades de un Pokémon, por resultado (superas, empate, no superas). `edit` = con × para quitar. */
  function spdList(team, m, edit) {
    const D = ((team && team.spd) || {})[spdKey(m)] || { note: '', list: [] };
    const { rows, hid } = spdRows(team, m);
    const mine = P.speed(m, null, 'me');
    const row = o => `<div class="spdrow ${o.c.res}${edit && !o.from && V.spdEdit === o.i ? ' on' : ''}">${spr(o.c.sp, 'sm')}<span class="spdtx"><b class="nolang">${esc(o.c.sp)}</b> ${o.e.lbl ? `<small class="spdlbl nolang">${esc(o.e.lbl)}</small> ` : ''}<small>${+o.e.v > 0 ? `<span>Vel. exacta</span> <span class="nolang">${+o.e.v}</span>` : esc(invLbl(o.e.inv))}</small>${o.e.cond !== 'n' ? ` <i class="spdcond">${esc(condLbl(o.e.cond))}</i>` : ''}${o.from ? `<em class="mtcfrom nolang" title="${esc(o.from)}">↔ ${esc(o.from)}</em>` : ''}</span><span class="spdnum nolang">${o.c.a} <span>vs</span> ${o.c.b}</span><b class="spdres nolang ${o.c.res}">${SPD_RES[o.c.res]}</b>${edit && !o.from ? `<button class="dbtn" data-spded="${o.i}" title="Editar">✎</button><button class="dbtn" data-spddel="${o.i}" title="Quitar">×</button>` : ''}</div>`;
    const grp = res => { const L = rows.filter(o => o.c.res === res); return L.length ? `<div class="spdgrp ${res}"><h4>${SPD_RES[res]} <span class="note">${L.length}</span></h4>${L.map(row).join('')}</div>` : ''; };
    return { has: rows.length || String(D.note || '').trim(), mine, D, hid, html: `${grp('out')}${grp('tie')}${grp('under')}` };
  }
  /** Para el Documento: las velocidades del Pokémon (solo si has puesto alguna), en una lista sencilla para imprimir. */
  function spdDoc(team, m) {
    const D = ((team && team.spd) || {})[spdKey(m)] || { note: '', list: [] };
    const { rows } = spdRows(team, m);
    const ord = { out: 0, tie: 1, under: 2 };
    rows.sort((x, y) => ord[x.c.res] - ord[y.c.res]);
    const li = o => `<li class="${o.c.res}">${spr(o.c.sp, 'sm')}<span><b>${esc(o.c.sp)}</b>${o.e.lbl ? ` ${esc(o.e.lbl)}` : ''} <span class="dsub">${+o.e.v > 0 ? `Vel. exacta ${+o.e.v}` : esc(invLbl(o.e.inv))}${o.e.cond !== 'n' ? ` · ${esc(condLbl(o.e.cond))}` : ''}</span></span><span class="dspdn">${o.c.a} vs ${o.c.b}</span><b class="dspdr">${SPD_RES[o.c.res]}</b></li>`;
    return `<h3>Velocidad</h3><p class="dspdme">${spdMe(team, m).map(o => `<span><b>${o.v}</b> ${esc(o.lbl)}${o.src ? ` <span class="dsub">(${esc(o.src)})</span>` : ''}</span>`).join(' · ')}</p>${rows.length ? `<ul class="dspd">${rows.map(li).join('')}</ul>` : ''}${String(D.note || '').trim() ? `<p>${esc(D.note).split('\n').join('<br>')}</p>` : ''}`;
  }
  /** Bloque de solo lectura (Resumen y Jugar). */
  function spdView(team, m) {
    const s = spdList(team, m, false);
    return `<div class="spdview"><h3>Velocidad</h3>${spdMeHTML(team, m)}${s.has ? `${s.html}${String(s.D.note || '').trim() ? `<p class="spdnote">${esc(s.D.note).split('\n').join('<br>')}</p>` : ''}` : '<p class="note">Los rivales que superas o no se añaden en Construir equipo, debajo de los cálculos.</p>'}</div>`;
  }
  /** La caja de velocidades del Teambuilder: calculadora para añadir rivales y notas libres. */
  function speedBox(team, slot) {
    spdLoad();
    const m = P.parseTeam(team.text).sets[slot];
    if (!m || !m.species) return '';
    const s = spdList(team, m, true);
    const opt = (L, v) => L.map(([k, t]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(t)}</option>`).join('');
    return `<div class="card spdedit" data-team="${esc(team.id)}" data-slot="${slot}"><h2>Velocidad de <span class="nolang">${esc(m.species)}</span> </h2>${spdMeHTML(team, m)}
      <div class="spdcalc"><input id="spdFoe" list="dlSpecies" placeholder="Rival (p. ej. Garchomp)" value="${esc(V.spdFoe || '')}" autocomplete="off"><select id="spdInv">${opt(SPD_INV, V.spdInv || 'max')}</select><input id="spdVal" type="number" min="1" max="999" placeholder="Vel. exacta"${(V.spdInv || 'max') === 'cus' ? '' : ' hidden'} value="${esc(V.spdVal || '')}" title="Su velocidad exacta (p. ej. 163): si la pones, manda sobre la inversión"><select id="spdCond">${opt(SPD_COND, V.spdCond || 'n')}</select><input id="spdLbl" maxlength="40" placeholder="Nota (p. ej. Adamant)" value="${esc(V.spdLbl || '')}"><span class="spdprev" id="spdPrev"></span><button class="btn sm primary" data-spdadd="1">${V.spdEdit != null ? 'Guardar' : 'Añadir'}</button>${V.spdEdit != null ? '<button class="btn sm" data-spdcancel="1">Cancelar</button>' : ''}</div>
      ${s.html || '<p class="note">Escribe un rival, elige su inversión y la condición (Tailwind, Trick Room…) y pulsa Añadir: la app dice si lo superas.</p>'}
      ${s.hid ? `<div class="spdhid"><span class="note"><b>${s.hid}</b> <span>guardadas con otra velocidad: no salen.</span></span><button class="btn sm" data-spduse="1" title="Las pone con la velocidad que tiene ahora">Usarlas con esta</button><button class="btn sm" data-spdclr="1">Borrarlas</button></div>` : ''}
      <label class="field spdnotes">Notas de velocidad<textarea id="spdNote" rows="2" placeholder="Lo que quieras apuntar: a quién superas, con qué, qué no…">${esc(s.D.note || '')}</textarea></label></div>`;
  }
  function spdPreview() {
    const box = $('#v-equipo .spdedit'), out = $('#spdPrev');
    if (!box || !out) return;
    P.teamById(box.dataset.team).then(team => {
      const m = team && P.parseTeam(team.text).sets[+box.dataset.slot];
      const c = m && spdCalc(m, { foe: $('#spdFoe').value, inv: $('#spdInv').value, cond: $('#spdCond').value, v: $('#spdInv').value === 'cus' ? $('#spdVal').value : 0 });
      out.className = `spdprev${c ? ` ${c.res}` : ''}`;
      out.innerHTML = c ? `<span class="nolang">${c.a} vs ${c.b}</span> · <b>${SPD_RES[c.res]}</b>` : '';
    });
  }
  function spdReset() { Object.assign(V, { spdEdit: null, spdFoe: '', spdVal: '', spdLbl: '' }); }
  async function spdSave(box, fn) {
    const team = await P.teamById(box.dataset.team);
    if (!team) return;
    const m = P.parseTeam(team.text).sets[+box.dataset.slot], k = spdKey(m);
    const spd = { ...(team.spd || {}) }, D = { note: '', list: [], ...(spd[k] || {}) };
    D.list = (D.list || []).slice();
    fn(D);
    spd[k] = D; team.spd = spd;
    await P.saveTeam(team);
  }
  $('#v-equipo').addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'spdFoe') { V.spdFoe = t.value; spdPreview(); }
    if (t.id === 'spdVal') { V.spdVal = t.value; spdPreview(); }
    if (t.id === 'spdLbl') V.spdLbl = t.value;
  });
  $('#v-equipo').addEventListener('change', async e => {
    const t = e.target, box = t.closest && t.closest('.spdedit');
    if (!box) return;
    if (t.id === 'spdInv') { V.spdInv = t.value; const i = $('#spdVal'); if (i) { i.hidden = t.value !== 'cus'; if (!i.hidden) i.focus(); } spdPreview(); }
    if (t.id === 'spdCond') { V.spdCond = t.value; spdPreview(); }
    if (t.id === 'spdNote') await spdSave(box, D => { D.note = t.value.slice(0, 2000); });
  });
  $('#v-equipo').addEventListener('click', async e => {
    const b = e.target.closest('button'), box = b && b.closest('.spdedit');
    if (!box) return;
    if (b.dataset.spdadd) {
      const foe = P.calcSpecies(($('#spdFoe').value || '').trim());
      if (!foe) { const i = $('#spdFoe'); if (i) i.focus(); return; }
      const v = $('#spdInv').value === 'cus' ? Math.round(+$('#spdVal').value || 0) : 0, lbl = ($('#spdLbl').value || '').trim().slice(0, 40);
      const e2 = { foe, inv: $('#spdInv').value, cond: $('#spdCond').value, ...(v > 0 ? { v } : {}), ...(lbl ? { lbl } : {}) };
      { const tm = await P.teamById(box.dataset.team), me = tm && P.parseTeam(tm.text).sets[+box.dataset.slot]; if (me) e2.st = mySpe(me); }
      const ed = V.spdEdit;
      await spdSave(box, D => {
        if (ed != null && D.list[ed]) D.list[ed] = e2;
        else { const j = D.list.findIndex(x => spdSame(x, e2) && (x.lbl || '') === (e2.lbl || '')); if (j < 0) D.list.push(e2); else D.list[j] = e2; }
      });
      spdReset();
      Team.fillCalcs();
    } else if (b.dataset.spded != null) {
      // Editar: el rival vuelve a la calculadora; «Guardar» lo cambia.
      const team = await P.teamById(box.dataset.team), m = team && P.parseTeam(team.text).sets[+box.dataset.slot];
      const x = m && (((team.spd || {})[spdKey(m)] || {}).list || [])[+b.dataset.spded];
      if (!x) return;
      Object.assign(V, { spdEdit: +b.dataset.spded, spdFoe: x.foe, spdInv: +x.v > 0 ? 'cus' : x.inv, spdCond: x.cond, spdVal: x.v ? String(x.v) : '', spdLbl: x.lbl || '' });
      await Team.fillCalcs(); spdPreview(); const i = $('#spdVal'); if (i) i.focus();
    } else if (b.dataset.spduse || b.dataset.spdclr) {
      const tm = await P.teamById(box.dataset.team), me = tm && P.parseTeam(tm.text).sets[+box.dataset.slot]; if (!me) return;
      const v = mySpe(me), en = typeof I18N !== 'undefined' && I18N.lang === 'en';
      await Undo.snap('equipos', b.dataset.spdclr ? (en ? 'Speeds deleted' : 'Velocidades borradas') : (en ? 'Speeds changed' : 'Velocidades cambiadas'));
      await spdSave(box, D => { D.list = b.dataset.spdclr ? D.list.filter(x => x.st == null || x.st === v) : D.list.map(x => ({ ...x, st: v })); });
      spdReset(); Team.fillCalcs();
    } else if (b.dataset.spdcancel) { spdReset(); Team.fillCalcs(); }
    else if (b.dataset.spddel != null) {
      await spdSave(box, D => { D.list.splice(+b.dataset.spddel, 1); });
      spdReset();
      Team.fillCalcs();
    }
  });

  /** Guarda el cálculo que editas: `ref` = «id:índice». */
  async function saveCalc(ref) {
    const t = ($('#mtcT') || {}).value || '', n = (($('#mtcN') || {}).value || '').trim().slice(0, 80), g = (($('#mtcG') || {}).value || '').trim().slice(0, 60);
    if (!t.trim()) { const i = $('#mtcT'); if (i) i.focus(); return; }
    const [a, b] = ref.split(':');
    await editCalcs(a, L => { const c = L[+b]; if (!c) return L; const v = { ...c, t: t.trim().slice(0, 400) }; if (n) v.n = n; else delete v.n; if (g) v.g = g; else delete v.g; L[+b] = v; return L; });
    V.ed = null;
  }
  /** Guarda lo pegado en la caja de cálculos del Teambuilder, repartido entre los Pokémon del equipo. */
  async function pasteCalcs(box) {
    const T = P.parseCalcBlock(($('#mtcPaste') || {}).value || ''), gIn = (($('#mtcPN') || {}).value || '').trim().slice(0, 60);
    if (!T.length) { const i = $('#mtcPaste'); if (i) i.focus(); return; }
    const team = await P.teamById(box.dataset.team);
    if (!team) return;
    const sets = P.parseTeam(team.text).sets, slot = +box.dataset.slot || 0, en = typeof I18N !== 'undefined' && I18N.lang === 'en';
    const A = assignCalcs(T, sets, slot), per = new Map();
    for (const a of A) { if (!per.has(a.i)) per.set(a.i, []); per.get(a.i).push(a); }
    const done = [];
    let nf = 0;
    for (const [i, L] of per) {
      if (!sets[i]) continue;
      nf += L.filter(a => !P.calcFits({ t: a.t, k: a.k }, sets[i])).length;
      const id = await pcFor(team, sets[i]);
      let added = 0;
      await editCalcs(id, C => { const have = new Set(C.map(c => c.t)), add = L.filter(a => !have.has(a.t) && have.add(a.t)).map((a, j) => ({ t: a.t, at: Date.now() + j, k: a.k, ...(a.n ? { n: a.n } : {}), ...(a.g || gIn ? { g: a.g || gIn } : {}) })); added = add.length; return [...C, ...add]; });
      if (added) done.push(`<b class="nolang">${esc(sets[i].species)}</b> ${added}`);
    }
    V.cbmsg = done.length ? `${en ? 'Saved' : 'Guardados'}: ${done.join(' · ')}` : (en ? 'You already had them all.' : 'Ya los tenías todos.');
    if (nf) V.cbmsg += ` <span class="errmsg">${en ? `${nf} ${nf === 1 ? 'does' : 'do'} not match the set (points, nature, item, ability or move): not shown.` : `${nf === 1 ? '1 no cuadra' : `${nf} no cuadran`} con el set (puntos, naturaleza, objeto, habilidad o ataque): no se ${nf === 1 ? 'enseña' : 'enseñan'}.`}</span>`;
  }
  /** Acciones de la caja de cálculos del Teambuilder. */
  $('#v-equipo').addEventListener('click', async e => {
    const b = e.target.closest('button'), box = b && b.closest('.calcedit');
    if (!box) return;
    const d = b.dataset;
    if (d.mtced) { V.ed = d.mtced; await Team.fillCalcs(); const i = $('#mtcT'); if (i) i.focus(); return; }
    if (d.mtccancel) { V.ed = null; Team.fillCalcs(); return; }
    if (d.mtcsave) { await saveCalc(d.mtcsave); Team.fillCalcs(); return; }
    if (d.mtcpaste) { await pasteCalcs(box); Team.fillCalcs(); return; }
    if (d.mtcdel) {
      const [id, i] = d.mtcdel.split(':');
      await Undo.snap('pc', 'Cálculo quitado');
      // El mismo cálculo en tus otros sets de esta especie saldría en su lugar: se quita de todos los que se ven aquí.
      const L0 = (await P.pcList()).slice(), x0 = L0.find(x => x.id === id), c0 = x0 && (x0.calcs || [])[+i], s0 = x0 && P.parseSet(x0.text);
      if (c0 && s0 && !s0.bad) {
        const sp0 = P.monKey(s0.species);
        await DB.set('pc', L0.map(x => { if ((x.side || 'me') !== 'me' || P.regOf(x) !== P.regOf(x0) || !(x.calcs || []).some(c => c.t === c0.t)) return x; const s = P.parseSet(x.text); return s && !s.bad && P.monKey(s.species) === sp0 ? { ...x, calcs: x.calcs.filter(c => c.t !== c0.t) } : x; }));
      }
      Team.fillCalcs();
    }
  });
  $('#v-equipo').addEventListener('keydown', e => {
    if ((e.target.id === 'spdFoe' || e.target.id === 'spdVal' || e.target.id === 'spdLbl') && e.key === 'Enter') { e.preventDefault(); const s = $('#v-equipo [data-spdadd]'); if (s) s.click(); return; }
    if ((e.target.id === 'mtcT' || e.target.id === 'mtcN' || e.target.id === 'mtcG') && e.key === 'Enter') { e.preventDefault(); const s = $('#v-equipo [data-mtcsave]'); if (s) s.click(); }
  });

  /* ---------- Jugar: tu equipo en el panel lateral (pestaña al lado de la Calculadora), para mirarlo mientras juegas ---------- */
  const SV = { sel: 0 };

  async function side() {
    const el = $('#teamSide');
    if (!el || el.classList.contains('hide')) return;
    const team = SET.teamId ? await P.teamById(SET.teamId) : null;
    if (!team) { el.innerHTML = '<div class="card mtempty"><b>Aún no juegas con ningún equipo.</b><span class="note">Elígelo en Equipo → Construir equipo.</span></div>'; return; }
    await P.dex(); await spdSync();
    const sets = P.parseTeam(team.text).sets, PC = await P.pcReg(P.regOf(team));
    if (SV.sel >= sets.length) SV.sel = 0;
    // SV.sel = -1: el resumen de los 6 con sus notas (0.35.7).
    const m = SV.sel >= 0 ? sets[SV.sel] : null, en = typeof I18N !== 'undefined' && I18N.lang === 'en';
    const it = m && m.item && P.itemInfo(m.item), all = m ? calcsOf(PC, m.species, m).filter(o => o.fit) : [], c = m ? P.myCalcs(PC, m.species, m) : { notes: [] };
    const list = k => { const L = all.filter(o => o.k === k); return L.length ? `<div class="mtcsec"><h4 class="mtck ${k}">${k === 'off' ? 'Cálculos ofensivos clave' : 'Cálculos defensivos clave'} <span class="note">${L.length}</span></h4><div class="mtcl">${P.calcBands(L, k).map(g => `${P.groupHead(g)}${P.bandHead(g)}${g.L.map(o => `<div class="mtcrow cb-${P.calcBand(o.c.t, o.k) || 'none'}">${P.calcDeco(o.c.t, o.k)}<span class="mtct">${o.c.n ? `<b class="nolang">${esc(o.c.n)}</b>` : ''}<span class="nolang">${P.calcHTML(o.c.t, o.k)}</span>${o.from ? `<em class="mtcfrom" title="${typeof I18N !== 'undefined' && I18N.lang === 'en' ? `Saved in your ${esc(o.from)}: it also applies to this one, because its set matches the calc` : `Guardado en tu ${esc(o.from)}: también vale para este, porque su set cuadra con el cálculo`}">↔ <span class="nolang">${esc(o.from)}</span></em>` : ''}</span></div>`).join('')}`).join('')}</div></div>` : ''; };
    const nm = x => (x.nick && x.nick !== x.species ? `${x.nick} (${x.species})` : x.species);
    el.innerHTML = `<div class="tsdhead"><span class="note">Juegas con</span> <b class="nolang">${esc(team.name)}</b><span style="flex:1"></span><button class="btn sm" data-tsdopen="1" title="Abrir Construir equipo para cambiar cálculos o notas">Editar en Equipo</button></div>
      <div class="tsdpicks"><button class="tsdpk tsdall${SV.sel < 0 ? ' on' : ''}" data-tsdsel="-1" title="Resumen: los 6 y todas las notas">▦</button>${sets.map((x, i) => `<button class="tsdpk${i === SV.sel ? ' on' : ''}" data-tsdsel="${i}" title="${esc(nm(x))}">${spr(x.species, 'sm')}</button>`).join('')}</div>
      ${m ? `<div class="tsdmon">${spr(m.species)}<div><b class="nolang">${esc(nm(m))}</b><div class="tytags">${P.typesOf(m.species).map(P.typeBadge).join('')}</div>
          <div class="tsdinfo">${it && it.img ? `<img src="${it.img}" alt="">` : ''}<span class="nolang">${esc(m.item || '—')} · ${esc(m.ability || '—')}</span> · <span>${esc(P.natLabel(m.nature))}</span></div></div></div>
        ${it ? `<p class="note tsditem nolang">${esc(en ? it.d : it.dEs || it.d)}</p>` : ''}
        ${[...new Set([m.ability, P.megaAbility(m)].filter(Boolean))].map(a => [a, P.abilityDesc(a)]).filter(x => x[1]).map(([a, d]) => `<p class="note tsditem nolang"><b>${esc(a)}:</b> ${esc(d)}</p>`).join('')}
        ${P.monNote(team, m.species) ? `<div class="tsdnote nolang">📝 ${esc(P.monNote(team, m.species)).split('\n').join('<br>')}</div>` : ''}
        ${P.statBlock(m)}
        <div class="mtmoves">${m.moves.map(x => P.moveTile(x)).join('')}</div>
        ${spdView(team, m)}
        ${list('off')}${list('def')}${all.length ? '' : '<p class="note">Sin cálculos en Mi PC. Añádelos en Construir equipo o con «Cálculo a Mi PC».</p>'}
        ${c.notes.length ? `<h4>Notas en Mi PC</h4>${c.notes.map(t => `<p class="mtpcn">${esc(t).split('\n').join('<br>')}</p>`).join('')}` : ''}` : ''}
      ${m ? '' : `${String(team.notes || '').trim() ? `<h4>Notas del equipo</h4><p class="mtpcn">${esc(team.notes).split('\n').join('<br>')}</p>` : '<p class="note">Sin notas del equipo. Se escriben en Construir equipo → Resumen.</p>'}
        <div class="tsdov">${sets.map((x, i) => { const n = P.monNote(team, x.species), xi = x.item && P.itemInfo(x.item); return `<button class="tsdovr" data-tsdsel="${i}" title="Ver su ficha">${spr(x.species, 'sm')}<span><b class="nolang">${esc(nm(x))}</b><small class="nolang">${xi && xi.img ? `<img src="${xi.img}" alt="">` : ''}${esc(x.item || '—')} · ${esc(x.ability || '—')}</small><small class="nolang">${x.moves.filter(Boolean).map(esc).join(' · ')}</small>${n ? `<em class="nolang">📝 ${esc(n).split('\n').join('<br>')}</em>` : ''}</span></button>`; }).join('')}</div>`}
      ${m && String(team.notes || '').trim() ? `<h4>Notas del equipo</h4><p class="mtpcn">${esc(team.notes).split('\n').join('<br>')}</p>` : ''}`;
  }
  /** Jugar: la hoja de equipo del rival en su pestaña (la que lee la Calculadora del combate). Marca los que ya han salido. */
  /*
   * Velocidades en la hoja: la de cada rival (su naturaleza de la hoja y el reparto más común con ella; su objeto, p. ej.
   * Scarf) y, debajo, tus 6: ▲ te mueves antes, ▼ después, = empate. Con Tailwind (tuyo o suyo) o Trick Room (`SH.c`).
   */
  const SH = { c: 'n', d: (() => { try { return localStorage.getItem('msShDesc') !== '0'; } catch (e) { return true; } })() };
  const SH_C = [['n', 'Normal'], ['tw', 'Tu Tailwind'], ['ftw', 'Su Tailwind'], ['tr', 'Trick Room']];
  let shWait = false;
  function sheetSpeeds(mine) {
    const f = P.blankField();
    if (SH.c === 'tw') f.me.tw = true;
    if (SH.c === 'ftw') f.foe.tw = true;
    if (SH.c === 'tr') f.tr = true;
    const my = mine.map(m => ({ m, v: P.speed(m, f, 'me') }));
    return x => {
      const fm = P.sheetSet(x, SU || null);
      if (!fm) return '';
      const v = P.speed(fm, f, 'foe');
      const marks = my.map(({ m, v: mv }) => { const k = mv === v ? 't' : (SH.c === 'tr' ? mv < v : mv > v) ? 'f' : 's'; return `<span class="shsv ${k}" title="${esc(m.species)}: ${mv}">${spr(m.species, 'xs')}<i>${k === 'f' ? '▲' : k === 's' ? '▼' : '='}</i></span>`; }).join('');
      return `<div class="shspd"><small>Vel.</small><b>${v}</b>${marks ? `<span class="shsvs">${marks}</span>` : ''}</div>`;
    };
  }
  async function sheetPane() {
    const el = $('#sheetSide');
    if (!el || el.classList.contains('hide') || typeof CalcLive === 'undefined') return;
    const st = CalcLive.state(), S = st.S, raw = S.sheetRaw || [], seen = S.foeSeen || [];
    const base = s => P.toID(P.baseSpecies(P.calcSpecies(s) || s));
    // Los repartos más comunes llegan después: al llegar, se repinta una vez.
    spdLoad();
    if (!SU && !shWait) { shWait = true; P.usage().then(() => setTimeout(sheetPane, 100)).catch(() => {}); }
    const team = SET.teamId ? await P.teamById(SET.teamId) : null;
    const spdOf = sheetSpeeds(team ? P.parseTeam(team.text).sets : []);
    const segC = `<div class="seg shcseg" role="group" title="Velocidades: ▲ te mueves antes, ▼ después">${SH_C.map(([k, l]) => `<button data-shc="${k}" aria-pressed="${SH.c === k}">${l}</button>`).join('')}</div>`;
    let h;
    if (!st.live) h = '<div class="card mtempty"><b>Sin combate ahora.</b><span class="note">Cuando empiece un combate, aquí sale la hoja de equipo del rival: sus 6 con objeto, habilidad, naturaleza y movimientos.</span></div>';
    else if (!raw.length) h = `<div class="card mtempty"><b>Este combate no tiene hoja de equipo.</b><span class="note">Lo que se sabe del rival está en la Calculadora.</span></div>${seen.length ? `<div class="tsdpicks">${seen.map(s => spr(s, 'sm')).join('')}</div>` : ''}`;
    else h = `<div class="tsdhead"><b>Hoja de equipo del rival</b><button class="btn sm${SH.d ? ' primary' : ''}" data-shd="1" title="${SH.d ? 'Ocultar lo que hacen sus ataques y su habilidad' : 'Ver lo que hacen sus ataques y su habilidad'}">📖 Qué hacen</button><span style="flex:1"></span><span class="note">${seen.length ? `<span>Han salido</span> ${raw.filter(m => seen.some(s => base(s) === base(m.species))).length} / ${raw.length}` : ''}</span></div>${segC}<div class="shgrid${SH.d ? ' shdesc' : ''}">${raw.map(m => P.sheetCard(m, { abbr: true, desc: SH.d, played: seen.some(s => base(s) === base(m.species)) ? true : undefined, btn: spdOf(m) })).join('')}</div>`;
    if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; }
  }
  document.addEventListener('ms:livefoe', sheetPane);
  document.addEventListener('click', e => {
    const b = e.target.closest('#sheetSide [data-shc]'); if (b) { SH.c = b.dataset.shc; sheetPane(); }
    if (e.target.closest('#sheetSide [data-shd]')) { SH.d = !SH.d; try { localStorage.setItem('msShDesc', SH.d ? '1' : '0'); } catch (err) { /* nada */ } sheetPane(); }
  });
  (() => {
    const seg = $('#cpaneSeg'), tb = $('#teamSide'), cb = $('#calcBody'), sb = $('#sheetSide');
    if (!seg || !tb) return;
    const set = v => {
      cb.classList.toggle('hide', v !== 'calc'); tb.classList.toggle('hide', v !== 'team'); if (sb) sb.classList.toggle('hide', v !== 'sheet');
      seg.querySelectorAll('[data-cpane]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cpane === v)));
      try { localStorage.setItem('msCalcPane', v); } catch (e) { /* nada */ }
      if (v === 'team') side();
      if (v === 'sheet') sheetPane();
    };
    seg.addEventListener('click', e => { const b = e.target.closest('[data-cpane]'); if (b) set(b.dataset.cpane); });
    tb.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.tsdsel != null) { SV.sel = +b.dataset.tsdsel; side(); } else if (b.dataset.tsdopen) { const team = SET.teamId && await P.teamById(SET.teamId); if (team) { Team.select(team.id, SV.sel); show('equipo'); } }
    });
    let v = 'calc';
    try { const x = localStorage.getItem('msCalcPane'); v = x === 'team' || x === 'sheet' ? x : 'calc'; } catch (e) { /* nada */ }
    window.addEventListener('load', () => set(v));
    DB.onChange(k => { if (k === 'pc' || k === 'equipos') side(); });
  })();

  // Lo que escribes en «Grupo» se queda aunque la caja se repinte (hasta que cambias de Pokémon).
  $('#v-equipo').addEventListener('input', e => { if (e.target.id === 'mtcPN') V.cbg = e.target.value; });
  return { side, calcsOf, calcBox, speedBox, spdView, spdDoc, spdMe, spdRows, spdSync, fixSpd, assignCalcs, fixForms, openCalc, sheetPane, clearCalcMsg: () => { V.cbmsg = ''; V.ed = null; V.cbg = ''; } };
})();
