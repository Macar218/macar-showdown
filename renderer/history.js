'use strict';
/* global $, esc, CHANGELOG, SET, I18N, Undo, closeModal */
/*
 * Historial de versiones (0.36.2): todas las versiones con lo añadido, cambiado, arreglado y quitado en cada una.
 * Los datos salen de renderer/changelog.js (tools/changelog.js los genera del README y de git). Las notas van en español.
 * Se abre desde Ajustes, pulsando la versión del menú y, tras cada actualización, desde el aviso «Novedades».
 */
const Hist = (() => {
  const KINDS = [['add', '＋', 'Añadido', 'Added'], ['chg', '↻', 'Cambiado', 'Changed'], ['fix', '✓', 'Arreglado', 'Fixed'], ['del', '−', 'Quitado', 'Removed']];
  const lab = k => { const x = KINDS.find(y => y[0] === k); return en() ? x[3] : x[2]; };
  const H = { k: '', q: '', open: null };
  const list = () => (typeof CHANGELOG !== 'undefined' && Array.isArray(CHANGELOG) ? CHANGELOG : []);
  const en = () => typeof I18N !== 'undefined' && I18N.lang === 'en';
  const fdate = d => { if (!d) return ''; try { return new Date(d + 'T12:00:00').toLocaleDateString(en() ? 'en-GB' : 'es-ES', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return d; } };
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  function body() {
    const q = norm(H.q.trim()), L = list();
    const tot = Object.fromEntries(KINDS.map(([k]) => [k, 0]));
    for (const e of L) for (const i of e.items) tot[i.k] = (tot[i.k] || 0) + 1;
    const shown = L.map(e => ({ e, items: e.items.filter(i => (!H.k || i.k === H.k) && (!q || norm(i.t).includes(q) || norm(e.v).startsWith(q))) })).filter(x => x.items.length);
    const cur = SET && SET.version;
    const rows = shown.map(({ e, items }, n) => {
      const c = Object.fromEntries(KINDS.map(([k]) => [k, e.items.filter(i => i.k === k).length]));
      const open = H.open ? H.open.has(e.v) : n < 3 || !!q || !!H.k;
      return `<details class="chlver${e.v === cur ? ' chlcur' : ''}"${open ? ' open' : ''} data-chlv="${esc(e.v)}"><summary><b class="nolang">v${esc(e.v)}</b>${e.v === cur ? '<span class="pill win">Tu versión</span>' : ''}<span class="chldate nolang">${esc(fdate(e.date))}</span><span class="chlcnt">${KINDS.filter(([k]) => c[k]).map(([k, ic]) => `<i class="chlk k-${k}" title="${esc(lab(k))}">${ic} ${c[k]}</i>`).join('')}</span></summary>
        <ul class="chlul">${items.map(i => `<li class="k-${i.k}"><i class="chlk k-${i.k}">${KINDS.find(x => x[0] === i.k)[1]}</i><span class="nolang">${esc(i.t)}</span></li>`).join('')}</ul></details>`;
    }).join('');
    return `<div class="chlbar"><div class="seg chlseg" role="group"><button data-chlk="" aria-pressed="${!H.k}">Todo</button>${KINDS.map(([k, ic]) => `<button data-chlk="${k}" aria-pressed="${H.k === k}" class="k-${k} nolang">${ic} ${esc(lab(k))} <small>${tot[k] || 0}</small></button>`).join('')}</div>
        <input id="chlQ" type="search" placeholder="Buscar (p. ej. calculadora, Bo3, 0.20)" value="${esc(H.q)}"><button class="btn sm" data-chlall="1">${H.open && H.open.size >= shown.length ? 'Reducir todas' : 'Expandir todas'}</button></div>
      ${en() ? '<p class="note chlnote">Version notes are written in Spanish.</p>' : ''}
      <div class="chllist">${rows || '<p class="note">Nada con ese filtro.</p>'}</div>`;
  }
  function paint() { const b = $('#chlBody'); if (b) b.innerHTML = body(); }
  function open(v) {
    H.open = null; if (v) { H.k = ''; H.q = ''; H.open = new Set([v]); }
    const L = list();
    $('#modalBox').innerHTML = `<div class="head"><div><h1 style="font-size:22px">Historial de versiones</h1><p class="note nolang">${en() ? `${L.length} versions, since ${esc((L[L.length - 1] || {}).v || '')} (${esc(fdate((L[L.length - 1] || {}).date))}). What was added, changed, fixed and removed in each.` : `${L.length} versiones, desde la ${esc((L[L.length - 1] || {}).v || '')} (${esc(fdate((L[L.length - 1] || {}).date))}). Lo añadido, cambiado, arreglado y quitado en cada una.`}</p></div><button class="btn" id="mClose">Cerrar</button></div><div id="chlBody">${body()}</div>`;
    $('#modal').classList.remove('hide');
    $('#mClose').onclick = closeModal;
    const box = $('#modalBox');
    box.onclick = e => {
      const k = e.target.closest('[data-chlk]');
      if (k) { H.k = k.dataset.chlk; H.open = null; paint(); return; }
      if (e.target.closest('[data-chlall]')) { const all = [...box.querySelectorAll('details.chlver')]; const expand = !(H.open && H.open.size >= all.length); H.open = new Set(expand ? all.map(d => d.dataset.chlv) : []); paint(); return; }
      const s = e.target.closest('details.chlver > summary');
      if (s) setTimeout(() => { H.open = new Set([...box.querySelectorAll('details.chlver[open]')].map(d => d.dataset.chlv)); }, 0);
    };
    box.onchange = null;
    box.oninput = e => { if (e.target.id === 'chlQ') { H.q = e.target.value; H.open = null; const pos = e.target.selectionStart; paint(); const q = $('#chlQ'); if (q) { q.focus(); q.setSelectionRange(pos, pos); } } };
    if (v) setTimeout(() => { const d = box.querySelector(`details[data-chlv="${CSS.escape(v)}"]`); if (d) d.scrollIntoView({ block: 'start' }); }, 0);
  }

  // La versión del menú abre el historial (si hay una actualización lista, sigue diciéndolo ahí).
  document.addEventListener('click', e => { const v = e.target.closest('#appVer, [data-chlopen]'); if (v) { e.preventDefault(); open(v.dataset.chlopen || ''); } });

  /** Tras una actualización: aviso con «Novedades» (una vez por versión; no en la primera vez que se abre la app). */
  function afterUpdate() {
    if (new URLSearchParams(location.search).get('w') === '2' || !SET || !SET.version) return;
    const last = localStorage.getItem('msLastVer');
    localStorage.setItem('msLastVer', SET.version);
    if (!last || last === SET.version || !list().some(e => e.v === SET.version)) return;
    if (typeof Undo !== 'undefined' && Undo.toast) Undo.toast(`<span class="nolang">${en() ? 'Updated to' : 'Actualizada a la'} v${esc(SET.version)}</span> <button class="btn sm primary" data-chlopen="${esc(SET.version)}">Novedades</button>`, false, 12000);
  }
  return { open, afterUpdate, state: H };
})();
