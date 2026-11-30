'use strict';
/* Solo a mano: en inglés, recorre las pantallas y lista los textos que se han quedado en español (fuera de lo que escribes tú). */
const FIND = `(() => {
  const ES = /[áéíóúñ¿¡]|\\b(de|del|la|las|los|el|en|con|sin|para|por|que|una|uno|partidas?|sesi[oó]n|equipo|turno|semana|torneo|hoy|ver|tus?|cuando|aún|más)\\b/i;
  const skip = el => el.closest('.nolang, textarea, input, select, webview, .dcontent, script, style, [contenteditable], .hmbg, .hytg, .hmgoal, .sbgoal, .hmwant, .hmbl, .whyl, .hfles, .note.nolang');
  const out = new Set();
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) {
    const t = n.textContent.trim(); if (t.length < 3 || !ES.test(t)) continue;
    const el = n.parentElement; if (!el || skip(el) || !el.offsetParent) continue;
    out.add(t.slice(0, 90));
  }
  for (const el of document.querySelectorAll('[title],[placeholder]')) { if (skip(el)) continue; for (const a of ['title', 'placeholder']) { const t = (el.getAttribute(a) || '').trim(); if (t && ES.test(t)) out.add('@' + a + ': ' + t.slice(0, 90)); } }
  return [...out];
})()`;
module.exports = {
  desc: 'Textos en español que se ven en inglés',
  steps: c => {
    const S = [c.start()];
    const look = (js, tag, wait = 1800) => { S.push(c.J(js, wait)); S.push(c.J(`(() => { const L = ${FIND}; return L.length ? 'ES ${tag} (' + L.length + '): ' + L.join(' ‖ ') : 'OK ${tag}'; })()`, 200)); };
    for (const k of ['hoy', 'semana', 'cal', 'temp', 'torneos']) look(`show('inicio'); Home.state.tab = '${k}'; Home.render(); 1`, `inicio_${k}`);
    look(`show('jugar'); 1`, 'jugar', 3000);
    look(`F.scope = 'all'; show('dash'); 1`, 'dash');
    for (const k of ['games', 'riv', 'team', 'hab']) look(`(() => { const b = document.querySelector('[data-dtab=${k}]'); if (b) b.click(); return 1; })()`, `dash_${k}`);
    for (const v of ['miequipo', 'equipo', 'mu', 'estudio', 'opt', 'doc', 'pc', 'calc', 'ajustes']) look(`show('${v}'); 1`, v, 2500);
    look(`(async () => { const g = groupBo3(M.filter(x => x.me))[0]; if (g) await openSet(g.games.map(x => x.id)); return 1; })()`, 'ventana_set');
    S.push(c.J('closeModal(); 1', 300));
    look(`(async () => { const s = M.filter(x => x.me && x.turns > 4)[0]; if (s) Viewer.open(s.id); return 1; })()`, 'visor', 8000);
    S.push(c.J(`(() => { if (Viewer.isOpen()) Viewer.close(); return 1; })()`, 500));
    return S;
  }
};
