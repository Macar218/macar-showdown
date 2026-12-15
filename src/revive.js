'use strict';
/*
 * Macar Showdown · páginas que se cierran de golpe (0.36.12).
 * Si el proceso de una página (Showdown, la Macar Dex, el visor o la propia app) se cae, se queda en gris para siempre.
 * Se vuelve a cargar sola y el motivo queda en <userData>/fallos.json (los 40 últimos). Si se cae más de 3 veces en
 * 5 minutos, ya no se insiste: queda el aviso y el botón ⟳ de Jugar.
 */
const fs = require('fs');
const MAX = 3, WINDOW = 5 * 60 * 1000;

/** ¿Se vuelve a cargar? `times` = cuándo se ha recargado ya; devuelve la espera en ms, o null si ya basta. */
function nextTry(times, now) {
  const n = times.filter(t => now - t < WINDOW).length;
  return n >= MAX ? null : [300, 2000, 6000][n];
}
function record(file, x) {
  let l = [];
  try { const j = JSON.parse(fs.readFileSync(file, 'utf8')); if (Array.isArray(j)) l = j; } catch (e) { /* el primero */ }
  l.push(x);
  try { fs.writeFileSync(file, JSON.stringify(l.slice(-40), null, 1)); } catch (e) { /* sin registro */ }
}
/** file = registro; info = datos para apuntar (versión, memoria); onState(contents, 'down' | 'stop'). */
function watch(contents, { name, file, info = () => ({}), onState = () => {} }) {
  const times = [];
  contents.on('render-process-gone', (_e, d) => {
    if (d.reason === 'clean-exit') return;
    const now = Date.now(), wait = nextTry(times, now);
    record(file, { at: new Date(now).toISOString(), page: name, reason: d.reason, code: d.exitCode, retry: wait != null, ...info() });
    onState(contents, wait == null ? 'stop' : 'down');
    if (wait == null) return;
    times.push(now);
    setTimeout(() => { if (!contents.isDestroyed()) contents.reload(); }, wait);
  });
}
module.exports = { watch, nextTry, record };
