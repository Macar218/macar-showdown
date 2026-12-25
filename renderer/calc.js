'use strict';
/*
 * Macar Showdown · calculadoras de daño. Hay dos, independientes:
 * - La de Jugar (panel de la derecha) sigue el combate que tienes abierto: tus Pokémon con sus estadísticas reales,
 *   los del rival con su hoja de equipo (OTS) si la hay y el reparto más común, y se vacía al acabar el combate.
 * - La de la página Calculadora es para estudiar: tus equipos, Mi PC, el Teambuilder y los rivales de tus partidas.
 * Las dos tienen Daño (estilo calculadora de Showdown), Multicalc y Árbol.
 */
/* global P, DB, api, $, esc, spr, sprBack, closeModal, Multi, show, SET, M, fmtDate, Team, Sess, Calc, keepScroll */

const CalcParts = (() => {
  const { toID, WEATHERS, TERRAINS } = P;
  const hpCls = hp => (hp <= 25 ? 'r' : hp <= 50 ? 'y' : '');
  /**
   * Arena: los que están en el campo, el rival arriba y tú abajo (de espaldas), cada lado en su franja,
   * con nombre, PS y lo que hay en el campo. opts: { me:[{m, i, hp}], foe:[…], sel:{me, foe}, field, pick }.
   */
  function arenaHTML(opts) {
    const f = opts.field || {};
    const W = { Sun: '☀️', 'Harsh Sunshine': '☀️', Rain: '🌧️', 'Heavy Rain': '🌧️', Sand: '🌪️', Snow: '❄️' };
    const tags = [f.weather && `${W[f.weather] || ''} <em>${esc((WEATHERS.find(w => w[0] === f.weather) || [])[1] || f.weather)}</em>`, f.terrain && esc(`Campo ${(TERRAINS.find(t => t[0] === f.terrain) || [])[1] || f.terrain}`), f.tr && 'Trick Room', f.me && f.me.tw && 'Tailwind tuyo', f.foe && f.foe.tw && 'Tailwind rival'].filter(Boolean);
    const mon = (x, side, k) => {
      if (!x || !x.m) {
        if (!opts.out) return '<div class="armon empty"><span class="arfig"></span></div>';
        // Hueco: los que esperan en la fila, a un clic; y + para traer otro.
        const first = k === opts[side].length;
        if (k === 1 && !opts[side].length) return ''; // los dos huecos, en uno ancho
        return `<div class="armon empty put${opts[side].length ? '' : ' wide'}">${first ? `<span class="arputl">Poner</span>${((opts.bench || {})[side] || []).map(b => `<button data-strip="${side}:${b.i}" title="${esc(b.m.species)}">${spr(b.m.species, 'xs')}</button>`).join('')}<button class="arputn" data-add="${side}" title="Poner y quitar Pokémon">+</button>` : ''}</div>`;
      }
      const hp = Math.max(0, Math.min(100, x.hp != null ? x.hp : x.m.hp));
      const on = opts.sel && opts.sel[side] === x.i;
      return `<button class="armon ${side}${on ? ' on' : ''}${hp <= 0 ? ' ko' : ''}" ${opts.pick ? `data-pick="${side}:${x.i}"` : ''} title="${esc(x.m.species)}">
        <span class="arfig">${side === 'me' ? sprBack(x.m.species, 'arspr') : spr(x.m.species, 'arspr')}</span>
        <span class="arinfo"><b class="nolang">${esc(x.m.species)}</b><span class="arhp"><i class="${hpCls(hp)}" style="width:${hp}%"></i></span><small>${Math.round(hp)}%</small></span>${opts.out ? `<span class="mcx" data-cout="${side}:${x.i}" role="button" title="Retirarlo del campo (sigue en la fila)">×</span>` : ''}</button>`;
    };
    return `<div class="arena${f.weather ? ` w-${toID(f.weather)}` : ''}${f.terrain ? ` t-${toID(f.terrain)}` : ''}${f.tr ? ' trroom' : ''}">
      <div class="arrow foe"><span class="arlbl">Rival</span><div class="arpair">${[0, 1].map(k => mon(opts.foe[k], 'foe', k)).join('')}</div></div>
      <div class="armid">${tags.length ? tags.map(t => `<span>${t}</span>`).join('') : '<span class="arvs">VS</span>'}</div>
      <div class="arrow me"><span class="arlbl">Tú</span><div class="arpair">${[0, 1].map(k => mon(opts.me[k], 'me', k)).join('')}</div></div></div>`;
  }
  return { arenaHTML, hpCls };
})();

