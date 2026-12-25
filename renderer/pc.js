'use strict';
/* Macar Showdown · Mi PC: tus sets guardados (por cajas) y el Team Box (todos los equipos, tuyos y de rivales). */
/* global P, DB, api, $, $$, esc, spr, closeModal, VIEWS, show, Calc, SET, newId, I18N, Team, Sess, Undo */

const PC = (() => {
  /** Cálculos copiados (para pegarlos en otro Pokémon): se recuerdan aunque cierres la app. */
  const clipGet = () => { try { const v = JSON.parse(localStorage.getItem('msCalcClip') || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const clipSet = v => { try { localStorage.setItem('msCalcClip', JSON.stringify(v)); } catch (e) { /* nada */ } };
  const V = { ck: new Set(), cname: null, tab: 'sets', q: '', side: '', box: '', sort: 'new', page: 0, tq: '', tmine: false, tpage: 0, T: null, U: null, sel: null, msg: '' };
  const PAGE = 30;
  /** Los sets de todos tus equipos se guardan solos en Mi PC (una caja por equipo, con su nombre) y se ponen al día. */
  async function syncSessions() {
    const teams = (await P.teams()).filter(t => t.side === 'me' && t.text);
    if (!teams.length) return false;
    const list = (await P.pcList()).slice();
    let changed = false;
    for (const t of teams) {
      const S = P.parseTeam(t.text).sets, keys = new Set(S.map(m => `${t.id}|${P.toID(m.species)}`));
      for (const m of S) {
        const key = `${t.id}|${P.toID(m.species)}`, text = P.exportSet(P.cleanSet(m));
        let old = list.find(x => x.auto === key);
        // El mismo Pokémon con otra forma en el nombre (Floette-Mega ↔ Floette-Eternal): sigue siendo su set, con sus cálculos.
        if (!old) { old = list.find(x => String(x.auto || '').startsWith(`${t.id}|`) && !keys.has(x.auto) && (s => s && P.monKey(s.species) === P.monKey(m.species))(parse(x))); if (old) { old.auto = key; changed = true; } }
        const bx = String(t.name || '').slice(0, 40);
        if (old) {
          if (old.text !== text) { old.text = text; changed = true; }
          // Si cambias el nombre del equipo, su caja también (salvo que la hayas movido tú a otra).
          if ((old.abox === undefined || old.box === old.abox) && old.box !== bx) { old.box = bx; old.abox = bx; changed = true; }
          // La caja de un equipo es de la regulación del equipo.
          if (P.regOf(old) !== P.regOf(t)) { old.reg = P.regOf(t); changed = true; }
        } else { list.unshift({ id: newId('s'), name: '', notes: '', side: 'me', box: bx, abox: bx, text, reg: P.regOf(t), up: Date.now(), auto: key }); changed = true; }
      }
    }
    if (changed) await DB.set('pc', list);
    return changed;
  }
  /**
   * Pone las cajas de tus equipos al día si hace falta: la primera vez y cada vez que cambian los equipos (1.0.1; antes
   * solo una vez por arranque, y los cálculos de un equipo recién cambiado no salían en Mi PC).
   */
  async function sync() {
    const v = DB.ver('equipos');
    if (V.synced === v) return;
    V.synced = v;
    try { await syncSessions(); } catch (e) { /* nada */ }
  }
  const parse = x => { const s = P.parseSet(x.text); return s && !s.bad ? s : null; };

  async function render() {
    const el = $('#v-pc');
    await sync();
    // Solo lo de la regulación que ves (selector arriba).
    const [list, teams] = await Promise.all([P.pcReg(), P.teamsReg()]);
    V.list = list;
    V.tnames = new Set(teams.filter(t => t.side === 'me').map(t => String(t.name || '').slice(0, 40)));
    const boxes = [...new Set(list.map(x => x.box).filter(Boolean))].sort();
    P.datalists();
    el.innerHTML = `<div class="head"><div><h1>Mi <span>PC</span></h1><p class="note" style="margin-top:4px">Tus sets y repartos guardados, y todos tus equipos. Se guardan en tu carpeta de datos.</p></div>
      <div class="row-btns" style="margin:0">${P.regSel()}<div class="seg">${[['sets', `Sets (${list.length})`], ['teams', `Team Box (${teams.length})`]].map(([k, l]) => `<button data-ptab="${k}" aria-pressed="${V.tab === k}">${l}</button>`).join('')}</div></div></div>
      ${V.tab === 'teams' ? teamsView(teams) : setsView(list, boxes)}
      <datalist id="dlBoxes">${boxes.map(b => `<option value="${esc(b)}">`).join('')}</datalist>`;
    paintTeamSel();
  }

  /** Las cajas: primero las de tus equipos y luego las demás (Rivales, las que crees tú). */
  function boxOpts(list, boxes) {
    const T = boxes.filter(b => V.tnames && V.tnames.has(b)), O = boxes.filter(b => !T.includes(b));
    const o = b => `<option value="${esc(b)}"${b === V.box ? ' selected' : ''}>${esc(b)} (${list.filter(x => x.box === b).length})</option>`;
    return (T.length ? `<optgroup label="Tus equipos">${T.map(o).join('')}</optgroup>` : '') + (O.length ? `<optgroup label="Otras cajas">${O.map(o).join('')}</optgroup>` : '');
  }
  /** Caja como en los juegos: 30 huecos con el sprite; al pulsar uno, su ficha a la derecha. */
  function setsView(list, boxes) {
    const q = V.q.toLowerCase();
    let L = list.map(x => ({ x, s: parse(x) })).filter(o => o.s);
    if (q) L = L.filter(o => `${o.x.name} ${o.s.species} ${o.x.notes} ${o.s.item} ${o.s.moves.join(' ')}`.toLowerCase().includes(q));
    const nMe = L.filter(o => o.x.side !== 'foe').length, nFoe = L.length - nMe;
    if (V.side) L = L.filter(o => (V.side === 'foe') === (o.x.side === 'foe'));
    const names = ['', ...boxes];
    if (!names.includes(V.box)) V.box = '';
    if (V.box) L = L.filter(o => o.x.box === V.box);
    L.sort((a, b) => b.x.up - a.x.up);
    const pages = Math.max(1, Math.ceil(L.length / PAGE));
    V.page = Math.min(V.page, pages - 1);
    const shown = L.slice(V.page * PAGE, (V.page + 1) * PAGE);
    const sel = L.find(o => o.x.id === V.sel) || null;
    const bi = names.indexOf(V.box);
    const slots = Array.from({ length: PAGE }, (_, i) => shown[i]);
    return `<div class="pctools card">
        <input type="search" id="pcQ" placeholder="Buscar: nombre, Pokémon, objeto, movimiento, notas…" value="${esc(V.q)}">
        <div class="seg">${[['', `Todos (${nMe + nFoe})`], ['me', `Tus sets (${nMe})`], ['foe', `Sets de rivales (${nFoe})`]].map(([k, l]) => `<button data-pcside="${k}" aria-pressed="${V.side === k}">${l}</button>`).join('')}</div>
        <button class="btn" data-pcfind="1" title="Mira todos los cálculos guardados en Mi PC y pone en cada Pokémon tuyo los que cuadran con su set (puntos, naturaleza, objeto, habilidad y ataque)">🔎 <span>Buscar cálculos</span></button>
        <button class="btn primary" id="pcAdd">Añadir sets</button></div>
      ${V.fmsg ? `<p class="okmsg pcfmsg">${esc(V.fmsg)}</p>` : ''}
      ${V.side === 'foe' ? '<p class="note" style="margin:-6px 0 10px">Los sets de rivales guardan lo que se ve en su hoja de equipo (objeto, habilidad, naturaleza y movimientos). Su reparto (SP) nunca se ve: se estima con el más común. Se traen desde Partidas.</p>' : ''}
      <div class="pcwrap">
        <div class="pcbox2">
          <div class="pcboxhead"><button class="btn sm" data-pcbox="${bi - 1}"${bi > 0 ? '' : ' disabled'} title="Caja anterior">◀</button>
            <select id="pcBox" title="Cada equipo tuyo tiene su caja con sus sets"><option value="">Todas las cajas (${list.length})</option>${boxOpts(list, boxes)}</select>
            <button class="btn sm" data-pcbox="${bi + 1}"${bi < names.length - 1 ? '' : ' disabled'} title="Caja siguiente">▶</button>
            ${V.box ? '<button class="btn sm" id="pcBoxReg" title="Copia los sets de esta caja a otra regulación">⇢ <span>Otra regulación</span></button>' : ''}
            ${pages > 1 ? `<span class="note">${V.page + 1}/${pages}</span><button class="btn sm" id="pcPrev"${V.page ? '' : ' disabled'}>‹</button><button class="btn sm" id="pcNext"${V.page < pages - 1 ? '' : ' disabled'}>›</button>` : ''}</div>
          <div class="pcgrid">${slots.map(o => (o ? `<button class="pcslot ${o.x.side}${o.x.id === V.sel ? ' on' : ''}" data-psel="${o.x.id}" title="${esc(o.x.name || o.s.species)}">${spr(o.s.species, 'pcspr')}<small class="nolang">${esc(o.x.name || o.s.species)}</small>${o.x.side === 'foe' ? '<i class="pcfoe">Rival</i>' : ''}<span class="pcx" data-pcx="${o.x.id}" role="button" title="Borrar de Mi PC (Ctrl+Z para deshacer)">×</span></button>` : '<span class="pcslot empty"></span>')).join('')}</div>
          ${!list.length ? '<p class="note" style="margin-top:8px">Tu PC está vacío. Añade sets con «Añadir sets» o empieza una sesión con tu equipo.</p>' : !L.length ? '<p class="note" style="margin-top:8px">Ningún set coincide.</p>' : ''}
        </div>
        <aside class="pcdetail">${sel ? detailHTML(sel.x, sel.s) : '<div class="pcempty"><b>Pulsa un Pokémon</b><span class="note">Verás su set entero y podrás ponerle nombre o añadirlo a un equipo.</span></div>'}</aside>
      </div>`;
  }
  function detailHTML(x, s) {
    const it = s.item && P.itemInfo(s.item), en = typeof I18N !== 'undefined' && I18N.lang === 'en';
    const foe = x.side === 'foe';
    // Del rival no se sabe el reparto: si no lo tiene, se enseña el más común con su naturaleza.
    const known = s.sp.some(Boolean);
    const shown = foe && !known ? { ...s, sp: P.spreadGuess(s.species, s.nature, null) || s.sp } : s;
    const nm = x.name || s.species;
    return `<div class="pcdh">${spr(s.species, 'huge')}<div class="pcdhn">
        ${V.rename ? `<input id="pdName" class="pcren" value="${esc(x.name || '')}" placeholder="${esc(s.species)}" maxlength="80">` : `<b class="nolang pcnm" data-pren="1" title="Doble clic para cambiar el nombre">${esc(nm)}</b>`}
        ${x.name ? `<span class="note nolang">${esc(s.species)}</span>` : ''}
        <div class="tytags">${P.typesOf(s.species).map(P.typeBadge).join('')}</div>
        <span class="pill ${foe ? 'loss' : 'win'}">${foe ? 'Set de rival' : 'Tuyo'}</span>${x.from ? `<span class="note">vs <span class="nolang">${esc(x.from.opp || '')}</span>${x.from.at ? ` · ${new Date(x.from.at).toLocaleDateString(en ? 'en-GB' : 'es-ES')}` : ''}</span>` : ''}</div></div>
      <p class="note pcrenhint">${V.rename ? 'Enter para guardar · Esc para dejarlo como estaba' : 'Doble clic en el nombre para cambiarlo.'}</p>
      <div class="mtinfo">
        <div class="mtik"><small>Objeto</small><span class="nolang">${it && it.img ? `<img src="${it.img}" alt="">` : ''}<b>${esc(s.item || '—')}</b></span>${it ? `<em class="nolang">${esc(en ? it.d : it.dEs || it.d)}</em>` : ''}</div>
        <div class="mtik"><small>Habilidad</small><span class="nolang"><b>${esc(s.ability || '—')}</b></span></div>
        <div class="mtik"><small>Naturaleza</small><span><b>${esc(P.natLabel(s.nature))}</b></span></div>
        <div class="mtik"><small>Caja</small><span><input id="pdBox" class="pcboxin" value="${esc(x.box || '')}" list="dlBoxes" placeholder="Sin caja"></span></div>
      </div>
      ${P.statBlock(shown, foe && !known)}
      <div class="mtmoves">${s.moves.map(m => P.moveTile(m)).join('')}</div>
      <h4 class="pch4">Notas</h4>
      <textarea id="pdNotes" class="pcnotesin" rows="6" placeholder="${foe ? 'Qué hizo en la partida, qué aguanta, cómo ganarle…' : 'Contra qué va bien, de dónde lo sacaste…'}">${esc(x.notes || '')}</textarea>
      ${(() => { V.fitI = new Set((x.calcs || []).map((c, i) => i).filter(i => foe || P.calcFits(x.calcs[i], s)));
        // Los guardados en otros sets que también cuadran con este (1.0.1), como en el Teambuilder: solo se ven, con de quién son.
        const have = new Set((x.calcs || []).map(c => c.t)), src = id => (V.list || []).find(y => y.id === id) || {};
        V.ext = foe || typeof MyTeam === 'undefined' ? [] : MyTeam.calcsOf((V.list || []).filter(y => y.id !== x.id && P.regOf(y) === P.regOf(x)), s.species, s).filter(o => o.fit && !have.has(o.c.t)).map(o => ({ ...o, i: `${o.id}|${o.i}`, x: true, from: `${o.from || s.species}${src(o.id).box ? ` · ${src(o.id).box}` : ''}` }));
        return ''; })()}
      ${(() => { const n = V.fitI.size, clip = clipGet(); return n || clip.length ? `<div class="pcclip">${n ? `<button class="btn sm" data-pcckall="1">${V.ck.size === n ? 'Quitar la selección' : 'Seleccionar todos'}</button><button class="btn sm${V.ck.size ? ' primary' : ''}" data-pccopy="1"${V.ck.size ? '' : ' disabled'} title="Para pegarlos en otro Pokémon">📋 <span>${V.ck.size === 1 ? 'Copiar 1 cálculo' : `Copiar ${V.ck.size} cálculos`}</span></button>` : ''}${clip.length ? `<button class="btn sm primary" data-pcpaste="1" title="${esc(clip.map(c => c.n || c.t).join('\n'))}">📥 <span>${clip.length === 1 ? 'Pegar 1 cálculo' : `Pegar ${clip.length} cálculos`}</span></button><button class="btn sm ibtn" data-pcclipx="1" title="Vaciar lo copiado">×</button>` : ''}</div>` : ''; })()}
      ${['off', 'def'].map(k => { const L = (x.calcs || []).map((c, i) => ({ c, i })).filter(o => V.fitI.has(o.i) && P.calcRole(o.c, s.species, s) === k).reverse().concat(V.ext.filter(o => o.k === k)); return `<h4 class="pch4 pcck ${k}">${k === 'off' ? 'Cálculos ofensivos clave' : 'Cálculos defensivos clave'} <span class="note">${L.length || ''}</span></h4>
      <div class="pccalcs">${L.length ? P.calcBands(L, k).map(g => `${P.groupHead(g)}${P.bandHead(g)}${g.L.map(({ c, i, x: ext, from }) => (ext ? `<div class="pccalc cb-${P.calcBand(c.t, k) || 'none'}">${P.calcDeco(c.t, k)}<span class="pcct">${c.n ? `<b class="pcctn nolang">${esc(c.n)}</b>` : ''}<span class="nolang">${P.calcHTML(c.t, k)}</span><em class="mtcfrom" title="${en ? `Saved in ${esc(from)}: it also applies to this one, because its set matches the calc` : `Guardado en ${esc(from)}: también vale para este, porque su set cuadra con el cálculo`}">↔ <span class="nolang">${esc(from)}</span></em></span><button class="dbtn calcgo" data-calcgo="${i}" title="Abrirlo en la Calculadora para analizarlo">🧮</button></div>` : `<div class="pccalc cb-${P.calcBand(c.t, k) || 'none'}${V.ck.has(i) ? ' on' : ''}"><input type="checkbox" class="pcck1" data-pcck="${i}"${V.ck.has(i) ? ' checked' : ''} title="Seleccionar para copiar">${P.calcDeco(c.t, k)}<span class="pcct">${V.cname === i ? `<input id="pdCalcName" data-i="${i}" class="pcnamein" maxlength="80" value="${esc(c.n || '')}" placeholder="Título del cálculo">` : c.n ? `<b class="pcctn nolang">${esc(c.n)}</b>` : ''}<span class="nolang">${P.calcHTML(c.t, k)}</span></span>${foe ? '' : `<button class="dbtn calcgo" data-calcgo="${x.id}|${i}" title="Abrirlo en la Calculadora para analizarlo">🧮</button>`}<button class="dbtn" data-pcname="${i}" title="${c.n ? 'Cambiar el título' : 'Ponerle un título'}">✎</button><button class="dbtn" data-pcdel="${i}" title="Quitar">×</button></div>`)).join('')}`).join('') : `<p class="note">${k === 'off' ? 'Ninguno. En la Calculadora, cuando este Pokémon ataca, «Cálculo a Mi PC» lo guarda aquí.' : 'Ninguno. En la Calculadora, cuando este Pokémon recibe el golpe, «Cálculo a Mi PC» lo guarda aquí.'}</p>`}</div>`; }).join('')}
      ${(() => { const h = (x.calcs || []).length - V.fitI.size; return h ? `<p class="note pcmiss">${h === 1 ? '1 cálculo guardado no cuadra con este set (puntos, naturaleza, objeto, habilidad o ataque): no se enseña.' : `${h} cálculos guardados no cuadran con este set (puntos, naturaleza, objeto, habilidad o ataque): no se enseñan.`} <button class="btn sm" data-pcmissdel="1" title="Se puede deshacer con Ctrl+Z">Borrarlos</button></p>` : ''; })()}
      <div class="row-btns"><input id="pdCalcN" placeholder="Grupo (opcional)" maxlength="60" style="width:150px" title="Un grupo tuyo para estos cálculos, p. ej. «Daño con Aqua Jet»"><textarea id="pdCalc" rows="2" placeholder="Pega uno o varios cálculos (uno por línea): se guardan por separado" style="flex:1;min-width:240px"></textarea><button class="btn sm" data-pcadd="1">Añadir</button></div><p class="note cbtip">Se ordenan solos en los grupos de KO (100 %, 75 %, roll…) y, dentro, por daño (defensivos de menor a mayor, ofensivos de mayor a menor). Para un grupo tuyo (p. ej. «Daño con Aqua Jet»), pon una línea con su nombre encima de sus cálculos o escríbelo en «Grupo». Ofensivo o defensivo lo decide la app según dónde sale tu Pokémon.</p>
      <p class="note" id="pdMsg">${esc(V.msg)}</p>
      ${foe ? '' : `<h4 class="pch4">Añadir a un equipo</h4>
      <div class="pcteamsel" id="pcTeamSel"></div>
      <div class="row-btns"><input id="pdNewTeam" placeholder="Nombre (opcional)" style="flex:1"><button class="btn sm primary" data-pdnew="${x.id}">+ Equipo nuevo con él</button></div>`}
      <div class="row-btns"><button class="btn sm" data-pedit="${x.id}">Cambiar el set…</button><button class="btn sm" data-pcalc="${x.id}">Calculadora</button><button class="btn sm" data-pcopy="${x.id}">Copiar</button><button class="btn sm" data-pdup="${x.id}">Duplicar</button><button class="btn sm danger" data-pdel="${x.id}">Borrar</button></div>`;
  }
  /** Tus equipos para meter el set: hasta 6 y nunca dos veces el mismo Pokémon. */
  async function paintTeamSel() {
    const el = $('#pcTeamSel');
    if (!el) return;
    const list = await P.pcList(), x = list.find(y => y.id === V.sel), s = x && parse(x);
    const base = s ? P.toID(P.baseSpecies(s.species)) : '';
    const teams = (await P.teamsReg()).filter(t => t.side === 'me');
    el.innerHTML = teams.length ? teams.map(t => {
      const S = P.parseTeam(t.text).sets, has = S.some(m => P.toID(P.baseSpecies(m.species)) === base);
      const why = has ? 'Ya está' : S.length >= 6 ? 'Lleno' : '';
      return `<button class="tbitem" data-pdto="${t.id}"${why ? ` disabled title="${has ? 'Ese Pokémon ya está en este equipo' : 'Ya tiene 6'}"` : ''}><b>${esc(t.name)} <span class="note">${S.length}/6${why ? ` · ${why}` : ''}</span></b><span>${S.map(m => spr(m.species, 'xs')).join('')}</span></button>`;
    }).join('') : '<p class="note">Aún no tienes equipos: crea uno abajo.</p>';
  }

  function teamsView(all) {
    // Filtros: buscar (nombre, Pokémon, notas), tuyos o de rivales, con un Pokémon y orden.
    const q = (V.tq || '').trim().toLowerCase(), mon = (V.tmon || '').trim(), monId = mon ? P.toID(P.baseSpecies(P.calcSpecies(mon) || mon)) : '';
    const L = all.map(t => ({ t, S: P.parseTeam(t.text).sets }));
    let teams = L.filter(o => !V.tside || o.t.side === V.tside);
    if (q) teams = teams.filter(o => `${o.t.name} ${o.t.notes || ''} ${o.S.map(m => `${m.species} ${m.item} ${m.moves.join(' ')}`).join(' ')}`.toLowerCase().includes(q));
    if (monId) teams = teams.filter(o => o.S.some(m => P.toID(P.baseSpecies(m.species)) === monId));
    teams.sort(V.tsort === 'name' ? (a, b) => a.t.name.localeCompare(b.t.name) : (a, b) => (b.t.up || 0) - (a.t.up || 0));
    const nMe = L.filter(o => o.t.side === 'me').length;
    return `<div class="pctools card">
        <input type="search" id="tQ" placeholder="Buscar: nombre, Pokémon, objeto, movimiento, notas…" value="${esc(V.tq || '')}">
        <div class="seg">${[['', `Todos (${L.length})`], ['me', `Tuyos (${nMe})`], ['foe', `De rivales (${L.length - nMe})`]].map(([k, l]) => `<button data-tside="${k}" aria-pressed="${(V.tside || '') === k}">${l}</button>`).join('')}</div>
        <input id="tMon" list="dlSpecies" placeholder="Con este Pokémon…" value="${esc(mon)}" title="Solo los equipos que llevan este Pokémon" class="tmonin">${mon ? '<button class="btn sm ibtn" data-tmonx="1" title="Quitar el filtro">×</button>' : ''}
        <select id="tSort" title="Orden"><option value="new"${V.tsort !== 'name' ? ' selected' : ''}>Más recientes</option><option value="name"${V.tsort === 'name' ? ' selected' : ''}>Por nombre</option></select>
      </div>
      <div class="row-btns" style="margin-bottom:12px"><button class="btn primary" id="pcTeamAdd">Añadir un equipo al Team Box</button><button class="btn" id="pcTeamExport">Exportar el Team Box</button><span class="note">${teams.length} de ${L.length}</span></div>
      ${teams.length ? `<div class="pcteams">${teams.map(({ t, S }) => { return `<div class="pcteam">
        <div class="pchead"><div><b>${esc(t.name)}</b>${SET.teamId === t.id ? ' <span class="pill win">mi equipo</span>' : ''}<span class="note">${t.side === 'me' ? 'Tuyo' : 'De un rival'} · ${new Date(t.up).toLocaleDateString((typeof I18N !== 'undefined' && I18N.lang === 'en' ? 'en-GB' : 'es-ES'))}</span></div></div>
        <div class="pcmons">${S.map(m => spr(m.species, 'sm')).join('')}</div>
        ${t.notes ? `<p class="pcnotes">${esc(t.notes)}</p>` : ''}
        <div class="pcbtns">${t.side === 'me' ? `<button class="btn sm" data-tbopen="${t.id}">Abrir en el Teambuilder</button>${SET.teamId === t.id ? '' : `<button class="btn sm" data-tbmine="${t.id}">Usar como mi equipo</button>`}` : `<button class="btn sm" data-tbrival="${t.id}" title="La Calculadora usará sus sets">Rival en la calculadora</button>`}
          <button class="btn sm" data-tbside="${t.id}">${t.side === 'me' ? 'Pasar a rival' : 'Pasar a mío'}</button><button class="btn sm" data-tbcopy="${t.id}">Copiar</button><button class="btn sm" data-tbreg="${t.id}" title="Una copia del equipo y de su caja en otra regulación">⇢ <span>Otra regulación</span></button><button class="btn sm danger" data-tbdel="${t.id}">Borrar</button></div>
      </div>`; }).join('')}</div>` : `<div class="card"><p class="note">${L.length ? 'Ningún equipo con estos filtros.' : 'Todavía no hay equipos.'}</p></div>`}`;
  }

  /* ---------- añadir sets ---------- */
  function addModal() {
    const box = $('#modalBox');
    box.onclick = box.onchange = null;
    box.innerHTML = `<button class="btn x" id="mClose">Cerrar</button><h2>Añadir sets a Mi PC</h2>
      <div class="ed"><label class="field">Nombre (si lo dejas vacío, se ve el del Pokémon)<input id="paName" placeholder="Ej.: Incineroar de lluvia"></label>
        <label class="field">De quién<select id="paSide"><option value="me">Tuyo</option><option value="foe">De un rival</option></select></label>
        <label class="field">Caja<input id="paBox" placeholder="Ej.: Lluvia para el Regional"></label>
        <label class="field">Enlace de pokepast.es<input id="paUrl" placeholder="https://pokepast.es/…"></label></div>
      <label class="field" style="margin-top:10px">Notas<input id="paNotes" placeholder="Para qué formato es, contra qué va bien, de dónde lo sacaste…"></label>
      <textarea id="paTxt" rows="9" style="margin-top:10px" placeholder="O pega el texto de Showdown (un Pokémon o un equipo entero: cada uno se guarda aparte)"></textarea>
      <div class="row-btns"><button class="btn" id="paFetch">Traer Pokepaste</button><span class="note" id="paMsg"></span><span style="flex:1"></span><button class="btn primary" id="paOk">Guardar</button></div>`;
    $('#mClose').onclick = closeModal;
    $('#paFetch').onclick = async () => {
      $('#paMsg').textContent = 'Trayendo…';
      const r = await api.fetchPaste($('#paUrl').value);
      if (!r.ok) { $('#paMsg').textContent = r.why; return; }
      $('#paTxt').value = r.text; if (!$('#paBox').value) $('#paBox').value = r.title || '';
      $('#paMsg').textContent = 'Listo. Revisa y guarda.';
    };
    $('#paOk').onclick = async () => {
      const r = P.parseTeam($('#paTxt').value);
      if (!r.sets.length) { $('#paMsg').textContent = `Ese texto no es un set de un Pokémon de Champions.${r.bad.length ? ` Desconocidos: ${r.bad.join(', ')}` : ''}`; return; }
      let n = 0;
      for (const s of r.sets) {
        const res = await P.pcAdd(P.cleanSet(s), { name: r.sets.length === 1 ? $('#paName').value.trim() : ($('#paName').value.trim() ? `${s.species} · ${$('#paName').value.trim()}` : ''), notes: $('#paNotes').value.trim(), side: $('#paSide').value, box: $('#paBox').value.trim() });
        if (res.ok) n++;
      }
      $('#paMsg').textContent = n ? `${n} set${n > 1 ? 's' : ''} guardado${n > 1 ? 's' : ''}.` : 'Esos sets ya están en tu PC.';
      if (n) { closeModal(); render(); }
    };
    $('#modal').classList.remove('hide');
    $('#paTxt').focus();
  }
  /** Editar nombre, notas, caja y el set. */
  async function editItem(x) {
    const s = parse(x);
    const box = $('#modalBox');
    box.onclick = box.onchange = null;
    box.innerHTML = `<button class="btn x" id="mClose">Cerrar</button><h2>Nombre y notas</h2>
      <div class="ed"><label class="field">Nombre<input id="peName" value="${esc(x.name)}"></label><label class="field">Caja<input id="peBox" value="${esc(x.box || '')}"></label>
        <label class="field">De quién<select id="peSide"><option value="me"${x.side === 'me' ? ' selected' : ''}>Tuyo</option><option value="foe"${x.side === 'foe' ? ' selected' : ''}>De un rival</option></select></label></div>
      <label class="field" style="margin-top:10px">Notas<textarea id="peNotes" rows="4" placeholder="Contra qué va bien, qué cálculos aguanta, de dónde lo sacaste…">${esc(x.notes || '')}</textarea></label>
      <div class="row-btns"><button class="btn" id="peSet">Cambiar el set…</button><span style="flex:1"></span><button class="btn primary" id="peOk">Guardar</button></div>`;
    $('#mClose').onclick = closeModal;
    const saveMeta = async () => {
      const list = (await P.pcList()).slice();
      const i = list.findIndex(y => y.id === x.id);
      Object.assign(list[i], { name: $('#peName').value.trim(), box: $('#peBox').value.trim(), side: $('#peSide').value, notes: $('#peNotes').value.trim(), up: Date.now() });
      await DB.set('pc', list);
      return list[i];
    };
    $('#peOk').onclick = async () => { await saveMeta(); closeModal(); render(); };
    $('#peSet').onclick = async () => {
      const item = await saveMeta();
      P.openEditor({ set: s, side: item.side, title: `Set de ${item.name || s.species}`, onSave: async m => {
        const list = (await P.pcList()).slice();
        const i = list.findIndex(y => y.id === x.id);
        list[i] = { ...list[i], text: P.exportSet(P.cleanSet(m)), up: Date.now() };
        await DB.set('pc', list); render();
      } });
    };
    $('#modal').classList.remove('hide');
  }
  async function toTeam(x) {
    const teams = (await P.teamsReg()).filter(t => t.side === 'me');
    const box = $('#modalBox');
    box.onclick = box.onchange = null;
    box.innerHTML = `<button class="btn x" id="mClose">Cerrar</button><h2>Añadir al equipo</h2>
      ${teams.length ? `<div class="tlist">${teams.map(t => { const S = P.parseTeam(t.text).sets; return `<button class="tbitem" data-to="${t.id}"${S.length >= 6 ? ' disabled title="Ya tiene 6"' : ''}><b>${esc(t.name)}</b><span>${S.map(m => spr(m.species, 'xs')).join('')}</span></button>`; }).join('')}</div>` : '<p class="note">No tienes equipos: crea uno en el Teambuilder.</p>'}`;
    $('#mClose').onclick = closeModal;
    box.onclick = async e => {
      const b = e.target.closest('[data-to]');
      if (!b) return;
      const t = teams.find(y => y.id === b.dataset.to);
      const S = P.parseTeam(t.text).sets;
      S.push(parse(x));
      t.text = P.exportTeam(S.slice(0, 6));
      await P.saveTeam(t);
      closeModal(); Calc.reloadTeams();
      Team && show('equipo');
    };
    $('#modal').classList.remove('hide');
  }

  /* ---------- eventos ---------- */
  const el = $('#v-pc');
  el.addEventListener('click', async e => {
    // × encima del Pokémon: se borra al momento (Ctrl+Z o «Deshacer» lo devuelve).
    const xb = e.target.closest('[data-pcx]');
    if (xb) { e.stopPropagation(); const L = await P.pcList(), x = L.find(y => y.id === xb.dataset.pcx); if (!x) return; await Undo.snap('pc', `${x.name || parse(x).species} borrado de Mi PC`); await DB.set('pc', L.filter(y => y.id !== x.id)); if (V.sel === x.id) V.sel = null; render(); return; }
    const t = e.target.closest('button');
    if (!t) return;
    const list = await P.pcList();
    const find = id => list.find(x => x.id === id);
    const d = t.dataset;
    if (d.ptab) { V.tab = d.ptab; render(); }
    else if (d.tside != null) { V.tside = d.tside; render(); }
    else if (d.tmonx) { V.tmon = ''; render(); }
    else if (d.psel) { V.sel = V.sel === d.psel ? null : d.psel; V.ck = new Set(); V.cname = null; V.msg = ''; V.rename = false; render(); }
    else if (d.pcside != null) { V.side = d.pcside; V.page = 0; render(); }
    else if (d.pcname != null) { V.cname = V.cname === +d.pcname ? null : +d.pcname; render(); setTimeout(() => { const i = $('#pdCalcName'); if (i) i.focus(); }, 0); }
    else if (d.pcck != null) { const i = +d.pcck; if (V.ck.has(i)) V.ck.delete(i); else V.ck.add(i); render(); }
    else if (d.pcckall) { const n = (V.fitI || new Set()).size; V.ck = V.ck.size === n ? new Set() : new Set(V.fitI); render(); }
    else if (d.pccopy) { const x = find(V.sel); if (!x) return; const L = (x.calcs || []).filter((c, i) => V.ck.has(i)).map(c => ({ t: c.t, k: c.k, n: c.n || '' })); clipSet(L); V.ck = new Set(); V.msg = L.length === 1 ? '1 cálculo copiado: pégalo en otro Pokémon con «Pegar».' : `${L.length} cálculos copiados: pégalos en otro Pokémon con «Pegar».`; render(); }
    else if (d.pcclipx) { clipSet([]); render(); }
    else if (d.pcpaste) {
      const L = list.slice(), i = L.findIndex(x => x.id === V.sel), clip = clipGet();
      if (i < 0 || !clip.length) return;
      await Undo.snap('pc', 'Cálculos pegados');
      const have = new Set((L[i].calcs || []).map(c => c.t)), add = clip.filter(c => !have.has(c.t)).map(c => ({ ...c, at: Date.now() }));
      L[i] = { ...L[i], calcs: [...(L[i].calcs || []), ...add] }; await DB.set('pc', L);
      V.msg = add.length ? (add.length === 1 ? '1 cálculo pegado.' : `${add.length} cálculos pegados.`) : 'Ya los tenía todos.'; render();
    }
    else if (d.pcadd || d.pcdel != null || d.pcmissdel) {
      const L = list.slice(), i = L.findIndex(x => x.id === V.sel);
      if (i < 0) return;
      const calcs = (L[i].calcs || []).slice();
      if (d.pcmissdel) { const st = P.parseSet(L[i].text); if (!st || st.bad) return; await Undo.snap('pc', 'Cálculos que no cuadraban borrados'); L[i] = { ...L[i], calcs: calcs.filter(c => P.calcFits(c, st)) }; V.ck = new Set(); await DB.set('pc', L); render(); return; }
      const set = P.parseSet(L[i].text) || {}, sp = set.species || '';
      if (d.pcadd) {
        const T = P.parseCalcBlock($('#pdCalc').value); if (!T.length) return;
        const gIn = (($('#pdCalcN') || {}).value || '').trim().slice(0, 60), have = new Set(calcs.map(c => c.t));
        // El lado lo dice el texto (dónde sale tu Pokémon; en un espejo, el reparto que coincide con el tuyo). Título: el de la línea («Título: cálculo») o el del cuadro.
        const add = T.filter(o => !have.has(o.t) && have.add(o.t)).map((o, j) => ({ t: o.t, at: Date.now() + j, k: P.calcSide(o.t, sp, 'off', set), ...(o.n ? { n: o.n } : {}), ...(o.g || gIn ? { g: o.g || gIn } : {}) }));
        calcs.push(...add);
        V.msg = !add.length ? 'Ya los tenía todos.' : T.length > 1 ? (add.length === 1 ? '1 cálculo guardado.' : `${add.length} cálculos guardados.`) : '';
        const nf = (L[i].side || 'me') === 'me' ? add.filter(c => !P.calcFits(c, set)).length : 0;
        if (nf) V.msg = `${V.msg ? V.msg + ' ' : ''}${nf === 1 ? '1 no cuadra con este set: no se enseña.' : `${nf} no cuadran con este set: no se enseñan.`}`;
      }
      else { calcs.splice(+d.pcdel, 1); V.ck = new Set(); }
      L[i] = { ...L[i], calcs }; await DB.set('pc', L); render();
    }
    else if (d.pcbox != null) { const boxes = ['', ...[...new Set(list.map(x => x.box).filter(Boolean))].sort()]; V.box = boxes[+d.pcbox] ?? ''; V.page = 0; render(); }
    else if (d.pdto || d.pdnew) {
      const x = find(d.pdnew || V.sel), set = x && parse(x);
      if (!set) return;
      let team;
      await Undo.snap('equipos', d.pdnew ? 'Equipo nuevo creado' : 'Pokémon añadido al equipo');
      if (d.pdnew) { const name = $('#pdNewTeam').value.trim() || `${set.species} · equipo ${(await P.teamsReg()).filter(t => t.side === 'me').length + 1}`; team = await P.saveTeam({ name, side: 'me', text: P.exportTeam([set]) }); }
      else {
        team = await P.teamById(d.pdto); const S = P.parseTeam(team.text).sets;
        if (S.length >= 6 || S.some(m => P.toID(P.baseSpecies(m.species)) === P.toID(P.baseSpecies(set.species)))) return;
        S.push(set); team.text = P.exportTeam(S); await P.saveTeam(team);
      }
      Calc.reloadTeams();
      V.msg = `Añadido a ${team.name} (${P.parseTeam(team.text).sets.length}/6).`;
      V.lastTeam = team.id;
      await render();
      const m = $('#pdMsg'); if (m) m.insertAdjacentHTML('beforeend', ` <button class="btn sm" data-tbopen="${team.id}">Abrir en el Teambuilder</button>`);
    }
    else if (t.id === 'pcAdd') addModal();
    else if (d.pcfind) {
      const r = P.findCalcs(await P.pcList());
      if (r.added) { await Undo.snap('pc', 'Cálculos buscados en Mi PC'); await DB.set('pc', r.list); }
      V.ck = new Set();
      V.fmsg = !r.added ? 'Nada nuevo: cada Pokémon ya tiene todos los cálculos que cuadran con su set.' : r.added === 1 ? '1 cálculo puesto en 1 Pokémon.' : r.sets === 1 ? `${r.added} cálculos puestos en 1 Pokémon.` : `${r.added} cálculos puestos en ${r.sets} Pokémon.`;
      await render();
      clearTimeout(V.ft); V.ft = setTimeout(() => { V.fmsg = ''; const m = $('#v-pc .pcfmsg'); if (m) m.remove(); }, 8000);
    }
    else if (t.id === 'pcPrev') { V.page--; render(); }
    else if (t.id === 'pcNext') { V.page++; render(); }
    else if (d.pedit) editItem(find(d.pedit));
    else if (d.pcalc) {
      const x = find(d.pcalc), set = parse(x);
      // Del rival no se sabe el reparto: el más común con su naturaleza.
      if (x.side === 'foe' && !set.sp.some(Boolean)) { await P.dex(); set.sp = P.spreadGuess(set.species, set.nature, await P.usage('')) || set.sp; }
      Calc.load(x.side === 'foe' ? 'foe' : 'me', { ...set, src: 'pc' }); show('calc');
    }
    else if (d.pteam) toTeam(find(d.pteam));
    else if (d.pdup) { const x = find(d.pdup); await Undo.snap('pc', 'Set duplicado'); const copy = { ...x, id: newId('s'), name: `${x.name || parse(x).species} (copia)`, up: Date.now() }; await DB.set('pc', [copy, ...list]); render(); }
    else if (d.pcopy) { navigator.clipboard.writeText(find(d.pcopy).text); t.textContent = 'Copiado'; }
    else if (d.pdel) { const x = find(d.pdel); await Undo.snap('pc', `${x.name || parse(x).species} borrado de Mi PC`); await DB.set('pc', list.filter(y => y.id !== d.pdel)); V.sel = null; render(); }
    else if (t.id === 'pcTeamAdd') { show('equipo'); setTimeout(() => $('#tbImp') && $('#tbImp').click(), 50); }
    else if (t.id === 'pcTeamExport') {
      const teams = await P.teamsReg();
      const txt = teams.map(x => `=== [${P.regOf(x)}] ${x.side === 'me' ? '' : 'Rival/'}${x.name} ===\n\n${x.text}`).join('\n\n\n');
      navigator.clipboard.writeText(txt); t.textContent = 'Copiado al portapapeles';
    } else if (d.tbopen) { show('equipo'); Team && (await Team.current()); setTimeout(() => $(`[data-tsel="${d.tbopen}"]`) && $(`[data-tsel="${d.tbopen}"]`).click(), 50); }
    else if (d.tbmine) { await Sess.useTeam(d.tbmine); render(); }
    else if (d.tbrival) { Calc.setTeams(undefined, d.tbrival); show('calc'); }
    else if (d.tbside) { await Undo.snap('equipos', 'Equipo cambiado de lado'); const tm = await P.teamById(d.tbside); tm.side = tm.side === 'me' ? 'foe' : 'me'; await P.saveTeam(tm); Calc.reloadTeams(); render(); }
    else if (d.tbreg) regCopy('team', d.tbreg);
    else if (t.id === 'pcBoxReg') regCopy('box', V.box);
    else if (d.tbcopy) { navigator.clipboard.writeText((await P.teamById(d.tbcopy)).text); t.textContent = 'Copiado'; }
    else if (d.tbdel) { const tm = await P.teamById(d.tbdel); await Undo.snap('equipos', `Equipo «${tm ? tm.name : ''}» borrado`); await P.removeTeam(d.tbdel); Calc.reloadTeams(); render(); }
  });
  el.addEventListener('input', e => { if (e.target.id === 'tQ') { V.tq = e.target.value; V.tpage = 0; clearTimeout(V.t); V.t = setTimeout(async () => { const pos = e.target.selectionStart; await render(); const q = $('#tQ'); q.focus(); q.setSelectionRange(pos, pos); }, 250); return; } if (e.target.id === 'pcQ') { V.q = e.target.value; V.page = 0; clearTimeout(V.t); V.t = setTimeout(async () => { const pos = e.target.selectionStart; await render(); const q = $('#pcQ'); q.focus(); q.setSelectionRange(pos, pos); }, 200); } });
  /* Nombre: doble clic para cambiarlo (Enter guarda, Esc lo deja). Notas y caja se guardan solas. */
  async function patchSel(patch) {
    const L = (await P.pcList()).slice(), i = L.findIndex(x => x.id === V.sel);
    if (i < 0) return;
    L[i] = { ...L[i], ...patch, up: Date.now() };
    await DB.set('pc', L);
  }
  el.addEventListener('dblclick', e => { if (e.target.closest('[data-pren]')) { V.rename = true; render().then(() => { const i = $('#pdName'); if (i) { i.focus(); i.select(); } }); } });
  /** Título de un cálculo (vacío = sin título). */
  async function saveCalcName(inp) {
    const i = +inp.dataset.i, v = inp.value.trim().slice(0, 80);
    V.cname = null;
    const L = (await P.pcList()).slice(), j = L.findIndex(x => x.id === V.sel);
    if (j < 0 || !L[j].calcs || !L[j].calcs[i]) { render(); return; }
    const calcs = L[j].calcs.slice(), c = { ...calcs[i] };
    if (v) c.n = v; else delete c.n;
    calcs[i] = c; L[j] = { ...L[j], calcs }; await DB.set('pc', L); render();
  }
  el.addEventListener('keydown', async e => {
    if (e.target.id === 'pdCalcName') { if (e.key === 'Enter') { e.preventDefault(); await saveCalcName(e.target); } else if (e.key === 'Escape') { e.stopPropagation(); V.cname = null; render(); } return; }
    if (e.target.id !== 'pdName') return;
    if (e.key === 'Enter') { e.preventDefault(); V.rename = false; await Undo.snap('pc', 'Nombre cambiado'); await patchSel({ name: e.target.value.trim().slice(0, 80) }); render(); }
    else if (e.key === 'Escape') { e.stopPropagation(); V.rename = false; render(); }
  });
  el.addEventListener('focusout', async e => { if (e.target.id === 'pdCalcName' && V.cname != null) await saveCalcName(e.target); });
  el.addEventListener('focusout', async e => { if (e.target.id === 'pdName' && V.rename) { V.rename = false; await Undo.snap('pc', 'Nombre cambiado'); await patchSel({ name: e.target.value.trim().slice(0, 80) }); render(); } });
  el.addEventListener('input', e => {
    if (e.target.id !== 'pdNotes') return;
    clearTimeout(V.nt);
    const v = e.target.value;
    V.nt = setTimeout(async () => { await patchSel({ notes: v.slice(0, 3000) }); const m = $('#pdMsg'); if (m) m.textContent = 'Notas guardadas.'; }, 600);
  });
  el.addEventListener('change', e => {
    if (e.target.dataset && e.target.dataset.pcck != null) { const i = +e.target.dataset.pcck; if (e.target.checked) V.ck.add(i); else V.ck.delete(i); render(); return; }
    if (e.target.id === 'pdBox') { const v = e.target.value.trim().slice(0, 40); Undo.snap('pc', 'Caja cambiada').then(() => patchSel({ box: v })).then(render); return; }
    if (e.target.id === 'tMine') { V.tmine = e.target.checked; V.tpage = 0; render(); return; }
    if (e.target.id === 'tMon') { V.tmon = e.target.value; render(); return; }
    if (e.target.id === 'tSort') { V.tsort = e.target.value; render(); return; }
    const k = { pcSide: 'side', pcBox: 'box', pcSort: 'sort' }[e.target.id];
    if (k) { V[k] = e.target.value; V.page = 0; render(); }
  });

  VIEWS.pc = render;
  /**
   * Copiar a otra regulación: un equipo (con los sets de su caja) o una caja de Mi PC.
   * Lo de la regulación de antes se queda como estaba.
   */
  async function regCopy(kind, key) {
    const from = kind === 'team' ? P.regOf(await P.teamById(key)) : P.regView() === 'all' ? P.regCur() : P.regView();
    const L = P.regs().filter(r => r !== from);
    const box = $('#modalBox');
    box.onclick = box.onchange = null;
    const what = kind === 'team' ? ((await P.teamById(key)) || {}).name : key;
    box.innerHTML = `<button class="btn x" id="mClose">Cerrar</button><h2>Copiar a otra regulación</h2>
      <p class="note">${kind === 'team' ? 'Se copia el equipo y los sets de su caja (con sus notas y cálculos). El de la regulación de antes se queda como está.' : 'Se copian los sets de la caja que no estén ya en la otra regulación.'}</p>
      <p><b class="nolang">${esc(what || '')}</b> · <span class="nolang">${esc(P.regName(from))}</span> →</p>
      ${L.length ? `<label class="field">Regulación<select id="rcTo">${L.map(r => `<option value="${esc(r)}">${esc(P.regName(r))}${r === P.regCur() ? ' ✓' : ''}</option>`).join('')}</select></label>
      <div class="row-btns"><button class="btn primary" id="rcGo">Copiar</button></div>` : '<p class="note">No hay otra regulación: elige la nueva en Ajustes (Regulación) y vuelve aquí.</p>'}
      <p class="note" id="rcMsg"></p>`;
    $('#mClose').onclick = closeModal;
    box.onclick = async e => {
      if (e.target.id !== 'rcGo') return;
      const to = $('#rcTo').value;
      await Undo.snap(kind === 'team' ? 'equipos' : 'pc', kind === 'team' ? 'Equipo copiado a otra regulación' : 'Caja copiada a otra regulación');
      const rn = `<b class="nolang">${esc(P.regName(to))}</b>`;
      if (kind === 'team') { const v = await P.copyTeamToReg(key, to); $('#rcMsg').innerHTML = v ? `<span>Copiado a</span> ${rn}` : 'No se ha podido copiar.'; }
      else { const n = await P.copyBoxToReg(key, from, to); $('#rcMsg').innerHTML = `<span>${n === 1 ? '1 set copiado a' : `${n} sets copiados a`}</span> ${rn}`; }
      $('#rcGo').disabled = true;
      if (typeof Calc !== 'undefined' && Calc.reloadTeams) Calc.reloadTeams();
    };
    $('#modal').classList.remove('hide');
  }
  return { render, regCopy, sync, state: V };
})();
