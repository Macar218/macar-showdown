'use strict';
/*
 * Macar Showdown · tus usuarios de Showdown (0.36.11).
 * La lista junta los que guardas (`SET.showdownName`, separados por comas, como siempre) y los que salen en tus partidas.
 * Uno es el activo (`SET.userActive` = id, 'all' = todos): con él se abre el Dashboard y de él salen el ELO y el GXE.
 * Sin elegir ninguno, manda `defaultUser()`: el conectado o el de la última partida.
 * Misma lista en Ajustes y en la ventana que abre [data-usopen]; las cajas [data-usbox] se repintan solas.
 */
/* global $, esc, api, M, F, SET, Stats, I18N, Undo, load, render, closeModal, defaultUser */
const Users = (() => {
  const id = n => Stats.toID(n);
  const saved = () => String((SET && SET.showdownName) || '').split(',').map(x => x.trim()).filter(id);
  /** [{ id, name, n, w, l, last, saved, on }], con más partidas primero. */
  function list() {
    const m = new Map(), now = id(window.SD_ME || '');
    const get = name => { const k = id(name); if (!m.has(k)) m.set(k, { id: k, name, n: 0, w: 0, l: 0, last: 0, saved: false, on: k === now }); return m.get(k); };
    for (const n of saved()) get(n).saved = true;
    for (const s of M) {
      if (!s.me || !Stats.userOf(s)) continue;
      const u = get(Stats.mine(s).name);
      u.n++; if (s.result === 'win') u.w++; else if (s.result === 'loss') u.l++;
      if ((s.endedAt || 0) >= u.last) { u.last = s.endedAt || 0; u.name = Stats.mine(s).name; }
    }
    return [...m.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  }
  /** El activo: id o 'all' (en app.js, que también decide si no has elegido ninguno). */
  const active = () => defaultUser();
  /** Nombre para leer el ELO y para el documento: el que se mira o el activo; con «todos», el primero guardado. */
  function nameOf(u) {
    const k = u && u !== 'all' ? u : active(), L = list();
    const x = k !== 'all' && L.find(y => y.id === k);
    return x ? x.name : saved()[0] || (L[0] ? L[0].name : '');
  }

  const date = t => (t ? new Date(t).toLocaleDateString(I18N.lang === 'en' ? 'en-GB' : 'es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
  function html(msg = '') {
    const L = list(), act = active(), sum = k => L.reduce((a, u) => a + u[k], 0);
    const row = (u, all) => {
      const on = act === (all ? 'all' : u.id), g = u.w + u.l;
      return `<div class="usrow${on ? ' on' : ''}"><span class="usname${all ? '' : ' nolang'}">${all ? 'Todos tus usuarios' : esc(u.name)}</span>${!all && u.on ? '<span class="usnow">Conectado</span>' : ''}
        <span class="usnum">${u.n ? `<span>${u.n} partida${u.n === 1 ? '' : 's'}</span>${g ? ` · <span class="nolang">${u.w}–${u.l} · ${Math.round(u.w / g * 100)}%</span>` : ''}${u.last ? ` · <span>Última:</span> <span class="nolang">${date(u.last)}</span>` : ''}` : '<span>Sin partidas todavía</span>'}</span>
        <button class="btn sm${on ? ' primary' : ''}" data-usact="${all ? 'all' : esc(u.id)}" aria-pressed="${on}"${on ? ' disabled' : ''}>${on ? '✓ Activo' : 'Poner activo'}</button>
        ${!all && u.saved ? `<button class="btn sm usdel" data-usdel="${esc(u.id)}" title="Quitar de la lista (tus partidas no se borran)" aria-label="Quitar de la lista">×</button>` : '<span class="usdel"></span>'}</div>`;
    };
    return `<p class="note" style="margin-bottom:10px">El activo es con el que se abre el Dashboard, y de él salen tu ELO y tu GXE. Para mirar otro un momento, cámbialo arriba en el Dashboard.</p>
      <div class="uslist">${L.map(u => row(u)).join('')}${L.length > 1 ? row({ n: sum('n'), w: sum('w'), l: sum('l'), last: Math.max(...L.map(u => u.last)) }, true) : ''}</div>
      <form class="usadd"><input type="text" maxlength="200" placeholder="Por ejemplo: toto110" aria-label="Añadir usuario de Showdown"><button class="btn primary">Añadir usuario</button></form>
      <p class="note" style="margin-top:8px">Pon solo usuarios tuyos: así la app sabe qué jugador eres en cada partida. El usuario con el que juegas se añade solo.</p>
      <p class="okmsg usmsg" role="status">${msg}</p>`;
  }
  const paint = msg => document.querySelectorAll('[data-usbox]').forEach(b => { b.innerHTML = html(msg); });

  /** Guarda el cambio, vuelve a leer las partidas y deja el Dashboard en el activo. */
  async function save(patch, msg) {
    await api.setSettings(patch);
    await load();
    F.user = active();
    paint(typeof msg === 'function' ? msg() : msg);
    render(false);
  }
  const setActive = k => save({ userActive: k }, '');
  function add(txt) {
    const have = saved(), ids = new Set(have.map(id));
    const L = String(txt).split(',').map(x => x.trim()).filter(x => id(x) && !ids.has(id(x)) && ids.add(id(x)));
    if (!L.length) { paint(id(txt) ? 'Ese usuario ya está en la lista.' : ''); return Promise.resolve(); }
    return save({ showdownName: [...have, ...L].join(', ') }, 'Añadido. Partidas actualizadas.');
  }
  function remove(k) {
    const patch = { showdownName: saved().filter(n => id(n) !== k).join(', ') };
    return save(patch, () => (list().some(u => u.id === k) ? 'Sigue en la lista porque has jugado partidas con él en esta app.' : 'Quitado de la lista.'));
  }
  function open() {
    const box = $('#modalBox');
    box.onclick = box.onchange = box.oninput = null;
    box.innerHTML = '<button class="btn x" id="mClose">Cerrar</button><h2>Tus usuarios de Showdown</h2><div data-usbox></div>';
    $('#modal').classList.remove('hide');
    $('#mClose').onclick = closeModal;
    paint('');
  }

  const bad = e => { console.error('[usuarios]', e); paint('No se pudo guardar.'); };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-usopen],[data-usact],[data-usdel]');
    if (!b || b.disabled) return;
    if (b.dataset.usopen != null) open();
    else if (b.dataset.usact) setActive(b.dataset.usact).catch(bad);
    else remove(b.dataset.usdel).catch(bad);
  });
  document.addEventListener('submit', e => {
    const f = e.target.closest('.usadd');
    if (!f) return;
    e.preventDefault();
    add($('input', f).value).catch(bad);
  });
  return { list, active, nameOf, html, open, add, remove, setActive };
})();
