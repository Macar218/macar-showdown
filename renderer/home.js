'use strict';
/*
 * Macar Showdown · Inicio: tu plan de temporada (la primera sección del menú; la app se abre aquí).
 * Pestañas:
 *   Hoy        · tu sesión (en curso, la próxima prevista o empezar una ya), cómo va la semana y tu foco
 *                (lo último que te has llevado, el error que más repites y lo que tienes por analizar).
 *   Semana     · lo que quieres hacer esa semana (objetivo de horas, foco, plan y nota) y sus sesiones.
 *   Calendario · el mes con tus sesiones (previstas, hechas, saltadas o no previstas), partidas y torneos.
 *   Temporada  · cada regulación con sus números y tu valoración, y las reglas del plan.
 *   Torneos    · tus torneos con CP (Best Finish Limit), premios y gastos.
 * El cronómetro de la sesión abierta está en el menú lateral (#sessTimer): tú eliges qué estás haciendo (TB / Estudio,
 * Jugar volumen, Jugar serio o Análisis). Sin horas fijas: el objetivo de horas de cada semana es opcional; lo que
 * cuenta es el reparto (tipos de sesión y estudio del periodo en Temporada). Los cálculos están en season.js.
 */
/* global $, $$, esc, spr, api, DB, P, M, SET, F, Sess, Season, Stats, Dash, VIEWS, VIEW, show, load, closeModal, I18N, W2, Undo, Viewer, syncRegFromPlan, Calc */

