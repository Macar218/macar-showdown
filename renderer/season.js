'use strict';
/*
 * Macar Showdown · plan de temporada (cálculos, sin pantalla). También se usa en Node para las pruebas.
 *
 * Cuatro pilares: TB / Teoría (tb), Jugar (play), Juego serio (serious) y Análisis (an). Estudio = TB + Análisis.
 * Cada semana (lunes) lleva tu objetivo de horas, el foco y lo que quieres hacer; cada sesión, su tipo (que reparte
 * los minutos entre los pilares), lo previsto (día y duración) y lo real (día, duración y minutos por pilar).
 * Torneos: CP y premio oficial por puesto (tabla de la temporada, con el cupo mínimo de jugadores) y el Best Finish
 * Limit de cada grupo.
 *
 * Datos:
 *   plan = { cfg: {avg, green:[a,b], yellow:[a,b], gap, rate, split}, weeks: {lunes: {target, focus, want, note}},
 *            regs: [{id, name, start, end, goal, ok, result, eval: {tb, play, serious, an}, error, impr, change}] }
 *   sesión = { id, name, goal, teamId, type, day, planMin, state: plan|open|done|skip, realDay, realMin,
 *              min: {tb, play, serious, an} | null, track: {…} (minutos medidos por la app), ok, notes, other, lesson }
 *   torneo = { id, name, date, tier, mode, players, place, cp (null = el de la tabla), entry, extra,
 *              costs: {travel, lodging, food, other}, notes, teamId }
 */