/** Una calculadora. cfg: { root, key (localStorage), live (sigue el combate de Jugar) }. */
function makeCalc(cfg) {
  const { toID, STATS, SL, WEATHERS, TERRAINS, SIDE_FX } = P;
  const { hpCls, arenaHTML } = CalcParts;
  /** Lo que hace un movimiento (al pasar el ratón): tipo, categoría, potencia, precisión, prioridad y su descripción de la Macar Dex. */
  const mvTip = mv => P.moveTip(mv);
  const LIVE = !!cfg.live;
  const root = () => cfg.root;
  const q1 = sel => cfg.root.querySelector(sel);

  /* ---------- estado ---------- */
  const S = {
    open: true, tab: 'dmg',
    me: [], foe: [], meActive: [], foeActive: [],
    off: { me: false, foe: false },   // estudio: has vaciado tú el campo de ese lado (no se llena solo)
    selMe: 0, selFoe: 0,
    field: P.blankField(),
    teamMe: '', teamFoe: '',          // equipos del Team Box elegidos
    meMode: 'team',                   // estudio: 'team' = tu equipo (el de la sesión por defecto) · 'free' = los Pokémon que tú pongas
    battleId: null, format: '', turn: 0, spectator: false,
    edits: { me: {}, foe: {} },       // cambios a mano sobre lo que viene del combate o del equipo
    manual: { me: [], foe: [] },      // Pokémon añadidos a mano
    hide: { me: [], foe: [] }         // estudio: Pokémon de un equipo quitados con ×
  };
  let TEAMS = [];
  let U = null, usageFor = null, usageMsg = '', TT = null;
  let lastHash = '';

  try { Object.assign(S, JSON.parse(localStorage.getItem(cfg.key) || '{}'), { battleId: null, edits: { me: {}, foe: {} } }); } catch (e) { /* nada */ }
  if (LIVE) { S.manual = { me: [], foe: [], tme: [] }; S.teamFoe = ''; S.meMode = 'team'; }
  // En la de estudio, «Tu equipo» es el que tienes puesto (el de la sesión), no el último que miraste: se pone en cuanto se sabe.
  let followSet = !LIVE;
  const freeMe = () => !LIVE && S.meMode === 'free';
  /*
   * Los añadidos a mano de tu lado van aparte en cada modo: con «Tu equipo», solo ese equipo (y lo que le añadas,
   * para luego actualizarlo o guardarlo como otro); con «Los que tú elijas», tu propia lista, que no toca el equipo.
   */
  if (!Array.isArray(S.manual.tme)) S.manual.tme = [];
  const man = side => (side === 'me' && !freeMe() ? S.manual.tme : S.manual[side]);
  if (!S.field || !S.field.me) S.field = P.blankField();
  if (!S.hide || !Array.isArray(S.hide.me) || !Array.isArray(S.hide.foe)) S.hide = { me: [], foe: [] };
  const persist = () => {
    try { localStorage.setItem(cfg.key, JSON.stringify({ tab: S.tab, setSrc: S.setSrc, teamMe: S.teamMe, meMode: S.meMode, teamFoe: LIVE ? '' : S.teamFoe, manual: LIVE ? { me: [], foe: [], tme: [] } : S.manual, hide: LIVE ? { me: [], foe: [] } : S.hide, field: S.field, built: LIVE ? null : S.built || null })); } catch (e) { /* nada */ }
  };

  /* ---------- sets ---------- */
  const teamById = id => TEAMS.find(t => t.id === id);
  /**
   * Barra para construir un equipo con «Los que tú elijas»: tus Pokémon, el nombre y un botón grande para guardarlo
   * (la primera vez, como equipo nuevo; después, los cambios en ese mismo equipo, o como otro).
   */
  /** Con «Tu equipo»: si le has cambiado algo, actualizar ese equipo o guardarlo como uno nuevo. */
  function teamBar() {
    if (LIVE || freeMe()) return '';
    const t = teamById(S.teamMe);
    const changed = !!t && (Object.values(S.edits.me).some(e => Object.keys(e).some(k => !['hp', 'boosts', 'status', 'src'].includes(k))) || S.hide.me.length || S.manual.tme.length);
    // Siempre en la fila del equipo y con su sitio reservado: al aparecer no mueve la página y se va al bajar.
    if (!changed) return `<span class="cteaminl${S.teamMsg ? '' : ' off'}" aria-hidden="${!S.teamMsg}">${S.teamMsg ? `<span class="okmsg">${esc(S.teamMsg)}</span>` : '<b>Has cambiado el equipo</b><button class="btn sm primary" tabindex="-1">💾 Actualizar</button><button class="btn sm" tabindex="-1">Guardar como nuevo</button><button class="btn sm" tabindex="-1">Deshacer</button>'}</span>`;
    return `<span class="cteaminl"><b>Has cambiado «<span class="nolang">${esc(t.name)}</span>»</b>${S.me.length ? '<button class="btn sm primary" data-cteamsave="upd">💾 Actualizar</button><button class="btn sm" data-cteamsave="new">Guardar como nuevo</button>' : ''}<button class="btn sm" data-cteamsave="undo" title="Vuelve a poner el equipo como está guardado">Deshacer</button></span>`;
  }
  function buildBar() {
    if (LIVE || S.meMode !== 'free' || !S.manual.me.length) return '';
    const b = S.built && teamById(S.built.id) ? S.built : null;
    const def = b ? b.name : S.me.slice(0, 3).map(m => P.baseSpecies(m.species)).join(' / ');
    const n = Math.min(6, S.me.length);
    return `<div class="cbuild${b ? ' saved' : ''}">
      <div class="cbhead"><b>${b ? 'Equipo guardado' : 'Construyendo un equipo'}</b><span class="cbmons">${S.me.slice(0, 6).map(m => spr(m.species, 'sm')).join('')}${Array.from({ length: 6 - n }, () => '<i class="cbslot"></i>').join('')}</span><span class="note">${n}/6</span></div>
      <div class="cbrow"><input type="text" id="cTeamName" placeholder="Nombre del equipo" maxlength="100" value="${esc(S.buildName != null ? S.buildName : def)}">
        ${b ? `<button class="btn primary cbsave" data-csavego="upd" title="Guarda los sets de ahora en «${esc(b.name)}»">💾 Guardar cambios</button><button class="btn" data-csavego="new" title="Guarda una copia como otro equipo">Guardar como otro</button>`
    : '<button class="btn primary cbsave" data-csavego="new" title="Lo guarda como un equipo tuyo: sale en el Teambuilder, en Equipo y en Mi PC">💾 Guardar equipo</button>'}</div>
      ${b ? `<div class="cbrow"><button class="btn sm" data-copenteam="${esc(b.id)}">Abrir en el Teambuilder</button>${typeof SET !== 'undefined' && SET.teamId === b.id ? '<span class="pill win">Juegas con él</span>' : `<button class="btn sm" data-cplaywith="${esc(b.id)}">Jugar con él</button>`}<span style="flex:1"></span><button class="btn sm" data-cbuildnew="1" title="Lo siguiente que guardes será un equipo nuevo">Empezar otro equipo</button></div>` : ''}
      ${S.buildMsg ? `<p class="okmsg cbmsg">${esc(S.buildMsg)}</p>` : ''}</div>`;
  }
  function setFromTeam(teamId, species) {
    const t = teamById(teamId);
    if (!t) return null;
    const sets = P.parseTeam(t.text).sets;
    const base = toID(P.baseSpecies(species));
    const s = sets.find(x => toID(x.species) === toID(species)) || sets.find(x => toID(P.baseSpecies(x.species)) === base);
    return s ? { ...P.clone(s), species: P.calcSpecies(species) || s.species } : null;
  }
  function defaultFoeSet(species) {
    const s = !LIVE && setFromTeam(S.teamFoe, species);
    if (s) return { ...s, src: 'equipo' };
    const src = S.setSrc || 'dex';
    const dx = src === 'dex' ? P.dexSet(species) : null;
    if (dx) return dx;
    const t = src !== 'smogon' ? P.tourSet(TT, U, species) : null;
    if (t) return t;
    const u = P.usageSet(U, species);
    if (u) return u;
    return { ...P.blankMon(species), src: 'sin datos' };
  }
  const sameStats = (m, real) => { const st = P.stats(m); return !!st && !!real && ['atk', 'def', 'spa', 'spd', 'spe'].every(k => st[k] === real[k]); };

  /* ---------- del combate a la calculadora ---------- */
  function fromLiveMine(p, sheetMe = []) {
    const species = P.calcSpecies(p.species);
    if (!species) return null;
    let m = P.blankMon(species);
    const saved = setFromTeam(S.teamMe, species);
    if (p.exact) {
      // Naturaleza y puntos: los de tu equipo si cuadran con las estadísticas reales; si no, se deducen de ellas.
      if (saved && sameStats({ ...saved, species }, p.stats)) m = { ...saved, species, src: 'exacto' };
      else {
        const sol = P.solveSP(species, p.stats, p.hpAbs ? p.hpAbs[1] : 0);
        if (sol) { m.nature = sol.nature; m.sp = sol.sp; m.src = 'exacto'; }
        else if (saved) m = { ...saved, species, src: 'equipo' };
        else m.src = 'combate';
      }
    } else if (saved) m = { ...saved, src: 'equipo' };
    else {
      // Replay de otro equipo: tu hoja de equipo (OTS) si la hay; si no, el set más usado.
      const hs = sheetMe.find(x => toID(P.baseSpecies(P.calcSpecies(x.species) || x.species)) === toID(P.baseSpecies(species)));
      const u = hs ? { ...P.sheetSet(hs, U), species } : P.usageSet(U, species);
      if (u) m = u;
    }
    if (p.item) m.item = P.nameOf('items', p.item);
    if (p.ability) m.ability = P.nameOf('abilities', p.ability);
    if (p.moves && p.moves.length) m.moves = [...p.moves.map(x => P.nameOf('moves', x)), '', '', '', ''].slice(0, 4);
    if (!m.ability) m.ability = P.abilitiesOf(species)[0] || '';
    return Object.assign(m, { hp: p.hp, status: p.status || '', boosts: p.boosts || {}, fainted: p.fainted, nick: p.name, live: true });
  }
  function fromLiveFoe(p, sheet) {
    const species = P.calcSpecies(p.species);
    if (!species) return null;
    const base = toID(P.baseSpecies(species));
    const hs = sheet.find(x => toID(P.baseSpecies(P.calcSpecies(x.species) || x.species)) === base);
    const m = hs ? { ...P.sheetSet(hs, U), species } : defaultFoeSet(species);
    if (p.item) m.item = P.nameOf('items', p.item);
    if (p.ability) m.ability = P.nameOf('abilities', p.ability);
    const seen = (p.moves || []).map(x => P.nameOf('moves', x)).filter(Boolean);
    if (seen.length && !hs) {
      const rest = m.moves.filter(x => x && !seen.includes(x));
      m.moves = [...seen, ...rest, '', '', '', ''].slice(0, 4);
      m.seenMoves = seen;
    }
    const known = !!hs;
    return Object.assign(m, { hp: p.hp, status: p.status || '', boosts: p.boosts || {}, fainted: p.fainted, nick: p.name, live: true, revealed: { item: known || !!p.item, ability: known || !!p.ability } });
  }
  const WEATHER_MAP = { sunnyday: 'Sun', desolateland: 'Harsh Sunshine', raindance: 'Rain', primordialsea: 'Heavy Rain', sandstorm: 'Sand', snowscape: 'Snow', snow: 'Snow', hail: 'Snow' };
  const TERRAIN_MAP = { 'Electric Terrain': 'Electric', 'Grassy Terrain': 'Grassy', 'Psychic Terrain': 'Psychic', 'Misty Terrain': 'Misty' };
  const sideFromLive = c => ({ ref: !!c.reflect, ls: !!c.lightscreen, veil: !!c.auroraveil, tw: !!c.tailwind });
  const withEdits = (side, list) => list.map(m => (m && S.edits[side][m.species] ? { ...m, ...S.edits[side][m.species] } : m));

  function applyLive(b) {
    const newBattle = b.id !== S.battleId;
    if (newBattle) { S.battleId = b.id; S.edits = { me: {}, foe: {} }; S.selMove = null; }
    const newTurn = b.turn !== S.turn;
    if (newBattle || newTurn) S.field.tg = 0; // cada turno se vuelven a contar los objetivos
    S.format = b.format; S.turn = b.turn; S.spectator = b.spectator;
    const sheet = b.foe && b.foe.sheet ? P.unpackSheet(b.foe.sheet) : [];
    S.sheet = sheet.length > 0;
    S.sheetRaw = sheet; S.foeSeen = (b.foe ? b.foe.team : []).map(p => P.calcSpecies(p.species)).filter(Boolean);
    const sheetMe = b.me && b.me.sheet ? P.unpackSheet(b.me.sheet) : [];
    S.me = withEdits('me', (b.me ? b.me.team : []).map(p => fromLiveMine(p, sheetMe)).filter(Boolean));
    const foes = (b.foe ? b.foe.team : []).map(p => fromLiveFoe(p, sheet)).filter(Boolean);
    // Con hoja de equipo, los 6 del rival aunque aún no se hayan visto.
    for (const x of sheet) {
      const sp = P.calcSpecies(x.species);
      if (sp && !foes.some(f => toID(P.baseSpecies(f.species)) === toID(P.baseSpecies(sp)))) { const m = P.sheetSet(x, U); if (m) foes.push(Object.assign(m, { hp: 100, boosts: {}, live: true, revealed: { item: true, ability: true } })); }
    }
    S.foe = withEdits('foe', foes);
    // Debilitados de cada lado: Last Respects (+50 de potencia por cada uno) y Supreme Overlord.
    for (const L of [S.me, S.foe]) { const n = L.filter(x => x.fainted).length; for (const x of L) x.allyKO = n; }
    const act = (side, list) => (side ? side.active : []).filter(i => i >= 0 && list[i]);
    S.meActive = act(b.me, S.me);
    S.foeActive = act(b.foe, S.foe);
    // Turno nuevo: si el elegido ya no está en el campo, pasa a uno que sí esté.
    if (newBattle || !S.me[S.selMe] || (newTurn && S.meActive.length && !S.meActive.includes(S.selMe))) S.selMe = S.meActive[0] != null ? S.meActive[0] : 0;
    if (newBattle || !S.foe[S.selFoe] || (newTurn && S.foeActive.length && !S.foeActive.includes(S.selFoe))) S.selFoe = S.foeActive[0] != null ? S.foeActive[0] : 0;
    const f = S.field;
    f.weather = WEATHER_MAP[b.weather] || '';
    f.terrain = b.pseudo.map(x => TERRAIN_MAP[x]).find(Boolean) || '';
    f.tr = b.pseudo.includes('Trick Room');
    f.grav = b.pseudo.includes('Gravity');
    f.me = { ...f.me, ...sideFromLive(b.me ? b.me.cond : {}) };
    f.foe = { ...f.foe, ...sideFromLive(b.foe ? b.foe.cond : {}) };
    if (usageFor !== b.format) loadUsage(b.format);
  }
  function applyManual() {
    // Un equipo que ya no existe (borrado, otra carpeta de datos): el de tu sesión.
    if (followSet && TEAMS.length && typeof SET !== 'undefined' && SET.teamId && teamById(SET.teamId)) { S.teamMe = SET.teamId; followSet = false; }
    if (TEAMS.length && S.teamMe && !teamById(S.teamMe)) S.teamMe = (typeof SET !== 'undefined' && SET.teamId && teamById(SET.teamId)) ? SET.teamId : '';
    if (!freeMe() && TEAMS.length && !S.teamMe && typeof SET !== 'undefined' && SET.teamId && teamById(SET.teamId)) S.teamMe = SET.teamId;
    if (!LIVE && TEAMS.length && S.teamFoe && !teamById(S.teamFoe)) S.teamFoe = '';
    if (LIVE && S.battleId) { S.edits = { me: {}, foe: {} }; S.selMove = null; S.field = P.blankField(); }
    S.battleId = null; S.format = ''; S.turn = 0; S.spectator = false; S.sheet = false; S.sheetRaw = []; S.foeSeen = [];
    const fromTeam = (id, extra, side) => { const t = teamById(id); const hid = LIVE ? [] : S.hide[side] || []; return [...(t ? P.parseTeam(t.text).sets.filter(m => !hid.includes(m.species)) : []), ...extra.map(x => ({ ...x }))]; };
    S.me = withEdits('me', fromTeam(freeMe() ? '' : S.teamMe, LIVE ? [] : man('me'), 'me').map(m => ({ ...m, src: m.src === 'pegado' ? 'equipo' : m.src })));
    // En Jugar, sin combate no hay rival: los del combate se van al terminar.
    S.foe = LIVE ? [] : withEdits('foe', fromTeam(S.teamFoe, S.manual.foe, 'foe').map(m => ({ ...m, src: m.src === 'pegado' ? 'equipo' : m.src })));
    const keep = (act, side) => S.off[side] && !LIVE && act && !act.length && S[side].length;
    S.meActive = keep(S.meActive, 'me') ? [] : S.meActive && S.meActive.length && S.meActive.every(i => S.me[i]) ? S.meActive : S.me.slice(0, 2).map((_, i) => i);
    S.foeActive = keep(S.foeActive, 'foe') ? [] : S.foeActive && S.foeActive.length && S.foeActive.every(i => S.foe[i]) ? S.foeActive : S.foe.slice(0, 2).map((_, i) => i);
    autoWeather();
    if (!S.me[S.selMe]) S.selMe = 0;
    if (!S.foe[S.selFoe]) S.selFoe = 0;
    if (usageFor == null) loadUsage('');
  }
  /** Sin combate: clima y campo de las habilidades de los que están en el campo, salvo que los hayas elegido tú. */
  function autoWeather() {
    if (S.field.userWT) return;
    const a = P.autoField([...S.meActive.map(i => S.me[i]), ...S.foeActive.map(i => S.foe[i])]);
    S.field.weather = a.weather; S.field.terrain = a.terrain;
  }
  async function loadUsage(format) {
    usageFor = format;
    usageMsg = 'Cargando sets más usados…';
    const el = q1('.cusage'); if (el) el.textContent = usageMsg;
    const r = await P.usage(format);
    if (usageFor !== format) return;
    U = r;
    TT = await P.tour();
    await P.dex();
    usageMsg = [TT ? `Torneos: ${TT.nTeams} equipos de ${TT.tours} torneos (Limitless, ${TT.days} días)` : '', r ? `Smogon: ${r.month}, ${r.cutoff}+` : ''].filter(Boolean).join(' · ') || 'Sin datos de uso (¿sin conexión?). El rival sale sin puntos hasta que lo edites.';
    lastHash = '';
    tick(true);
  }

  /* ---------- pintar ---------- */
  function monChip(m, i, side) {
    const act = (side === 'me' ? S.meActive : S.foeActive).includes(i);
    const sel = !S.off[side] && (side === 'me' ? S.selMe : S.selFoe) === i;
    const hp = Math.max(0, Math.min(100, m.hp));
    if (!LIVE) return `<button class="mspr${sel ? ' sel' : ''}${act ? ' act' : ''}" data-strip="${side}:${i}" title="${esc(m.species)}${act ? ' · en el campo' : ' · pulsa para sacarlo al campo'}">${spr(m.species, 'sm')}<span class="mcx" data-cx="${side}:${i}" role="button" title="Quitarlo (luego añade otro con +)">×</span></button>`;
    return `<button class="mchip${sel ? ' sel' : ''}${act ? ' act' : ''}${m.fainted ? ' fnt' : ''}" data-pick="${side}:${i}" title="${esc(m.species)}${act ? ' · en el campo' : ''}${S.battleId ? '' : ' · clic derecho: sacarlo al campo o retirarlo'}">${spr(m.species, 'sm')}<span class="mcn nolang">${esc(P.baseSpecies(m.species))}</span><i class="hpbar"><i style="width:${hp}%" class="${hpCls(m.hp)}"></i></i><small class="mchp">${m.fainted ? 'KO' : `${Math.round(hp)}%`}</small>${act ? '<em class="mcact" title="En el campo">●</em>' : ''}${LIVE ? '' : `<span class="mcx" data-cx="${side}:${i}" role="button" title="Quitarlo (luego añade otro con +)">×</span>`}</button>`;
  }
  /** En estudio: tus sprites y los del rival en una línea; pulsa uno del campo y luego uno de aquí para cambiarlo. */
  function sprRow() {
    const open = side => !!S.pick && S.pick.side === side;
    const row = side => `<div class="sprrow ${side}${open(side) ? ' picking' : ''}"><span class="lbl">${side === 'me' ? 'Tus Pokémon' : 'Sus Pokémon'}</span><div class="msprs">${S[side].map((m, i) => monChip(m, i, side)).join('')}<button class="mspr add${open(side) ? ' on' : ''}" data-add="${side}" aria-expanded="${open(side)}" title="Poner y quitar Pokémon">${open(side) ? '✓' : '+'}</button></div>${S[side].length ? `<button class="cadd" data-cclear="${side}" title="${side === 'me' ? 'Quitar todos tus Pokémon' : 'Quitar a todos los rivales'}">Vaciar</button>` : ''}</div>`;
    return `<div class="sprline" title="Pulsa un Pokémon de la arena y luego uno de arriba para cambiarlo. La × lo quita.">${row('me')}${row('foe')}</div>${pickPanel()}`;
  }
  /* ---------- poner y quitar Pokémon (0.36.7): panel en la propia página, que sigue abierto ---------- */
  const baseId = sp => toID(P.baseSpecies(sp));
  const PICK_MAX = 120;
  /** Lo que se puede poner: [{ key, species, sub, set }]; set = null → el más usado. Con texto, se busca en todo a la vez. */
  function pickItems() {
    const { side, tab, q, pc } = S.pick, seen = new Set(), own = [], box = [];
    const add = (L, key, set, sub) => { const k = P.exportSet(P.cleanSet(set)); if (seen.has(k)) return; seen.add(k); L.push({ key, species: set.species, sub, set }); };
    const mine = side === 'me' ? S.teamMe : S.teamFoe;
    for (const t of TEAMS.filter(x => x.side === side && (x.id === mine || P.inReg(x, P.regView()))).sort((a, b) => (b.id === mine) - (a.id === mine))) P.parseTeam(t.text).sets.forEach((m, i) => add(own, `t:${t.id}|${i}`, m, `${m.item || 'Sin objeto'} · ${t.name}`));
    seen.clear();
    for (const x of pc || []) { const m = P.parseSet(x.text); if (m && !m.bad) add(box, `pc:${x.id}`, m, `${m.item || 'Sin objeto'} · ${x.name || m.species}`); }
    const sp = n => ({ key: `sp:${n}`, species: n, sub: P.typesOf(n).map(t => P.TYPES_ES[t]).join(' / '), set: null });
    const top = () => [...new Set((TT ? P.tourRank(TT) : P.usageRank(U)).map(n => P.calcSpecies(n)).filter(Boolean))].map(sp);
    if (q) {
      const w = q.toLowerCase(), at = o => { const n = o.species.toLowerCase(); return n.startsWith(w) ? 0 : n.includes(w) ? 1 : 2; };
      const by = L => L.filter(o => at(o) < 2).sort((a, b) => at(a) - at(b));
      return [...by(P.SPECIES.map(sp)), ...by(own), ...by(box)];
    }
    return tab === 'own' ? own : tab === 'pc' ? box : tab === 'tour' ? top() : P.SPECIES.map(sp);
  }
  /** ¿Está puesto? Una especie, con cualquier set; un set tuyo, solo ese. */
  const pickOn = o => S[S.pick.side].findIndex(m => baseId(m.species) === baseId(o.species) && (!o.set || sameSet(m, o.set)));
  function pickCells() {
    const L = pickItems();
    return L.slice(0, S.pick.q || S.pick.tab !== 'all' ? PICK_MAX : L.length).map(o => { const on = pickOn(o) >= 0; return `<button class="pkcell${on ? ' on' : ''}" data-cpk="${esc(o.key)}" aria-pressed="${on}" title="${esc(`${o.species} · ${o.sub}`)}">${spr(o.species)}<b class="nolang">${esc(o.species)}</b><small>${esc(o.sub)}</small></button>`; }).join('') || `<p class="note">${S.pick.tab === 'pc' && !S.pick.pc ? 'Cargando…' : S.pick.q ? 'Nada coincide con esa búsqueda.' : 'No hay ninguno guardado.'}</p>`;
  }
  function pickPanel() {
    if (LIVE || !S.pick) return '';
    const { side, tab, q } = S.pick;
    const tabs = [['own', side === 'me' ? 'Tus equipos' : 'Equipos rivales'], ['pc', 'Mi PC'], ['tour', 'Más usados'], ['all', 'Todos los Pokémon']];
    return `<div class="cpkpanel ${side}"><div class="cpkbar"><b>${side === 'me' ? 'Tus Pokémon' : 'Sus Pokémon'}</b><input type="search" id="cpkQ" placeholder="Buscar por nombre…" autocomplete="off" value="${esc(q)}"><div class="seg">${tabs.map(([k, l]) => `<button data-cpktab="${k}" aria-pressed="${!q && tab === k}">${l}</button>`).join('')}</div><button class="btn sm" data-cpkpaste="1">Pegar un set…</button><button class="btn sm primary" data-cpkclose="1">Listo</button></div>
      <p class="note">Pulsa uno para ponerlo y otra vez para quitarlo. Con Intro se pone el primero.</p>
      <div class="pkgrid">${pickCells()}</div></div>`;
  }
  function openPick(side) {
    if (S.pick && S.pick.side === side) { S.pick = null; render(); return; }
    const own = TEAMS.some(t => t.side === side && P.inReg(t, P.regView()));
    S.pick = { side, tab: side === 'me' && own ? 'own' : 'all', q: '', pc: S.pick ? S.pick.pc : null };
    render(); focusPick();
    P.pcReg().then(L => { if (S.pick) { S.pick.pc = L || []; if (S.pick.tab === 'pc' || S.pick.q) refreshPick(); } }).catch(() => {});
  }
  function focusPick() { const i = q1('#cpkQ'); if (i) { i.focus({ preventScroll: true }); i.setSelectionRange(i.value.length, i.value.length); } }
  function refreshPick() { const g = q1('.cpkpanel .pkgrid'); if (g) { g.innerHTML = pickCells(); g.scrollTop = 0; } }
  /** Pone o quita el de esa casilla. */
  function togglePick(key) {
    const side = S.pick.side, o = pickItems().find(x => x.key === key);
    if (!o) return;
    const on = pickOn(o);
    if (on >= 0) { removeMon(side, on); return; }
    const set = o.set ? { ...o.set, src: key.startsWith('pc:') ? 'pc' : 'equipo' } : side === 'foe' ? defaultFoeSet(o.species) : P.tourSet(TT, U, o.species) || P.usageSet(U, o.species) || P.blankMon(o.species);
    addManual(side, { ...P.blankMon(set.species), ...P.clone(set), hp: 100, status: '', boosts: {} });
  }
  function strip(side) {
    const canAdd = !LIVE;
    const empty = !S[side].length ? `<span class="note">${LIVE ? (side === 'me' ? 'Elige tu equipo en la sesión.' : 'Aparecen al empezar un combate.') : 'Ninguno: añade con +'}</span>` : '';
    return `<div class="strip ${side}"><span class="lbl">${side === 'me' ? 'Tus Pokémon' : 'Sus Pokémon'}${canAdd ? `<button class="cadd" data-add="${side}" title="Añadir un Pokémon a mano">+ Añadir</button>` : ''}</span><div class="chips">${S[side].map((m, i) => monChip(m, i, side)).join('')}${empty}</div></div>`;
  }
  const SRC = { dex: 'Macar Dex', exacto: 'exacto', uso: 'Smogon', torneo: 'de torneo', pegado: 'pegado', equipo: 'de tu equipo', manual: 'a mano', combate: 'combate', 'sin datos': 'sin datos', pc: 'Mi PC', hoja: 'hoja de equipo' };
  /**
   * Objetivos de un ataque de área: 0 = no es de área · 1 (daño entero) · 2 (×0,75). Lo que elijas (S.field.tg) manda;
   * si no, en un combate se cuentan los que siguen en pie en el campo (y tu compañero, si también le da) y en estudio son 2.
   */
  function targetsOf(mv, attSide) {
    const tg = P.areaOf(mv, S.field);
    if (!tg) return 0;
    if (S.field.tg) return S.field.tg;
    if (!LIVE || !S.battleId) return 2;
    const up = side => { const act = side === 'me' ? S.meActive : S.foeActive; return act.length ? act.filter(i => S[side][i] && !S[side][i].fainted && S[side][i].hp > 0).length : 2; };
    const n = Math.max(1, up(attSide === 'me' ? 'foe' : 'me')) + (tg === 'allAdjacent' ? Math.max(0, up(attSide) - 1) : 0);
    return n > 1 ? 2 : 1;
  }
  const dmg = (att, def, mv, side) => P.damage(att, def, mv, S.field, side, { single: targetsOf(mv, side) === 1 });
  /** Cómo sale el daño del movimiento marcado: las 16 tiradas, PS que le quedan y qué lo cambia. */
  function detail() {
    if (!S.det) return '';
    const [attSide, ai, di, mv] = S.det;
    const defSide = attSide === 'me' ? 'foe' : 'me';
    const att = S[attSide][+ai], def = S[defSide][+di];
    if (!att || !def) return '';
    const r = dmg(att, def, mv, attSide);
    if (!r || r.err || !r.rolls) return '';
    const rolls = r.rolls.slice().sort((a, b) => a - b);
    const hits = d => (d > 0 ? Math.ceil(r.cur / d) : '∞');
    return `<div class="ddet"><h3>Cómo sale el daño <button class="dbtn" data-detx="1" title="Cerrar">×</button></h3>
      <p class="note">${esc(att.species)} · ${esc(mv)} → ${esc(def.species)} (le quedan ${r.cur}/${r.max} PS)</p>
      <div class="rolls">${rolls.map((d, i) => `<span class="${d >= r.cur ? 'ko' : ''}" title="Tirada ${i + 1} de 16"><b>${d}</b><small>${P.pct((d / r.max) * 100)}%</small><em>${d >= r.cur ? 'KO' : `${hits(d)} golpes`}</em></span>`).join('')}</div>
      <p class="dcalc" style="margin-top:6px">${esc(r.desc)}</p>
      <p class="note">${rolls.filter(d => d >= r.cur).length} de 16 tiradas lo dejan KO de un golpe${S.field.crit ? ' (con golpe crítico)' : ''}.</p></div>`;
  }
  function speedLine() {
    const a = cur('me'), b = cur('foe');
    if (!a || !b) return '';
    const sa = P.speed(a, S.field, 'me'), sb = P.speed(b, S.field, 'foe');
    let who;
    if (sa === sb) who = '<b>Empate de velocidad</b> (50%)';
    else {
      const meFirst = S.field.tr ? sa < sb : sa > sb;
      who = meFirst ? `<b class="ok">${esc(a.species)} se mueve antes</b>` : `<b class="bad">${esc(b.species)} se mueve antes</b>`;
    }
    return `<div class="spd"><span>Velocidad: ${esc(a.species)} <b>${sa}</b> · ${esc(b.species)} <b>${sb}</b>${S.field.tr ? ' · Trick Room' : ''}</span>${who}</div>`;
  }
  function fieldBox() {
    const f = S.field;
    const opt = (list, v) => list.map(([k, l]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${l}</option>`).join('');
    const tog = (key, label, on) => `<label class="tog${on ? ' on' : ''}"><input type="checkbox" data-cf="${key}"${on ? ' checked' : ''}>${label}</label>`;
    const sideRow = side => `<div class="frow"><span class="lbl">${side === 'me' ? 'Tu lado' : 'Su lado'}</span>${SIDE_FX.map(([k, l]) => tog(`${side}.${k}`, l, f[side][k])).join('')}</div>`;
    const on = [f.weather && WEATHERS.find(w => w[0] === f.weather)[1], f.terrain && `Campo ${TERRAINS.find(t => t[0] === f.terrain)[1]}`, f.tr && 'Trick Room', f.grav && 'Gravity', f.crit && 'Crítico',
      ...['me', 'foe'].flatMap(s => SIDE_FX.filter(([k]) => f[s][k]).map(([, l]) => `${l} (${s === 'me' ? 'tú' : 'rival'})`))].filter(Boolean);
    return `<details class="fieldbox"${S.fieldOpen ? ' open' : ''}><summary>Campo y pantallas${on.length ? `<span>${esc(on.join(' · '))}</span>` : ''}</summary>
      <div class="frow"><select data-cf="weather">${opt(WEATHERS, f.weather)}</select><select data-cf="terrain">${opt(TERRAINS, f.terrain)}</select>${tog('tr', 'Trick Room', f.tr)}${tog('grav', 'Gravity', f.grav)}${tog('crit', 'Golpe crítico', f.crit)}</div>
      ${sideRow('me')}${sideRow('foe')}
      ${S.battleId ? '<p class="note">Clima, campo, pantallas y Tailwind se copian del combate en cada turno.</p>' : ''}</details>`;
  }

  /* ---------- pestaña Daño, estilo calculadora de Showdown ---------- */
  const cur = side => (S.off[side] ? null : S[side][side === 'me' ? S.selMe : S.selFoe]);
  /** Los 4 movimientos de un lado contra el Pokémon elegido del otro, con su %; pulsar uno lo enseña abajo. */
  function moveCol(attSide) {
    const att = cur(attSide), def = cur(attSide === 'me' ? 'foe' : 'me');
    if (!att) return `<div class="sdmvs ${attSide}"><p class="note">${attSide === 'me' ? 'Elige tu Pokémon' : 'Elige el rival'}${LIVE ? '' : ' o añade uno con +'}.</p></div>`;
    const seen = att.seenMoves || [];
    return `<div class="sdmvs ${attSide}"><h4 class="c2who">${spr(att.species, 'sm')}<span class="nolang">${esc(P.baseSpecies(att.species))}</span>${def ? `<small>→ <span class="nolang">${esc(P.baseSpecies(def.species))}</span></small>` : ''}</h4>${att.moves.map(mv => {
      if (!mv) return '<span class="sdmv empty">—</span>';
      const d = P.moveOf(mv), r = def ? dmg(att, def, mv, attSide) : null;
      const on = S.selMove && S.selMove[0] === attSide && S.selMove[1] === mv;
      const val = d && d.category === 'Status' ? '<small>estado</small>' : r && !r.err ? `${P.pct(r.pLo)} - ${P.pct(r.pHi)}%` : '';
      const tag = attSide === 'foe' && seen.length && !seen.includes(mv) ? '<em title="No lo ha usado todavía">?</em>' : '';
      return `<button class="sdmv${on ? ' on' : ''} ${r && !r.err ? P.koClass(r.ko) : ''}" data-smv="${attSide}|${esc(mv)}" title="${esc(mvTip(mv))}">${P.typeDot(d ? d.type : '')}<span class="nolang">${esc(mv)}</span>${tag}<b>${val}</b></button>`;
    }).join('')}</div>`;
  }
  /** El cálculo del movimiento elegido: el texto de Showdown, el KO y las tiradas. */
  function mainResult() {
    let [side, mv] = S.selMove || [];
    const valid = side && cur(side) && cur(side).moves.includes(mv);
    if (!valid) {
      const a = cur('me');
      const first = a && a.moves.find(x => x && P.moveOf(x) && P.moveOf(x).category !== 'Status');
      if (!first) return '<div class="sdmain"><p class="note">Elige un movimiento.</p></div>';
      S.selMove = ['me', first]; [side, mv] = S.selMove;
    }
    const att = cur(side), def = cur(side === 'me' ? 'foe' : 'me');
    if (!def) return '<div class="sdmain"><p class="note">Falta el otro Pokémon.</p></div>';
    const r = dmg(att, def, mv, side);
    if (!r) return `<div class="sdmain"><p class="sddesc nolang">${esc(mv)}</p><p class="note">Movimiento de estado: no hace daño.</p></div>`;
    if (r.err) return `<div class="sdmain"><p class="note">No se puede calcular: ${esc(r.err)}</p></div>`;
    const nt = targetsOf(mv, side);
    const tgt = nt ? `<div class="ctgt" title="Un ataque de área hace un 25 % menos a cada uno si da a 2 o más; si solo queda uno, el daño entero"><span>Ataque de área, da a:</span><div class="seg">${[[2, '2 objetivos'], [1, '1 objetivo']].map(([k, l]) => `<button data-ctg="${k}" aria-pressed="${nt === k}">${l}</button>`).join('')}</div></div>` : '';
    const rolls = r.rolls.slice().sort((x, y) => x - y);
    S.det = [side, side === 'me' ? S.selMe : S.selFoe, side === 'me' ? S.selFoe : S.selMe, mv];
    S.lastDesc = r.desc || `${att.species} ${mv} vs ${def.species}`;
    S.lastPair = [att.species, def.species];
    S.lastAtt = side;
    return `<div class="sdmain"><p class="sddesc nolang">${esc(S.lastDesc)}</p>${tgt}
      <div class="sdko"><b class="${P.koClass(r.ko)}">${esc(P.koEs(r.ko)) || 'Sin KO'}</b>${P.bar(r)}<span>${P.pct(r.pLo)} - ${P.pct(r.pHi)}% · ${r.lo}-${r.hi} de ${r.cur}/${r.max} PS</span></div>
      <p class="sdrolls"><span class="note">Posibles daños:</span> <span class="nolang">(${rolls.join(', ')})</span></p>
      <div class="row-btns"><button class="btn sm" data-sdroll="1">${S.showRolls ? 'Ocultar tiradas' : 'Cómo sale el daño'}</button><span class="note">Cálculo a Mi PC:</span><button class="btn sm" data-sdkeep="${side}" title="Lo guarda en Mi PC, en este Pokémon (si no está, lo guarda primero)"><span class="nolang">${esc(P.baseSpecies(att.species))}</span></button><button class="btn sm" data-sdkeep="${side === 'me' ? 'foe' : 'me'}" title="Lo guarda en Mi PC, en este Pokémon (si no está, lo guarda primero)"><span class="nolang">${esc(P.baseSpecies(def.species))}</span></button><span class="note sdkeepmsg">${esc(S.keepMsg || '')}</span></div>${S.showRolls ? detail() : ''}</div>`;
  }
  /** Un Pokémon, editable aquí mismo como en la calculadora de Showdown: datos, puntos con flechas, PS y ataques. */
  function pokePanel(side) {
    const m = cur(side);
    if (!m) return `<div class="sdpoke ${side} empty"><p class="note">${side === 'me' ? 'Elige tu Pokémon' : 'Elige el rival'}${LIVE ? '' : ' o añade uno con +'}.</p></div>`;
    const st = P.stats(m) || {}, sp = P.spOf(m.species);
    const rv = m.revealed || {};
    const q = on => (side === 'foe' && on ? ' <em title="Aún no se ha visto: es lo más probable">?</em>' : '');
    const opt = (list, v) => list.map(([k, l]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${l}</option>`).join('');
    const spGuess = side === 'foe' && (m.src === 'hoja' || m.live);
    const mega = P.megaOf(m), tot = m.sp.reduce((a, b) => a + (+b || 0), 0), left = P.SP_TOTAL - tot;
    const sum = left < 0 ? `<b class="bad">${tot}/${P.SP_TOTAL}</b> <span>· te pasas ${-left}</span>` : left > 0 ? `<b class="warn">${tot}/${P.SP_TOTAL}</b> <span>· te quedan ${left}</span>` : `<b class="ok">${tot}/${P.SP_TOTAL}</b> <span>· completo</span>`;
    const pcOpen = S.pcName === side;
    const mvOpen = S.mvPick && S.mvPick[0] === side;
    const itOpen = S.itPick === side;
    const ii = m.item && P.itemInfo(m.item);
    const orig = side === 'me' ? origSet(m) : null;
    const changed = orig && !sameSet(orig, m);
    return `<div class="sdpoke ${side} c2poke">
      <div class="sdph">${spr(mega)}<div class="sdpn"><b class="nolang">${esc(m.nick && m.nick !== m.species ? `${m.nick} (${m.species})` : m.species)}</b><div class="tytags">${P.typesOf(mega).map(P.typeBadge).join('')}</div><span class="src ${toID(m.src)}">${esc(SRC[m.src] || m.src || '')}</span></div>
        <span style="flex:1"></span><button class="btn sm" data-edit="${side}" title="Editor completo: sets más usados, Mi PC, pegar el set">Editar</button><button class="btn sm${pcOpen ? ' on' : ''}" data-cpc="${side}" title="Guardar este Pokémon, tal cual está, en Mi PC con el nombre que quieras">→ Mi PC</button></div>
      ${pcOpen ? `<div class="cpcrow"><input id="cPcName-${side}" maxlength="80" placeholder="Nombre en Mi PC" value="${esc(m.nick && m.nick !== m.species ? m.nick : `${P.baseSpecies(m.species)} · ${m.item || 'sin objeto'}`)}"><button class="btn sm primary" data-cpcok="${side}">Guardar</button><button class="btn sm" data-cpc="${side}">Cancelar</button></div>` : ''}
      ${S.pcMsg && S.pcMsg[0] === side ? `<p class="okmsg cpcmsg">${esc(S.pcMsg[1])}</p>` : ''}
      ${mega !== m.species ? `<p class="note cforme">Forma Mega: <b class="nolang">${esc(mega)}</b> · habilidad ${esc(P.abilitiesOf(mega)[0] || '')}</p>` : ''}
      <div class="sdgrid">
        <div class="field">Objeto${q(m.item && !rv.item && m.live)}<button class="citem${itOpen ? ' on' : ''}" data-citem="${side}" title="Cambiar el objeto aquí mismo">${ii && ii.img ? `<img src="${ii.img}" alt="">` : ''}<span class="nolang">${esc(m.item || 'Sin objeto')}</span><i>▾</i></button></div>
        <label class="field">Habilidad${q(m.ability && !rv.ability && m.live)}<select data-ce="${side}:ability">${[...new Set([m.ability, ...P.abilitiesOf(m.species)].filter(Boolean))].map(a => `<option${a === m.ability ? ' selected' : ''}>${esc(a)}</option>`).join('')}</select></label>
        <label class="field">Naturaleza<select data-ce="${side}:nature">${P.NATURES.map(n => `<option value="${n.name}"${n.name === m.nature ? ' selected' : ''}>${esc(P.natLabel(n.name))}</option>`).join('')}</select></label>
        <label class="field">Estado<select data-ce="${side}:status">${opt(P.STATUS, m.status || '')}</select></label>
      </div>
      ${itOpen ? `<div class="citpanel">${P.itemPanel(m.species, U, TT, S.itTab || 'top', S.itQ || '')}<button class="btn sm" data-citem="${side}">Cerrar</button></div>` : ''}
      <table class="sdstats c2stats"><thead><tr><th></th><th title="Lo que da la base a nivel 50 sin puntos ni naturaleza (PS: base + 75; el resto: base + 20)">Base nv. 50</th><th>Puntos (SP)${spGuess ? ' <em title="El reparto del rival no se ve: es el más común. Cámbialo si sabes otro.">?</em>' : ''}</th><th>Stat</th><th>Nivel</th></tr></thead><tbody>
        ${STATS.map((k, i) => { const nm = P.natMult(m.nature, k), b = (m.boosts && m.boosts[k]) || 0, v = m.sp[i] || 0; return `<tr class="${nm > 1 ? 'up' : nm < 1 ? 'dn' : ''}"><th><span class="c2sn"><span>${SL[k]}</span>${i ? `<span class="snat"><button class="${nm > 1 ? 'on' : ''}" data-natp="${side}:${k}" title="Naturaleza que sube ${SL[k]}">+</button><button class="${nm < 1 ? 'on' : ''}" data-natm="${side}:${k}" title="Naturaleza que baja ${SL[k]}">−</button></span>` : ''}</span></th><td title="${sp ? `Base ${sp.baseStats[k]}` : ''}">${sp ? sp.baseStats[k] + (k === 'hp' ? 75 : 20) : ''}</td>
          <td><div class="cstep"><button data-csp="${side}:${i}:-1" title="−1 (Mayús: −4)"${v <= 0 ? ' disabled' : ''}>−</button><input type="number" min="0" max="${P.SP_MAX}" value="${v}" data-ce="${side}:sp:${i}"${i ? ' title="Escribe + o − aquí para la naturaleza (p. ej. 32+)"' : ''} class="${v >= P.SP_MAX ? 'max' : v ? 'set' : ''}"><button data-csp="${side}:${i}:1" title="+1 (Mayús: +4)"${v >= P.SP_MAX || left <= 0 ? ' disabled' : ''}>+</button></div></td><td><b>${st[k] ?? ''}</b></td>
          <td>${i ? `<div class="cstep cboost"><button data-cbo="${side}:${k}:-1" title="Bajar un nivel"${b <= -6 ? ' disabled' : ''}>▼</button><span class="${b > 0 ? 'up' : b < 0 ? 'dn' : ''}">${b > 0 ? `+${b}` : b}</span><button data-cbo="${side}:${k}:1" title="Subir un nivel"${b >= 6 ? ' disabled' : ''}>▲</button></div>` : ''}</td></tr>`; }).join('')}
      </tbody><tfoot><tr><td colspan="5"><div class="cspsum">Puntos: ${sum}<span class="note"> · máximo ${P.SP_MAX} por stat</span>${tot ? `<button class="btn sm" data-csp0="${side}" title="Todos los puntos a 0">A 0</button>` : ''}</div></td></tr></tfoot></table>
      <div class="sdhp"><span>PS</span><div class="hpline"><i style="width:${Math.max(0, Math.min(100, m.hp))}%" class="${hpCls(m.hp)}"></i></div><label><input type="number" min="0" max="100" step="1" value="${Math.round(m.hp)}" data-hp="${side}">%</label><span class="note">${st.hp ? `${Math.round((st.hp * m.hp) / 100)}/${st.hp}` : ''}</span></div>
      <div class="c2moves">${[0, 1, 2, 3].map(i => { const x = m.moves[i] || '', d = x && P.moveOf(x), on = mvOpen && S.mvPick[1] === i; return `<button class="c2mv${d ? ` t-${esc(d.type)}` : ' empty'}${on ? ' on' : ''}" data-cmv="${side}:${i}" title="${x ? esc(mvTip(x)) : 'Cambiar el movimiento'}">${x ? `<b class="nolang">${d ? P.catIcon(d.category) : ''}${esc(x)}</b>${d ? P.typeBadge(d.type) : ''}<span class="c2cat">${d ? (d.category === 'Status' ? 'Estado' : d.category === 'Physical' ? 'Físico' : 'Especial') : ''}</span><span class="c2bp">${d && d.basePower ? d.basePower : '—'}</span>` : `<span class="note">Movimiento ${i + 1}</span>`}</button>`; }).join('')}</div>
      ${mvOpen ? P.movePanel(m.species, U, TT, S.mvQ || '', m.moves, m.moves[S.mvPick[1]] || '') : ''}
      ${changed ? `<div class="cresetrow"><span>Cambiado respecto a tu equipo</span><button class="clink" data-creset="${side}" title="Vuelve a dejarlo como está en tu equipo (${esc(orig.team)}): objeto, habilidad, naturaleza, puntos y ataques">↺ Como en tu equipo</button></div>` : ''}
    </div>`;
  }
  function arena() {
    const bench = (side, act) => S[side].map((m, i) => ({ m, i })).filter(x => S.off[side] || (!act.includes(x.i) && (act.length || x.i !== (side === 'me' ? S.selMe : S.selFoe))));
    const pickAct = (side, act, sel) => { if (S.off[side]) return []; const ids = act.length ? act.slice(0, 2) : [sel]; if (!ids.includes(sel)) ids[0] = sel; return ids.filter(i => S[side][i]).map(i => ({ m: S[side][i], i })); };
    return arenaHTML({ me: pickAct('me', S.meActive, S.selMe), foe: pickAct('foe', S.foeActive, S.selFoe), sel: { me: S.selMe, foe: S.selFoe }, field: S.field, pick: true, out: !LIVE, bench: { me: bench('me', S.meActive), foe: bench('foe', S.foeActive) } });
  }

  /** Tu Pokémon como está en tu equipo (el elegido o el de la sesión), para poder volver a él. */
  function origSet(m) {
    for (const id of [S.teamMe, typeof SET !== 'undefined' ? SET.teamId : '']) {
      if (!id) continue;
      const s = setFromTeam(id, m.species);
      if (s) return { ...s, team: (teamById(id) || {}).name || '' };
    }
    return null;
  }
  const sameSet = (a, b) => toID(a.item) === toID(b.item) && toID(a.ability) === toID(b.ability) && a.nature === b.nature && a.sp.join() === b.sp.join() && a.moves.map(toID).join() === b.moves.map(toID).join();
  function resetMon(side) {
    const m = cur(side), o = m && origSet(m);
    if (!o) return;
    delete S.edits[side][m.species];
    const fresh = { ...P.clone(o), species: m.species, src: 'equipo' };
    delete fresh.team;
    Object.assign(m, fresh);
    if (!LIVE) { const k = man(side).findIndex(x => x.species === m.species); if (k >= 0) { man(side)[k] = { ...man(side)[k], ...fresh }; persist(); } }
    lastHash = '';
  }
  /** Cambiar algo del Pokémon desde la calculadora (se recuerda como cambio a mano). */
  function applyEdit(side, key, value, extra) {
    const m = cur(side);
    if (!m) return;
    const patch = {};
    if (key === 'item') patch.item = value.trim() ? P.nameOf('items', value.trim()) : '';
    else if (key === 'ability' || key === 'nature' || key === 'status') patch[key] = value;
    else if (key === 'sp') { const sp = m.sp.slice(); sp[+extra] = Math.max(0, Math.min(P.SP_MAX, Math.round(+value || 0))); patch.sp = sp; }
    else if (key === 'boost') patch.boosts = { ...(m.boosts || {}), [extra]: +value || 0 };
    else if (key === 'move') { const mv = m.moves.slice(); mv[+extra] = value.trim() ? P.nameOf('moves', value.trim()) : ''; patch.moves = mv; }
    Object.assign(m, patch);
    if (key !== 'boost' && key !== 'status' && m.src !== 'exacto') m.src = 'manual';
    S.edits[side][m.species] = { ...(S.edits[side][m.species] || {}), ...patch, ...(m.src === 'manual' ? { src: 'manual' } : {}) };
    // En la de estudio, lo que añadiste a mano se recuerda con el cambio.
    if (!LIVE) { const k = man(side).findIndex(x => x.species === m.species); if (k >= 0) { Object.assign(man(side)[k], patch); persist(); } }
  }
  /** + o − de naturaleza en una stat (botón o escrito en sus puntos). */
  function natTo(side, k, sign) {
    const m = cur(side);
    if (!m || k === 'hp') return;
    const c = { nature: m.nature, moves: m.moves };
    P.setNature(c, sign === '+' ? k : '', sign === '+' ? '' : k);
    if (c.nature !== m.nature) applyEdit(side, 'nature', c.nature);
    lastHash = ''; render();
  }
  /** Campo como en Showdown: botones. */
  function fieldPanel() {
    const f = S.field;
    const b = (attr, val, label, on) => `<button class="${on ? 'on' : ''}" data-${attr}="${esc(val)}">${label}</button>`;
    // Ordenado: clima, campo y otros en rejilla; pantallas y apoyos en una tabla con tu lado y el suyo.
    const sides = `<table class="c2fside"><thead><tr><th></th><th>Tu lado</th><th>Su lado</th></tr></thead><tbody>${SIDE_FX.map(([k, l]) => `<tr><th>${l}</th>${['me', 'foe'].map(s => `<td><button class="${f[s][k] ? 'on' : ''}" data-cfs="${s}.${k}" title="${l} · ${typeof I18N !== 'undefined' && I18N.lang === 'en' ? (s === 'me' ? 'your side' : 'their side') : s === 'me' ? 'tu lado' : 'su lado'}">${f[s][k] ? '✓' : ''}</button></td>`).join('')}</tr>`).join('')}</tbody></table>`;
    return `<div class="sdfield c2fld"><h4>Campo</h4>
      <div class="sdfrow"><span class="lbl">Clima</span><div class="sdbtns g3">${WEATHERS.map(([k, l]) => b('cfw', k, l, f.weather === k)).join('')}</div></div>
      <div class="sdfrow"><span class="lbl">Campo</span><div class="sdbtns g3">${TERRAINS.map(([k, l]) => b('cft', k, l, f.terrain === k)).join('')}</div></div>
      <div class="sdfrow"><span class="lbl">Otros</span><div class="sdbtns g3">${b('cfo', 'tr', 'Trick Room', f.tr)}${b('cfo', 'grav', 'Gravity', f.grav)}${b('cfo', 'crit', 'Golpe crítico', f.crit)}</div></div>
      ${sides}
      ${S.battleId ? '<p class="note">Clima, campo, pantallas y Tailwind se copian del combate en cada turno.</p>' : ''}</div>`;
  }

  function topHTML() {
    const srcSeg = `<div class="csrc"><span class="note">Sets del rival que no conoces:</span><div class="seg">${[['dex', 'Macar Dex'], ['tour', 'Torneos'], ['smogon', 'Smogon']].map(([k, l]) => `<button data-csrc="${k}" aria-pressed="${(S.setSrc || 'dex') === k}" title="${k === 'dex' ? 'Los sets de tu Macar Dex: habilidad y movimientos de Smogon del mes, objeto y reparto más usados. Se actualiza cada lunes.' : k === 'tour' ? 'Lo más llevado en los torneos online de Limitless de los últimos 30 días (jugadores de torneo).' : 'Lo más usado en el ladder de Showdown este mes (1760+).'}">${l}</button>`).join('')}</div></div>`;
    if (LIVE) {
      const status = S.battleId
        ? (cfg.source ? `<span class="pill live">REPLAY</span><span>Turno ${S.turn}${S.sheet ? ' · con hoja de equipo' : ''}</span>` : `<span class="pill live">EN DIRECTO</span><span>Turno ${S.turn}${S.spectator ? ' · espectador' : ''}${S.sheet ? ' · con hoja de equipo' : ''}</span>`)
        : '<span class="pill" title="Aquí salen los Pokémon del combate que juegues y se van al terminar. Para estudiar sets y equipos, usa la página Calculadora.">SIN COMBATE</span><span>Se llena sola al empezar un combate</span>';
      return `<div class="ctop">${status}<span style="flex:1"></span><button class="btn sm" data-cwide="1" title="Abrir la calculadora más ancha o volver a tu ancho">${window.CalcDrawer && CalcDrawer.wide() ? '⇥ Más estrecha' : '⇤ Más ancha'}</button><button class="btn sm" data-dex="1" title="Info Pokémon: busca por nombre o número">Pokédex</button></div>
        <div class="csrcwrap" title="${S.sheet ? 'Rival con hoja de equipo: objeto, habilidad, naturaleza y movimientos son los suyos; el reparto (SP) es el más común con esa naturaleza.' : 'Sin hoja de equipo: lo que no se ha visto sale de la fuente elegida y se corrige según se ve en el combate.'}">${srcSeg}</div>`;
    }
    // Solo los equipos de la regulación (en Jugar, la actual; en la página, la que ves); el elegido siempre sale.
    const teamOpt = (side, v) => `<option value="">${side === 'me' ? 'Tu equipo…' : 'Equipo rival…'}</option>${TEAMS.filter(t => t.side === side && (t.id === v || P.inReg(t, LIVE ? P.regCur() : P.regView()))).map(t => `<option value="${esc(t.id)}"${t.id === v ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}`;
    return `<div class="ctop"><span class="pill">ESTUDIO</span><span>Tus equipos, Mi PC y los rivales de tus partidas</span><span style="flex:1"></span><button class="btn sm" data-dex="1" title="Info Pokémon: busca por nombre o número">Pokédex</button></div>
      <div class="cmode"><span class="note">Tus Pokémon:</span><div class="seg">${[['team', 'Tu equipo'], ['free', 'Los que tú elijas']].map(([k, l]) => `<button data-cmode="${k}" aria-pressed="${(S.meMode || 'team') === k}" title="${k === 'team' ? 'Un equipo tuyo: por defecto, el de tu sesión' : 'Empieza vacío y añade con + los Pokémon que quieras: de Mi PC, de tus equipos o nuevos'}">${l}</button>`).join('')}</div>
        ${S.meMode === 'free' ? `<span class="note">Añade los tuyos con + en «Tus Pokémon».</span>` : ''}</div>
      ${buildBar()}
      <div class="cteams">${S.meMode === 'free' ? '' : `<select data-cteam="me" title="Tu equipo">${teamOpt('me', S.teamMe)}</select>${teamBar()}`}
        <select data-cteam="foe" title="Equipo del rival: sus sets mandan sobre los más usados">${teamOpt('foe', S.teamFoe)}</select>
        <button class="btn sm" data-cmatch="1" title="Los rivales de una partida tuya: su hoja de equipo (OTS) con el reparto más común">De una partida</button>
        <button class="btn sm" data-cpaste="1" title="Pegar o traer de Pokepaste un equipo rival">Pegar rival</button>
        ${LIVE ? '' : P.regSel()}</div>
      ${srcSeg}`;
  }

  /* ---------- Jugar: tus cálculos de Mi PC contra los rivales de esta partida ---------- */
  let PCL = null;
  function loadPC() { P.pcList().then(l => { PCL = l || []; if (LIVE) render(); }).catch(() => {}); }
  /** Los cálculos guardados de tu Pokémon elegido (en la regulación actual) que nombran a alguno de los rivales del combate. */
  function savedHTML() {
    if (!LIVE || !S.battleId) return '';
    if (!PCL) { loadPC(); PCL = []; return ''; }
    const me = S.me[S.selMe];
    const foes = [...new Set(S.foe.map(f => P.baseSpecies(f.species)).filter(Boolean))];
    if (!me || !foes.length) return '';
    const out = P.calcsVs(PCL, me.species, foes, P.regCur(), (me.sp || []).some(v => v > 0) ? me : null);
    const name = P.baseSpecies(me.species);
    const head = `<h4>${spr(me.species, 'xs')}<span>Tus cálculos de Mi PC</span> <span class="note">· <span class="nolang">${esc(name)}</span> <span>contra estos rivales</span></span></h4>`;
    if (!out.length) return `<div class="lvcalcs">${head}<p class="note">Ninguno guardado contra estos rivales. En la página Calculadora, «Cálculo a Mi PC» los guarda y luego salen aquí.</p></div>`;
    return `<div class="lvcalcs">${head}${out.map(o => `<div class="lvcalc" title="${esc(o.foe)}">${spr(o.foe, 'sm')}<i class="lvk ${o.k}">${o.k === 'off' ? 'Ataca' : 'Recibe'}</i><span class="lvt">${o.c.n ? `<b class="nolang">${esc(o.c.n)}</b>` : ''}<span class="nolang">${P.calcHTML(o.c.t, o.k)}</span></span></div>`).join('')}</div>`;
  }
  function render() {
    const el = root();
    if (!el) return;
    P.datalists();
    const g = q1('.cpkpanel .pkgrid'), top = g ? g.scrollTop : 0, f = document.activeElement && document.activeElement.id === 'cpkQ';
    keepScroll(el, () => paintInto(el));
    const g2 = q1('.cpkpanel .pkgrid');
    if (g2) { g2.scrollTop = top; if (f) focusPick(); }
  }
  function paintInto(el) {
    const back = S.tab === 'dmg' ? '' : '<button class="btn sm" data-ctab="dmg" title="Volver a la pestaña Daño">← Daño</button>';
    el.innerHTML = `${topHTML()}
      ${LIVE ? strip('me') + strip('foe') : sprRow()}
      <div class="ctabbar">${back}<div class="seg ctabs" role="tablist"><button data-ctab="dmg" aria-pressed="${S.tab === 'dmg'}">Daño</button><button data-ctab="multi" aria-pressed="${S.tab === 'multi'}">Multicalc</button><button data-ctab="tree" aria-pressed="${S.tab === 'tree'}" title="Tus mejores jugadas, lo que puede responder el rival y qué pasa después, turno a turno">Árbol</button></div></div>
      <div class="ctabbody">${S.tab === 'multi' ? Multi.render(api_state()) : S.tab === 'tree' ? Multi.renderTree(api_state()) : `
        <div class="c2">
          <div class="c2top"><div class="c2arena">${arena()}${speedLine()}</div><div class="c2moves-col"><div class="sdres">${moveCol('me')}${moveCol('foe')}</div></div></div>
          <div class="c2res">${mainResult()}</div>${savedHTML()}
          <div class="c2panels"><div class="c2me">${pokePanel('me')}</div><div class="c2field">${fieldPanel()}</div><div class="c2foe">${pokePanel('foe')}</div></div>
        </div>`}</div>
      ${S.tab === 'dmg' ? '' : fieldBox()}
      <p class="note usage cusage">${esc(usageMsg)}</p>`;
  }
  /** Saca un Pokémon de la fila al campo: si ya está, lo elige; si no, ocupa el hueco libre o sustituye al elegido. */
  function toArena(side, i) {
    const key = side === 'me' ? 'meActive' : 'foeActive', selKey = side === 'me' ? 'selMe' : 'selFoe';
    const act = (S[key] || []).filter(k => S[side][k]);
    if (!act.includes(i)) {
      if (!act.length && !S.off[side] && S[side][S[selKey]] && S[selKey] !== i) act.push(S[selKey]);
      if (act.length < 2) act.push(i);
      else { const at = act.indexOf(S[selKey]); act[at >= 0 ? at : 0] = i; }
    }
    S[key] = act;
    S.off[side] = false;
    S[selKey] = i;
    autoWeather();
    persist(); render();
  }
  /** Lo que la Multicalc necesita saber. */
  const api_state = () => ({ S, me: S.me, foe: S.foe, meActive: S.meActive, foeActive: S.foeActive, field: S.field, live: !!S.battleId, turn: S.turn, battleId: S.battleId });

  /* ---------- editar / añadir ---------- */
  function addManual(side, m) {
    const base = baseId(m.species), acts = side === 'me' ? 'meActive' : 'foeActive', sel = side === 'me' ? 'selMe' : 'selFoe';
    // Los que están en el campo se recuerdan por especie: al poner uno, los números de la fila pueden moverse.
    const had = S[acts].map(i => S[side][i]).filter(Boolean).map(x => baseId(x.species)), was = !S.off[side] && S[side][S[sel]] && baseId(S[side][S[sel]].species);
    const L = man(side), k = L.findIndex(x => baseId(x.species) === base);
    if (k >= 0) L.splice(k, 1);
    for (const sp of Object.keys(S.edits[side])) if (baseId(sp) === base) delete S.edits[side][sp];
    // Si ya está en el equipo elegido: el mismo set vuelve a su sitio; con otro set, el nuevo lo sustituye.
    const t = LIVE ? null : teamById(side === 'me' ? (freeMe() ? '' : S.teamMe) : S.teamFoe);
    const own = t && P.parseTeam(t.text).sets.find(x => baseId(x.species) === base);
    if (!LIVE) S.hide[side] = S.hide[side].filter(x => baseId(x) !== base);
    if (!own || !sameSet(own, m)) { if (own) S.hide[side].push(own.species); L.push(P.clone(m)); }
    const off = S.off[side];
    S[acts] = [];
    applyManual();
    const at = b => S[side].findIndex(x => baseId(x.species) === b);
    S[acts] = had.map(at).filter(i => i >= 0);
    S.off[side] = off || !S[acts].length; // sin nadie en el campo, entra solo el nuevo
    S[sel] = Math.max(0, at(was));
    lastHash = '';
    toArena(side, Math.max(0, at(base)));
  }
  /** Pegar o escribir un set a mano y ponerlo. */
  function pasteNew(side) {
    P.openEditor({ set: P.blankMon(''), side, title: side === 'me' ? 'Elegir tu Pokémon' : 'Elegir rival', live: true, onSave: m => addManual(side, { ...m, src: 'manual' }) });
  }
  function edit(side, idx) {
    const was = S[side][idx];
    if (!was) return;
    P.openEditor({
      set: was, side, usage: U, live: true,
      onDelete: () => removeMon(side, idx),
      deleteLabel: 'Quitar de la calculadora',
      onSave: m => {
        const { live, fainted, nick, revealed, seenMoves, ...keep } = m; // eslint-disable-line no-unused-vars
        if (keep.src !== 'exacto' && keep.src !== 'pc') keep.src = 'manual';
        S.edits[side][was.species] = keep;
        S[side][idx] = { ...S[side][idx], ...keep };
        if (!LIVE) { const k = man(side).findIndex(x => x.species === was.species); if (k >= 0) man(side)[k] = { ...man(side)[k], ...keep }; }
        persist(); lastHash = ''; render();
      }
    });
  }
  function removeMon(side, idx) {
    const m = S[side][idx];
    if (!m) return;
    const k = man(side).findIndex(x => x.species === m.species);
    if (k >= 0) man(side).splice(k, 1);
    else if (!LIVE && !S.hide[side].includes(m.species)) S.hide[side].push(m.species);
    S[side].splice(idx, 1);
    const sel = side === 'me' ? 'selMe' : 'selFoe', act = side === 'me' ? 'meActive' : 'foeActive';
    const was = S[act].length;
    S[act] = S[act].filter(i => i !== idx).map(i => (i > idx ? i - 1 : i));
    if (was && !S[act].length && S[side].length && !LIVE) S.off[side] = true; // era el único del campo: se queda vacío
    if (S[act].length && !S[act].includes(S[sel] > idx ? S[sel] - 1 : S[sel])) S[sel] = S[act][0]; else if (S[sel] > idx) S[sel]--;
    if (S[sel] >= S[side].length) S[sel] = Math.max(0, S[side].length - 1);
    persist(); lastHash = ''; tick(true);
  }

  /** Añadir un equipo rival rápido: pegar texto o enlace de Pokepaste. */
  function quickRival() {
    const box = $('#modalBox');
    box.onclick = box.onchange = box.oninput = null;
    box.innerHTML = `<button class="btn x" id="mClose">Cerrar</button>
      <h2>Equipo rival</h2>
      <p class="note">Pega su hoja de equipo o un enlace de Pokepaste. Se guarda en tu Team Box y la calculadora usa esos sets antes que los más usados.</p>
      <div class="ed" style="margin-top:10px"><label class="field">Nombre<input id="qName" placeholder="Ej.: Rival de la final"></label>
        <label class="field">Enlace de Pokepaste<input id="qUrl" placeholder="https://pokepast.es/…"></label></div>
      <textarea id="qTxt" rows="9" placeholder="…o pega aquí el equipo exportado de Showdown"></textarea>
      <div class="row-btns"><button class="btn" id="qFetch">Traer Pokepaste</button><span class="note" id="qMsg"></span><span style="flex:1"></span><button class="btn primary" id="qSave">Guardar y usar</button></div>`;
    $('#mClose').onclick = closeModal;
    box.onclick = async e => {
      const t = e.target.closest('button');
      if (!t) return;
      if (t.id === 'qFetch') {
        $('#qMsg').textContent = 'Trayendo…';
        const r = await api.fetchPaste($('#qUrl').value);
        if (!r.ok) { $('#qMsg').textContent = r.why; return; }
        $('#qTxt').value = r.text;
        if (!$('#qName').value && r.title) $('#qName').value = r.title;
        $('#qMsg').textContent = 'Listo. Revisa y guarda.';
      } else if (t.id === 'qSave') {
        const r = P.parseTeam($('#qTxt').value);
        if (!r.sets.length) { $('#qMsg').textContent = `No he reconocido ningún Pokémon de Champions.${r.bad.length ? ` Desconocidos: ${r.bad.join(', ')}` : ''}`; return; }
        const v = await P.saveTeam({ name: $('#qName').value.trim() || r.sets.map(s => s.species).slice(0, 3).join(' / '), side: 'foe', text: $('#qTxt').value });
        TEAMS = await P.teams();
        S.teamFoe = v.id; S.edits.foe = {};
        persist(); closeModal(); lastHash = ''; tick(true);
      }
    };
    $('#modal').classList.remove('hide');
    $('#qTxt').focus();
  }
  /** Rivales de tus partidas: su hoja de equipo (o lo que se vio) con el reparto más común. */
  function fromMatch() {
    const list = (typeof M !== 'undefined' && Array.isArray(M) ? M : []).filter(s => s.me && s[s.opp || 'p2']).slice().sort((a, b) => b.endedAt - a.endedAt).slice(0, 60);
    const box = $('#modalBox');
    box.onclick = box.onchange = box.oninput = null;
    const row = s => {
      const o = s[s.opp || 'p2'], mons = (o.sheet && o.sheet.length ? o.sheet.map(x => x.species) : o.preview.length ? o.preview : o.brought);
      return `<button class="cmrow" data-cmpick="${esc(s.id)}"><span class="pill ${s.result === 'win' ? 'win' : s.result === 'loss' ? 'loss' : 'tie'}">${s.result === 'win' ? 'W' : s.result === 'loss' ? 'L' : '–'}</span><b class="nolang">${esc(o.name)}</b><span class="cmmons">${mons.map(n => spr(n, 'sm')).join('')}</span><small>${o.sheet ? 'OTS' : 'sin hoja'} · ${fmtDate(s.endedAt)}</small></button>`;
    };
    box.innerHTML = `<button class="btn x" id="mClose">Cerrar</button><h2>Rivales de tus partidas</h2>
      <p class="note">Elige una partida: sus Pokémon pasan a «Sus Pokémon». Con hoja de equipo (OTS) llevan su objeto, habilidad, naturaleza y movimientos; el reparto (SP) es el más común con esa naturaleza y lo puedes cambiar.</p>
      <div class="cmlist">${list.length ? list.map(row).join('') : '<p class="note">Aún no hay partidas guardadas.</p>'}</div>`;
    $('#mClose').onclick = closeModal;
    box.onclick = e => {
      const b = e.target.closest('[data-cmpick]');
      if (!b) return;
      const s = list.find(x => x.id === b.dataset.cmpick);
      const o = s[s.opp || 'p2'];
      const sets = o.sheet && o.sheet.length ? o.sheet.map(x => P.sheetSet(x, U)).filter(Boolean)
        : (o.preview.length ? o.preview : o.brought).map(n => { const sp = P.calcSpecies(n); return sp ? defaultFoeSet(sp) : null; }).filter(Boolean).map(m => {
          const seen = ((o.moves || {})[Object.keys(o.moves || {}).find(k => toID(P.baseSpecies(k)) === toID(P.baseSpecies(m.species)))] || []).map(x => P.nameOf('moves', x));
          if (seen.length) m.moves = [...seen, ...m.moves.filter(x => x && !seen.includes(x)), '', '', '', ''].slice(0, 4);
          return m;
        });
      S.teamFoe = ''; S.manual.foe = sets.map(m => ({ ...m, hp: 100, boosts: {} })); S.edits.foe = {}; S.foeActive = []; S.off.foe = false;
      S.selFoe = 0; persist(); closeModal(); applyManual(); lastHash = ''; render();
    };
    $('#modal').classList.remove('hide');
  }
  /** Guarda el cálculo de ahora en Mi PC, en el Pokémon elegido (sus sets de esa especie; si no tiene, lo guarda primero). */
  async function keepCalc(side) {
    if (!S.lastDesc) return;
    const m = cur(side);
    if (!m) return;
    const id = P.monKey(m.species);
    if (side === 'me' && typeof PC !== 'undefined') await PC.sync(); // la caja de tus equipos, al día antes de guardar
    let list = (await P.pcList()).slice();
    // En la regulación de esta calculadora (en Jugar, la actual; en la página, la que ves).
    const rg = LIVE ? P.regCur() : P.regTarget();
    const k = side === S.lastAtt ? 'off' : 'def';
    // Los tuyos, solo donde cuadra (1.0.1): antes iba a todos los de esa especie, aunque fueran de otro equipo y con otro set.
    let hits = list.filter(x => { const s = P.parseSet(x.text); return s && !s.bad && P.monKey(s.species) === id && (x.side || 'me') === side && P.regOf(x) === rg && (side === 'foe' || P.calcFits({ t: S.lastDesc, k }, s)); });
    let fresh = false;
    if (!hits.length) {
      const text = P.exportSet(P.cleanSet(m)), same = list.find(x => x.text === text && (x.side || 'me') === side && P.regOf(x) === rg);
      if (same) hits = [same];
    }
    if (!hits.length) {
      fresh = side === 'me';
      const r = await P.pcAdd(P.cleanSet(m), { name: m.nick && m.nick !== m.species ? m.nick : P.baseSpecies(m.species), side, box: side === 'foe' ? 'Rivales' : '', reg: rg });
      if (!r.ok) { S.keepMsg = r.why; render(); return; }
      list = (await P.pcList()).slice();
      hits = list.filter(x => x.id === r.item.id);
    }
    // Ofensivo si este Pokémon es el que ataca; defensivo si es el que recibe.
    for (const x of hits) x.calcs = [...(x.calcs || []).filter(c => c.t !== S.lastDesc), { t: S.lastDesc, at: Date.now(), k }].slice(-60);
    await DB.set('pc', list);
    S.keepMsg = `Guardado en Mi PC: ${P.baseSpecies(m.species)}${hits.length > 1 ? ` (${hits.length} sets)` : ''} · ${k === 'off' ? 'cálculo ofensivo' : 'cálculo defensivo'}.${fresh ? ' Set nuevo: ninguno de los guardados era así.' : ''}`;
    render();
    setTimeout(() => { S.keepMsg = ''; }, 4000);
  }
  /** Este Pokémon, tal cual está en la calculadora, a Mi PC con su nombre. */
  async function toPC(side) {
    const m = cur(side), inp = q1(`#cPcName-${side}`);
    if (!m) return;
    const name = inp ? inp.value.trim().slice(0, 80) : '';
    const rg = LIVE ? P.regCur() : P.regTarget();
    const r = await P.pcAdd(P.cleanSet(m), { name, side, box: side === 'foe' ? 'Rivales' : '', reg: rg });
    let msg = r.ok ? `Guardado en Mi PC${name ? `: ${name}` : ''}.` : r.why;
    // Ese mismo set ya estaba: se le pone el nombre nuevo.
    if (!r.ok && name) {
      const text = P.exportSet(P.cleanSet(m)), L = (await P.pcList()).slice(), k = L.findIndex(x => x.text === text && x.side === side && P.regOf(x) === rg);
      if (k >= 0) { L[k] = { ...L[k], name, up: Date.now() }; await DB.set('pc', L); msg = `Ya estaba en Mi PC: ahora se llama ${name}.`; }
    }
    S.pcName = null;
    S.pcMsg = [side, msg];
    render();
    setTimeout(() => { S.pcMsg = null; }, 4000);
  }

  /* ---------- eventos ---------- */
  function bind() {
    const el = root();
    el.addEventListener('click', e => {
      // × en un Pokémon de las filas: se quita (luego puedes añadir otro con +).
      const x = e.target.closest('[data-cx]');
      if (x) { e.stopPropagation(); const [side, i] = x.dataset.cx.split(':'); removeMon(side, +i); return; }
      // × en la arena: sale del campo, pero sigue en la fila.
      const o = e.target.closest('[data-cout]');
      if (o) {
        e.stopPropagation();
        const [side, i] = o.dataset.cout.split(':'), key = side === 'me' ? 'meActive' : 'foeActive', sel = side === 'me' ? 'selMe' : 'selFoe';
        S[key] = S[key].filter(k => k !== +i);
        S.off[side] = !S[key].length;
        if (S[sel] === +i && S[key].length) S[sel] = S[key][0];
        autoWeather(); persist(); render(); return;
      }
      const t = e.target.closest('button');
      if (!t) return;
      if (t.dataset.cpk) { togglePick(t.dataset.cpk); focusPick(); return; }
      if (t.dataset.cpktab) { S.pick.tab = t.dataset.cpktab; S.pick.q = ''; render(); refreshPick(); focusPick(); return; }
      if (t.dataset.cpkclose) { S.pick = null; render(); return; }
      if (t.dataset.cpkpaste) { pasteNew(S.pick.side); return; }
      if (t.dataset.ctg) { S.field.tg = +t.dataset.ctg; persist(); render(); return; }
      if (t.dataset.info) { P.openInfo(t.dataset.info); return; }
      if (t.dataset.dex) { P.openInfo((S.foe[S.selFoe] || S.me[S.selMe] || {}).species || 'Garchomp'); return; }
      if (t.dataset.cwide) { if (window.CalcDrawer) CalcDrawer.toggleWide(); render(); return; }
      if (t.dataset.detx) { S.showRolls = false; render(); return; }
      if (t.dataset.sdkeep) { keepCalc(t.dataset.sdkeep); return; }
      if (t.dataset.cpc) { S.pcName = S.pcName === t.dataset.cpc ? null : t.dataset.cpc; render(); const i = q1(`#cPcName-${t.dataset.cpc}`); if (i) { i.focus(); i.select(); } return; }
      if (t.dataset.cpcok) { toPC(t.dataset.cpcok); return; }
      if (t.dataset.csp) { const [side, i, d] = t.dataset.csp.split(':'); const m = cur(side); if (m) { applyEdit(side, 'sp', (m.sp[+i] || 0) + (+d) * (e.shiftKey ? 4 : 1), i); lastHash = ''; render(); } return; }
      if (t.dataset.natp || t.dataset.natm) { const [side, k] = (t.dataset.natp || t.dataset.natm).split(':'); natTo(side, k, t.dataset.natp ? '+' : '-'); return; }
      if (t.dataset.csp0) { const side = t.dataset.csp0, m = cur(side); if (m) { for (let i = 0; i < 6; i++) applyEdit(side, 'sp', 0, i); render(); } return; }
      if (t.dataset.cbo) { const [side, k, d] = t.dataset.cbo.split(':'); const m = cur(side); if (m) { applyEdit(side, 'boost', Math.max(-6, Math.min(6, ((m.boosts || {})[k] || 0) + (+d))), k); render(); } return; }
      if (t.dataset.cmatch) { fromMatch(); return; }
      if (t.dataset.cpaste) { quickRival(); return; }
      if (t.dataset.cclear === 'me') { const tm = freeMe() ? null : teamById(S.teamMe); S.hide.me = tm ? P.parseTeam(tm.text).sets.map(m => m.species) : []; man('me').length = 0; S.edits.me = {}; S.meActive = []; S.off.me = false; S.selMe = 0; persist(); lastHash = ''; tick(true); return; }
      if (t.dataset.cclear) { S.hide.foe = []; S.teamFoe = ''; S.manual.foe = []; S.edits.foe = {}; S.foeActive = []; S.off.foe = false; persist(); lastHash = ''; tick(true); return; }
      if (t.dataset.csavego) {
        // Guardar el equipo que estás montando: la primera vez, como equipo nuevo; luego, sus cambios en ese mismo.
        const upd = t.dataset.csavego === 'upd' && S.built && teamById(S.built.id);
        const name = ((q1('#cTeamName') || {}).value || '').trim() || (S.built && S.built.name) || S.me.slice(0, 3).map(m => P.baseSpecies(m.species)).join(' / ');
        const sets = S.me.slice(0, 6).map(m => P.clone(m));
        // Al actualizarlo se conserva lo demás del equipo (sus notas, por ejemplo).
        (upd ? P.teamById(S.built.id) : Promise.resolve(null)).then(base => P.saveTeam({ ...(base || {}), id: base ? base.id : undefined, name, side: 'me', text: P.exportTeam(sets) })).then(v => {
          S.built = { id: v.id, name: v.name }; S.buildName = null;
          S.buildMsg = upd ? `Cambios guardados en «${v.name}».` : `Guardado como equipo «${v.name}»: ya está en el Teambuilder y en Mi PC.`;
          persist(); if (typeof Calc !== 'undefined') Calc.reloadTeams(); render();
        });
        return;
      }
      if (t.dataset.cteamsave) {
        const k = t.dataset.cteamsave, team = teamById(S.teamMe);
        const clear = () => { S.edits.me = {}; S.hide.me = []; S.manual.tme = []; S.meActive = []; S.off.me = false; persist(); lastHash = ''; };
        if (k === 'undo' || !team) { clear(); S.teamMsg = ''; tick(true); return; }
        const sets = S.me.slice(0, 6).map(m => { const c = P.clone(m); delete c.hp; delete c.boosts; delete c.status; delete c.src; return c; });
        (async () => {
          if (k === 'upd') {
            if (typeof Undo !== 'undefined') await Undo.snap('equipos', `Equipo «${team.name}» actualizado`);
            const base = await P.teamById(team.id);
            await P.saveTeam({ ...(base || {}), id: team.id, name: team.name, side: 'me', text: P.exportTeam(sets) });
            S.teamMsg = `Equipo «${team.name}» actualizado.`;
          } else {
            const name = `${team.name} (2)`;
            const v = await P.saveTeam({ name, side: 'me', text: P.exportTeam(sets) });
            S.teamMe = v.id;
            if (typeof Sess !== 'undefined') await Sess.useTeam(v.id);
            S.teamMsg = `Guardado como «${name}»: ahora juegas con él (cámbiale el nombre en Construir equipo).`;
          }
          clear();
          if (typeof Calc !== 'undefined') Calc.reloadTeams();
          tick(true);
          setTimeout(() => { S.teamMsg = ''; render(); }, 5000); // el aviso de guardado se va solo
        })();
        return;
      }
      if (t.dataset.cbuildnew) { S.built = null; S.buildMsg = ''; S.buildName = null; persist(); render(); return; }
      if (t.dataset.cplaywith) { if (typeof Sess !== 'undefined') Sess.useTeam(t.dataset.cplaywith).then(() => { S.buildMsg = 'Ahora juegas con este equipo.'; render(); }); return; }
      if (t.dataset.copenteam) { if (typeof Team !== 'undefined') Team.select(t.dataset.copenteam); show('equipo'); return; }
      if (t.dataset.cmode) {
        S.meMode = t.dataset.cmode === 'free' ? 'free' : 'team';
        // Con tu equipo, el de la sesión si no habías elegido otro; a mano, empiezas con lo que ya hubieras puesto.
        if (S.meMode === 'team' && !S.teamMe && typeof SET !== 'undefined' && SET.teamId) S.teamMe = SET.teamId;
        S.edits.me = {}; S.meActive = []; S.off.me = false; S.selMe = 0; persist(); lastHash = ''; tick(true); return;
      }
      if (t.dataset.medit) { const [side, i] = t.dataset.medit.split(':'); if (+i >= 0) edit(side, +i); return; }
      if (t.dataset.cmv) { const [side, i] = t.dataset.cmv.split(':'); S.mvPick = S.mvPick && S.mvPick[0] === side && S.mvPick[1] === +i ? null : [side, +i]; S.mvQ = ''; render(); setTimeout(() => { const q = q1('#mvQ'); if (q) q.focus(); }, 30); return; }
      if (t.dataset.mvclose) { S.mvPick = null; render(); return; }
      if (t.dataset.citem) { S.itPick = S.itPick === t.dataset.citem ? null : t.dataset.citem; S.itQ = ''; render(); setTimeout(() => { const q = q1('#itQ'); if (q) q.focus(); }, 30); return; }
      if (t.dataset.ittab && S.itPick) { S.itTab = t.dataset.ittab; S.itQ = ''; render(); return; }
      if (t.dataset.pickitem != null && S.itPick) { applyEdit(S.itPick, 'item', t.dataset.pickitem); S.itPick = null; S.itQ = ''; lastHash = ''; render(); return; }
      if (t.dataset.creset) { resetMon(t.dataset.creset); render(); return; }
      if (t.dataset.pickmove != null && S.mvPick) {
        const [side, i] = S.mvPick;
        const before = cur(side), dup = before && t.dataset.pickmove ? before.moves.findIndex((x, k) => x === t.dataset.pickmove && k !== i) : -1;
        if (dup >= 0) applyEdit(side, 'move', before.moves[i] || '', dup);
        applyEdit(side, 'move', t.dataset.pickmove, i);
        S.mvPick = null; S.mvQ = '';
        S.selMove = t.dataset.pickmove ? [side, t.dataset.pickmove] : S.selMove;
        lastHash = ''; render(); return;
      }
      if (t.dataset.smv) { S.selMove = t.dataset.smv.split('|'); render(); return; }
      if (t.dataset.sdroll) { S.showRolls = !S.showRolls; render(); return; }
      if (t.dataset.cfw != null) { S.field.weather = t.dataset.cfw; S.field.userWT = true; persist(); render(); return; }
      if (t.dataset.cft != null) { S.field.terrain = t.dataset.cft; S.field.userWT = true; persist(); render(); return; }
      if (t.dataset.cfo) { S.field[t.dataset.cfo] = !S.field[t.dataset.cfo]; persist(); render(); return; }
      if (t.dataset.cfs) { const [side, key] = t.dataset.cfs.split('.'); S.field[side][key] = !S.field[side][key]; persist(); render(); return; }
      if (t.dataset.tuse) { Multi.click(t, api_state()); S.tab = 'multi'; persist(); render(); return; }
      if (t.dataset.strip) { const [side, i] = t.dataset.strip.split(':'); toArena(side, +i); return; }
      if (t.dataset.pick) { const [side, i] = t.dataset.pick.split(':'); if (side === 'me') S.selMe = +i; else S.selFoe = +i; render(); }
      else if (t.dataset.add) { if (!LIVE) openPick(t.dataset.add); }
      else if (t.dataset.edit) edit(t.dataset.edit, t.dataset.edit === 'me' ? S.selMe : S.selFoe);
      else if (t.dataset.ctab) { S.tab = t.dataset.ctab; persist(); render(); const b = q1('.ctabbar'); if (b && b.getBoundingClientRect().top < 0) b.scrollIntoView({ block: 'start' }); }
      else if (t.dataset.csrc) { S.setSrc = t.dataset.csrc; persist(); lastHash = ''; tick(true); }
      else if (Multi.click(t, api_state())) render();
    });
    el.addEventListener('click', e => { const c = e.target.closest('[data-det]'); if (c) { S.det = c.dataset.det.split('|'); render(); setTimeout(() => { const d = q1('.ddet'); if (d) d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 30); } });
    // En los puntos de una stat, + o − ponen la naturaleza (como «32+» en Showdown) y sigues escribiendo.
    el.addEventListener('keydown', e => {
      const [side, key, i] = String((e.target.dataset || {}).ce || '').split(':');
      if (key !== 'sp' || e.ctrlKey || e.metaKey || !['+', '-', '−'].includes(e.key)) return;
      e.preventDefault();
      const v = e.target.value;
      if (v !== '') applyEdit(side, 'sp', v, i);
      natTo(side, STATS[+i], e.key === '+' ? '+' : '-');
      const n = q1(`[data-ce="${side}:sp:${i}"]`);
      if (n) { n.focus({ preventScroll: true }); n.select(); }
    });
    el.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || e.target.id !== 'cpkQ' || !S.pick) return;
      e.preventDefault();
      const o = S.pick.q && pickItems()[0];
      if (!o) return;
      S.pick.q = '';
      if (pickOn(o) < 0) togglePick(o.key); else render();
      focusPick();
    });
    el.addEventListener('keydown', e => { if (e.key === 'Enter' && /^cPcName-/.test(e.target.id || '')) { e.preventDefault(); toPC(e.target.id.split('-')[1]); } });
    el.addEventListener('input', e => {
      if (e.target.id === 'cpkQ' && S.pick) { S.pick.q = e.target.value.trim(); refreshPick(); return; }
      if (e.target.id === 'cTeamName') { S.buildName = e.target.value; return; }
      if (e.target.id === 'itQ' && S.itPick) {
        S.itQ = e.target.value;
        clearTimeout(S.itT);
        S.itT = setTimeout(() => {
          const pnl = q1('.citpanel .itlist'), m = cur(S.itPick);
          if (!pnl || !m) return;
          const tmp = document.createElement('div');
          tmp.innerHTML = P.itemPanel(m.species, U, TT, S.itTab || 'top', S.itQ);
          pnl.replaceWith(tmp.querySelector('.itlist'));
        }, 100);
        return;
      }
      if (e.target.id !== 'mvQ') return;
      S.mvQ = e.target.value;
      clearTimeout(S.mvT);
      S.mvT = setTimeout(() => {
        // Solo la lista: el cuadro de búsqueda no pierde el foco.
        const pnl = q1('.mvpanel'), m = S.mvPick && cur(S.mvPick[0]);
        if (!pnl || !m) return;
        const tmp = document.createElement('div');
        tmp.innerHTML = P.movePanel(m.species, U, TT, S.mvQ, m.moves, m.moves[S.mvPick[1]] || '');
        pnl.querySelector('.mvplist').replaceWith(tmp.querySelector('.mvplist'));
      }, 100);
    });
    el.addEventListener('contextmenu', e => {
      const t = e.target.closest('[data-pick]');
      if (!t || S.battleId) return;
      e.preventDefault();
      const [side, i] = t.dataset.pick.split(':');
      const key = side === 'me' ? 'meActive' : 'foeActive';
      const a = S[key];
      if (a.includes(+i)) S[key] = a.filter(x => x !== +i); else S[key] = [...a, +i].slice(-2);
      autoWeather();
      render();
    });
    el.addEventListener('change', e => {
      const t = e.target;
      if (t.dataset.cteam) { const side = t.dataset.cteam; S.hide[side] = []; S[side === 'me' ? 'teamMe' : 'teamFoe'] = t.value; S.edits[side] = {}; S[side === 'me' ? 'meActive' : 'foeActive'] = []; S.off[side] = false; if (side === 'foe') S.manual.foe = []; S.field.userWT = false; persist(); lastHash = ''; tick(true); return; }
      if (t.dataset.hp) {
        const side = t.dataset.hp, m = S[side][side === 'me' ? S.selMe : S.selFoe];
        m.hp = Math.max(0, Math.min(100, +t.value || 0));
        S.edits[side][m.species] = { ...(S.edits[side][m.species] || {}), hp: m.hp };
        render(); return;
      }
      if (t.dataset.ce) { const [side, key, extra] = t.dataset.ce.split(':'); applyEdit(side, key, t.value, extra); render(); return; }
      if (t.dataset.cf) {
        const k = t.dataset.cf, f = S.field;
        if (k.includes('.')) { const [side, key] = k.split('.'); f[side][key] = t.checked; }
        else if (t.type === 'checkbox') f[k] = t.checked; else { f[k] = t.value; f.userWT = true; }
        persist(); render(); return;
      }
      if (Multi.change(t, api_state())) render();
    });
    el.addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('fieldbox')) S.fieldOpen = e.target.open; }, true);
  }

  /* ---------- bucle ---------- */
  let busy = false;
  async function tick(force) {
    if (busy || !S.open || !root()) return;
    busy = true;
    try {
      let b = null;
      if (LIVE) { const r = cfg.source ? await cfg.source() : await api.live(); b = r && r.ok ? r.battle : null; if (b && b.ended) b = null; }
      const hash = JSON.stringify(b) + S.teamMe + S.meMode + S.teamFoe + (U ? U.month : '') + TEAMS.length + JSON.stringify(S.manual);
      if (!force && hash === lastHash) return;
      lastHash = hash;
      if (b && (b.me || b.foe)) applyLive(b); else applyManual();
      // La pestaña «Hoja del rival» de Jugar se pone al día con el combate.
      if (LIVE && !cfg.source) document.dispatchEvent(new CustomEvent('ms:livefoe'));
      // No repintar mientras escribes en el panel.
      const a = document.activeElement;
      if (!force && a && root().contains(a) && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) return;
      render();
    } catch (e) {
      console.error('[calculadora]', e);
    } finally { busy = false; }
  }

  async function init() {
    TEAMS = await P.teams();
    if (LIVE || (!S.teamMe && !freeMe())) { const s = await api.settings(); if (s.teamId) S.teamMe = s.teamId; }
    bind();
    tick(true);
    if (LIVE) setInterval(() => tick(false), 1500);
  }

  /** Cargar desde fuera (Mi PC, Teambuilder…): un set como tuyo o como rival. */
  function load(side, set) {
    addManual(side, { ...P.blankMon(set.species), ...P.clone(set), src: set.src || 'pc', hp: 100, boosts: {} });
  }
  async function reloadTeams() { TEAMS = await P.teams(); lastHash = ''; tick(true); }
  /**
   * Un cálculo guardado, abierto para analizarlo: tu Pokémon (de tu equipo `teamId` o, con «Los que tú elijas», añadido),
   * el rival como dice el texto, los dos en el campo, el ataque elegido y el campo del cálculo. o: { t, k, mine, teamId }.
   */
  async function fromCalc(o) {
    if (LIVE) return false;
    const r = P.calcSets(o.t, o.k, o.mine, await P.usage().catch(() => null));
    if (!r) return false;
    TEAMS = await P.teams();
    const base = s => toID(P.baseSpecies(s));
    if (o.teamId && teamById(o.teamId)) {
      S.meMode = 'team';
      if (S.teamMe !== o.teamId) { S.teamMe = o.teamId; S.hide.me = []; S.edits.me = {}; S.manual.tme = []; }
      followSet = false;
      S.hide.me = S.hide.me.filter(x => base(x) !== base(r.me.species));
      S.edits.me[r.me.species] = { ...(S.edits.me[r.me.species] || {}), boosts: r.me.boosts, hp: 100 };
    } else {
      const k = man('me').findIndex(x => base(x.species) === base(r.me.species));
      if (k >= 0) man('me').splice(k, 1);
      man('me').push({ ...r.me, src: r.me.src || 'equipo' });
    }
    const kf = S.manual.foe.findIndex(x => base(x.species) === base(r.foe.species));
    if (kf >= 0) S.manual.foe.splice(kf, 1);
    S.manual.foe.push(r.foe);
    delete S.edits.foe[r.foe.species];
    S.hide.foe = (S.hide.foe || []).filter(x => base(x) !== base(r.foe.species));
    S.field = { ...r.field, userWT: true };
    S.meActive = []; S.off.me = false; S.foeActive = []; S.off.foe = false;
    applyManual();
    const im = Math.max(0, S.me.findIndex(x => base(x.species) === base(r.me.species))), jf = Math.max(0, S.foe.findIndex(x => base(x.species) === base(r.foe.species)));
    S.selMe = im; S.selFoe = jf;
    S.meActive = [im, ...S.meActive.filter(i => i !== im)].slice(0, 2);
    S.foeActive = [jf, ...S.foeActive.filter(i => i !== jf)].slice(0, 2);
    S.field.userWT = true; Object.assign(S.field, r.field, { userWT: true });
    S.field.tg = P.areaOf(r.move, S.field) ? r.field.tg || 0 : 0; // como se calculó al guardarlo
    S.selMove = r.move ? [r.att, r.move] : null;
    S.tab = 'dmg';
    persist(); lastHash = 'fromcalc'; render();
    return true;
  }

  return {
    init, tick: () => tick(true), render, load, reloadTeams, fromCalc, reloadPC: () => { PCL = null; if (LIVE) render(); }, state: api_state,
    setOpen(v) { const was = S.open; S.open = v; if (v && !was) { lastHash = ''; tick(true); } },
    /** Vienes de Equipo: «Tu equipo» pasa a ser el que tenías elegido allí (si ya lo era, no se toca nada). */
    followTeam(id) { if (LIVE || !id) return; followSet = false; if (S.meMode !== 'free' && S.teamMe === id) return; S.meMode = 'team'; S.teamMe = id; S.hide.me = []; S.edits.me = {}; S.meActive = []; S.off.me = false; S.selMe = 0; persist(); lastHash = ''; tick(true); },
    setTeams(me, foe) { if (me !== undefined) { S.teamMe = me; S.hide.me = []; } if (foe !== undefined && !LIVE) { S.teamFoe = foe; S.manual.foe = []; S.hide.foe = []; } S.edits = { me: {}, foe: {} }; persist(); lastHash = ''; tick(true); },
    showRivals(sets) { if (LIVE) return; S.teamFoe = ''; S.manual.foe = sets.map(m => ({ ...m, hp: 100, boosts: {} })); S.edits.foe = {}; S.foeActive = []; S.off.foe = false; S.selFoe = 0; persist(); lastHash = ''; tick(true); }
  };
}