const Home = (() => {
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { /* nada */ } return null; };
  const TABS = [['hoy', 'Hoy'], ['semana', 'Semana'], ['cal', 'Calendario'], ['temp', 'Temporada'], ['torneos', 'Torneos']];
  const ICO = {
    hoy: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
    semana: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M7 14h4"/>',
    cal: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M7 14h2M11 14h2M15 14h2M7 17h2M11 17h2"/>',
    temp: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    torneos: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8"/>'
  };
  const t0 = Season.today();
  const H = {
    tab: TABS.some(([k]) => k === ls('msHomeTab')) ? ls('msHomeTab') : 'hoy',
    week: Season.weekOf(t0), month: t0.slice(0, 7), day: t0, off: ['all', 'eu', 'big', 'none'].includes(ls('msCalOff')) ? ls('msCalOff') : 'all',
    quick: { type: 'play', goal: '', dur: 120 }, more: false, add: { day: t0, type: 'play', dur: 120, goal: '' },
    reg: '', season: Season.seasonOf(t0), msg: '', imp: [],
    tf: { type: '', team: '', state: 'all', more: false } // filtros de Temporada
  };
  const EN = () => typeof I18N !== 'undefined' && I18N.lang === 'en';
  const LOC = () => (EN() ? 'en-GB' : 'es-ES');
  const fd = (d, o) => Season.parseDay(d).toLocaleDateString(LOC(), o);
  const dShort = d => fd(d, { weekday: 'short', day: 'numeric', month: 'short' });
  const num = (v, dec = 1) => (Math.round((+v || 0) * 10 ** dec) / 10 ** dec).toLocaleString(LOC());
  const hrs = h => `${num(h)} h`;
  const pctS = v => (v == null ? '—' : `${Math.round(v * 100)}%`);
  const eur = v => `${(Math.round((+v || 0) * 100) / 100).toLocaleString(LOC(), { minimumFractionDigits: 0, maximumFractionDigits: 2 })} €`;
  const typeN = k => (Season.TYPE[k] || {}).n || 'Sesión';
  /** Para títulos con texto tuyo dentro: se traduce solo lo de la app. */
  const tt = s => (typeof I18N !== 'undefined' ? I18N.tr(s) : s);
  const PIL = Object.fromEntries(Season.PILLARS);
  const ST = { plan: 'Prevista', open: 'En curso', done: 'Hecha', skip: 'Saltada', extra: 'No prevista' };
  const mine = () => M.filter(s => s.me);
  /** Lo que trajo la importación: una línea por archivo (así se traduce cada una). */
  const impMsg = () => H.imp.map(x => `<span class="note">${esc(x)}</span>`).join('');

  /* ---------- datos ---------- */
  const normPlan = p => ({ cfg: { ...((p && p.cfg) || {}) }, weeks: { ...((p && p.weeks) || {}) }, regs: Array.isArray(p && p.regs) ? p.regs.slice() : [] });
  // Los guardados del plan van de uno en uno: la nota y «cómo fue la semana» a la vez no se pisan.
  let planQ = Promise.resolve();
  function savePlan(fn) { const r = planQ.then(async () => { const p = normPlan(await DB.get('plan')); fn(p); await DB.set('plan', p); return p; }); planQ = r.catch(() => {}); return r; }
  async function data() {
    const [sess, plan, tours, teams] = await Promise.all([Sess.list(), DB.get('plan'), DB.get('misTorneos'), P.teams()]);
    const openId = SET.sessionId || '';
    // La sesión abierta, con lo que el cronómetro aún no ha guardado.
    const list = sess.map(s => (s.id === openId ? { ...s, track: Sess.trackOf(s) } : s));
    return { sess: list, plan: normPlan(plan), tours: Array.isArray(tours) ? tours : [], teams: (Array.isArray(teams) ? teams : []).filter(t => t && t.side === 'me' && P.inReg(t, P.regCur())), openId };
  }
  const stateX = (s, d) => { const st = Season.stateOf(s, d.openId); return st === 'done' && !(s.planMin > 0) ? 'extra' : st; };

  /* ---------- piezas ---------- */
  const tabs = () => `<div class="seg dtabs hmtabs">${TABS.map(([k, l]) => `<button data-hmtab="${k}" aria-pressed="${H.tab === k}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICO[k]}</svg>${l}</button>`).join('')}</div>`;
  /** Barra de los cuatro pilares (minutos). */
  function pillBar(m, scale) {
    const tot = Season.sum(m), max = scale || tot;
    if (!tot) return '<div class="hmpbar empty"></div>';
    return `<div class="hmpbar">${Season.PK.filter(k => m[k] > 0).map(k => `<i class="p-${k}" style="width:${(m[k] / max) * 100}%" title="${PIL[k]}: ${Season.dur(m[k])}"></i>`).join('')}</div>`;
  }
  const legend = () => `<div class="hmleg">${Season.PILLARS.map(([k, n]) => `<span><i class="p-${k}"></i>${n}</span>`).join('')}</div>`;
  const typeOpts = sel => Season.TYPES.map(t => `<option value="${t.k}"${t.k === sel ? ' selected' : ''} title="${esc(t.d)}">${t.n}</option>`).join('');
  const durOpts = (sel, none) => `${none ? `<option value="0"${!+sel ? ' selected' : ''}>Sin prever</option>` : ''}${Season.DURS.map(m => `<option value="${m}"${+sel === m ? ' selected' : ''}>${Season.dur(m)}</option>`).join('')}${sel && !Season.DURS.includes(+sel) && +sel ? `<option value="${+sel}" selected>${Season.dur(sel)}</option>` : ''}`;
  const teamOpts = (d, sel) => `<option value="">El que tengas puesto</option>${d.teams.map(t => `<option value="${esc(t.id)}"${t.id === sel ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}`;

  /** Una sesión en lista (Semana, Calendario, Hoy). */
  function sessRow(s, d) {
    const st = stateX(s, d), r = Season.realMin(s, M, d.openId), day = Season.dayCount(s, d.openId);
    const btns = st === 'plan' ? `<button class="btn sm primary" data-hm="start" data-id="${esc(s.id)}">▶ <span>Empezar</span></button><button class="btn sm" data-hm="skip" data-id="${esc(s.id)}" title="No la hiciste: queda como saltada">Saltada</button>`
      : st === 'open' ? `<button class="btn sm primary" data-hm="close" data-id="${esc(s.id)}">Cerrar sesión</button>` : '';
    const ng = mine().filter(m => m.session === s.id).length;
    const games = ng ? `<button class="btn sm" data-hm="sgames" data-id="${esc(s.id)}" title="Ver sus partidas en el Dashboard">${ng === 1 ? '1 partida' : `${ng} partidas`}</button>` : '';
    return `<div class="hmsess st-${st}">
      <span class="hmsday">${day ? esc(dShort(day)) : '—'}</span>
      <span class="hmstype"><b>${typeN(s.type)}</b><small class="nolang">${esc(s.name)}</small></span>
      <span class="hmsdur">${s.planMin > 0 ? `<span><small>Previsto</small> ${Season.dur(s.planMin)}</span>` : ''}${(st === 'done' || st === 'open' || st === 'extra') && r.total ? `<span><small>Hecho</small> ${Season.dur(r.total)}${r.est ? '<sup title="Estimado por tus partidas">*</sup>' : ''}</span>` : ''}</span>
      <span class="hmsgoal">${goalList(s) || '<span class="note">Sin objetivo</span>'}</span>
      <span class="hmsst"><span class="hmstate st-${st}">${ST[st]}</span></span>
      <span class="hmsact">${games}${btns}<button class="btn sm ibtn" data-hm="edit" data-id="${esc(s.id)}" title="Ver o cambiar la sesión">✎</button><button class="btn sm ibtn danger" data-hm="del" data-id="${esc(s.id)}" title="Borrar la sesión (sus partidas se quedan)">✕</button></span></div>`;
  }

  /* ---------- Hoy ---------- */
  function focusData(d) {
    const ms = mine().sort((a, b) => b.endedAt - a.endedAt);
    const W = Stats.whyCount(ms.filter(s => s.result === 'loss').slice(0, 20));
    const lab = k => (Stats.WHY.find(w => w.k === k) || {})[EN() ? 'en' : 'es'] || k;
    const errs = Object.entries(W.n).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => ({ k, n, label: lab(k) }));
    const err = errs[0] || null;
    const les = [
      ...d.sess.filter(s => String(s.lesson || '').trim()).map(s => ({ t: Season.parseDay(Season.dayCount(s, d.openId) || Season.today()).getTime() + 1, text: s.lesson.trim(), from: 's', sid: s.id })),
      ...Stats.whyCount(ms).lessons.map(x => ({ t: x.t, text: x.text, id: x.id, result: x.result, from: 'm' }))
    ].sort((a, b) => b.t - a.t).slice(0, 5);
    const toAn = ms.filter(s => s.mark && s.mark.a === true).length;
    // Tus objetivos: de tus últimas sesiones cerradas en las que marcaste si lo cumpliste.
    const closed = d.sess.filter(s => Season.stateOf(s, d.openId) === 'done' && Season.goalsOf(s).some(g => g.ok === true || g.ok === false))
      .sort((a, b) => String(Season.dayCount(b, d.openId)).localeCompare(String(Season.dayCount(a, d.openId)))).slice(0, 10);
    const CG = closed.flatMap(s => Season.goalsOf(s).filter(g => g.ok === true || g.ok === false));
    const goals = { n: CG.length, ok: CG.filter(g => g.ok === true).length };
    return { err, errs, an: W.done, les, toAn, goals, closed };
  }
  /** Nombres cortos de los tipos (la semana en pequeño de Hoy). */
  const TSHORT = { play: 'Jugar', serious: 'Serio', tbplay: 'TB + Jugar', tb: 'TB', tbp: 'TB + Jugar', tbs: 'TB + Serio', oplay: 'Solo jugar', oserious: 'Solo serio', oan: 'Solo análisis', coach: 'Coaching', tour: 'Torneo', free: 'Libre' };
  /**
   * Objetivos de una sesión (0.35.6: varios, cada uno con su ✔ / ✘): una línea por objetivo; pulsar la marca la cambia
   * (sin marcar → ✔ → ✘). ro = solo mirar.
   */
  function goalList(s, ro) {
    const G = Season.goalsOf(s);
    if (!G.length) return '';
    return `<span class="hmgl">${G.map((g, i) => { const m = g.ok === true ? '✔' : g.ok === false ? '✘' : '○', c = g.ok === true ? 'ok' : g.ok === false ? 'ko' : '';
      return `<span class="hmgli ${c}">${ro ? `<i>${m}</i>` : `<button type="button" class="hmglk" data-hmsg="${esc(s.id)}|${i}" title="Pulsa para marcarlo: ✔ cumplido, ✘ no cumplido o sin marcar">${m}</button>`}<span class="nolang">${esc(g.t)}</span></span>`; }).join('')}</span>`;
  }
  /** Varios objetivos escritos en un campo: separados por «;». */
  const goalsIn = v => String(v || '').split(/[;\n]/).map(x => x.trim()).filter(Boolean).join('\n').slice(0, 900);
  /** Las sesiones de un día: las que cuentan ese día y las previstas para ese día. */
  const sessOfDay = (d, day) => d.sess.filter(s => Season.dayCount(s, d.openId) === day || (Season.stateOf(s, d.openId) === 'plan' && s.day === day)).sort(Season.ordCmp);
  /** Formulario de Hoy: tipo, duración y objetivo, con «Empezar ahora» y «Planear para hoy». */
  function todayForm(fo, title, closable) {
    return `<div class="hyform"><span class="hyformh"><b class="hyformt">${title}</b>${closable ? '<button class="btn sm ibtn" data-hm="lesstoday" title="Cerrar: no quiero otra sesión">✕</button>' : ''}</span>
      <div class="hmline"><label class="field">Tipo<select id="hmQType">${typeOpts(H.quick.type)}</select></label>
        <label class="field">Duración<select id="hmQDur">${durOpts(H.quick.dur, true)}</select></label>
        <label class="field hmgrow">Objetivos<input id="hmQGoal" type="text" maxlength="900" value="${esc(H.quick.goal)}" placeholder="${fo.err ? esc(`Ej.: menos errores de ${fo.err.label}`) : 'Ej.: jugar 10 partidas con Trick Room; revisar las derrotas'}"></label></div>
      <div class="row-btns"><button class="btn primary" data-hm="quick">▶ <span>Empezar ahora</span></button><button class="btn" data-hm="plantoday" title="Queda prevista para hoy: la empiezas cuando quieras">+ <span>Planear para hoy</span></button></div></div>`;
  }
  /** Una tarea de «Qué toca hoy»: una sesión prevista, hecha o saltada. */
  function taskHTML(s, d, first, up) {
    const st = stateX(s, d), r = Season.realMin(s, M, d.openId), id = esc(s.id);
    const ck = st === 'plan' ? '<i class="hyck"></i>' : st === 'skip' ? '<i class="hyck skip">–</i>' : '<i class="hyck ok">✔</i>';
    const goal = s.goal ? `<span class="hytg">${goalList(s)}</span>` : st === 'plan' ? '<button class="clink" data-hm="edit" data-id="' + id + '">Sin objetivo: ponle uno</button>' : '';
    const time = st === 'plan' ? (s.planMin > 0 || s.time ? `<span class="hytm">${s.time ? `${esc(s.time)}${s.planMin > 0 ? ' · ' : ''}` : ''}${s.planMin > 0 ? Season.dur(s.planMin) : ''}</span>` : '') : r.total ? `<span class="hytm"><b>${Season.dur(r.total)}</b>${s.planMin > 0 ? ` <small>/ ${Season.dur(s.planMin)}</small>` : ''}</span>` : '';
    const delB = `<button class="btn sm ibtn danger" data-hm="del" data-id="${id}" title="Borrar la sesión (sus partidas se quedan)">✕</button>`;
    const gs = Season.goalsSum(s);
    const res = gs.n && (gs.ok || gs.ko) ? `<b class="${gs.all === true ? 'hmok' : gs.ko ? 'hmko' : ''}" title="Objetivos cumplidos">✔ ${gs.ok}/${gs.n}</b>` : '';
    const upB = up ? `<button class="btn sm ibtn" data-hm="up" data-id="${id}" title="Hacerla antes (cambiar el orden del día)">↑</button>` : '';
    const btns = st === 'plan' ? `${upB}<button class="btn sm${first ? ' primary' : ''}" data-hm="start" data-id="${id}">▶ <span>Empezar</span></button><button class="btn sm ibtn" data-hm="edit" data-id="${id}" title="Cambiar la sesión">✎</button><button class="btn sm ibtn" data-hm="skip" data-id="${id}" title="Hoy no la haces: queda como saltada">⤼</button>${delB}`
      : `<button class="btn sm ibtn" data-hm="edit" data-id="${id}" title="Ver o cambiar la sesión">✎</button>${delB}`;
    return `<div class="hytask st-${st} t-${esc(s.type || 'play')}">${ck}<div class="hytb"><span class="hytt"><b>${typeN(s.type)}</b>${time}<i class="hmstate st-${st}">${ST[st]}</i>${res}</span>${goal}${st === 'plan' ? splitHTML(s) : ''}${s.lesson ? `<small class="hmbl">💡 <span class="nolang">${esc(s.lesson)}</span></small>` : ''}</div><span class="hyta">${btns}</span></div>`;
  }
  /** Una sesión prevista de un día que ya pasó: «La hice» (cerrarla), saltada o borrarla. */
  function pastRow(s) {
    const id = esc(s.id);
    return `<div class="hytask st-plan t-${esc(s.type || 'play')} hypast"><i class="hyck"></i><div class="hytb"><span class="hytt"><b>${typeN(s.type)}</b><span class="hytm">${esc(dShort(s.day))}${s.planMin > 0 ? ` · ${Season.dur(s.planMin)}` : ''}</span></span>${s.goal ? `<span class="hytg nolang">${esc(s.goal)}</span>` : ''}</div>
      <span class="hyta"><button class="btn sm" data-hm="close" data-id="${id}" title="La hiciste: ciérrala con el tiempo y lo que te llevas">✔ <span>La hice</span></button><button class="btn sm ibtn" data-hm="skip" data-id="${id}" title="No la hiciste: queda como saltada">⤼</button><button class="btn sm ibtn danger" data-hm="del" data-id="${id}" title="Borrar la sesión (sus partidas se quedan)">✕</button></span></div>`;
  }
  function hoyHTML(d) {
    const t = Season.today(), wk = Season.week(Season.weekOf(t), d.sess, d.plan, M, d.openId);
    const lp = Season.lastPlay(d.sess, M, d.openId, t);
    const cfg = Season.cfgOf(d.plan), cur = d.sess.find(s => s.id === d.openId), past = Season.pendingPast(d.sess, t);
    const reg = Season.regOf(d.plan, t), fo = focusData(d);
    const tod = sessOfDay(d, t).filter(s => s.id !== d.openId);
    const plan = tod.filter(s => stateX(s, d) === 'plan'), done = tod.filter(s => stateX(s, d) !== 'plan');
    const nx = Season.next(d.sess.filter(s => s.day !== t), t);
    const msT = mine().filter(m => Season.dayOf(m.endedAt) === t), wT = msT.filter(m => m.result === 'win').length;
    // La frase de arriba: qué toca ahora mismo.
    const status = cur ? ['now', `<span>Estás en una sesión</span> <b>${typeN(cur.type)}</b>`]
      : plan.length ? ['plan', plan.length === 1 ? `<span>Hoy tienes 1 sesión prevista</span> <b>${typeN(plan[0].type)}</b>${plan[0].planMin > 0 ? ` <span class="hytm">${Season.dur(plan[0].planMin)}</span>` : ''}` : `<span>${`Hoy tienes ${plan.length} sesiones previstas`}</span>`]
        : done.length ? ['done', `<span>${done.length === 1 ? 'Hoy ya has hecho tu sesión' : `Hoy ya has hecho ${done.length} sesiones`}</span>`]
          : ['free', '<span>Hoy no tienes nada previsto</span>'];
    let now = '';
    if (cur) {
      const r = Season.realMin(cur, M, d.openId);
      now = `<div class="hmnow hynow"><small>Sesión en curso</small><b>${typeN(cur.type)}</b>
        ${cur.goal ? `<div class="hmgoal"><small>Objetivos</small> ${goalList(cur)}</div>` : `<button class="clink" data-hm="edit" data-id="${esc(cur.id)}">Sin objetivo: ponle uno</button>`}
        <div class="hmtimer"><span id="hmTimer">${Season.dur(r.total)}</span>${pillBar(r)}</div>
        <div class="field"><span>Ahora estás… <span class="note">(también en el menú de la izquierda)</span></span>${actBtns(cur, true)}</div>
        <div class="row-btns"><button class="btn primary" data-go="jugar">▶ <span>Ir a Jugar</span></button><button class="btn" data-hm="close" data-id="${esc(cur.id)}">Cerrar sesión</button><button class="btn sm" data-hm="edit" data-id="${esc(cur.id)}">✎ <span>Cambiar</span></button></div></div>`;
    }
    const firstPlan = !cur && plan[0] ? plan[0].id : '';
    const tasks = [...plan, ...done].map(s => taskHTML(s, d, s.id === firstPlan, plan.indexOf(s) > 0)).join('');
    const form = !cur && !plan.length ? todayForm(fo, done.length ? '¿Otra sesión hoy?' : 'Empieza o planea una sesión para hoy') : H.more ? todayForm(fo, 'Otra sesión hoy', true) : '';
    const more = (cur || plan.length) && !H.more ? '<button class="btn sm hymore" data-hm="moretoday">+ <span>Otra sesión hoy</span></button>' : '';
    // Pendiente: lo que se quedó sin cerrar y las partidas por analizar.
    const pend = [
      past.length ? `<div class="hypend"><span><b>${past.length === 1 ? '1 sesión sin cerrar' : `${past.length} sesiones sin cerrar`}</b> <span class="note">de días que ya pasaron: ¿la hiciste o no?</span></span>${past.length > 1 ? '<button class="btn sm" data-hm="skippast" title="Las previstas de días que ya pasaron quedan como saltadas">⤼ <span>Todas saltadas</span></button>' : ''}</div><div class="hytasks">${past.slice(0, H.pastAll ? 60 : 3).map(s => pastRow(s)).join('')}</div>${past.length > 3 && !H.pastAll ? `<button class="btn sm hymore" data-hm="pastall">Ver todas (${past.length})</button>` : ''}` : '',
      ...d.tours.filter(x => tState(x) === 'pending').map(x => `<div class="hypend hytpend"><span>🏆 <b class="nolang">${esc(x.name)}</b> <span class="note">${x.date === t ? 'Hoy' : esc(dShort(x.date))} · <span>¿Cómo fue?</span></span></span><button class="btn sm primary" data-hm="tedit" data-id="${esc(x.id)}">✎ <span>Rellenar</span></button></div>`),
      fo.toAn ? `<div class="hypend"><span><b>${fo.toAn === 1 ? '1 partida por analizar' : `${fo.toAn} partidas por analizar`}</b></span><button class="btn sm" data-hm="toan">🔍 <span>Analizar</span></button></div>` : ''
    ].filter(Boolean).join('');
    const gap = lp.days != null && lp.days > cfg.gap;
    const planned = wk.sessions.filter(s => s.planMin > 0).length;
    const mini = `<div class="hywk">${Array.from({ length: 7 }, (_, i) => Season.addDays(wk.k, i)).map(day => {
      const ss = sessOfDay(d, day);
      return `<button class="hywd${day === t ? ' today' : ''}${day < t ? ' past' : ''}" data-hm="weekday" data-day="${day}" title="${esc(fd(day, { weekday: 'long', day: 'numeric', month: 'long' }))}: ${ss.length ? esc(ss.map(s => `${tt(typeN(s.type))} (${tt(ST[stateX(s, d)])})`).join(', ')) : esc(tt('sin sesiones'))}"><span class="hywdn">${esc(fd(day, { weekday: 'narrow' }))}<b>${+day.slice(8)}</b></span>${ss.map(s => { const st = stateX(s, d); return `<span class="hywc st-${st} t-${esc(s.type || 'play')}">${st === 'done' || st === 'extra' ? '✔ ' : st === 'skip' ? '– ' : st === 'open' ? '● ' : ''}<span>${TSHORT[s.type || 'play'] || typeN(s.type)}</span></span>`; }).join('')}</button>`;
    }).join('')}</div>`;
    return `<div class="hyhead st-${status[0]}"><div class="hydate"><small>Hoy</small><b>${esc((x => x.charAt(0).toUpperCase() + x.slice(1))(fd(t, { weekday: 'long', day: 'numeric', month: 'long' })))}</b></div><p class="hystat">${status[1]}</p><span style="flex:1"></span>${msT.length ? `<button class="btn sm" data-hm="dgames" data-day="${t}" title="Tus partidas de hoy en el Dashboard"><span>${msT.length === 1 ? '1 partida hoy' : `${msT.length} partidas hoy`}</span> · ${wT}-${msT.length - wT}</button>` : ''}</div>
    <div class="hmgrid hytoday">
      <div class="card hmcard hyday"><h2>Qué toca hoy</h2>
        ${now}
        ${tasks ? `<div class="hytasks">${tasks}</div>` : ''}
        ${form}${more}
        ${!cur && !plan.length && nx ? `<p class="hynext"><small>Tu próxima sesión</small> <b>${typeN(nx.type)}</b> <span>${esc(dShort(nx.day))}${nx.planMin > 0 ? ` · ${Season.dur(nx.planMin)}` : ''}</span><button class="btn sm" data-hm="start" data-id="${esc(nx.id)}" title="Empezarla ahora">▶ <span>Empezarla ya</span></button></p>` : ''}
        ${pend ? `<div class="hypends"><h3>Pendiente</h3>${pend}</div>` : ''}
        ${(nt => (nt ? `<p class="hynext hytnext"><small>Tu próximo torneo</small> 🏆 <b class="nolang">${esc(nt.name)}</b> <span>${esc(dShort(nt.date))}${(n => (n === 1 ? ' · mañana' : ` · <span>dentro de ${n} días</span>`))(Season.diffDays(t, nt.date))}${nt.venue ? ` · <span class="nolang">${esc(nt.venue)}</span>` : ''}</span><button class="btn sm" data-hm="tedit" data-id="${esc(nt.id)}">✎</button></p>` : ''))(d.tours.filter(x => tState(x) === 'plan' && x.date > t).sort((a, b) => a.date.localeCompare(b.date))[0])}</div>
      <div class="card hmcard hyweek"><h2>Tu semana <span class="note">${esc(fd(wk.k, { day: 'numeric', month: 'short' }))} – ${esc(fd(wk.end, { day: 'numeric', month: 'short' }))}</span></h2>
        ${mini}
        ${progHTML(wk)}
        <dl class="kv hmkv"><dt>Sesiones</dt><dd>${`${wk.doneN} ${wk.doneN === 1 ? 'hecha' : 'hechas'} · ${planned} ${planned === 1 ? 'prevista' : 'previstas'}`}</dd>
          <dt>Objetivos</dt><dd>${goalsTxt(wk)}</dd>
          <dt>Plan cumplido</dt><dd>${pctS(wk.planOk)}</dd>
          <dt>Días sin jugar</dt><dd class="${gap ? 'hmbad' : ''}">${lp.days == null ? '—' : lp.days}${gap ? ` <span>· más de ${cfg.gap}</span>` : ''}</dd>
</dl>
        ${wk.want ? `<p class="hmwant"><small>Lo que quieres hacer</small> <span class="nolang">${esc(wk.want)}</span></p>` : ''}
        <div class="row-btns"><button class="btn sm primary" data-hmtab="semana">${planned ? 'Ver la semana' : 'Planear la semana'}</button><button class="btn sm" data-hmtab="cal">Calendario</button></div></div>
      ${focusHTML(fo, wk)}
      ${reg ? `<div class="card hmcard hmregmini"><h2>Regulación</h2><b class="nolang">${esc(reg.name)}</b><span class="note">${esc(fd(reg.start, { day: 'numeric', month: 'short' }))}${reg.end ? ` – ${esc(fd(reg.end, { day: 'numeric', month: 'short' }))}` : ''}</span>${Season.goalsSum(reg).n ? `<p class="hmgoal"><small>Objetivos</small> ${goalsCount(reg)}</p>${goalsBox(reg, true)}` : ''}<div class="row-btns"><button class="btn sm" data-hmtab="temp">Temporada</button></div></div>` : ''}
    </div>
    ${H.sync ? `<p class="note hmsync">Tus partidas y replays solo están en este ordenador. <button class="btn sm" data-hm="onedrive">Usar OneDrive</button> para verlas también en tus otros ordenadores.</p>` : ''}
    <div class="hmfoot">${d.sess.some(s => s.from === 'excel') ? '' : '<button class="btn sm" data-hm="import" title="Trae tus semanas, sesiones, regulaciones y torneos de tus Excel de Road to Worlds">Importar tus Excel…</button>'}<button class="btn sm" data-tourstart="1">Ver el tutorial</button>${impMsg()}</div>`;
  }

  /** Cómo fue la semana (lo marcas al acabarla, al lado de la nota). */
  const RATE = [['good', '👍 Bien'], ['meh', '😐 Regular'], ['bad', '👎 Mal']];
  /** «1 / 3 cumplidos» de los objetivos de la semana. */
  const goalsTxt = wk => wk.goals.n ? `<b class="${wk.goals.ok === wk.goals.n ? 'hmgood' : ''}">${wk.goals.ok} / ${wk.goals.n}</b> <span class="note">cumplidos</span>` : '<span class="note">sin objetivos</span>';
  /** Tu foco: el foco de la semana, lo que más fallas, tus objetivos y lo que te has llevado. */
  function focusHTML(fo, wk) {
    const foc = wk.focus ? (Season.FOCUS.find(f => f[0] === wk.focus) || ['', ''])[1] : '';
    const max = fo.errs.length ? fo.errs[0].n : 1;
    const errs = fo.errs.length ? `<div class="hferrs">${fo.errs.map((e, i) => `<div class="hferr${i ? '' : ' top'}"><span>${esc(e.label)}</span><span class="hferrb"><i style="width:${Math.round((e.n / max) * 100)}%"></i></span><b>${e.n}</b></div>`).join('')}</div><span class="note">${fo.an === 1 ? 'en 1 derrota analizada' : `en ${fo.an} derrotas analizadas`} · tus últimas 20</span>`
      : '<span class="note">Aún no has analizado derrotas: en la replay, pestaña Análisis, apunta qué hiciste mal.</span>';
    const g = fo.goals, pct = g.n ? Math.round((g.ok / g.n) * 100) : 0;
    const goals = g.n ? `<div class="hfgoal"><b class="hfbig ${pct >= 70 ? 'good' : pct >= 40 ? 'warn' : 'bad'}">${g.ok} / ${g.n}</b><span class="hfdots">${fo.closed.flatMap(s => Season.goalsOf(s).filter(g => g.ok != null).map(g => `<i class="${g.ok ? 'ok' : 'ko'}" title="${esc(`${tt(typeN(s.type))} · ${dShort(Season.dayCount(s, ''))} · ${g.t}`)}">${g.ok ? '✔' : '✘'}</i>`)).join('')}</span></div><span class="note">${g.n === 1 ? `${pct}% · tu última sesión cerrada` : `${pct}% · tus últimas ${g.n} sesiones cerradas, la más reciente a la izquierda`}</span>`
      : '<span class="note">Al cerrar una sesión, marca si cumpliste el objetivo: aquí ves cuántos cumples.</span>';
    const les = fo.les.length ? `<ul class="hmles hfles">${fo.les.map(x => `<li${x.id ? ` data-view="${esc(x.id)}" class="link ${x.result || ''}" title="Ver la replay"` : x.sid ? ` data-hm="edit" data-id="${esc(x.sid)}" class="link" title="Ver la sesión"` : ''}><small>${esc(dShort(Season.dayOf(x.t)))} · <span>${x.from === 's' ? 'de una sesión' : x.result === 'win' ? 'de una victoria' : x.result === 'loss' ? 'de una derrota' : 'de una partida'}</span></small><span class="nolang">${esc(x.text.slice(0, 200))}</span></li>`).join('')}</ul>`
      : '<span class="note">Cuando cierres una sesión o analices una partida, lo que te llevas sale aquí.</span>';
    return `<div class="card hmcard hyfocus"><h2>Tu foco</h2>
      <div class="hffoc${foc ? '' : ' none'}"><small>Foco de la semana</small>${foc ? `<b>${foc}</b>` : '<button class="clink" data-hmtab="semana">Sin foco: elígelo en la Semana</button>'}${fo.err ? `<span class="note">Trabaja sobre todo: <b class="hmerr">${esc(fo.err.label)}</b></span>` : ''}</div>
      <div class="hmfo"><small>Lo que más fallas</small>${errs}</div>
      <div class="hmfo"><small>Tus objetivos</small>${goals}</div>
      <div class="hmfo hyles"><small>Lo que te has llevado</small>${les}</div></div>`;
  }
  /** Horas hechas de la semana (y su objetivo si le pusiste uno). */
  function progHTML(wk) {
    // Lo que cuenta (las sesiones al 80 % o más, enteras) y, si es distinto, lo efectivo.
    const ef = Math.round(wk.effH * 60) !== Math.round(wk.doneH * 60) ? `<span class="note hmeff" title="Las sesiones hechas al 80 % o más de lo previsto cuentan lo previsto">efectivo <b>${hrs(wk.effH)}</b></span>` : '';
    if (!wk.target) return `<div class="hmbig"><b>${hrs(wk.doneH)}</b><span class="note">${wk.doneN === 1 ? '1 sesión hecha' : `${wk.doneN} sesiones hechas`}</span>${ef}</div>`;
    return `<div class="hmprog"><div class="hmprogbar"><i class="${wk.doneH >= wk.target ? 'ok' : ''}" style="width:${Math.round(wk.progress * 100)}%"></i></div><span><b>${hrs(wk.doneH)}</b> / ${hrs(wk.target)}</span>${ef}</div>`;
  }
  const SHORT = { tb: 'TB', play: 'Vol.', serious: 'Serio', an: 'Anál.' };
  /** El reparto aproximado de una sesión según su tipo (TB 25' · Jugar 20' · Análisis 15'): la teoría; luego, lo que se dé. */
  function splitHTML(s, short) {
    if (!(s.planMin > 0)) return '';
    const m = Season.planOfS(s);
    const ks = Season.PK.filter(k => m[k] > 0);
    return ks.length ? `<span class="hmsplit" title="${s.planSplit ? 'Tu reparto para esta sesión' : 'Reparto según el tipo de sesión'}">${ks.map(k => `<i class="p-${k}" title="${PIL[k]}"><span>${short ? SHORT[k] : PIL[k]}</span> <b>${Season.dur(m[k])}</b></i>`).join('')}</span>` : '';
  }
  /** Subir una sesión en su día (cuando hay varias el mismo día): cambia el orden de la lista. */
  async function moveUp(id, d) {
    const all = await Sess.list(), s = all.find(x => x.id === id);
    if (!s) return;
    const day = Season.dayCount(s, d.openId) || s.day;
    // El orden del día va en «ord» (la Semana y Hoy ordenan por él): se numeran las del día y se cambia con la de antes.
    const same = all.filter(x => (Season.dayCount(x, d.openId) || x.day) === day).sort(Season.ordCmp);
    const i = same.findIndex(x => x.id === id);
    if (i <= 0) return;
    [same[i - 1], same[i]] = [same[i], same[i - 1]];
    same.forEach((x, k) => { x.ord = k + 1; x.up = Date.now(); });
    await Sess.save(all);
  }
  /** Tus torneos: 'plan' (previsto, aún no ha llegado), 'pending' (ya ha pasado: falta cómo fue) o 'done' (jugado). Los de antes, jugados. */
  const tState = t => (!t.planned ? 'done' : Season.isDay(t.date) && t.date <= Season.today() ? 'pending' : 'plan');
  /** Los días de un torneo (de la fecha a «hasta», como mucho 7). */
  const tDays = t => { if (!Season.isDay(t.date)) return []; const out = [t.date]; if (Season.isDay(t.end)) for (let x = Season.addDays(t.date, 1); x <= t.end && out.length < 7; x = Season.addDays(x, 1)) out.push(x); return out; };
  const TST = { plan: 'Previsto', pending: 'Falta cómo fue', done: 'Jugado' };
  /** Un torneo tuyo como etiqueta (Semana y Calendario): se pulsa para verlo o rellenarlo. */
  const tChip = (t, cls) => `<button class="${cls} mine st-${tState(t)}" data-hm="tedit" data-id="${esc(t.id)}" title="${esc(`${t.name} · ${tt(TST[tState(t)])}`)}">🏆 <span class="nolang">${esc(t.name)}</span></button>`;
  /** Torneos oficiales: icono y nombre corto (EUIC, Worlds o la ciudad del Regional). */
  const OFF_ICO = { regional: '📍', special: '⭐', intl: '🌍', worlds: '👑' };
  const offShort = o => (o.tier === 'intl' ? (o.name.match(/\(([A-Z]+)\)/) || [, o.name])[1] : o.tier === 'worlds' ? 'Worlds' : o.place.split(',')[0]);
  /** Los botones del cronómetro (Hoy y el menú lateral). */
  /** Lo previsto de cada pilar en una sesión (el reparto de su tipo), o null si no tiene duración. */
  const planOf = s => (s && (s.planMin > 0 || s.planSplit) ? Season.planOfS(s) : null);
  /** Ancho de la barra de un pilar: lo hecho sobre lo previsto. */
  const barW = (done, p) => (p > 0 ? Math.min(100, Math.round((done / p) * 100)) : 0);
  function actBtns(s, big, idle) {
    const t = Sess.trackOf(s), a = Sess.act(), pl = planOf(s);
    // Cada actividad: lo hecho / lo previsto según el tipo de sesión, con su barra. Las que no tocan, más apagadas.
    return `<div class="sbacts${big ? ' big' : ''}${pl ? ' wplan' : ''}">${['tb', 'play', 'serious', 'an'].map(k => { const p = pl ? pl[k] : 0; return `<button class="sbact p-${k}${a === k ? ' on' : ''}${pl && !p ? ' noplan' : ''}" data-sbact="${k}" aria-pressed="${a === k}" title="${PIL[k]}${p ? ` · ${Season.dur(p)}` : ''}"><span class="sbl">${PIL[k]}</span><span class="sbs">${SHORT[k]}</span><span class="sbv"><b data-sbmin="${k}">${Season.dur(t[k])}</b>${p ? `<small>/ ${Season.dur(p)}</small>` : ''}</span>${p ? `<i class="sbbar"><i data-sbbar="${k}" data-plan="${p}" style="width:${barW(t[k], p)}%"></i></i>` : ''}</button>`; }).join('')}<button class="sbact pause${a === 'pause' ? ' on' : ''}${idle ? ' idle' : ''}" data-sbact="pause" aria-pressed="${a === 'pause'}" title="${idle ? 'Pausado: 20 minutos sin tocar el ordenador.' : 'Para el cronómetro'}"><span>${idle ? '⏸ Pausado (20 min sin uso)' : '⏸ Pausa'}</span></button></div>`;
  }
  /** La semana en 7 columnas: cada sesión con su tipo, objetivo, tiempo (previsto → hecho), si la cumpliste y lo que te llevas. */
  function boardHTML(wk, d) {
    const t = Season.today();
    return `<div class="hmboard">${Array.from({ length: 7 }, (_, i) => Season.addDays(wk.k, i)).map(day => {
      const ss = wk.sessions.filter(s => Season.dayCount(s, d.openId) === day || (Season.stateOf(s, d.openId) === 'plan' && s.day === day));
      const ms = mine().filter(m => Season.dayOf(m.endedAt) === day), w = ms.filter(m => m.result === 'win').length;
      // Torneos del día: solo los oficiales (tus torneos oficiales y los de la temporada, con el filtro del Calendario).
      const myT = d.tours.filter(x => tDays(x).includes(day));
      const offT = Season.officialOn(day, H.off).filter(o => !myT.some(x => x.name === o.name));
      const tours = [...myT.map(x => tChip(x, 'hmbtour')),
        ...offT.map(o => `<span class="hmbtour t-${o.tier}" title="${esc(`${o.name} · ${o.place}`)}">${OFF_ICO[o.tier]} <span class="nolang">${esc(offShort(o))}</span></span>`)].join('');
      return `<div class="hmbday${day === t ? ' today' : ''}${day < t ? ' past' : ''}" data-drop="${day}"><div class="hmbdh"><b>${esc(fd(day, { weekday: 'short' }))}</b><span>${+day.slice(8)}</span><button class="btn sm ibtn" data-hm="addday" data-day="${day}" title="Planear una sesión este día">+</button></div>${tours ? `<div class="hmbtours">${tours}</div>` : ''}
        ${ss.map((s, i) => { const st = stateX(s, d), r = Season.realMin(s, M, d.openId), id = esc(s.id); return `<div class="hmbs st-${st} t-${esc(s.type || 'play')}"${st === 'plan' ? ` draggable="true" data-drag="${id}"` : ''}><button class="hmbsmain" data-hm="edit" data-id="${id}" title="${st === 'plan' ? 'Ver o cambiar la sesión (arrástrala para cambiarla de día)' : 'Ver o cambiar la sesión'}"><span class="hmbt">${s.time ? `<i class="hmbhr">${esc(s.time)}</i>` : ''}${typeN(s.type)}</span><span class="hmbm">${s.planMin > 0 ? Season.dur(s.planMin) : ''}${(st === 'done' || st === 'open' || st === 'extra') && r.total ? `${s.planMin > 0 ? ' → ' : ''}<b>${Season.dur(r.total)}</b>${Season.credit(s, r, st).full ? `<em class="hmfull" title="${typeof I18N !== 'undefined' && I18N.lang === 'en' ? `80 % or more of the plan done: counts as ${esc(Season.dur(s.planMin))}` : `Has hecho el 80 % o más de lo previsto: cuenta como ${esc(Season.dur(s.planMin))}`}">✔ ${Season.dur(s.planMin)}</em>` : ''}` : ''} <i>${ST[st]}</i></span>${st === 'plan' ? splitHTML(s, true) : ''}${s.lesson ? `<small class="hmbl">💡 <span class="nolang">${esc(s.lesson)}</span></small>` : ''}</button>${goalList(s)}
          <span class="hmbsact">${i > 0 ? `<button class="hmbsb" data-hm="up" data-id="${id}" title="Hacerla antes (cambiar el orden del día)">↑</button>` : ''}${st === 'plan' ? `<button class="hmbsb go" data-hm="start" data-id="${id}" title="Empezar">▶</button>${s.day && s.day <= t ? `<button class="hmbsb" data-hm="skip" data-id="${id}" title="No la hiciste: queda como saltada">⤼</button>` : ''}` : st === 'open' ? `<button class="hmbsb go" data-hm="close" data-id="${id}" title="Cerrar sesión">■</button>` : ''}<button class="hmbsb" data-hm="dup" data-id="${id}" title="Duplicar: otra igual al día siguiente">⧉</button><button class="hmbsb danger" data-hm="del" data-id="${id}" title="Borrar la sesión (sus partidas se quedan)">✕</button></span></div>`; }).join('')}
        ${ms.length ? `<button class="hmbmx" data-hm="dgames" data-day="${day}" title="Tus partidas de ese día en el Dashboard">${ms.length} · ${w}-${ms.length - w}</button>` : ''}</div>`;
    }).join('')}</div>`;
  }

  /*
   * Resumen del domingo (0.36.1): con los datos de la semana, un texto para la «Nota de la semana» que tú corriges.
   * Horas, sesiones, objetivos, partidas, arquetipos, errores más repetidos y lo que te llevas. Nada inventado: solo lo que hay.
   */
  const SUM_MARK = ['📋 Resumen de la semana', '📋 Week summary'];
  const localDay = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  function weekSummary(d, k) {
    const en = typeof I18N !== 'undefined' && I18N.lang === 'en', T = (es, e) => (en ? e : es);
    const wk = Season.week(k, d.sess, d.plan, M, d.openId), end = wk.end;
    const n = x => String(Math.round(x * 10) / 10).replace('.', en ? '.' : ',');
    const L = [`${SUM_MARK[en ? 1 : 0]} (${fd(k, { day: 'numeric', month: 'short' })} – ${fd(end, { day: 'numeric', month: 'short' })})`];
    // Horas y sesiones
    const h = [`${n(wk.doneH)} h`];
    if (wk.prevH > 0) h.push(T(`de ${n(wk.prevH)} h previstas`, `of ${n(wk.prevH)} h planned`));
    if (wk.target) h.push(wk.doneH >= wk.target ? T(`✔ mínimo de ${n(wk.target)} h cumplido`, `✔ ${n(wk.target)} h minimum met`) : T(`(mínimo ${n(wk.target)} h: faltaron ${n(wk.target - wk.doneH)} h)`, `(minimum ${n(wk.target)} h: ${n(wk.target - wk.doneH)} h short)`));
    L.push(`· ${T('Horas', 'Hours')}: ${h.join(' ')}`);
    if (wk.planN || wk.doneN) L.push(`· ${T('Sesiones', 'Sessions')}: ${wk.planN ? T(`${wk.doneN} hechas de ${wk.planN} previstas`, `${wk.doneN} done of ${wk.planN} planned`) : T(`${wk.doneN} hechas`, `${wk.doneN} done`)}`);
    if (wk.goals.n) L.push(`· ${T('Objetivos', 'Goals')}: ${wk.goals.ok} / ${wk.goals.n} ${T('cumplidos', 'met')}`);
    // Partidas de la semana
    const ms = M.filter(x => x.me && x.endedAt && localDay(x.endedAt) >= k && localDay(x.endedAt) <= end);
    const w = ms.filter(x => x.result === 'win').length, l = ms.filter(x => x.result === 'loss').length;
    if (ms.length) L.push(`· ${T('Partidas', 'Games')}: ${ms.length} (${w} ${T('V', 'W')} – ${l} ${T('D', 'L')}${w + l ? `, ${Math.round((w / (w + l)) * 100)} %` : ''})`);
    // Arquetipos: mejor y peor (con 2 partidas o más)
    if (ms.length) {
      const A = new Map();
      for (const x of ms) {
        if (x.result !== 'win' && x.result !== 'loss') continue;
        const th = Stats.theirs(x), mons = (th.preview && th.preview.length ? th.preview : th.brought || []).slice(0, 6);
        let a = ''; try { a = P.archetypeOf(mons); } catch (e) { a = ''; }
        for (const k2 of (a ? a.split(' · ') : [])) { const o = A.get(k2) || { w: 0, l: 0 }; o[x.result === 'win' ? 'w' : 'l']++; A.set(k2, o); }
      }
      const G = [...A.entries()].filter(([, o]) => o.w + o.l >= 2).map(([a, o]) => ({ a, ...o, p: o.w / (o.w + o.l) }));
      if (G.length) {
        const best = G.slice().sort((a, b) => b.p - a.p || b.w - a.w)[0], worst = G.slice().sort((a, b) => a.p - b.p || b.l - a.l)[0];
        const t = [`${T('Mejor contra', 'Best vs')} ${best.a} ${best.w}-${best.l}`];
        if (worst.a !== best.a && worst.p < best.p) t.push(`${T('peor contra', 'worst vs')} ${worst.a} ${worst.w}-${worst.l}`);
        L.push(`· ${t.join(' · ')}`);
      }
      // Errores más repetidos (de tus análisis y notas, en las derrotas)
      const wc = Stats.whyCount(ms), top = Stats.WHY.map(x => ({ x, c: wc.n[x.k] || 0 })).filter(o => o.c).sort((a, b) => b.c - a.c).slice(0, 3);
      if (top.length) L.push(`· ${T('Errores más repetidos', 'Most repeated mistakes')}: ${top.map(o => `${en ? o.x.en : o.x.es} (${o.c})`).join(', ')}`);
      if (l && wc.done < wc.total) L.push(`· ${T(`Derrotas sin analizar: ${wc.total - wc.done} de ${wc.total}`, `Losses not analysed: ${wc.total - wc.done} of ${wc.total}`)}`);
      const les = wc.lessons.slice(0, 2).map(o => `«${o.text.split('\n')[0].slice(0, 120)}»`);
      if (les.length) L.push(`· ${T('Lo que te llevas', 'Takeaways')}: ${les.join(' · ')}`);
      if (top.length) L.push(`· ${T('Para la semana que viene', 'For next week')}: ${T('trabajar', 'work on')} «${en ? top[0].x.en : top[0].x.es}».`);
    } else L.push(`· ${T('Sin partidas esta semana.', 'No games this week.')}`);
    return L.join('\n');
  }
  /** Pone el resumen en la nota de la semana: sustituye uno anterior o va debajo de lo que hayas escrito. */
  function putSummary(text) {
    const ta = $('[data-hmw="note"]');
    if (!ta) return;
    const cur = ta.value, i = Math.max(cur.indexOf(SUM_MARK[0]), cur.indexOf(SUM_MARK[1]));
    let base = cur;
    if (i >= 0) { const rest = cur.slice(i).split('\n'); let j = 1; while (j < rest.length && rest[j].startsWith('· ')) j++; base = (cur.slice(0, i) + rest.slice(j).join('\n')).trim(); }
    ta.value = (base ? `${base}\n\n` : '') + text;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    ta.style.height = ''; ta.rows = Math.min(14, Math.max(3, ta.value.split('\n').length + 1));
  }

  /* ---------- Semana ---------- */
  function semanaHTML(d) {
    const k = H.week, wk = Season.week(k, d.sess, d.plan, M, d.openId);
    const cfg = Season.cfgOf(d.plan), cur = Season.weekOf(Season.today()), w = d.plan.weeks[k] || {};
    const days = Array.from({ length: 7 }, (_, i) => Season.addDays(k, i));
    if (!days.includes(H.add.day)) H.add.day = days.includes(Season.today()) ? Season.today() : k;
    const max = Math.max(1, ...Season.PK.map(p => Math.max(wk.prev[p], wk.done[p])));
    return `<div class="hmweeknav"><button class="btn sm ibtn" data-hmweek="-7" title="Semana anterior">◀</button><b>${esc(fd(k, { day: 'numeric', month: 'short' }))} – ${esc(fd(wk.end, { day: 'numeric', month: 'short', year: 'numeric' }))}</b>${k === cur ? '<span class="pill win">Esta semana</span>' : `<button class="btn sm" data-hmweek="0">Ir a esta semana</button>`}<button class="btn sm ibtn" data-hmweek="7" title="Semana siguiente">▶</button>
      ${Season.regOf(d.plan, k) ? `<span class="note">· <span class="nolang">${esc(Season.regOf(d.plan, k).name)}</span></span>` : ''}</div>
    <div class="hmgrid hmweek">
      <div class="card hmcard hmwantc"><h2>Lo que quieres hacer</h2>
        <div class="hmline"><label class="field" title="Tu objetivo de horas mínimas para esta semana">Mín. horas<input type="number" min="0" max="80" step="0.5" data-hmw="target" value="${w.target != null && w.target !== '' ? esc(w.target) : ''}" placeholder="Opcional"></label>
          <label class="field">Foco<select data-hmw="focus">${Season.FOCUS.map(([v, l]) => `<option value="${v}"${(w.focus || '') === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
        <label class="field">Tu plan para la semana<textarea data-hmw="want" rows="4" maxlength="2000" placeholder="Ej.: probar el equipo de Trick Room en 3 sesiones, un Bo3 serio el sábado y analizar todas las derrotas">${esc(w.want || '')}</textarea></label>
        <div class="field hmnotef"><span class="hmnoteh"><span>Nota de la semana <span class="note">(al acabarla: qué ha ido bien y qué cambiar)</span></span><span class="hmrate" role="group" title="¿Cómo ha ido la semana?">${RATE.map(([r, l]) => `<button class="hmrb r-${r}${wk.rate === r ? ' on' : ''}" data-hmrate="${r}" aria-pressed="${wk.rate === r}">${l}</button>`).join('')}</span></span><textarea data-hmw="note" rows="${w.note ? Math.min(14, Math.max(3, String(w.note).split('\n').length + 1)) : 3}" maxlength="2000">${esc(w.note || '')}</textarea>
          ${(() => { const ended = Season.today() >= wk.end, has = SUM_MARK.some(x => String(w.note || '').includes(x)); return `<div class="hmsumrow"><button class="btn sm${ended && !has ? ' primary' : ''}" data-hmwsum="${esc(k)}" title="Escribe en la nota un resumen con los datos de la semana: horas, sesiones, objetivos, partidas, arquetipos y errores. Luego lo corriges a tu gusto.">📋 ${has ? 'Rehacer el resumen' : 'Resumen de la semana'}</button>${ended && !has ? `<span class="note">${Season.today() === wk.end ? 'Es domingo: cierra la semana con su resumen.' : 'Esta semana ya acabó: falta su resumen.'}</span>` : ''}</div>`; })()}</div>
        <p class="note hmsaved" id="hmWSaved"></p></div>
      <div class="card hmcard"><h2>Cómo va${wk.rate ? ` <span class="hmrtag r-${wk.rate}">${RATE.find(x => x[0] === wk.rate)[1]}</span>` : ''}</h2>
        ${progHTML(wk)}
        <div class="hmwstats">
          <div class="hmws"><small>Mín. horas</small><b class="${!wk.target ? '' : wk.doneH >= wk.target ? 'hmgood' : ''}">${wk.target ? hrs(wk.target) : '—'}</b><span class="note">${!wk.target ? 'sin objetivo' : wk.doneH >= wk.target ? '✔ cumplido' : `<span>Te faltan</span> ${hrs(wk.target - wk.doneH)}`}</span></div>
          <div class="hmws"><small>Objetivos</small><b class="${wk.goals.n && wk.goals.ok === wk.goals.n ? 'hmgood' : ''}">${wk.goals.ok} / ${wk.goals.n}</b><span class="note">${wk.goals.n ? 'cumplidos' : 'sin objetivos'}</span></div>
          <div class="hmws"><small>Sesiones</small><b>${wk.doneN}</b><span class="note">hechas · ${wk.planN} previstas</span></div>
          <div class="hmws"><small>Previsto</small><b class="${!wk.target ? '' : wk.prevH >= wk.target ? 'hmgood' : 'hmbad'}">${hrs(wk.prevH)}</b><span class="note"><span>plan cumplido</span> ${pctS(wk.planOk)}</span></div></div>
        <div class="hmpils">${Season.PILLARS.map(([p, n]) => `<div class="hmpil"><span>${n}</span><div class="hmpilbars"><i class="prev p-${p}" style="width:${(wk.prev[p] / max) * 100}%" title="Previsto: ${Season.dur(wk.prev[p])}"></i><i class="done p-${p}" style="width:${(wk.done[p] / max) * 100}%" title="Hecho: ${Season.dur(wk.done[p])}"></i></div><b>${Season.dur(wk.done[p])}</b><small>/ ${Season.dur(wk.prev[p])}</small></div>`).join('')}</div>
        <p class="note">Barra clara: previsto · barra fuerte: hecho.</p></div>
      <div class="card hmcard wide"><h2>Sesiones de la semana</h2>
        <div class="hmadd"><label class="field">Día<select id="hmADay">${days.map(x => `<option value="${x}"${x === H.add.day ? ' selected' : ''}>${esc(dShort(x))}</option>`).join('')}</select></label>
          <label class="field">Tipo<select id="hmAType">${typeOpts(H.add.type)}</select></label>
          <label class="field">Duración<select id="hmADur">${durOpts(H.add.dur, true)}</select></label>
          <label class="field hmgrow">Objetivos<input id="hmAGoal" type="text" maxlength="900" value="${esc(H.add.goal)}" placeholder="Ej.: menos errores de Macro; probar Trick Room"></label>
          <button class="btn primary" data-hm="add">+ <span>Añadir</span></button><button class="btn" data-hm="tnewday" title="Un torneo ese día: lo básico ahora y, cuando pase, cómo fue">🏆 <span>+ Torneo</span></button></div>
        ${boardHTML(wk, d)}
        <div class="row-btns"><button class="btn sm" data-hm="copyweek" title="Las mismas sesiones previstas que la semana anterior (tipo, día y duración)">Copiar la semana anterior</button>${wk.sessions.some(s => Season.stateOf(s, d.openId) === 'plan') ? '<button class="btn sm danger" data-hm="clearweek" title="Borra las sesiones previstas de esta semana que aún no has hecho">Borrar las previstas</button>' : ''}<span class="note">Arrastra una sesión prevista a otro día para moverla.</span><span class="note">${esc(H.msg)}</span></div></div>
    </div>`;
  }

  /* ---------- Calendario ---------- */
  /** Resumen de una semana (Calendario): cómo fue, horas hechas y mínimo, objetivos de sus sesiones, foco, plan y partidas. */
  function weekSum(k, d, byDay) {
    const w = Season.week(k, d.sess, d.plan, M, d.openId), end = Season.addDays(k, 6), r = RATE.find(x => x[0] === w.rate);
    let n = 0, wn = 0, ln = 0;
    for (const [day, x] of byDay) if (day >= k && day <= end) { n += x.m.length; wn += x.m.filter(s => s.result === 'win').length; ln += x.m.filter(s => s.result === 'loss').length; }
    const G = w.sessions.filter(s => String(s.goal || '').trim() && Season.stateOf(s, d.openId) !== 'skip').flatMap(s => Season.goalsOf(s).map(g => ({ s, ...g })));
    const doneN = w.sessions.filter(s => Season.stateOf(s, d.openId) === 'done').length, planN = w.sessions.filter(s => Season.stateOf(s, d.openId) === 'plan').length;
    const foc = w.focus ? (Season.FOCUS.find(x => x[0] === w.focus) || ['', ''])[1] : '';
    const box = (v, l, sub, cls = '') => `<div class="hmws ${cls}"><small>${l}</small><b>${v}</b>${sub ? `<span class="note">${sub}</span>` : ''}</div>`;
    const minOk = w.target ? w.doneH >= w.target : null;
    return `<div class="card hmcard hmwksum"><div class="hmdayhead"><h2><span>Semana del</span> ${esc(fd(k, { day: 'numeric', month: 'long' }))} <span class="note">– ${esc(fd(end, { day: 'numeric', month: 'long' }))}</span></h2>${r ? `<span class="hmwkr r-${w.rate}">${r[1]}</span>` : ''}<span style="flex:1"></span><button class="btn sm" data-hmweekgo="${k}">Abrir la semana</button><button class="btn sm ibtn" data-hmwksum="${k}" title="Cerrar el resumen">✕</button></div>
      <div class="hmwsgrid">
        ${box(`${num(w.doneH)} h`, 'Hecho', w.target ? `<span>mínimo</span> ${num(w.target)} h` : 'sin mínimo', minOk === true ? 'good' : minOk === false ? 'bad' : '')}
        ${w.target ? box(minOk ? '✔' : '✘', 'Mínimo', minOk ? 'cumplido' : `<span>faltan</span> ${num(w.target - w.doneH)} h`, minOk ? 'good' : 'bad') : ''}
        ${box(w.goals.n ? `${w.goals.ok} / ${w.goals.n}` : '—', 'Objetivos', w.goals.n ? 'cumplidos' : 'sin objetivos', w.goals.n && w.goals.ok === w.goals.n ? 'good' : w.goals.ko ? 'bad' : '')}
        ${box(`${doneN}`, 'Sesiones hechas', planN ? `${planN} <span>previstas</span>` : '')}
        ${box(pctS(w.planOk), 'Plan cumplido', w.prevH ? `${num(w.prevH)} h <span>previstas</span>` : '')}
        ${box(n ? `${wn}-${ln}` : '—', 'Partidas', n ? `${n}` : '')}
      </div>
      ${w.target ? `<div class="hmprogbar"><i class="${minOk ? 'ok' : ''}" style="width:${Math.round(w.progress * 100)}%"></i></div>` : ''}
      ${pillBar(w.done)}
      ${foc || w.want || w.note ? `<dl class="kv hmkv">${foc ? `<dt>Foco</dt><dd>${esc(foc)}</dd>` : ''}${w.want ? `<dt>Tu plan</dt><dd class="nolang">${esc(w.want).split('\n').join('<br>')}</dd>` : ''}${w.note ? `<dt>${typeof I18N !== 'undefined' && I18N.lang === 'en' ? 'Note' : 'Nota'}</dt><dd class="nolang">${esc(w.note).split('\n').join('<br>')}</dd>` : ''}</dl>` : ''}
      ${G.length ? `<div class="hmwsgoals"><h3>Objetivos de las sesiones</h3>${G.map(({ s, t: gt, ok: gok }) => `<p class="hmrg ${gok === true ? 'ok' : gok === false ? 'ko' : ''}"><i>${gok === true ? '✔' : gok === false ? '✘' : '○'}</i><span><b>${typeN(s.type)}</b> <span class="note">${esc(dShort(Season.dayCount(s, d.openId) || s.day))}</span> <span class="nolang">${esc(gt)}</span></span></p>`).join('')}</div>` : ''}
    </div>`;
  }
  function calHTML(d) {
    const [y, mo] = H.month.split('-').map(Number);
    const first = `${H.month}-01`, start = Season.weekOf(first);
    const lastDay = Season.dayOf(new Date(y, mo, 0));
    const weeks = [];
    for (let k = start; k <= lastDay; k = Season.addDays(k, 7)) weeks.push(k);
    const byDay = new Map();
    const put = (day, kind, x) => { if (!day) return; if (!byDay.has(day)) byDay.set(day, { s: [], m: [], t: [] }); byDay.get(day)[kind].push(x); };
    for (const s of d.sess) put(Season.dayCount(s, d.openId), 's', s);
    for (const s of mine()) put(Season.dayOf(s.endedAt), 'm', s);
    for (const t of d.tours) for (const day of tDays(t)) put(day, 't', t);
    const today = Season.today();
    // Torneos oficiales (Regionales, Specials, Internacionales y Mundial), los juegues o no. Filtro en H.off.
    const offT = { regional: 'Regional', special: 'Special Championship', intl: 'International', worlds: 'World Championships' };
    const wd = Array.from({ length: 7 }, (_, i) => fd(Season.addDays('2024-01-01', i), { weekday: 'short' })); // 2024-01-01 fue lunes
    const cell = day => {
      const x = byDay.get(day) || { s: [], m: [], t: [] }, w = x.m.filter(s => s.result === 'win').length, l = x.m.filter(s => s.result === 'loss').length;
      return `<button class="hmday${day.slice(0, 7) !== H.month ? ' out' : ''}${day === today ? ' today' : ''}${day === H.day ? ' sel' : ''}" data-hmday="${day}">
        <span class="hmdn">${+day.slice(8)}</span>
        ${x.s.map(s => `<span class="hmchip st-${stateX(s, d)}" title="${esc(`${tt(typeN(s.type))}${s.goal ? ` · ${s.goal}` : ''}`)}">${typeN(s.type)}</span>`).join('')}
        ${x.t.map(t => `<span class="hmchip hmtourc st-${tState(t)}" title="${esc(`${t.name} · ${tt(TST[tState(t)])}`)}">🏆 <span class="nolang">${esc(t.name)}</span></span>`).join('')}
        ${Season.officialOn(day, H.off).filter(o => !x.t.some(t => t.name === o.name)).map(o => `<span class="hmchip off t-${o.tier}" title="${esc(`${o.name} · ${o.place}`)}">${OFF_ICO[o.tier]} <span class="nolang">${esc(offShort(o))}</span></span>`).join('')}
        ${x.m.length ? `<span class="hmdm" title="Partidas de ese día">${x.m.length} · ${w}-${l}</span>` : ''}</button>`;
    };
    // Semanas sin nada (ni sesiones ni objetivo puesto): sin números.
    // La casilla de cada semana: cómo fue (lo que pusiste en la Semana), horas hechas / mínimo y sus partidas.
    const wkCol = k => {
      const w = Season.week(k, d.sess, d.plan, M, d.openId), end = Season.addDays(k, 6);
      let n = 0, wn = 0, ln = 0;
      for (const [day, x] of byDay) if (day >= k && day <= end) { n += x.m.length; wn += x.m.filter(s => s.result === 'win').length; ln += x.m.filter(s => s.result === 'loss').length; }
      if (!w.sessions.length && !d.plan.weeks[k] && !n) return '<div class="hmwk empty"></div>';
      const r = RATE.find(x => x[0] === w.rate);
      return `<button class="hmwk${r ? ` r-${w.rate}` : ''}${H.calWk === k ? ' sel' : ''}" data-hmwksum="${k}" title="${esc(tt('Ver el resumen de la semana'))}">
        ${r ? `<span class="hmwkr">${r[1]}</span>` : ''}
        <span class="hmwkh"><b>${num(w.doneH)}</b><small>${w.target ? `/ ${num(w.target)} h` : 'h'}</small></span>
        ${w.target ? `<div class="hmprogbar"><i class="${w.doneH >= w.target ? 'ok' : ''}" style="width:${Math.round(w.progress * 100)}%"></i></div>` : ''}
        ${n ? `<span class="hmwkm" title="${esc(tt('Partidas de la semana'))}">${n} · <i class="w">${wn}</i>-<i class="l">${ln}</i></span>` : ''}</button>`;
    };
    const sel = byDay.get(H.day) || { s: [], m: [], t: [] };
    const sw = sel.m.filter(s => s.result === 'win').length, sl = sel.m.filter(s => s.result === 'loss').length;
    const title = fd(first, { month: 'long', year: 'numeric' });
    return `<div class="hmweeknav"><button class="btn sm ibtn" data-hmmonth="-1" title="Mes anterior">◀</button><b class="hmmonth">${esc(title.charAt(0).toUpperCase() + title.slice(1))}</b><button class="btn sm ibtn" data-hmmonth="1" title="Mes siguiente">▶</button>${H.month !== today.slice(0, 7) ? '<button class="btn sm" data-hmmonth="0">Hoy</button>' : ''}
      <span class="hmcalleg"><span class="hmchip st-done">Hecha</span><span class="hmchip st-extra">No prevista</span><span class="hmchip st-plan">Prevista</span><span class="hmchip st-skip">Saltada</span><span class="hmchip st-open">En curso</span></span>
      <label class="hmoffsel" title="Regionales, Specials, Internacionales y Mundial de la temporada (${esc(Season.OFFICIAL_SRC)})">🏆 <span>Torneos oficiales</span><select data-hmoff="1">${[['all', 'Todos'], ['eu', 'Europa + Internacionales'], ['big', 'Internacionales y Mundial'], ['none', 'No verlos']].map(([v, l]) => `<option value="${v}"${H.off === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
    <div class="hmcal"><div class="hmcalh">${wd.map(x => `<span>${esc(x)}</span>`).join('')}<span>Horas</span></div>
      ${weeks.map(k => `<div class="hmcalw">${Array.from({ length: 7 }, (_, i) => cell(Season.addDays(k, i))).join('')}${wkCol(k)}</div>`).join('')}</div>
    ${H.calWk ? weekSum(H.calWk, d, byDay) : ''}
    <div class="card hmcard hmdaycard"><div class="hmdayhead"><h2>${esc(fd(H.day, { weekday: 'long', day: 'numeric', month: 'long' }))}</h2><button class="btn sm" data-hm="planday">+ <span>Planear una sesión este día</span></button></div>
      ${sel.s.length ? `<div class="hmlist">${sel.s.map(s => sessRow(s, d)).join('')}</div>` : '<p class="note">Sin sesiones este día.</p>'}
      ${sel.s.filter(s => s.notes || s.lesson).map(s => `<div class="hmdnotes">${s.notes ? `<p><small><span>${typeN(s.type)}</span> · <span>Lo que hiciste</span></small> <span class="nolang">${esc(s.notes)}</span></p>` : ''}${s.lesson ? `<p><small>Lo que te llevas</small> <span class="nolang">${esc(s.lesson)}</span></p>` : ''}</div>`).join('')}
      ${Season.officialOn(H.day, 'all').map(o => { const mineT = d.tours.find(t => t.name === o.name); return `<p class="hmdoff t-${o.tier}">${OFF_ICO[o.tier]} <b class="nolang">${esc(o.name)}</b> <span class="note"><span>${offT[o.tier]}</span> · <span class="nolang">${esc(o.place)}</span> · ${esc(dShort(o.start))}${o.end !== o.start ? ` – ${esc(dShort(o.end))}` : ''}</span>${mineT ? '' : `<button class="btn sm" data-hm="offadd" data-off="${esc(o.name)}" title="Añadirlo a tus torneos (lo vas a jugar)">+ <span>Lo voy a jugar</span></button>`}</p>`; }).join('')}
      ${sel.t.map(t => `<p class="hmdtour">🏆 <b class="nolang">${esc(t.name)}</b> <span class="note"><span>${esc((Season.TIER[t.tier] || {}).n || '')}</span>${t.venue ? ` · <span class="nolang">${esc(t.venue)}</span>` : ''}${t.format ? ` · <span class="nolang">${esc(t.format)}</span>` : ''}${t.place ? ` · <span>puesto ${esc(t.place)}</span>` : ''}</span><i class="hmstate st-${tState(t)}">${TST[tState(t)]}</i><button class="btn sm" data-hm="tedit" data-id="${esc(t.id)}">${tState(t) === 'pending' ? '✎ <span>¿Cómo fue?</span>' : '✎'}</button></p>`).join('')}
      ${sel.m.length ? `<div class="hmdmatches"><small>Partidas</small> <b>${sel.m.length}</b> <span class="note">· ${sw}-${sl}</span> <button class="btn sm" data-hm="dgames" data-day="${esc(H.day)}">Ver en el Dashboard</button><div class="hmdmlist">${sel.m.slice().sort((a, b) => a.endedAt - b.endedAt).slice(0, 30).map(s => `<button class="hmdmx ${s.result || ''}" data-view="${esc(s.id)}" title="Ver la replay">${spr((s[s.opp] || { leads: [] }).leads[0] || 'Pikachu', 'xs')}<span class="nolang">${esc((s[s.opp] || {}).name || '?')}</span></button>`).join('')}</div></div>` : ''}
    </div>`;
  }

  /* ---------- Temporada ---------- */
  /** Periodos de Temporada que no son una regulación. */
  const PERIODS = [['w4', 'Últimas 4 semanas'], ['w12', 'Últimas 12 semanas'], ['season', 'Esta temporada'], ['all', 'Todo']];
  function periodOf(k, d) {
    const t = Season.today(), wk = Season.weekOf(t);
    if (k === 'w4') return { id: k, name: 'Últimas 4 semanas', start: Season.addDays(wk, -21), end: '' };
    if (k === 'w12') return { id: k, name: 'Últimas 12 semanas', start: Season.addDays(wk, -77), end: '' };
    if (k === 'season') { const y = Season.seasonOf(t); return { id: k, name: 'Esta temporada', start: `${y - 1}-09-01`, end: `${y}-08-31` }; }
    return allReg(d);
  }
  function tempHTML(d0) {
    const regs = d0.plan.regs.slice().sort((a, b) => String(b.start).localeCompare(String(a.start)));
    const cur = Season.regOf(d0.plan, Season.today());
    if (!H.reg || (H.reg !== 'allregs' && !PERIODS.some(([k]) => k === H.reg) && !regs.some(r => r.id === H.reg))) H.reg = cur ? cur.id : regs[0] ? regs[0].id : 'w4';
    // Filtros: tipo de sesión y equipo (cuentan para los números y la lista).
    const f = H.tf;
    const d = { ...d0, sess: d0.sess.filter(x => (!f.type || (x.type || 'play') === f.type) && (!f.team || x.teamId === f.team || (Array.isArray(x.teams) && x.teams.includes(f.team)))) };
    const isReg = regs.some(r => r.id === H.reg), R = regs.find(r => r.id === H.reg) || (H.reg === 'allregs' ? { ...allReg(d0), id: 'allregs' } : periodOf(H.reg, d0));
    const st = R && Season.reg(R, d.sess, d.plan, M, d.openId);
    const endDay = Season.isDay(R.end) ? R.end : Season.today();
    const inR = x => { const day = Season.dayCount(x, d.openId) || x.day; return Season.isDay(day) && day >= R.start && day <= endDay; };
    const list = d.sess.filter(inR).sort((a, b) => String(Season.dayCount(b, d.openId) || b.day).localeCompare(String(Season.dayCount(a, d.openId) || a.day)));
    const gl = list.filter(x => Season.stateOf(x, d.openId) === 'done' && (x.ok === true || x.ok === false));
    const shown = list.filter(x => { const k = stateX(x, d); return f.state === 'all' || (f.state === 'done' ? k === 'done' || k === 'extra' : f.state === 'ko' ? x.ok === false : k === f.state); });
    const cfg = Season.cfgOf(d.plan), lp = Season.lastPlay(d0.sess, M, d.openId), nx = Season.next(d0.sess);
    const kpi = (v, l, sub, cls = '') => `<div class="hmkpi ${cls}"><b>${v}</b><span>${l}</span>${sub ? `<small>${sub}</small>` : ''}</div>`;
    const chart = st ? weeksChart(st.weeks, d) : '';
    const fo = focusData(d0);
    const STF = [['all', 'Todas'], ['done', 'Hechas'], ['plan', 'Previstas'], ['skip', 'Saltadas'], ['ko', '✘ Sin cumplir']];
    const verSel = `<label class="field hmversel">Ver<select id="hmRegSel">${regs.length ? `<optgroup label="Regulaciones"><option value="allregs"${H.reg === 'allregs' ? ' selected' : ''}>Todas las regulaciones</option>${regs.map(r => `<option value="${esc(r.id)}"${H.reg === r.id ? ' selected' : ''}>${esc(r.name)}</option>`).join('')}</optgroup>` : ''}<optgroup label="Periodo">${PERIODS.map(([k, l]) => `<option value="${k}"${H.reg === k ? ' selected' : ''}>${l}</option>`).join('')}</optgroup></select></label>`;
    // Arriba del todo: la regulación (lo más importante), todas en breve o el periodo elegido.
    const top = isReg ? regHero(R, d0, fo, verSel)
      : H.reg === 'allregs' ? `<div class="card hmcard hmregall"><div class="hmrhtop"><h2>Todas las regulaciones <span class="note">· ${regs.length}</span></h2><span style="flex:1"></span>${verSel}<button class="btn sm primary" data-hm="regnew">+ <span>Nueva regulación</span></button></div><div class="hmregminis">${regs.map(r => regMini(r, d0)).join('')}</div></div>`
      : `<div class="card hmcard hmregall"><div class="hmrhtop"><h2>${esc(R.name)}</h2><span class="note">${esc(fd(R.start, { day: 'numeric', month: 'short', year: 'numeric' }))} – ${esc(fd(endDay, { day: 'numeric', month: 'short', year: 'numeric' }))}</span><span style="flex:1"></span>${verSel}<button class="btn sm primary" data-hm="regnew">+ <span>Nueva regulación</span></button></div></div>`;
    const filt = `<div class="hmfilters"><span class="hmfh2">Datos</span>
      <label class="field">Tipo<select id="hmTType"><option value="">Todos</option>${Season.TYPES.map(x => `<option value="${x.k}"${f.type === x.k ? ' selected' : ''}>${x.n}</option>`).join('')}</select></label>
      <label class="field">Equipo<select id="hmTTeam"><option value="">Todos</option>${d0.teams.map(x => `<option value="${esc(x.id)}"${f.team === x.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
      ${f.type || f.team ? '<button class="btn sm" data-hm="tfclear">Quitar filtros</button>' : ''}
      <span class="note">${esc(fd(R.start, { day: 'numeric', month: 'short', year: 'numeric' }))} – ${esc(fd(endDay, { day: 'numeric', month: 'short', year: 'numeric' }))}</span></div>`;
    const sessCard = `<div class="card hmcard"><h2>Sesiones <span class="note">· ${list.length}</span></h2>
      <div class="seg hmstseg">${STF.map(([k, l]) => `<button data-hmtst="${k}" aria-pressed="${f.state === k}">${l}</button>`).join('')}</div>
      ${shown.length ? `<div class="hmlist">${shown.slice(0, f.more ? 400 : 12).map(x => sessRow(x, d)).join('')}</div>${shown.length > 12 && !f.more ? `<button class="btn sm" data-hm="tfmore">Mostrar todas (${shown.length})</button>` : ''}` : '<p class="note">Ninguna sesión con estos filtros.</p>'}</div>`;
    return `${top}${filt}
    ${st ? `<div class="hmkpis">${kpi(hrs(st.doneH), 'Horas hechas')}${kpi(st.avg == null ? '—' : hrs(st.avg), 'Media por semana', 'semanas cerradas')}${kpi(gl.length ? `${gl.filter(x => x.ok).length} / ${gl.length}` : '—', 'Objetivos cumplidos', 'sesiones cerradas')}${kpi(pctS(st.planOk), 'Plan cumplido')}${kpi(pctS(st.study), 'Estudio', 'TB + Análisis', Season.light(st.study, d.plan))}${kpi(lp.days == null ? '—' : lp.days, 'Días sin jugar', '', lp.days > cfg.gap ? 'bad' : '')}${kpi(nx ? esc(dShort(nx.day)) : '—', 'Próxima sesión', nx ? typeN(nx.type) : '')}</div>
      <div class="hmgrid hmtemp"><div class="card hmcard"><h2>Reparto por pilar</h2>${pillBar(st.split)}${legend()}
        <div class="hmpils">${Season.PILLARS.map(([p, n]) => `<div class="hmpil"><span>${n}</span><b>${hrs(st.split[p] / 60)}</b><small>${pctS(Season.sum(st.split) ? st.split[p] / Season.sum(st.split) : null)}</small></div>`).join('')}</div>
        ${typesHTML(list, d)}</div>
        <div class="card hmcard"><h2>Horas por semana</h2>${chart}</div></div>` : ''}
    ${sessCard}
    ${regs.length ? '' : '<div class="card hmcard"><h2>Regulaciones</h2><p class="note">Ninguna todavía. Crea una con sus fechas y tus objetivos: las semanas se asignan solas.</p></div>'}
    <div class="hmgrid hmtemp">
      <div class="card hmcard"><h2>Reglas del plan</h2>
        <div class="hmrules">
          <label class="field">Máx. días seguidos sin jugar<input type="number" min="1" max="30" step="1" data-hmc="gap" value="${esc(cfg.gap)}"></label>
          <label class="field">Estudio en verde (%)<span class="hmpair"><input type="number" min="0" max="100" data-hmc="green0" value="${esc(cfg.green[0])}"><input type="number" min="0" max="100" data-hmc="green1" value="${esc(cfg.green[1])}"></span></label>
          <label class="field">Estudio en amarillo (%)<span class="hmpair"><input type="number" min="0" max="100" data-hmc="yellow0" value="${esc(cfg.yellow[0])}"><input type="number" min="0" max="100" data-hmc="yellow1" value="${esc(cfg.yellow[1])}"></span></label>
          <label class="field">Cambio de moneda (1 € = X $)<input type="number" min="0.1" max="5" step="0.01" data-hmc="rate" value="${esc(cfg.rate)}"></label></div>
        <p class="note">Sin horas fijas: si quieres, pon un mínimo de horas en cada semana. Estudio = TB / Teoría + Análisis del periodo elegido arriba. Referencia: los maestros de ajedrez dedican cerca del 40% al estudio individual.</p>
        <p class="note hmsaved" id="hmCSaved"></p></div>
      <div class="card hmcard"><h2>Tipos de sesión</h2><table class="hmtypes"><thead><tr><th>Tipo</th>${Season.PILLARS.map(([, n]) => `<th>${n}</th>`).join('')}</tr></thead>
        <tbody>${Season.TYPES.map(t => { const tot = Season.PK.reduce((a, p) => a + (t.parts[p] || 0), 0); return `<tr title="${esc(t.d)}"><td>${t.n}</td>${Season.PK.map(p => `<td class="${t.parts[p] ? 'on p-' + p : ''}">${t.parts[p] ? `${Math.round((t.parts[p] / tot) * 100)}%` : '·'}</td>`).join('')}</tr>`; }).join('')}</tbody></table>
        <p class="note">Reparto aproximado: cada sesión dura lo que dure y nunca es rígido. Sirve para planear; al cerrar la sesión manda lo que mida el cronómetro.</p>
        <div class="row-btns"><button class="btn sm" data-hm="import" title="Trae tus semanas, sesiones, regulaciones y torneos de tus Excel de Road to Worlds">Importar tus Excel…</button>${impMsg()}</div></div>
    </div>`;
  }
  /** Cuántas sesiones hechas de cada tipo en el periodo. */
  function typesHTML(list, d) {
    const done = list.filter(x => Season.stateOf(x, d.openId) === 'done'), n = {};
    for (const x of done) n[x.type || 'play'] = (n[x.type || 'play'] || 0) + 1;
    if (!done.length) return '';
    return `<div class="hmtypecount">${Season.TYPES.filter(t => n[t.k]).map(t => `<button class="hmtc t-${t.k}${H.tf.type === t.k ? ' on' : ''}" data-hmtype="${t.k}" title="Ver solo este tipo"><b>${n[t.k]}</b> ${t.n}</button>`).join('')}</div>`;
  }
  /** «Todo»: desde la primera sesión hasta hoy. */
  function allReg(d) {
    const days = d.sess.map(s => Season.dayCount(s, d.openId)).filter(Season.isDay).sort();
    return { id: 'all', name: 'Todo', start: days[0] || Season.today(), end: '' };
  }
  function weeksChart(ks, d) {
    const ws = ks.slice(-16).map(k => Season.week(k, d.sess, d.plan, M, d.openId));
    if (!ws.length) return '';
    const max = Math.max(1, ...ws.map(w => Math.max(w.doneH, w.target || 0)));
    return `<div class="hmchart">${ws.map(w => `<div class="hmcol" title="${esc(fd(w.k, { day: 'numeric', month: 'short' }))}: ${hrs(w.doneH)}${w.target ? ` / ${hrs(w.target)}` : ''}"><div class="hmcolbar">${w.target ? `<i class="tgt" style="bottom:${(w.target / max) * 100}%"></i>` : ''}<i class="bar${w.target && w.doneH >= w.target ? ' ok' : ''}" style="height:${(w.doneH / max) * 100}%"></i></div><small>${esc(fd(w.k, { day: 'numeric', month: 'numeric' }))}</small></div>`).join('')}</div><p class="note">Barra: horas hechas · raya: tu objetivo de esa semana (si pusiste uno).</p>`;
  }
  const EVAL = [['', '—'], ['short', 'Corto'], ['ok', 'Bien'], ['long', 'Largo']];
  /** Estado de una regulación por fechas: future (aún no), now (en curso) o past (terminada), con días y cuánto lleva. */
  function regTime(r) {
    const t = Season.today(), end = Season.isDay(r.end) ? r.end : '';
    if (r.start > t) return { k: 'future', left: Season.diffDays(t, r.start) };
    if (end && end < t) return { k: 'past', total: Season.diffDays(r.start, end) + 1 };
    const gone = Season.diffDays(r.start, t) + 1, total = end ? Season.diffDays(r.start, end) + 1 : 0;
    return { k: 'now', gone, total, left: total ? total - gone : null, pct: total ? Math.min(1, gone / total) : 0 };
  }
  const REGST = { future: 'Próxima', now: 'En curso', past: 'Terminada' };
  /** Los objetivos de una regulación con ✔ / ✘ para marcarlos ahí mismo. */
  function goalsBox(r, small) {
    const g = Season.goalsSum(r);
    if (!g.n) return small ? '' : `<p class="note">Sin objetivos. <button class="clink" data-hm="regedit" data-id="${esc(r.id)}">Ponle los tuyos</button></p>`;
    return `<div class="hmrgoals${small ? ' sm' : ''}">${g.G.map((x, i) => `<div class="hmrg ${x.ok === true ? 'ok' : x.ok === false ? 'ko' : ''}"><i>${x.ok === true ? '✔' : x.ok === false ? '✘' : '○'}</i><span class="nolang">${esc(x.t)}</span>${small ? '' : `<span class="seg"><button data-hmgok="${esc(r.id)}|${i}|1" aria-pressed="${x.ok === true}" title="Cumplido">✔</button><button data-hmgok="${esc(r.id)}|${i}|0" aria-pressed="${x.ok === false}" title="No cumplido">✘</button></span>`}</div>`).join('')}</div>`;
  }
  const goalsCount = (r, short) => { const g = Season.goalsSum(r); return g.n ? `<b class="hmrgc ${g.all === true ? 'ok' : g.ko ? 'ko' : ''}">${g.ok} / ${g.n}</b> <span class="note">${short ? 'cumplidos' : 'objetivos cumplidos'}</span>` : ''; };
  /** Partidas tuyas entre las fechas de la regulación. */
  function regGames(r) {
    const end = Season.isDay(r.end) ? r.end : Season.today();
    const L = mine().filter(x => { const dd = Season.dayOf(x.endedAt); return dd >= r.start && dd <= end; });
    return { n: L.length, w: L.filter(x => x.result === 'win').length, l: L.filter(x => x.result === 'loss').length };
  }
  /** La regulación elegida, arriba y grande: fechas y tiempo que queda, objetivos marcados, tiempos y cómo acabó. */
  function regHero(r, d, fo, verSel) {
    const st = Season.reg(r, d.sess, d.plan, M, d.openId), ev = r.eval || {}, tm = regTime(r), gm = regGames(r);
    const big = (v, l, cls = '') => `<div class="hmrbig ${cls}"><b>${v}</b><span>${l}</span></div>`;
    return `<div class="card hmreghero st-${tm.k}">
      <div class="hmrhtop"><div class="hmrhname"><small>Regulación</small><h2 class="nolang">${esc(r.name)}</h2><span class="note">${esc(fd(r.start, { day: 'numeric', month: 'short', year: 'numeric' }))}${r.end ? ` – ${esc(fd(r.end, { day: 'numeric', month: 'short', year: 'numeric' }))}` : ''}${P.fmtOfPlan(r) ? ` · <span class="nolang">${esc(P.fmtOfPlan(r))}</span>` : ''}</span></div>
        <i class="hmrst ${tm.k}">${REGST[tm.k]}</i><span style="flex:1"></span>${verSel}<button class="btn sm" data-hm="regedit" data-id="${esc(r.id)}">✎ <span>Editar</span></button><button class="btn sm ibtn danger" data-hm="regdel" data-id="${esc(r.id)}" title="Borrar la regulación">✕</button><button class="btn sm primary" data-hm="regnew">+ <span>Nueva regulación</span></button></div>
      ${tm.k === 'now' && tm.total ? `<div class="hmrtime"><div class="hmprogbar"><i style="width:${Math.round(tm.pct * 100)}%"></i></div><span class="note"><span>${tm.left === 0 ? 'Último día' : tm.left === 1 ? 'Queda 1 día' : `Quedan ${tm.left} días`}</span> · <span class="nolang">${typeof I18N !== 'undefined' && I18N.lang === 'en' ? 'day' : 'día'}</span> ${tm.gone} / ${tm.total}</span></div>` : tm.k === 'future' ? `<p class="note hmregsoon">${tm.left === 1 ? 'Empieza mañana' : `Empieza dentro de ${tm.left} días`}</p>` : ''}
      <div class="hmrhgrid"><div class="hmrhgoals"><h3>Objetivos ${goalsCount(r, true)}</h3>${goalsBox(r, false)}</div>
        ${st && !st.future ? `<div class="hmrhtimes"><h3>Tiempos</h3><div class="hmrbigs">${big(hrs(st.doneH), 'horas hechas')}${big(st.avg == null ? '—' : hrs(st.avg), 'por semana')}${big(pctS(st.study), 'estudio', Season.light(st.study, d.plan))}${big(pctS(st.planOk), 'plan cumplido')}${big(gm.n ? `${gm.w}-${gm.l}` : '—', gm.n === 1 ? '1 partida' : `${gm.n} partidas`)}</div>${pillBar(st.split)}</div>` : ''}</div>
      ${r.result || r.impr || r.change || r.error || Object.values(ev).some(Boolean) ? `<dl class="kv hmkv">${r.result ? `<dt>Resultado</dt><dd class="nolang">${esc(r.result)}</dd>` : ''}${Object.values(ev).some(Boolean) ? `<dt>Cada pilar</dt><dd>${Season.PILLARS.filter(([p]) => ev[p]).map(([p, n]) => `<span>${n}</span> <b>${(EVAL.find(e => e[0] === ev[p]) || ['', ev[p]])[1]}</b>`).join(' · ')}</dd>` : ''}${r.error ? `<dt>Error más repetido</dt><dd class="nolang">${esc(r.error)}</dd>` : ''}${r.impr ? `<dt>Impresiones</dt><dd class="nolang">${esc(r.impr)}</dd>` : ''}${r.change ? `<dt>Qué cambiarías</dt><dd class="nolang">${esc(r.change)}</dd>` : ''}</dl>` : ''}
      ${!r.error && fo.err && tm.k === 'now' ? `<p class="note"><span>Error más repetido ahora:</span> <b class="nolang">${esc(fo.err.label)}</b></p>` : ''}</div>`;
  }
  /** Una regulación en breve (Todas las regulaciones): pulsarla la abre arriba. */
  function regMini(r, d) {
    const st = Season.reg(r, d.sess, d.plan, M, d.openId), tm = regTime(r), gm = regGames(r);
    return `<button class="hmregmini2 st-${tm.k}" data-hmregpick="${esc(r.id)}" title="Ver esta regulación">
      <span class="hmrmhead"><b class="nolang">${esc(r.name)}</b><i class="hmrst ${tm.k}">${REGST[tm.k]}</i></span>
      <span class="note">${esc(fd(r.start, { day: 'numeric', month: 'short', year: '2-digit' }))}${r.end ? ` – ${esc(fd(r.end, { day: 'numeric', month: 'short', year: '2-digit' }))}` : ''}</span>
      ${goalsBox(r, true)}${Season.goalsSum(r).n ? `<span>${goalsCount(r)}</span>` : ''}
      ${st && !st.future ? `<span class="hmrmnums"><span><b>${hrs(st.doneH)}</b> hechas</span><span><b>${st.avg == null ? '—' : hrs(st.avg)}</b> por semana</span><span><b>${pctS(st.study)}</b> estudio</span>${gm.n ? `<span><b>${gm.w}-${gm.l}</b></span>` : ''}</span>` : ''}</button>`;
  }

  /* ---------- Torneos ---------- */
  function torneosHTML(d) {
    const seasons = [...new Set([Season.seasonOf(Season.today()), ...d.tours.filter(t => Season.isDay(t.date)).map(t => Season.seasonOf(t.date))])].sort((a, b) => b - a);
    if (!seasons.includes(+H.season) && H.season !== 'all') H.season = seasons[0];
    const list = d.tours.filter(t => H.season === 'all' || (Season.isDay(t.date) ? Season.seasonOf(t.date) === +H.season : +H.season === Season.seasonOf(Season.today())));
    const S = Season.seasonSum(list, d.plan);
    const counted = new Set(S.groups.flatMap(g => g.ids));
    const kpi = (v, l, sub, cls = '') => `<div class="hmkpi ${cls}"><b>${v}</b><span>${l}</span>${sub ? `<small>${sub}</small>` : ''}</div>`;
    const rows = S.list.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    return `<div class="hmweeknav"><label class="field hmregsel">Temporada<select id="hmSeason">${seasons.map(s => `<option value="${s}"${+H.season === s ? ' selected' : ''}>${s - 1}-${String(s).slice(2)}</option>`).join('')}<option value="all"${H.season === 'all' ? ' selected' : ''}>Todas</option></select></label><span class="note">De septiembre a agosto (Worlds).</span><span style="flex:1"></span><button class="btn sm primary" data-hm="tnew">+ <span>Añadir torneo</span></button></div>
    <div class="hmkpis">${kpi(S.cp, 'CP de la temporada', 'con el Best Finish Limit', S.cp ? 'good' : '')}${kpi(S.n, 'Torneos', `${S.off} oficiales`)}${kpi(eur(S.won), 'Premios')}${kpi(eur(S.cost), 'Gastos', 'entradas y viajes')}${kpi(eur(S.net), 'Beneficio', '', S.net > 0 ? 'good' : S.net < 0 ? 'bad' : '')}${kpi(S.invite ? 'Sí' : 'No', 'Invitación directa a Worlds', 'ganar un Regional o top 4 en un International', S.invite ? 'good' : '')}</div>
    <div class="card hmcard"><h2>Tus torneos</h2>${rows.length ? `<div class="hmtours"><div class="hmtour hmthead"><span>Fecha</span><span>Evento</span><span>Puesto</span><span>CP</span><span>Premio</span><span>Gastos</span><span>Neto</span><span></span></div>
      ${rows.map(t => `<div class="hmtour${t.off ? ' off' : ''}"><span>${Season.isDay(t.date) ? esc(fd(t.date, { day: 'numeric', month: 'short', year: '2-digit' })) : '—'}</span><span class="hmtname"><b class="nolang">${esc(t.name)}</b>${tState(t) !== 'done' ? ` <i class="hmstate st-${tState(t)}">${TST[tState(t)]}</i>` : ''}<small><span>${esc((Season.TIER[t.tier] || {}).n || '')}</span> · <span>${t.mode === 'online' ? 'Online' : 'Presencial'}</span>${t.venue ? ` · <span class="nolang">${esc(t.venue)}</span>` : ''}${t.players ? ` · <span>${esc(t.players)} jugadores</span>` : ''}</small></span>
        <span>${t.place ? `<b>${esc(t.place)}</b>` : '—'}</span><span title="${t.kick ? 'Menos jugadores que el cupo mínimo de ese puesto: sin CP' : counted.has(t.id) ? 'Cuenta para tu CP (Best Finish Limit)' : t.off ? 'No cuenta: tienes mejores resultados en su grupo' : 'No da CP'}">${t.cp ? `${counted.has(t.id) ? '★ ' : ''}${t.cp}` : t.kick ? '0 ⚠' : '—'}</span><span>${t.won ? eur(t.won) : '—'}</span><span>${t.cost ? eur(t.cost) : '—'}</span><span class="${t.net > 0 ? 'hmgood' : t.net < 0 ? 'hmbad' : ''}">${eur(t.net)}</span>
        <span class="hmsact">${tGames(t)}${tState(t) === 'pending' ? `<button class="btn sm primary" data-hm="tedit" data-id="${esc(t.id)}">✎ <span>¿Cómo fue?</span></button>` : `<button class="btn sm ibtn" data-hm="tedit" data-id="${esc(t.id)}" title="Editar">✎</button>`}<button class="btn sm ibtn danger" data-hm="tdel" data-id="${esc(t.id)}" title="Borrar">✕</button></span></div>`).join('')}</div>` : '<p class="note">Apunta cada torneo (oficial o Limitless, online o presencial): el CP y el premio oficial salen solos de la tabla de la temporada.</p>'}</div>
    <div class="hmgrid hmtemp"><div class="card hmcard"><h2>CP por grupo</h2><table class="hmtypes"><thead><tr><th>Grupo</th><th>Cuentan</th><th>Jugados</th><th>CP</th></tr></thead><tbody>${S.groups.map(g => `<tr><td>${g.n}</td><td>${g.counted} / ${g.bfl}</td><td>${g.played}</td><td><b>${g.cp}</b></td></tr>`).join('')}</tbody></table>
      <p class="note">Solo cuentan tus mejores resultados de cada grupo (Best Finish Limit). Regional e International comparten los 5. Limitless no da CP.</p></div>
      <div class="card hmcard"><h2>Clasificación a Worlds</h2><dl class="kv hmkv"><dt>Europa</dt><dd>80 plazas</dd><dt>Norteamérica</dt><dd>80 plazas</dd><dt>Latinoamérica</dt><dd>60 plazas</dd><dt>Oceanía</dt><dd>20 plazas</dd><dt>Oriente Medio y Sudáfrica</dt><dd>5 plazas</dd></dl>
        <p class="note">Por ranking de CP a final de temporada (Masters), además de la invitación directa. Tabla de CP y premios de la temporada 2026: si cambia, pon tú el CP en el torneo.</p></div></div>`;
  }

  /** Partidas tuyas del día de un torneo (botón al Dashboard con ese día). */
  function tGames(t) {
    if (!Season.isDay(t.date)) return '';
    const g = mine().filter(m => Season.dayOf(m.endedAt) === t.date);
    if (!g.length) return '';
    const w = g.filter(m => m.result === 'win').length;
    return `<button class="btn sm" data-hm="dgames" data-day="${esc(t.date)}" title="Tus partidas de ese día en el Dashboard">${w}-${g.length - w}</button>`;
  }
  /** Al Dashboard (Partidas) con las de una sesión o las de un día. */
  function goGames(o) {
    Object.assign(F, { result: 'all', lead: '', back: '', rival: '', oppLead: '', minElo: 0, mark: '', why: '', team: '' });
    if (o.sid) Object.assign(F, { sid: o.sid, scope: 'session', days: 0, from: 0, to: 0 });
    else { const a = Season.parseDay(o.day).getTime(); Object.assign(F, { sid: '', scope: 'all', days: -1, from: a, to: a + 86399999 }); }
    if (typeof Dash !== 'undefined') Dash.state.tab = 'games';
    show('dash');
  }

  /* ---------- pintar ---------- */
  let painting = false, again = false;
  async function paint() {
    if (W2 && VIEW !== 'inicio') return;
    if (painting) { again = true; return; }
    painting = true;
    try {
      const el = $('#v-inicio'), d = await data();
      if (H.sync == null) { const dd = await api.dataDir().catch(() => null); H.sync = !!(dd && !dd.fixed && dd.onedrive && !String(dd.dir || '').toLowerCase().startsWith(String(dd.onedrive).toLowerCase())); }
      const body = H.tab === 'semana' ? semanaHTML(d) : H.tab === 'cal' ? calHTML(d) : H.tab === 'temp' ? tempHTML(d) : H.tab === 'torneos' ? torneosHTML(d) : hoyHTML(d);
      const top = el.scrollTop;
      el.innerHTML = `<div class="hm">${`<div class="head"><div><h1>In<span>icio</span></h1><p class="note" style="margin-top:4px">${esc(cap(fd(Season.today(), { weekday: 'long', day: 'numeric', month: 'long' })))}${SET.reg && SET.reg.name ? ` · <span class="nolang">${esc(SET.reg.name)}</span>` : ''}</p></div>${tabs()}</div>`}${body}</div>`;
      el.scrollTop = top;
    } catch (e) {
      console.error('[inicio]', e && e.stack ? e.stack : e);
      $('#v-inicio').innerHTML = `<div class="card"><p class="note">No se ha podido pintar Inicio.</p><button class="btn" data-go="jugar">Ir a Jugar</button></div>`;
    } finally {
      painting = false;
      if (again) { again = false; paint(); }
    }
    bar();
  }
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  /** Repintar si no estás escribiendo en Inicio. */
  function refresh() {
    bar();
    if (VIEW !== 'inicio') return;
    const a = document.activeElement;
    if (a && $('#v-inicio').contains(a) && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) return;
    paint();
  }

  /* ---------- acciones ---------- */
  /** Borrar una sesión: sin preguntar si no tiene partidas (con «Deshacer»); si las tiene, una sola pregunta. */
  async function delSess(id) {
    const s = (await Sess.list()).find(x => x.id === id);
    if (!s) return false;
    const n = M.filter(m => m.session === id).length;
    if (n && !confirm(`¿Borrar la sesión «${s.name}»? Sus partidas no se borran: quedan sin sesión.`)) return false;
    if (!n) await Undo.snap('sesiones', 'Sesión borrada');
    await Sess.remove(id);
    return true;
  }
  async function startSession(id) {
    H.more = false;
    const cur = SET.sessionId && (await Sess.current());
    if (cur && cur.id !== id && cur.state !== 'done') {
      if (!confirm(`Tienes abierta «${cur.name}». ¿Cerrarla y empezar esta? (La puedes cerrar con sus datos después en Semana.)`)) return;
      await Sess.finish(cur.id, {});
    }
    await Sess.open(id);
    show('jugar');
  }
  async function onClick(e) {
    const tb = e.target.closest('[data-hmtab]');
    if (tb) { H.tab = tb.dataset.hmtab; ls('msHomeTab', H.tab); H.msg = ''; paint(); return; }
    const wk = e.target.closest('[data-hmweek]');
    if (wk) { H.week = +wk.dataset.hmweek ? Season.addDays(H.week, +wk.dataset.hmweek) : Season.weekOf(Season.today()); H.msg = ''; paint(); return; }
    const mo = e.target.closest('[data-hmmonth]');
    if (mo) {
      const n = +mo.dataset.hmmonth;
      if (!n) { H.month = Season.today().slice(0, 7); H.day = Season.today(); } else { const [y, m] = H.month.split('-').map(Number); const x = new Date(y, m - 1 + n, 1); H.month = Season.dayOf(x).slice(0, 7); }
      paint(); return;
    }
    // Ver la replay de una partida (lo que te has llevado, partidas de un día del Calendario).
    const vw = e.target.closest('[data-view]');
    if (vw && vw.dataset.view) { if (typeof Viewer !== 'undefined') Viewer.open(vw.dataset.view); return; }
    const sg = e.target.closest('[data-hmsg]');
    if (sg) {
      const [sid, gi] = sg.dataset.hmsg.split('|');
      const x = (await Sess.list()).find(y => y.id === sid); if (!x) return;
      const G = Season.goalsOf(x), g = G[+gi]; if (!g) return;
      g.ok = g.ok == null ? true : g.ok === true ? false : null;
      await Sess.update(sid, { goals: G, goal: G.map(y => y.t).join('\n'), ok: Season.goalsSum({ goals: G }).all });
      paint(); return;
    }
    const gk = e.target.closest('[data-hmgok]');
    if (gk) {
      const [rid, gi, v] = gk.dataset.hmgok.split('|');
      await savePlan(p => { const r = p.regs.find(x => x.id === rid); if (!r) return; const G = Season.goalsOf(r), g = G[+gi]; if (!g) return; const ok = v === '1'; g.ok = g.ok === ok ? null : ok; r.goals = G; r.goal = G.map(x => x.t).join('\n'); r.ok = Season.goalsSum(r).all; });
      paint(); return;
    }
    const wsum = e.target.closest('[data-hmwsum]');
    if (wsum) { const d = await data(); putSummary(weekSummary(d, wsum.dataset.hmwsum)); return; }
    const ws = e.target.closest('[data-hmwksum]');
    if (ws) { H.calWk = H.calWk === ws.dataset.hmwksum ? '' : ws.dataset.hmwksum; paint(); if (H.calWk) setTimeout(() => { const c = $('.hmwksum'); if (c) c.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 0); return; }
    const rp = e.target.closest('[data-hmregpick]');
    if (rp) { H.reg = rp.dataset.hmregpick; paint(); return; }
    const wg = e.target.closest('[data-hmweekgo]');
    if (wg) { H.week = wg.dataset.hmweekgo; H.tab = 'semana'; ls('msHomeTab', H.tab); H.msg = ''; paint(); return; }
    const rt = e.target.closest('[data-hmrate]');
    if (rt) { const k = H.week, v = rt.dataset.hmrate; await savePlan(p => { const w = { ...(p.weeks[k] || {}) }; if (w.rate === v) delete w.rate; else w.rate = v; p.weeks[k] = w; }); paint(); return; }
    const ts = e.target.closest('[data-hmtst]');
    if (ts) { H.tf.state = ts.dataset.hmtst; H.tf.more = false; paint(); return; }
    const ty = e.target.closest('[data-hmtype]');
    if (ty) { H.tf.type = H.tf.type === ty.dataset.hmtype ? '' : ty.dataset.hmtype; paint(); return; }
    const dy = e.target.closest('[data-hmday]');
    if (dy) { H.day = dy.dataset.hmday; if (H.day.slice(0, 7) !== H.month) H.month = H.day.slice(0, 7); paint(); return; }
    const b = e.target.closest('[data-hm]');
    if (!b) return;
    const k = b.dataset.hm, id = b.dataset.id;
    if (k === 'start') await startSession(id);
    else if (k === 'quick') {
      const s = await Sess.create({ type: H.quick.type, goal: goalsIn(H.quick.goal), day: Season.today(), planMin: +H.quick.dur || 0 }, false);
      H.quick.goal = ''; H.more = false;
      await startSession(s.id);
    } else if (k === 'plantoday') {
      await Sess.create({ type: H.quick.type, goal: goalsIn(H.quick.goal), day: Season.today(), planMin: +H.quick.dur || 0 }, false);
      H.quick.goal = ''; H.more = false; paint();
    } else if (k === 'pastall') { H.pastAll = true; paint(); }
    else if (k === 'skippast') {
      const d = await data(), pl = Season.pendingPast(d.sess, Season.today());
      if (!pl.length || !confirm(pl.length === 1 ? '¿Marcar como saltada la sesión sin cerrar?' : `¿Marcar como saltadas las ${pl.length} sesiones sin cerrar?`)) return;
      for (const s of pl) await Sess.update(s.id, { state: 'skip' });
      paint();
    } else if (k === 'lesstoday') { H.more = false; paint(); }
    else if (k === 'up') { await moveUp(id, await data()); paint(); }
    else if (k === 'moretoday') { H.more = true; paint(); setTimeout(() => { const g = $('#hmQGoal'); if (g) g.focus(); }, 0); }
    else if (k === 'weekday') {
      H.week = Season.weekOf(b.dataset.day); H.add.day = b.dataset.day; H.tab = 'semana'; ls('msHomeTab', H.tab); H.msg = ''; paint();
    } else if (k === 'add') {
      const goal = goalsIn(H.add.goal);
      await Sess.create({ type: H.add.type, goal, day: H.add.day, planMin: +H.add.dur || 0 }, false);
      H.add.goal = ''; H.msg = 'Sesión añadida.';
      paint();
    } else if (k === 'addday') { H.add.day = b.dataset.day; paint(); setTimeout(() => { const g = $('#hmAGoal'); if (g) g.focus(); }, 0); }
    else if (k === 'planday') { H.week = Season.weekOf(H.day); H.add.day = H.day; H.tab = 'semana'; ls('msHomeTab', H.tab); paint(); setTimeout(() => { const g = $('#hmAGoal'); if (g) g.focus(); }, 0); }
    else if (k === 'copyweek') {
      const prev = Season.addDays(H.week, -7), d = await data();
      const src = d.sess.filter(s => s.planMin > 0 && s.day && Season.weekOf(s.day) === prev);
      if (!src.length) { H.msg = 'La semana anterior no tenía sesiones previstas.'; paint(); return; }
      for (const s of src.reverse()) await Sess.create({ type: s.type, goal: '', day: Season.addDays(s.day, 7), planMin: s.planMin, teamId: s.teamId }, false);
      H.msg = `${src.length} sesiones copiadas.`; paint();
    } else if (k === 'clearweek') {
      const d = await data(), pl = d.sess.filter(s => Season.stateOf(s, d.openId) === 'plan' && s.day && Season.weekOf(s.day) === H.week);
      if (!pl.length || !confirm(pl.length === 1 ? '¿Borrar la sesión prevista de esta semana?' : `¿Borrar las ${pl.length} sesiones previstas de esta semana?`)) return;
      for (const s of pl) await Sess.remove(s.id);
      H.msg = pl.length === 1 ? '1 sesión borrada.' : `${pl.length} sesiones borradas.`; paint();
    } else if (k === 'dup') {
      const s = (await Sess.list()).find(x => x.id === id); if (!s) return;
      const day = Season.addDays(s.day || Season.dayCount(s, SET.sessionId) || Season.today(), 1);
      await Sess.create({ type: s.type, goal: s.goal || '', day, planMin: s.planMin || +H.add.dur || 120, teamId: s.teamId }, false);
      H.msg = 'Sesión duplicada.'; paint();
    } else if (k === 'skip') { await Sess.update(id, { state: 'skip' }); paint(); }
    else if (k === 'close') sessDialog(id, 'close');
    else if (k === 'edit') sessDialog(id, 'edit');
    else if (k === 'del') { if (await delSess(id)) paint(); } else if (k === 'toan') { Object.assign(F, { mark: 'analyze', scope: 'all', team: '', sid: '' }); if (typeof Dash !== 'undefined') Dash.state.tab = 'games'; show('dash'); }
    else if (k === 'import') await importExcel();
    else if (k === 'tfclear') { H.tf.type = ''; H.tf.team = ''; paint(); }
    else if (k === 'tfmore') { H.tf.more = true; paint(); }
    else if (k === 'sgames') goGames({ sid: id });
    else if (k === 'dgames') goGames({ day: b.dataset.day });
    else if (k === 'onedrive') {
      if (!confirm('¿Usar OneDrive para tus datos? Se copian allí (sin pisar lo que ya haya) y la app se reinicia. En tus otros ordenadores, elige también «Usar OneDrive» en Ajustes (o se pondrá solo al abrirla).')) return;
      const r = await api.setDataDir('onedrive');
      if (!r.ok && r.why) { H.imp = [r.why]; paint(); }
    } else if (k === 'regnew') regDialog('');
    else if (k === 'regedit') regDialog(id);
    else if (k === 'regdel') {
      const p = normPlan(await DB.get('plan')), r = p.regs.find(x => x.id === id);
      if (!r || !confirm(`¿Borrar la regulación «${r.name}»? Tus sesiones no se borran.`)) return;
      await savePlan(x => { x.regs = x.regs.filter(y => y.id !== id); }); paint();
    } else if (k === 'offadd') {
      const o = Season.OFFICIAL.find(x => x.name === b.dataset.off);
      if (o) tourDialog('', { name: o.name, date: o.start, tier: o.tier === 'special' ? 'regional' : o.tier, mode: 'inperson' });
    } else if (k === 'tnewday') tourDialog('', { date: H.add.day });
    else if (k === 'tnew') tourDialog('');
    else if (k === 'tedit') tourDialog(id);
    else if (k === 'tdel') {
      const all = (await DB.get('misTorneos')) || [], t = all.find(x => x.id === id);
      if (!t || !confirm(`¿Borrar el torneo «${t.name}»?`)) return;
      await DB.set('misTorneos', all.filter(x => x.id !== id)); paint();
    }
  }
  const wTimer = {}; // uno por campo: escribir en otro no cancela lo pendiente
  function onInput(e) {
    const t = e.target;
    if (t.id === 'hmQGoal') H.quick.goal = t.value;
    else if (t.id === 'hmAGoal') H.add.goal = t.value;
    else if (t.dataset.hmw) {
      // Lo de la semana se guarda solo, mientras escribes.
      const k = H.week, f = t.dataset.hmw, v = t.value;
      clearTimeout(wTimer[f]);
      wTimer[f] = setTimeout(async () => {
        await savePlan(p => { const w = { ...(p.weeks[k] || {}) }; if (f === 'target') { if (v === '') delete w.target; else w.target = Math.max(0, Math.min(80, +v || 0)); } else w[f] = String(v).slice(0, 2000); p.weeks[k] = w; });
        const m = $('#hmWSaved'); if (m) m.textContent = 'Guardado';
        if (f === 'target' || f === 'focus') { const a = document.activeElement; if (!(a && a.dataset && a.dataset.hmw === 'want') && !(a && a.dataset && a.dataset.hmw === 'note')) paint(); }
      }, f === 'focus' ? 0 : 500);
    } else if (t.dataset.hmc) {
      const f = t.dataset.hmc, v = +t.value;
      clearTimeout(wTimer[f]);
      wTimer[f] = setTimeout(async () => {
        if (!(v >= 0)) return;
        await savePlan(p => { const c = { ...Season.CFG, ...p.cfg }; if (/^(green|yellow)[01]$/.test(f)) { const a = (c[f.slice(0, -1)] || []).slice(); a[+f.slice(-1)] = v; c[f.slice(0, -1)] = a; } else c[f] = v; p.cfg = { avg: c.avg, green: c.green, yellow: c.yellow, gap: c.gap, rate: c.rate }; });
        const m = $('#hmCSaved'); if (m) m.textContent = 'Guardado';
      }, 500);
    }
  }
  function onChange(e) {
    const t = e.target;
    if (t.dataset.hmoff) { H.off = t.value; ls('msCalOff', H.off); paint(); return; }
    if (t.id === 'hmQType') H.quick.type = t.value;
    else if (t.id === 'hmQDur') H.quick.dur = +t.value;
    else if (t.id === 'hmADay') H.add.day = t.value;
    else if (t.id === 'hmAType') H.add.type = t.value;
    else if (t.id === 'hmADur') H.add.dur = +t.value;
    else if (t.id === 'hmRegSel') { H.reg = t.value; paint(); }
    else if (t.id === 'hmTType') { H.tf.type = t.value; paint(); }
    else if (t.id === 'hmTTeam') { H.tf.team = t.value; paint(); }
    else if (t.id === 'hmSeason') { H.season = t.value === 'all' ? 'all' : +t.value; paint(); }
    else if (t.dataset.hmw === 'focus') onInput(e);
  }
  function onKey(e) {
    if (e.key !== 'Enter') return;
    if (e.target.id === 'hmQGoal') { e.preventDefault(); onClick({ target: $('[data-hm="quick"]') }); }
    if (e.target.id === 'hmAGoal') { e.preventDefault(); onClick({ target: $('[data-hm="add"]') }); }
  }

  /* ---------- ventanas: sesión, regulación, torneo ---------- */
  const modal = html => { $('#modalBox').innerHTML = html; $('#modal').classList.remove('hide'); $('#mClose').onclick = closeModal; };
  /** Cerrar (o ver y cambiar) una sesión: lo previsto, lo real con los minutos por pilar, si cumpliste y lo que te llevas. */
  async function sessDialog(id, mode) {
    const all = await Sess.list(), s0 = all.find(x => x.id === id);
    if (!s0) return;
    const d = await data(), s = d.sess.find(x => x.id === id);
    const st = Season.stateOf(s, d.openId);
    // Lo real se pone al cerrarla (o al ver una hecha); mientras está abierta, el tiempo lo sigue contando la app.
    const real = mode === 'close' || st === 'done';
    const tr = Season.tracked(s), trTot = Season.sum(tr);
    // Al cerrarla (o mientras está abierta), lo que ha medido el cronómetro, al minuto; si no midió nada, lo previsto.
    const live = (st === 'open' || mode === 'close') && trTot > 0;
    const realMin = live ? trTot : s.realMin || (st === 'open' || mode === 'close' ? s.planMin || 0 : Season.realMin(s, M, d.openId).total);
    let min = live ? { ...tr } : s.min && Season.sum(s.min) ? { ...Season.zero(), ...s.min } : trTot ? roundTo(tr, realMin) : Season.split(realMin, s.type);
    const games = mine().filter(m => m.session === s.id).sort((a, b) => b.endedAt - a.endedAt);
    // Equipos de la sesión: los que pusiste; si no, con los que jugaste sus partidas (o el de la sesión).
    const played = new Set(games.map(m => m.team).filter(Boolean));
    let teams = Array.isArray(s.teams) && s.teams.length ? s.teams.slice() : played.size && real ? [...played] : s.teamId ? [s.teamId] : [];
    modal(`<div class="head"><div><h1 style="font-size:22px">${mode === 'close' ? 'Cerrar sesión' : 'Sesión'}</h1><p class="note"><span class="nolang">${esc(s.name)}</span> · <span>${ST[stateX(s, d)]}</span></p></div><button class="btn" id="mClose">Cerrar</button></div>
      <div class="hmform">
        <div class="hmline"><label class="field hmgrow">Nombre<input type="text" id="sfName" maxlength="80" value="${esc(s.name)}"></label><label class="field">Tipo<select id="sfType">${typeOpts(s.type)}</select></label></div>
        <div class="field"><span>Objetivos <span class="note">(uno o varios; marca ✔ o ✘ cuando sepas si lo has cumplido)</span></span><div id="sfGoals">${goalRows(Season.goalsOf(s), 'Tu error más repetido o lo que toque probar')}</div><button class="btn sm" data-gadd="1">+ <span>Añadir objetivo</span></button></div>
        <div class="hmline"><label class="field">Día previsto<input type="date" id="sfDay" value="${esc(s.day || '')}"></label><label class="field">Duración prevista<select id="sfPlan">${durOpts(s.planMin || 0, true)}</select></label><label class="field" title="Opcional: a esa hora te avisa la app (si está abierta)">Hora<input type="time" id="sfTime" value="${esc(s.time || '')}"></label></div>
        <div class="field"><span>Reparto previsto <span class="note">(por defecto, el del tipo; cámbialo a tu gusto)</span></span><span class="hmmins">${Season.PILLARS.map(([p, n]) => `<label class="field">${n}<input type="number" min="0" max="900" step="5" data-sfpl="${p}" value="${esc(Season.planOfS(s)[p])}"></label>`).join('')}</span><span class="note" id="sfPlSum"></span></div>
        <div class="field"><span>Equipos <span class="note">(uno, varios o ninguno)</span></span><div class="sfteams" id="sfTeams">${d.teams.map(t => `<button type="button" class="sfteam" data-sfteam="${esc(t.id)}" aria-pressed="${teams.includes(t.id)}"><span class="nolang">${esc(t.name)}</span>${played.has(t.id) ? '<small>jugado</small>' : ''}</button>`).join('') || '<span class="note">Aún no tienes equipos.</span>'}</div></div>
        ${real ? `<h3 class="hmfh">Lo que hiciste</h3>
        <div class="hmline"><label class="field">Día<input type="date" id="sfRDay" value="${esc(s.realDay || (Season.isDay(s.day) && s.day < Season.today() ? s.day : Season.today()))}"></label><label class="field">Duración (min)<input type="number" id="sfRMin" min="0" max="900" step="1" value="${esc(realMin)}"></label>
          <span class="hmmins">${Season.PILLARS.map(([p, n]) => `<label class="field">${n}<input type="number" min="0" max="900" step="1" data-sfmin="${p}" value="${esc(min[p])}"></label>`).join('')}</span></div>
        <p class="note" id="sfSum"></p>
        ${trTot ? `<p class="note"><span>Medido por la app:</span> ${Season.PILLARS.filter(([p]) => tr[p]).map(([p, n]) => `<span>${n}</span> ${Season.dur(tr[p])}`).join(' · ')}</p>` : ''}
        <p class="note">¿Has cumplido los objetivos? Márcalo arriba con ✔ o ✘ en cada uno.</p>
        <label class="field">Notas<textarea id="sfNotes" rows="3" maxlength="4000">${esc([s.notes, s.other].filter(x => String(x || '').trim()).join('\n'))}</textarea></label>
        <label class="field">Lo que te llevas a la siguiente <span class="note">(sale en Inicio, en Jugar y en el menú)</span><textarea id="sfLesson" rows="2" maxlength="1000">${esc(s.lesson || '')}</textarea></label>
        ${games.length ? `<h3 class="hmfh">Partidas de la sesión <span class="note">· marca las que quieres analizar</span></h3><div class="hmgames">${games.slice(0, 24).map(m => `<label class="hmgame ${m.result || ''}"><input type="checkbox" data-sfan="${esc(m.id)}"${m.mark && m.mark.a === true ? ' checked' : ''}${m.mark && m.mark.a === 'done' ? ' disabled' : ''}>${spr((m[m.opp] || { leads: [] }).leads[0] || 'Pikachu', 'xs')}<span class="nolang">${esc((m[m.opp] || {}).name || '?')}</span>${m.mark && m.mark.a === 'done' ? '<small>analizada</small>' : ''}</label>`).join('')}</div>` : ''}` : ''}
        <div class="row-btns"><button class="btn danger" data-sf="del" title="Borrar la sesión (sus partidas se quedan)">Borrar</button><span class="note" id="sfMsg"></span><span style="flex:1"></span>${st === 'done' || st === 'skip' ? '<button class="btn" data-sf="reopen" title="Seguir con ella: vuelve a contar el tiempo">Volver a abrirla</button>' : st === 'plan' ? '<button class="btn" data-sf="reopen">▶ Empezar</button>' : ''}<button class="btn primary" data-sf="save">${mode === 'close' ? 'Cerrar la sesión' : 'Guardar'}</button></div>
      </div>`);
    const box = $('#modalBox');
    const readGoals = () => [...box.querySelectorAll('.rfgoal')].map(x => ({ t: x.querySelector('input').value.trim().slice(0, 300), ok: x.dataset.ok === '1' ? true : x.dataset.ok === '0' ? false : null }));
    const putGoals = G => { $('#sfGoals').innerHTML = goalRows(G, 'Tu error más repetido o lo que toque probar'); };
    const sumMsg = () => {
      const r = +($('#sfRMin') || {}).value || 0, m = Season.PK.reduce((a, p) => a + (+(box.querySelector(`[data-sfmin="${p}"]`) || {}).value || 0), 0), el = $('#sfSum');
      if (el) { el.textContent = m === r ? `Los minutos suman ${Season.dur(m)}.` : `Los minutos suman ${Season.dur(m)} y la sesión dura ${Season.dur(r)}.`; el.className = m === r ? 'note' : 'errmsg'; }
    };
    sumMsg();
    // Reparto previsto: el del tipo hasta que lo cambies; cambiar la duración o el tipo lo vuelve a poner.
    const plRead = () => { const o = {}; for (const p of Season.PK) o[p] = Math.max(0, Math.round(+(box.querySelector(`[data-sfpl="${p}"]`) || {}).value || 0)); return o; };
    const plPut = m => { for (const p of Season.PK) { const i = box.querySelector(`[data-sfpl="${p}"]`); if (i) i.value = m[p]; } plMsg(); };
    const plMsg = () => { const t = Season.sum(plRead()), el = $('#sfPlSum'); if (el) el.textContent = t ? `${typeof I18N !== 'undefined' && I18N.lang === 'en' ? 'Total' : 'Suma'} ${Season.dur(t)}` : ''; };
    plMsg();
    box.addEventListener('change', e => { if (e.target.id === 'sfPlan' || e.target.id === 'sfType') plPut(Season.split(+$('#sfPlan').value || 0, $('#sfType').value)); });
    box.addEventListener('input', e => { if (e.target.dataset && e.target.dataset.sfpl) plMsg(); });
    box.oninput = e => {
      if (e.target.id === 'sfRMin') { const r = +e.target.value || 0; min = trTot ? roundTo(tr, r) : Season.split(r, $('#sfType').value); for (const p of Season.PK) { const i = box.querySelector(`[data-sfmin="${p}"]`); if (i) i.value = min[p]; } }
      sumMsg();
    };
    box.onchange = e => { if (e.target.id === 'sfType' && $('#sfRMin') && !trTot) { min = Season.split(+$('#sfRMin').value || 0, e.target.value); for (const p of Season.PK) { const i = box.querySelector(`[data-sfmin="${p}"]`); if (i) i.value = min[p]; } sumMsg(); } };
    box.onclick = async e => {
      const o = e.target.closest('[data-gok]');
      if (o) { const row = o.closest('.rfgoal'); row.dataset.ok = row.dataset.ok === o.dataset.gok ? '' : o.dataset.gok; row.querySelectorAll('[data-gok]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.gok === row.dataset.ok))); return; }
      if (e.target.closest('[data-gadd]')) { const G = readGoals(); G.push({ t: '', ok: null }); putGoals(G); const L = box.querySelectorAll('.rfgoal input'); if (L.length) L[L.length - 1].focus(); return; }
      const gu = e.target.closest('[data-gup]');
      if (gu) { const G = readGoals(), i = +gu.dataset.gup; [G[i - 1], G[i]] = [G[i], G[i - 1]]; putGoals(G); return; }
      const dg = e.target.closest('[data-gdel]');
      if (dg) { const G = readGoals(); G.splice(+dg.dataset.gdel, 1); putGoals(G.length ? G : [{ t: '', ok: null }]); return; }
      const tb = e.target.closest('[data-sfteam]');
      if (tb) { const k = tb.dataset.sfteam; teams = teams.includes(k) ? teams.filter(x => x !== k) : [...teams, k]; tb.setAttribute('aria-pressed', String(teams.includes(k))); return; }
      const b = e.target.closest('[data-sf]');
      if (!b) return;
      if (b.dataset.sf === 'reopen') { closeModal(); await startSession(id); return; }
      if (b.dataset.sf === 'del') { if (await delSess(id)) { closeModal(); paint(); } return; }
      const patch = {
        name: ($('#sfName').value.trim() || s.name).slice(0, 80), type: $('#sfType').value, ...(G => ({ goals: G, goal: G.map(g => g.t).join('\n'), ok: Season.goalsSum({ goals: G }).all }))(readGoals().filter(g => g.t)),
        day: Season.isDay($('#sfDay').value) ? $('#sfDay').value : '', time: /^\d\d:\d\d$/.test(($('#sfTime') || {}).value || '') ? $('#sfTime').value : '', ...(() => {
          const pl = plRead(), t = Season.sum(pl), def = Season.split(+$('#sfPlan').value || 0, $('#sfType').value);
          const same = Season.PK.every(p => pl[p] === def[p]);
          return same || !t ? { planMin: +$('#sfPlan').value || 0, planSplit: null } : { planMin: t, planSplit: pl };
        })(), teamId: teams[0] || '', teams: teams.filter(x => d.teams.some(t => t.id === x))
      };
      if (real) {
        const m = {}; for (const p of Season.PK) m[p] = Math.max(0, Math.round(+box.querySelector(`[data-sfmin="${p}"]`).value || 0));
        Object.assign(patch, { realDay: Season.isDay($('#sfRDay').value) ? $('#sfRDay').value : Season.today(), realMin: Math.max(0, Math.round(+$('#sfRMin').value || 0)), min: Season.sum(m) ? m : null, notes: $('#sfNotes').value.slice(0, 4000), lesson: $('#sfLesson').value.trim().slice(0, 1000), other: '' });
        for (const c of box.querySelectorAll('[data-sfan]:not([disabled])')) {
          const g = M.find(x => x.id === c.dataset.sfan); if (!g) continue;
          const was = !!(g.mark && g.mark.a === true);
          if (was !== c.checked) { const mk = { r: '', ...(g.mark || {}), a: c.checked }; g.mark = mk.r || mk.a ? mk : null; await api.setMark(g.id, g.mark); }
        }
      }
      b.disabled = true;
      if (mode === 'close') await Sess.finish(id, patch); else await Sess.update(id, patch);
      closeModal(); paint();
    };
  }
  /** Los minutos medidos llevados a la duración que pongas (al minuto). */
  function roundTo(tr, total) {
    const tot = Season.sum(tr);
    if (!tot) return Season.zero();
    const parts = {}; for (const p of Season.PK) parts[p] = tr[p];
    const out = Season.zero(), keys = Season.PK.filter(p => tr[p] > 0);
    for (const p of keys) out[p] = Math.round((tr[p] / tot) * total);
    const diff = total - Season.sum(out);
    if (diff) { const big = keys.slice().sort((a, b) => tr[b] - tr[a])[0]; out[big] = Math.max(0, out[big] + diff); }
    return out;
  }
  /** Filas de objetivos del diálogo de la regulación: texto, ✔ / ✘ y quitar. Siempre al menos una vacía. */
  function goalRows(G, ph = 'Ej.: llegar a 1500 en el ladder') {
    const L = G.length ? G : [{ t: '', ok: null }];
    return L.map((g, i) => `<div class="rfgoal" data-ok="${g.ok === true ? '1' : g.ok === false ? '0' : ''}"><input type="text" maxlength="300" value="${esc(g.t)}" placeholder="${esc(ph)}"><span class="seg"><button data-gok="1" aria-pressed="${g.ok === true}" title="Cumplido">✔</button><button data-gok="0" aria-pressed="${g.ok === false}" title="No cumplido">✘</button></span>${i > 0 ? `<button class="btn sm ibtn" data-gup="${i}" title="Subir el objetivo">↑</button>` : ''}<button class="btn sm ibtn" data-gdel="${i}" title="Quitar el objetivo">✕</button></div>`).join('');
  }
  async function regDialog(id) {
    const p = normPlan(await DB.get('plan')), r = p.regs.find(x => x.id === id) || { id: '', name: SET.reg && SET.reg.name ? SET.reg.name.replace(/^Reg\s+/i, '') : '', start: Season.weekOf(Season.today()), end: '', goal: '', ok: null, result: '', eval: {}, error: '', impr: '', change: '' };
    const ev = r.eval || {};
    modal(`<div class="head"><div><h1 style="font-size:22px">${id ? 'Regulación' : 'Nueva regulación'}</h1><p class="note">Las semanas entre sus fechas cuentan para ella.</p></div><button class="btn" id="mClose">Cerrar</button></div>
      <div class="hmform">
        <div class="hmline"><label class="field hmgrow">Nombre<input type="text" id="rfName" maxlength="60" value="${esc(r.name)}" placeholder="M-C"></label><label class="field">Inicio<input type="date" id="rfStart" value="${esc(r.start)}"></label><label class="field">Fin<input type="date" id="rfEnd" value="${esc(r.end || '')}"></label></div>
        <label class="field">Formato de Showdown <span class="note">(sus equipos, Mi PC y partidas van con él)</span><input type="text" id="rfFormat" list="dlRegFmt" maxlength="80" value="${esc(P.fmtOfPlan(r) || (id ? '' : P.regId(SET.reg && SET.reg.id)))}" placeholder="gen9championsvgc2026regmd"><datalist id="dlRegFmt">${[...new Set([...(SET.regs || []).map(x => P.regId(x.id)), ...P.regs()])].map(x => `<option value="${esc(x)}">`).join('')}</datalist></label>
        <div class="field"><span>Objetivos <span class="note">(los que quieras; marca ✔ o ✘ cuando sepas si lo has cumplido)</span></span><div id="rfGoals">${goalRows(Season.goalsOf(r))}</div><button class="btn sm" data-gadd="1">+ <span>Añadir objetivo</span></button></div>
        <h3 class="hmfh">Al terminar</h3>
        <div class="hmline"><label class="field hmgrow">Resultado final<input type="text" id="rfResult" maxlength="300" value="${esc(r.result || '')}" placeholder="ELO, rango, torneo…"></label></div>
        <div class="hmline">${Season.PILLARS.map(([pk, n]) => `<label class="field">${n}<select data-rfev="${pk}">${EVAL.map(([v, l]) => `<option value="${v}"${(ev[pk] || '') === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`).join('')}</div>
        <label class="field">Error más repetido<input type="text" id="rfError" maxlength="300" value="${esc(r.error || '')}"></label>
        <label class="field">Impresiones finales<textarea id="rfImpr" rows="2" maxlength="2000">${esc(r.impr || '')}</textarea></label>
        <label class="field">Qué cambiarías la próxima regulación<textarea id="rfChange" rows="2" maxlength="2000">${esc(r.change || '')}</textarea></label>
        <div class="row-btns"><span class="note" id="rfMsg"></span><span style="flex:1"></span><button class="btn primary" data-rf="save">Guardar</button></div></div>`);
    const box = $('#modalBox');
    // Los objetivos que hay escritos ahora en la ventana (texto y ✔ / ✘ de cada fila).
    const readGoals = () => [...box.querySelectorAll('.rfgoal')].map(x => ({ t: x.querySelector('input').value.trim().slice(0, 300), ok: x.dataset.ok === '1' ? true : x.dataset.ok === '0' ? false : null }));
    const putGoals = G => { $('#rfGoals').innerHTML = goalRows(G); };
    box.oninput = box.onchange = null;
    box.onclick = async e => {
      const o = e.target.closest('[data-gok]');
      if (o) { const row = o.closest('.rfgoal'); row.dataset.ok = row.dataset.ok === o.dataset.gok ? '' : o.dataset.gok; row.querySelectorAll('[data-gok]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.gok === row.dataset.ok))); return; }
      if (e.target.closest('[data-gadd]')) { const G = readGoals(); G.push({ t: '', ok: null }); putGoals(G); const L = box.querySelectorAll('.rfgoal input'); if (L.length) L[L.length - 1].focus(); return; }
      const gu = e.target.closest('[data-gup]');
      if (gu) { const G = readGoals(), i = +gu.dataset.gup; [G[i - 1], G[i]] = [G[i], G[i - 1]]; putGoals(G); return; }
      const dg = e.target.closest('[data-gdel]');
      if (dg) { const G = readGoals(); G.splice(+dg.dataset.gdel, 1); putGoals(G.length ? G : [{ t: '', ok: null }]); return; }
      if (!e.target.closest('[data-rf]')) return;
      const name = $('#rfName').value.trim(), start = $('#rfStart').value, end = $('#rfEnd').value;
      if (!name || !Season.isDay(start)) { $('#rfMsg').textContent = 'Ponle un nombre y la fecha de inicio.'; $('#rfMsg').className = 'errmsg'; return; }
      if (Season.isDay(end) && end < start) { $('#rfMsg').textContent = 'El fin va después del inicio.'; $('#rfMsg').className = 'errmsg'; return; }
      const ev2 = {}; for (const s of box.querySelectorAll('[data-rfev]')) ev2[s.dataset.rfev] = s.value;
      const x = { ...r, id: r.id || `r${Date.now().toString(36)}`, name: name.slice(0, 60), start, end: Season.isDay(end) ? end : '', result: $('#rfResult').value.trim().slice(0, 300), eval: ev2, error: $('#rfError').value.trim().slice(0, 300), impr: $('#rfImpr').value.trim().slice(0, 2000), change: $('#rfChange').value.trim().slice(0, 2000) };
      x.format = P.regId($('#rfFormat').value) || undefined;
      // Varios objetivos (goals); goal y ok se siguen guardando para lo antiguo: el texto de todos y si están todos cumplidos.
      x.goals = readGoals().filter(g => g.t).slice(0, 20);
      x.goal = x.goals.map(g => g.t).join('\n').slice(0, 2000);
      x.ok = Season.goalsSum(x).all;
      await savePlan(pp => { const i = pp.regs.findIndex(y => y.id === x.id); if (i >= 0) pp.regs[i] = x; else pp.regs.push(x); });
      // Si es la de hoy, Ajustes, equipos, Mi PC y el Dashboard pasan a ella.
      if (typeof syncRegFromPlan === 'function' && await syncRegFromPlan()) { if (typeof Calc !== 'undefined' && Calc.reloadTeams) Calc.reloadTeams(); }
      H.reg = x.id; closeModal(); paint();
    };
  }
  /**
   * Un torneo tuyo. Primero, los datos básicos (nombre, fechas, tier, modalidad, formato, lugar, equipo y entrada): queda «previsto».
   * Cuando ya ha pasado, se rellena el resto (puesto, jugadores, CP, premios y gastos) y queda jugado.
   */
  async function tourDialog(id, preset, opts = {}) {
    const all = (await DB.get('misTorneos')) || [], d = await data();
    const t = all.find(x => x.id === id) || { id: '', name: '', date: Season.today(), end: '', tier: 'limitless', mode: 'online', format: '', venue: '', players: '', place: '', cp: null, entry: 0, extra: 0, costs: {}, notes: '', teamId: SET.teamId || '', planned: true, ...(preset || {}) };
    const c = t.costs || {};
    const nv = v => (v === '' || v == null ? '' : esc(v));
    // Lo completo si ya ha pasado (o si lo pides); si es futuro, solo lo básico.
    const past = Season.isDay(t.date) && t.date <= Season.today();
    let full = !!opts.full || (!!t.id && !t.planned) || past;
    const regNames = [...new Set(((d.plan && d.plan.regs) || []).map(r => r.name).filter(Boolean))];
    modal(`<div class="head"><div><h1 style="font-size:22px">${!id ? 'Añadir torneo' : t.planned && !past ? 'Torneo previsto' : t.planned ? '¿Cómo fue el torneo?' : 'Torneo'}</h1><p class="note" id="tfSub"></p></div><button class="btn" id="mClose">Cerrar</button></div>
      <div class="hmform">
        <div class="hmline"><label class="field hmgrow">Evento<input type="text" id="tfName" maxlength="100" value="${esc(t.name)}" placeholder="Ej.: Regional de Sevilla"></label><label class="field">Fecha<input type="date" id="tfDate" value="${esc(t.date || '')}"></label><label class="field" title="Si dura más de un día (opcional)">Hasta<input type="date" id="tfEnd" value="${esc(t.end || '')}"></label></div>
        <div class="hmline"><label class="field hmgrow">Tier<select id="tfTier">${Season.TIERS.map(x => `<option value="${x.k}"${t.tier === x.k ? ' selected' : ''}>${x.n}</option>`).join('')}</select></label><label class="field">Modalidad<select id="tfMode"><option value="online"${t.mode === 'online' ? ' selected' : ''}>Online</option><option value="inperson"${t.mode !== 'online' ? ' selected' : ''}>Presencial</option></select></label>
          <label class="field">Formato<input type="text" id="tfFormat" maxlength="80" list="tfFormats" value="${esc(t.format || '')}" placeholder="Ej.: Reg M-D · Bo3 · suizo + top cut"><datalist id="tfFormats">${regNames.map(r => `<option value="Reg ${esc(r)} · Bo3">`).join('')}<option value="Bo1"><option value="Bo3 · suizo + top cut"></datalist></label></div>
        <div class="hmline"><label class="field hmgrow">Lugar<input type="text" id="tfVenue" maxlength="100" value="${esc(t.venue || '')}" placeholder="Ciudad, sede o «online»"></label><label class="field hmgrow">Equipo<select id="tfTeam">${teamOpts(d, t.teamId)}</select></label><label class="field">Entrada<input type="number" id="tfEntry" min="0" step="0.01" value="${nv(t.entry)}"></label></div>
        <div class="tfres${full ? '' : ' hide'}">
          <h3 class="hmfh">Cómo fue</h3>
          <div class="hmline"><label class="field">Puesto<input type="number" id="tfPlace" min="1" max="100000" value="${nv(t.place)}"></label><label class="field">Jugadores<input type="number" id="tfPlayers" min="0" max="100000" value="${nv(t.players)}"></label><label class="field">CP <span class="note" id="tfCpAuto"></span><input type="number" id="tfCp" min="0" max="2000" value="${t.cp != null && t.cp !== '' ? esc(t.cp) : ''}" placeholder="De la tabla"></label></div>
          <h3 class="hmfh">Dinero</h3>
          <div class="hmline"><label class="field">Premio extra <span class="note">(el del organizador)</span><input type="number" id="tfExtra" min="0" step="0.01" value="${nv(t.extra)}"></label><span class="note" id="tfPrize"></span></div>
          <div class="hmline">${[['travel', 'Transporte'], ['lodging', 'Alojamiento'], ['food', 'Comida y gastos'], ['other', 'Otros gastos']].map(([k, n]) => `<label class="field">${n}<input type="number" min="0" step="0.01" data-tfc="${k}" value="${nv(c[k])}"></label>`).join('')}</div></div>
        <label class="field">Notas<textarea id="tfNotes" rows="2" maxlength="2000" placeholder="${full ? 'Qué funcionó, qué cambiarías, rivales…' : 'Viaje, alojamiento, qué quieres llevar…'}">${esc(t.notes || '')}</textarea></label>
        <div class="row-btns"><span class="note" id="tfMsg"></span><span style="flex:1"></span>${full ? '' : '<button class="btn" data-tfmore="1" title="Puesto, jugadores, CP, premios y gastos">Rellenar todo ahora</button>'}<button class="btn primary" data-tf="save">${full ? 'Guardar' : 'Guardar como previsto'}</button></div></div>`);
    const box = $('#modalBox');
    const sub = () => { $('#tfSub').textContent = full ? 'Todo en euros. El CP y el premio oficial salen de la tabla de la temporada.' : 'Lo básico ahora; cuando pase, rellenas el puesto, el CP y el dinero.'; };
    const auto = () => {
      if (!full) return;
      const r = Season.cpFor($('#tfTier').value, $('#tfPlace').value, $('#tfPlayers').value), rate = Season.cfgOf(d.plan).rate || 1;
      $('#tfCpAuto').textContent = r.kick ? '(sin CP: pocos jugadores)' : Season.TIER[$('#tfTier').value].off ? `(tabla: ${r.cp})` : '(no da CP)';
      $('#tfPrize').textContent = r.usd ? `Premio oficial: ${eur(r.usd / rate)} (${r.usd} $)` : '';
    };
    sub(); auto();
    box.oninput = box.onchange = auto;
    box.onclick = async e => {
      if (e.target.closest('[data-tfmore]')) {
        full = true; box.querySelector('.tfres').classList.remove('hide'); e.target.closest('[data-tfmore]').remove();
        box.querySelector('[data-tf=save]').textContent = tt('Guardar'); sub(); auto(); return;
      }
      if (!e.target.closest('[data-tf]')) return;
      const name = $('#tfName').value.trim();
      if (!name) { $('#tfMsg').textContent = tt('Ponle un nombre.'); $('#tfMsg').className = 'errmsg'; return; }
      const n = v => (v === '' ? '' : Math.max(0, +v || 0));
      const costs = {}; for (const i of box.querySelectorAll('[data-tfc]')) costs[i.dataset.tfc] = Math.max(0, +i.value || 0);
      const date = Season.isDay($('#tfDate').value) ? $('#tfDate').value : '';
      const end = Season.isDay($('#tfEnd').value) && $('#tfEnd').value > date ? $('#tfEnd').value : '';
      const x = { ...t, id: t.id || `t${Date.now().toString(36)}`, name: name.slice(0, 100), date, end, tier: $('#tfTier').value, mode: $('#tfMode').value, format: $('#tfFormat').value.trim().slice(0, 80), venue: $('#tfVenue').value.trim().slice(0, 100), players: n($('#tfPlayers').value), place: n($('#tfPlace').value), cp: $('#tfCp').value === '' ? null : Math.max(0, +$('#tfCp').value || 0), entry: Math.max(0, +$('#tfEntry').value || 0), extra: Math.max(0, +$('#tfExtra').value || 0), costs, notes: $('#tfNotes').value.slice(0, 2000), teamId: $('#tfTeam').value,
        // Jugado cuando lo rellenas entero (o cuando pones el puesto); si no, sigue previsto.
        planned: full ? !(n($('#tfPlace').value) || (date && date <= Season.today())) : true };
      const list = ((await DB.get('misTorneos')) || []).slice(), i = list.findIndex(y => y.id === x.id);
      if (i >= 0) list[i] = x; else list.push(x);
      await DB.set('misTorneos', list);
      if (x.date) H.season = Season.seasonOf(x.date);
      closeModal(); paint();
    };
  }

  /** Importar tus Excel (plan y torneos): se juntan con lo que ya tengas (lo importado antes se sustituye). */
  async function importExcel() {
    const r = await api.importExcel();
    if (!r || !r.ok) return;
    const out = [];
    for (const f of r.files) {
      if (f.kind === 'error') { out.push(`${f.file}: ${f.why}`); continue; }
      if (f.kind === 'plan') {
        const all = await Sess.list(), ids = new Set(f.sessions.map(s => s.id));
        await Sess.save([...f.sessions, ...all.filter(s => !ids.has(s.id))]);
        await savePlan(p => {
          for (const [k, w] of Object.entries(f.weeks)) p.weeks[k] = { ...(p.weeks[k] || {}), ...w };
          for (const g of f.regs) { const i = p.regs.findIndex(x => x.id === g.id || x.name === g.name); if (i >= 0) p.regs[i] = { ...p.regs[i], ...g, id: p.regs[i].id }; else p.regs.push(g); }
          p.cfg = { ...p.cfg, ...f.cfg };
        });
        out.push(`${f.file}: ${f.sessions.length} sesiones, ${Object.keys(f.weeks).length} semanas y ${f.regs.length} regulaciones.`);
      } else if (f.kind === 'tours') {
        const all = ((await DB.get('misTorneos')) || []).slice(), ids = new Set(f.tours.map(t => t.id));
        await DB.set('misTorneos', [...all.filter(t => !ids.has(t.id)), ...f.tours]);
        if (f.cfg.rate) await savePlan(p => { p.cfg = { ...p.cfg, rate: f.cfg.rate }; });
        out.push(`${f.file}: ${f.tours.length} torneos.`);
      }
    }
    H.imp = out;
    load(); paint();
  }

  /* ---------- cronómetro de la sesión abierta, en el menú lateral ---------- */
  /**
   * Objetivo en el menú mientras juegas (0.36.7): solo el primero sin marcar; con ✔ queda cumplido y sale el siguiente.
   * ↶ desmarca el último (por si se pulsó sin querer).
   */
  function sideGoal(s) {
    const G = Season.goalsOf(s), i = G.findIndex(g => g.ok == null), done = G.filter(g => g.ok != null).length;
    if (!G.length) return '<button class="clink sbgoal" data-sbedit="1">Sin objetivo: ponle uno</button>';
    const back = done ? '<button class="sbgb" data-sbgback="1" title="Volver al objetivo anterior">↶</button>' : '';
    if (i < 0) { const ok = G.filter(g => g.ok).length; return `<div class="sbgnow all"><div class="sbgh"><small>${ok === G.length ? 'Objetivos cumplidos' : 'Objetivos'}</small><b>${ok}/${G.length}</b>${back}</div></div>`; }
    return `<div class="sbgnow"><div class="sbgh"><small>Objetivo</small>${G.length > 1 ? `<b>${i + 1}/${G.length}</b>` : ''}${back}</div>
      <div class="sbgt"><span class="nolang" title="${esc(G[i].t)}">${esc(G[i].t)}</span><button class="sbgk" data-sbgok="${i}" title="Cumplido: pasa al siguiente">✔</button></div></div>`;
  }
  /** Marca (✔) el objetivo i de la sesión abierta o, con i = -1, desmarca el último marcado. */
  async function markGoal(i) {
    const x = (await Sess.list()).find(y => y.id === SET.sessionId); if (!x) return;
    const G = Season.goalsOf(x);
    if (i < 0) {
      const first = G.findIndex(g => g.ok == null), end = first < 0 ? G.length : first;
      let j = end - 1; if (j < 0) j = G.map(g => g.ok != null).lastIndexOf(true);
      if (j < 0) return; G[j].ok = null;
    } else { if (!G[i]) return; G[i].ok = true; }
    await Sess.update(x.id, { goals: G, goal: G.map(y => y.t).join('\n'), ok: Season.goalsSum({ goals: G }).all });
    refresh();
  }
  async function bar() {
    const el = $('#sessTimer');
    if (!el || W2) return;
    const s = SET.sessionId ? (await Sess.list()).find(x => x.id === SET.sessionId) : null;
    const on = !!(s && (!s.state || s.state === 'open'));
    document.body.classList.toggle('timeron', on); // con el cronómetro, el menú se compacta para que quepa
    if (!on) { el.classList.add('hide'); el.innerHTML = ''; return; }
    el.classList.remove('hide');
    const r = Season.realMin({ ...s, track: Sess.trackOf(s) }, M, s.id), idle = Sess.wasIdle();
    // Lo que te llevas de la última sesión cerrada (la más reciente con algo apuntado).
    const prev = (await Sess.list()).filter(x => x.id !== s.id && Season.stateOf(x, s.id) === 'done' && String(x.lesson || '').trim())
      .sort((a, b) => String(Season.dayCount(b, s.id)).localeCompare(String(Season.dayCount(a, s.id))) || (b.up || 0) - (a.up || 0))[0];
    el.innerHTML = `<div class="sttop2"><span class="sbtime" title="Tiempo de la sesión">⏱ <b id="sbTimer">${Season.dur(r.total)}</b>${s.planMin > 0 ? `<small> / ${Season.dur(s.planMin)}</small>` : ''}</span><button class="btn sm" data-sbclose="1">Cerrar sesión</button></div>
      <div class="sbinfo"><b class="sbtype">${typeN(s.type)}</b>${sideGoal(s)}</div>
      ${actBtns(s, false, idle)}
      ${prev ? `<p class="sbles" title="${esc(prev.lesson)}"><small>💡 De la última sesión</small> <span class="nolang">${esc(prev.lesson)}</span></p>` : ''}`;
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-sbact]');
    if (a && SET.sessionId) { Sess.flush().then(() => { Sess.setAct(a.dataset.sbact); bar(); $$('#v-inicio [data-sbact]').forEach(x => { const on = x.dataset.sbact === a.dataset.sbact; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }); }); return; }
    const gk = e.target.closest('[data-sbgok], [data-sbgback]');
    if (gk && SET.sessionId) { if (gk.disabled) return; gk.disabled = true; markGoal(gk.dataset.sbgok != null ? +gk.dataset.sbgok : -1); return; }
    if (e.target.closest('[data-sbclose]') && SET.sessionId) sessDialog(SET.sessionId, 'close');
    if (e.target.closest('[data-sbedit]') && SET.sessionId) sessDialog(SET.sessionId, 'edit');
  });
  /** Desde el cronómetro (cada 15 s): el tiempo en el menú y en Hoy. */
  function tick(s) {
    const t = Sess.trackOf(s), r = Season.realMin({ ...s, track: t }, M, s.id);
    for (const x of $$('#hmTimer, #sbTimer')) x.textContent = Season.dur(r.total);
    for (const x of $$('[data-sbmin]')) x.textContent = Season.dur(t[x.dataset.sbmin]);
    for (const x of $$('[data-sbbar]')) x.style.width = `${barW(t[x.dataset.sbbar], +x.dataset.plan)}%`;
  }

  const el = $('#v-inicio');
  el.addEventListener('click', onClick);
  el.addEventListener('input', onInput);
  el.addEventListener('change', onChange);
  el.addEventListener('keydown', onKey);
  // Arrastrar una sesión prevista a otro día de la semana.
  el.addEventListener('dragstart', e => { const c = e.target.closest && e.target.closest('[data-drag]'); if (!c) return; e.dataTransfer.setData('text/plain', c.dataset.drag); e.dataTransfer.effectAllowed = 'move'; c.classList.add('dragging'); });
  el.addEventListener('dragend', () => { $$('#v-inicio .dragging, #v-inicio .dropon').forEach(x => x.classList.remove('dragging', 'dropon')); });
  el.addEventListener('dragover', e => { const c = e.target.closest ? e.target.closest('[data-drop]') : null; if (!c) return; e.preventDefault(); $$('#v-inicio .dropon').forEach(x => x !== c && x.classList.remove('dropon')); c.classList.add('dropon'); });
  el.addEventListener('drop', async e => {
    const c = e.target.closest ? e.target.closest('[data-drop]') : null, id = e.dataTransfer.getData('text/plain');
    if (!c || !id) return;
    e.preventDefault();
    await Sess.update(id, { day: c.dataset.drop }); H.msg = ''; paint();
  });
  VIEWS.inicio = paint;
  DB.onChange(k => { if (k === 'sesiones' || k === 'plan' || k === 'misTorneos') refresh(); });
  return { render: paint, refresh, tick, bar, sessDialog, state: H };
})();

/** Lo que antes era la pantalla de inicio: ahora es la sección Inicio. */
const Start = { show: () => show('inicio'), hide() {}, refresh: () => Home.refresh(), defName: () => Sess.defName(), state: {} };