const Season = (() => {
  const PILLARS = [['tb', 'TB / Estudio'], ['play', 'Jugar volumen'], ['serious', 'Jugar serio'], ['an', 'Análisis']];
  const PK = PILLARS.map(p => p[0]);
  /** Tipos de sesión y cómo reparten los minutos (partes). */
  const TYPES = [
    { k: 'play', n: 'Jugar + Análisis', d: 'Volumen: probar equipos y revisar. Parte del análisis puede ser ver Bo3 de pros prediciendo cada turno.', parts: { play: 50, an: 50 } },
    { k: 'serious', n: 'Juego serio + Análisis', d: 'Bo3 como en torneo. Antes: 4 elegidos, lead y forma de ganar en el objetivo.', parts: { serious: 70, an: 30 } },
    { k: 'tbplay', n: 'TB/Teoría + Jugar + Análisis', d: 'Montar o ajustar un equipo, probarlo y revisar qué ha fallado.', parts: { tb: 40, play: 30, an: 30 } },
    { k: 'tb', n: 'Solo TB/Teoría', d: 'Toda la sesión para team building o teoría (también herramientas de estudio).', parts: { tb: 100 } },
    { k: 'tbp', n: 'TB + Jugar', d: 'Un tercio de team building o teoría y dos tercios jugando para probarlo.', parts: { tb: 33, play: 67 } },
    { k: 'tbs', n: 'TB + Juego serio', d: 'Un tercio de team building o teoría y dos tercios de Bo3 como en torneo.', parts: { tb: 33, serious: 67 } },
    { k: 'oplay', n: 'Solo jugar', d: 'Toda la sesión jugando (volumen), sin análisis.', parts: { play: 100 } },
    { k: 'oserious', n: 'Solo juego serio', d: 'Toda la sesión en Bo3 como en torneo, sin análisis.', parts: { serious: 100 } },
    { k: 'oan', n: 'Solo análisis', d: 'Toda la sesión revisando replays y lo que marcaste para analizar.', parts: { an: 100 } },
    { k: 'coach', n: 'Coaching', d: 'Mejor tras un juego serio. Lleva replays y lo que marcaste para analizar.', parts: { an: 100 } },
    { k: 'tour', n: 'Torneo', d: 'Un torneo (online o presencial). Cuenta como juego serio.', parts: { serious: 100 } },
    { k: 'free', n: 'Libre', d: 'Sin plan fijo: lo que te apetezca. El cronómetro cuenta lo que elijas.', parts: { play: 100 } }
  ];
  const TYPE = Object.fromEntries(TYPES.map(t => [t.k, t]));
  const FOCUS = [['', '—'], ['mix', 'Mixta'], ['tb', 'TB / Teoría'], ['play', 'Jugar'], ['serious', 'Juego serio'], ['an', 'Análisis']];
  const DURS = [30, 45, 60, 90, 120, 150, 180, 210, 240];
  const CFG = { avg: 8, green: [30, 50], yellow: [20, 60], gap: 3, rate: 1.08, ratio: [2, 3] };

  /* ---------- fechas (día local 'AAAA-MM-DD') ---------- */
  const pad = n => String(n).padStart(2, '0');
  const dayOf = t => { const d = t instanceof Date ? t : new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const isDay = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
  const parseDay = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parseDay(s); d.setDate(d.getDate() + n); return dayOf(d); };
  /** Lunes de la semana de ese día. */
  const weekOf = s => { const d = parseDay(isDay(s) ? s : dayOf(s)); const k = (d.getDay() + 6) % 7; d.setDate(d.getDate() - k); return dayOf(d); };
  const diffDays = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 86400000);
  const today = () => dayOf(Date.now());

  const cfgOf = plan => ({ ...CFG, ...((plan && plan.cfg) || {}) });
  const zero = () => ({ tb: 0, play: 0, serious: 0, an: 0 });
  const sum = m => PK.reduce((a, k) => a + (+m[k] || 0), 0);

  /** Reparte los minutos según el tipo, de 5 en 5 (el juego a la baja, el análisis al alza) y que sumen el total. */
  function split(min, type, partsOver) {
    const out = zero();
    min = Math.max(0, Math.round(+min || 0));
    const parts = partsOver || (TYPE[type] || TYPE.play).parts;
    const keys = PK.filter(k => parts[k] > 0);
    if (!min || !keys.length) return out;
    const tot = keys.reduce((a, k) => a + parts[k], 0);
    for (const k of keys) { const raw = (min * parts[k]) / tot; out[k] = k === 'an' ? Math.ceil(raw / 5) * 5 : Math.round(raw / 5) * 5; }
    const diff = min - sum(out);
    if (diff) { const big = keys.slice().sort((a, b) => parts[b] - parts[a])[0]; out[big] = Math.max(0, out[big] + diff); }
    return out;
  }
  const round5 = n => Math.round((+n || 0) / 5) * 5;

  /** Estado de una sesión (las de antes de la 0.22, sin estado: hecha, o abierta si es la de ahora). */
  const stateOf = (s, openId) => s.state || (s.id === openId ? 'open' : 'done');
  /** Día en que cuenta una sesión: el real si está hecha (o abierta), si no el previsto; las antiguas, el de creación. */
  function dayCount(s, openId) {
    const st = stateOf(s, openId);
    if (st === 'done' || st === 'open') return s.realDay || s.day || (s.created ? dayOf(s.created) : '');
    return s.day || (s.created ? dayOf(s.created) : '');
  }
  /** Minutos medidos por la app (redondeados). */
  const tracked = s => { const t = s.track || {}; const o = zero(); for (const k of PK) o[k] = Math.round(+t[k] || 0); return o; };
  /** Minutos jugados estimados por las partidas de la sesión (para las sesiones antiguas sin minutos). */
  function estimate(s, matches) {
    const ms = (matches || []).filter(m => m.session === s.id && m.me);
    return Math.round(ms.reduce((a, m) => a + ((m.turns || 8) * 50 + 120) / 60, 0));
  }
  /**
   * Minutos reales de una sesión hecha o abierta, por pilar: los que pusiste, los medidos o la duración real
   * repartida según el tipo; las antiguas, lo jugado según sus partidas. est = true si son estimados.
   */
  function realMin(s, matches, openId) {
    const st = stateOf(s, openId);
    if (st !== 'done' && st !== 'open') return { ...zero(), total: 0, est: false };
    // Abierta: lo que lleva el cronómetro (aunque la cerraras antes y la volvieras a abrir).
    if (st === 'open' && sum(tracked(s)) > 0) { const t = tracked(s); return { ...t, total: sum(t), est: false }; }
    if (s.min && sum(s.min) > 0) return { ...pick(s.min), total: sum(s.min), est: false };
    if (s.realMin > 0) { const m = split(s.realMin, s.type); return { ...m, total: sum(m), est: false }; }
    const t = tracked(s);
    if (sum(t) > 0) return { ...t, total: sum(t), est: false };
    const e = estimate(s, matches);
    return { ...zero(), play: e, total: e, est: true };
  }
  const pick = m => { const o = zero(); for (const k of PK) o[k] = Math.max(0, Math.round(+m[k] || 0)); return o; };
  /** Minutos previstos de una sesión planeada (también de las hechas que estaban previstas). */
  // Con reparto propio (planSplit, 0.35.7) el de la sesión; si no, el del tipo.
  const planMin = s => (s.planSplit && sum(s.planSplit) > 0 ? pick(s.planSplit) : s.planMin > 0 ? split(s.planMin, s.type) : zero());

  /** Lo que cuenta de una sesión hecha (0.35.7): con el 80 % o más de lo previsto, cuenta lo previsto
   * (repartido como lo hiciste); si no, lo efectivo. full = true si se le da por hecha entera. */
  const FULL = 0.8;
  function credit(s, r, st) {
    const plan = s.planSplit && sum(s.planSplit) > 0 ? sum(s.planSplit) : +s.planMin || 0, t = r.total != null ? r.total : sum(r);
    if (st !== 'done' || !(plan > 0) || !(t > 0) || t >= plan || t < plan * FULL) return { ...pick(r), total: t, full: false };
    const o = zero(), f = plan / t;
    for (const k of PK) o[k] = Math.round((+r[k] || 0) * f);
    const d = plan - sum(o), top = PK.reduce((a, k) => (o[k] > o[a] ? k : a), PK[0]);
    o[top] += d;
    return { ...o, total: plan, full: true };
  }
  /** Orden dentro de un día: el que pongas con «Hacerla antes» (ord) o, si no, el de creación. */
  const ordOf = s => (s.ord != null ? +s.ord : s.created || 0);
  const ordCmp = (a, b) => ordOf(a) - ordOf(b);
  /** Todo lo de una semana: objetivo, previsto, hecho, minutos por pilar y sesiones. */
  function week(k, sessions, plan, matches, openId) {
    const cfg = cfgOf(plan), w = ((plan && plan.weeks) || {})[k] || {};
    const end = addDays(k, 6);
    const inW = d => d && d >= k && d <= end;
    // Las que cuentan aquí: hechas esta semana o previstas para esta semana (una prevista y hecha otra semana sale en las dos).
    const uniq = sessions.filter(s => inW(dayCount(s, openId)) || inW(s.day));
    const done = zero(), prev = zero(), eff = zero();
    let doneN = 0, planN = 0, fullN = 0;
    for (const s of uniq) {
      const st = stateOf(s, openId);
      if (s.planMin > 0 && inW(s.day) && st !== 'skip') { const p = planMin(s); for (const x of PK) prev[x] += p[x]; planN++; }
      if ((st === 'done' || st === 'open') && inW(dayCount(s, openId))) { const r = realMin(s, matches, openId), c = credit(s, r, st); for (const x of PK) { done[x] += c[x]; eff[x] += r[x]; } doneN++; if (c.full) fullN++; }
    }
    // Sin horas fijas: el objetivo de horas solo si lo pusiste en esa semana.
    const target = w.target != null && w.target !== '' && +w.target > 0 ? +w.target : null;
    const doneH = sum(done) / 60, prevH = sum(prev) / 60, effH = sum(eff) / 60;
    // Objetivos de la semana: las sesiones con objetivo que no saltaste; cumplidos = los que marcaste al cerrarlas.
    // Cada sesión cuenta en una sola semana: la hecha (o abierta) donde se hizo, la prevista donde está prevista.
    const wg = uniq.filter(s => { const st = stateOf(s, openId); return String(s.goal || '').trim() && st !== 'skip' && inW(st === 'plan' ? s.day : dayCount(s, openId)); });
    // Cada sesión puede llevar varios objetivos (0.35.6): cuentan uno a uno.
    const GS = wg.flatMap(s => goalsOf(s));
    const goals = { n: GS.length, ok: GS.filter(g => g.ok === true).length, ko: GS.filter(g => g.ok === false).length };
    return {
      k, end, target, focus: w.focus || '', want: w.want || '', note: w.note || '',
      done, prev, eff, doneH, prevH, effH, doneN, planN, fullN, goals, rate: ['good', 'meh', 'bad'].includes(w.rate) ? w.rate : '',
      progress: target ? Math.min(1, doneH / target) : 0,
      planOk: prevH > 0 ? doneH / prevH : null,
      sessions: uniq.sort((a, b) => (dayCount(a, openId) || '').localeCompare(dayCount(b, openId) || '') || ordCmp(a, b))
    };
  }
  /** Semáforo del estudio: good (verde), warn (amarillo) o bad (rojo); '' sin datos. */
  function light(v, plan) {
    if (v == null) return '';
    const c = cfgOf(plan), p = v * 100;
    if (p >= c.green[0] && p <= c.green[1]) return 'good';
    if (p >= c.yellow[0] && p <= c.yellow[1]) return 'warn';
    return 'bad';
  }
  /*
   * Base (no regla): por cada hora de análisis, entre 2 y 3 de juego (Jugar + Juego serio). TB va aparte.
   * ratio(m) = juego / análisis (null sin análisis ni juego; Infinity con juego y sin análisis).
   */
  function ratio(m) { const g = (+m.play || 0) + (+m.serious || 0), a = +m.an || 0; if (!g && !a) return null; return a ? g / a : Infinity; }
  function ratioLight(r, plan) {
    if (r == null) return '';
    const [lo, hi] = cfgOf(plan).ratio || CFG.ratio;
    if (r >= lo && r <= hi) return 'good';
    if (r >= lo * 0.75 && r <= hi * 1.25) return 'warn';
    return 'bad';
  }
  function ratioAdvice(r, plan) {
    const l = ratioLight(r, plan);
    if (!l || l === 'good') return l ? 'Dentro de tu base.' : '';
    return r > cfgOf(plan).ratio[1] ? 'Juegas mucho para lo que analizas: dedica más rato a analizar.' : 'Analizas mucho para lo que juegas: toca jugar más.';
  }
  /** «2,6 : 1» (o «solo juego» / «solo análisis»). */
  const ratioTxt = (r, loc) => (r == null ? '—' : r === Infinity ? 'Solo juego' : r === 0 ? 'Solo análisis' : `${(Math.round(r * 10) / 10).toLocaleString(loc || 'es-ES')} : 1`);
  /** Último día en que jugaste (partidas tuyas o sesiones con minutos de juego) y días desde entonces. */
  function lastPlay(sessions, matches, openId, now) {
    let last = '';
    for (const m of matches || []) if (m.me && m.endedAt) { const d = dayOf(m.endedAt); if (d > last) last = d; }
    for (const s of sessions) {
      const st = stateOf(s, openId);
      if (st !== 'done' && st !== 'open') continue;
      const r = realMin(s, matches, openId);
      if (r.play + r.serious > 0 && !r.est) { const d = dayCount(s, openId); if (d > last) last = d; }
    }
    return { last, days: last ? Math.max(0, diffDays(last, now || today())) : null };
  }
  /** La próxima sesión prevista (hoy o después). */
  function next(sessions, now) {
    const d = now || today();
    return sessions.filter(s => s.state === 'plan' && s.day && s.day >= d).sort((a, b) => a.day.localeCompare(b.day) || (a.created || 0) - (b.created || 0))[0] || null;
  }
  /** Sesiones previstas de días que ya pasaron sin hacerlas (para cerrarlas o saltarlas). */
  const pendingPast = (sessions, now) => sessions.filter(s => s.state === 'plan' && s.day && s.day < (now || today()));

  /** Regulación: sus semanas y números (horas, media por semana cerrada, semanas con el objetivo, plan, estudio, reparto). */
  function reg(r, sessions, plan, matches, openId, now) {
    const t = now || today();
    if (!isDay(r.start)) return null;
    const endDay = isDay(r.end) ? r.end : t;
    const ks = [];
    for (let k = weekOf(r.start); k <= endDay && ks.length < 120; k = addDays(k, 7)) ks.push(k);
    // Por días exactos (no por semanas enteras): si una regulación acaba un miércoles, lo del jueves es de la siguiente.
    const inR = d => d && d >= r.start && d <= endDay;
    const tot = zero(), prev = zero();
    for (const s of sessions) {
      const st = stateOf(s, openId);
      if (s.planMin > 0 && inR(s.day) && st !== 'skip') { const p = planMin(s); for (const x of PK) prev[x] += p[x]; }
      if ((st === 'done' || st === 'open') && inR(dayCount(s, openId))) { const m = realMin(s, matches, openId); for (const x of PK) tot[x] += m[x]; }
    }
    const all = sum(tot), doneH = all / 60, prevH = sum(prev) / 60;
    // Semanas cerradas: las que acabaron antes de hoy, con su objetivo de horas si lo pusiste.
    let closed = 0, met = 0;
    for (const k of ks) { if (addDays(k, 6) >= t) continue; closed++; const w = week(k, sessions, plan, matches, openId); if (w.target && w.doneH >= w.target) met++; }
    // Media por semana: lo hecho entre los días que ya han pasado (con al menos una semana).
    const last = endDay < t ? endDay : t, days = r.start <= last ? diffDays(r.start, last) + 1 : 0;
    return { weeks: ks, doneH, avg: days >= 7 ? doneH / (days / 7) : null, closed, met, planOk: prevH ? doneH / prevH : null, study: all ? (tot.tb + tot.an) / all : null, split: tot, future: r.start > t, days };
  }
  /**
   * Objetivos de una regulación: varios, cada uno con su «cumplido» (ok = true / false / null = sin decidir).
   * Las antiguas solo tenían un texto (goal) y un ok: cada línea pasa a ser un objetivo (el ok, si había una sola).
   */
  function goalsOf(r) {
    if (r && Array.isArray(r.goals)) return r.goals.map(g => ({ t: String((g && g.t) || '').trim(), ok: g && (g.ok === true || g.ok === false) ? g.ok : null })).filter(g => g.t);
    const L = String((r && r.goal) || '').split('\n').map(x => x.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean);
    return L.map(t => ({ t, ok: L.length === 1 && r && (r.ok === true || r.ok === false) ? r.ok : null }));
  }
  /** Cuántos objetivos, cuántos cumplidos y sin cumplir; ok = todos decididos y cumplidos (true), alguno no (false), o null. */
  function goalsSum(r) {
    const G = goalsOf(r), ok = G.filter(g => g.ok === true).length, ko = G.filter(g => g.ok === false).length;
    return { G, n: G.length, ok, ko, all: !G.length ? null : ko ? false : ok === G.length ? true : null };
  }
  /** Regulación de un día (por fechas). */
  const regOf = (plan, d) => ((plan && plan.regs) || []).find(r => isDay(r.start) && d >= r.start && (!isDay(r.end) || d <= r.end)) || null;

  /* ---------- torneos ---------- */
  /** Tabla de la temporada 2026 (categoría Masters): [tier, desde, hasta, CP, cupo mínimo, premio oficial en $]. */
  const CP_TABLE = [
    ['lc', 1, 1, 15, 0, 0], ['lc', 2, 2, 12, 4, 0], ['lc', 3, 4, 10, 8, 0], ['lc', 5, 8, 8, 14, 0], ['lc', 9, 16, 6, 25, 0], ['lc', 17, 32, 4, 48, 0],
    ['cup', 1, 1, 50, 0, 0], ['cup', 2, 2, 40, 4, 0], ['cup', 3, 4, 32, 8, 0], ['cup', 5, 8, 25, 17, 0], ['cup', 9, 16, 20, 48, 0], ['cup', 17, 32, 16, 80, 0], ['cup', 33, 64, 13, 128, 0],
    ['online', 1, 1, 75, 0, 0], ['online', 2, 2, 65, 8, 0], ['online', 3, 4, 54, 17, 0], ['online', 5, 8, 52, 33, 0], ['online', 9, 16, 25, 48, 0], ['online', 17, 32, 13, 65, 0], ['online', 33, 64, 11, 128, 0], ['online', 65, 128, 7, 257, 0], ['online', 129, 256, 5, 513, 0], ['online', 257, 512, 4, 1025, 0], ['online', 513, 1024, 3, 2049, 0],
    ['regional', 1, 1, 350, 0, 6000], ['regional', 2, 2, 325, 4, 4000], ['regional', 3, 4, 300, 8, 2000], ['regional', 5, 8, 280, 17, 1000], ['regional', 9, 16, 200, 33, 750], ['regional', 17, 32, 160, 65, 0], ['regional', 33, 64, 120, 129, 0], ['regional', 65, 128, 80, 257, 0], ['regional', 129, 256, 60, 513, 0], ['regional', 257, 512, 40, 1025, 0], ['regional', 513, 1024, 20, 2049, 0],
    ['intl', 1, 1, 500, 0, 15000], ['intl', 2, 2, 480, 4, 10000], ['intl', 3, 4, 420, 8, 7000], ['intl', 5, 8, 380, 17, 5000], ['intl', 9, 16, 300, 33, 3000], ['intl', 17, 32, 240, 65, 2000], ['intl', 33, 64, 180, 129, 0], ['intl', 65, 128, 140, 257, 0], ['intl', 129, 256, 100, 513, 0], ['intl', 257, 512, 80, 1025, 0], ['intl', 513, 1024, 40, 2049, 0],
    ['worlds', 1, 1, 0, 0, 30000], ['worlds', 2, 2, 0, 0, 20000], ['worlds', 3, 4, 0, 0, 15000], ['worlds', 5, 8, 0, 0, 10000], ['worlds', 9, 16, 0, 0, 5000], ['worlds', 17, 64, 0, 0, 0]
  ];
  /** Tiers: nombre, grupo del Best Finish Limit y si da CP. Regional e International comparten grupo (5 mejores). */
  const TIERS = [
    { k: 'lc', n: 'League Challenge', g: 'lc', off: true },
    { k: 'cup', n: 'League Cup', g: 'cup', off: true },
    { k: 'online', n: 'Online (Global/Grand Challenge)', g: 'online', off: true },
    { k: 'regional', n: 'Regional/Special Championship', g: 'ri', off: true },
    { k: 'intl', n: 'International Championship', g: 'ri', off: true },
    { k: 'worlds', n: 'World Championship', g: 'worlds', off: true },
    { k: 'limitless', n: 'Limitless (no oficial)', g: 'none', off: false },
    { k: 'other', n: 'Otro (sin CP)', g: 'none', off: false }
  ];
  const TIER = Object.fromEntries(TIERS.map(t => [t.k, t]));
  /*
   * Torneos oficiales de VGC de la temporada 2027 (para verlos en el Calendario aunque no los juegues).
   * Fuente: victoryroad.pro/2027-season-calendar (actualizado el 25-11-2026); la web oficial no publica la lista.
   * [inicio, fin, tier (regional | special | intl | worlds), nombre, ciudad, zona (eu | na | latam | oce | mesa)]
   */
  const OFFICIAL_SRC = 'Victory Road · 25-11-2026';
  const OFFICIAL = [
    ['2026-09-19', '2026-09-20', 'regional', 'Baltimore Regional', 'Baltimore, USA', 'na'],
    ['2026-09-26', '2026-09-27', 'regional', 'Frankfurt Regional', 'Frankfurt, Germany', 'eu'],
    ['2026-09-26', '2026-09-27', 'regional', 'Brisbane Regional', 'Brisbane, Australia', 'oce'],
    ['2026-10-03', '2026-10-04', 'regional', 'Recife Regional', 'Recife, Brazil', 'latam'],
    ['2026-10-10', '2026-10-11', 'regional', 'Louisville Regional', 'Louisville, USA', 'na'],
    ['2026-10-17', '2026-10-18', 'regional', 'Nice Regional', 'Nice, France', 'eu'],
    ['2026-10-24', '2026-10-25', 'regional', 'Puebla Regional', 'Puebla, Mexico', 'latam'],
    ['2026-10-31', '2026-11-01', 'regional', 'Gdańsk Regional', 'Gdańsk, Poland', 'eu'],
    ['2026-11-14', '2026-11-15', 'special', 'Buenos Aires Special', 'Buenos Aires, Argentina', 'latam'],
    ['2026-11-20', '2026-11-22', 'intl', 'Latin America International (LAIC)', 'São Paulo, Brazil', 'latam'],
    ['2026-11-28', '2026-11-29', 'regional', 'Stuttgart Regional', 'Stuttgart, Germany', 'eu'],
    ['2026-12-05', '2026-12-06', 'regional', 'Las Vegas Regional', 'Las Vegas, USA', 'na'],
    ['2027-01-16', '2027-01-17', 'regional', 'Atlanta Regional', 'Atlanta, USA', 'na'],
    ['2027-01-16', '2027-01-17', 'regional', 'Sydney Regional', 'Sydney, Australia', 'oce'],
    ['2027-01-23', '2027-01-24', 'regional', 'Mérida Regional', 'Mérida, Mexico', 'latam'],
    ['2027-01-30', '2027-01-31', 'regional', 'Birmingham Regional', 'Birmingham, UK', 'eu'],
    ['2027-01-31', '2027-01-31', 'special', 'Auckland Special', 'Auckland, New Zealand', 'oce'],
    ['2027-02-06', '2027-02-07', 'regional', 'Seattle Regional', 'Seattle, USA', 'na'],
    ['2027-02-19', '2027-02-21', 'intl', 'Europe International (EUIC)', 'London, UK', 'eu'],
    ['2027-02-27', '2027-02-28', 'regional', 'San Antonio Regional', 'San Antonio, USA', 'na'],
    ['2027-02-27', '2027-02-28', 'regional', 'Santiago Regional', 'Santiago, Chile', 'latam'],
    ['2027-02-28', '2027-02-28', 'special', 'Johannesburg Special', 'Johannesburg, South Africa', 'mesa'],
    ['2027-03-06', '2027-03-07', 'regional', 'Rio de Janeiro Regional', 'Rio de Janeiro, Brazil', 'latam'],
    ['2027-04-03', '2027-04-04', 'regional', 'Toronto Regional', 'Toronto, Canada', 'na'],
    ['2027-04-10', '2027-04-11', 'special', 'Lisbon Special', 'Lisbon, Portugal', 'eu'],
    ['2027-04-10', '2027-04-11', 'regional', 'Monterrey Regional', 'Monterrey, Mexico', 'latam'],
    ['2027-04-17', '2027-04-18', 'regional', 'Milwaukee Regional', 'Milwaukee, USA', 'na'],
    ['2027-04-24', '2027-04-25', 'special', 'Lima Special', 'Lima, Peru', 'latam'],
    ['2027-05-08', '2027-05-09', 'regional', 'Prague Regional', 'Prague, Czechia', 'eu'],
    ['2027-05-08', '2027-05-09', 'regional', 'Porto Alegre Regional', 'Porto Alegre, Brazil', 'latam'],
    ['2027-05-22', '2027-05-23', 'regional', 'Utrecht Regional', 'Utrecht, Netherlands', 'eu'],
    ['2027-05-29', '2027-05-30', 'regional', 'San Diego Regional', 'San Diego, USA', 'na'],
    ['2027-05-29', '2027-05-30', 'regional', 'Melbourne Regional', 'Melbourne, Australia', 'oce'],
    ['2027-06-05', '2027-06-06', 'special', 'Bologna Special', 'Bologna, Italy', 'eu'],
    ['2027-06-18', '2027-06-20', 'intl', 'North America International (NAIC)', 'Chicago, USA', 'na'],
    ['2027-08-13', '2027-08-15', 'worlds', 'World Championships', 'Singapore', 'int']
  ].map(([start, end, tier, name, place, zone]) => ({ start, end, tier, name, place, zone }));
  /** Los oficiales que tocan un día (f = 'all' | 'eu' = Europa + Internacionales + Mundial | 'big' = solo Internacionales y Mundial | 'none'). */
  function officialOn(day, f = 'all') {
    if (f === 'none') return [];
    return OFFICIAL.filter(o => day >= o.start && day <= o.end && (f === 'all' || o.tier === 'intl' || o.tier === 'worlds' || (f === 'eu' && o.zone === 'eu')));
  }
  const GROUPS = [['lc', 'League Challenge', 4], ['cup', 'League Cup', 4], ['online', 'Online', 4], ['ri', 'Regional + International', 5], ['worlds', 'World Championship', 1]];
  /** CP y premio oficial ($) de la tabla por tier y puesto, con el cupo mínimo de jugadores (sin asistentes, no se comprueba). */
  function cpFor(tier, place, players) {
    const p = +place;
    if (!p || !TIER[tier] || !TIER[tier].off) return { cp: 0, usd: 0, kick: false };
    const row = CP_TABLE.find(r => r[0] === tier && p >= r[1] && p <= r[2]);
    if (!row) return { cp: 0, usd: 0, kick: false };
    if (players && +players < row[4]) return { cp: 0, usd: 0, kick: true };
    return { cp: row[3], usd: row[5], kick: false };
  }
  /** Temporada VGC de un día: de septiembre a agosto (sep 2026 – ago 2027 = temporada 2027). */
  const seasonOf = d => { const x = parseDay(d); return x.getMonth() >= 8 ? x.getFullYear() + 1 : x.getFullYear(); };
  const costOf = t => { const c = t.costs || {}; return ['travel', 'lodging', 'food', 'other'].reduce((a, k) => a + (+c[k] || 0), 0); };
  /** Un torneo con sus números: CP (el tuyo o el de la tabla), premio oficial en €, coste total y beneficio. */
  function tour(t, plan) {
    const c = cfgOf(plan), tb = cpFor(t.tier, t.place, t.players);
    const cp = t.cp != null && t.cp !== '' ? +t.cp : tb.cp;
    const prize = tb.usd / (c.rate || 1);
    const cost = (+t.entry || 0) + costOf(t);
    const won = prize + (+t.extra || 0);
    return { ...t, cpCalc: tb.cp, cp, kick: tb.kick, prize, won, cost, net: won - cost, off: !!(TIER[t.tier] && TIER[t.tier].off), group: (TIER[t.tier] || TIER.other).g };
  }
  /** Resumen de temporada con el Best Finish Limit de cada grupo. */
  function seasonSum(list, plan) {
    const ts = list.map(t => tour(t, plan));
    const groups = GROUPS.map(([g, n, bfl]) => {
      const inG = ts.filter(t => t.group === g).sort((a, b) => b.cp - a.cp || String(a.date).localeCompare(String(b.date)));
      const count = inG.slice(0, bfl);
      return { g, n, bfl, played: inG.length, counted: count.length, cp: count.reduce((a, t) => a + t.cp, 0), ids: count.map(t => t.id) };
    });
    const invite = ts.some(t => (t.tier === 'regional' && +t.place === 1) || (t.tier === 'intl' && +t.place >= 1 && +t.place <= 4));
    return {
      list: ts, groups, cp: groups.reduce((a, g) => a + g.cp, 0), n: ts.length, off: ts.filter(t => t.off).length,
      won: ts.reduce((a, t) => a + t.won, 0), cost: ts.reduce((a, t) => a + t.cost, 0), net: ts.reduce((a, t) => a + t.net, 0), invite
    };
  }

  /** Duración en texto: 90 → «1h30». */
  const dur = m => { m = Math.round(+m || 0); const h = Math.floor(m / 60), r = m % 60; return h ? `${h}h${r ? pad(r) : ''}` : `${r}'`; };
  /** «2h30», «1h», «45'», «1:30», «90» → minutos. */
  function parseDur(v) {
    if (typeof v === 'number') return v < 1 ? Math.round(v * 1440) : Math.round(v); // fracción de día (Excel) o minutos
    const s = String(v || '').trim().toLowerCase();
    let m = s.match(/^(\d+)\s*h\s*(\d+)?/); if (m) return +m[1] * 60 + (+m[2] || 0);
    m = s.match(/^(\d+):(\d{2})/); if (m) return +m[1] * 60 + +m[2];
    m = s.match(/^(\d+)\s*['m]?$/); if (m) return +m[1];
    return 0;
  }

  return { ordOf, ordCmp, planOfS: planMin, credit, FULL, OFFICIAL, OFFICIAL_SRC, officialOn, ratio, ratioLight, ratioAdvice, ratioTxt, PILLARS, PK, TYPES, TYPE, FOCUS, DURS, CFG, CP_TABLE, TIERS, TIER, GROUPS, dayOf, isDay, parseDay, addDays, weekOf, diffDays, today, cfgOf, zero, sum, split, round5, stateOf, dayCount, tracked, realMin, planMin, estimate, week, light, lastPlay, next, pendingPast, reg, regOf, goalsOf, goalsSum, cpFor, seasonOf, tour, seasonSum, dur, parseDur };
})();
if (typeof module !== 'undefined') module.exports = Season;