/* Las dos calculadoras: la de Jugar (panel, sigue el combate) y la de la página Calculadora (estudio). */
const CalcLive = makeCalc({ root: $('#calcBody'), key: 'msCalc', live: true });
const CalcStudy = makeCalc({ root: $('#calcPage'), key: 'msCalcStudy', live: false });
/** La del visor de replays: sigue el turno que estás viendo (como la de Jugar con el combate). */
const CalcReplay = makeCalc({ root: $('#rvCalcBody'), key: 'msCalcRv', live: true, source: () => (typeof Viewer !== 'undefined' ? Viewer.battle() : null) });
const Calc = {
  arena: CalcParts.arenaHTML,
  /** Los equipos han cambiado: las dos se ponen al día. */
  reloadTeams() { CalcLive.reloadTeams(); CalcStudy.reloadTeams(); CalcReplay.reloadTeams(); },
  reloadPC() { CalcLive.reloadPC(); },
  /** Llevar sets a la calculadora de estudio. */
  load: (side, set) => CalcStudy.load(side, set),
  /** Un cálculo guardado, abierto en la Calculadora para analizarlo. */
  fromCalc: o => CalcStudy.fromCalc(o),
  setTeams(me, foe) { if (me !== undefined) CalcLive.setTeams(me); CalcStudy.setTeams(me, foe); },
  showRivals: sets => CalcStudy.showRivals(sets),
  state: () => CalcStudy.state()
};

