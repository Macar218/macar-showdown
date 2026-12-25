'use strict';
/*
 * Macar Showdown · piezas comunes de Pokémon.
 * Datos del motor de Smogon (Champions = gen 0, nivel 50, puntos SP), sets en formato Showdown,
 * cálculo de daño y velocidad, el editor de un Pokémon y los datos guardados (equipos, Mi PC, documentos).
 * Lo usan la Calculadora, la Multicalc, el Teambuilder, Mi PC, el Optimizador y el Documento.
 */
/* global calc, api, $, $$, esc, spr, closeModal, SET, DB */

/* ---------- datos guardados (en la carpeta de datos: se sincronizan si está en OneDrive) ---------- */
const DB = (() => {
  const cache = {};
  const subs = new Set(), ver = {};
  return {
    async get(key) { if (!(key in cache)) cache[key] = await api.data(key); return cache[key]; },
    async set(key, value) { cache[key] = value; ver[key] = (ver[key] || 0) + 1; await api.setData(key, value); subs.forEach(f => f(key)); return value; },
    /** Cuántas veces se ha guardado una colección (para que Deshacer sepa si después hubo más cambios). */
    ver: key => ver[key] || 0,
    peek: key => cache[key],
    clear() { for (const k of Object.keys(cache)) delete cache[k]; },
    drop(key) { delete cache[key]; },
    onChange(f) { subs.add(f); }
  };
})();
const newId = p => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const P = (() => {
  const G = calc.Generations.get(0);
  const toID = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
  const SL = { hp: 'PS', atk: 'Atq', def: 'Def', spa: 'AtE', spd: 'DfE', spe: 'Vel' };
  const PS_STAT = { hp: 'HP', atk: 'Atk', def: 'Def', spa: 'SpA', spd: 'SpD', spe: 'Spe' };
  const SP_MAX = 32, SP_TOTAL = 66;
  const STATUS = [['', 'Sano'], ['brn', 'Quemado'], ['par', 'Paralizado'], ['psn', 'Envenenado'], ['tox', 'Gravemente env.'], ['slp', 'Dormido'], ['frz', 'Congelado']];
  const WEATHERS = [['', 'Sin clima'], ['Sun', 'Sol'], ['Rain', 'Lluvia'], ['Sand', 'Arena'], ['Snow', 'Nieve'], ['Harsh Sunshine', 'Sol abrasador'], ['Heavy Rain', 'Diluvio']];
  const TERRAINS = [['', 'Sin campo'], ['Electric', 'Eléctrico'], ['Grassy', 'Hierba'], ['Psychic', 'Psíquico'], ['Misty', 'Niebla']];
  const SIDE_FX = [['ref', 'Reflect'], ['ls', 'Light Screen'], ['veil', 'Aurora Veil'], ['tw', 'Tailwind'], ['hh', 'Helping Hand'], ['fg', 'Friend Guard']];
  const TYPES_ES = { Normal: 'Normal', Fire: 'Fuego', Water: 'Agua', Grass: 'Planta', Electric: 'Eléctrico', Ice: 'Hielo', Fighting: 'Lucha', Poison: 'Veneno', Ground: 'Tierra', Flying: 'Volador', Psychic: 'Psíquico', Bug: 'Bicho', Rock: 'Roca', Ghost: 'Fantasma', Dragon: 'Dragón', Dark: 'Siniestro', Steel: 'Acero', Fairy: 'Hada' };
  const TYPES = Object.keys(TYPES_ES);

  const NATURES = [...G.natures].map(n => ({ name: n.name, plus: n.plus, minus: n.minus })).sort((a, b) => a.name.localeCompare(b.name));
  const NAT = Object.fromEntries(NATURES.map(n => [n.name, n]));
  const SPECIES = [...G.species].map(s => s.name).sort();
  // La tabla del motor no trae muchos movimientos de estado: se añaden los habituales en VGC para el autocompletado.
  const STATUS_MOVES = ['Tailwind', 'Trick Room', 'Protect', 'Detect', 'Spiky Shield', 'Baneful Bunker', 'Silk Trap', 'Burning Bulwark', "King's Shield", 'Follow Me', 'Rage Powder', 'Spotlight', 'Ally Switch', 'Helping Hand', 'Wide Guard', 'Quick Guard', 'Spore', 'Sleep Powder', 'Yawn', 'Hypnosis', 'Thunder Wave', 'Will-O-Wisp', 'Toxic', 'Glare', 'Taunt', 'Encore', 'Disable', 'Imprison', 'Haze', 'Clear Smog', 'Reflect', 'Light Screen', 'Aurora Veil', 'Swords Dance', 'Nasty Plot', 'Calm Mind', 'Dragon Dance', 'Bulk Up', 'Quiver Dance', 'Shell Smash', 'Belly Drum', 'Coaching', 'Decorate', 'Howl', 'Iron Defense', 'Amnesia', 'Recover', 'Roost', 'Slack Off', 'Soft-Boiled', 'Moonlight', 'Morning Sun', 'Synthesis', 'Wish', 'Life Dew', 'Pollen Puff', 'Heal Pulse', 'Sunny Day', 'Rain Dance', 'Sandstorm', 'Snowscape', 'Electric Terrain', 'Grassy Terrain', 'Psychic Terrain', 'Misty Terrain', 'Gravity', 'Magic Room', 'Wonder Room', 'Perish Song', 'Substitute', 'Parting Shot', 'Scary Face', 'Charm', 'Feather Dance', 'Screech', 'Fake Tears', 'Metal Sound', 'String Shot', 'Cotton Spore', 'Stun Spore', 'Poison Powder', 'Confuse Ray', 'Swagger', 'Snarl', 'Trick', 'Switcheroo', 'Skill Swap', 'Entrainment', 'Instruct', 'After You', 'Quash', 'Mean Look', 'Leech Seed', 'Stealth Rock', 'Spikes', 'Toxic Spikes', 'Sticky Web', 'Defog', 'Rapid Spin', 'Court Change', 'Destiny Bond', 'Memento', 'Healing Wish', 'Lunar Dance', 'Teleport', 'Sketch', 'Transform', 'Shed Tail', 'Tidy Up', 'Victory Dance', 'Shelter', 'Take Heart', 'Jungle Healing', 'Chilly Reception', 'Doodle', 'Lunar Blessing'];
  const MOVES = [...new Set([...[...G.moves].filter(m => m.name && m.name !== '(No Move)').map(m => m.name), ...STATUS_MOVES])].sort();
  const ITEMS = [...G.items].map(i => i.name).sort();
  const spOf = name => G.species.get(toID(name));
  // Datos de un movimiento. Los de estado vienen sin categoría (o ni vienen): se completan aquí, con su prioridad.
  const STATUS_PRIO = { protect: 4, detect: 4, spikyshield: 4, banefulbunker: 4, silktrap: 4, burningbulwark: 4, kingsshield: 4, obstruct: 4, wideguard: 3, quickguard: 3, helpinghand: 5, followme: 2, ragepowder: 2, spotlight: 3, allyswitch: 2, trickroom: -7, magicroom: -7, wonderroom: -7 };
  const moveCache = new Map();
  const moveOf = name => {
    if (!name) return null;
    const id = toID(name);
    if (moveCache.has(id)) return moveCache.get(id);
    let d = G.moves.get(id) || null;
    if (d && !d.category) d = { ...d, category: 'Status', priority: STATUS_PRIO[id] ?? d.priority ?? 0, target: d.target || 'self' };
    if (!d) {
      const known = STATUS_MOVES.find(x => toID(x) === id);
      if (known) {
        let type = 'Normal';
        try { type = new calc.Move(G, known).type || 'Normal'; } catch (e) { /* nada */ }
        d = { name: known, category: 'Status', type, basePower: 0, priority: STATUS_PRIO[id] ?? 0, target: 'self' };
      }
    }
    moveCache.set(id, d);
    return d;
  };
  const nameOf = (table, idOrName) => {
    if (!idOrName) return '';
    const x = G[table].get(toID(idOrName));
    if (x) return x.name;
    if (table === 'moves') { const k = STATUS_MOVES.find(m => toID(m) === toID(idOrName)); if (k) return k; }
    return String(idOrName);
  };
  const natLabel = n => { const x = NAT[n]; return x && x.plus && x.plus !== x.minus ? `${n} (+${SL[x.plus]} −${SL[x.minus]})` : `${n} (neutra)`; };
  /**
   * + / − de naturaleza, como en Showdown (Teambuilder y Calculadora): pulsar el que ya está no cambia nada; si chocan, se
   * intercambian; y si falta la pareja (venía de una neutra), baja el ataque que no usa o sube el que usa.
   */
  function setNature(m, plus, minus) {
    const cur = NAT[m.nature] || NAT.Hardy, neutral = !cur.plus || cur.plus === cur.minus;
    let p = neutral ? null : cur.plus, n = neutral ? null : cur.minus;
    if (plus) { if (p === plus) return; if (n === plus) n = p; p = plus; }
    if (minus) { if (n === minus) return; if (p === minus) p = n; n = minus; }
    const cats = (m.moves || []).map(x => x && moveOf(x)).filter(Boolean).map(d => d.category);
    const special = cats.filter(x => x === 'Special').length > cats.filter(x => x === 'Physical').length;
    const use = special ? 'spa' : 'atk', dump = special ? 'atk' : 'spa';
    if (!p) p = n === use ? dump : use;
    if (!n) n = p === dump ? use : dump;
    const x = NATURES.find(y => y.plus === p && y.minus === n);
    if (x && p !== n) m.nature = x.name;
  }
  const natMult = (n, stat) => { const x = NAT[n]; if (!x || x.plus === x.minus) return 1; return x.plus === stat ? 1.1 : x.minus === stat ? 0.9 : 1; };
  /** Habilidades posibles: las de la Macar Dex (todas) y, si aún no ha cargado, las del motor (solo una). */
  const abilitiesOf = species => {
    const s = spOf(species);
    const own = s && s.abilities ? Object.values(s.abilities) : [];
    let D = null;
    try { D = DEXD && DEXD.abil; } catch (e) { D = null; }
    const full = D && s ? D[toID(s.name)] || D[toID(species)] : null;
    return [...new Set([...(full || []), ...own])];
  };
  /**
   * Arquetipo de un equipo (Sun, Rain, Sand, Snow, Trick Room, Tailwind, Perish Trap, terrenos): por la habilidad
   * (la de su Mega si lleva la piedra, si no la más usada) y los movimientos (los suyos o los más usados, ≥ 30 %).
   * mons: [{ species, item?, ability?, moves? }] o nombres.
   */
  function archetypeOf(mons) {
    let S = null;
    try { S = DEXD && DEXD.sets; } catch (e) { S = null; }
    const tags = new Set();
    const AB = { drought: 'Sun', orichalcumpulse: 'Sun', drizzle: 'Rain', sandstream: 'Sand', snowwarning: 'Snow', psychicsurge: 'Psychic Terrain', electricsurge: 'Electric Terrain', grassysurge: 'Grassy Terrain', mistysurge: 'Misty Terrain', hadronengine: 'Electric Terrain' };
    const MV = { trickroom: 'Trick Room', tailwind: 'Tailwind', perishsong: 'Perish Trap', sunnyday: 'Sun', raindance: 'Rain' };
    for (const x of mons || []) {
      const m = typeof x === 'string' ? { species: x } : x;
      if (!m || !m.species) continue;
      const sp = m.item ? megaOf(m) : m.species, s = spOf(sp);
      const set = S && s ? S[toID(s.name)] || S[toID(baseSpecies(s.name))] : null;
      const abs = m.item && m.ability && megaAbility(m) !== m.ability ? [megaAbility(m)] : sp !== m.species ? abilitiesOf(sp).slice(0, 1) : m.ability ? [m.ability] : set && set.a && set.a[0] ? [set.a[0][0]] : abilitiesOf(sp).slice(0, 1);
      for (const a of abs) if (AB[toID(a)]) tags.add(AB[toID(a)]);
      const mvs = m.moves && m.moves.some(Boolean) ? m.moves : set && set.m ? set.m.filter(y => y[1] >= 30).map(y => y[0]) : [];
      for (const v of mvs) if (MV[toID(v)]) tags.add(MV[toID(v)]);
    }
    const order = ['Sun', 'Rain', 'Sand', 'Snow', 'Trick Room', 'Tailwind', 'Perish Trap', 'Psychic Terrain', 'Electric Terrain', 'Grassy Terrain', 'Misty Terrain'];
    return order.filter(t => tags.has(t)).slice(0, 3).join(' · ');
  }
  const ARCHETYPES = ['Sun', 'Rain', 'Sand', 'Snow', 'Trick Room', 'Tailwind', 'Perish Trap', 'Psychic Terrain', 'Electric Terrain', 'Grassy Terrain', 'Misty Terrain', 'Hyper Offense', 'Balance', 'Bulky Offense', 'Hard Trick Room', 'Dual Mode'];
  /** La habilidad más usada de un Pokémon según la Macar Dex ('' si no se sabe). */
  const topAbility = species => {
    let S = null;
    try { S = DEXD && DEXD.sets; } catch (e) { S = null; }
    const s = spOf(species), x = S && s ? S[toID(s.name)] || S[toID(species)] : null;
    return x && x.a && x.a[0] ? x.a[0][0] : '';
  };
  const typesOf = species => { const s = spOf(species); return s ? s.types.slice() : []; };
  const effectiveness = (atkType, defTypes) => defTypes.reduce((m, t) => m * ((G.types.get(toID(atkType)) || { effectiveness: {} }).effectiveness[t] ?? 1), 1);

  /** Nombre que entiende el motor (formas que Showdown escribe distinto). */
  function calcSpecies(name) {
    if (!name) return null;
    if (spOf(name)) return spOf(name).name;
    const base = String(name).split('-')[0];
    if (spOf(base)) return spOf(base).name;
    return null;
  }
  const baseSpecies = name => { const s = spOf(name); return s && s.baseSpecies ? s.baseSpecies : Stats.baseName(name); };

  /**
   * El mismo Pokémon se llame como se llame (1.0.1): la base de «Floette-Mega» en el motor es «Floette-Eternal» y la de esta,
   * «Floette», así que un set con un nombre y otro con el otro parecían distintos. Para comparar sets y cálculos.
   */
  const monKey = name => toID(baseSpecies(baseSpecies(name)));

  const blankMon = species => {
    const m = { species, item: '', ability: '', nature: 'Hardy', sp: [0, 0, 0, 0, 0, 0], boosts: {}, hp: 100, status: '', moves: ['', '', '', ''], src: 'manual' };
    if (species) m.ability = abilitiesOf(species)[0] || '';
    return m;
  };
  const clone = m => JSON.parse(JSON.stringify(m));
  const cleanSet = m => ({ species: m.species, item: m.item || '', ability: m.ability || '', nature: m.nature || 'Hardy', sp: (m.sp || []).slice(0, 6).map(x => +x || 0), moves: [...(m.moves || []), '', '', '', ''].slice(0, 4), nick: m.nick || '' });

  /* ---------- formato Showdown ---------- */
  /*
   * Caché de lecturas (0.35.9): Mi PC, los equipos y los cálculos vuelven a leer los mismos textos en cada repintado.
   * Se guarda la lectura buena y se devuelve una copia (quien la recibe puede cambiarla sin tocar la caché).
   */
  const SET_CACHE = new Map();
  const cloneSet = m => (typeof structuredClone === 'function' ? structuredClone(m) : JSON.parse(JSON.stringify(m)));
  function parseSet(block) {
    const key = String(block || '');
    const hit = SET_CACHE.get(key);
    if (hit) return cloneSet(hit);
    const r = parseSetRaw(key);
    if (r && !r.bad) { if (SET_CACHE.size > 3000) SET_CACHE.clear(); SET_CACHE.set(key, cloneSet(r)); }
    return r;
  }
  function parseSetRaw(block) {
    const lines = String(block || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (!lines.length) return null;
    let first = lines[0], item = '';
    const at = first.lastIndexOf(' @ ');
    if (at >= 0) { item = first.slice(at + 3).trim(); first = first.slice(0, at).trim(); }
    first = first.replace(/\s*\((M|F)\)\s*$/, '');
    const paren = first.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
    const species = calcSpecies((paren ? paren[2] : first).trim());
    if (!species) return { bad: lines[0] };
    const m = blankMon(species);
    if (paren && paren[1]) m.nick = paren[1];
    m.item = item ? nameOf('items', item) : '';
    m.src = 'pegado';
    const mv = [];
    for (const l of lines.slice(1)) {
      let x;
      if ((x = l.match(/^Ability:\s*(.+)$/i))) m.ability = nameOf('abilities', x[1]);
      else if ((x = l.match(/^(EVs|SPs?):\s*(.+)$/i))) {
        for (const part of x[2].split('/')) {
          const y = part.trim().match(/^(\d+)\s+(HP|Atk|Def|SpA|SpD|Spe)$/i);
          if (y) { const k = Object.keys(PS_STAT).find(s => PS_STAT[s].toLowerCase() === y[2].toLowerCase()); m.sp[STATS.indexOf(k)] = Math.min(SP_MAX, +y[1]); }
        }
      } else if ((x = l.match(/^(\w+) Nature$/i))) { const n = x[1][0].toUpperCase() + x[1].slice(1).toLowerCase(); m.nature = NAT[n] ? n : 'Hardy'; }
      else if ((x = l.match(/^[-~]\s*(.+)$/))) mv.push(nameOf('moves', x[1].replace(/\s*\[.*\]$/, '')));
    }
    m.moves = [...mv, '', '', '', ''].slice(0, 4);
    return m;
  }
  function parseTeam(text) {
    const sets = [], bad = [];
    for (const block of String(text || '').replace(/\r/g, '').split(/\n\s*\n/)) {
      const b = block.replace(/^===.*$/gm, '').trim();
      if (!b) continue;
      const r = parseSet(b);
      if (!r) continue;
      if (r.bad) bad.push(r.bad); else sets.push(r);
    }
    return { sets, bad };
  }
  function exportSet(m) {
    const sp = STATS.map((s, i) => (m.sp[i] ? `${m.sp[i]} ${PS_STAT[s]}` : '')).filter(Boolean).join(' / ');
    const head = m.nick && m.nick !== m.species ? `${m.nick} (${m.species})` : m.species;
    return [`${head}${m.item ? ` @ ${m.item}` : ''}`, m.ability ? `Ability: ${m.ability}` : '', 'Level: 50', sp ? `EVs: ${sp}` : '', `${m.nature} Nature`, ...m.moves.filter(Boolean).map(x => `- ${x}`)].filter(Boolean).join('\n');
  }
  const exportTeam = sets => sets.map(exportSet).join('\n\n');

  /* ---------- estadísticas ---------- */
  function stats(m) {
    const s = spOf(m.species);
    if (!s) return null;
    const b = s.baseStats, o = {};
    for (let i = 0; i < 6; i++) {
      const k = STATS[i];
      o[k] = i === 0 ? b.hp + 75 + (m.sp[i] || 0) : Math.floor((b[k] + 20 + (m.sp[i] || 0)) * natMult(m.nature, k));
    }
    return o;
  }
  /** De unas estadísticas exactas (las de Showdown) a naturaleza y puntos. */
  function solveSP(species, st, maxhp) {
    const sp = spOf(species);
    if (!sp || !st) return null;
    const b = sp.baseStats;
    let best = null;
    for (const n of NATURES) {
      const out = [0, 0, 0, 0, 0, 0];
      let ok = true;
      if (maxhp) out[0] = Math.max(0, Math.min(SP_MAX, maxhp - b.hp - 75));
      for (let i = 1; i < 6 && ok; i++) {
        const k = STATS[i], mult = natMult(n.name, k);
        let f = -1;
        for (let s = 0; s <= SP_MAX; s++) if (Math.floor((b[k] + 20 + s) * mult) === st[k]) { f = s; break; }
        if (f < 0) ok = false; else out[i] = f;
      }
      if (!ok) continue;
      const tot = out.reduce((a, c) => a + c, 0);
      const neutral = n.plus === n.minus ? 1 : 0;
      if (!best || tot < best.tot || (tot === best.tot && neutral < best.neutral)) best = { nature: n.name, sp: out, tot, neutral };
    }
    return best;
  }

  /* ---------- motor de daño ---------- */
  const blankSide = () => ({ ref: false, ls: false, veil: false, tw: false, hh: false, fg: false });
  const blankField = () => ({ weather: '', terrain: '', tr: false, grav: false, crit: false, me: blankSide(), foe: blankSide() });
  /** Con su megapiedra, el Pokémon se calcula ya megaevolucionado (como estará en el combate). */
  function megaOf(m) {
    const st = calc.MEGA_STONES && m.item ? calc.MEGA_STONES[m.item] : null;
    if (!st) return m.species;
    const base = baseSpecies(m.species);
    return st[m.species] || st[base] || m.species;
  }
  /**
   * La habilidad con la que juega: con su megapiedra, la de la Mega. También si el set ya pone la forma Mega
   * («Floette-Mega @ Floettite» con «Ability: Flower Veil» juega con Fairy Aura).
   */
  function megaAbility(m) {
    const sp = megaOf(m), stone = m.item && calc.MEGA_STONES && calc.MEGA_STONES[m.item];
    return (sp !== m.species || (stone && /-Mega(-[XY])?$/.test(sp))) ? (abilitiesOf(sp)[0] || m.ability) : m.ability;
  }
  function mkPoke(m) {
    const evs = {}, boosts = {};
    STATS.forEach((s, i) => { evs[s] = (m.sp && m.sp[i]) || 0; if (i) boosts[s] = (m.boosts && m.boosts[s]) || 0; });
    const sp = m.noMega ? m.species : megaOf(m);
    const megaAb = !m.noMega && megaAbility(m) !== m.ability ? megaAbility(m) : undefined;
    const pk = new calc.Pokemon(G, sp, {
      level: 50, nature: m.nature || 'Hardy', ability: megaAb || m.ability || undefined, item: m.item || undefined,
      evs, boosts, status: m.status || '', abilityOn: !!m.abilityOn, alliesFainted: Math.min(5, +m.allyKO || 0)
    });
    const hp = m.hp == null ? 100 : m.hp;
    if (m.curHP != null) pk.originalCurHP = Math.max(1, Math.min(pk.maxHP(), m.curHP));
    else if (hp < 100) pk.originalCurHP = Math.max(1, Math.floor((pk.maxHP() * hp) / 100));
    return pk;
  }
  const sideObj = x => new calc.Side({ isReflect: !!x.ref, isLightScreen: !!x.ls, isAuroraVeil: !!x.veil, isTailwind: !!x.tw, isHelpingHand: !!x.hh, isFriendGuard: !!x.fg });
  function mkField(f, attSide) {
    f = f || blankField();
    return new calc.Field({
      gameType: 'Doubles', weather: f.weather || undefined, terrain: f.terrain || undefined, isGravity: !!f.grav,
      attackerSide: sideObj(f[attSide] || {}), defenderSide: sideObj(f[attSide === 'me' ? 'foe' : 'me'] || {})
    });
  }
  /**
   * El motor (0.12.0) no cuenta la Sitrus Berry en los KO. Con sus 16 tiradas se calcula golpe a golpe:
   * si tras un golpe le quedan PS y está al 50 % o menos, se cura 1/4 una vez. Devuelve { n, chance, text } o null.
   */
  function sitrusKO(rolls, cur, max) {
    const heal = Math.floor(max / 4), p = 1 / rolls.length;
    let states = new Map([[`${cur}|0`, 1]]);
    let koSoFar = 0;
    for (let n = 1; n <= 8; n++) {
      const next = new Map();
      let ko = 0;
      for (const [k, pr] of states) {
        const [hp, used] = k.split('|').map(Number);
        for (const d of rolls) {
          let h = hp - d;
          if (h <= 0) { ko += pr * p; continue; }
          let u = used;
          if (!u && h <= max / 2) { h = Math.min(max, h + heal); u = 1; }
          const key = `${h}|${u}`;
          next.set(key, (next.get(key) || 0) + pr * p);
        }
      }
      koSoFar += ko;
      if (koSoFar > 0.0001) {
        const pct = Math.round(koSoFar * 1000) / 10;
        const nh = n === 1 ? 'OHKO' : `${n}HKO`;
        return { n, chance: koSoFar, text: `${koSoFar >= 0.9999 ? `guaranteed ${nh}` : `${pct}% chance to ${nh}`}${n > 1 ? ' after Sitrus Berry recovery' : ''}` };
      }
      states = next;
    }
    return null;
  }

  /** ¿Pega a varios a la vez en dobles? (Expanding Force, solo con Psychic Terrain.) Devuelve su target o ''. */
  function areaOf(name, f) {
    if (toID(name) === 'expandingforce') return f && f.terrain === 'Psychic' ? 'allAdjacentFoes' : '';
    const d = moveOf(name);
    return d && d.category !== 'Status' && ['allAdjacent', 'allAdjacentFoes'].includes(d.target) ? d.target : '';
  }
  /** Daño de un movimiento. f = estado del campo; attSide = 'me' o 'foe' (lado del atacante).
   *  Un ataque de área va con 2 objetivos (×0,75), como en la calculadora de Showdown; con opts.single (o f.tg === 1), con uno solo. */
  function damage(att, def, moveName, f, attSide = 'me', opts = {}) {
    if (!moveName) return null;
    const md = moveOf(moveName);
    if (md && md.category === 'Status') return null;
    try {
      const A = mkPoke(att), D = mkPoke(def);
      // Last Respects: el motor no sube su potencia; 50 + 50 por cada Pokémon debilitado de su lado (allyKO).
      const lr = toID(moveName) === 'lastrespects' && +att.allyKO > 0 ? { overrides: { basePower: 50 + 50 * Math.min(5, +att.allyKO) } } : {};
      const mv = new calc.Move(G, moveName, { isCrit: !!(f && f.crit) || !!opts.crit, ...lr });
      // El motor decide el ×0,75 por el `target` de la copia que hace del movimiento: con un solo objetivo, esa copia va como ataque normal.
      const single = !!areaOf(moveName, f) && (opts.single != null ? opts.single : !!f && f.tg === 1);
      if (single) { const cl = mv.clone.bind(mv); mv.clone = () => Object.defineProperty(cl(), 'target', { get: () => 'normal', set() { /* Expanding Force lo cambia */ } }); }
      const r = calc.calculate(G, A, D, mv, mkField(f, attSide));
      const dmg = r.damage;
      const flat = Array.isArray(dmg) ? (Array.isArray(dmg[0]) ? dmg[0].map((_, i) => dmg.reduce((a, d) => a + d[i], 0)) : dmg) : [dmg];
      const max = D.maxHP(), cur = D.originalCurHP != null ? D.originalCurHP : max;
      const lo = Math.min(...flat), hi = Math.max(...flat);
      let ko = '', kon = 0, koc = 0;
      try { if (hi > 0) { const k = r.kochance(); ko = k.text || ''; kon = k.n || 0; koc = k.chance || 0; } } catch (e) { ko = ''; }
      let desc = '';
      try { desc = r.desc(); } catch (e) { desc = ''; }
      // Sitrus Berry: el motor no la cuenta; se rehace el KO con sus tiradas.
      if (def.item === 'Sitrus Berry' && hi > 0 && def.ability !== 'Klutz' && !(att.ability === 'Unnerve' || att.ability === 'As One (Glastrier)' || att.ability === 'As One (Spectrier)')) {
        const sk = sitrusKO(flat, cur, max);
        if (sk) { ko = sk.text; kon = sk.n; koc = sk.chance; desc = desc.replace(/ -- .*$/, ` -- ${sk.text}`); } else { ko = ''; kon = 0; koc = 0; desc = desc.replace(/ -- .*$/, ''); }
      }
      if (single && desc) desc += ' (1 target)';
      return { lo, hi, max, cur, pLo: (lo / max) * 100, pHi: (hi / max) * 100, ko, kon, koc, desc, cat: mv.category, type: mv.type, rolls: flat, priority: mv.priority || 0, target: mv.target };
    } catch (e) { return { err: e.message }; }
  }
  function speed(m, f, side) {
    try {
      const pk = mkPoke(m);
      let v = pk.rawStats.spe;
      const b = (m.boosts && m.boosts.spe) || 0;
      v = Math.floor(v * (b >= 0 ? (2 + b) / 2 : 2 / (2 - b)));
      const w = f ? f.weather : '', t = f ? f.terrain : '', ab = m.ability, it = m.item;
      if (it === 'Choice Scarf') v = Math.floor(v * 1.5);
      if (it === 'Iron Ball') v = Math.floor(v / 2);
      if ((ab === 'Swift Swim' && /Rain/.test(w)) || (ab === 'Chlorophyll' && /Sun/.test(w)) || (ab === 'Sand Rush' && w === 'Sand') || (ab === 'Slush Rush' && w === 'Snow') || (ab === 'Surge Surfer' && t === 'Electric') || (ab === 'Unburden' && m.abilityOn)) v *= 2;
      if (ab === 'Quick Feet' && m.status) v = Math.floor(v * 1.5); else if (m.status === 'par') v = Math.floor(v / 2);
      if (f && f[side] && f[side].tw) v *= 2;
      return v;
    } catch (e) { return 0; }
  }

  /** Clima y campo que ponen las habilidades de los que están en el campo (el más lento lo pone el último y manda). */
  const WEATHER_AB = { Drought: 'Sun', Drizzle: 'Rain', 'Sand Stream': 'Sand', 'Snow Warning': 'Snow', 'Orichalcum Pulse': 'Sun', 'Desolate Land': 'Harsh Sunshine', 'Primordial Sea': 'Heavy Rain' };
  const TERRAIN_AB = { 'Electric Surge': 'Electric', 'Grassy Surge': 'Grassy', 'Psychic Surge': 'Psychic', 'Misty Surge': 'Misty', 'Hadron Engine': 'Electric' };
  function autoField(mons) {
    const by = mons.filter(Boolean).map(m => ({ m, s: speed({ ...m, boosts: {} }, null, 'me') })).sort((a, b) => b.s - a.s);
    let weather = '', terrain = '';
    for (const { m } of by) { const ab = megaAbility(m); if (WEATHER_AB[ab]) weather = WEATHER_AB[ab]; if (TERRAIN_AB[ab]) terrain = TERRAIN_AB[ab]; }
    return { weather, terrain };
  }

  /* ---------- textos y piezas de interfaz ---------- */
  const DEC = () => ((typeof I18N !== 'undefined' && I18N.lang === 'en') ? '.' : ',');
  const pct = x => (x >= 100 ? Math.round(x) : Math.round(x * 10) / 10).toString().replace('.', DEC());
  const koClass = ko => (/guaranteed OHKO|^OHKO/i.test(ko) ? 'k1' : /OHKO/i.test(ko) ? 'k1p' : /2HKO/i.test(ko) ? 'k2' : /3HKO/i.test(ko) ? 'k3' : '');
  function koEs(ko) {
    if ((typeof I18N !== 'undefined' && I18N.lang) === 'en') return String(ko || '');
    return String(ko || '')
.replace(/ after Sitrus Berry recovery/i, ' (contando la Sitrus Berry)').replace(/ after Leftovers recovery/i, ' (contando Leftovers)').replace(/ after (.+?) recovery/i, ' (contando $1)')
      .replace(/guaranteed OHKO/i, 'KO seguro').replace(/guaranteed (\d)HKO/i, 'KO seguro en $1')
      .replace(/([\d.]+)% chance to OHKO/i, (_, p) => `${p.replace('.', DEC())}% de KO`)
      .replace(/([\d.]+)% chance to (\d)HKO/i, (_, p, n) => `${p.replace('.', DEC())}% de KO en ${n}`)
      .replace(/possible (\d)HKO/i, 'KO posible en $1').replace(/possible OHKO/i, 'KO posible')
      .replace(/(\d)HKO/i, 'KO en $1').replace(/OHKO/i, 'KO')
      .replace(/after ([^,]+)$/i, 'tras $1').replace(/ and /g, ' y ');
  }
  function bar(r) {
    if (!r || r.err || r.hi <= 0) return '<div class="dbar"><i class="left" style="width:100%"></i></div>';
    const cur = (r.cur / r.max) * 100;
    const lo = Math.min(cur, r.pLo), hi = Math.min(cur, r.pHi);
    return `<div class="dbar" title="Le quedan ${pct(cur)}% de PS"><i class="left" style="width:${Math.max(0, cur - hi)}%"></i><i class="maybe" style="width:${hi - lo}%"></i><i class="sure" style="width:${lo}%"></i></div>`;
  }
  const typeDot = t => `<span class="ty t-${esc(t || '')}" title="${esc(TYPES_ES[t] || t || '')}"></span>`;
  const typeBadge = t => `<span class="tyb t-${esc(t)}">${esc(TYPES_ES[t] || t)}</span>`;
  /** Tipo abreviado (3 letras) en el idioma de la app, para cuando son dos y hay poco sitio. */
  const TY_EN3 = { Normal: 'NOR', Fire: 'FIR', Water: 'WAT', Grass: 'GRA', Electric: 'ELE', Ice: 'ICE', Fighting: 'FIG', Poison: 'POI', Ground: 'GRO', Flying: 'FLY', Psychic: 'PSY', Bug: 'BUG', Rock: 'ROC', Ghost: 'GHO', Dragon: 'DRA', Dark: 'DAR', Steel: 'STE', Fairy: 'FAI' };
  const TY_ES3 = { Normal: 'NOR', Fire: 'FUE', Water: 'AGU', Grass: 'PLA', Electric: 'ELÉ', Ice: 'HIE', Fighting: 'LUC', Poison: 'VEN', Ground: 'TIE', Flying: 'VOL', Psychic: 'PSÍ', Bug: 'BIC', Rock: 'ROC', Ghost: 'FAN', Dragon: 'DRA', Dark: 'SIN', Steel: 'ACE', Fairy: 'HAD' };
  const typeShort = t => { const en = typeof I18N !== 'undefined' && I18N.lang === 'en'; return `<span class="tyb t-${esc(t)} nolang" title="${esc(en ? t : TYPES_ES[t] || t)}">${esc((en ? TY_EN3 : TY_ES3)[t] || t)}</span>`; };
  /** Un movimiento como ficha: nombre, tipo (color y etiqueta), categoría y potencia. Con attrs es un botón. */
  const CATS = { Physical: 'Físico', Special: 'Especial', Status: 'Estado' };
  /** Símbolo de la categoría (0.35.7): ✸ físico, ◎ especial, ◇ estado. Acepta el nombre del movimiento o la categoría. */
  const CAT_SYM = { Physical: '✸', Special: '◎', Status: '◇' };
  function catIcon(x) {
    const c = CAT_SYM[x] ? x : ((x && moveOf(x)) || {}).category;
    return CAT_SYM[c] ? `<i class="mvci ${c.toLowerCase()}" title="${CATS[c]}">${CAT_SYM[c]}</i>` : '';
  }
  function moveTile(name, attrs = '', cls = '', empty = '—') {
    const tag = attrs ? 'button' : 'span';
    const d = name && moveOf(name);
    if (!name) return `<${tag} class="tbmv mvt empty${cls ? ` ${cls}` : ''}" ${attrs}><span>${esc(empty)}</span></${tag}>`;
    const meta = d ? `${d.category === 'Status' ? CATS.Status : `${CATS[d.category] || ''}${d.basePower ? ` · ${d.basePower}` : ''}`}` : '';
    return `<${tag} class="tbmv mvt${d ? ` t-${esc(d.type)}` : ''}${cls ? ` ${cls}` : ''}" ${attrs}><b class="nolang">${d ? catIcon(d.category) : ''}${esc(name)}</b><span class="mvtm">${d ? typeBadge(d.type) : ''}<small>${esc(meta)}</small></span></${tag}>`;
  }
  /**
   * Hoja de equipo compacta (3 + 3): sprite, nombre y tipos; objeto y habilidad; naturaleza; los 4 ataques
   * coloreados por su tipo (sin la etiqueta). m = un Pokémon de la hoja { species, item, ability, nature, moves }.
   * o.played: true / false (salió o no) · o.btn: HTML extra al pie.
   */
  function sheetCard(m, o = {}) {
    const ab = /^[01H]$/.test(m.ability || '') ? '' : nameOf('abilities', m.ability || '');
    const it = m.item ? nameOf('items', m.item) : '', ii = it && itemInfo(it);
    const nat = m.nature && NAT[m.nature];
    const natTxt = nat && nat.plus && nat.plus !== nat.minus ? ` <span class="up">+${SL[nat.plus]}</span> <span class="dn">−${SL[nat.minus]}</span>` : '';
    const mv = (m.moves || []).slice(0, 4).map(x => { const n = nameOf('moves', x), d = moveOf(n); return `<span class="shmv${d ? ` t-${esc(d.type)}` : ''}${d && d.category === 'Status' ? ' st' : ''}" title="${esc(d ? `${TYPES_ES[d.type] || d.type} · ${CATS[d.category] || ''}${d.basePower ? ` · ${d.basePower}` : ''}` : n)}">${d ? catIcon(d.category) : ''}${esc(n)}</span>`; });
    if (o.desc) (m.moves || []).slice(0, 4).forEach((x, k) => {
      // Con «qué hacen»: debajo de cada ataque, su potencia, precisión, prioridad y lo que hace.
      const n = nameOf('moves', x), d = moveOf(n) || {}, xi = moveInfo(n);
      const bits = [d.basePower ? `Pot. ${d.basePower}` : '', xi && xi.a ? `Prec. ${xi.a}%` : '', d.priority ? `Prio. ${d.priority > 0 ? '+' : ''}${d.priority}` : ''].filter(Boolean).map(t => `<span>${esc(t)}</span>`).join(' · ');
      const txt = xi && xi.desc && !/^No additional effect\.?$|^Sin efectos? adicional(es)?\.?$/i.test(xi.desc) ? xi.desc : '';
      if (bits || txt) mv[k] = `<div class="shmw">${mv[k]}<small class="shd">${bits ? `<b>${bits}</b>` : ''}${bits && txt ? ' · ' : ''}<span class="nolang">${esc(txt)}</span></small></div>`;
    });
    while (mv.length < 4) mv.push('<span class="shmv empty">—</span>');
    const badge = o.played == null ? '' : `<em class="${o.played ? 'in' : ''}">${o.played ? 'Jugó' : 'No salió'}</em>`;
    return `<div class="shc${o.played === false ? ' out' : ''}">
      <div class="shh">${spr(m.species, 'sm')}<b class="nolang">${esc(m.species)}</b><span class="shty">${(tl => tl.map(o.dots ? typeDot : o.abbr && tl.length > 1 ? typeShort : typeBadge).join(''))(typesOf(m.species))}</span>${badge}</div>
      <div class="shi nolang" title="${esc(it || '')}">${ii && ii.img ? `<img src="${ii.img}" alt="">` : ''}<span>${esc(it || '—')}</span></div>${ab ? `<div class="sha nolang" title="${esc(ab)}">${esc(ab)}</div>${o.desc && abilityDesc(ab) ? `<small class="shd sh-ab nolang">${esc(abilityDesc(ab))}</small>` : ''}` : ''}
      ${m.nature ? `<div class="shn"><span class="nolang">${esc(m.nature)}</span>${natTxt}</div>` : ''}
      <div class="shm nolang">${mv.join('')}</div>${o.btn || ''}</div>`;
  }
  /**
   * Estadísticas claras: cada stat con su valor final, una barra, la base y los puntos (SP) que lleva;
   * la naturaleza marca ▲ y ▼. guess: el reparto no se conoce (rival) y es el más común.
   */
  function statBlock(m, guess) {
    const st = stats(m) || {}, sp = spOf(m.species), tot = m.sp.reduce((a, b) => a + (+b || 0), 0);
    const rows = STATS.map((k, j) => {
      const nm = natMult(m.nature, k), v = st[k] || 0, p = m.sp[j] || 0;
      return `<div class="stb ${nm > 1 ? 'up' : nm < 1 ? 'dn' : ''}"><span class="stbn">${SL[k]}${nm > 1 ? '<i>▲</i>' : nm < 1 ? '<i>▼</i>' : ''}</span><strong>${v}</strong><span class="stbbar"><b style="width:${Math.min(100, (v / 220) * 100)}%"></b></span><small>${sp ? sp.baseStats[k] : ''}</small><em class="${p ? 'on' : ''}">${p || '—'}</em></div>`;
    }).join('');
    return `<div class="stblock${guess ? ' guess' : ''}"><div class="stbh"><span>Stat</span><span>Valor</span><span></span><span>Base</span><span>SP</span></div>${rows}
      <div class="stbf"><span>${guess ? 'Reparto estimado (el más común)' : 'Puntos usados'}</span><b>${tot}/${SP_TOTAL}</b></div></div>`;
  }
  /** Notas de un Pokémon en un equipo (0.35.7): team.mnotes[id de la especie]. */
  const monNote = (team, species) => String(((team && team.mnotes) || {})[toID(species)] || '').trim();
  const spLine = m => STATS.map((s, i) => (m.sp[i] ? `${m.sp[i]} ${SL[s]}` : '')).filter(Boolean).join(' · ') || 'sin puntos';

  /* ---------- sets más usados (Smogon) ---------- */
  const usageCache = new Map();
  function usage(format = '') {
    if (!usageCache.has(format)) usageCache.set(format, api.usage(format).then(r => (r && r.ok && r.sets ? r : null)).catch(() => null));
    return usageCache.get(format);
  }
  /**
   * Lo más usado de un Pokémon (0.36.8): la Macar Dex, que tiene todas las formas y se renueva los lunes, y si no, la copia de
   * Smogon de la app. { items, abilities, moves, spreads: [{ nature, sp, pc }], nat?, f, fs, n, of } (f: de dónde sale, `usageSrc`).
   */
  const DEX_USE = new Map();
  function dexUsage(species) {
    const id = toID(species);
    if (!DEXD || !DEXD.sets) return null;
    if (!DEX_USE.has(id)) {
      const s = DEXD.sets[id], c = (DEXD.csets || {})[id];
      DEX_USE.set(id, s && c ? { items: c.i || [], abilities: s.a || [], moves: s.m || [], spreads: (c.s || []).map(([nature, sp, pc]) => ({ nature, sp, pc })), nat: c.nat || [], f: s.f || '', fs: c.fs || '', n: s.n || 0, of: s.of || '', dex: true } : null);
    }
    return DEX_USE.get(id);
  }
  function usageOf(U, species) {
    if (!species) return null;
    const S = (U && U.sets) || {}, d = dexUsage(species), u = S[species];
    if (d && (!u || d.spreads.length >= u.spreads.length)) return d; // una Dex antigua trae menos: entonces, Smogon
    const up = String(species).replace(/-Mega(-[A-Z])?$/, '');
    return u || dexUsage(up) || S[up] || dexUsage(baseSpecies(species)) || S[baseSpecies(species)] || null;
  }
  /** De dónde sale lo más usado, en una frase. */
  function usageSrc(U, u) {
    if (!u) return '';
    const en = lang() === 'en', mon = (DEXD && DEXD.src && DEXD.src.showdown && DEXD.src.showdown.date) || '';
    const t = {
      low: en ? `Smogon VGC ladder, ${mon}, every rating` : `Smogon, ladder VGC de todos los niveles (${mon})`,
      on: en ? `online tournaments of the current regulation, ${u.n} lists` : `torneos online de la regulación actual, ${u.n} listas`,
      sg: en ? 'Champions singles: nobody brings it in VGC' : 'individuales de Champions: en VGC no lo lleva nadie',
      form: en ? `data of ${calcSpecies(u.of) || u.of}` : `datos de ${calcSpecies(u.of) || u.of}`
    }[u.f] || (u.dex ? `Smogon VGC 1760+ (${mon})` : `Smogon${U && U.month ? ` ${U.month}` : ''}`);
    const sg = u.fs === 'sg' && u.spreads.length ? (en ? ' · spreads from singles (team lists show no SP)' : ' · repartos de individuales (las listas de torneo no traen puntos)') : '';
    return t + sg + (u.n && u.n < 20 ? (en ? ' · few lists' : ' · pocas listas') : '');
  }
  function usageSet(U, species) {
    const u = usageOf(U, species);
    if (!u) return null;
    const m = blankMon(species);
    m.src = 'uso';
    const sp = u.spreads[0];
    if (sp) { m.nature = NAT[sp.nature] ? sp.nature : 'Hardy'; m.sp = sp.sp.map(x => Math.min(SP_MAX, x || 0)); }
    m.item = u.items[0] ? nameOf('items', u.items[0][0]) : '';
    m.ability = u.abilities[0] ? nameOf('abilities', u.abilities[0][0]) : m.ability;
    m.moves = [...u.moves.slice(0, 4).map(x => nameOf('moves', x[0])), '', '', '', ''].slice(0, 4);
    return m;
  }
  /**
   * Repartos para elegir en el Teambuilder (0.35.7): los más usados en Smogon (hasta 6) o, si ese Pokémon no tiene datos,
   * plantillas según sus stats base (rápido, fuerte y aguante o Trick Room). [{ nature, sp, pc, lbl }]
   */
  function spreadChoices(U, species) {
    const u = usageOf(U, species);
    if (u && u.spreads && u.spreads.length) return u.spreads.slice(0, 6).filter(s => NAT[s.nature]).map(s => ({ nature: s.nature, sp: s.sp.map(x => Math.min(SP_MAX, x || 0)), pc: s.pc, lbl: '' }));
    const d = spOf(species);
    if (!d) return [];
    const b = d.baseStats, phys = b.atk >= b.spa, A = phys ? 1 : 3;
    const mk = (lbl, nature, pairs) => { const sp = [0, 0, 0, 0, 0, 0]; for (const [i, v] of pairs) sp[i] = v; return { nature, sp, pc: null, lbl }; };
    const out = [
      mk('Rápido', phys ? 'Jolly' : 'Timid', [[0, 2], [A, 32], [5, 32]]),
      mk('Fuerte', phys ? 'Adamant' : 'Modest', [[0, 2], [A, 32], [5, 32]])
    ];
    out.push(b.spe <= 60 ? mk('Trick Room', phys ? 'Brave' : 'Quiet', [[0, 32], [A, 32], [2, 2]]) : mk('Aguante', phys ? 'Adamant' : 'Modest', [[0, 32], [A, 32], [phys ? 4 : 2, 2]]));
    out.push(mk('Defensivo', phys ? 'Impish' : 'Bold', [[0, 32], [2, 17], [4, 17]]));
    return out;
  }
  /* ---------- sets de torneo (Limitless) ---------- */
  let tourP = null;
  function tour(force) {
    if (!tourP || force) tourP = api.tournaments(!!force).then(r => (r && r.ok && r.sets ? r : null)).catch(() => null);
    return tourP;
  }
  function tourOf(T, species) {
    if (!T || !T.sets) return null;
    return T.sets[toID(species)] || T.sets[toID(String(species).replace(/-Mega(-[XY])?$/, ''))] || T.sets[toID(baseSpecies(species))] || null;
  }
  /** Reparto de Smogon que mejor encaja con una naturaleza (las hojas de equipo no traen puntos). */
  function spreadFor(U, species, nature) {
    const u = usageOf(U, species);
    if (!u || !u.spreads.length) return null;
    return (u.spreads.find(s => s.nature === nature) || u.spreads[0]).sp.map(x => Math.min(SP_MAX, x || 0));
  }
  /** Set de torneo: objeto, habilidad, naturaleza y movimientos más llevados; puntos de Smogon. */
  function tourSet(T, U, species) {
    const t = tourOf(T, species);
    if (!t) return null;
    const m = blankMon(species);
    m.src = 'torneo';
    m.item = t.items[0] ? nameOf('items', t.items[0][0]) : '';
    m.ability = t.abilities[0] ? nameOf('abilities', t.abilities[0][0]) : m.ability;
    m.nature = t.natures[0] && NAT[t.natures[0][0]] ? t.natures[0][0] : 'Hardy';
    m.moves = [...t.moves.slice(0, 4).map(x => nameOf('moves', x[0])), '', '', '', ''].slice(0, 4);
    const sp = spreadFor(U, species, m.nature);
    if (sp) m.sp = sp;
    return m;
  }
  /** Hoja de equipo empaquetada de Showdown (|showteam|) → [{species, item, ability, moves, nature}]. */
  function unpackSheet(buf) {
    return String(buf || '').split(']').filter(Boolean).map(x => {
      const f = x.split('|');
      return { species: f[1] || f[0] || '', item: f[2] || '', ability: f[3] || '', moves: (f[4] || '').split(',').filter(Boolean), nature: f[5] || '' };
    }).filter(s => s.species);
  }
  /** El reparto que no se ve: el más común con esa naturaleza (Macar Dex y, si no, Smogon). */
  function spreadGuess(species, nature, U) {
    const cs = dexOf('csets', species);
    const L = cs && Array.isArray(cs.s) ? cs.s : [];
    const hit = L.find(s => s[0] === nature) || (nature ? null : L[0]);
    if (hit && Array.isArray(hit[1])) return hit[1].map(x => Math.min(SP_MAX, +x || 0));
    return spreadFor(U, species, nature);
  }
  /** Un Pokémon de una hoja de equipo (OTS) a set: todo lo de la hoja y el reparto más común. */
  function sheetSet(x, U) {
    const species = calcSpecies(x.species) || calcSpecies(toID(x.species));
    if (!species) return null;
    const m = blankMon(species);
    m.item = x.item ? nameOf('items', x.item) : '';
    m.ability = x.ability && !/^[01H]$/.test(x.ability) ? nameOf('abilities', x.ability) : m.ability;
    if (NAT[x.nature]) m.nature = x.nature;
    m.moves = [...(x.moves || []).map(v => nameOf('moves', v)), '', '', '', ''].slice(0, 4);
    const sp = spreadGuess(species, NAT[x.nature] ? x.nature : '', U);
    if (sp) m.sp = sp;
    m.src = 'hoja';
    return m;
  }
  const tourRank = T => (T && T.sets ? Object.entries(T.sets).sort((a, b) => b[1].n - a[1].n).map(([id]) => id) : []);

  /** Lista ordenada por uso de los Pokémon del formato. */
  const usageRank = U => (U && U.sets ? Object.entries(U.sets).sort((a, b) => b[1].usage - a[1].usage).map(([k]) => k) : []);

  /* ---------- regulaciones: equipos y Mi PC van por regulación ---------- */
  // Lo de antes de la 0.29 (sin regulación) es de la Reg M-C.
  const REG_OLD = 'gen9championsvgc2026regmc';
  /** Id de una regulación (el formato de Showdown sin «bo3»). */
  const regId = x => String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, '').replace(/bo\d+$/, '');
  /** La regulación de un equipo o de un set de Mi PC. */
  const regOf = x => regId(x && x.reg) || REG_OLD;
  /*
   * Las regulaciones son las de Inicio (Temporada): cada una con su nombre, fechas y formato de Showdown.
   * La actual es la de Inicio que toca hoy; si no hay ninguna, la de Ajustes.
   */
  const setReg = () => (typeof SET !== 'undefined' && SET && SET.reg) || null;
  const regKey = s => toID(s).replace(/^reg/, '');
  function planRegs() { const p = typeof DB !== 'undefined' && DB.peek ? DB.peek('plan') : null; return p && Array.isArray(p.regs) ? p.regs : []; }
  /** El formato de una regulación de Inicio: el que le pusiste o, si se llama como la de Ajustes, el de Ajustes. */
  function fmtOfPlan(r) {
    if (!r) return '';
    if (regId(r.format)) return regId(r.format);
    const s = setReg();
    return s && regKey(r.name) && (regKey(r.name) === regKey(s.name) || regKey(r.name) === regKey(s.limitless)) ? regId(s.id) : '';
  }
  const todayDay = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  /** La regulación de Inicio que toca hoy (con formato), o null. */
  function planRegNow() {
    const t = todayDay();
    return planRegs().filter(r => r.start && r.start <= t && (!r.end || r.end >= t) && fmtOfPlan(r)).sort((a, b) => String(b.start).localeCompare(String(a.start)))[0] || null;
  }
  /** La regulación de Inicio de un formato (la más reciente), o null. */
  const planRegFor = id => planRegs().filter(r => fmtOfPlan(r) === id).sort((a, b) => String(b.start).localeCompare(String(a.start)))[0] || null;
  /** La regulación con la que juegas: la de Inicio de hoy o, si no hay, la de Ajustes. */
  const regCur = () => fmtOfPlan(planRegNow()) || regId(setReg() && setReg().id) || REG_OLD;
  // La que ves en Equipo, Mi PC y la Calculadora: al abrir la app, la actual.
  let REGV = '';
  const regView = () => (REGV === 'all' ? 'all' : REGV || regCur());
  const setRegView = v => { REGV = v === 'all' ? 'all' : regId(v) === regCur() ? '' : regId(v); };
  /** ¿Es de esa regulación? ('all' = todas). */
  const inReg = (x, r = regView()) => r === 'all' || regOf(x) === r;
  /** Dónde va lo nuevo: la regulación que ves (con «Todas», la actual). */
  const regTarget = () => (regView() === 'all' ? regCur() : regView());
  const USED = new Set();
  /** Nombre de una regulación: el de Ajustes o el de las conocidas; si no, su id. */
  // 0.36.5: BSS (individuales) con su nombre, para no confundirla con la de VGC del mismo código.
  function regName(id) {
    const n = regName0(id);
    return /bss/.test(id || '') && !/bss/i.test(n) ? `BSS ${n}` : n;
  }
  function regName0(id) {
    const pr = planRegFor(id);
    if (pr && pr.name) return /^reg\b/i.test(pr.name) ? pr.name : `Reg ${pr.name}`;
    const r = typeof SET !== 'undefined' && SET ? [SET.reg, ...(SET.regs || [])].filter(Boolean).find(x => regId(x.id) === id) : null;
    if (r && r.name) return r.name;
    const m = /reg([a-z0-9]+)$/.exec(id || '');
    return m ? `Reg ${m[1].toUpperCase().replace(/^([A-Z])([A-Z])$/, '$1-$2')}` : id;
  }
  /** Las regulaciones que hay: la actual, las conocidas y las que tienen equipos o sets. */
  function regs(extra = []) {
    const fromPlan = planRegs().slice().sort((a, b) => String(b.start).localeCompare(String(a.start))).map(fmtOfPlan);
    const L = [regCur(), ...fromPlan, ...(typeof SET !== 'undefined' && SET && SET.regs ? SET.regs.map(x => regId(x.id)) : []), ...USED, ...extra].filter(Boolean);
    return [...new Set(L)];
  }
  /** El selector de regulación (Equipo, Mi PC, Calculadora). */
  function regSel() {
    const v = regView(), cur = regCur();
    return `<label class="regview" title="Ves los equipos, cajas y sets de esta regulación. Lo nuevo se guarda en ella."><span>Regulación</span><select data-regview>${regs().map(r => `<option value="${esc(r)}"${v === r ? ' selected' : ''}>${esc(regName(r))}${r === cur ? ' ✓' : ''}</option>`).join('')}<option value="all"${v === 'all' ? ' selected' : ''}>Todas</option></select></label>`;
  }

  /* ---------- equipos (Team Box) y Mi PC ---------- */
  async function teams() { const L = (await DB.get('equipos')) || []; for (const t of L) USED.add(regOf(t)); return L; }
  /** Tus equipos (y los de rivales) de la regulación que ves (o de la que digas). */
  async function teamsReg(r) { return (await teams()).filter(t => inReg(t, r)); }
  async function teamById(id) { return (await teams()).find(t => t.id === id) || null; }
  async function saveTeam(t) {
    const list = (await teams()).slice();
    const i = list.findIndex(x => x.id === t.id);
    // Regulación: la que traiga; si ya existía, la suya; si es nuevo, la que ves.
    const reg = regId(t.reg) || (i >= 0 ? regOf(list[i]) : regTarget());
    const v = { id: t.id || newId('t'), name: String(t.name || 'Equipo').slice(0, 100), notes: String(t.notes || '').slice(0, 5000), side: t.side === 'foe' ? 'foe' : 'me', text: String(t.text || '').slice(0, 20000), reg, up: Date.now(), ...(t.mnotes && typeof t.mnotes === 'object' ? { mnotes: t.mnotes } : {}), ...(t.spd && typeof t.spd === 'object' ? { spd: t.spd } : {}), ...(t.src != null ? { src: String(t.src).trim().slice(0, 400) } : {}) };
    if (i >= 0) list[i] = { ...list[i], ...v }; else list.unshift(v);
    await DB.set('equipos', list);
    return v;
  }
  async function removeTeam(id) { await DB.set('equipos', (await teams()).filter(t => t.id !== id)); }
  /**
   * Copia un equipo a otra regulación: el equipo y los sets de su caja de Mi PC (con sus notas y cálculos).
   * Devuelve el equipo nuevo.
   */
  async function copyTeamToReg(id, to) {
    const t = await teamById(id), rg = regId(to);
    if (!t || !rg) return null;
    const v = await saveTeam({ name: t.name, notes: t.notes, side: t.side, text: t.text, reg: rg, src: t.src, mnotes: t.mnotes });
    const list = (await pcList()).slice(), add = [];
    for (const x of list) if (String(x.auto || '').startsWith(`${t.id}|`)) add.push({ ...x, id: newId('s'), auto: `${v.id}|${x.auto.split('|')[1]}`, reg: rg, up: Date.now() });
    if (add.length) await DB.set('pc', [...add, ...list]);
    return v;
  }
  /** Copia los sets de una caja de Mi PC (de la regulación from) a otra regulación, sin repetir los que ya estén. */
  async function copyBoxToReg(box, from, to) {
    const rg = regId(to), list = (await pcList()).slice();
    const src = list.filter(x => (x.box || '') === box && regOf(x) === regId(from));
    const add = src.filter(x => !list.some(y => regOf(y) === rg && y.text === x.text && y.side === x.side)).map(x => { const c = { ...x, id: newId('s'), reg: rg, up: Date.now() }; delete c.auto; delete c.abox; return c; });
    if (add.length) await DB.set('pc', [...add, ...list]);
    return add.length;
  }
  async function myTeam() {
    const s = await api.settings();
    const t = s.teamId ? await teamById(s.teamId) : null;
    return t ? { team: t, sets: parseTeam(t.text).sets } : { team: null, sets: [] };
  }
  async function pcList() { const L = (await DB.get('pc')) || []; for (const x of L) USED.add(regOf(x)); return L; }
  /** Los sets de Mi PC de la regulación que ves (o de la que digas). */
  async function pcReg(r) { return (await pcList()).filter(x => inReg(x, r)); }
  async function pcAdd(set, { name = '', notes = '', side = 'me', box = '', reg = '' } = {}) {
    const list = (await pcList()).slice();
    const text = exportSet(set), rg = regId(reg) || regTarget();
    if (list.some(x => x.text === text && x.side === side && regOf(x) === rg)) return { ok: false, why: 'Ese set ya está en tu PC.' };
    const v = { id: newId('s'), name: String(name || '').slice(0, 80), notes: String(notes || '').slice(0, 3000), side, box: String(box || '').slice(0, 40), text, reg: rg, up: Date.now() };
    list.unshift(v);
    await DB.set('pc', list);
    return { ok: true, item: v };
  }

  /**
   * ¿Cálculo de este Pokémon atacando (off) o recibiendo (def)? Lo dice el texto: si tu Pokémon es el que ataca, ofensivo;
   * si es el que recibe, defensivo. Si sale en los dos lados (espejo), el lado cuyo reparto coincide con el tuyo (`set`).
   * Solo si el texto no lo aclara se usa lo guardado.
   */
  function calcRole(c, species, set) {
    const k = c && (c.k === 'off' || c.k === 'def') ? c.k : null;
    return calcSide(String((c && c.t) || ''), species, k || 'off', set);
  }
  /** El reparto que pone un lado del cálculo: «32+ SpA», «32 HP / 0 SpD» → { SpA: { v: 32, s: '+' }, … }. */
  function spreadOf(seg) {
    const o = {};
    for (const m of String(seg || '').matchAll(/(?:^|[\s/])(\d+)([+-]?)\s+(HP|Atk|Def|SpA|SpD|Spe)\b/g)) o[m[3]] = { v: +m[1], s: m[2] };
    return o;
  }
  const SKEY = { HP: 'hp', Atk: 'atk', Def: 'def', SpA: 'spa', SpD: 'spd', Spe: 'spe' };
  /** Cuánto se parece un reparto del cálculo al de tu set (puntos y naturaleza). */
  function spreadScore(sp, set) {
    const nat = NAT[set.nature] || {}, neutral = !nat.plus || nat.plus === nat.minus;
    let sc = 0;
    for (const [k, x] of Object.entries(sp)) {
      const i = STATS.indexOf(SKEY[k]);
      sc += ((set.sp || [])[i] || 0) === x.v ? 2 : -2;
      if (k !== 'HP') { const want = neutral ? '' : nat.plus === SKEY[k] ? '+' : nat.minus === SKEY[k] ? '-' : ''; sc += want === x.s ? 1 : -1; }
    }
    return sc;
  }
  /**
   * Ofensivo o defensivo según dónde sale tu Pokémon (atacante o defensor). Si sale en los dos (espejo), el lado cuyo
   * reparto se parece más al de tu `set`; si no se puede saber, `fallback`.
   */
  /** Su nombre en cualquier forma dentro de un texto: «Floette-Mega» (base del motor «Floette-Eternal»), «Mega Floette», «Charizard-Mega-Y»… */
  function nameRe(species) {
    const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const names = [...new Set([species, baseSpecies(species), String(species).split('-')[0], String(baseSpecies(species)).split('-')[0]].map(x => String(x || '').trim().toLowerCase()).filter(x => x.length >= 3))];
    return names.length ? new RegExp(`(^|[^a-z0-9])(${names.map(esc).join('|')})(?![a-z0-9])`, 'i') : null;
  }
  /** ¿Sale este Pokémon (en cualquier forma) en el texto? */
  const calcHas = (t, species) => { const re = species && nameRe(species); return !!re && re.test(String(t || '')); };
  function calcSide(t, species, fallback = 'off', set) {
    const m = String(t || '').match(/^(.*?)\svs\.?\s(.*?)(?::\s|$)/i);
    if (!species || !m) return fallback;
    const re = nameRe(species);
    if (!re) return fallback;
    const at = re.test(m[1]), df = re.test(m[2]);
    if (at !== df) return at ? 'off' : 'def';
    if (at && set && set.sp) { const a = spreadScore(spreadOf(m[1]), set), d = spreadScore(spreadOf(m[2]), set); if (a !== d) return a > d ? 'off' : 'def'; }
    return fallback;
  }
  /** Una línea pegada: «Título: cálculo» (lo de antes de los dos puntos no lleva «vs») o solo el cálculo. */
  function calcLine(x) {
    const m = String(x || '').match(/^([^:]{1,80}?):\s+(.+)$/);
    if (m && !/\svs\.?\s/i.test(m[1]) && /\svs\.?\s/i.test(m[2])) return { n: m[1].trim(), t: m[2].trim().slice(0, 400) };
    return { n: '', t: String(x || '').trim().slice(0, 400) };
  }

  /**
   * Probabilidad de KO de un golpe (0–100) leída del texto del cálculo: «-- 6.25% chance to OHKO», «guaranteed OHKO»,
   * «guaranteed 2HKO» (= 0) o, si no lo dice, el rango de % («45-54%», «(84.3 - 101.6%)»). null = no se puede saber.
   */
  function koChance(t) {
    t = String(t || '');
    if (/guaranteed\s+OHKO/i.test(t)) return 100;
    let m = t.match(/([\d.]+)%\s+chance\s+to\s+OHKO/i);
    if (m) return +m[1];
    if (/\d\s*HKO/i.test(t)) return 0;
    m = t.match(/\(?\s*([\d.]+)\s*-\s*([\d.]+)\s*%\s*\)?/g);
    if (!m) return null;
    const r = m[m.length - 1].match(/([\d.]+)\s*-\s*([\d.]+)/), lo = +r[1], hi = +r[2];
    if (!(hi >= lo)) return null;
    if (lo >= 100) return 100;
    if (hi < 100) return 0;
    return Math.round((hi - 100) / (hi - lo || 1) * 100);
  }
  /** En qué grupo va un cálculo: good (te viene bien en el 80 %+), mid (según el roll), bad (te viene mal en el 80 %+), '' (sin daño). */
  /**
   * El grupo de un cálculo según la probabilidad de KO (para ti: good2/good = bien, bad/bad2 = mal):
   * KO siempre (100 %), KO el 75 %+, roll (entre medias), sin KO el 75 %+ y sin KO nunca (0 %).
   * Ofensivo: KO = bien. Defensivo: KO = mal.
   */
  function calcBand(t, k) {
    const p = koChance(t);
    if (p == null) return '';
    const lv = p >= 100 ? 'ko2' : p >= 75 ? 'ko' : p > 25 ? 'mid' : p > 0 ? 'no' : 'no2';
    if (lv === 'mid') return 'mid';
    const ko = lv === 'ko' || lv === 'ko2', two = lv.endsWith('2');
    return (ko === (k === 'off') ? 'good' : 'bad') + (two ? '2' : '');
  }
  const BAND_TXT = {
    off: { good2: '100 % debilita', good: '75 % debilita', mid: 'Roll', bad: '75 % no debilita', bad2: '100 % no debilita' },
    def: { good2: '100 % sobrevive', good: '75 % sobrevive', mid: 'Roll', bad: '75 % debilitado', bad2: '100 % debilitado' }
  };
  /** El daño máximo que pone el cálculo (el % más alto del rango), para ordenar de menor a mayor. */
  function calcDmg(t) {
    const m = String(t || '').match(/([\d.]+)\s*-\s*([\d.]+)\s*%/g);
    if (!m) return Infinity;
    const r = m[m.length - 1].match(/([\d.]+)\s*-\s*([\d.]+)/);
    return +r[2] * 1000 + +r[1];
  }
  /** Los cálculos de una sección (ofensivos o defensivos) por grupos, en orden bien → roll → mal → otros: [{ b, label, L }]. */
  /**
   * El rival de un cálculo: el defensor si es ofensivo, el atacante si es defensivo («Mega Metagross» → «Metagross-Mega»;
   * si la forma no está en los datos, la base). '' si no se reconoce.
   */
  function calcFoe(t, k) {
    const m = String(t || '').match(/^(.*?)\svs\.?\s(.*?)(?::\s|$)/i);
    if (!m) return '';
    const w = (k === 'off' ? m[2] : m[1]).replace(/\([^)]*\)/g, ' ').replace(/\s(in|through|with|after|behind)\s.*$/i, '').trim().split(/\s+/);
    const sp = x => { const s = spOf(x); if (s) return s.name; if (x.includes('-') && spOf(x.split('-')[0])) return x; return ''; };
    for (let i = 0; i < w.length; i++) {
      if (/^mega$/i.test(w[i]) && w[i + 1]) { const y = /^[XY]$/.test(w[i + 2] || '') ? `-${w[i + 2]}` : ''; const s = sp(`${w[i + 1]}-Mega${y}`); if (s) return s; }
      for (const n of [3, 2, 1]) { if (i + n > w.length) continue; const s = sp(w.slice(i, i + n).join(' ')); if (s && !/^\d/.test(w[i])) return s; }
    }
    return '';
  }
  /** Lo que sale del cálculo, corto: «OHKO», «6.25% OHKO», «2HKO», «37.5% 2HKO» o el rango «45–54%». */
  function calcKO(t) {
    t = String(t || '');
    let m = t.match(/guaranteed\s+(\d+|O)HKO/i);
    if (m) return `${m[1].toUpperCase() === 'O' ? 'O' : m[1]}HKO`;
    m = t.match(/([\d.]+)%\s+chance\s+to\s+(\d+|O)HKO/i);
    if (m) return `${Math.max(1, Math.min(99, Math.round(+m[1])))}% ${m[2].toUpperCase() === 'O' ? 'O' : m[2]}HKO`;
    m = t.match(/possible\s+(\d+|O)HKO/i);
    if (m) return `${m[1].toUpperCase() === 'O' ? 'O' : m[1]}HKO?`;
    m = t.match(/([\d.]+)\s*-\s*([\d.]+)\s*%/);
    return m ? `${m[1]}–${m[2]}%` : '';
  }
  /** Delante de cada cálculo: el sprite del rival y el resultado en el color de su grupo. */
  function calcDeco(t, k) {
    const f = calcFoe(t, k), ko = calcKO(t), b = calcBand(t, k);
    return `<span class="cdeco">${f ? spr(f, 'sm') : '<i class="cnospr"></i>'}${ko ? `<i class="cko ${b || 'none'}" data-ko="${esc(ko)}"></i>` : ''}</span>`; // el texto va en CSS: así la línea sigue siendo solo el cálculo
  }
  /** Grupos en orden (lo mejor para ti primero) y, dentro de cada uno, por daño: defensivos de menor a mayor, ofensivos de mayor a menor. */
  function bandsOf(L, k, tOf) {
    const dir = k === 'off' ? -1 : 1, d = x => (Number.isFinite(x.d) ? x.d * dir : Infinity);
    return ['good2', 'good', 'mid', 'bad', 'bad2', ''].map(b => ({ b, label: b ? BAND_TXT[k][b] : 'Otros', L: L.filter(o => calcBand(tOf(o), k) === b).map((o, i) => ({ o, i, d: calcDmg(tOf(o)) })).sort((x, y) => d(x) - d(y) || x.i - y.i).map(x => x.o) })).filter(g => g.L.length);
  }
  /** El ataque de un cálculo («… Basculegion Aqua Jet vs. …» → «Aqua Jet»; sin «(120 BP)»). '' si no se reconoce. */
  function calcMove(t) {
    const m = String(t || '').match(/^(.*?)\svs\.?\s/i);
    if (!m) return '';
    const w = m[1].replace(/\([^)]*\)/g, ' ').trim().split(/\s+/);
    for (let n = Math.min(4, w.length); n >= 1; n--) { const d = moveOf(w.slice(-n).join(' ')); if (d && d.name) return d.name; }
    return '';
  }
  /**
   * Un cálculo guardado → lo necesario para verlo en la Calculadora: { me, foe, att ('me' | 'foe'), move, field }.
   * `mine` = tu set (de tu equipo); el rival sale del texto (reparto, naturaleza, objeto, habilidad y subidas) y, si
   * hay datos de uso, sus ataques más usados. `k` = off/def (si no se sabe, lo decide el texto). Nada se inventa: lo
   * que el texto no dice se queda como en un Pokémon nuevo. null si no es un cálculo.
   */
  /** Un lado del texto de un cálculo: subida, reparto y lo que va delante del nombre (objeto y habilidad). */
  function calcSideOf(seg, species) {
      const bo = seg.match(/^\s*([+-]\d)\s/);
      const sp = spreadOf(seg);
      let s = seg.replace(/^\s*[+-]\d\s/, '').replace(/\([^)]*\)/g, ' ').replace(/(?:^|\s|\/)\d+[+-]?\s+(?:HP|Atk|Def|SpA|SpD|Spe)\b/g, ' ').replace(/\s\/\s/g, ' ');
      const re = nameRe(species), at = re ? s.search(re) : -1;
      const words = (at >= 0 ? s.slice(0, at) : s).trim().split(/\s+/).filter(Boolean);
      let item = '', ability = '';
      for (let i = 0; i < words.length;) {
        let hit = 0;
        for (let n = Math.min(3, words.length - i); n >= 1 && !hit; n--) {
          const ph = words.slice(i, i + n).join(' '), id = toID(ph);
          if (!item && G.items.get(id)) { item = G.items.get(id).name; hit = n; } else if (!ability && G.abilities.get(id)) { ability = G.abilities.get(id).name; hit = n; }
        }
        i += hit || 1;
      }
      return { boost: bo ? +bo[1] : 0, sp, item, ability };
  }
  /** Objetos que cambian el daño al atacar o al recibir (si tu set lleva uno y el cálculo no lo nombra, no cuadra). */
  const DMG_ITEMS = {
    off: new Set(['choiceband', 'choicespecs', 'lifeorb', 'expertbelt', 'muscleband', 'wiseglasses', 'metronome', 'punchingglove', 'loadeddice']),
    def: new Set(['assaultvest', 'eviolite'])
  };
  /**
   * ¿Este cálculo vale para este set (0.35.7)? Lo que el texto dice de tu lado (puntos, naturaleza, objeto y habilidad)
   * tiene que ser lo que lleva tu Pokémon. Lo que el texto no pone no cuenta (salvo un objeto que cambia el daño).
   * Si atacas tú, tu set tiene que llevar ese ataque (1.0.1): un Moonblast no es de un Floette sin Moonblast.
   */
  function calcFits(c, m, kForce) {
    const t = String((c && c.t) || c || ''), mm = t.match(/^(.*?)\svs\.?\s(.*?)(?::\s|$)/i);
    if (!mm || !m || !m.species) return true;
    const k = kForce || calcRole(c && c.t ? c : { t }, m.species, m);
    if (k === 'off') {
      const has = (m.moves || []).map(toID).filter(Boolean), mv = has.length ? toID(calcMove(t)) : '';
      if (mv && !has.includes(mv)) return false;
    }
    const seg = k === 'off' ? mm[1] : mm[2].replace(/\s(in|through|with|on|after|behind)\s.*$/i, '');
    const me = calcSideOf(seg, m.species);
    const nat = NAT[m.nature] || {}, neutral = !nat.plus || nat.plus === nat.minus;
    for (const [key, x] of Object.entries(me.sp)) {
      const i = STATS.indexOf(SKEY[key]);
      if (((m.sp || [])[i] || 0) !== x.v) return false;
      if (key !== 'HP') { const want = neutral ? '' : nat.plus === SKEY[key] ? '+' : nat.minus === SKEY[key] ? '-' : ''; if (want !== x.s) return false; }
    }
    const it = toID(m.item || '');
    if (me.item ? toID(me.item) !== it : DMG_ITEMS[k === 'def' ? 'def' : 'off'].has(it)) return false;
    if (me.ability) { const ab = toID(megaAbility(m) || m.ability || ''); if (ab && toID(me.ability) !== ab && toID(m.ability || '') !== toID(me.ability)) return false; }
    return true;
  }
  function calcSets(t, k, mine, U) {
    const mm = String(t || '').match(/^(.*?)\svs\.?\s(.*?)(?::\s|$)/i);
    if (!mm || !mine || !mine.species) return null;
    k = k === 'off' || k === 'def' ? k : calcSide(t, mine.species, 'off', mine);
    const rest = mm[2], field = blankField();
    const w = rest.match(/\bin (Harsh Sunshine|Heavy Rain|Sun|Rain|Sand|Snow|Hail)\b/i);
    if (w) field.weather = (WEATHERS.find(x => x[0].toLowerCase() === w[1].toLowerCase()) || [w[1] === 'Hail' ? 'Snow' : ''])[0];
    const te = rest.match(/\b(Electric|Grassy|Psychic|Misty) Terrain\b/i);
    if (te) field.terrain = te[1][0].toUpperCase() + te[1].slice(1).toLowerCase();
    const att = k === 'off' ? 'me' : 'foe', dfs = att === 'me' ? 'foe' : 'me';
    if (/critical hit/i.test(t)) field.crit = true;
    if (/\(1 target\)/i.test(t)) field.tg = 1;
    if (/Reflect/i.test(rest)) field[dfs].ref = true;
    if (/Light Screen/i.test(rest)) field[dfs].ls = true;
    if (/Aurora Veil/i.test(rest)) field[dfs].veil = true;
    if (/Friend Guard/i.test(rest)) field[dfs].fg = true;
    if (/Helping Hand/i.test(t)) field[att].hh = true;
    const aSeg = mm[1], dSeg = rest.replace(/\s(in|through|with|on|after|behind)\s.*$/i, '');
    const move = calcMove(t);
    const sideOf = calcSideOf;
    const foeSp = calcFoe(t, k);
    if (!foeSp) return null;
    const me = clone(mine), mySide = sideOf(att === 'me' ? aSeg : dSeg, mine.species);
    const fs = sideOf(att === 'me' ? dSeg : aSeg, foeSp);
    const u = usageSet(U, foeSp), foe = blankMon(foeSp);
    if (u) foe.moves = u.moves.slice();
    foe.item = fs.item; if (fs.ability) foe.ability = fs.ability;
    STATS.forEach((st, i) => { const key = Object.keys(SKEY).find(x => SKEY[x] === st); if (fs.sp[key]) foe.sp[i] = Math.min(SP_MAX, fs.sp[key].v); });
    const plus = Object.keys(fs.sp).find(x => fs.sp[x].s === '+'), minus = Object.keys(fs.sp).find(x => fs.sp[x].s === '-');
    if (plus || minus) {
      const p = plus ? SKEY[plus] : '', q = minus ? SKEY[minus] : '';
      const shown = Object.keys(fs.sp).map(x => SKEY[x]);
      const n = NATURES.find(x => x.plus !== x.minus && (!p || x.plus === p) && (!q || x.minus === q) && (q || !shown.includes(x.minus)) && (p || !shown.includes(x.plus)));
      if (n) foe.nature = n.name;
    }
    if (att === 'foe' && move && !foe.moves.includes(move)) foe.moves = [move, ...foe.moves.filter(Boolean)].slice(0, 4);
    while (foe.moves.length < 4) foe.moves.push('');
    // La subida va a la stat que sale en el texto (la del ataque o la de la defensa).
    const boostOf = (x, side) => { if (!x.boost) return {}; const st = Object.keys(x.sp).map(y => SKEY[y]).find(y => y !== 'hp') || (side === 'att' ? ((moveOf(move) || {}).category === 'Special' ? 'spa' : 'atk') : ((moveOf(move) || {}).category === 'Special' ? 'spd' : 'def')); return { [st]: x.boost }; };
    me.boosts = boostOf(mySide, att === 'me' ? 'att' : 'def'); me.hp = 100;
    foe.boosts = boostOf(fs, att === 'foe' ? 'att' : 'def'); foe.hp = 100; foe.src = 'manual';
    if (att === 'me' && move && !me.moves.includes(move)) me.moves = [move, ...me.moves.filter(Boolean)].slice(0, 4);
    return { me, foe, att, move, field };
  }
  /**
   * Los cálculos de una sección por grupos de KO (bien en el 80 %+ → según el roll → mal → otros): [{ b, label, L, mv }].
   * Los que pusiste en un grupo tuyo (`c.g`, p. ej. «Daño con Aqua Jet») van después, cada grupo con su nombre en `mv`
   * (en el primero de sus grupos de KO). Nada de grupos automáticos por ataque.
   */
  function calcBands(L, k, tOf = o => o.c.t, gOf = o => (o.c && o.c.g) || '') {
    const gs = [];
    for (const o of L) { const g = gOf(o); if (g && !gs.includes(g)) gs.push(g); }
    // Tus grupos: todos sus cálculos juntos, sin partirlos por KO, ordenados por daño (ofensivos de mayor a menor, defensivos de menor a mayor).
    const dir = k === 'off' ? -1 : 1, dd = t => { const v = calcDmg(t); return Number.isFinite(v) ? v * dir : Infinity; };
    return [...bandsOf(L.filter(o => !gOf(o)), k, tOf), ...gs.map(g => ({ b: '', label: '', nohead: true, mv: g, L: L.filter(o => gOf(o) === g).map((o, i) => ({ o, i, d: dd(tOf(o)) })).sort((x, y) => x.d - y.d || x.i - y.i).map(x => x.o) }))];
  }
  /** La cabecera de un grupo de KO (los tuyos no la llevan: ya tienen su nombre). */
  const bandHead = g => (g.nohead ? '' : `<div class="cband ${g.b || 'none'}">${g.label} <span>${g.L.length}</span></div>`);
  /** La cabecera de un grupo tuyo. */
  const groupHead = g => (g.mv ? `<div class="cmove"><b class="nolang">${esc(g.mv)}</b></div>` : '');
  /** Encabezados de siempre (lado o grupo de KO): al pegar no crean un grupo. */
  const STD_HEAD = /(c[aá]lculos?\s+(ofensiv|defensiv)|offensive calcs|defensive calcs|sobreviv|debilit|\broll\b|\bko\b|\d+\s*%|surviv|faint|\bdead\b)/i;
  /**
   * Un bloque pegado → [{ t, n, g }]: un cálculo por línea (viñetas fuera, líneas en blanco fuera). Una línea sin «vs» es
   * el nombre del grupo de los cálculos que la siguen (p. ej. «Daño ofensivo con Aqua Jet»), salvo los encabezados de
   * siempre («Cálculos defensivos», «Sobrevive…», «según el roll»), que lo cierran. «Título: cálculo» pone un título.
   */
  function parseCalcBlock(text) {
    const L = String(text || '').split(/\r?\n/).map(x => x.replace(/^\s*(?:[*\-•·]+|\d+[.)])\s*/, '').trim()).filter(Boolean);
    if (L.length === 1) { const o = calcLine(L[0]); return o.t ? [{ ...o, g: '' }] : []; }
    const out = [];
    let g = '';
    for (const x of L) {
      if (/\svs\.?\s/i.test(x)) { out.push({ ...calcLine(x), g }); continue; }
      g = STD_HEAD.test(x) ? '' : x.replace(/[:.\s]+$/, '').slice(0, 60);
    }
    return out;
  }
  /**
   * El texto de un cálculo con colores: tus datos, el ataque, los del rival y el resultado (`k` = off si atacas tú).
   * Solo envuelve trozos del texto: lo que se lee sigue siendo el cálculo tal cual.
   */
  function calcHTML(t, k) {
    t = String(t || '');
    const m = t.match(/^(.*?)(\svs\.?\s)(.*?)(:\s.*)?$/i);
    if (!m) return esc(t);
    let pre = m[1], mvs = '';
    const mv = calcMove(t);
    if (mv) { const i = pre.toLowerCase().lastIndexOf(mv.toLowerCase()); if (i >= 0) { mvs = pre.slice(i); pre = pre.slice(0, i); } }
    const a = k === 'off' ? 'cme' : 'cfoe', d = k === 'off' ? 'cfoe' : 'cme';
    return `<span class="${a}">${esc(pre)}</span>${mvs ? `<b class="cmvn">${esc(mvs)}</b>` : ''}${esc(m[2])}<span class="${d}">${esc(m[3])}</span>${m[4] ? `<span class="cres">${esc(m[4])}</span>` : ''}`;
  }
  /** Dónde sale un Pokémon en un cálculo: 'off' (ataca), 'def' (recibe) o null si no sale. */
  function calcWhere(t, m) {
    const mm = String(t || '').match(/^(.*?)\svs\.?\s(.*?)(?::\s|$)/i), re = m && m.species && nameRe(m.species);
    if (!mm || !re) return null;
    const a = re.test(mm[1]), d = re.test(mm[2]);
    return a && d ? calcSide(t, m.species, 'off', m) : a ? 'off' : d ? 'def' : null;
  }
  /**
   * Cálculos compartidos (0.35.8): los guardados en otro Pokémon tuyo en los que sale este con un set que cuadra
   * (p. ej. «32+ SpA Basculegion … vs. 2 HP / 0 SpD Pikachu», guardado en Basculegion, también es de tu Pikachu si es así).
   * No se copian: se enseñan aquí con el lado cambiado. [{ id, i, c, k, from }]
   */
  // El grupo (c.g) es del Pokémon en el que lo pusiste: en los demás sale el cálculo suelto (0.36.7).
  const sinGrupo = ({ g, ...c }) => c;
  function sharedCalcs(PC, m) {
    const id = monKey(m.species), out = [];
    for (const x of PC || []) {
      if ((x.side || 'me') !== 'me' || !(x.calcs || []).length) continue;
      const s = parseSet(x.text);
      if (!s || s.bad || monKey(s.species) === id) continue;
      (x.calcs || []).forEach((c, i) => { const k = calcWhere(c.t, m); if (k && calcFits(c, m, k)) out.push({ id: x.id, i, c: sinGrupo(c), k, from: s.species }); });
    }
    return out;
  }
  /**
   * «Buscar cálculos» (1.0.1): mira todos los cálculos de Mi PC (de cualquier set y regulación, también los de rivales) y
   * pone en cada set tuyo los que cuadran con él y aún no tiene. Devuelve { list (nueva), added, sets, by: { id: cuántos } }.
   */
  function findCalcs(PC) {
    const all = [], seenAll = new Set(), by = {};
    const base = s => monKey(s.species);
    for (const x of PC || []) {
      if (!(x.calcs || []).length) continue;
      const s = parseSet(x.text), sp = s && !s.bad ? base(s) : '';
      for (const c of x.calcs) { const key = `${sp}|${c.t}`; if (!seenAll.has(key)) { seenAll.add(key); all.push({ c, sp }); } }
    }
    let added = 0;
    const list = (PC || []).map(x => {
      if ((x.side || 'me') !== 'me') return x;
      const m = parseSet(x.text);
      if (!m || m.bad) return x;
      const me = base(m), have = new Set((x.calcs || []).map(c => c.t)), add = [];
      // Primero los de su misma especie (conservan el grupo); luego los de los demás, sueltos.
      for (const o of [...all.filter(y => y.sp === me), ...all.filter(y => y.sp !== me)]) {
        if (have.has(o.c.t)) continue;
        const k = calcWhere(o.c.t, m);
        if (!k || !calcFits(o.c, m, k)) continue;
        have.add(o.c.t);
        add.push({ ...(o.sp === me ? o.c : sinGrupo(o.c)), k });
      }
      if (!add.length) return x;
      added += add.length; by[x.id] = add.length;
      return { ...x, calcs: [...(x.calcs || []), ...add] };
    });
    return { list, added, sets: Object.keys(by).length, by };
  }
  /** Los cálculos que guardaste en Mi PC para un Pokémon tuyo, en ofensivos y defensivos (sin repetir), y sus notas. */
  function myCalcs(PC, species, m) {
    // Con el set (m), solo los cálculos que cuadran con él (0.35.7); hid = cuántos no.
    const id = monKey(species), out = { off: [], def: [], notes: [], g: {}, hid: 0 };
    for (const x of PC) {
      if ((x.side || 'me') !== 'me') continue;
      const s = parseSet(x.text);
      if (!s || s.bad || monKey(s.species) !== id) continue;
      if (x.notes && String(x.notes).trim()) out.notes.push(String(x.notes).trim());
      for (const c of x.calcs || []) { if (m && !calcFits(c, m)) { out.hid++; continue; } const k = calcRole(c, s.species, s), t = c.n ? `${c.n}: ${c.t}` : c.t; if (!out[k].includes(t)) out[k].push(t); if (c.g) out.g[t] = c.g; }
    }
    // Con el set, también los de otros Pokémon tuyos en los que sale este y cuadra (0.35.8).
    if (m) for (const o of sharedCalcs(PC, m)) { const t = o.c.n ? `${o.c.n}: ${o.c.t}` : o.c.t; if (!out.off.includes(t) && !out.def.includes(t)) out[o.k].push(t); }
    return out;
  }
  /**
   * Los cálculos guardados de un Pokémon tuyo (en una regulación) que nombran a alguno de los rivales (`foes`, especies base),
   * sin repetir: [{ c, foe, k }] en el orden de los rivales y primero los ofensivos. Para la calculadora de Jugar.
   */
  function calcsVs(PC, species, foes, reg, m) {
    const id = monKey(species), seen = new Set(), out = [];
    const rx = foes.map(f => [f, new RegExp(`(^|[^A-Za-z])${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^A-Za-z]|$)`, 'i')]);
    for (const x of PC || []) {
      if ((x.side || 'me') !== 'me' || (reg && regOf(x) !== reg)) continue;
      const s = parseSet(x.text);
      if (!s || s.bad || monKey(s.species) !== id) continue;
      for (const c of x.calcs || []) {
        if (seen.has(c.t) || (m && !calcFits(c, m))) continue;
        const hit = rx.find(([, r]) => r.test(c.t));
        if (!hit) continue;
        seen.add(c.t);
        out.push({ c, foe: hit[0], k: calcRole(c, s.species, s) });
      }
    }
    // Compartidos (0.35.8): guardados en otro Pokémon tuyo, en los que sale este con su set y alguno de los rivales.
    if (m) for (const o of sharedCalcs((PC || []).filter(x => !reg || regOf(x) === reg), m)) {
      if (seen.has(o.c.t)) continue;
      const hit = rx.find(([, r]) => r.test(o.c.t));
      if (!hit) continue;
      seen.add(o.c.t);
      out.push({ c: o.c, foe: hit[0], k: o.k });
    }
    return out.sort((a, b) => foes.indexOf(a.foe) - foes.indexOf(b.foe) || (a.k === b.k ? 0 : a.k === 'off' ? -1 : 1));
  }
  /* ---------- objetos: nombre en español, descripción, grupo e icono ---------- */
  const IDATA = Object.fromEntries((window.ITEMS_DATA || []).map(x => [toID(x.n), x]));
  const itemInfo = name => IDATA[toID(name)] || null;
  const ICAT = [['Damage', 'Daño'], ['Survival', 'Aguante'], ['Berry', 'Bayas'], ['Speed', 'Velocidad'], ['Field', 'Campo'], ['Utility', 'Utilidad'], ['Mega Stone', 'Megapiedras']];
  const isResistBerry = x => x.cat === 'Berry' && /super.?effective/i.test(x.d);
  const typeOfItem = x => { const m = x.d.match(/(\w+)-type (attacks|moves)/i); return m && TYPES_ES[m[1]] && x.cat !== 'Berry' ? m[1] : null; };
  const lang = () => ((typeof I18N !== 'undefined' && I18N.lang) === 'en' ? 'en' : 'es');
  function itemRow(x, pc) {
    const es = lang() === 'es';
    return `<button class="itrow" data-pickitem="${esc(x.n)}" title="${esc(es ? x.dEs : x.d)}">${x.img ? `<img src="${x.img}" alt="">` : '<i></i>'}<span><b>${esc(x.n)}${es && x.es && x.es !== x.n ? ` <small>· ${esc(x.es)}</small>` : ''}</b><small>${esc(es ? x.dEs : x.d)}</small></span>${pc != null ? `<em>${String(pc).replace('.', DEC())}%</em>` : ''}</button>`;
  }
  /** Panel para elegir objeto (dentro del editor). */
  function itemPanel(species, U, T, tab, q) {
    const all = (window.ITEMS_DATA || []).slice();
    const megaFor = species ? all.filter(x => x.mega && toID(baseSpecies(x.mega)) === toID(baseSpecies(species))) : [];
    let body = '';
    const ql = (q || '').toLowerCase();
    const match = x => !ql || `${x.n} ${x.es} ${x.d} ${x.dEs}`.toLowerCase().includes(ql);
    if (ql) body = all.filter(match).slice(0, 60).map(x => itemRow(x)).join('') || '<p class="note">Sin resultados.</p>';
    else if (tab === 'top') {
      const t = species ? tourOf(T, species) : null, u = species ? usageOf(U, species) : null;
      const seen = new Set();
      const rows = [];
      for (const [k, pc] of (t ? t.items : [])) { const x = itemInfo(k); if (x && !seen.has(x.n)) { seen.add(x.n); rows.push(itemRow(x, pc)); } }
      const tourRows = rows.length;
      for (const [k, pc] of (u ? u.items : [])) { const x = itemInfo(nameOf('items', k)); if (x && !seen.has(x.n)) { seen.add(x.n); rows.push(itemRow(x, pc)); } }
      for (const x of megaFor) if (!seen.has(x.n)) rows.push(itemRow(x));
      body = rows.length ? `${tourRows ? '<div class="itsec">En torneos</div>' : ''}${rows.slice(0, tourRows).join('')}${rows.length > tourRows ? '<div class="itsec">Más usados y su megapiedra</div>' : ''}${rows.slice(tourRows).join('')}` : '<p class="note">Elige antes un Pokémon para ver sus objetos más usados.</p>';
    } else if (tab === 'group') body = ICAT.map(([c, l]) => { const xs = all.filter(x => x.cat === c && (c !== 'Mega Stone' || !species || megaFor.includes(x))); return xs.length ? `<div class="itsec">${l}</div>${xs.map(x => itemRow(x)).join('')}` : ''; }).join('');
    else if (tab === 'resist') body = all.filter(isResistBerry).map(x => itemRow(x)).join('');
    else if (tab === 'type') body = TYPES.map(ty => { const xs = all.filter(x => typeOfItem(x) === ty); return xs.length ? `<div class="itsec">${typeBadge(ty)}</div>${xs.map(x => itemRow(x)).join('')}` : ''; }).join('');
    return `<div class="itpanel"><div class="row-btns" style="margin-top:0"><div class="seg">${[['top', 'Más usados'], ['group', 'Por grupo'], ['resist', 'Bayas de resistencia'], ['type', 'Por tipo']].map(([k, l]) => `<button data-ittab="${k}" aria-pressed="${tab === k && !ql}">${l}</button>`).join('')}</div>
      <input type="search" id="itQ" placeholder="Buscar objeto…" value="${esc(q || '')}" style="flex:1"><button class="btn sm" data-pickitem="">Sin objeto</button></div>
      <div class="itlist">${body}</div></div>`;
  }

  /**
   * Elegir movimiento, como en el teambuilder de Showdown: sin buscar, los más llevados por ese Pokémon (torneos y
   * Smogon); buscando, todos. Cada fila: tipo, nombre, categoría, potencia, prioridad y % de uso. Filas con data-pickmove.
   */
  /* ---------- Macar Dex (se renueva cada día; la Dex se actualiza los lunes) ---------- */
  let dexP = null, DEXD = null;
  function dex(force) {
    if (!dexP || force) dexP = api.dex(!!force).then(r => { DEXD = r && r.ok ? r : null; SET_CACHE.clear(); DEX_USE.clear(); return DEXD; }).catch(() => null);
    return dexP;
  }
  dex();
  // Con la app abierta varios días, también le llegan los datos del lunes.
  setInterval(() => { api.dex(false).then(r => { if (r && r.ok && (!DEXD || r.t !== DEXD.t)) { DEXD = r; SET_CACHE.clear(); DEX_USE.clear(); dexP = Promise.resolve(r); } }).catch(() => {}); }, 2 * 3600 * 1000);
  const dexKeys = species => { const k = toID(species); return [k, k.replace(/mega[xyz]?$/, ''), toID(baseSpecies(species))]; };
  const dexOf = (table, species) => { if (!DEXD || !DEXD[table]) return null; for (const k of dexKeys(species)) if (DEXD[table][k]) return DEXD[table][k]; return null; };
  /** Movimientos que puede aprender (de la Macar Dex), o null si no se sabe. */
  const learnOf = species => dexOf('learn', species);
  /** Datos de un movimiento en la Macar Dex: tipo, categoría, potencia, precisión, PP y qué hace (en el idioma de la app). */
  function moveInfo(name) {
    const d = DEXD && DEXD.moves ? DEXD.moves[toID(name)] : null;
    if (!d) return null;
    const es = lang() === 'es' && DEXD.es && DEXD.es.md ? DEXD.es.md[d.n] : null;
    return { ...d, desc: es || d.d };
  }
  /** Un movimiento en dos líneas: tipo, categoría, potencia, precisión y prioridad, y lo que hace. */
  function moveTip(mv) {
    const en = typeof I18N !== 'undefined' && I18N.lang === 'en';
    const d = moveOf(mv) || {}, x = moveInfo(mv), cat = en ? d.category || '' : { Physical: 'Físico', Special: 'Especial', Status: 'Estado' }[d.category] || '';
    const acc = d.accuracy === true || d.accuracy == null ? '' : `${d.accuracy}%`;
    const head = [mv, d.type, cat, d.basePower ? `${d.basePower} BP` : '', acc, d.priority ? `${en ? 'priority' : 'prioridad'} ${d.priority > 0 ? '+' : ''}${d.priority}` : ''].filter(Boolean).join(' · ');
    return x && x.desc ? `${head}
${x.desc}` : head;
  }
  /** Qué hace una habilidad (Macar Dex; en español si la app está en español). */
  function abilityDesc(name) {
    if (!DEXD || !name) return '';
    const n = nameOf('abilities', name);
    const es = lang() === 'es' && DEXD.es && DEXD.es.ad ? DEXD.es.ad[n] : '';
    return es || (DEXD.abd && DEXD.abd[n]) || '';
  }
  /** Set de la Macar Dex: habilidad y movimientos de Smogon del mes, objeto y reparto más usados. */
  function dexSet(species) {
    const st = dexOf('sets', species), cs = dexOf('csets', species);
    if (!st && !cs) return null;
    const m = blankMon(species);
    if (st && st.a && st.a[0]) m.ability = nameOf('abilities', st.a[0][0]);
    if (st && st.m) m.moves = [...st.m.slice(0, 4).map(x => nameOf('moves', x[0])), '', '', '', ''].slice(0, 4);
    if (cs && cs.i && cs.i[0]) m.item = nameOf('items', cs.i[0][0]);
    if (cs && cs.s && cs.s[0]) { m.nature = NAT[cs.s[0][0]] ? cs.s[0][0] : m.nature; m.sp = cs.s[0][1].map(x => Math.min(SP_MAX, +x || 0)); }
    else { const p = spreadChoices(null, species)[0]; if (p) { m.sp = p.sp; m.nature = cs && cs.nat && cs.nat[0] && NAT[cs.nat[0][0]] ? cs.nat[0][0] : p.nature; } } // sin repartos: plantilla
    m.src = 'dex';
    return m;
  }

  const CAT = { Physical: 'Físico', Special: 'Especial', Status: 'Estado' };
  /** now: el movimiento que vas a cambiar; se queda fijo arriba con lo que hace, y debajo los que lo pueden sustituir. */
  function movePanel(species, U, T, q, current = [], now) {
    const ql = (q || '').trim().toLowerCase();
    const learn = species ? learnOf(species) : null;
    const pool = learn ? learn.map(k => (DEXD.moves[k] ? DEXD.moves[k].n : null)).filter(Boolean) : MOVES;
    const row = (name, pc) => {
      const d = moveOf(name) || {}, x = moveInfo(name);
      const acc = x ? (x.a ? `${x.a}%` : '—') : '';
      return `<button class="mvrow${current.includes(name) ? ' has' : ''}" data-pickmove="${esc(name)}" title="${esc(x ? x.desc : '')}">${d.type ? typeBadge(d.type) : '<span></span>'}<b>${catIcon(d.category)}${esc(name)}</b><span class="mvcat ${toID(d.category || '')}">${esc(CAT[d.category] || '')}</span><span class="mvbp">${d.basePower || '—'}</span><span class="mvbp">${acc}</span><span class="mvpr">${d.priority ? `${d.priority > 0 ? '+' : ''}${d.priority}` : ''}</span><em>${pc != null ? `${String(pc).replace('.', DEC())}%` : ''}</em><small class="mvdesc nolang">${esc(x ? x.desc : '')}</small></button>`;
    };
    const seen = new Set(), top = [];
    const add = (k, pc) => { const n = nameOf('moves', k); if (n && !seen.has(n)) { seen.add(n); top.push([n, pc]); } };
    if (species) {
      const ds = dexOf('sets', species), t = tourOf(T, species), u = usageOf(U, species);
      for (const [k, pc] of (ds && ds.m) || []) add(k, pc);
      for (const [k, pc] of (t ? t.moves : [])) add(k, pc);
      for (const [k, pc] of (u ? u.moves : [])) add(k, pc);
    }
    let body;
    if (ql) {
      const hits = pool.filter(n => n.toLowerCase().includes(ql) || toID(n).includes(toID(ql)));
      body = hits.slice(0, 120).map(n => row(n, (top.find(x => x[0] === n) || [])[1])).join('') || `<p class="note">Sin resultados${learn ? ' entre los movimientos que aprende' : ''}.</p>`;
    } else {
      const rest = pool.filter(n => !seen.has(n)).sort();
      body = `${top.length ? `<div class="itsec">Los que más lleva ${esc(species)}</div>${top.map(([n, pc]) => row(n, pc)).join('')}` : ''}
        ${learn ? `<div class="itsec">Todos los que aprende (${rest.length})</div>${rest.map(n => row(n)).join('')}` : '<p class="note">Escribe arriba para buscar entre todos los movimientos.</p>'}`;
    }
    const nd = now && moveOf(now), nx = now && moveInfo(now);
    const nowBox = now !== undefined ? `<div class="mvnow"><span class="mvnowl">Ahora</span>${now ? `<div class="mvnowt">${nd ? typeBadge(nd.type) : ''}<b class="nolang">${esc(now)}</b><span class="mvcat ${toID((nd && nd.category) || '')}">${esc(CAT[nd && nd.category] || '')}</span><span>${nd && nd.basePower ? `Pot. ${nd.basePower}` : ''}</span><span>${nx && nx.a ? `Prec. ${nx.a}%` : ''}</span></div><p class="nolang">${esc(nx ? nx.desc : '')}</p>` : '<p class="note">Hueco vacío: elige uno abajo.</p>'}</div>` : '';
    return `<div class="mvpanel${now !== undefined ? ' withnow' : ''}">${nowBox}<div class="row-btns" style="margin-top:0"><input type="search" id="mvQ" placeholder="Buscar movimiento…" value="${esc(q || '')}" style="flex:1" autocomplete="off"><button class="btn sm" data-pickmove="">Sin movimiento</button><button class="btn sm" data-mvclose="1">Cerrar</button></div>
      <div class="mvhead"><span>Tipo</span><span>Movimiento</span><span>Cat.</span><span>Pot.</span><span>Prec.</span><span>Prio.</span><span>Uso</span></div>
      <div class="mvplist">${body}</div></div>`;
  }

  /* ---------- editor de un Pokémon ---------- */
  function datalists() {
    if ($('#dlSpecies')) return;
    const dl = (id, list) => `<datalist id="${id}">${list.map(x => `<option value="${esc(x)}">`).join('')}</datalist>`;
    document.body.insertAdjacentHTML('beforeend', dl('dlSpecies', SPECIES) + dl('dlMoves', MOVES) + dl('dlItems', ITEMS));
  }
  function statTiles(m) {
    try {
      const st = stats(m);
      return STATS.map((s, i) => `<span class="${natMult(m.nature, s) > 1 ? 'up' : natMult(m.nature, s) < 1 ? 'dn' : ''}"><small>${SL[s]}</small><b>${st[s]}</b><i style="width:${Math.min(100, (m.sp[i] / SP_MAX) * 100)}%"></i></span>`).join('');
    } catch (e) { return ''; }
  }
  /**
   * Abre el editor. opts: { title, set, side ('me'|'foe'), usage (datos de uso), live (muestra PS/estado),
   *   onSave(set), onDelete(), deleteLabel }
   */
  async function openEditor(opts) {
    datalists();
    const m = clone(opts.set || blankMon(''));
    m.boosts = m.boosts || {};
    if (m.hp == null) m.hp = 100;
    const side = opts.side || 'me';
    const U = opts.usage === undefined ? await usage() : opts.usage;
    const T = await tour();
    await dex();
    const PC = await pcReg();
    const box = $('#modalBox');
    let msg = '', itOpen = false, itTab = 'top', itQ = '';
    // Lo que ya lleva el set sale en verde; pulsarlo otra vez lo quita.
    const isOn = (attr, v) => (attr === 'umove' ? m.moves.includes(v) : attr === 'uitem' ? m.item === v : attr === 'uab' ? m.ability === v : attr === 'unat' ? m.nature === v : false);
    const draw = () => {
      const tot = m.sp.reduce((a, b) => a + b, 0);
      const u = m.species ? usageOf(U, m.species) : null;
      const mine = PC.filter(x => !m.species || toID(baseSpecies((parseSet(x.text) || {}).species || '')) === toID(baseSpecies(m.species)));
      box.innerHTML = `<button class="btn x" id="mClose">Cerrar</button>
        <h2>${esc(opts.title || (m.species ? `Editar ${m.species}` : 'Añadir Pokémon'))} <span class="note">${side === 'me' ? 'tuyo' : 'rival'}</span></h2>
        <div class="edtop">${m.species ? spr(m.species) : ''}<div class="edtypes">${m.species ? typesOf(m.species).map(typeBadge).join('') : ''}</div></div>
        <div class="ed">
          <label class="field">Pokémon<input list="dlSpecies" id="eSp" value="${esc(m.species)}" autocomplete="off" placeholder="Nombre en inglés: Garchomp…"></label>
          <label class="field">Mote<input id="eNick" value="${esc(m.nick || '')}" autocomplete="off"></label>
          <label class="field">Objeto<span class="itfield">${m.item && itemInfo(m.item) && itemInfo(m.item).img ? `<img src="${itemInfo(m.item).img}" alt="">` : ''}<input list="dlItems" id="eIt" value="${esc(m.item)}" autocomplete="off" placeholder="Sin objeto"><button class="btn sm" data-itopen="1" title="Elige el objeto">Elegir</button></span></label>
          <label class="field">Habilidad<select id="eAb">${[...new Set([m.ability, ...abilitiesOf(m.species)].filter(Boolean))].map(a => `<option${a === m.ability ? ' selected' : ''}>${esc(a)}</option>`).join('')}</select></label>
          <label class="field">Naturaleza<select id="eNat">${NATURES.map(n => `<option value="${n.name}"${n.name === m.nature ? ' selected' : ''}>${esc(natLabel(n.name))}</option>`).join('')}</select></label>
        </div>
        ${itOpen ? itemPanel(m.species, U, T, itTab, itQ) : (m.item && itemInfo(m.item) ? `<p class="note itdesc">${esc(lang() === 'es' ? itemInfo(m.item).dEs : itemInfo(m.item).d)}</p>` : '')}
        <div class="edused">${u ? `<div class="flabel" style="margin-top:14px">Más usados <span class="note nolang">· ${esc(usageSrc(U, u))}</span> <span class="note">· pulsa para ponerlo; en verde, lo que ya lleva (pulsa otra vez para quitarlo)</span></div><div class="uset">
          <div><small>Repartos</small>${spreadChoices(U, m.species).map((s, i) => `<button class="chipbtn${s.nature === m.nature && s.sp.every((v, j) => Math.min(SP_MAX, v || 0) === m.sp[j]) ? ' on' : ''}" data-spread="${i}" title="Pulsa para ponerlo; si está en verde, para quitarlo">${s.lbl ? `<span>${s.lbl}</span> · ` : ''}<span class="nolang">${esc(s.nature)} ${s.sp.join('/')}</span>${s.pc == null ? '' : ` <em>${String(s.pc).replace('.', DEC())}%</em>`}</button>`).join('')}</div>
          <div><small>Objetos</small>${u.items.map(([k, pc]) => `<button class="chipbtn${isOn('uitem', nameOf('items', k)) ? ' on' : ''}" data-uitem="${esc(nameOf('items', k))}">${esc(nameOf('items', k))} <em>${String(pc).replace('.', DEC())}%</em></button>`).join('')}</div>
          <div><small>Habilidades</small>${u.abilities.map(([k, pc]) => `<button class="chipbtn${isOn('uab', nameOf('abilities', k)) ? ' on' : ''}" data-uab="${esc(nameOf('abilities', k))}">${esc(nameOf('abilities', k))} <em>${String(pc).replace('.', DEC())}%</em></button>`).join('')}</div>
          <div><small>Movimientos</small>${u.moves.map(([k, pc]) => `<button class="chipbtn${m.moves.includes(nameOf('moves', k)) ? ' on' : ''}" data-umove="${esc(nameOf('moves', k))}">${esc(nameOf('moves', k))} <em>${String(pc).replace('.', DEC())}%</em></button>`).join('')}</div></div>` : ''}</div>
        ${m.species && tourOf(T, m.species) ? (() => { const t = tourOf(T, m.species); const ch = (arr, attr, table) => arr.map(([k, pc]) => `<button class="chipbtn${isOn(attr, table ? nameOf(table, k) : k) ? ' on' : ''}" data-${attr}="${esc(table ? nameOf(table, k) : k)}">${esc(table ? nameOf(table, k) : k)} <em>${String(pc).replace('.', DEC())}%</em></button>`).join(''); return `<div class="flabel" style="margin-top:14px">Más llevados en torneos <span class="note">· ${t.n} equipos de los últimos ${T.days} días (Limitless) · pulsa para ponerlo</span></div><div class="uset tourset">
          <div><small>Objetos</small>${ch(t.items, 'uitem', 'items')}</div>
          <div><small>Habilidades</small>${ch(t.abilities, 'uab', 'abilities')}</div>
          <div><small>Naturalezas</small>${ch(t.natures, 'unat', null)}</div>
          <div><small>Movimientos</small>${ch(t.moves, 'umove', 'moves')}</div>
          <div><button class="btn sm" data-tourset="1">Poner el set de torneo entero</button></div></div>`; })() : ''}
        <div class="flabel" style="margin-top:12px">Puntos (SP) · <span class="${tot > SP_TOTAL ? 'errmsg' : ''}">${tot}/${SP_TOTAL}</span> · máximo ${SP_MAX} por característica</div>
        <div class="sps">${STATS.map((s, i) => `<label><small>${SL[s]}</small><input type="number" min="0" max="${SP_MAX}" value="${m.sp[i]}" data-sp="${i}"></label>`).join('')}<button class="btn sm" id="eSp0">A 0</button></div>
        <div class="statl">${m.species ? statTiles(m) : ''}</div>
        <div class="flabel" style="margin-top:12px">Movimientos <span class="note">· × quita uno; pulsa abajo uno de los más usados para ponerlo en el primer hueco (otra vez, para quitarlo)</span></div>
        <div class="ed mvs">${m.moves.map((x, i) => `<span class="emv"><input list="dlMoves" data-mv="${i}" value="${esc(x)}" autocomplete="off" placeholder="Movimiento ${i + 1}">${x ? `<button class="btn sm ibtn" data-mvx="${i}" title="Quitar este movimiento">×</button>` : ''}</span>`).join('')}</div>
        ${opts.live ? `<div class="ed" style="margin-top:12px">
          <label class="field">Estado<select id="eSt">${STATUS.map(([k, l]) => `<option value="${k}"${k === m.status ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
          <label class="field">PS (%)<input type="number" id="eHp" min="0" max="100" value="${Math.round(m.hp)}"></label></div>` : ''}
        ${mine.length ? `<div class="flabel" style="margin-top:14px">En Mi PC</div><div class="pcpick">${mine.slice(0, 30).map(x => { const s = parseSet(x.text) || {}; return `<button class="chipbtn" data-pc="${esc(x.id)}" title="${esc(x.notes || '')}">${s.species ? spr(s.species, 'xs') : ''}${esc(x.name || s.species || '')}</button>`; }).join('')}</div>` : ''}
        <details class="pastebox"><summary>Pegar o copiar el set (formato Showdown)</summary>
          <textarea id="ePaste" rows="5" placeholder="Pega aquí un Pokémon exportado de Showdown">${esc(m.species ? exportSet(m) : '')}</textarea>
          <div class="row-btns"><button class="btn sm" id="ePasteGo">Usar el texto</button><button class="btn sm" id="eCopy">Copiar</button></div></details>
        <div class="row-btns"><button class="btn" id="ePC">Guardar en Mi PC</button><span class="pcname hide" id="ePCRow"><input id="ePCName" placeholder="Nombre en Mi PC (opcional)" value="${esc(m.nick || '')}"><button class="btn sm primary" id="ePCOk">Guardar</button></span><span class="note" id="eMsg">${esc(msg)}</span>
          <span style="flex:1"></span>${opts.onDelete ? `<button class="btn danger" id="eDel">${esc(opts.deleteLabel || 'Quitar')}</button>` : ''}<button class="btn primary" id="eOk">Guardar</button></div>`;
      $('#mClose').onclick = closeModal;
    };
    const readForm = () => {
      const sp = calcSpecies($('#eSp').value.trim());
      if (sp && sp !== m.species) {
        const prev = m.species;
        m.species = sp;
        if (!prev) {
          const d = (side === 'foe' && (tourSet(T, U, sp) || usageSet(U, sp))) || blankMon(sp);
          Object.assign(m, { ...d, hp: m.hp, status: m.status, boosts: m.boosts, nick: m.nick });
          return;
        }
        const ab = abilitiesOf(sp); if (!ab.includes(m.ability)) m.ability = ab[0] || '';
      }
      m.nick = $('#eNick').value.trim();
      m.item = $('#eIt').value.trim() ? nameOf('items', $('#eIt').value.trim()) : '';
      if ($('#eAb') && $('#eAb').value) m.ability = $('#eAb').value;
      m.nature = $('#eNat').value;
      $$('[data-sp]', box).forEach(x => { m.sp[+x.dataset.sp] = Math.max(0, Math.min(SP_MAX, Math.round(+x.value || 0))); });
      $$('[data-mv]', box).forEach(x => { m.moves[+x.dataset.mv] = x.value.trim() ? nameOf('moves', x.value.trim()) : ''; });
      if ($('#eSt')) m.status = $('#eSt').value;
      if ($('#eHp')) m.hp = Math.max(0, Math.min(100, +$('#eHp').value || 0));
    };
    const redraw = () => { const f = document.activeElement && document.activeElement.id; draw(); if (f && $(`#${f}`)) $(`#${f}`).focus(); };
    draw();
    box.onchange = e => { if (e.target.id === 'ePaste' || e.target.id === 'itQ') return; readForm(); redraw(); };
    box.oninput = e => { if (e.target.id !== 'itQ') return; itQ = e.target.value; const pos = e.target.selectionStart; readForm(); draw(); const i = $('#itQ'); i.focus(); i.setSelectionRange(pos, pos); };
    box.onclick = async e => {
      const t = e.target.closest('button');
      if (!t) return;
      const u = usageOf(U, m.species);
      if (t.dataset.itopen) { readForm(); itOpen = !itOpen; itQ = ''; draw(); return; }
      if (t.dataset.ittab) { readForm(); itTab = t.dataset.ittab; itQ = ''; draw(); return; }
      if (t.dataset.pickitem != null) { readForm(); m.item = t.dataset.pickitem; itOpen = false; draw(); return; }
      if (t.dataset.spread != null) { readForm(); if (t.classList.contains('on')) { m.sp = [0, 0, 0, 0, 0, 0]; m.nature = 'Hardy'; } else { const s = spreadChoices(U, m.species)[+t.dataset.spread]; m.nature = NAT[s.nature] ? s.nature : m.nature; m.sp = s.sp.map(x => Math.min(SP_MAX, x || 0)); } draw(); }
      else if (t.dataset.uitem != null) { readForm(); m.item = m.item === t.dataset.uitem ? '' : t.dataset.uitem; draw(); }
      else if (t.dataset.uab != null) { readForm(); if (m.ability !== t.dataset.uab) m.ability = t.dataset.uab; else { const o = abilitiesOf(m.species).find(a => a !== m.ability); if (o) m.ability = o; } draw(); }
      else if (t.dataset.unat != null) { readForm(); if (NAT[t.dataset.unat]) m.nature = m.nature === t.dataset.unat ? 'Hardy' : t.dataset.unat; draw(); }
      else if (t.dataset.tourset != null) { readForm(); const s = tourSet(T, U, m.species); if (s) Object.assign(m, { item: s.item, ability: s.ability, nature: s.nature, moves: s.moves, sp: s.sp }); draw(); }
      else if (t.dataset.umove != null) {
        // Ya lo lleva: se quita. Si no, va al primer hueco libre; con los 4 puestos, primero quita uno con ×.
        readForm();
        const v = t.dataset.umove, k = m.moves.indexOf(v);
        if (k >= 0) { m.moves[k] = ''; msg = ''; }
        else { const i = m.moves.indexOf(''); if (i >= 0) { m.moves[i] = v; msg = ''; } else msg = 'Ya lleva 4 movimientos: quita uno con × para poner este.'; }
        draw();
      }
      else if (t.dataset.mvx != null) { readForm(); m.moves[+t.dataset.mvx] = ''; msg = ''; draw(); }
      else if (t.dataset.pc != null) { const x = PC.find(y => y.id === t.dataset.pc); const s = x && parseSet(x.text); if (s && !s.bad) { Object.assign(m, s, { hp: m.hp, status: m.status, boosts: m.boosts, src: 'pc' }); msg = `Cargado de Mi PC: ${x.name || s.species}`; draw(); } }
      else if (t.id === 'eSp0') { readForm(); m.sp = [0, 0, 0, 0, 0, 0]; draw(); }
      else if (t.id === 'ePasteGo') {
        const r = parseSet($('#ePaste').value);
        if (!r || r.bad) { $('#eMsg').textContent = r && r.bad ? `No conozco: ${r.bad}` : 'Pega un Pokémon en formato Showdown.'; return; }
        Object.assign(m, r, { hp: m.hp, status: m.status, boosts: m.boosts }); msg = ''; draw();
      } else if (t.id === 'eCopy') { readForm(); navigator.clipboard.writeText(exportSet(m)).then(() => { $('#eMsg').textContent = 'Copiado.'; }).catch(() => { $('#eMsg').textContent = 'No se pudo copiar.'; }); }
      else if (t.id === 'ePC') { $('#ePCRow').classList.remove('hide'); $('#ePCName').focus(); }
      else if (t.id === 'ePCOk') {
        readForm();
        if (!m.species) { $('#eMsg').textContent = 'Elige un Pokémon.'; return; }
        const name = $('#ePCName') ? $('#ePCName').value.trim() : '';
        const r = await pcAdd(cleanSet(m), { name, side });
        draw();
        $('#eMsg').textContent = r.ok ? 'Guardado en Mi PC.' : r.why;
        if (r.ok) PC.unshift(r.item);
      } else if (t.id === 'eDel') { closeModal(); opts.onDelete(); }
      else if (t.id === 'eOk') {
        readForm();
        if (!m.species) { $('#eMsg').textContent = 'Elige un Pokémon.'; return; }
        closeModal();
        opts.onSave(m);
      }
    };
    $('#modal').classList.remove('hide');
    $('#modal').dataset.sticky = '1'; // solo se cierra con Cerrar, Guardar o Quitar
    $('#modalBox').scrollTop = 0;
    if (!m.species) $('#eSp').focus();
  }

  /* ---------- ficha de un Pokémon (Pokédex) ---------- */
  async function openInfo(species) {
    const [U, T] = await Promise.all([usage(), tour()]);
    const box = $('#modalBox');
    box.onclick = box.onchange = box.oninput = null;
    let cur = calcSpecies(species) || SPECIES[0], q = '';
    const draw = () => {
      const s = spOf(cur), b = s.baseStats, tot = STATS.reduce((a, k) => a + b[k], 0);
      const types = s.types;
      const eff = TYPES.map(t => ({ t, e: effectiveness(t, types) })).filter(x => x.e !== 1).sort((a, z) => z.e - a.e);
      const speedAt = (sp, mult) => Math.floor((b.spe + 20 + sp) * mult);
      const t = tourOf(T, cur), u = usageOf(U, cur);
      const list = q ? SPECIES.filter(n => n.toLowerCase().includes(q)).slice(0, 40) : [];
      const chips = (arr, table) => arr.slice(0, 6).map(([k, pc]) => `<span class="chipbtn">${esc(table ? nameOf(table, k) : k)} <em>${String(pc).replace('.', DEC())}%</em></span>`).join('');
      box.innerHTML = `<button class="btn x" id="mClose">Cerrar</button><h2>Info Pokémon</h2>
        <div class="row-btns"><input type="search" id="dxQ" list="dlSpecies" placeholder="Buscar por nombre…" value="${esc(q)}" style="flex:1"></div>
        ${list.length ? `<div class="dxlist">${list.map(n => `<button class="chipbtn" data-dx="${esc(n)}">${spr(n, 'xs')}${esc(n)}</button>`).join('')}</div>` : ''}
        <div class="dxhead">${spr(cur, 'big')}<div><b>${esc(cur)}</b><span class="note">${s.weightkg} kg</span><div class="edtypes">${types.map(typeBadge).join('')}</div>
          <p class="note" style="margin-top:4px">Habilidades: ${abilitiesOf(cur).map(esc).join(' · ')}</p></div></div>
        <div class="dxstats">${STATS.map(k => `<div><small>${SL[k]}</small><b>${b[k]}</b><i><i style="width:${Math.min(100, (b[k] / 200) * 100)}%" class="${b[k] >= 110 ? 'hi' : b[k] < 60 ? 'lo' : ''}"></i></i></div>`).join('')}<div><small>Total</small><b>${tot}</b></div></div>
        <div class="grid" style="margin-top:10px">
          <div class="card"><h2>Tipos contra él</h2>${eff.map(x => `<span class="dxeff">${typeBadge(x.t)}<b class="${x.e > 1 ? 'badc' : 'okc'}">×${String(x.e).replace('.', DEC())}</b></span>`).join('') || '<p class="note">Todo le hace daño normal.</p>'}</div>
          <div class="card"><h2>Velocidad a nivel 50</h2><table class="lb"><tr><td>Sin puntos, naturaleza que la baja</td><td><b>${speedAt(0, 0.9)}</b></td></tr><tr><td>Sin puntos</td><td><b>${speedAt(0, 1)}</b></td></tr><tr><td>32 SP</td><td><b>${speedAt(32, 1)}</b></td></tr><tr><td>32 SP y naturaleza que la sube</td><td><b>${speedAt(32, 1.1)}</b></td></tr><tr><td>Máxima con Tailwind</td><td><b>${speedAt(32, 1.1) * 2}</b></td></tr><tr><td>Máxima con Pañuelo</td><td><b>${Math.floor(speedAt(32, 1.1) * 1.5)}</b></td></tr></table></div>
          ${t ? `<div class="card"><h2>En torneos</h2><p class="note">${String(t.usage).replace('.', DEC())}% de los equipos · ${t.n} equipos</p><div class="uset"><div><small>Objetos</small>${chips(t.items, 'items')}</div><div><small>Naturalezas</small>${chips(t.natures)}</div><div><small>Movimientos</small>${chips(t.moves, 'moves')}</div><div><small>Suele ir con</small>${chips(t.mates.map(([k, v]) => [calcSpecies(k) || k, v]))}</div></div></div>` : ''}
          ${u ? `<div class="card"><h2>Más usados</h2><p class="note nolang">${esc(usageSrc(U, u))}</p><div class="uset"><div><small>Repartos</small>${u.spreads.slice(0, 3).map(sp => `<span class="chipbtn">${esc(sp.nature)} ${sp.sp.join('/')} <em>${String(sp.pc).replace('.', DEC())}%</em></span>`).join('')}</div><div><small>Habilidades</small>${chips(u.abilities, 'abilities')}</div></div></div>` : ''}
        </div>`;
      $('#mClose').onclick = closeModal;
    };
    datalists();
    draw();
    box.oninput = e => { if (e.target.id === 'dxQ') { q = e.target.value.trim().toLowerCase(); const exact = calcSpecies(e.target.value.trim()); if (exact && spOf(e.target.value.trim())) { cur = exact; q = ''; } const pos = e.target.selectionStart; draw(); const i = $('#dxQ'); i.focus(); try { i.setSelectionRange(pos, pos); } catch (err) { /* nada */ } } };
    box.onclick = e => { const b = e.target.closest('[data-dx]'); if (b) { cur = b.dataset.dx; q = ''; draw(); } };
    $('#modal').classList.remove('hide');
  }

  return {
    megaAbility, openInfo, itemInfo, calcRole, myCalcs, calcsVs, calcSide, calcHas, calcSets, koChance, calcBand, calcBands, calcMove, calcFoe, calcKO, calcDeco, calcLine, spreadOf, spreadScore, parseCalcBlock, calcHTML, groupHead, bandHead,
    G, toID, STATS, SL, PS_STAT, SP_MAX, SP_TOTAL, STATUS, WEATHERS, TERRAINS, SIDE_FX, TYPES, TYPES_ES,
    NATURES, NAT, SPECIES, MOVES, ITEMS, spOf, moveOf, nameOf, natLabel, natMult, setNature, usageSrc, moveTip, abilitiesOf, topAbility, archetypeOf, ARCHETYPES, abilityDesc, typesOf, effectiveness,
    calcSpecies, baseSpecies, blankMon, clone, cleanSet, parseSet, parseTeam, exportSet, exportTeam, stats, solveSP,
    blankSide, blankField, mkPoke, mkField, damage, areaOf, speed, autoField, megaOf,
    pct, koClass, koEs, bar, typeDot, typeBadge, typeShort, moveTile, catIcon, calcFits, spreadChoices, monNote, sharedCalcs, findCalcs, monKey, calcWhere, sheetCard, statBlock, spLine,
    usage, usageOf, usageSet, usageRank, tour, tourOf, tourSet, tourRank, spreadFor, unpackSheet, spreadGuess, sheetSet,
    teams, teamById, saveTeam, removeTeam, myTeam, pcList, pcAdd,
    REG_OLD, regId, regOf, regCur, planRegNow, planRegFor, fmtOfPlan, regView, setRegView, inReg, regTarget, regName, regs, regSel, teamsReg, pcReg, copyTeamToReg, copyBoxToReg,
    openEditor, datalists, itemPanel, movePanel, dex, dexSet, moveInfo, learnOf
  };
})();
