'use strict';
/*
 * Solo a mano: compara, pantalla a pantalla, el estilo final de cada elemento con style.css y con renderer/style.cssdiff.css
 * (la versión limpia). Si algo cambia, dice cuántos elementos y cuáles. Uso: copiar el CSS nuevo a renderer/style.cssdiff.css
 * y `npm run test:ui -- _cssdiff`.
 */
const PROPS = ['display', 'position', 'top', 'left', 'width', 'height', 'min-width', 'max-width', 'min-height', 'max-height', 'margin', 'padding', 'border', 'border-radius', 'color', 'background-color', 'background-image', 'font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'text-transform', 'text-align', 'white-space', 'overflow', 'opacity', 'visibility', 'z-index', 'gap', 'grid-template-columns', 'grid-column', 'flex', 'flex-direction', 'flex-wrap', 'align-items', 'justify-content', 'box-shadow', 'transform', 'cursor', 'text-overflow', 'order'];
const SNAP = `(() => { const P = ${JSON.stringify(PROPS)}; const out = []; for (const el of document.querySelectorAll('body *')) { if (el.closest('webview')) continue; const cs = getComputedStyle(el); out.push(P.map(p => cs.getPropertyValue(p)).join('|')); } return out; })()`;
const desc = `el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.classList.length ? '.' + [...el.classList].slice(0, 3).join('.') : '')`;
const CMP = tag => `(async () => {
  const a = ${SNAP};
  const old = document.querySelector('link[rel=stylesheet][href*="style.css"]');
  const nw = document.createElement('link'); nw.rel = 'stylesheet'; nw.href = 'style.cssdiff.css';
  await new Promise(r => { nw.onload = r; nw.onerror = r; old.after(nw); });
  old.disabled = true;
  await new Promise(r => setTimeout(r, 300));
  const b = ${SNAP};
  old.disabled = false; nw.remove();
  await new Promise(r => setTimeout(r, 200));
  const els = [...document.querySelectorAll('body *')].filter(el => !el.closest('webview'));
  const P = ${JSON.stringify(PROPS)}, D = ${desc};
  const bad = [];
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) { const x = a[i].split('|'), y = b[i].split('|'); const k = P.findIndex((p, j) => x[j] !== y[j]); bad.push(D(els[i]) + ' ' + P[k] + ': ' + x[k] + ' → ' + y[k]); }
  return bad.length || a.length !== b.length ? 'FALLO ${tag}: ' + bad.length + ' distintos (' + a.length + '/' + b.length + ') · ' + bad.slice(0, 6).join(' ; ') : 'OK ${tag}: ' + a.length + ' elementos iguales';
})()`;
module.exports = {
  desc: 'CSS limpio = CSS de antes (estilo final de cada elemento)',
  steps: c => {
    const S = [c.start()];
    const go = (js, tag, wait = 1500) => { S.push(c.J(js, wait)); S.push(c.A(CMP(tag), 3000)); };
    for (const k of ['hoy', 'semana', 'cal', 'temp', 'torneos']) go(`show('inicio'); Home.state.tab = '${k}'; Home.render(); 1`, `inicio_${k}`);
    go(`show('jugar'); 1`, 'jugar', 3000);
    go(`F.scope = 'all'; show('dash'); 1`, 'dash', 2000);
    for (const k of ['games', 'riv', 'team', 'hab']) go(`(() => { const b = document.querySelector('[data-dtab=${k}]'); if (b) b.click(); return 1; })()`, `dash_${k}`, 2000);
    for (const v of ['miequipo', 'equipo', 'mu', 'estudio', 'opt', 'doc', 'pc', 'calc', 'ajustes']) go(`show('${v}'); 1`, v, 2500);
    go(`(async () => { const g = groupBo3(M.filter(x => x.me))[0]; if (g) await openSet(g.games.map(x => x.id)); return 1; })()`, 'ventana_set', 1500);
    S.push(c.J('closeModal(); 1', 300));
    go(`document.body.classList.add('navmini'); 1`, 'menu_plegado', 500);
    S.push(c.J(`document.body.classList.remove('navmini'); 1`, 300));
    return S;
  }
};
