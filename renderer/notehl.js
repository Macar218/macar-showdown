'use strict';
/*
 * Macar Showdown · notas con marcas de turno en color.
 * Un textarea normal (se escribe igual) con una capa detrás que pinta cada línea: la marca de turno y lo que
 * pasó ("[T1] Kingambit entra:") en amarillo y lo que escribes tú en blanco. Las de análisis, en rojo (mal hecho) o verde (bien hecho).
 */
/* global esc, Stats */

const NoteHL = (() => {
  const RX = /^(\s*\[T\d+\](?:[^:\n]*:)?)(.*)$/i;
  // Notas de análisis («[T5] Macro: …» o «Macro: …»): en rojo lo mal hecho y en verde lo bien hecho, la línea entera.
  const tag = l => (typeof Stats !== 'undefined' && Stats.tagOf ? Stats.tagOf(l) : null);
  /*
   * Tres partes: la marca («[T4] Team Preview:»), lo que pasó («Garchomp · Dragon Claw → Rillaboom — ») y lo que
   * escribes tú (en rojo o verde, subrayado, sin fondo). Nada en negrita: cambiaría el ancho y el cursor no cuadraría.
   */
  const SEP = ' — ';
  const body = (t, cls) => {
    const j = t.indexOf(SEP);
    const mine = x => (x ? `<span class="nhltx${cls ? ` ${cls}` : ''}">${esc(x)}</span>` : '');
    return j >= 0 ? `<span class="nhlact">${esc(t.slice(0, j + SEP.length))}</span>${mine(t.slice(j + SEP.length))}` : cls ? mine(t) : esc(t);
  };
  const TURN = /^(\s*\[T\d+\]\s*)(.*)$/i;
  function paint(text) {
    return String(text || '').split('\n').map(l => {
      const a = tag(l);
      if (a) {
        const i = l.indexOf(':') + 1, head = l.slice(0, i), tm = head.match(TURN), cls = a.good ? 'good' : a.look ? 'look' : 'bad';
        return `${tm ? `<span class="nhltag">${esc(tm[1])}</span>` : ''}<span class="nhlk ${cls}">${esc(tm ? tm[2] : head)}</span>${body(l.slice(i), cls)}`;
      }
      // Un comentario sobre una acción, sin mal ni bien hecho: «[T4] Garchomp · Dragon Claw → Rillaboom — texto».
      const tm = l.match(TURN);
      if (tm && tm[2].includes(SEP)) return `<span class="nhltag">${esc(tm[1])}</span>${body(tm[2], 'plain')}`;
      const m = l.match(RX);
      return m ? `<span class="nhltag">${esc(m[1])}</span>${esc(m[2])}` : esc(l);
    }).join('\n') + '\n';
  }
  /** Envuelve el textarea (una vez) y lo deja pintado. */
  function wrap(ta) {
    if (!ta) return;
    if (!ta.__nhl) {
      const box = document.createElement('div');
      box.className = 'nhl';
      ta.parentNode.insertBefore(box, ta);
      const back = document.createElement('div');
      back.className = 'nhlback';
      back.setAttribute('aria-hidden', 'true');
      box.appendChild(back);
      box.appendChild(ta);
      ta.classList.add('nhlta');
      ta.__nhl = back;
      const copy = () => {
        const cs = getComputedStyle(ta);
        for (const k of ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'tabSize']) back.style[k] = cs[k];
      };
      copy();
      ta.addEventListener('input', () => sync(ta));
      ta.addEventListener('scroll', () => { back.scrollTop = ta.scrollTop; });
      new ResizeObserver(() => { copy(); back.scrollTop = ta.scrollTop; }).observe(ta);
    }
    sync(ta);
  }
  function sync(ta) {
    if (!ta || !ta.__nhl) return;
    ta.__nhl.innerHTML = paint(ta.value);
    ta.__nhl.scrollTop = ta.scrollTop;
  }
  return { wrap, sync, paint };
})();