/* Panel en Jugar y tamaño del panel. */
(() => {
  const panel = $('#calcPanel'), btn = $('#calcToggle');
  const onPage = () => $('#v-calc').classList.contains('on');
  const setOpen = v => {
    panel.classList.toggle('closed', !v); btn.classList.toggle('on', v); btn.setAttribute('aria-pressed', String(v));
    try { localStorage.setItem('msCalcPanel', v ? '1' : '0'); } catch (e) { /* nada */ }
    CalcLive.setOpen(v);
  };
  btn.addEventListener('click', () => setOpen(panel.classList.contains('closed')));
  document.addEventListener('keydown', e => { if (e.ctrlKey && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen(panel.classList.contains('closed')); } });
  window.addEventListener('ms:view', () => { CalcStudy.setOpen(onPage()); });
  // Ancho: el que dejes al arrastrar el borde (de 380 px hasta casi toda la ventana, lo decides tú) o «Más ancha» (un poco más: el 42 % de la ventana).
  // Sin ancho tuyo, el de partida crece con la pantalla (560 px en un portátil, ~720 en un monitor de 2560).
  let w = 0, wide = false;
  try { w = +localStorage.getItem('msCalcW') || 0; wide = localStorage.getItem('msCalcWide') === '1'; } catch (e) { /* nada */ }
  const maxW = () => Math.max(380, window.innerWidth - 480);
  const baseW = () => w || Math.max(560, Math.min(760, Math.round(window.innerWidth * 0.28)));
  const apply = () => { panel.style.width = `${wide ? Math.max(baseW(), Math.min(maxW(), Math.round(window.innerWidth * 0.42))) : Math.min(baseW(), maxW())}px`; };
  const setW = x => { w = Math.max(380, Math.min(maxW(), x)); wide = false; apply(); };
  window.CalcDrawer = {
    wide: () => wide,
    toggleWide() { wide = !wide; try { localStorage.setItem('msCalcWide', wide ? '1' : '0'); } catch (e) { /* nada */ } apply(); }
  };
  apply();
  window.addEventListener('resize', apply);
  const grip = $('#calcGrip');
  grip.addEventListener('pointerdown', e => {
    e.preventDefault();
    grip.setPointerCapture(e.pointerId);
    document.body.classList.add('resizing');
    const x0 = e.clientX, w0 = panel.getBoundingClientRect().width;
    const move = ev => setW(w0 + (x0 - ev.clientX));
    const up = () => { grip.removeEventListener('pointermove', move); document.body.classList.remove('resizing'); try { localStorage.setItem('msCalcW', String(w)); localStorage.setItem('msCalcWide', '0'); } catch (err) { /* nada */ } };
    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', up, { once: true });
  });
  let open = true;
  try { open = localStorage.getItem('msCalcPanel') !== '0'; } catch (e) { /* nada */ }
  setOpen(open);
  CalcStudy.setOpen(onPage());
  CalcLive.init();
  CalcStudy.init();
  CalcReplay.setOpen(false);
  CalcReplay.init();
  DB.onChange(key => { if (key === 'equipos') Calc.reloadTeams(); if (key === 'pc') Calc.reloadPC(); });
})();
