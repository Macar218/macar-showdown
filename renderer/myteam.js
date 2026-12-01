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
  function calcsOf(PC, species) {
    const id = P.toID(P.baseSpecies(species)), seen = new Set(), out = [];
    for (const x of PC) {
      if ((x.side || 'me') !== 'me') continue;
      const s = P.parseSet(x.text);
      if (!s || s.bad || P.toID(P.baseSpecies(s.species)) !== id) continue;
      (x.calcs || []).forEach((c, i) => { if (seen.has(c.t)) return; seen.add(c.t); out.push({ id: x.id, i, c, k: P.calcRole(c, s.species, s) }); });
    }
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
  /** El set de Mi PC donde van los cálculos nuevos de este Pokémon: la caja de tu equipo (si no está, se crea). */
  async function pcFor(team, m) {
    const L = (await P.pcList()).slice(), key = `${team.id}|${P.toID(m.species)}`, id = P.toID(P.baseSpecies(m.species));
    const hit = L.find(x => x.auto === key) || L.find(x => (x.side || 'me') === 'me' && P.regOf(x) === P.regOf(team) && (() => { const s = P.parseSet(x.text); return s && !s.bad && P.toID(P.baseSpecies(s.species)) === id; })());
    if (hit) return hit.id;
    const bx = String(team.name || '').slice(0, 40);
    const v = { id: newId('s'), name: '', notes: '', side: 'me', box: bx, abox: bx, text: P.exportSet(P.cleanSet(m)), reg: P.regOf(team), up: Date.now(), auto: key };
    await DB.set('pc', [v, ...L]);
    return v.id;
  }

  /** La sesión abierta y el equipo con el que juegas (el mismo en todas partes: Jugar, Calculadora, Dashboard). */
  async function teamOfSession() {
    const s = await Sess.current();
    return { s, team: SET.teamId ? await P.teamById(SET.teamId) : null };
  }

  async function render() {
    const el = $('#v-miequipo');
    const { s, team } = await teamOfSession();
    const mine = (await P.teamsReg()).filter(t => t && t.side === 'me');
    await P.dex(); // descripciones de los movimientos (Macar Dex)
    const sets = team ? P.parseTeam(team.text).sets : [];
    const PC = await P.pcReg(team ? P.regOf(team) : undefined);
    if (V.sel >= sets.length) V.sel = 0;
    const name = m => (m.nick && m.nick !== m.species ? `${m.nick} (${m.species})` : m.species);
    el.innerHTML = `<div class="head"><div><h1>Tu <span>equipo</span></h1><p class="note" style="margin-top:4px">El equipo con el que juegas ahora. Puedes cambiarlo cuando quieras, también en mitad de una sesión: cada partida guarda con qué equipo la jugaste.</p></div>
      <div class="row-btns"><button class="btn sm mtsessb" id="mtStart" title="Cambiar de sesión o crear una nueva">${s ? `<small>${typeof I18N !== 'undefined' && I18N.lang === 'en' ? 'Session' : 'Sesión'}</small> <span class="nolang">${esc(s.name)}</span>` : 'Sin sesión'}</button></div></div>
      <div class="mtuse"><label class="field">Juegas con<select id="mtTeamSel">${team ? '' : '<option value="">Elige un equipo…</option>'}${mine.map(t => `<option value="${esc(t.id)}"${team && t.id === team.id ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>
        <span class="mtmons">${sets.map(m => spr(m.species, 'sm')).join('')}</span><span style="flex:1"></span>
        <button class="btn sm" id="mtNew" title="Pega un Pokepaste abajo y guárdalo como equipo nuevo">+ Equipo nuevo</button>
        ${team ? `<button class="btn sm primary" id="mtEdit">Editar en el Teambuilder</button><button class="btn sm" id="mtCopy" title="Copiar el equipo en formato Showdown">Copiar</button><button class="btn sm" id="mtPaste" title="Lo sube a pokepast.es (quien tenga el enlace puede verlo)">Crear Pokepaste</button><button class="btn sm" id="mtSd" title="Lo añade a tu teambuilder de Showdown (carpeta «Macar Showdown»)">Llevar a Showdown</button>` : ''}</div></div>
      ${V.msg ? `<p class="${V.ok ? 'okmsg' : 'errmsg'} mtmsg">${esc(V.msg)}${V.link ? ` <button class="btn sm" id="mtOpen">Abrir</button>` : ''}</p>` : ''}
      ${sets.length ? `<div class="mtpicks">${sets.map((m, i) => { const c = P.myCalcs(PC, m.species), n = c.off.length + c.def.length, it = m.item && P.itemInfo(m.item); return `<button class="mtpk${i === V.sel ? ' on' : ''}" data-mtsel="${i}" title="Ver su ficha, sus cálculos y notas">${spr(m.species)}<b class="nolang">${esc(name(m))}</b><span class="nolang">${it && it.img ? `<img src="${it.img}" alt="">` : ''}${esc(m.item || '—')}</span><small>${n ? `${n} cálculo${n === 1 ? '' : 's'}` : 'sin cálculos'}</small></button>`; }).join('')}</div>
        ${detail(sets[V.sel], PC, name, team)}`
        : `<div class="card mtempty"><b>Aún no juegas con ningún equipo.</b><span class="note">${mine.length ? 'Elige uno arriba o pega un Pokepaste abajo.' : 'Pega su Pokepaste abajo y guárdalo como equipo nuevo, o créalo en «Construir equipo».'}</span></div>`}
      <div class="mtbottom">
        <div class="card"><h2>Jugador</h2><label class="field">Tu usuario de Showdown<input type="text" id="mtUser" value="${esc(SET.showdownName || '')}" placeholder="Por ejemplo: toto110"></label>
          <p class="note" style="margin-top:8px">Sirve para saber qué jugador eres en cada partida y para leer tu ELO y tu GXE. Si tienes varias cuentas, sepáralas con comas.</p>
          <div class="row-btns"><button class="btn" id="mtUserOk">Guardar</button><span class="note" id="mtUserMsg"></span></div></div>
        <div class="card" id="mtImport"><h2>Pokepaste</h2>
          <p class="note" style="margin:0 0 6px">Actualiza el equipo de arriba (mismos Pokémon con otros sets, o algún cambio: sus partidas, notas y documento se quedan) o guárdalo como un equipo nuevo.</p>
          <div class="stline"><label class="field" style="flex:1">Enlace de pokepast.es<input id="mtUrl" value="${esc(V.url)}" placeholder="https://pokepast.es/…"></label><button class="btn" id="mtFetch">Traer</button></div>
          <textarea id="mtTxt" rows="5" placeholder="…o pega el equipo en formato Showdown">${esc(V.paste)}</textarea>
          <div class="row-btns">${team ? `<button class="btn primary" id="mtUse" title="Sustituye los sets de «${esc(team.name)}» por los del Pokepaste">Actualizar «<span class="nolang">${esc(team.name)}</span>»</button>` : ''}<span style="flex:1"></span>
            <input id="mtName" value="${esc(V.name)}" placeholder="Nombre del equipo nuevo" maxlength="100" style="max-width:200px"><button class="btn${team ? '' : ' primary'}" id="mtAdd">Guardar como equipo nuevo</button></div></div>
      </div>`;
  }

  /** La ficha del Pokémon elegido: su set entero y, al lado, sus cálculos de Mi PC (ofensivos y defensivos) y sus notas. */
  function detail(m, PC, name, team) {
    if (!m) return '';
    const it = m.item && P.itemInfo(m.item), en = typeof I18N !== 'undefined' && I18N.lang === 'en';
    const c = P.myCalcs(PC, m.species);
    return `<div class="mtdet"><div class="mtc"><div class="mthead">${spr(m.species, 'huge')}<div class="mthn"><b class="nolang">${esc(name(m))}</b><div class="tytags">${P.typesOf(m.species).map(P.typeBadge).join('')}</div></div></div>
        <div class="mtinfo">
          <div class="mtik"><small>Objeto</small><span class="nolang">${it && it.img ? `<img src="${it.img}" alt="">` : ''}<b>${esc(m.item || '—')}</b></span>${it ? `<em class="nolang">${esc(en ? it.d : it.dEs || it.d)}</em>` : ''}</div>
          <div class="mtik"><small>Habilidad</small><span class="nolang"><b>${esc(m.ability || '—')}</b></span></div>
          <div class="mtik"><small>Naturaleza</small><span><b>${esc(P.natLabel(m.nature))}</b></span></div>
        </div>
        ${P.statBlock(m)}
        <div class="mtmoves">${m.moves.map(x => { const info = x && P.moveInfo(x); return `<div class="mtmv">${P.moveTile(x)}${info && info.desc ? `<small class="mtmvd nolang">${esc(info.desc)}</small>` : ''}</div>`; }).join('')}</div>
        <div class="mtnotes"><h3>Notas del equipo <span class="note">· se escriben en Construir equipo</span></h3>${String((team && team.notes) || '').trim() ? `<p class="mtnotestx">${esc(team.notes).split('\n').join('<br>')}</p>` : '<p class="note">Aún no hay notas. Escríbelas en Construir equipo.</p>'}</div></div>
      <div class="card mtcalcs">${calcLists(PC, m, false)}
        ${c.notes.length ? `<h3>Notas en Mi PC</h3>${c.notes.map(t => `<p class="mtpcn">${esc(t).split('\n').join('<br>')}</p>`).join('')}` : ''}
        <div class="row-btns"><button class="btn sm primary" data-mtgoedit="1" title="En Construir equipo pegas, editas y quitas cálculos">Editar cálculos</button><button class="btn sm" data-mtcalc="1">Abrir la Calculadora</button><button class="btn sm" data-mtpc="1">Ver en Mi PC</button></div></div></div>`;
  }

  /*
   * ---------- Cálculos de un Pokémon, por grupos ----------
   * En Resumen y en Jugar solo para mirar; en Construir equipo (`edit`) se pegan (de uno o de todo el equipo: la app
   * detecta de qué Pokémon es cada uno y si es ofensivo o defensivo), se editan, cambian de lado y se quitan.
   */
  function calcLists(PC, m, edit) {
    const all = calcsOf(PC, m.species);
    const form = o => `<div class="mtcform"><input id="mtcG" maxlength="60" placeholder="Grupo (opcional)" value="${esc(o.c.g || '')}" title="Un grupo tuyo, p. ej. «Daño con Aqua Jet»; vacío = en los grupos de KO"><input id="mtcN" maxlength="80" placeholder="Título (opcional)" value="${esc(o.c.n || '')}"><input id="mtcT" maxlength="400" value="${esc(o.c.t)}"><button class="btn sm primary" data-mtcsave="${o.id}:${o.i}">Guardar</button><button class="btn sm" data-mtccancel="1">Cancelar</button></div>`;
    const row = (o, b) => (edit && V.ed === `${o.id}:${o.i}` ? form(o) : `<div class="mtcrow cb-${P.calcBand(o.c.t, o.k) || 'none'}">${P.calcDeco(o.c.t, o.k)}<span class="mtct">${o.c.n ? `<b class="nolang">${esc(o.c.n)}</b>` : ''}<span class="nolang">${P.calcHTML(o.c.t, o.k)}</span></span>${edit ? `<button class="dbtn" data-mtced="${o.id}:${o.i}" title="Editar el cálculo, su grupo o su título">✎</button><button class="dbtn" data-mtcdel="${o.id}:${o.i}" title="Quitar">×</button>` : ''}</div>`);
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
      ${calcLists(PC, m, true)}</div>`;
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
        const b = P.baseSpecies(x.species).toLowerCase();
        if (!b || !(mm[1].toLowerCase().includes(b) || mm[2].toLowerCase().includes(b))) return;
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
    for (const [i, L] of per) {
      if (!sets[i]) continue;
      const id = await pcFor(team, sets[i]);
      let added = 0;
      await editCalcs(id, C => { const have = new Set(C.map(c => c.t)), add = L.filter(a => !have.has(a.t) && have.add(a.t)).map((a, j) => ({ t: a.t, at: Date.now() + j, k: a.k, ...(a.n ? { n: a.n } : {}), ...(a.g || gIn ? { g: a.g || gIn } : {}) })); added = add.length; return [...C, ...add]; });
      if (added) done.push(`<b class="nolang">${esc(sets[i].species)}</b> ${added}`);
    }
    V.cbmsg = done.length ? `${en ? 'Saved' : 'Guardados'}: ${done.join(' · ')}` : (en ? 'You already had them all.' : 'Ya los tenías todos.');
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
      await editCalcs(id, L => { if (L[+i]) L.splice(+i, 1); return L; });
      Team.fillCalcs();
    }
  });
  $('#v-equipo').addEventListener('keydown', e => {
    if ((e.target.id === 'mtcT' || e.target.id === 'mtcN' || e.target.id === 'mtcG') && e.key === 'Enter') { e.preventDefault(); const s = $('#v-equipo [data-mtcsave]'); if (s) s.click(); }
  });

  function say(msg, ok = true, link = '') { V.msg = msg; V.ok = ok; V.link = link; render(); }

  $('#v-miequipo').addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.mtsel != null) { V.sel = +b.dataset.mtsel; render(); return; }
    if (b.dataset.mtgoedit) { const { team } = await teamOfSession(); if (team) { Team.select(team.id, V.sel); show('equipo'); } return; }
    if (b.dataset.mtcalc) { show('calc'); return; }
    if (b.dataset.mtpc) { show('pc'); return; }
    const { s, team } = await teamOfSession();
    if (b.id === 'mtStart') show('inicio');
    else if (b.id === 'mtNew') { const box = $('#mtImport'); if (box) { box.scrollIntoView({ behavior: 'smooth', block: 'center' }); const t = $('#mtTxt'); if (t) t.focus(); } }
    else if (b.id === 'mtEdit' && team) { Team.select(team.id); show('equipo'); }
    else if (b.id === 'mtCopy' && team) { navigator.clipboard.writeText(team.text); say('Equipo copiado (formato Showdown).'); }
    else if (b.id === 'mtSd' && team) { const r = await api.sdAddTeam(team.name, team.text); say(r.ok ? 'Añadido a tu teambuilder de Showdown (carpeta «Macar Showdown»).' : `No se pudo: ${r.why}`, r.ok); }
    else if (b.id === 'mtPaste' && team) {
      b.disabled = true; b.textContent = 'Subiendo…';
      const r = await api.createPaste(team.name, team.text);
      if (r.ok) { navigator.clipboard.writeText(r.url); say(`Pokepaste creado y enlace copiado: ${r.url}`, true, r.url); } else say(`No se ha podido crear el Pokepaste: ${r.why}`, false);
    } else if (b.id === 'mtOpen' && V.link) api.openExternal(V.link);
    else if (b.id === 'mtUserOk') {
      Object.assign(SET, await api.setSettings({ showdownName: $('#mtUser').value.trim() }));
      $('#mtUserMsg').textContent = 'Guardado. Partidas actualizadas.';
      load();
    } else if (b.id === 'mtFetch') {
      const r = await api.fetchPaste(V.url);
      if (!r.ok) { say(r.why, false); return; }
      V.paste = r.text; V.msg = ''; render();
    } else if (b.id === 'mtUse' || b.id === 'mtAdd') {
      // Si solo hay enlace, se trae primero.
      if (!V.paste.trim() && V.url.trim()) { const f = await api.fetchPaste(V.url); if (!f.ok) { say(f.why, false); return; } V.paste = f.text; if (!V.name) V.name = f.title || ''; }
      const r = P.parseTeam(V.paste);
      if (!r.sets.length) { say(`No se ha encontrado ningún Pokémon de Champions.${r.bad.length ? ` Desconocidos: ${r.bad.join(', ')}` : ''}`, false); return; }
      const text = P.exportTeam(r.sets.slice(0, 6));
      let msg;
      if (b.id === 'mtUse' && team) {
        await Undo.snap('equipos', `Equipo «${team.name}» actualizado`);
        team.text = text; await P.saveTeam(team);
        msg = `«${team.name}» actualizado.`;
      } else {
        const v = await P.saveTeam({ name: V.name.trim() || r.sets.slice(0, 2).map(m => m.species).join(' / '), side: 'me', text });
        Calc.reloadTeams();
        await Sess.useTeam(v.id);
        msg = `Equipo nuevo «${v.name}»: ahora juegas con él.`;
      }
      Calc.reloadTeams();
      V.paste = ''; V.url = ''; V.name = '';
      say(r.bad.length ? `${msg} No reconocidos (fuera): ${r.bad.join(', ')}` : msg);
      load();
    }
  });
  let notesT = null;
  $('#v-miequipo').addEventListener('input', e => {
    if (e.target.id === 'mtTxt') V.paste = e.target.value;
    if (e.target.id === 'mtUrl') V.url = e.target.value;
    if (e.target.id === 'mtName') V.name = e.target.value;
    // Notas del equipo: las mismas del Teambuilder; se guardan en el equipo.
    if (e.target.id === 'mtNotes') {
      const v = e.target.value;
      clearTimeout(notesT);
      notesT = setTimeout(async () => { const { team } = await teamOfSession(); if (!team) return; team.notes = v; await P.saveTeam(team); const m = $('#mtNotesMsg'); if (m) m.textContent = 'Guardado'; }, 600);
    }
  });

  $('#v-miequipo').addEventListener('change', async e => {
    if (e.target.id === 'mtTeamSel' && e.target.value) { V.sel = 0; await Sess.useTeam(e.target.value); const t = await P.teamById(e.target.value); say(`Ahora juegas con «${t ? t.name : ''}».`); }
  });
  /* ---------- Jugar: tu equipo en el panel lateral (pestaña al lado de la Calculadora), para mirarlo mientras juegas ---------- */
  const SV = { sel: 0 };

  async function side() {
    const el = $('#teamSide');
    if (!el || el.classList.contains('hide')) return;
    const team = SET.teamId ? await P.teamById(SET.teamId) : null;
    if (!team) { el.innerHTML = '<div class="card mtempty"><b>Aún no juegas con ningún equipo.</b><span class="note">Elígelo en Equipo → Resumen.</span></div>'; return; }
    await P.dex();
    const sets = P.parseTeam(team.text).sets, PC = await P.pcReg(P.regOf(team));
    if (SV.sel >= sets.length) SV.sel = 0;
    const m = sets[SV.sel], en = typeof I18N !== 'undefined' && I18N.lang === 'en';
    const it = m && m.item && P.itemInfo(m.item), all = m ? calcsOf(PC, m.species) : [], c = m ? P.myCalcs(PC, m.species) : { notes: [] };
    const list = k => { const L = all.filter(o => o.k === k); return L.length ? `<div class="mtcsec"><h4 class="mtck ${k}">${k === 'off' ? 'Cálculos ofensivos clave' : 'Cálculos defensivos clave'} <span class="note">${L.length}</span></h4><div class="mtcl">${P.calcBands(L, k).map(g => `${P.groupHead(g)}${P.bandHead(g)}${g.L.map(o => `<div class="mtcrow cb-${P.calcBand(o.c.t, o.k) || 'none'}">${P.calcDeco(o.c.t, o.k)}<span class="mtct">${o.c.n ? `<b class="nolang">${esc(o.c.n)}</b>` : ''}<span class="nolang">${P.calcHTML(o.c.t, o.k)}</span></span></div>`).join('')}`).join('')}</div></div>` : ''; };
    const nm = x => (x.nick && x.nick !== x.species ? `${x.nick} (${x.species})` : x.species);
    el.innerHTML = `<div class="tsdhead"><span class="note">Juegas con</span> <b class="nolang">${esc(team.name)}</b><span style="flex:1"></span><button class="btn sm" data-tsdopen="1" title="Abrir Construir equipo para cambiar cálculos o notas">Editar en Equipo</button></div>
      <div class="tsdpicks">${sets.map((x, i) => `<button class="tsdpk${i === SV.sel ? ' on' : ''}" data-tsdsel="${i}" title="${esc(nm(x))}">${spr(x.species, 'sm')}</button>`).join('')}</div>
      ${m ? `<div class="tsdmon">${spr(m.species)}<div><b class="nolang">${esc(nm(m))}</b><div class="tytags">${P.typesOf(m.species).map(P.typeBadge).join('')}</div>
          <div class="tsdinfo">${it && it.img ? `<img src="${it.img}" alt="">` : ''}<span class="nolang">${esc(m.item || '—')} · ${esc(m.ability || '—')}</span> · <span>${esc(P.natLabel(m.nature))}</span></div></div></div>
        ${it ? `<p class="note tsditem nolang">${esc(en ? it.d : it.dEs || it.d)}</p>` : ''}
        ${P.statBlock(m)}
        <div class="mtmoves">${m.moves.map(x => P.moveTile(x)).join('')}</div>
        ${list('off')}${list('def')}${all.length ? '' : '<p class="note">Sin cálculos en Mi PC. Añádelos en Construir equipo o con «Cálculo a Mi PC».</p>'}
        ${c.notes.length ? `<h4>Notas en Mi PC</h4>${c.notes.map(t => `<p class="mtpcn">${esc(t).split('\n').join('<br>')}</p>`).join('')}` : ''}` : ''}
      ${String(team.notes || '').trim() ? `<h4>Notas del equipo</h4><p class="mtpcn">${esc(team.notes).split('\n').join('<br>')}</p>` : ''}`;
  }
  (() => {
    const seg = $('#cpaneSeg'), tb = $('#teamSide'), cb = $('#calcBody');
    if (!seg || !tb) return;
    const set = v => {
      cb.classList.toggle('hide', v === 'team'); tb.classList.toggle('hide', v !== 'team');
      seg.querySelectorAll('[data-cpane]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cpane === v)));
      try { localStorage.setItem('msCalcPane', v); } catch (e) { /* nada */ }
      if (v === 'team') side();
    };
    seg.addEventListener('click', e => { const b = e.target.closest('[data-cpane]'); if (b) set(b.dataset.cpane); });
    tb.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.tsdsel != null) { SV.sel = +b.dataset.tsdsel; side(); } else if (b.dataset.tsdopen) { const team = SET.teamId && await P.teamById(SET.teamId); if (team) { Team.select(team.id, SV.sel); show('equipo'); } }
    });
    let v = 'calc';
    try { v = localStorage.getItem('msCalcPane') === 'team' ? 'team' : 'calc'; } catch (e) { /* nada */ }
    window.addEventListener('load', () => set(v));
    DB.onChange(k => { if (k === 'pc' || k === 'equipos') side(); });
  })();

  VIEWS.miequipo = () => { V.msg = ''; render(); };
  // Lo que escribes en «Grupo» se queda aunque la caja se repinte (hasta que cambias de Pokémon).
  $('#v-equipo').addEventListener('input', e => { if (e.target.id === 'mtcPN') V.cbg = e.target.value; });
  return { render, side, calcBox, assignCalcs, clearCalcMsg: () => { V.cbmsg = ''; V.ed = null; V.cbg = ''; } };
})();
