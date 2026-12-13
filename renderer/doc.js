'use strict';
/*
 * Macar Showdown · Documento de preparación (prep doc).
 * Misma estructura que un prep doc de VGC: portada con tu equipo, historia y concepto, sets y cálculos clave de
 * cada Pokémon y guía de matchups (con récord, con qué ganas, claves y replays). Hojas A4 editables: texto, cajas,
 * ideas clave, listas, tablas (filas, columnas y anchos), imágenes (alineadas y con tamaño), cálculos y páginas.
 * Se guarda en la carpeta de datos (docs.json) y se exporta a PDF.
 */
/* global P, DB, api, $, $$, esc, spr, VIEWS, Stats, M, teamOf, SET */

const Doc = (() => {
  const V = { teamId: null, preview: false, saving: null, msg: '', page: null, sel: null, cell: null, regen: 0 };
  const ADD = [
    ['p', 'Texto normal', 'Un hueco para escribir'],
    ['box', 'Caja con título', 'Un recuadro con su título'],
    ['key', 'Idea clave', 'Una idea clave, en amarillo claro'],
    ['list', 'Lista', 'Una lista para ir apuntando'],
    ['table', 'Tabla…', 'Insertar una tabla del tamaño que quieras'],
    ['img', 'Imagen…', 'Una imagen de tu ordenador (también puedes pegarla con Ctrl+V)'],
    ['sprite', 'Sprites…', 'Sprites de Pokémon: en la línea del texto o en una fila'],
    ['calc', 'Cálculos…', 'Tus cálculos guardados en Mi PC o uno nuevo'],
    ['rep', 'Replays…', 'Las replays que elijas de tus partidas con este equipo'],
    ['page', 'Página nueva', 'Lo que sigue, en otra hoja'],
    ['mupage', 'Hoja de matchups', 'Una hoja con 3 matchups en blanco para rellenar']
  ];
  const nid = p => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const block = (type, html, extra = {}) => ({ id: nid('b'), type, html, on: true, ...extra });
  const page = (blocks, title = '') => ({ id: nid('p'), blocks, ...(title ? { title } : {}) });
  const fill = t => `<span class="fill">${esc(t)}</span>`;
  const pctTxt = (w, n) => (n ? `${w}–${n - w} (${Math.round((w / n) * 100)}%)` : '—');

  /* ================= montar el documento con tus datos ================= */
  /** auto = Auto-build: además de lo tuyo, cálculos contra lo más visto, replays agrupadas y supervivencia. Sin él, nada inventado. */
  async function generate(team, auto = false) {
    const sets = P.parseTeam(team.text).sets;
    const [U, T] = await Promise.all([P.usage(''), P.tour()]);
    const ms = Stats.usable(M).filter(s => teamOf(s) === team.id);
    const r = Stats.compute(ms);
    const MU = typeof Matchups !== 'undefined' ? await Matchups.forDoc(team.id) : { paste: '', code: '', rows: [] };
    const pages = [];
    const foes = threats(U, T, r);
    const PC = await P.pcReg(P.regOf(team));

    // 1. Resumen: tu equipo de un vistazo
    pages.push(page([
      block('title', `<h1>${esc(team.name)}</h1><p class="dsub">Documento de preparación · Pokémon Champions VGC · ${esc((typeof SET !== 'undefined' && SET.reg && SET.reg.name) || 'Reg M-D')} · ${new Date().toLocaleDateString((typeof I18N !== 'undefined' && I18N.lang === 'en' ? 'en-GB' : 'es-ES'), { day: 'numeric', month: 'long', year: 'numeric' })}${SET.showdownName ? ` · ${esc(SET.showdownName.split(',')[0])}` : ''}</p>`),
      block('kv', `<p><b>Pokepaste del equipo:</b> ${MU.paste ? `<a href="${esc(MU.paste)}">${esc(MU.paste)}</a>` : fill('pega aquí el enlace')}</p><p><b>Código de alquiler:</b> ${MU.code ? esc(MU.code) : fill('—')}</p>${ms.length ? `<p><b>Récord con Macar Showdown:</b> ${pctTxt(r.w, r.n)} en ${r.n} partidas${r.eloNow ? ` · ELO ${r.eloNow}` : ''}</p>` : ''}`),
      block('h', '<h2>Mi equipo</h2>'),
      block('team', teamHTML(sets)),
      block('box', `<h3>Historia y concepto del equipo</h3>
        <p><b>Por qué este equipo.</b> ${fill('Qué viste en el metajuego y qué querías aprovechar.')}</p>
        <p><b>Cómo gana.</b> ${fill('El plan principal y los alternativos. Sus puntos fuertes y débiles.')}</p>
        <p><b>Gracias a…</b> ${fill('Quién te ha ayudado o de dónde salió la idea.')}</p>`),
      block('hint', '<p><b>Huecos para rellenar:</b> lo que está en gris cursiva no sale en el PDF hasta que lo escribas. Cada parte sale en el PDF: quítala con el ojo (👁) o con × si no la quieres.</p>', { on: false }),
      ...(MU.rows.length ? [block('glance', glanceHTML(MU.rows))] : []),
      ...(auto && r.oppPreview.length ? [block('p', `<p><b>Lo más jugado.</b> Lo que más te encuentras: ${r.oppPreview.slice(0, 8).map(x => `${esc(x.key)} (${x.n})`).join(', ')}. Cómo te suelen abrir: ${r.oppLeads.slice(0, 3).map(x => `${esc(x.key)} (${x.n})`).join(' · ') || '—'}.</p>`)] : [])
    ], 'Resumen'));

    // 2. Una hoja por Pokémon: el Pokémon en grande y sus cálculos (los tuyos de Mi PC; con Auto-build, también los automáticos).
    //    Si no caben, sigue en otra hoja con el Pokémon pequeño arriba.
    const speedNote = [];
    if (auto && sets.some(m => m.moves.some(x => P.toID(x) === 'tailwind'))) speedNote.push('Tu equipo lleva Tailwind: la Velocidad cuenta la mitad con él puesto.');
    if (auto && sets.some(m => m.moves.some(x => P.toID(x) === 'trickroom'))) speedNote.push('Tu equipo lleva Trick Room: los lentos no gastan en Velocidad.');
    sets.forEach((m, i) => {
      const mine = P.myCalcs(PC, m.species, m), au = auto ? autoCalcs(m, foes) : { off: [], def: [] };
      const items = [...[...mine.off, ...au.off.filter(t => !mine.off.includes(t))].map(t => ({ k: 'off', t, g: mine.g[t] || '' })), ...[...mine.def, ...au.def.filter(t => !mine.def.includes(t))].map(t => ({ k: 'def', t, g: mine.g[t] || '' }))];
      const chunks = [items.slice(0, FIRST_CALCS)];
      for (let k = FIRST_CALCS; k < items.length; k += MORE_CALCS) chunks.push(items.slice(k, k + MORE_CALCS));
      chunks.forEach((part, c) => {
        const bl = [];
        if (!c) {
          bl.push(block('h', `<h2>${esc(m.species)} · sets y cálculos clave</h2>`));
          if (i === 0 && speedNote.length) bl.push(block('key', `<p>${speedNote.map(esc).join('<br>')}</p>`));
          bl.push(block('mon', monHTML(m, foes, auto)));
          // Sus velocidades (las que pusiste en Construir equipo): a quién superas y a quién no.
          const sh = typeof MyTeam !== 'undefined' ? MyTeam.spdDoc(team, m) : '';
          if (sh) bl.push(block('spd', sh));
        } else bl.push(block('mon', monSmall(m)));
        bl.push(block('calcs', organizeCalcs(calcsHTML(part, !c, chunks.length > 1 && c < chunks.length - 1)), { calcs: m.species }));
        if (c === chunks.length - 1) bl.push(block('box', `<h3>Notas de ${esc(m.species)}</h3><p>${fill('Cómo se juega, cuándo traerlo y cuándo no.')}</p>`));
        pages.push(page(bl, c ? `Pokémon ${i + 1} · ${m.species} (${c + 1})` : `Pokémon ${i + 1} · ${m.species}`));
      });
    });

    // 3. Guía de matchups (3 por hoja) y 4. replays: las que tú añadas (con Auto-build, agrupadas por equipo rival).
    pages.push(...muPages(MU.rows), repPage(ms, auto));

    // 5. Otros cálculos importantes: los que tú añadas (con Auto-build, también los golpes al límite).
    pages.push(page([block('h', '<h2>Cálculos más importantes</h2>'), ...(auto ? [block('surv', survHTML(sets, foes))] : []), block('box', `<h3>Más cálculos</h3><p>${fill('Añade aquí los cálculos que te importen con «+ Cálculo»: qué tienes que aguantar sí o sí, qué KOs necesitas.')}</p>`)], 'Cálculos más importantes'));
    if ((typeof I18N !== 'undefined' && I18N.lang) === 'en') for (const pg of pages) for (const b of pg.blocks) b.html = I18N.trHTML(b.html);
    return { v: 2, teamId: team.id, style: 'dark', zoom: 1, pages, up: Date.now() };
  }
  function threats(U, T, r) {
    const seen = r.oppPreview.slice(0, 8).map(x => P.calcSpecies(x.key)).filter(Boolean);
    const fromTour = T ? P.tourRank(T).slice(0, 12).map(id => P.calcSpecies(id)).filter(Boolean) : P.usageRank(U).slice(0, 12).map(n => P.calcSpecies(n)).filter(Boolean);
    const list = [...seen, ...fromTour].map(sp => P.tourSet(T, U, sp) || P.usageSet(U, sp) || P.blankMon(sp));
    return list.filter((m, i, a) => a.findIndex(z => P.baseSpecies(z.species) === P.baseSpecies(m.species)) === i).slice(0, 12);
  }
  function teamHTML(sets) {
    return `<div class="dteam">${sets.map(m => { const st = P.stats(m) || {}; return `<div class="dmon">${spr(m.species)}<b>${esc(m.species)}</b><span>${esc(m.item || 'Sin objeto')}</span><span>${esc(m.ability || '')}</span><small>${esc(m.nature)} · ${m.sp.join('/')}</small><small>${P.STATS.map(s => st[s]).join(' / ')}</small><ul>${m.moves.filter(Boolean).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`; }).join('')}</div>`;
  }
  const FIRST_CALCS = 10, MORE_CALCS = 24;
  /** Cálculos automáticos (Auto-build): sus mejores golpes y lo que más le hace lo más visto. */
  function autoCalcs(m, foes) {
    const off = [], def = [];
    for (const f of foes) {
      let best = null, worst = null;
      for (const mv of m.moves) { const x = P.damage(m, f, mv, P.blankField(), 'me'); if (x && !x.err && x.hi > 0 && (!best || x.pHi > best.pHi)) best = x; }
      for (const mv of f.moves) { const x = P.damage(f, m, mv, P.blankField(), 'foe'); if (x && !x.err && x.hi > 0 && (!worst || x.pHi > worst.pHi)) worst = x; }
      if (best && best.pHi >= 45) off.push(best);
      if (worst && worst.pHi >= 40) def.push(worst);
    }
    off.sort((a, b) => b.pHi - a.pHi); def.sort((a, b) => b.pHi - a.pHi);
    return { off: off.slice(0, 7).map(x => x.desc), def: def.slice(0, 6).map(x => x.desc) };
  }
  /** Lista de cálculos de una hoja: ofensivos y defensivos; vacía, con su hueco para rellenar. */
  function calcsHTML(items, first, more) {
    const off = items.filter(x => x.k === 'off'), def = items.filter(x => x.k === 'def');
    const li = x => `<li class="dcalc"${x.g ? ` data-g="${esc(x.g)}"` : ''}>${esc(x.t)}</li>`;
    if (!items.length) return `<h3>Cálculos ofensivos clave</h3><ul class="dcl off"></ul><p>${fill('Los tuyos: en la Calculadora, «Cálculo a Mi PC», o aquí con «+ Cálculo».')}</p><h3>Cálculos defensivos clave</h3><ul class="dcl def"></ul><p>${fill('Lo que tiene que aguantar.')}</p>`;
    return `${off.length || first ? `<h3>Cálculos ofensivos clave${first ? '' : ' (sigue)'}</h3><ul class="dcl off">${off.map(li).join('')}</ul>${off.length ? '' : `<p>${fill('Los tuyos: en la Calculadora, «Cálculo a Mi PC», o aquí con «+ Cálculo».')}</p>`}` : ''}
      ${def.length || (first && !more) ? `<h3>Cálculos defensivos clave${first || !def.length ? '' : ' (sigue)'}</h3><ul class="dcl def">${def.map(li).join('')}</ul>${def.length ? '' : `<p>${fill('Lo que tiene que aguantar.')}</p>`}` : ''}${more ? '<p class="dsub">Sigue en la hoja siguiente.</p>' : ''}`;
  }
  /** El Pokémon pequeño arriba de las hojas que siguen. */
  function monSmall(m) {
    const mega = P.megaOf(m), it = m.item && P.itemInfo(m.item);
    return `<div class="dmonsm">${spr(mega)}<b>${esc(m.species)}</b><span>${it && it.img ? `<img class="ditem" src="${it.img}" alt="">` : ''}${esc(m.item || 'Sin objeto')}</span><span class="dsub">${esc(m.ability || '')} · ${esc(P.natLabel(m.nature))}</span></div>`;
  }
  function monHTML(m, foes, auto) {
    const st = P.stats(m) || {}, mega = P.megaOf(m), spe = P.speed(m, P.blankField(), 'me');
    const faster = auto ? foes.filter(f => P.speed(f, P.blankField(), 'foe') < spe).map(f => P.baseSpecies(f.species)) : [], slower = auto ? foes.filter(f => P.speed(f, P.blankField(), 'foe') > spe).map(f => P.baseSpecies(f.species)) : [];
    const it = m.item && P.itemInfo(m.item);
    // La stat que sube la naturaleza, en verde; la que baja, en rojo.
    const nat = P.NAT[m.nature] || {}, nc = k => (nat.plus && nat.plus !== nat.minus ? (k === nat.plus ? 'nup' : k === nat.minus ? 'ndown' : '') : '');
    return `<div class="dmonbig">${spr(mega, 'huge')}<div class="dmonbi"><h3>${esc(m.species)} @ ${esc(m.item || 'Sin objeto')}${mega !== m.species ? ` <span class="darch">${esc(mega)}</span>` : ''}</h3>
        <div class="dtypes">${P.typesOf(mega).map(P.typeBadge).join('')}</div>
        <p><b>Objeto:</b> ${it && it.img ? `<img class="ditem" src="${it.img}" alt="">` : ''}${esc(m.item || 'Sin objeto')} · <b>Habilidad:</b> ${esc(mega !== m.species ? P.abilitiesOf(mega)[0] || m.ability : m.ability)} · <b>Naturaleza:</b> ${esc(P.natLabel(m.nature))}</p>
        <table class="dmstats"><tr>${P.STATS.map(k => `<th class="${nc(k)}">${P.SL[k]}${nc(k) === 'nup' ? ' ▲' : nc(k) === 'ndown' ? ' ▼' : ''}</th>`).join('')}</tr><tr>${P.STATS.map(k => `<td class="${nc(k)}"><b>${st[k] ?? ''}</b></td>`).join('')}</tr><tr>${P.STATS.map((k, i) => `<td class="dsp">${m.sp[i] ? `${m.sp[i]} SP` : '—'}</td>`).join('')}</tr></table>
        <p class="dmoves">${m.moves.filter(Boolean).map(x => { const d = P.moveOf(x); return `<span class="dmv${d ? ` t-${esc(d.type)}` : ''}">${esc(x)}</span>`; }).join('')}</p></div></div>
      <p><b>Para qué está pensado este reparto.</b> ${fill('Qué aguanta, a quién supera en velocidad y qué KOs busca.')}</p>
      ${faster.length || slower.length ? `<p><b>Velocidad ${spe}.</b> ${faster.length ? `Más rápido que ${faster.slice(0, 6).map(esc).join(', ')}.` : ''} ${slower.length ? `Más lento que ${slower.slice(0, 6).map(esc).join(', ')}.` : ''}</p>` : ''}`;
  }

  /** Un matchup de la pantalla Matchups: el rival, su arquetipo, Plan A, qué tener en cuenta y Plan B, y tu récord. */
  function muHTML(x) {
    // Los 2 de lead arriba y los 2 de atrás debajo: la columna del plan queda estrecha y deja sitio a las notas.
    const plan = L => { const k = L.filter(Boolean); return k.length ? `<div class="dplan2"><small>Lead</small>${L.slice(0, 2).filter(Boolean).map(n => spr(n, 'sm')).join('')}</div><div class="dplan2"><small>Back</small>${L.slice(2).filter(Boolean).map(n => spr(n, 'sm')).join('')}</div>` : `<p>${fill('2 leads y 2 atrás')}</p>`; };
    const g = x.games || [], w = g.filter(s => s.result === 'win').length, l = g.filter(s => s.result === 'loss').length;
    const mons = x.mons.filter(Boolean);
    return `<div class="dmu"><h3>${x.name ? esc(x.name) : fill('Nombre del matchup')}${x.arch ? ` <span class="darch">${esc(x.arch)}</span>` : ''}${g.length ? ` <span class="dsub">· ${w}–${l}</span>` : ''}</h3>
      <div class="drow">${mons.length ? mons.map(n => spr(n, 'sm')).join('') : fill('Sus 6 Pokémon')}</div>
      ${x.paste || x.code ? `<p class="dsub">${x.paste ? `Pokepaste: <a href="${esc(x.paste)}">${esc(x.paste)}</a>` : ''}${x.paste && x.code ? ' · ' : ''}${x.code ? `Código: ${esc(x.code)}` : ''}</p>` : ''}
      <div class="dmugrid"><div class="dmup a"><b>Plan A</b>${plan(x.a)}</div><div class="dmun"><b>A tener en cuenta</b><p>${x.notes ? esc(x.notes).split('\n').join('<br>') : fill('Qué vigilar en este matchup.')}</p></div><div class="dmup b"><b>Plan B</b>${plan(x.b)}</div><div class="dmun"><b>Cómo usar el Plan B</b><p>${x.bn ? esc(x.bn).split('\n').join('<br>') : fill('Cómo usar el Plan B.')}</p></div></div></div>`;
  }
  const blankMu = () => ({ name: '', arch: '', mons: [], paste: '', code: '', a: ['', '', '', ''], b: ['', '', '', ''], notes: '', bn: '', games: [], blank: true });
  /** La guía de matchups: 3 por hoja y al menos 2 hojas; los huecos que faltan, en blanco para rellenar. Con mu: true para poder rehacerla. */
  function muPages(rows) {
    const L = rows.slice();
    while (L.length < 6 || L.length % 3) L.push(blankMu());
    const out = [];
    for (let i = 0; i < L.length; i += 3) {
      const bl = L.slice(i, i + 3).map(x => block('match', muHTML(x), { mu: true }));
      if (!i) bl.unshift(block('h', '<h2>Guía de matchups</h2>', { mu: true }));
      out.push(page(bl, `Guía de matchups ${i / 3 + 1}`));
    }
    return out;
  }
  /** Replays contra los equipos que has jugado (por equipo, no por Pokémon): se agrupan las partidas con al menos 4 Pokémon iguales. */
  function repPage(ms, auto) {
    const ids = s => Stats.theirs(s).preview.map(x => P.toID(P.baseSpecies(x)));
    const groups = [];
    for (const s of ms.slice().sort((a, b) => b.endedAt - a.endedAt)) {
      const k = ids(s);
      if (k.length < 4) continue;
      const g = groups.find(x => x.ids.filter(i => k.includes(i)).length >= 4);
      if (g) g.games.push(s); else groups.push({ ids: k, mons: Stats.theirs(s).preview.slice(0, 6), games: [s] });
    }
    groups.sort((a, b) => b.games.length - a.games.length);
    const bl = [block('h', '<h2>Replays contra los equipos que has jugado</h2>')];
    if (!auto || !groups.length) bl.push(block('reps', `<h3>Replays</h3><ul class="dreps"></ul><p>${fill('Añade las replays que quieras con «+ Replay».')}</p>`));
    if (auto) for (const g of groups.slice(0, 10)) bl.push(block('reps', repHTML({ name: `vs ${Stats.theirs(g.games[0]).name}${g.games.length > 1 ? ` y otros` : ''}`, arch: P.archetypeOf(g.mons), mons: g.mons, games: g.games })));
    return page(bl, 'Replays por equipo');
  }
  /** Las replays de un matchup: las subidas, con enlace; las demás, para verlas en la app. */
  function repHTML(x) {
    const g = x.games || [];
    const row = repRow;
    return `<h3>${esc(x.name || 'Matchup')}${x.arch ? ` <span class="darch">${esc(x.arch)}</span>` : ''}</h3><div class="drow">${x.mons.filter(Boolean).map(n => spr(n, 'xs')).join('')}</div>
      ${g.length ? `<ul class="dreps">${g.slice(0, 8).map(row).join('')}</ul>` : `<p>${fill('Aún no hay partidas contra este equipo: pega aquí replays de referencia.')}</p>`}`;
  }
  /** Una replay en una línea: resultado, leads, rival, fecha y enlace si está subida. */
  function repRow(s) {
    { const me = Stats.mine(s), op = Stats.theirs(s); return `<li><b class="${s.result === 'win' ? 'dw' : s.result === 'loss' ? 'dl' : ''}">${s.result === 'win' ? 'V' : s.result === 'loss' ? 'D' : 'E'}</b> ${me.leads.map(n => spr(n, 'xs')).join('')} vs ${op.leads.map(n => spr(n, 'xs')).join('')} · ${esc(op.name)} · ${new Date(s.endedAt).toLocaleDateString((typeof I18N !== 'undefined' && I18N.lang === 'en' ? 'en-GB' : 'es-ES'), { day: 'numeric', month: 'short' })}${s.replay ? ` · <a href="${esc(s.replay)}">${esc(s.replay.replace('https://replay.pokemonshowdown.com/', ''))}</a>` : ''}</li>`; }
  }
  /** Resumen de los matchups en la portada: rival, arquetipo y Plan A. */
  function glanceHTML(rows) {
    return `<h3>Matchups de un vistazo</h3><table class="dglance"><tbody>${rows.slice(0, 10).map(x => { const w = (x.games || []).filter(s => s.result === 'win').length, l = (x.games || []).filter(s => s.result === 'loss').length; return `<tr><td><b>${esc(x.name || x.mons.filter(Boolean).slice(0, 2).join(' + ') || 'Matchup')}</b>${x.arch ? ` <span class="darch">${esc(x.arch)}</span>` : ''}</td><td>${x.mons.filter(Boolean).map(n => spr(n, 'xs')).join('')}</td><td>${x.a.slice(0, 2).filter(Boolean).map(n => spr(n, 'xs')).join('')}<span class="dsep">|</span>${x.a.slice(2).filter(Boolean).map(n => spr(n, 'xs')).join('')}</td><td>${w + l ? `${w}–${l}` : '—'}</td></tr>`; }).join('')}</tbody></table>`;
  }
  /** Supervivencia: los golpes de las amenazas que se quedan cerca del KO (aguantas justo o caes justo). */
  function survHTML(sets, foes) {
    const L = [];
    for (const m of sets) for (const f of foes) for (const mv of f.moves) {
      const x = P.damage(f, m, mv, P.blankField(), 'foe');
      if (x && !x.err && x.hi > 0 && x.pHi >= 70 && x.pLo <= 130) L.push({ m, x });
    }
    L.sort((a, b) => Math.abs(100 - a.x.pHi) - Math.abs(100 - b.x.pHi));
    const seen = new Set(), top = L.filter(o => { const k = `${o.m.species}|${o.x.desc.split(':')[0]}`; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 14);
    if (!top.length) return `<h3>Supervivencia</h3><p>${fill('No hay golpes al límite contra lo que más se ve.')}</p>`;
    return `<h3>Supervivencia: golpes al límite</h3><p class="dsub">Lo que más se ve contra tu equipo, cerca del KO: si aguantas o no depende del reparto.</p><ul class="dsurv">${top.map(o => `<li class="${o.x.pHi < 100 ? 'dw' : 'dl'}"><b>${o.x.pHi < 100 ? 'Aguanta' : o.x.pLo >= 100 ? 'Cae' : 'Puede caer'}</b> <span class="dcalc">${esc(o.x.desc)}</span></li>`).join('')}</ul>`;
  }
  /** La guía de matchups de la pantalla Matchups, al documento: sustituye la que hubiera o va en una hoja nueva. */
  async function putMatchups(teamId) {
    const team = await P.teamById(teamId);
    if (!team) return;
    let doc = await getDoc(teamId);
    if (!doc) { doc = await generate(team); await saveDoc(doc); V.teamId = teamId; return; }
    const MU = await Matchups.forDoc(teamId);
    const fresh = muPages(MU.rows);
    if ((typeof I18N !== 'undefined' && I18N.lang) === 'en') for (const p of fresh) for (const b of p.blocks) b.html = I18N.trHTML(b.html);
    // Donde estaba la guía: se quita la vieja (y sus hojas vacías) y se ponen las nuevas en su sitio.
    const isMu = b => b.mu || (b.type === 'h' && /Guía de matchups|Matchup guide|Replays por matchup|Replays by matchup/.test(b.html));
    let at = doc.pages.findIndex(p => p.blocks.some(isMu));
    const before = at < 0 ? doc.pages.length : doc.pages.slice(0, at).filter(p => p.blocks.some(b => !isMu(b))).length;
    for (const p of doc.pages) p.blocks = p.blocks.filter(b => !isMu(b));
    doc.pages = doc.pages.filter(p => p.blocks.length);
    at = Math.min(before, doc.pages.length);
    // Si la hoja de antes se quedó con otros bloques (p. ej. notas), la guía va justo detrás.
    doc.pages.splice(at, 0, ...fresh);
    await saveDoc(doc);
    V.teamId = teamId;
  }



  /* ================= guardar ================= */
  async function getDoc(teamId) {
    const all = (await DB.get('docs')) || {};
    const d = all[teamId];
    if (!d) return null;
    // «Otros cálculos importantes» pasó a llamarse «Cálculos más importantes» (0.34.10).
    for (const p of d.pages || []) {
      if (p.title === 'Otros cálculos' || p.title === 'Other calcs') p.title = 'Cálculos más importantes';
      for (const b of p.blocks || []) if (b.type === 'h' && /Otros cálculos importantes|Other important calcs/.test(b.html || '')) b.html = b.html.replace('Otros cálculos importantes', 'Cálculos más importantes').replace('Other important calcs', 'Most important calcs');
    }
    if (!d.pages) { // documentos antiguos: una lista de bloques con saltos de página
      const pages = [[]];
      for (const b of d.blocks || []) { if (b.type === 'page') pages.push([]); else pages[pages.length - 1].push(b); }
      d.pages = pages.filter(p => p.length).map(page);
      delete d.blocks; d.v = 2;
    }
    return d;
  }
  async function saveDoc(doc) {
    const all = { ...((await DB.get('docs')) || {}) };
    doc.up = Date.now();
    all[doc.teamId] = doc;
    await DB.set('docs', all);
  }
  /** Lo escrito en la hoja vuelve al documento. */
  function harvest(doc) {
    for (const node of $$('.dblock', $('#v-doc'))) {
      const b = findBlock(doc, node.dataset.bid);
      if (!b) continue;
      if (b.type === 'img') { b.caption = (node.querySelector('figcaption') || {}).innerText || ''; continue; }
      const c = node.querySelector('.dcontent');
      if (c && b.type !== 'team') b.html = c.innerHTML;
    }
  }
  const findBlock = (doc, id) => { for (const p of doc.pages) { const b = p.blocks.find(x => x.id === id); if (b) return b; } return null; };
  const whereBlock = (doc, id) => { for (const p of doc.pages) { const i = p.blocks.findIndex(x => x.id === id); if (i >= 0) return { p, i }; } return null; };
  async function persist() {
    const doc = await getDoc(V.teamId);
    if (!doc) return;
    harvest(doc);
    await saveDoc(doc);
    V.msg = 'Guardado'; const m = $('#dMsg'); if (m) m.textContent = V.msg;
  }

  /* ================= pintar ================= */
  /** El nombre de una hoja en el índice: el suyo o el primer título que tenga. */
  function pageTitle(p, i) {
    if (p.title) return p.title;
    for (const b of p.blocks) {
      const m = String(b.html || '').match(/<h[123][^>]*>([\s\S]*?)<\/h[123]>/i);
      if (m) { const t = m[1].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').trim(); if (t) return t.length > 34 ? `${t.slice(0, 33)}…` : t; }
    }
    return `Página ${i + 1}`;
  }
  const SHORT = new Set(['p', 'box', 'key', 'list', 'calc', 'calcs', 'reps', 'match', 'surv', 'mon', 'kv']);
  const ctl = b => `<div class="dctl">${SHORT.has(b.type) ? `<button class="dbtn dadd" data-bcalc="${b.id}" title="Añadir aquí los cálculos que quieras">+ Cálculo</button><button class="dbtn dadd" data-brep="${b.id}" title="Añadir aquí las replays que quieras">+ Replay</button>` : ''}<button class="dbtn" data-bon="${b.id}" title="${b.on ? 'Va en el PDF: pulsa para dejarla fuera' : 'No va en el PDF: pulsa para incluirla'}">${b.on ? '👁' : '🚫'}</button><button class="dbtn" data-bup="${b.id}" title="Subir">▲</button><button class="dbtn" data-bdown="${b.id}" title="Bajar">▼</button><button class="dbtn" data-bdel="${b.id}" title="Quitar">×</button></div>`;
  function blockHTML(b, edit) {
    if (b.type === 'hint' && !edit) return '';
    const cls = `dblock d-${b.type}${b.on ? '' : ' off'}${V.sel === b.id ? ' sel' : ''}`;
    if (b.type === 'img') {
      return `<figure class="${cls} dimg al-${b.align || 'center'}" data-bid="${b.id}" style="width:${b.align === 'inline' ? 'auto' : `${b.w || 50}%`}">${edit ? ctl(b) : ''}<img src="${b.src}" alt=""${b.align === 'inline' ? ` style="width:${b.px || 160}px"` : ''}>${edit ? '<i class="dres" title="Arrastra para cambiar el tamaño"></i>' : ''}<figcaption${edit ? ' contenteditable="true"' : ''}>${esc(b.caption || '')}</figcaption></figure>`;
    }
    return `<div class="${cls}" data-bid="${b.id}">${edit ? ctl(b) : ''}<div class="dcontent"${edit && b.type !== 'team' ? ' contenteditable="true" spellcheck="true"' : ''}>${b.type === 'calcs' ? organizeCalcs(b.html) : b.html}</div>${edit && b.type === 'table' ? '<span class="tbhint">Arrastra el borde de una columna para cambiar su ancho</span>' : ''}</div>`;
  }
  function selTools(doc) {
    const b = V.sel ? findBlock(doc, V.sel) : null;
    if (b && b.type === 'img') {
      const al = [['left', 'A la izquierda', 'A la izquierda, con el texto al lado'], ['right', 'A la derecha', 'A la derecha, con el texto al lado'], ['center', 'Centrada', 'Centrada, sola en su línea'], ['inline', 'En línea', 'En la línea del texto']];
      return `<div class="dsel"><span class="note">Imagen:</span><div class="seg">${al.map(([k, l, t]) => `<button data-ialign="${k}" title="${t}" aria-pressed="${(b.align || 'center') === k}">${l}</button>`).join('')}</div>
        <label class="note">Tamaño <input type="range" min="10" max="100" step="5" value="${b.w || 50}" data-isize="1"></label><button class="btn sm danger" data-bdel="${b.id}" title="Quitar la imagen (Supr)">Quitar la imagen</button></div>`;
    }
    if (V.cell) {
      return `<div class="dsel"><span class="note">Tabla:</span><button class="btn sm" data-tb="rowUp">Fila encima</button><button class="btn sm" data-tb="rowDown">Fila debajo</button><button class="btn sm" data-tb="colLeft">Columna a la izquierda</button><button class="btn sm" data-tb="colRight">Columna a la derecha</button><button class="btn sm" data-tb="rowDel">Quitar esta fila</button><button class="btn sm" data-tb="colDel">Quitar esta columna</button><button class="btn sm danger" data-tb="tableDel">Quitar la tabla entera</button></div>`;
    }
    return '';
  }

  async function render() {
    const el = $('#v-doc');
    const teams = (await P.teamsReg()).filter(t => t.side === 'me');
    if (!V.teamId || !teams.some(t => t.id === V.teamId)) V.teamId = SET.teamId && teams.some(t => t.id === SET.teamId) ? SET.teamId : (teams[0] || {}).id;
    const team = teams.find(t => t.id === V.teamId);
    const head = `<div class="head"><div><h1>Documento <span>de preparación</span></h1><p class="note" style="margin-top:4px">Tu PDF de preparación, listo para retocar. Escribe directamente en la hoja.</p></div>
      <div class="row-btns">${teams.length ? `<select id="dTeam" title="Todos los equipos">${teams.map(t => `<option value="${t.id}"${t.id === V.teamId ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}</select>` : ''}</div></div>`;
    if (!team) { el.innerHTML = `${head}<div class="card"><p class="note">Carga tu equipo en el Teambuilder para ver aquí los sets.</p><button class="btn" data-go="equipo" style="margin-top:8px">Ir al Teambuilder</button></div>`; return; }
    const doc = await getDoc(team.id);
    if (!doc) {
      el.innerHTML = `${head}<div class="card dintro"><h2>Documento de preparación</h2><p>Un prep doc guarda y comparte lo importante de un equipo de VGC. Sirve sobre todo en dos casos:</p>
        <ul><li>Te estás preparando en serio para algo importante: un Regional, una subida en el ladder, una partida decisiva.</li><li>Trabajas el equipo con más gente.</li></ul>
        <p class="note">Se monta solo con lo tuyo: tu equipo, los cálculos que guardaste en Mi PC y tus matchups. No se inventa nada: lo demás queda en blanco y lo añades tú (en cada caja tienes «+ Cálculo» y «+ Replay»). Con Auto-build se añaden además cálculos contra lo más visto, replays agrupadas por equipo rival y supervivencia.</p>
        <div class="row-btns"><button class="btn primary" id="dGen">Montar el documento con mis datos</button><button class="btn" id="dGenAuto">Auto-build</button></div></div>`;
      return;
    }
    const edit = !V.preview;
    const zoom = doc.zoom || 1;
    el.innerHTML = `${head}
      <div class="dtools card">
        <div class="seg"><button data-dmode="edit" aria-pressed="${edit}" title="Volver a editar">Editar</button><button data-dmode="view" aria-pressed="${!edit}" title="Ver la hoja como saldrá en el PDF: sin los huecos que no has rellenado">Ver como PDF</button></div>
        <div class="seg"><button data-dstyle="dark" aria-pressed="${doc.style !== 'light'}" title="Oscuro, como el Dashboard">Estilo Macar</button><button data-dstyle="light" aria-pressed="${doc.style === 'light'}" title="Fondo blanco, para imprimir">Estilo clásico</button></div>
        ${edit ? `<select id="dAdd" title="Añadir a la página"><option value="">Añadir a la página…</option>${ADD.map(([k, l, t]) => `<option value="${k}" title="${esc(t)}">${l}</option>`).join('')}</select>` : ''}
        <div class="dzoom" title="Zoom de la hoja"><button class="dbtn" data-dzoom="-">−</button><span>${Math.round(zoom * 100)}%</span><button class="dbtn" data-dzoom="+">+</button><button class="dbtn" data-dzoom="fit" title="La hoja a todo el ancho">Ancho</button><button class="dbtn" data-dzoom="page" title="La hoja entera en pantalla">Hoja</button></div>
        <span style="flex:1"></span><span class="note" id="dMsg">${esc(V.msg)}</span>
        <button class="btn${V.regen === 1 ? ' danger sure' : ''}" id="dRegen" title="Documento montado otra vez con tus datos de ahora (tu equipo, tus cálculos de Mi PC y tus matchups), sin inventar nada">${V.regen === 1 ? 'Pulsa otra vez: se pierden tus cambios' : 'Volver a generar'}</button><button class="btn${V.regen === 2 ? ' danger sure' : ''}" id="dRegenAuto" title="Como «Volver a generar», y además cálculos contra lo más visto, replays agrupadas por equipo rival y supervivencia">${V.regen === 2 ? 'Pulsa otra vez: se pierden tus cambios' : 'Auto-build'}</button><button class="btn primary" id="dPdf">Guardar PDF</button>
        ${edit ? selTools(doc) : ''}</div>
      <div class="dlay"><nav class="dtoc" aria-label="Índice"><b>Índice</b>${doc.pages.map((p, i) => `<button data-dtoc="${p.id}" class="${V.page === p.id ? 'on' : ''}"><small>${i + 1}</small><span>${esc(pageTitle(p, i))}</span></button>`).join('')}</nav>
      <div class="dsheetwrap" id="dWrap"><div class="dpages" style="zoom:${zoom}">${doc.pages.map((p, i) => `<div class="dsheet ${doc.style === 'light' ? 'light' : 'dark'}${edit ? ' editing' : ' preview'}${V.page === p.id ? ' cur' : ''}" data-pid="${p.id}">
        ${edit ? `<div class="dpagebar"><span>Página ${i + 1} de ${doc.pages.length}</span>${doc.pages.length > 1 ? `<button class="dbtn" data-pdel="${p.id}" title="Quitar esta página">Quitar esta página</button>` : ''}</div>` : ''}
        ${p.blocks.filter(b => edit || b.on).map(b => blockHTML(b, edit)).join('')}
        ${i === doc.pages.length - 1 ? '<p class="dfoot">Hecho con Macar Showdown</p>' : ''}</div>`).join('')}</div></div></div>
      <input type="file" id="dImgFile" accept="image/*" class="hide">`;
    if (edit) bindSheet();
    // El índice marca la hoja que estás viendo.
    if (V.io) V.io.disconnect();
    V.io = new IntersectionObserver(es => { const v = es.filter(x => x.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (v) tocOn(v.target.dataset.pid); }, { rootMargin: '-20% 0px -60% 0px' });
    $$('.dsheet', el).forEach(s => V.io.observe(s));
  }
  function tocOn(pid) { $$('#v-doc .dtoc button').forEach(b => b.classList.toggle('on', b.dataset.dtoc === pid)); }

  /* ================= imágenes ================= */
  /** Imagen a data URL, reducida a 1400 px de ancho como mucho. */
  function readImage(file) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onerror = rej;
      fr.onload = () => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, 1400 / img.width);
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          res(c.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.88));
        };
        img.onerror = rej;
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  async function addImage(file, afterId) {
    if (!file || !/^image\//.test(file.type)) return;
    const src = await readImage(file);
    const doc = await getDoc(V.teamId);
    harvest(doc);
    const b = block('img', '', { src, align: 'center', w: 50, caption: '' });
    insertBlock(doc, b, afterId);
    V.sel = b.id;
    await saveDoc(doc); render();
  }
  function insertBlock(doc, b, afterId) {
    const w = afterId ? whereBlock(doc, afterId) : null;
    if (w) { w.p.blocks.splice(w.i + 1, 0, b); return; }
    const p = doc.pages.find(x => x.id === V.page) || doc.pages[doc.pages.length - 1];
    p.blocks.push(b);
  }

  /* ================= tablas ================= */
  function tableHTML(rows, cols) {
    return `<table class="dtable2"><colgroup>${Array.from({ length: cols }, () => `<col style="width:${(100 / cols).toFixed(2)}%">`).join('')}</colgroup><tbody>${Array.from({ length: rows }, (_, r) => `<tr>${Array.from({ length: cols }, () => (r === 0 ? '<th>&nbsp;</th>' : '<td>&nbsp;</td>')).join('')}</tr>`).join('')}</tbody></table>`;
  }
  function tableOp(op) {
    const cell = V.cell;
    if (!cell || !document.contains(cell)) return false;
    const table = cell.closest('table'), tr = cell.closest('tr');
    const ci = [...tr.children].indexOf(cell);
    const rows = [...table.rows];
    const blank = r => (r === 0 ? 'th' : 'td');
    if (op === 'rowUp' || op === 'rowDown') {
      const n = tr.cloneNode(true);
      [...n.children].forEach(c => { c.innerHTML = '&nbsp;'; });
      tr.parentNode.insertBefore(n, op === 'rowUp' ? tr : tr.nextSibling);
    } else if (op === 'colLeft' || op === 'colRight') {
      rows.forEach((r, ri) => { const c = document.createElement(blank(ri)); c.innerHTML = '&nbsp;'; r.insertBefore(c, op === 'colLeft' ? r.children[ci] : r.children[ci].nextSibling); });
      const cg = table.querySelector('colgroup');
      if (cg) { const n = cg.children.length + 1; cg.innerHTML = Array.from({ length: n }, () => `<col style="width:${(100 / n).toFixed(2)}%">`).join(''); }
    } else if (op === 'rowDel') { if (rows.length > 1) tr.remove(); }
    else if (op === 'colDel') {
      if (tr.children.length > 1) { rows.forEach(r => r.children[ci] && r.children[ci].remove()); const cg = table.querySelector('colgroup'); if (cg && cg.children[ci]) cg.children[ci].remove(); }
    } else if (op === 'tableDel') { const b = table.closest('.dblock'); V.cell = null; return { del: b ? b.dataset.bid : null }; }
    return true;
  }

  /* ================= PDF ================= */
  async function exportPdf() {
    const doc = await getDoc(V.teamId);
    const team = await P.teamById(V.teamId);
    const css = [...document.styleSheets].map(s => { try { return [...s.cssRules].map(r => r.cssText).join('\n'); } catch (e) { return ''; } }).join('\n');
    const pages = doc.pages.map(p => p.blocks.filter(b => b.on && b.type !== 'hint')).filter(bs => bs.length);
    const body = pages.map((bs, i) => `<div class="dsheet ${doc.style === 'light' ? 'light' : 'dark'} preview pdfpage">${bs.map(b => blockHTML(b, false)).join('')}${i === pages.length - 1 ? `<p class="dfoot">${esc(I18N.tr('Hecho con Macar Showdown'))}</p>` : ''}</div>`).join('');
    const html = `<!doctype html><html lang="${I18N.lang}"><head><meta charset="utf-8"><style>${css}
      @page{size:A4;margin:0}html,body{display:block!important;height:auto!important;overflow:visible!important;margin:0;background:${doc.style === 'light' ? '#fff' : '#050d24'}!important}
      .pdfpage{box-shadow:none!important;margin:0!important;width:210mm!important;min-height:297mm;border:0!important;border-radius:0!important;break-after:page;box-sizing:border-box;padding:16mm 16mm!important}
      .pdfpage:last-child{break-after:auto}.dblock{break-inside:avoid}h2,h3{break-after:avoid}.fill{display:none}</style></head><body>${body}</body></html>`;
    V.msg = 'Creando el PDF…'; $('#dMsg').textContent = V.msg;
    const r = await api.savePdf(html, `${team.name} - ${I18N.lang === 'en' ? 'prep' : 'preparación'}.pdf`);
    V.msg = r.ok ? 'PDF de preparación guardado.' : (r.why ? `No se ha podido crear el PDF: ${r.why}` : '');
    $('#dMsg').textContent = V.msg;
  }

  /* ================= eventos ================= */
  const el = $('#v-doc');
  function bindSheet() {
    // Redimensionar imágenes con la esquina y columnas de tablas con el borde.
    for (const h of $$('.dres', el)) {
      h.onpointerdown = async e => {
        e.preventDefault(); e.stopPropagation();
        const fig = h.closest('.dimg'), sheet = fig.closest('.dsheet');
        const doc = await getDoc(V.teamId); harvest(doc);
        const b = findBlock(doc, fig.dataset.bid);
        const zoom = doc.zoom || 1, x0 = e.clientX, w0 = fig.getBoundingClientRect().width / zoom, sw = sheet.clientWidth;
        const right = b.align === 'right';
        const move = ev => { const w = Math.max(40, w0 + ((right ? x0 - ev.clientX : ev.clientX - x0) / zoom)); if (b.align === 'inline') { b.px = Math.round(w); fig.querySelector('img').style.width = `${b.px}px`; } else { b.w = Math.max(10, Math.min(100, Math.round((w / sw) * 100))); fig.style.width = `${b.w}%`; } };
        const up = async () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); await saveDoc(doc); };
        window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
      };
    }
  }
  el.addEventListener('pointerdown', async e => {
    const cell = e.target.closest && e.target.closest('.d-table th, .d-table td');
    if (!cell) return;
    const r = cell.getBoundingClientRect();
    if (r.right - e.clientX > 6) return; // solo el borde derecho de la celda
    e.preventDefault();
    const table = cell.closest('table'), ci = [...cell.parentNode.children].indexOf(cell);
    const cols = table.querySelectorAll('col');
    if (!cols[ci] || !cols[ci + 1]) return;
    const tw = table.getBoundingClientRect().width, x0 = e.clientX;
    const a0 = parseFloat(cols[ci].style.width), b0 = parseFloat(cols[ci + 1].style.width);
    const move = ev => { const d = ((ev.clientX - x0) / tw) * 100; const a = Math.max(5, Math.min(a0 + b0 - 5, a0 + d)); cols[ci].style.width = `${a.toFixed(2)}%`; cols[ci + 1].style.width = `${(a0 + b0 - a).toFixed(2)}%`; };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); persist(); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  });
  el.addEventListener('mousemove', e => { const c = e.target.closest && e.target.closest('.d-table th, .d-table td'); if (c) c.style.cursor = c.getBoundingClientRect().right - e.clientX <= 6 ? 'col-resize' : ''; });
  el.addEventListener('input', () => { clearTimeout(V.saving); V.saving = setTimeout(persist, 600); });
  el.addEventListener('focusin', e => {
    if (e.target.closest && e.target.closest('.dtools')) return; // la barra de opciones no cambia lo elegido
    const sheet = e.target.closest && e.target.closest('.dsheet');
    if (sheet) V.page = sheet.dataset.pid;
    const cell = e.target.closest && e.target.closest('.d-table th, .d-table td');
    const hadCell = !!V.cell;
    V.cell = cell || (e.target.closest && e.target.closest('.d-table') ? V.cell : null);
    if (!!V.cell !== hadCell) { const doc = getDoc(V.teamId); doc.then(d => { const s = $('.dsel', el); const html = d ? selTools(d) : ''; if (s) s.outerHTML = html || '<span class="dsel-empty"></span>'; else if (html) $('.dtools', el).insertAdjacentHTML('beforeend', html); }); }
  });
  el.addEventListener('click', e => {
    const sheet = e.target.closest('.dsheet');
    if (sheet) V.page = sheet.dataset.pid;
    const fig = e.target.closest('.dimg');
    if (fig && !e.target.closest('.dctl') && V.sel !== fig.dataset.bid) { persist().then(() => { V.sel = fig.dataset.bid; render(); }); }
    else if (!fig && V.sel && sheet && !e.target.closest('.dtools')) { V.sel = null; persist().then(render); }
  });
  el.addEventListener('click', async e => {
    const t = e.target.closest('button');
    if (!t) return;
    const d = t.dataset;
    if (t.id === 'dGen' || t.id === 'dGenAuto') { const team = await P.teamById(V.teamId); V.msg = 'Montando…'; const doc = await generate(team, t.id === 'dGenAuto'); await saveDoc(doc); V.msg = 'Recién montado con tus datos'; render(); return; }
    if (t.id === 'dRegen' || t.id === 'dRegenAuto') {
      const want = t.id === 'dRegenAuto' ? 2 : 1;
      if (V.regen !== want) { V.regen = want; render(); setTimeout(() => { if (V.regen) { V.regen = 0; render(); } }, 4000); return; }
      V.regen = 0;
      const team = await P.teamById(V.teamId);
      const old = await getDoc(team.id);
      const doc = await generate(team, want === 2);
      if (old) { doc.style = old.style; doc.zoom = old.zoom; }
      await saveDoc(doc); V.msg = 'Documento montado otra vez con tus datos de ahora'; render(); return;
    }
    if (t.id === 'dPdf') { clearTimeout(V.saving); await persist(); exportPdf(); return; }
    if (d.dtoc) { const s = el.querySelector(`.dsheet[data-pid="${CSS.escape(d.dtoc)}"]`); V.page = d.dtoc; if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' }); tocOn(d.dtoc); return; }
    if (d.dmode) { clearTimeout(V.saving); await persist(); V.preview = d.dmode === 'view'; V.sel = null; V.cell = null; render(); return; }
    const doc = await getDoc(V.teamId);
    if (!doc) return;
    harvest(doc);
    if (d.bcalc) { await saveDoc(doc); calcPicker(doc, d.bcalc); return; }
    if (d.brep) { await saveDoc(doc); repPicker(doc, d.brep); return; }
    if (d.dstyle) doc.style = d.dstyle;
    else if (d.dzoom) {
      const z = doc.zoom || 1;
      const wrap = $('#dWrap');
      if (d.dzoom === '+') doc.zoom = Math.min(2, +(z + 0.1).toFixed(2));
      else if (d.dzoom === '-') doc.zoom = Math.max(0.4, +(z - 0.1).toFixed(2));
      else if (d.dzoom === 'fit') doc.zoom = +((wrap.clientWidth - 40) / 820).toFixed(2);
      else if (d.dzoom === 'page') doc.zoom = +Math.min((wrap.clientWidth - 40) / 820, (window.innerHeight - 220) / 1160).toFixed(2);
    } else if (d.pdel) { if (!confirm('¿Quitar esta página con todo lo que tiene?')) return; doc.pages = doc.pages.filter(p => p.id !== d.pdel); }
    else if (d.ialign || d.tb) {
      if (d.tb) { const r = tableOp(d.tb); if (!r) return; harvest(doc); if (r.del) { const w = whereBlock(doc, r.del); if (w) w.p.blocks.splice(w.i, 1); } }
      else { const b = findBlock(doc, V.sel); if (b) b.align = d.ialign; }
    } else {
      const id = d.bon || d.bup || d.bdown || d.bdel;
      const w = id && whereBlock(doc, id);
      if (!w) return;
      const { p, i } = w;
      if (d.bon) p.blocks[i].on = !p.blocks[i].on;
      else if (d.bup) { if (i > 0) [p.blocks[i - 1], p.blocks[i]] = [p.blocks[i], p.blocks[i - 1]]; else { const pi = doc.pages.indexOf(p); if (pi > 0) doc.pages[pi - 1].blocks.push(p.blocks.splice(i, 1)[0]); } }
      else if (d.bdown) { if (i < p.blocks.length - 1) [p.blocks[i + 1], p.blocks[i]] = [p.blocks[i], p.blocks[i + 1]]; else { const pi = doc.pages.indexOf(p); if (pi < doc.pages.length - 1) doc.pages[pi + 1].blocks.unshift(p.blocks.splice(i, 1)[0]); } }
      else if (d.bdel) { p.blocks.splice(i, 1); if (V.sel === id) V.sel = null; }
    }
    await saveDoc(doc); render();
  });
  el.addEventListener('input', e => {
    if (!e.target.dataset || !e.target.dataset.isize) return;
    const fig = V.sel && $(`.dimg[data-bid="${V.sel}"]`, el);
    if (fig) fig.style.width = `${e.target.value}%`;
  });
  el.addEventListener('change', async e => {
    const t = e.target;
    if (t.id === 'dTeam') { V.teamId = t.value; V.msg = ''; V.sel = null; render(); return; }
    if (t.dataset && t.dataset.isize) { const doc = await getDoc(V.teamId); harvest(doc); const b = findBlock(doc, V.sel); if (b) { b.w = +t.value; await saveDoc(doc); } return; }
    if (t.id === 'dImgFile') { const f = t.files[0]; t.value = ''; addImage(f, V.sel); return; }
    if (t.id !== 'dAdd' || !t.value) return;
    const k = t.value; t.value = '';
    await persist();
    const doc = await getDoc(V.teamId);
    if (k === 'img') { $('#dImgFile').click(); return; }
    if (k === 'calc') { calcPicker(doc, null); return; }
    if (k === 'rep') { repPicker(doc, null); return; }
    if (k === 'table') { tablePicker(doc); return; }
    if (k === 'sprite') { spritePicker(doc); return; }
    if (k === 'mupage') { const p = page([1, 2, 3].map(() => block('match', muHTML(blankMu()), { mu: true })), 'Guía de matchups'); if ((typeof I18N !== 'undefined' && I18N.lang) === 'en') for (const b of p.blocks) b.html = I18N.trHTML(b.html); const at = doc.pages.findIndex(x => x.id === V.page); doc.pages.splice(at >= 0 ? at + 1 : doc.pages.length, 0, p); V.page = p.id; }
    else if (k === 'page') { const p = page([block('p', '<p>Escribe aquí…</p>')]); const at = doc.pages.findIndex(x => x.id === V.page); doc.pages.splice(at >= 0 ? at + 1 : doc.pages.length, 0, p); V.page = p.id; }
    else {
      const html = { p: '<p>Escribe aquí…</p>', box: '<h3>Título</h3><p>Escribe aquí…</p>', key: '<p><b>La idea clave.</b></p>', list: '<ul><li>Primer punto</li><li>Segundo punto</li></ul>' }[k];
      insertBlock(doc, block(k, html));
    }
    await saveDoc(doc); render();
  });
  // Pegar una imagen dentro de la hoja.
  el.addEventListener('paste', e => {
    const item = [...((e.clipboardData && e.clipboardData.items) || [])].find(x => /^image\//.test(x.type));
    if (!item) return;
    e.preventDefault();
    const b = e.target.closest && e.target.closest('.dblock');
    addImage(item.getAsFile(), b ? b.dataset.bid : null);
  });
  document.addEventListener('keydown', async e => {
    if (e.key !== 'Delete' || !V.sel || !$('#v-doc').classList.contains('on') || /INPUT|TEXTAREA/.test(document.activeElement.tagName) || document.activeElement.isContentEditable) return;
    const doc = await getDoc(V.teamId); harvest(doc);
    const w = whereBlock(doc, V.sel); if (!w) return;
    w.p.blocks.splice(w.i, 1); V.sel = null; await saveDoc(doc); render();
  });

  /* Dónde estaba el cursor dentro de la hoja (para poner sprites en la línea del texto). */
  let lastRange = null;
  document.addEventListener('selectionchange', () => {
    const s = window.getSelection();
    if (!s || !s.rangeCount) return;
    const r = s.getRangeAt(0);
    const host = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement;
    if (host && host.closest && host.closest('#v-doc .dcontent[contenteditable]')) lastRange = r.cloneRange();
  });
  /** Elegir sprites de Pokémon: en la línea del texto (donde estaba el cursor) o en una fila propia. */
  function spritePicker(doc) {
    const box = $('#modalBox');
    box.onclick = box.onchange = box.oninput = null;
    const picked = [];
    let mode = lastRange ? 'inline' : 'row', names = true;
    const draw = () => {
      box.innerHTML = `<button class="btn x" id="mClose">Cerrar</button><h2>Sprites</h2>
        <div class="row-btns"><input id="spQ" list="dlSpecies" placeholder="Nombre en inglés: Garchomp…" style="flex:1"><button class="btn" id="spAdd">Añadir</button></div>
        <div class="sppicked">${picked.map((n, i) => `<button class="chipbtn" data-sprm="${i}" title="Quitar">${spr(n, 'sm')}${esc(n)} ×</button>`).join('') || '<span class="note">Añade uno o varios Pokémon.</span>'}</div>
        <div class="row-btns"><div class="seg"><button data-spmode="inline" aria-pressed="${mode === 'inline'}"${lastRange ? '' : ' disabled title="Pon antes el cursor dentro de un texto de la hoja"'}>En la línea del texto</button><button data-spmode="row" aria-pressed="${mode === 'row'}">Fila de sprites</button></div>
          ${mode === 'row' ? `<label class="tog${names ? ' on' : ''}"><input type="checkbox" id="spNames"${names ? ' checked' : ''}>Con nombres</label>` : ''}<span style="flex:1"></span><button class="btn primary" id="spOk"${picked.length ? '' : ' disabled'}>Añadir a la página</button></div>`;
      $('#spQ').focus();
    };
    const add = () => { const sp = P.calcSpecies($('#spQ').value.trim()); if (sp && !picked.includes(sp)) picked.push(sp); draw(); };
    P.datalists();
    draw();
    box.onchange = e => { if (e.target.id === 'spNames') { names = e.target.checked; draw(); } else if (e.target.id === 'spQ' && P.calcSpecies(e.target.value.trim())) add(); };
    box.onkeydown = e => { if (e.target.id === 'spQ' && e.key === 'Enter') { e.preventDefault(); add(); } };
    box.onclick = async e => {
      const t = e.target.closest('button');
      if (!t) return;
      if (t.id === 'mClose') { $('#modal').classList.add('hide'); box.onclick = box.onchange = box.onkeydown = null; return; }
      if (t.id === 'spAdd') add();
      else if (t.dataset.sprm != null) { picked.splice(+t.dataset.sprm, 1); draw(); }
      else if (t.dataset.spmode) { mode = t.dataset.spmode; draw(); }
      else if (t.id === 'spOk') {
        $('#modal').classList.add('hide'); box.onclick = box.onchange = box.onkeydown = null;
        if (mode === 'inline' && lastRange) {
          const s = window.getSelection(); s.removeAllRanges(); s.addRange(lastRange);
          document.execCommand('insertHTML', false, picked.map(n => spr(n, 'dspr')).join(''));
          await persist(); render(); return;
        }
        insertBlock(doc, block('sprites', `<div class="dsprrow">${picked.map(n => `<span>${spr(n)}${names ? `<small>${esc(n)}</small>` : ''}</span>`).join('')}</div>`));
        await saveDoc(doc); render();
      }
    };
    $('#modal').classList.remove('hide');
  }

  /** Elegir el tamaño de la tabla. */
  function tablePicker(doc) {
    const box = $('#modalBox');
    box.onclick = box.onchange = null;
    let R = 3, C = 3;
    box.innerHTML = `<button class="btn x" id="mClose">Cerrar</button><h2>Elige el tamaño</h2><p class="note">Tamaño de la tabla: <b id="tpSize">3 × 3</b></p>
      <div class="tpick">${Array.from({ length: 8 }, (_, r) => Array.from({ length: 8 }, (__, c) => `<i data-r="${r + 1}" data-c="${c + 1}"></i>`).join('')).join('')}</div>`;
    const paint = () => { $$('.tpick i', box).forEach(i => i.classList.toggle('on', +i.dataset.r <= R && +i.dataset.c <= C)); $('#tpSize').textContent = `${R} × ${C}`; };
    paint();
    box.onmouseover = e => { const i = e.target.closest('.tpick i'); if (i) { R = +i.dataset.r; C = +i.dataset.c; paint(); } };
    box.onclick = async e => {
      if (e.target.id === 'mClose') { $('#modal').classList.add('hide'); box.onmouseover = null; return; }
      const i = e.target.closest('.tpick i'); if (!i) return;
      insertBlock(doc, block('table', tableHTML(+i.dataset.r, +i.dataset.c)));
      await saveDoc(doc);
      $('#modal').classList.add('hide'); box.onclick = box.onmouseover = null;
      render();
    };
    $('#modal').classList.remove('hide');
  }
  /** Una línea de cálculo: uno de tus Pokémon contra un rival (con su set de torneo o de Smogon), en cualquier sentido. */
  async function calcLine(doc, bid) {
    const team = await P.teamById(V.teamId);
    const sets = P.parseTeam(team.text).sets;
    const [U, T] = await Promise.all([P.usage(''), P.tour()]);
    const box = $('#modalBox');
    box.onclick = box.onchange = null;
    const draw = () => {
      const dir = $('#clDir') ? $('#clDir').value : 'off';
      const mi = $('#clMe') ? +$('#clMe').value : 0;
      const rvIn = $('#clRival') ? $('#clRival').value : (T ? P.calcSpecies(P.tourRank(T)[0]) : P.usageRank(U)[0]);
      const rv = P.calcSpecies(rvIn);
      const me = sets[mi], foe = rv ? (P.tourSet(T, U, rv) || P.usageSet(U, rv) || P.blankMon(rv)) : null;
      const att = dir === 'off' ? me : foe, def = dir === 'off' ? foe : me;
      const mvs = att ? att.moves.filter(x => x && (P.moveOf(x) || {}).category !== 'Status') : [];
      const mv = $('#clMv') && mvs.includes($('#clMv').value) ? $('#clMv').value : mvs[0];
      const r = att && def && mv ? P.damage(att, def, mv, P.blankField(), dir === 'off' ? 'me' : 'foe') : null;
      box.innerHTML = `<button class="btn x" id="mClose">Cerrar</button><h2>Otro cálculo</h2>
        <div class="ed"><label class="field">Sentido<select id="clDir"><option value="off"${dir === 'off' ? ' selected' : ''}>Tu ataque</option><option value="def"${dir === 'def' ? ' selected' : ''}>Te atacan (aguante)</option></select></label>
          <label class="field">Tu Pokémon<select id="clMe">${sets.map((s, i) => `<option value="${i}"${i === mi ? ' selected' : ''}>${esc(s.species)}</option>`).join('')}</select></label>
          <label class="field">Rival<input id="clRival" list="dlSpecies" value="${esc(rv || rvIn || '')}" placeholder="Nombre en inglés: Garchomp…"></label>
          <label class="field">Movimiento<select id="clMv">${mvs.map(x => `<option${x === mv ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label></div>
        <p class="dcalcprev">${r && !r.err ? esc(r.desc) : '—'}</p>
        <div class="row-btns"><span style="flex:1"></span><button class="btn primary" id="clOk"${r && !r.err ? '' : ' disabled'}>Añadir a la página</button></div>`;
      box.dataset.line = r && !r.err ? r.desc : '';
    };
    P.datalists();
    draw();
    box.onchange = draw;
    box.onclick = async e => {
      if (e.target.id === 'mClose') { $('#modal').classList.add('hide'); box.onclick = box.onchange = null; return; }
      if (e.target.id !== 'clOk') return;
      const dir = $('#clDir') ? $('#clDir').value : 'off';
      if (bid && findBlock(doc, bid)) putLines(findBlock(doc, bid), 'dcl', [{ k: dir, t: box.dataset.line }]);
      else insertBlock(doc, block('calc', `<ul class="dcl"><li class="dcalc">${esc(box.dataset.line)}</li></ul>`));
      await saveDoc(doc);
      $('#modal').classList.add('hide'); box.onclick = box.onchange = null;
      render();
    };
    $('#modal').classList.remove('hide');
  }

  /** Mete líneas en un bloque: en su lista de ofensivos/defensivos (cálculos) o de replays si la tiene; si no, en una lista nueva al final. */
  /**
   * Las listas de cálculos de una hoja, ordenadas solas: por grupos (80 %+, según el roll, al revés; los ofensivos antes por
   * ataque) y por rival, con su sprite y el resultado en color. El texto de cada cálculo no se toca. Se puede repetir.
   */
  function organizeCalcs(html) {
    if (!/class="dcl/.test(html || '')) return html;
    const box = document.createElement('div');
    box.innerHTML = html;
    const en = typeof I18N !== 'undefined' && I18N.lang === 'en', hd = s => (en ? I18N.trHTML(s) : s);
    for (const ul of box.querySelectorAll('ul.dcl')) {
      const k = ul.classList.contains('def') ? 'def' : 'off';
      const its = [...ul.children].filter(li => li.tagName === 'LI' && !li.classList.contains('dband') && !li.classList.contains('dmvh')).map(li => {
        const c = li.cloneNode(true);
        c.querySelectorAll('.cdeco').forEach(x => x.remove());
        const sp = c.querySelector(':scope > .dct') || c;
        // Texto sin más marcas que los colores de la app: se vuelve a colorear (si lo retocaste con negritas, se queda como está).
        const plain = [...sp.querySelectorAll('*')].every(e => /^(cme|cfoe|cmvn|cres)$/.test(e.className));
        const t = c.textContent.trim();
        return { t, g: li.dataset.g || '', inner: plain ? P.calcHTML(t, k) : sp.innerHTML.trim() };
      }).filter(o => o.t);
      if (!its.length) continue;
      ul.innerHTML = P.calcBands(its, k, o => o.t, o => o.g).map(g => `${g.mv ? `<li class="dmvh"><b>${esc(g.mv)}</b></li>` : ''}${g.nohead ? '' : hd(`<li class="dband ${g.b || 'none'}">${g.label}</li>`)}${g.L.map(o => `<li class="dcalc cb-${P.calcBand(o.t, k) || 'none'}"${o.g ? ` data-g="${esc(o.g)}"` : ''}>${P.calcDeco(o.t, k)}<span class="dct">${o.inner}</span></li>`).join('')}`).join('');
    }
    return box.innerHTML;
  }
  function putLines(b, cls, items) {
    const box = document.createElement('div');
    box.innerHTML = b.html;
    const have = new Set([...box.querySelectorAll('li')].map(li => li.textContent.trim()));
    for (const it of items) {
      if (it.t && have.has(it.t.trim())) continue; // ya estaba en la hoja
      let ul = cls === 'dcl' ? box.querySelector(`ul.dcl.${it.k}`) || box.querySelector('ul.dcl:not(.off):not(.def)') : box.querySelector('ul.dreps');
      if (!ul) { ul = document.createElement('ul'); ul.className = cls === 'dcl' ? 'dcl' : 'dreps'; box.appendChild(ul); }
      const tmp = document.createElement('ul');
      const h = it.html || `<li class="dcalc">${esc(it.t)}</li>`;
      tmp.innerHTML = (typeof I18N !== 'undefined' && I18N.lang === 'en') ? I18N.trHTML(h) : h;
      ul.appendChild(tmp.firstElementChild);
      // El hueco «para rellenar» de esa lista ya no hace falta.
      const nx = ul.nextElementSibling;
      if (nx && nx.tagName === 'P' && nx.querySelector('.fill') && !nx.textContent.replace(nx.querySelector('.fill').textContent, '').trim()) nx.remove();
    }
    b.html = cls === 'dcl' ? organizeCalcs(box.innerHTML) : box.innerHTML;
  }
  const modalOff = () => { const box = $('#modalBox'); $('#modal').classList.add('hide'); box.onclick = box.onchange = box.oninput = null; };
  /** Elegir cálculos: los tuyos de Mi PC (por Pokémon, ofensivos y defensivos) o calcular uno nuevo. */
  async function calcPicker(doc, bid) {
    const PC = await P.pcReg(), b = bid ? findBlock(doc, bid) : null;
    const pg = bid ? whereBlock(doc, bid) : null;
    const guess = (b && b.calcs) || ((pg && pg.p.title) || '').replace(/^Pokémon \d+ · /, '').replace(/ \(\d+\)$/, '');
    const all = [];
    for (const x of PC) {
      const s = P.parseSet(x.text);
      if (!s || s.bad) continue;
      // Los tuyos, solo si cuadran con su set (0.36.3).
      for (const c of x.calcs || []) if ((x.side || 'me') !== 'me' || P.calcFits(c, s)) all.push({ sp: P.baseSpecies(s.species), side: x.side || 'me', k: P.calcRole(c, s.species, s), t: c.t });
    }
    const uniq = all.filter((o, i) => all.findIndex(z => z.t === o.t && z.sp === o.sp) === i);
    const species = [...new Set(uniq.map(o => o.sp))];
    let sel = species.find(x => P.toID(x) === P.toID(P.baseSpecies(guess))) || '';
    const picked = new Set();
    const inDoc = new Set();
    { const tmp = document.createElement('div'); tmp.innerHTML = (b && b.html) || ''; tmp.querySelectorAll('li').forEach(li => inDoc.add(li.textContent.trim())); }
    const box = $('#modalBox');
    box.onclick = box.onchange = box.oninput = null;
    const draw = () => {
      const L = uniq.filter(o => !sel || o.sp === sel);
      const grp = k => { const xs = L.filter(o => o.k === k); return xs.length ? `<h4 class="pcck ${k}">${k === 'off' ? 'Cálculos ofensivos clave' : 'Cálculos defensivos clave'}</h4>${xs.map(o => { const i = uniq.indexOf(o); return `<label class="dcpk"><input type="checkbox" data-dcpk="${i}"${picked.has(i) ? ' checked' : ''}>${sel ? '' : `${spr(o.sp, 'xs')}`}<span class="nolang">${esc(o.t)}</span>${o.side === 'foe' ? '<em>rival</em>' : ''}${inDoc.has(o.t.trim()) ? '<small>ya en la hoja</small>' : ''}</label>`; }).join('')}` : ''; };
      box.innerHTML = `<button class="btn x" id="mClose">Cerrar</button><h2>Añadir cálculos</h2>
        <p class="note">Los que guardaste en Mi PC (en la Calculadora, «Cálculo a Mi PC»). Marca los que quieras.</p>
        <div class="row-btns"><select id="dcpSp"><option value="">Todos los Pokémon</option>${species.map(x => `<option${x === sel ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select><span style="flex:1"></span><button class="btn" id="dcpNew">Calcular uno nuevo…</button></div>
        <div class="dcplist">${L.length ? grp('off') + grp('def') : '<p class="note">Sin cálculos guardados para este Pokémon. Guárdalos desde la Calculadora o calcula uno nuevo.</p>'}</div>
        <div class="row-btns"><span style="flex:1"></span><button class="btn primary" id="dcpOk"${picked.size ? '' : ' disabled'}>Añadir (${picked.size})</button></div>`;
    };
    draw();
    box.onchange = e => {
      if (e.target.id === 'dcpSp') { sel = e.target.value; draw(); return; }
      if (e.target.dataset.dcpk != null) { const i = +e.target.dataset.dcpk; if (e.target.checked) picked.add(i); else picked.delete(i); const ok = $('#dcpOk'); ok.disabled = !picked.size; ok.textContent = `Añadir (${picked.size})`; }
    };
    box.onclick = async e => {
      if (e.target.id === 'mClose') { modalOff(); return; }
      if (e.target.id === 'dcpNew') { calcLine(doc, bid); return; }
      if (e.target.id !== 'dcpOk') return;
      const items = [...picked].map(i => uniq[i]);
      if (b) putLines(b, 'dcl', items);
      else insertBlock(doc, block('calc', `<ul class="dcl">${items.map(o => `<li class="dcalc">${esc(o.t)}</li>`).join('')}</ul>`));
      await saveDoc(doc); modalOff(); render();
    };
    $('#modal').classList.remove('hide');
  }
  /** Elegir replays de tus partidas con este equipo. */
  async function repPicker(doc, bid) {
    const ms = Stats.usable(M).filter(s => teamOf(s) === V.teamId).sort((a, c) => c.endedAt - a.endedAt);
    const b = bid ? findBlock(doc, bid) : null;
    const picked = new Set();
    let q = '';
    const box = $('#modalBox');
    box.onclick = box.onchange = box.oninput = null;
    const list = () => { const ql = q.trim().toLowerCase(); return ms.filter(s => !ql || `${Stats.theirs(s).name} ${Stats.theirs(s).preview.join(' ')}`.toLowerCase().includes(ql)).slice(0, 80); };
    const rows = () => list().map(s => { const me = Stats.mine(s), op = Stats.theirs(s); return `<label class="dcpk"><input type="checkbox" data-drpk="${esc(s.id)}"${picked.has(s.id) ? ' checked' : ''}><b class="${s.result === 'win' ? 'okc' : s.result === 'loss' ? 'badc' : ''}">${s.result === 'win' ? 'V' : s.result === 'loss' ? 'D' : 'E'}</b>${me.leads.map(n => spr(n, 'xs')).join('')}<i>vs</i>${op.preview.slice(0, 6).map(n => spr(n, 'xs')).join('')}<span class="nolang">${esc(op.name)}</span><small>${new Date(s.endedAt).toLocaleDateString((typeof I18N !== 'undefined' && I18N.lang === 'en' ? 'en-GB' : 'es-ES'), { day: 'numeric', month: 'short' })}${s.replay ? ' · subida' : ''}</small></label>`; }).join('') || '<p class="note">Ninguna partida con este equipo.</p>';
    box.innerHTML = `<button class="btn x" id="mClose">Cerrar</button><h2>Añadir replays</h2>
      <p class="note">Tus partidas con este equipo. Marca las que quieras: las subidas llevan su enlace.</p>
      <div class="row-btns"><input type="search" id="drpQ" placeholder="Buscar rival o Pokémon…" style="flex:1"></div>
      <div class="dcplist" id="drpList">${rows()}</div>
      <div class="row-btns"><span style="flex:1"></span><button class="btn primary" id="drpOk" disabled>Añadir (0)</button></div>`;
    box.oninput = e => { if (e.target.id === 'drpQ') { q = e.target.value; $('#drpList').innerHTML = rows(); } };
    box.onchange = e => { const id = e.target.dataset.drpk; if (id == null) return; if (e.target.checked) picked.add(id); else picked.delete(id); const ok = $('#drpOk'); ok.disabled = !picked.size; ok.textContent = `Añadir (${picked.size})`; };
    box.onclick = async e => {
      if (e.target.id === 'mClose') { modalOff(); return; }
      if (e.target.id !== 'drpOk') return;
      const items = ms.filter(s => picked.has(s.id)).map(s => ({ html: repRow(s) }));
      if (b) putLines(b, 'dreps', items);
      else { const h = `<h3>Replays</h3><ul class="dreps">${items.map(o => o.html).join('')}</ul>`; insertBlock(doc, block('reps', (typeof I18N !== 'undefined' && I18N.lang === 'en') ? I18N.trHTML(h) : h)); }
      await saveDoc(doc); modalOff(); render();
    };
    $('#modal').classList.remove('hide');
  }

  VIEWS.doc = render;
  return { render, generate, putMatchups, teamId: () => V.teamId };
})();
