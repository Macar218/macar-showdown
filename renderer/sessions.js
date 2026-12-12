'use strict';
/*
 * Macar Showdown · sesiones y equipo con el que juegas.
 * Una sesión es un rato de práctica con un objetivo (y, si la planeas, un día). Se empieza con «Empezar» y se cierra
 * con «Cerrar sesión» (si cumpliste el objetivo, lo que hiciste y lo que te llevas). Mientras está abierta, el
 * cronómetro de la barra de abajo cuenta el tiempo de lo que le digas que estás haciendo (Jugar, Juego serio, Análisis
 * o TB); la duración y el reparto salen de ahí. Sin horas fijas: no hay que planear cuánto.
 * No va atada a un equipo: dentro puedes cambiar de equipo y cada partida guarda con cuál la jugaste.
 */
/* global api, DB, P, $, SET, Calc, F, load, show, W2, Season, Home, newId, I18N, M */

const Sess = (() => {
  async function list() { const v = await DB.get('sesiones'); return Array.isArray(v) ? v : []; }
  async function save(all) { await DB.set('sesiones', all); }
  /*
   * Los cambios van de uno en uno: si dos se cruzaban (el cronómetro guardando mientras borrabas una), el segundo
   * escribía la lista que había leído antes y la sesión borrada volvía a salir.
   */
  let chain = Promise.resolve();
  const one = f => { const p = chain.then(f); chain = p.catch(() => {}); return p; };
  async function current() { return SET.sessionId ? (await list()).find(s => s.id === SET.sessionId) || null : null; }
  const MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const en = () => typeof I18N !== 'undefined' && I18N.lang === 'en';
  /** «Sesión 20 Noviembre 2026» (del día que digas). */
  function defName(day) {
    const d = day ? Season.parseDay(day) : new Date();
    return `${en() ? 'Session' : 'Sesión'} ${d.getDate()} ${(en() ? MON : MES)[d.getMonth()]} ${d.getFullYear()}`;
  }

  async function paintButton() {
    const s = await current();
    const t = SET.teamId ? await P.teamById(SET.teamId) : null;
    $('#sessName').textContent = s ? s.name : 'Sin sesión';
    $('#sessTeam').textContent = t ? t.name : 'Sin equipo';
    $('#sessBtn').classList.toggle('none', !s);
    const en = typeof I18N !== 'undefined' && I18N.lang === 'en';
    $('#sessBtn').title = en
      ? `${s ? `Your session: ${s.name}${s.goal ? ` · ${s.goal}` : ''}.` : 'No session: matches count in «All».'} Playing with: ${t ? t.name : 'no team'}. Click to see your plan and your sessions.`
      : `${s ? `Tu sesión: ${s.name}${s.goal ? ` · ${s.goal}` : ''}.` : 'Sin sesión: las partidas cuentan en «Todas».'} Juegas con: ${t ? t.name : 'ningún equipo'}. Pulsa para ver tu plan y tus sesiones.`;
  }

  /** Abrir (o seguir con) una sesión: se cuenta su tiempo, sigue con su equipo y el Dashboard enseña sus partidas. */
  async function open(id) {
    // Solo una abierta: la que estaba abierta (si es otra) se queda como estaba, sin contar más tiempo.
    const s = !id ? null : await one(async () => {
      const all = await list(), x = all.find(y => y.id === id);
      if (!x) return null;
      if (x.state !== 'open') { x.state = 'open'; x.realDay = x.realDay || Season.today(); x.startedAt = x.startedAt || Date.now(); }
      if (!x.teamId && SET.teamId) x.teamId = SET.teamId;
      x.used = Date.now(); x.up = Date.now();
      await save(all);
      return x;
    });
    await flush();
    setAct(s ? 'play' : 'pause');
    const patch = { sessionId: s ? s.id : '' };
    if (s && s.teamId && (await P.teamById(s.teamId))) patch.teamId = s.teamId;
    Object.assign(SET, await api.setSettings(patch));
    if (patch.teamId) Calc.setTeams(patch.teamId);
    if (!s) F.scope = 'all'; // El Dashboard sale con todas tus partidas; «Esta sesión» la eliges tú arriba.
    F.team = ''; F.sid = '';
    await paintButton();
    load();
    return s;
  }
  /** Sesión nueva: si es para hoy y empiezas ya, se abre; si es para otro día, queda prevista. */
  async function create(o, start) {
    const day = o.day && Season.isDay(o.day) ? o.day : Season.today();
    const s = {
      id: newId('s'), name: String(o.name || defName(day)).slice(0, 80), goal: String(o.goal || '').trim().slice(0, 900),
      teamId: o.teamId != null ? o.teamId : SET.teamId || '', type: Season.TYPE[o.type] ? o.type : 'play',
      day: o.planned === false ? '' : day, planMin: o.planned === false ? 0 : Math.max(0, +o.planMin || 0), state: 'plan',
      realDay: '', realMin: 0, min: null, track: null, ok: null, notes: '', other: '', lesson: '', created: Date.now(), up: Date.now()
    };
    await one(async () => save([s, ...(await list())]));
    if (start) await open(s.id);
    return s;
  }
  /** Cambiar campos de una sesión. */
  function update(id, patch) {
    return one(async () => {
      const all = await list(), s = all.find(x => x.id === id);
      if (!s) return null;
      Object.assign(s, patch, { up: Date.now() });
      await save(all);
      if (id === SET.sessionId) paintButton();
      return s;
    });
  }
  /** Cerrar la sesión: queda hecha con lo que pongas (y deja de contar el tiempo). */
  async function finish(id, patch) {
    await flush();
    const s = await update(id, { ...patch, state: 'done' });
    if (SET.sessionId === id) await open('');
    return s;
  }
  /** Borrar una sesión. Sus partidas se quedan (sin sesión). */
  async function remove(id) {
    const s = await one(async () => {
      const all = await list(), x = all.find(y => y.id === id);
      if (!x) return null;
      await save(all.filter(y => y.id !== id));
      return x;
    });
    if (!s) return;
    if (pend.id === id) pend = { id: '', m: Season.zero() };
    if (typeof M !== 'undefined' && M.some(m => m.session === id)) await api.clearSession(id);
    if (SET.sessionId === id) await open('');
  }

  /** Cambiar el equipo con el que juegas. La sesión abierta lo recuerda (al volver a ella, sigue con este). */
  async function useTeam(id) {
    Object.assign(SET, await api.setSettings({ teamId: id || '' }));
    if (SET.sessionId) await one(async () => { const all = await list(), x = all.find(s => s.id === SET.sessionId); if (x && x.teamId !== id) { x.teamId = id || ''; x.up = Date.now(); await save(all); } });
    if (id && typeof Calc !== 'undefined') Calc.setTeams(id);
    if (typeof MyTeam !== 'undefined') MyTeam.side();
    await paintButton();
    load();
  }

  /*
   * ---------- cronómetro de la sesión abierta ----------
   * Tú dices qué estás haciendo (Jugar, Juego serio, Análisis o TB) en la barra de abajo y cuenta para eso hasta que
   * cambies o pauses. Al abrir la app empieza en pausa. Si pasas 20 minutos sin tocar el ordenador, se pausa solo.
   */
  let act = 'pause';
  const getAct = () => act;
  function setAct(k) {
    act = Season.PK.includes(k) ? k : 'pause';
    if (typeof Home !== 'undefined' && Home.bar) Home.bar();
  }
  // Lo contado se guarda cada 5 minutos (y al cambiar de actividad, al cerrar la sesión o la app).
  let last = Date.now(), pend = { id: '', m: Season.zero() }, ticks = 0, idlePaused = false;
  function flush() {
    return one(async () => {
      if (!pend.id || !Season.sum(pend.m)) return;
      const { id, m } = pend;
      pend = { id, m: Season.zero() };
      const all = await list(), s = all.find(x => x.id === id);
      if (!s) return;
      s.track = { ...Season.zero(), ...(s.track || {}) };
      for (const k of Season.PK) s.track[k] = Math.round((s.track[k] + m[k]) * 100) / 100;
      await save(all);
    });
  }
  /** Minutos medidos de la sesión, con lo que aún no se ha guardado. */
  function trackOf(s) {
    const t = { ...Season.zero(), ...((s && s.track) || {}) };
    if (s && pend.id === s.id) for (const k of Season.PK) t[k] += pend.m[k];
    return t;
  }
  async function tick() {
    const now = Date.now(), dt = Math.min(2, (now - last) / 60000); // minutos desde la última vez (como mucho 2: si el ordenador durmió, no cuenta)
    last = now;
    if (W2 || !SET.sessionId || act === 'pause') return;
    const idle = await api.idle().catch(() => 0);
    if (idle > 1200) { idlePaused = true; setAct('pause'); return; }
    const s = await current();
    if (!s || (s.state && s.state !== 'open')) return;
    if (pend.id !== s.id) { await flush(); pend = { id: s.id, m: Season.zero() }; }
    pend.m[act] += dt;
    if (++ticks % 20 === 0) await flush();
    if (typeof Home !== 'undefined' && Home.tick) Home.tick(s);
  }
  const wasIdle = () => { const v = idlePaused; idlePaused = false; return v; };
  window.addEventListener('beforeunload', () => { flush(); });
  if (!W2) setInterval(tick, 15000);

  $('#sessBtn').addEventListener('click', () => show('inicio'));
  DB.onChange(k => { if (k === 'sesiones' || k === 'equipos') paintButton(); });
  paintButton();
  return { list, save, current, open, create, update, finish, remove, useTeam, paintButton, defName, flush, trackOf, act: getAct, setAct, wasIdle };
})();

