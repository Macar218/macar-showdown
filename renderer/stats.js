/* Macar Showdown · estadísticas a partir de los resúmenes de partida. Sirve en la interfaz y en Node (tests). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Stats = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const toID = s => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '');
  /** Nombre sin la forma («Ninetales-Alola» → «Ninetales»); en Porygon-Z y Kommo-o el guion es del nombre. */
  const baseName = n => { const s = String(n == null ? '' : n), m = s.match(/^(porygon-z|kommo-o)\b/i); return m ? m[0] : s.split('-')[0]; };
  const DAY = 864e5;
  // Regulación de una partida: su formato sin «bo3». Las que no lo dicen, de la Reg M-C (como los equipos de antes de la 0.29).
  const REG_OLD = 'gen9championsvgc2026regmc';
  const regOfMatch = s => toID(s && s.formatId).replace(/bo\d+$/, '') || REG_OLD;
  const mine = s => (s.me ? s[s.me] : null);
  const userOf = s => toID(mine(s) && mine(s).name);
  const theirs = s => (s.opp ? s[s.opp] : null);
  const leadKey = arr => (arr || []).slice(0, 2).slice().sort().join(' + ');

  /** Solo cuentan las partidas en las que sé quién soy y que han terminado. */
  const usable = ms => ms.filter(s => s.me && s.result);

  /** Un filtro puede tener una opción o varias (lista). */
  const fList = v => (Array.isArray(v) ? v.filter(Boolean) : v ? [v] : []);
  const liveOk = (s, k) => tagsOf(s.notes).some(t => t.k === k && t.turn != null);
  const markOk = (s, m) => { const mk = s.mark || {}; return m === 'ltolook' ? liveOk(s, 'tolook') : m === 'lbplay' ? liveOk(s, 'bplay') : m === 'lgplay' ? liveOk(s, 'gplay') : m === 'noan' ? !mk.a : m === 'notes' ? !!String(s.notes || '').trim() : m === 'analyze' ? mk.a === true : m === 'analyzed' ? mk.a === 'done' : m === 'none' ? !(mk.r || mk.a) : mk.r === m; };
  function filter(ms, f = {}) {
    const now = Date.now();
    const anyOf = (v, ok) => { const l = fList(v); return !l.length || l.some(ok); };
    const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
    return usable(ms).filter(s => {
      if (f.result && f.result !== 'all' && s.result !== f.result) return false;
      if (f.days === 1 && s.endedAt < midnight.getTime()) return false;
      if (f.days > 1 && s.endedAt < now - f.days * DAY) return false;
      if (f.format && s.formatId !== f.format) return false;
      if (f.reg && f.reg !== 'all' && regOfMatch(s) !== f.reg) return false;
      if (f.user && f.user !== 'all' && userOf(s) !== f.user) return false;
      if (f.ids && !f.ids.has(s.id)) return false;
      const me = mine(s), op = theirs(s);
      // Lead: un Pokémon («Garchomp») o una pareja («Garchomp + Kingambit»).
      const inLead = (leads, v) => (v.includes(' + ') ? leadKey(leads) === v : leads.includes(v));
      // Varias opciones: vale cualquiera de ellas; en «Rival con», el rival tenía todos los que elijas.
      if (!anyOf(f.lead, v => inLead(me.leads, v))) return false;
      if (!anyOf(f.back, v => me.brought.includes(v) && !me.leads.includes(v))) return false;
      if (!fList(f.rival).every(v => op.preview.includes(v) || op.brought.includes(v))) return false;
      if (!anyOf(f.oppLead, v => inLead(op.leads, v))) return false;
      if (f.minElo && !(op.rating >= f.minElo)) return false;
      if (f.team && f.teamOf && f.teamOf(s) !== f.team) return false;
      if (f.session && f.session !== 'all' && (s.session || '-') !== f.session) return false;
      if (f.from && s.endedAt < f.from) return false;
      if (f.to && s.endedAt > f.to) return false;
      // Marcas: con notas, para analizar, buena, indiferente o mala.
      if (fList(f.why).length) { const w = whyOf(s); if (!fList(f.why).some(k => w.has(k))) return false; }
      if (!anyOf(f.mark, m => markOk(s, m))) return false;
      return true;
    });
  }

  function tally(map, key, won) {
    if (!key) return;
    const x = map.get(key) || { key, n: 0, w: 0 };
    x.n++; if (won) x.w++;
    map.set(key, x);
  }
  const sorted = map => [...map.values()].sort((a, b) => b.n - a.n || b.w - a.w || a.key.localeCompare(b.key));

  function compute(ms) {
    const r = { n: ms.length, w: 0, l: 0, t: 0, turns: 0, forfeitWins: 0, timeScares: 0 };
    const myMons = new Map(), myLeads = new Map(), myMegas = new Map(), oppPreview = new Map(), oppBrought = new Map(), oppLeads = new Map(), oppMegas = new Map();
    for (const s of ms) {
      const me = mine(s), op = theirs(s), won = s.result === 'win';
      if (won) r.w++; else if (s.result === 'loss') r.l++; else r.t++;
      r.turns += s.turns || 0;
      if (won && s.forfeit && toID(s.forfeit) === toID(op.name)) r.forfeitWins++;
      if (me.minTime != null && me.minTime <= 10) r.timeScares++;
      me.brought.forEach(x => tally(myMons, x, won));
      tally(myLeads, leadKey(me.leads), won);
      me.megas.forEach(x => tally(myMegas, x, won));
      op.preview.forEach(x => tally(oppPreview, x, won));
      op.brought.forEach(x => tally(oppBrought, x, won));
      tally(oppLeads, leadKey(op.leads), won);
      op.megas.forEach(x => tally(oppMegas, x, won));
    }
    r.wr = r.n ? r.w / r.n : 0;
    r.avgTurns = r.n ? r.turns / r.n : 0;
    r.myMons = sorted(myMons); r.myLeads = sorted(myLeads); r.myMegas = sorted(myMegas);
    r.oppPreview = sorted(oppPreview); r.oppBrought = sorted(oppBrought); r.oppLeads = sorted(oppLeads); r.oppMegas = sorted(oppMegas);
    // ELO: el de antes de cada partida y, si se conoce, el de después.
    const asc = ms.slice().sort((a, b) => a.endedAt - b.endedAt);
    r.elo = [];
    for (const s of asc) {
      const me = mine(s);
      if (me.rating != null) r.elo.push({ t: s.endedAt, r: me.rating, format: s.formatId });
      if (me.ratingAfter != null) r.elo.push({ t: s.endedAt + 1, r: me.ratingAfter, format: s.formatId });
    }
    r.eloNow = r.elo.length ? r.elo[r.elo.length - 1].r : null;
    return r;
  }

  /** Opciones de los filtros, sacadas de todas las partidas identificadas. */
  function options(ms) {
    const formats = new Map(), leads = new Map(), rivals = new Map(), leadMons = new Map(), backs = new Map(), oppLeads = new Map();
    const inc = (m, k) => { if (k) m.set(k, (m.get(k) || 0) + 1); };
    for (const s of usable(ms)) {
      formats.set(s.formatId, s.format);
      const me = mine(s), op = theirs(s);
      inc(leads, leadKey(me.leads));
      me.leads.forEach(x => inc(leadMons, x));
      me.brought.filter(x => !me.leads.includes(x)).forEach(x => inc(backs, x));
      op.preview.forEach(x => inc(rivals, x));
      op.leads.forEach(x => inc(oppLeads, x));
    }
    const byCount = m => [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(x => x[0]);
    return { formats: [...formats.entries()], leads: byCount(leads), rivals: byCount(rivals), leadMons: byCount(leadMons), backs: byCount(backs), oppLeads: byCount(oppLeads) };
  }

  /* ---------- análisis más finos (Dashboard) ---------- */
  const wr = x => (x && x.n ? x.w / x.n : 0);
  const pairsOf = arr => { const a = [...new Set(arr)].sort(), out = []; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) out.push(`${a[i]} + ${a[j]}`); return out; };
  const SESSION_GAP = 45 * 60 * 1000;

  function advanced(ms) {
    const asc = ms.slice().sort((a, b) => a.endedAt - b.endedAt);
    const all = { n: ms.length, w: ms.filter(s => s.result === 'win').length };
    // MVP, con él / sin él, abriendo o desde atrás.
    const per = new Map();
    const get = k => { if (!per.has(k)) per.set(k, { key: k, n: 0, w: 0, lead: { n: 0, w: 0 }, back: { n: 0, w: 0 }, without: { n: 0, w: 0 }, inPreview: 0, vs: new Map(), moves: new Map() }); return per.get(k); };
    const pairs = new Map(), oppMoves = new Map();
    for (const s of ms) {
      const me = mine(s), op = theirs(s), won = s.result === 'win';
      for (const k of me.preview) { const x = get(k); x.inPreview++; if (!me.brought.includes(k)) { x.without.n++; if (won) x.without.w++; } }
      for (const k of me.brought) {
        const x = get(k); x.n++; if (won) x.w++;
        const slot = me.leads.includes(k) ? x.lead : x.back; slot.n++; if (won) slot.w++;
        for (const o of op.brought) tally(x.vs, o, won);
        for (const mv of (me.moves && me.moves[k]) || []) x.moves.set(mv, (x.moves.get(mv) || 0) + 1);
      }
      for (const pk of pairsOf(me.brought)) tally(pairs, pk, won);
      for (const [sp, mvs] of Object.entries(op.moves || {})) {
        if (!oppMoves.has(sp)) oppMoves.set(sp, { key: sp, n: 0, moves: new Map(), items: new Map() });
        const o = oppMoves.get(sp); o.n++;
        for (const mv of mvs) o.moves.set(mv, (o.moves.get(mv) || 0) + 1);
      }
    }
    const mons = [...per.values()].filter(x => x.n);
    const mvp = mons.filter(x => x.n >= 3).sort((a, b) => wr(b) - wr(a) || b.n - a.n)[0] || mons.sort((a, b) => b.n - a.n)[0] || null;
    const monList = mons.map(x => {
      const vs = sorted(x.vs).filter(v => v.n >= 2);
      return {
        key: x.key, n: x.n, w: x.w, lead: x.lead, back: x.back, without: x.without,
        best: vs.slice().sort((a, b) => wr(b) - wr(a) || b.n - a.n).slice(0, 4),
        worst: vs.slice().sort((a, b) => wr(a) - wr(b) || b.n - a.n).slice(0, 4),
        moves: [...x.moves.entries()].sort((a, b) => b[1] - a[1])
      };
    }).sort((a, b) => b.n - a.n);
    // Hora y día.
    const hours = Array.from({ length: 8 }, (_, i) => ({ key: `${String(i * 3).padStart(2, '0')}–${String(i * 3 + 3).padStart(2, '0')} h`, n: 0, w: 0 }));
    const days = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'].map(k => ({ key: k, n: 0, w: 0 }));
    for (const s of ms) {
      const d = new Date(s.endedAt), won = s.result === 'win';
      const h = hours[Math.floor(d.getHours() / 3)]; h.n++; if (won) h.w++;
      const dd = days[(d.getDay() + 6) % 7]; dd.n++; if (won) dd.w++;
    }
    const bestHour = hours.filter(h => h.n >= 3).sort((a, b) => wr(b) - wr(a))[0] || null;
    // Cortas o largas (por turnos, frente a la mediana).
    const tl = ms.map(s => s.turns || 0).sort((a, b) => a - b);
    const med = tl.length ? tl[Math.floor(tl.length / 2)] : 0;
    const short = { key: `Cortas (≤${med} turnos)`, n: 0, w: 0 }, long = { key: `Largas (>${med} turnos)`, n: 0, w: 0 };
    for (const s of ms) { const x = (s.turns || 0) <= med ? short : long; x.n++; if (s.result === 'win') x.w++; }
    // Tras ganar / tras perder, rachas y sesiones.
    const afterWin = { key: 'Tras ganar', n: 0, w: 0 }, afterLoss = { key: 'Tras perder', n: 0, w: 0 };
    const early = { key: 'Primeras 5 de la sesión', n: 0, w: 0 }, late = { key: 'De la 6.ª en adelante', n: 0, w: 0 };
    let streak = 0, bestStreak = 0, worstStreak = 0, cur = 0, sessions = 0, idx = 0;
    for (let i = 0; i < asc.length; i++) {
      const s = asc[i], prev = asc[i - 1], won = s.result === 'win';
      const newSession = !prev || s.endedAt - prev.endedAt > SESSION_GAP;
      if (newSession) { sessions++; idx = 0; }
      idx++;
      const bucket = idx <= 5 ? early : late; bucket.n++; if (won) bucket.w++;
      if (prev && !newSession) { const x = prev.result === 'win' ? afterWin : afterLoss; x.n++; if (won) x.w++; }
      if (won) cur = cur > 0 ? cur + 1 : 1; else cur = cur < 0 ? cur - 1 : -1;
      bestStreak = Math.max(bestStreak, cur); worstStreak = Math.min(worstStreak, cur);
    }
    streak = cur;
    // Bo3: partidas seguidas contra el mismo rival en un formato Bo3.
    const series = [];
    for (const s of asc) {
      if (!/bo3/.test(s.formatId || '')) continue;
      const op = toID(theirs(s).name);
      const last = series[series.length - 1];
      if (last && last.op === op && s.endedAt - last.end < 90 * 60 * 1000 && last.games.length < 3 && last.w < 2 && last.l < 2) { last.games.push(s); last.end = s.endedAt; }
      else series.push({ op, name: theirs(s).name, games: [s], end: s.endedAt, w: 0, l: 0 });
      const cs = series[series.length - 1];
      if (s.result === 'win') cs.w++; else if (s.result === 'loss') cs.l++;
    }
    const done = series.filter(x => x.w === 2 || x.l === 2);
    const incomplete = series.filter(x => x.w < 2 && x.l < 2 && x.games.length).length;
    const g1w = done.filter(x => x.games[0].result === 'win'), g1l = done.filter(x => x.games[0].result === 'loss');
    const bo3 = {
      n: done.length, w: done.filter(x => x.w === 2).length, incomplete,
      g1: { n: done.length, w: done.filter(x => x.games[0].result === 'win').length },
      closeAfterG1: { n: g1w.length, w: g1w.filter(x => x.w === 2).length },
      comeback: { n: g1l.length, w: g1l.filter(x => x.w === 2).length },
      g: [0, 1, 2].map(i => { const g = done.filter(x => x.games[i]).map(x => x.games[i]); return { key: `G${i + 1}`, n: g.length, w: g.filter(z => z.result === 'win').length }; }),
      series: series.slice(-10).reverse().map(x => ({ name: x.name, w: x.w, l: x.l, t: x.end, ids: x.games.map(g => g.id) }))
    };
    return {
      all, mvp, mons: monList, pairs: sorted(pairs).filter(p => p.n >= 2), oppMoves: [...oppMoves.values()].sort((a, b) => b.n - a.n).map(o => ({ key: o.key, n: o.n, moves: [...o.moves.entries()].sort((a, b) => b[1] - a[1]) })),
      hours, days, bestHour, short, long, afterWin, afterLoss, early, late, streak, bestStreak, worstStreak, sessions, bo3,
      recent: asc.slice(-8).reverse()
    };
  }

  /** Mis leads contra un lead rival concreto. */
  function leadsVs(ms, oppLead) {
    const m = new Map();
    for (const s of ms) if (leadKey(theirs(s).leads) === oppLead) tally(m, leadKey(mine(s).leads), s.result === 'win');
    return sorted(m);
  }

  /* ---------- Dashboard nuevo ---------- */
  const isOTS = s => !!((s.p1 && s.p1.sheet) || (s.p2 && s.p2.sheet));

  /** Resumen de arriba: OTS/CTS, racha y últimas partidas. */
  function overview(ms) {
    const asc = ms.slice().sort((a, b) => a.endedAt - b.endedAt);
    const ots = { n: 0, w: 0 }, cts = { n: 0, w: 0 };
    for (const s of ms) { const x = isOTS(s) ? ots : cts; x.n++; if (s.result === 'win') x.w++; }
    let streak = 0;
    for (let i = asc.length - 1; i >= 0; i--) {
      const r = asc[i].result;
      if (r !== 'win' && r !== 'loss') break;
      if (!streak) streak = r === 'win' ? 1 : -1;
      else if ((streak > 0) === (r === 'win')) streak += streak > 0 ? 1 : -1;
      else break;
    }
    return { ots, cts, streak, last: asc.slice(-10).map(s => s.result) };
  }

  /** Todo de un Pokémon rival: cuánto lo ves, cómo te va, con quién va y cómo te abren con él. */
  function rival(ms, mon) {
    const has = s => theirs(s).preview.includes(mon) || theirs(s).brought.includes(mon);
    const games = ms.filter(has);
    const out = { key: mon, n: games.length, w: games.filter(s => s.result === 'win').length, seen: ms.length ? games.length / ms.length : 0, leadN: 0, broughtN: 0 };
    const mates = new Map(), myLeads = new Map(), oppLeads = new Map(), moves = new Map();
    for (const s of games) {
      const op = theirs(s), won = s.result === 'win';
      if (op.leads.includes(mon)) { out.leadN++; tally(oppLeads, leadKey(op.leads), won); }
      if (op.brought.includes(mon)) out.broughtN++;
      op.preview.filter(x => x !== mon).forEach(x => tally(mates, x, won));
      tally(myLeads, leadKey(mine(s).leads), won);
      for (const mv of (op.moves && op.moves[mon]) || []) moves.set(mv, (moves.get(mv) || 0) + 1);
    }
    out.mates = sorted(mates).slice(0, 3);
    out.myLeads = sorted(myLeads);
    out.oppLeads = sorted(oppLeads);
    out.moves = [...moves.entries()].sort((a, b) => b[1] - a[1]);
    out.recent = games.slice().sort((a, b) => b.endedAt - a.endedAt).slice(0, 5);
    return out;
  }

  /** Tu equipo: cada Pokémon, cuánto lo llevas, cuánto abre, cómo te va con él y qué movimientos usa. */
  function teamCards(ms, species) {
    const base = x => toID(baseName(x));
    return species.map(sp => {
      const id = toID(sp), b = base(sp);
      const same = x => toID(x) === id || base(x) === b;
      const c = { key: sp, n: 0, w: 0, lead: 0, mega: { n: 0, w: 0 }, moves: new Map() };
      for (const s of ms) {
        const me = mine(s), won = s.result === 'win';
        const k = me.brought.find(same);
        if (!k) continue;
        c.n++; if (won) c.w++;
        if (me.leads.some(same)) c.lead++;
        if (me.megas.some(same)) { c.mega.n++; if (won) c.mega.w++; }
        for (const mv of (me.moves && me.moves[k]) || []) c.moves.set(mv, (c.moves.get(mv) || 0) + 1);
      }
      c.broughtPct = ms.length ? c.n / ms.length : 0;
      c.leadPct = ms.length ? c.lead / ms.length : 0;
      c.moves = [...c.moves.entries()].sort((a, b) => b[1] - a[1]);
      return c;
    });
  }

  /**
   * Hábitos: qué cosas van con ganar o perder más que tu media (hora, día, tras perder, sesiones largas,
   * partidas largas, hojas abiertas, megaevolucionar, apuros de tiempo, ELO del rival…).
   */
  function habits(ms) {
    const all = { n: ms.length, w: ms.filter(s => s.result === 'win').length };
    const base = wr(all);
    const a = advanced(ms);
    const f = [];
    const two = (yes, no) => { f.push(yes); f.push(no); };
    const cnt = (key, test) => { const x = { key, n: 0, w: 0 }; for (const s of ms) if (test(s)) { x.n++; if (s.result === 'win') x.w++; } return x; };
    two(a.afterWin, a.afterLoss);
    two(a.early, a.late);
    two(a.short, a.long);
    a.hours.filter(h => h.n).forEach(h => f.push({ ...h, key: `Jugando de ${h.key}` }));
    a.days.filter(h => h.n).forEach(h => { const d = h.key.toLowerCase(); f.push({ ...h, key: `Los ${d.endsWith('s') ? d : `${d}s`}` }); });
    two(cnt('Con hojas abiertas (OTS)', isOTS), cnt('Con hojas cerradas (CTS)', s => !isOTS(s)));
    two(cnt('Cuando megaevolucionas', s => mine(s).megas.length > 0), cnt('Sin megaevolucionar', s => !mine(s).megas.length));
    f.push(cnt('Cuando el rival megaevoluciona', s => theirs(s).megas.length > 0));
    f.push(cnt('Con apuros de tiempo (≤10 s)', s => mine(s).minTime != null && mine(s).minTime <= 10));
    two(cnt('Contra rivales con más ELO', s => mine(s).rating != null && theirs(s).rating != null && theirs(s).rating > mine(s).rating),
      cnt('Contra rivales con menos ELO', s => mine(s).rating != null && theirs(s).rating != null && theirs(s).rating <= mine(s).rating));
    const min = ms.length >= 30 ? 5 : 3;
    const list = f.filter(x => x && x.n >= min && x.n < ms.length).map(x => ({ key: x.key, n: x.n, w: x.w, delta: Math.round((wr(x) - base) * 100) }));
    return {
      n: ms.length, base,
      win: list.filter(x => x.delta >= 5).sort((x, y) => y.delta - x.delta || y.n - x.n).slice(0, 6),
      lose: list.filter(x => x.delta <= -5).sort((x, y) => x.delta - y.delta || y.n - x.n).slice(0, 6),
      hours: a.hours, days: a.days
    };
  }

  /*
   * Por qué ha ido así una partida (tu método de análisis). En el análisis del visor se marcan para la partida
   * y en las notas se apuntan por turno con «[T5] Macro: …» (en español o en inglés): las dos cosas cuentan.
   */
  // El error de juego primero (el más común), luego equipo y team preview (0.31.1).
  const WHY = [
    { k: 'play', g: 1, es: 'Error de juego', en: 'Playing mistake' },
    { k: 'team', g: 0, es: 'Equipo', en: 'Team' },
    { k: 'preview', g: 0, es: 'Team Preview', en: 'Team Preview' },
    { k: 'mechanic', g: 1, es: 'Mecánica', en: 'Mechanic' },
    { k: 'expect', g: 1, es: 'Expectativa', en: 'Expectation' },
    { k: 'predict', g: 1, es: 'Predicción', en: 'Prediction' },
    { k: 'macro', g: 1, es: 'Macro', en: 'Macro' },
    { k: 'detail', g: 1, es: 'Detalle', en: 'Detail' },
    { k: 'luck', g: 2, es: 'Mala suerte', en: 'Bad luck' },
    { k: 'other', g: 2, es: 'Otra cosa', en: 'Something else' }
  ];
  // Lo que hiciste bien (en verde en las notas), para repetirlo.
  const GOOD = [
    { k: 'gplay', g: 3, es: 'Buena jugada', en: 'Good play' },
    { k: 'gpredict', g: 3, es: 'Buena lectura', en: 'Good read' },
    { k: 'gplan', g: 3, es: 'Buen plan', en: 'Good plan' },
    { k: 'gteam', g: 3, es: 'Buen equipo', en: 'Good team' }
  ];
  const ALL = WHY.concat(GOOD);
  // Marcas en directo (Jugar): «[T5] Por analizar:», «[T5] Mal hecho:» y «[T5] Buena jugada:» (esta es la de GOOD).
  // No son motivos: sirven para filtrar y para saber qué mirar al analizar.
  const LIVE = [
    { k: 'tolook', es: 'Por analizar', en: 'To analyse' },
    { k: 'bplay', es: 'Mal hecho', en: 'Bad play' },
    { k: 'gplay', es: 'Buena jugada', en: 'Good play' }
  ];
  const WHY_TAG = new Map(ALL.concat(LIVE).flatMap(w => [[w.es.toLowerCase(), w.k], [w.en.toLowerCase(), w.k]]));
  const LIVE_ONLY = new Set(['tolook', 'bplay']);
  const GOOD_K = new Set(GOOD.map(w => w.k));
  /** Una línea de notas de análisis: «[T5] Macro: …» (en un turno) o «Macro: …» (general). Devuelve su motivo o null. */
  const TAG_RX = /^\s*(?:\[T(\d+)\]\s*)?([^:\n[\]]{2,30}):(.*)$/;
  function tagOf(line) {
    const m = String(line || '').match(TAG_RX);
    const k = m && WHY_TAG.get(m[2].trim().toLowerCase());
    return k ? { k, good: GOOD_K.has(k), look: k === 'tolook', turn: m[1] != null ? +m[1] : null, label: m[2].trim(), text: m[3].trim() } : null;
  }
  /** Predicciones del modo predicción del visor: «[T5] 🎯 ✔ texto» (✔ acerté, ≈ a medias, ✘ fallé). */
  const PRED_RX = /^\s*\[T(\d+)\]\s*🎯\s*([✔≈✘])\s*(.*)$/u;
  const predsOf = notes => String(notes || '').split('\n').map(l => l.match(PRED_RX)).filter(Boolean).map(m => ({ turn: +m[1], r: m[2] === '✔' ? 1 : m[2] === '≈' ? 0.5 : 0, text: m[3] }));
  /** Tu lectura en varias partidas: turnos predichos y aciertos (a medias cuenta medio). */
  function predCount(ms) {
    let n = 0, hit = 0, games = 0;
    for (const s of ms) { const p = predsOf(s.notes); if (!p.length) continue; games++; n += p.length; hit += p.reduce((a, x) => a + x.r, 0); }
    return { n, hit, games, pct: n ? hit / n : null };
  }
  /** Las notas de análisis de una partida, línea a línea. */
  const tagsOf = notes => String(notes || '').split('\n').map(tagOf).filter(Boolean);
  /** Los motivos de una partida: los marcados en el análisis y los de sus notas (por turno o generales). */
  function whyOf(s) {
    const out = new Set(((s && s.review && s.review.why) || []));
    for (const t of tagsOf(s && s.notes)) out.add(t.k);
    return out;
  }
  /** Lunes (00:00, hora local) de la semana de un momento. */
  const mondayOf = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
  /**
   * Evolución de tus errores por semana: de las partidas analizadas (con algún motivo), cuántas tienen cada error.
   * Por partida analizada, no en total, para que analizar más no parezca jugar peor. Las 4 que más se repiten.
   */
  function errorTrend(ms, weeks = 8, now = Date.now()) {
    const last = mondayOf(now), W = [];
    for (let i = weeks - 1; i >= 0; i--) { const d = new Date(last); d.setDate(d.getDate() - i * 7); W.push({ k: d.getTime(), n: 0, c: {} }); }
    const tot = {};
    for (const s of ms) {
      const why = [...whyOf(s)].filter(k => WHY.some(w => w.k === k));
      const any = [...whyOf(s)].filter(k => !LIVE_ONLY.has(k)).length;
      if (!any) continue;
      const wk = W.find(x => x.k === mondayOf(s.endedAt));
      if (!wk) continue;
      wk.n++;
      for (const k of why) { wk.c[k] = (wk.c[k] || 0) + 1; tot[k] = (tot[k] || 0) + 1; }
    }
    const top = Object.keys(tot).sort((a, b) => tot[b] - tot[a]).slice(0, 4);
    return { weeks: W, top, tot };
  }
  /** Victorias y derrotas por grupo (p. ej. arquetipo del rival); keysOf(s) da los grupos de una partida. */
  function byGroup(ms, keysOf) {
    const m = new Map();
    for (const s of ms) {
      if (s.result !== 'win' && s.result !== 'loss') continue;
      for (const k of new Set(keysOf(s) || [])) { const x = m.get(k) || { key: k, n: 0, w: 0 }; x.n++; if (s.result === 'win') x.w++; m.set(k, x); }
    }
    return [...m.values()].sort((a, b) => b.n - a.n || b.w - a.w);
  }
  /** Cuántas partidas tienen cada motivo (por defecto, solo las derrotas) y las últimas lecciones. */
  function whyCount(ms, onlyLosses = true) {
    const L = ms.filter(s => !onlyLosses || s.result === 'loss');
    const n = Object.fromEntries(WHY.map(w => [w.k, 0]));
    let done = 0;
    for (const s of L) { const w = whyOf(s); if ([...w].some(k => !LIVE_ONLY.has(k))) done++; for (const k of w) if (k in n) n[k]++; }
    const lessons = ms.filter(s => s.review && String(s.review.lesson || '').trim()).sort((a, b) => b.endedAt - a.endedAt).slice(0, 8).map(s => ({ id: s.id, t: s.endedAt, result: s.result, text: s.review.lesson.trim() }));
    return { total: L.length, done, n, lessons };
  }

  /* ---------- Tus tendencias: qué eliges en cada momento y cuánto lo repites ---------- */
  const PROT = new Set(['Protect', 'Detect', 'Spiky Shield', "King's Shield", 'Baneful Bunker', 'Silk Trap', 'Burning Bulwark', 'Obstruct', 'Max Guard']);
  const FOE = tg => tg && tg !== 'spread' && tg !== 'ally';
  /**
   * Lo predecible que es una elección (0 = siempre distinto, 1 = siempre lo mismo): 1 − entropía / entropía máxima,
   * con K opciones posibles (o tantas como veces se ha elegido, si son menos). Con menos de 5 veces, null.
   */
  function predictability(counts, K) {
    const tot = counts.reduce((a, b) => a + b, 0);
    if (tot < 5) return null;
    const H = -counts.filter(c => c > 0).reduce((a, c) => a + (c / tot) * Math.log(c / tot), 0);
    const Hmax = Math.log(Math.min(tot, K));
    return Hmax > 0 ? Math.max(0, Math.min(1, 1 - H / Hmax)) : 1;
  }
  /**
   * ms: partidas; keysOf (opcional): grupos del rival (arquetipo) para ver si abres igual contra todo.
   * Solo cuentan las partidas con resultado y leídas con el lector nuevo (act).
   */
  function tendencies(ms, keysOf) {
    const G = ms.filter(s => s.me && s.result && mine(s) && Array.isArray(mine(s).act));
    const cnt = () => new Map();
    const bump = (m, key, s, extra) => { const x = m.get(key) || { key, n: 0, w: 0, ...(extra || {}) }; x.n++; if (s.result === 'win') x.w++; m.set(key, x); return x; };
    const leads = cnt(), bring = cnt(), t1 = new Map();
    const hab = { protT1: 0, pr2: 0, dbl: 0, dblSame: 0, sw: 0, mega: 0, megaT1: 0 };
    for (const s of G) {
      const me = mine(s);
      if ((me.leads || []).length >= 2) bump(leads, leadKey(me.leads), s);
      if ((me.brought || []).length === 4) bump(bring, me.brought.slice().sort().join(' + '), s);
      const a1 = me.act.filter(a => a.t === 1);
      for (const a of a1) {
        if (!a.mv) continue; // no pudo moverse: no lo eligió
        const m = t1.get(a.sp) || { key: a.sp, n: 0, opts: cnt() };
        m.n++; bump(m.opts, a.mv, s); t1.set(a.sp, m);
      }
      if (a1.some(a => PROT.has(a.mv))) hab.protT1++;
      if (me.pr2) hab.pr2++;
      const atk = a1.filter(a => a.mv && a.mv !== 'switch' && FOE(a.tg));
      if (atk.length === 2) { hab.dbl++; if (atk[0].tg === atk[1].tg) hab.dblSame++; }
      hab.sw += me.sw || 0;
      if (me.megaT != null) { hab.mega++; if (me.megaT === 1) hab.megaT1++; }
    }
    const share = (m, n) => [...m.values()].map(x => ({ ...x, p: n ? x.n / n : 0 })).sort((a, b) => b.n - a.n || b.w - a.w);
    const nL = [...leads.values()].reduce((a, x) => a + x.n, 0), nB = [...bring.values()].reduce((a, x) => a + x.n, 0);
    const L = share(leads, nL), B = share(bring, nB);
    const T = [...t1.values()].map(m => ({ key: m.key, n: m.n, opts: share(m.opts, m.n) })).sort((a, b) => b.n - a.n);
    // Índice: media de lo predecible de cada elección (leads, los 4 y el turno 1 de cada uno), según cuántas veces la hiciste.
    const parts = [];
    const pl = predictability(L.map(x => x.n), 15); if (pl != null) parts.push({ k: 'lead', p: pl, n: nL });
    const pb = predictability(B.map(x => x.n), 15); if (pb != null) parts.push({ k: 'bring', p: pb, n: nB });
    for (const m of T) { const p = predictability(m.opts.map(x => x.n), 5); if (p != null) parts.push({ k: 't1', key: m.key, p, n: m.n }); }
    const wsum = parts.reduce((a, x) => a + x.n, 0);
    const idx = wsum ? Math.round((parts.reduce((a, x) => a + x.p * x.n, 0) / wsum) * 100) : null;
    // Lo que más repites (al menos 5 veces y el 60 % o más).
    const top = [];
    if (L[0] && L[0].n >= 5 && L[0].p >= 0.6) top.push({ k: 'lead', key: L[0].key, p: L[0].p, n: nL });
    if (B[0] && B[0].n >= 5 && B[0].p >= 0.6) top.push({ k: 'bring', key: B[0].key, p: B[0].p, n: nB });
    for (const m of T) { const o = m.opts[0]; if (o && m.n >= 5 && o.p >= 0.6) top.push({ k: 't1', mon: m.key, key: o.key, p: o.p, n: m.n }); }
    if (hab.dbl >= 5 && hab.dblSame / hab.dbl >= 0.6) top.push({ k: 'dbl', p: hab.dblSame / hab.dbl, n: hab.dbl });
    top.sort((a, b) => b.p - a.p || b.n - a.n);
    // Contra cada tipo de rival: tu lead más repetido. «same» = abres igual contra todos (con 3 o más partidas en cada uno).
    let arch = [], same = false;
    if (keysOf) {
      const by = new Map();
      for (const s of G) { const me = mine(s); if ((me.leads || []).length < 2) continue; for (const k of new Set(keysOf(s) || [])) { const g = by.get(k) || { key: k, n: 0, m: cnt() }; g.n++; bump(g.m, leadKey(me.leads), s); by.set(k, g); } }
      arch = [...by.values()].map(g => { const o = share(g.m, g.n)[0]; return { key: g.key, n: g.n, lead: o.key, p: o.p, w: o.w, ln: o.n }; }).sort((a, b) => b.n - a.n);
      const big = arch.filter(a => a.n >= 3);
      same = big.length >= 2 && big.every(a => a.lead === big[0].lead);
    }
    return { n: G.length, leads: L, bring: B, t1: T, hab, idx, parts, top: top.slice(0, 4), arch, same };
  }

  return { userOf, LIVE, tendencies, predictability, PROT, errorTrend, byGroup, mondayOf, regOfMatch, toID, leadKey, usable, filter, compute, options, mine, theirs, advanced, leadsVs, wr, isOTS, overview, rival, teamCards, habits, WHY, GOOD, ALL: ALL, tagOf, tagsOf, whyOf, whyCount, predsOf, predCount, fList, baseName };
});
