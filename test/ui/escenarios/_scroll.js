'use strict';
/*
 * Saltos de desplazamiento (a mano: `npm run test:ui -- _scroll`). En cada pantalla baja hasta cada botón, lo pulsa y
 * mira si la página se ha ido arriba sola. No pulsa lo que abre diálogos del sistema, sube cosas o sale de la app; los
 * confirm() dicen que no. Lo que salta sale como FALLO con el botón y de dónde a dónde fue.
 */
const PROBE = `window.__probe = async (label, max = 70) => {
  window.confirm = () => false; window.alert = () => {};
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const vis = () => document.querySelector('.view.on');
  const v0 = vis(); if (!v0) return 'OK ' + label + ': sin vista';
  const skip = /ver solo las partidas|only matches against|pdf|export|import|copia|backup|carpeta|pokepaste|subir|descarg|abrir en|otra ventana|buscar partida|tutorial|recorrido|restaurar|extensi|instalar|actualiz|showdown|excel|borrar todo|cerrar sesión|terminar|empezar|jugar con|ctrl/i;
  const cand = () => [...v0.querySelectorAll('button, [role=button], summary, label.chip, .chip[data-v], a[href]')].filter(e => e.offsetParent && !e.disabled && !e.closest('#modal, webview, #sd') && !skip.test((e.textContent || '') + ' ' + (e.title || '')));
  const desc = e => (e.tagName.toLowerCase() + ' «' + (e.textContent || e.title || '').trim().replace(/\\s+/g, ' ').slice(0, 30) + '» ' + [...e.attributes].filter(a => a.name.startsWith('data-')).map(a => a.name + '=' + a.value).join(' ').slice(0, 60)).trim();
  const out = [], seen = new Set(); let tried = 0, noSc = 0, low0 = 0;
  const total = Math.min(cand().length, max);
  for (let i = 0; i < total; i++) {
    if (vis() !== v0) break;
    const el = cand()[i]; if (!el) break;
    const d = desc(el); if (seen.has(d)) continue; seen.add(d);
    let sc = el.parentElement; while (sc && sc !== document.body && !(sc.scrollHeight > sc.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement;
    if (!sc || sc === document.body) { noSc++; continue; }
    el.scrollIntoView({ block: 'center' }); await sleep(60);
    const st = sc.scrollTop; if (st < 200) { low0++; continue; }
    el.click(); tried++;
    await sleep(700);
    const m = document.querySelector('#modal:not(.hide)');
    const st1 = sc.scrollTop, maxTop = sc.scrollHeight - sc.clientHeight;
    if (m) { const c = document.querySelector('#mClose'); if (c) c.click(); else closeModal(); await sleep(500); }
    const st2 = sc.scrollTop;
    if (vis() !== v0) { out.push('[navega] ' + d); show(v0.id.slice(2)); await sleep(1200); continue; }
    const low = Math.min(st1, st2);
    if (st - low > 150) out.push((low >= maxTop - 4 ? '[encoge] ' : '') + (sc !== v0 ? '{' + (sc.id || sc.className).toString().slice(0, 20) + '} ' : '') + d + ' ' + st + '→' + st1 + (m ? '→' + st2 + ' (ventana)' : ''));
  }
  // [navega] (te lleva a otra pantalla) y [encoge] (la página se acorta) son lo esperado: se apuntan, no fallan.
  const bad = out.filter(x => !/^\[(navega|encoge)\]/.test(x));
  return (bad.length ? 'FALLO ' : 'OK ') + label + ' (' + tried + ' pulsados, ' + total + ' botones, ' + noSc + ' sin desplazar, ' + low0 + ' arriba; vista ' + v0.scrollHeight + '/' + v0.clientHeight + ')' + (out.length ? ': ' + out.join(' | ') : '');
};
window.__refresh = async label => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const v0 = document.querySelector('.view.on'); if (!v0) return 'OK ' + label;
  const scs = [v0, ...v0.querySelectorAll('*')].filter(x => x.scrollHeight > x.clientHeight + 300 && /auto|scroll/.test(getComputedStyle(x).overflowY));
  if (!scs.length) return 'OK ' + label + ' (no se desplaza)';
  const res = [];
  for (const how of ['foco', 'otra ventana', 'cambio']) {
    const st = scs.map(x => { x.scrollTop = Math.round((x.scrollHeight - x.clientHeight) * 0.6); return x.scrollTop; });
    const min = st.slice(); const on = scs.map((x, i) => { const h = () => { min[i] = Math.min(min[i], x.scrollTop); }; x.addEventListener('scroll', h); return h; });
    holdScroll();
    if (how === 'foco') { DB.clear(); Calc.reloadTeams(); if (VIEWS[VIEW]) VIEWS[VIEW](); load(); }
    else if (how === 'otra ventana') { DB.drop('pc'); if (VIEWS[VIEW]) VIEWS[VIEW](); load(); }
    else { load(); }
    await sleep(2500);
    scs.forEach((x, i) => { x.removeEventListener('scroll', on[i]); const now = x.scrollTop; if (st[i] - Math.min(now, min[i]) > 100) res.push(how + ' {' + (x.id || String(x.className).slice(0, 20)) + '} ' + st[i] + '→' + min[i] + '→' + now); });
  }
  return (res.length ? 'FALLO repintar ' : 'OK repintar ') + label + (res.length ? ': ' + res.join(' | ') : '');
}; 1`;
const at = (c, label, js, wait = 2500) => [c.J(js, wait), c.A(`window.__refresh(${JSON.stringify(label)})`, 300), c.J(js, wait), c.A(`window.__probe(${JSON.stringify(label)})`, 300)];
module.exports = {
  desc: 'Saltos de desplazamiento al pulsar',
  steps: c => [
    c.start(),
    c.J(PROBE, 200),
    ...['hoy', 'semana', 'cal', 'temp', 'torneos'].flatMap(k => at(c, `inicio ${k}`, `show('inicio'); Home.state.tab = '${k}'; Home.render(); 1`)),
    ...at(c, 'jugar', `show('jugar'); 1`, 4000),
    ...['res', 'games', 'riv', 'team', 'hab'].flatMap(k => at(c, `dash ${k}`, `F.scope = 'all'; show('dash'); setTimeout(() => { const b = document.querySelector('[data-dtab=${k}]'); if (b) b.click(); }, 800); 1`, 3000)),
    ...['equipo', 'mu', 'estudio', 'opt', 'doc'].flatMap(v => at(c, `equipo ${v}`, `show('${v}'); 1`, 3000)),
    ...at(c, 'pc', `show('pc'); 1`),
    ...at(c, 'pc teambox', `show('pc'); setTimeout(() => { const b = document.querySelector('[data-ptab=teams]'); if (b) b.click(); }, 800); 1`),
    ...at(c, 'calc', `show('calc'); 1`, 3000),
    ...at(c, 'calc multi', `show('calc'); setTimeout(() => { const b = document.querySelector('#calcPage [data-ctab=multi]'); if (b) b.click(); }, 800); 1`, 3000),
    ...at(c, 'ajustes', `show('ajustes'); 1`)
  ]
};