/*
 * Aviso de sesión prevista (0.36): si una sesión de hoy tiene hora y aún no está empezada, a esa hora
 * sale un aviso del sistema (y uno dentro de la app). Una vez por sesión y hora. Solo en la ventana principal.
 */
(() => {
  if (typeof window === 'undefined' || new URLSearchParams(location.search).get('w') === '2') return;
  const KEY = 'msSessAviso';
  const seen = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
  async function check() {
    try {
      if (typeof Season === 'undefined' || typeof Sess === 'undefined') return;
      const today = Season.today(), now = new Date(), hm = now.getHours() * 60 + now.getMinutes();
      const L = ((await Sess.list()) || []).filter(s => s.day === today && /^\d\d:\d\d$/.test(s.time || '') && Season.stateOf(s, SET.sessionId) === 'plan');
      const S = seen(); let ch = false;
      for (const s of L) {
        const [h, m] = s.time.split(':').map(Number), at = h * 60 + m, k = `${s.id}|${today}|${s.time}`;
        if (S[k] || hm < at || hm > at + 30) continue;
        S[k] = Date.now(); ch = true;
        const en = typeof I18N !== 'undefined' && I18N.lang === 'en';
        const n0 = (Season.TYPE && Season.TYPE[s.type] || {}).n || s.name || '', name = typeof I18N !== 'undefined' && I18N.t ? I18N.t(n0) : n0;
        const body = en ? `It's ${s.time}: time for your session${name ? ` (${name})` : ''}${s.planMin > 0 ? `, ${Season.dur(s.planMin)}` : ''}.` : `Son las ${s.time}: toca tu sesión${name ? ` (${name})` : ''}${s.planMin > 0 ? `, ${Season.dur(s.planMin)}` : ''}.`;
        try { const n = new Notification('Macar Showdown', { body, silent: false }); n.onclick = () => { window.focus(); if (typeof show === 'function') show('inicio'); }; } catch (e) { /* sin avisos del sistema */ }
        if (typeof Undo !== 'undefined' && Undo.toast) Undo.toast(body.replace(/[<&]/g, ''), false);
      }
      if (ch) { for (const k of Object.keys(S)) if (Date.now() - S[k] > 3 * 864e5) delete S[k]; localStorage.setItem(KEY, JSON.stringify(S)); }
    } catch (e) { /* nada */ }
  }
  window.addEventListener('load', () => { setTimeout(check, 5000); setInterval(check, 30000); });
  window.__sessAviso = check;
})();
