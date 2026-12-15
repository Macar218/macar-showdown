module.exports = `(function(tag){
  const W = innerWidth, H = innerHeight, out = [], seen = new Set();
  const add = s => { if (!seen.has(s)) { seen.add(s); out.push(s); } };
  const de = document.documentElement;
  if (de.scrollWidth > W + 1) add('PAGINA ' + de.scrollWidth + '>' + W); if (de.scrollTop || document.body.scrollTop) add('DESPLAZADA ' + (de.scrollTop || document.body.scrollTop)); const sd=document.querySelector('.side'); if (sd && sd.scrollHeight > sd.clientHeight + 2 && innerHeight >= 690) add('MENU_ALTO ' + sd.scrollHeight + '>' + sd.clientHeight);
  const desc = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.classList.length ? '.' + [...el.classList].slice(0, 2).join('.') : '');
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('webview, svg, #rvCalcHold')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.left >= W || r.top >= H + 4000) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    const ox = cs.overflowX, extra = el.scrollWidth - el.clientWidth;
    if (extra > 3 && el.clientWidth > 0) {
      if ((ox === 'auto' || ox === 'scroll') && !el.matches('.rvstrip, .dsheetwrap, .rvturns')) add('HSCROLL ' + desc(el) + ' +' + extra);
      else if ((ox === 'hidden' || ox === 'clip') && cs.textOverflow !== 'ellipsis') add('CORTA ' + desc(el) + ' +' + extra);
      else if (ox === 'visible' && (el.tagName === 'BUTTON' || el.tagName === 'LABEL' || el.tagName === 'TD' || el.tagName === 'TH')) add('DESBORDA ' + desc(el) + ' "' + el.innerText.slice(0, 25).replace(/\s+/g, ' ') + '" +' + extra);
    }
    if (r.right > W + 2 && r.left < W && cs.position === 'fixed') add('FUERA ' + desc(el));
    // Algo que tapa toda la ventana sin ser una ventana de la app (en la 0.32 una etiqueta con la clase del tutorial lo tapaba todo).
    if (cs.position === 'fixed' && r.width >= W - 4 && r.height >= H - 4 && !el.matches('#modal, #modal *, body > .tour, #rvWrap, #rvWrap *, .toast, .toast *')) add('TAPA ' + desc(el));
  }
  return tag + ' ' + W + 'x' + H + (out.length ? ' · ' + out.slice(0, 16).join(' | ') : ' · OK');
})`;
