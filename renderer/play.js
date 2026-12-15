'use strict';
/*
 * Macar Showdown · Jugar.
 * - Notas de la partida: la barra de abajo se engancha al combate que tienes delante; lo que escribes pasa a
 *   la partida al guardarse (y se sigue guardando si escribes después).
 * - Sonido: Showdown arranca silenciado; el botón del altavoz lo activa o lo vuelve a silenciar.
 * - Aviso de versión nueva (se descarga sola y se instala al reiniciar).
 */
/* global api, DB, P, $, esc, SET, NoteHL, M, Stats, spr, show, newId, I18N, MVER, Viewer, teamOf */

const Play = (() => {
  const st = { cur: null, mid: null, saveT: null, open: true, muted: true };
  try { st.open = localStorage.getItem('msNotes') !== '0'; } catch (e) { /* nada */ }
  const bar = $('#notesBar'), txt = $('#nbText');
  NoteHL.wrap(txt);

  /* ---------- notas ---------- */
  function setOpen(v) {
    st.open = v;
    bar.classList.toggle('closed', !v);
    try { localStorage.setItem('msNotes', v ? '1' : '0'); } catch (e) { /* nada */ }
  }
  $('#nbToggle').addEventListener('click', () => setOpen(!st.open));
  setOpen(st.open);

  async function loadNotes(mid) {
    const live = ((await DB.get('liveNotes')) || {})[mid];
    let v = live || '';
    if (!v) { const m = await api.get(mid); if (m && m.notes) v = m.notes; }
    if (st.mid === mid && document.activeElement !== txt) { txt.value = v; NoteHL.sync(txt); }
  }
  async function saveNotes() {
    const mid = st.mid;
    if (!mid) return;
    const all = { ...((await DB.get('liveNotes')) || {}) };
    if (txt.value) all[mid] = txt.value; else delete all[mid];
    // Solo se guardan las 60 más recientes (las demás ya están en sus partidas).
    const keys = Object.keys(all);
    if (keys.length > 60) for (const k of keys.slice(0, keys.length - 60)) delete all[k];
    await DB.set('liveNotes', all);
    if (await api.matchExists(mid)) await api.setNotes(mid, txt.value);
    $('#nbSaved').textContent = 'Guardado';
  }
  txt.addEventListener('input', () => { $('#nbSaved').textContent = ''; clearTimeout(st.saveT); st.saveT = setTimeout(saveNotes, 600); });
  /** Nota del turno de ahora: una línea nueva que empieza por [T5], lista para escribir. */
  function addLine(line, focus) {
    const v = txt.value.replace(/\s+$/, '');
    txt.value = (v ? `${v}\n` : '') + line;
    NoteHL.sync(txt);
    if (focus) { txt.focus(); txt.setSelectionRange(txt.value.length, txt.value.length); }
    txt.scrollTop = txt.scrollHeight;
    txt.dispatchEvent(new Event('input'));
  }
  /* Marcas (como un tracker de póker): «Por analizar», «Mala jugada», «Buena jugada» o una nota, en el turno de ahora
     o en el que elijas. Las marcas se apuntan sin quitarte el foco de Showdown; luego las filtras y las miras al analizar. */
  const turnIn = $('#nbTurn');
  turnIn.addEventListener('input', () => { st.turnPin = turnIn.value !== ''; });
  // «Nota» es una sola palabra (el diccionario no las traduce): en inglés se pone aquí.
  if (typeof I18N !== 'undefined' && I18N.lang === 'en') { const s = $('#nbMark span'); if (s) { s.textContent = 'Note'; s.classList.add('nolang'); } }
  $('#nbMarks').addEventListener('click', e => {
    const b = e.target.closest('[data-lm]');
    const cur = st.fake || st.cur;
    if (!b || !cur || txt.disabled) return;
    const t = st.turnPin && turnIn.value !== '' ? Math.max(0, Math.round(+turnIn.value) || 0) : cur.turn || 0;
    // Después vuelve a seguir el turno de ahora.
    st.turnPin = false; turnIn.value = cur.turn || 0;
    if (!b.dataset.lm) { if (!st.open) setOpen(true); addLine(`[T${t}] `, true); return; }
    const EN_L = { 'Por analizar': 'To analyse', 'Mal hecho': 'Bad play', 'Buena jugada': 'Good play' };
    addLine(`[T${t}] ${typeof I18N !== 'undefined' && I18N.lang === 'en' ? EN_L[b.dataset.lm] : b.dataset.lm}: `, false);
    const ok = $('#nbMarkOk');
    ok.textContent = `✓ T${t}`; ok.className = `nbmok ${b.classList.contains('look') ? 'look' : b.classList.contains('bad') ? 'bad' : 'good'}`;
    clearTimeout(st.markT); st.markT = setTimeout(() => { ok.textContent = ''; }, 2500);
  });

  /* ---------- tamaño de Showdown a mano, como en el navegador (− / + y Ctrl + / Ctrl − / Ctrl 0) ---------- */
  const sdv = $('#sd');
  let zoom = 1;
  try { zoom = Math.max(0.5, Math.min(2.5, +localStorage.getItem('msSdZoom') || 1)); } catch (e) { /* nada */ }
  const showZoom = () => { $('#sdZoomVal').textContent = `${Math.round(zoom * 100)}%`; };
  function setZoom(z, apply = true) {
    zoom = Math.round(Math.max(0.5, Math.min(2.5, z)) * 10) / 10;
    if (apply) { try { sdv.setZoomFactor(zoom); } catch (e) { /* aún no ha cargado */ } }
    try { localStorage.setItem('msSdZoom', String(zoom)); } catch (e) { /* nada */ }
    showZoom();
  }
  $('#sdZoomOut').addEventListener('click', () => setZoom(zoom - 0.1));
  $('#sdZoomIn').addEventListener('click', () => setZoom(zoom + 0.1));
  $('#sdZoomVal').addEventListener('click', () => setZoom(1));
  api.onSdZoom(z => setZoom(z, false));
  // Al cambiar el tamaño de la app, Showdown se queda con el suyo.
  api.onAppZoom(() => setZoom(zoom));
  sdv.addEventListener('dom-ready', () => setZoom(zoom));
  showZoom();

  function showCur(c) {
    const who = $('#nbWho'), stat = $('#playStat');
    // Las marcas y la nota, con el turno de ahora (salvo que hayas elegido otro); también al acabar el combate.
    for (const b of document.querySelectorAll('#nbMarks [data-lm]')) b.disabled = !c;
    turnIn.disabled = !c;
    if (!c) turnIn.value = '';
    else if (!st.turnPin && document.activeElement !== turnIn) turnIn.value = c.turn || 0;
    if (!c) {
      who.textContent = st.mid ? 'Última partida' : 'Abre un combate para tomar notas';
      stat.textContent = '';
      txt.disabled = !st.mid;
      return;
    }
    txt.disabled = false;
    const vs = c.opp ? `vs ${c.opp}` : 'Combate';
    who.textContent = `${vs} · ${c.ended ? 'terminado' : `turno ${c.turn}`}${c.player ? '' : ' · espectador'}`;
    stat.innerHTML = `${c.ended ? '<span class="pill">Terminado</span>' : '<span class="pill live">En combate</span>'} <b>${esc(vs)}</b> <span class="note">· ${esc(String(c.format || '').replace(/^\[Gen \d+[^\]]*\]\s*/, ''))} · turno ${c.turn}</span>`;
  }

  /* ---------- sonido (silenciado al abrir la app) ---------- */
  const sd = $('#sd');
  function applyMute() {
    try { sd.setAudioMuted(st.muted); } catch (e) { /* aún no ha cargado */ }
    const b = $('#sdMute');
    b.innerHTML = st.muted ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
    b.title = st.muted ? 'Showdown está en silencio: pulsa para activar el sonido' : 'Silenciar Showdown';
    b.classList.toggle('on', !st.muted);
  }
  sd.addEventListener('dom-ready', applyMute);
  /*
   * Al volver a la ventana (desde otro programa), Showdown no se sube solo: al perder el foco se apunta dónde estaba cada
   * parte desplazada y, al recuperarlo, si alguna ha subido sola se deja como estaba. Si ha bajado (mensajes nuevos), no se toca.
   */
  const KEEP_SCROLL = `(() => { if (window.__msKeep) return 1; window.__msKeep = 1; let S = [], g = 0;
    addEventListener('blur', e => { if (e.target === window) S = [...document.querySelectorAll('*')].filter(x => x.scrollTop > 0).map(x => [x, x.scrollTop]); });
    addEventListener('focus', e => { if (e.target !== window) return; const L = S, k = ++g, r = () => { if (k === g) L.forEach(([x, t]) => { if (x.isConnected && x.scrollTop < t - 2) x.scrollTop = t; }); };
      r(); requestAnimationFrame(r); setTimeout(r, 150); setTimeout(r, 400); });
    addEventListener('wheel', () => { g++; }, { passive: true, capture: true }); addEventListener('keydown', () => { g++; }, true); return 1; })()`;
  sd.addEventListener('dom-ready', () => { try { sd.executeJavaScript(KEEP_SCROLL, false).catch(() => {}); } catch (e) { /* sin webview */ } });
  $('#sdMute').addEventListener('click', () => { st.muted = !st.muted; applyMute(); });
  applyMute();

  /* ---------- bucle ---------- */
  async function tick() {
    let c = null;
    try { c = await api.current(); } catch (e) { c = null; }
    if (c && c.mid !== st.mid) { st.mid = c.mid; txt.value = ''; $('#nbSaved').textContent = ''; loadNotes(c.mid); }
    st.cur = c;
    showCur(st.fake || c);
    knownRival(st.fake || c);
    preTips(st.fake || c);
    muPrep(st.fake || c);
  }

  /* ---------- rival conocido: si ya has jugado contra él, qué pasó ---------- */
  const base = n => Stats.toID(Stats.baseName(n || ''));
  const day = t => new Date(t).toLocaleDateString((typeof I18N !== 'undefined' && I18N.lang === 'en') ? 'en-GB' : 'es-ES', { day: '2-digit', month: '2-digit', year: '2-digit' });
  const resTxt = r => (r === 'win' ? 'Victoria' : r === 'loss' ? 'Derrota' : 'Empate');
  function knownRival(c) {
    const box = $('#rivKnown');
    if (!box) return;
    const opp = c && c.player && c.opp ? c.opp : '';
    const key = opp ? `${opp}|${c.mid}|${typeof MVER !== 'undefined' ? MVER : 0}` : '';
    if (key === st.knownKey) return;
    st.knownKey = key;
    const id = Stats.toID(opp);
    const past = id ? M.filter(s => s.me && s.id !== c.mid && Stats.toID(Stats.theirs(s).name || '') === id).sort((a, b) => b.endedAt - a.endedAt) : [];
    if (!past.length || st.knownHidden === opp) { box.classList.add('hide'); box.innerHTML = ''; return; }
    const w = past.filter(s => s.result === 'win').length, l = past.filter(s => s.result === 'loss').length;
    // Sus equipos: las partidas con al menos 4 Pokémon iguales son el mismo equipo.
    const teams = [];
    for (const s of past) {
      const th = Stats.theirs(s), mons = (th.preview && th.preview.length ? th.preview : th.brought || []).slice(0, 6), ids = mons.map(base);
      if (!ids.length) continue;
      const t = teams.find(x => x.ids.filter(i => ids.includes(i)).length >= 4);
      if (t) t.games.push(s); else teams.push({ ids, mons, games: [s] });
    }
    const leadsOf = games => {
      const n = new Map();
      for (const s of games) { const L = (Stats.theirs(s).leads || []).slice(0, 2); if (L.length) { const k = L.slice().sort().join(' + '); n.set(k, { L, n: ((n.get(k) || {}).n || 0) + 1 }); } }
      return [...n.values()].sort((a, b) => b.n - a.n);
    };
    const notes = past.filter(s => (s.notes || '').trim()).slice(0, 3);
    const open = st.knownOpen !== false;
    box.innerHTML = `<div class="rkhead"><span class="pill ${w > l ? 'win' : l > w ? 'loss' : ''}">Rival conocido</span>
      <b class="nolang">${esc(opp)}</b><span class="rkrec">${w}–${l}${past.length - w - l ? ` · ${past.length - w - l} sin resultado` : ''} en ${past.length} partida${past.length === 1 ? '' : 's'} · última el ${day(past[0].endedAt)}</span>
      <span style="flex:1"></span><button class="btn sm" data-rk="toggle">${open ? 'Menos' : 'Ver qué pasó'}</button><button class="btn sm" data-rk="hide" title="Esconderlo en este combate">×</button></div>
      ${open ? `<div class="rkbody">
        <div class="rkteams">${teams.slice(0, 3).map(t => { const tw = t.games.filter(s => s.result === 'win').length, tl = t.games.filter(s => s.result === 'loss').length, ld = leadsOf(t.games)[0];
          return `<div class="rkteam"><div class="rkmons">${t.mons.map(n => spr(n, 'sm')).join('')}</div><span class="note">${t.games.length} partida${t.games.length === 1 ? '' : 's'} · tú ${tw}–${tl}${ld ? ` · abrió con ${ld.L.map(esc).join(' + ')}${ld.n > 1 ? ` (${ld.n} veces)` : ''}` : ''}</span></div>`; }).join('')}</div>
        ${notes.length ? `<div class="rknotes"><b>Tus notas</b>${notes.map(s => `<p><span class="note">${day(s.endedAt)} · ${resTxt(s.result)}</span> <span class="nolang">${esc(s.notes.trim().slice(0, 220))}${s.notes.trim().length > 220 ? '…' : ''}</span></p>`).join('')}</div>` : ''}
        <div class="rkreps">${past.slice(0, 6).map(s => `<button class="gbtn ${s.result || ''}" data-rkview="${esc(s.id)}" title="Ver la replay">▶ ${day(s.endedAt)} · ${resTxt(s.result)}</button>`).join('')}</div>
      </div>` : ''}`;
    box.classList.remove('hide');
  }
  /* ---------- antes de jugar: tus errores más repetidos (entre combate y combate) ---------- */
  /** Lo más predecible que haces con tu equipo actual (regulación actual), si llega al 70% en 5 partidas o más. */
  function predHint() {
    if (!SET.teamId || typeof teamOf !== 'function') return '';
    const ms = M.filter(s => s.me && Stats.regOfMatch(s) === P.regCur() && teamOf(s) === SET.teamId);
    const x = Stats.tendencies(ms).top.find(t => t.p >= 0.7);
    if (!x) return '';
    const p = Math.round(x.p * 100), mv = m => (m === 'switch' ? '<span>⇄ Cambio</span>' : `<span class="nolang">${esc(m)}</span>`);
    const txt = x.k === 'lead' ? `<span>Abres con</span> <b class="nolang">${esc(x.key)}</b> <span>el ${p}% de las partidas</span>`
      : x.k === 'bring' ? `<span>Sacas los mismos 4 el ${p}% de las partidas</span>`
        : x.k === 't1' ? `<b class="nolang">${esc(x.mon)}</b> <span>en el turno 1:</span> <b>${mv(x.key)}</b> <span>el ${p}% de las veces</span>`
          : `<span>Cuando atacáis los dos en el turno 1, vais a por el mismo rival el ${p}% de las veces</span>`;
    return `<span class="ptd" title="Dashboard → Tu equipo → Tus tendencias"><span>Ojo, eres predecible:</span> ${txt}</span>`;
  }
  function preTips(c) {
    const box = $('#preTips');
    if (!box) return;
    const inBattle = !!(c && c.player && !c.ended);
    const key = `${inBattle}|${typeof MVER !== 'undefined' ? MVER : 0}|${P.regCur()}|${SET.teamId}|${typeof I18N !== 'undefined' ? I18N.lang : ''}`;
    if (key === st.tipsKey) return;
    st.tipsKey = key;
    if (inBattle || st.tipsHidden) { box.classList.add('hide'); return; }
    // De tus últimas 20 derrotas analizadas de la regulación actual.
    const L = M.filter(s => s.me && s.result === 'loss' && Stats.regOfMatch(s) === P.regCur()).sort((a, b) => b.endedAt - a.endedAt).slice(0, 20);
    const W = Stats.whyCount(L), en = typeof I18N !== 'undefined' && I18N.lang === 'en';
    const top = Stats.WHY.filter(w => W.n[w.k]).sort((a, b) => W.n[b.k] - W.n[a.k]).slice(0, 3);
    // Y lo que más repites con el equipo que llevas (el 70% o más): lo que esperará un rival que te conozca.
    const tend = predHint();
    if (!top.length && !tend) { box.classList.add('hide'); return; }
    box.innerHTML = `<b class="ptt">Antes de jugar</b>${top.length ? `<span class="note">tus errores más repetidos:</span>${top.map((w, i) => `<span class="ptw${i ? '' : ' top'}"><span class="nolang">${esc(en ? w.en : w.es)}</span> <small>${W.n[w.k]}</small></span>`).join('')}` : ''}${tend}<span style="flex:1"></span><button class="btn sm ibtn" data-pt="hide" title="Esconderlo hasta que vuelvas a abrir la app">×</button>`;
    box.classList.remove('hide');
  }
  $('#preTips').addEventListener('click', e => { if (e.target.closest('[data-pt=hide]')) { st.tipsHidden = true; $('#preTips').classList.add('hide'); } });

  /* ---------- team preview: tus matchups preparados contra estos 6 ---------- */
  const monId = n => P.toID(P.baseSpecies(String(n || '')));
  async function muPrep(c) {
    const box = $('#muPrep');
    if (!box) return;
    const mons = c && c.player && !c.ended && Array.isArray(c.foeMons) ? c.foeMons.filter(Boolean) : [];
    const key = mons.length >= 4 ? `${c.mid}|${mons.join(',')}|${SET.teamId}|${st.muSaved || ''}` : '';
    if (key === st.muKey) return;
    st.muKey = key;
    if (!key || st.muHidden === c.mid) { box.classList.add('hide'); box.innerHTML = ''; return; }
    const ids = mons.map(monId), team = SET.teamId ? await P.teamById(SET.teamId) : null;
    const rows = team ? (((await DB.get('matchups')) || {})[team.id] || {}).rows || [] : [];
    const hits = rows.map(r => ({ r, n: (r.mons || []).filter(Boolean).map(monId).filter(i => ids.includes(i)).length })).filter(x => x.n >= 4).sort((a, b) => b.n - a.n);
    const plan = (l, t) => (l || []).some(Boolean) ? `<div class="mpplan"><b>${t}</b><span class="mplead">${l.slice(0, 2).filter(Boolean).map(n => spr(n, 'sm')).join('')}</span><span class="mpback">${l.slice(2, 4).filter(Boolean).map(n => spr(n, 'sm')).join('')}</span></div>` : '';
    if (hits.length) {
      const { r, n } = hits[0];
      box.innerHTML = `<div class="mphead"><span class="pill win">Matchup preparado</span><b class="nolang">${esc(r.name || 'Sin nombre')}</b><span class="mpsix" title="Los 6 del matchup guardado (apagados, los que no trae este rival)">${(r.mons || []).filter(Boolean).map(m => `<span class="${ids.includes(monId(m)) ? '' : 'off'}">${spr(m, 'sm')}</span>`).join('')}</span>${(r.arch || P.archetypeOf((r.mons || []).filter(Boolean))) ? `<span class="mparch nolang">${esc(r.arch || P.archetypeOf((r.mons || []).filter(Boolean)))}</span>` : ''}<span class="note">· <span>${n} de 6 iguales</span></span><span style="flex:1"></span><button class="btn sm" data-mp="go" title="Abrirlo en Matchups">Matchups</button><button class="btn sm ibtn" data-mp="hide" title="Esconderlo en este combate">×</button></div>
        <div class="mpbody">${plan(r.a, 'Plan A')}${plan(r.b, 'Plan B')}${String(r.notes || '').trim() ? `<p class="mpnotes"><b>A tener en cuenta</b> <span class="nolang">${esc(String(r.notes).trim().slice(0, 400))}</span></p>` : ''}${!(r.a || []).some(Boolean) && !(r.b || []).some(Boolean) && !String(r.notes || '').trim() ? '<p class="note">Lo tienes guardado pero sin plan: complétalo en Matchups.</p>' : ''}</div>`;
    } else {
      box.innerHTML = `<div class="mphead"><span class="pill">Sin matchup preparado</span><span class="note">${team ? 'contra estos 6 con tu equipo' : 'elige con qué equipo juegas para ver tus matchups'}</span><span style="flex:1"></span>${team ? (st.muSaved === c.mid ? '<span class="okmsg">Guardado: complétalo en Matchups</span>' : '<button class="btn sm" data-mp="save" title="Lo guarda en Matchups con estos 6 para que lo prepares después">+ Guardarlo para prepararlo</button>') : ''}<button class="btn sm ibtn" data-mp="hide" title="Esconderlo en este combate">×</button></div>`;
    }
    box.classList.remove('hide');
  }
  $('#muPrep').addEventListener('click', async e => {
    const t = e.target.closest('[data-mp]');
    if (!t) return;
    const c = st.fake || st.cur || {};
    if (t.dataset.mp === 'hide') { st.muHidden = c.mid; st.muKey = null; muPrep(c); return; }
    if (t.dataset.mp === 'go') { show('mu'); return; }
    if (t.dataset.mp === 'save' && SET.teamId) {
      const A = { ...((await DB.get('matchups')) || {}) }, D = A[SET.teamId] || { paste: '', code: '', rows: [] };
      const mons = (c.foeMons || []).slice(0, 6); while (mons.length < 6) mons.push('');
      const row = { id: newId('mu'), name: c.opp ? `vs ${c.opp}` : '', arch: '', mons, sets: '', paste: '', code: '', a: ['', '', '', ''], b: ['', '', '', ''], notes: '', up: Date.now() };
      A[SET.teamId] = { ...D, rows: [...(D.rows || []), row], up: Date.now() };
      await DB.set('matchups', A);
      st.muSaved = c.mid; st.muKey = null; muPrep(c);
    }
  });

  // Solo para las pruebas de interfaz: simular el combate abierto (Play.fake({ player: true, opp: 'nombre', mid: 'x', foeMons: [...] })).
  const fake = c => { st.fake = c || null; showCur(st.fake || st.cur); st.knownKey = null; st.tipsKey = null; st.muKey = null; knownRival(st.fake); preTips(st.fake); muPrep(st.fake); };
  $('#rivKnown').addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.rkview) { Viewer.open(t.dataset.rkview); return; }
    if (t.dataset.rk === 'toggle') st.knownOpen = st.knownOpen === false;
    if (t.dataset.rk === 'hide') st.knownHidden = (st.fake || st.cur || {}).opp;
    st.knownKey = null; knownRival(st.fake || st.cur);
  });
  setInterval(tick, 1500);
  tick();

  /* ---------- tu equipo a Showdown y buscar partida ---------- */
  let searching = false;
  const regName = () => (typeof SET !== 'undefined' && SET && SET.reg && SET.reg.name) || 'Reg M-D';
  const searchLabel = () => `Buscar partida (${regName()})`;
  const regLabel = () => { const b = $('#sdSearch'); if (b && !searching) b.textContent = searchLabel(); };
  async function myTeamText() {
    const t = SET.teamId ? await P.teamById(SET.teamId) : null;
    return t && t.text.trim() ? t : null;
  }
  const flash = msg => { const s = $('#playStat'); s.textContent = msg; };
  $('#sdTeam').addEventListener('click', async () => {
    const t = await myTeamText();
    if (!t) { flash('Primero elige tu equipo en el Teambuilder (Usar como mi equipo).'); return; }
    const r = await api.sdAddTeam(t.name, t.text);
    flash(r.ok ? `Ese es tu equipo, en la carpeta «Macar Showdown» de Showdown: ${t.name}.` : `No se ha podido llevar el equipo a Showdown: ${r.why}`);
  });
  $('#sdSearch').addEventListener('click', async () => {
    const b = $('#sdSearch');
    if (searching) { await api.sdCancelSearch(); searching = false; b.textContent = searchLabel(); b.classList.add('primary'); flash('Búsqueda cancelada.'); return; }
    const t = await myTeamText();
    if (!t) { flash('Primero elige tu equipo en el Teambuilder (Usar como mi equipo).'); return; }
    const r = await api.sdSearch(t.name, t.text);
    if (!r.ok) { flash(`No se ha podido buscar la partida: ${r.why}`); return; }
    searching = true; b.textContent = 'Cancelar búsqueda'; b.classList.remove('primary');
    flash(`Buscando una partida de la ${regName()} con ${t.name}…`);
  });
  const resetSearch = () => { if (searching && st.cur && !st.cur.ended) { searching = false; const b = $('#sdSearch'); b.textContent = searchLabel(); b.classList.add('primary'); } };
  setInterval(resetSearch, 1500);

  /* ---------- versión nueva ---------- */
  function showUpdate(u) {
    // La versión del menú: si hay una nueva lista, también lo dice ahí.
    const v = $('#appVer');
    if (v && typeof SET !== 'undefined' && SET.version) {
      const ready = u && u.state === 'ready' && u.version;
      v.textContent = ready ? `v${SET.version} → ${u.version}` : `v${SET.version}`;
      v.classList.toggle('upd', !!ready);
      if (ready) v.dataset.upd = '1'; else delete v.dataset.upd;
    }
    const el = $('#updBox');
    if (!u || u.state === 'idle' || u.state === 'checking' || u.state === 'error') { el.classList.add('hide'); return; }
    el.classList.remove('hide');
    el.innerHTML = u.state === 'ready'
      ? `<b>Versión ${esc(u.version)} lista</b><span class="note">Se instala la próxima vez que abras la app.</span><button class="btn primary sm" id="updGo">Reiniciar ahora</button>`
      : `<b>Descargando la versión ${esc(u.version || '')}</b><span class="note">${u.percent || 0}%</span>`;
    const b = $('#updGo');
    if (b) b.onclick = () => api.updateInstall();
  }
  api.onUpdate(showUpdate);
  api.updateState(typeof I18N !== 'undefined' ? I18N.lang : 'en').then(showUpdate).catch(() => {});

  return { state: st, applyMute, fake, regLabel };
})();
