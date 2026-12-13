'use strict';
/*
 * Historial de versiones (0.36.2): junta las notas del README (desde la 0.11.1, las más completas) y los commits de git
 * (de la 0.1 a la 0.11, y la fecha de cada versión) en renderer/changelog.js, que la app enseña en Ajustes.
 * Cada frase se clasifica: add = añadido, chg = cambiado, fix = arreglado, del = quitado.
 *
 *   node tools/changelog.js        (antes de cada commit con versión nueva; npm test avisa si falta)
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const vkey = v => v.split('.').map(Number).concat([0, 0, 0]).slice(0, 3);
const vcmp = (a, b) => { const x = vkey(a), y = vkey(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
const norm = v => vkey(v).join('.');

/** Notas del README: «- **0.36.1**: texto». */
function fromReadme(text) {
  const out = new Map();
  for (const l of String(text).split(/\r?\n/)) {
    const m = l.match(/^- \*\*(\d+\.\d+(?:\.\d+)?)\*\*:\s*(.+)$/);
    if (m && !out.has(norm(m[1]))) out.set(norm(m[1]), { orig: m[1], text: m[2].trim() });
  }
  return out;
}
/** Commits «0.20.1: …» o «Macar Showdown 0.5: …»: texto y fecha (la del primero). */
function fromGit() {
  const out = new Map();
  let log = '';
  try { log = execSync('git log --reverse --format=%ad%x09%s --date=short', { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { return out; }
  for (const l of log.split('\n')) {
    const [date, subj] = l.split('\t');
    const m = (subj || '').match(/^(?:Macar Showdown )?(\d+\.\d+(?:\.\d+)?):\s*(.+)$/);
    if (!m) continue;
    const v = norm(m[1]);
    if (!out.has(v)) out.set(v, { orig: m[1], date, text: m[2].trim() });
    else { const o = out.get(v); if (!o.text.includes(m[2].trim())) o.text += '; ' + m[2].trim(); }
  }
  return out;
}

/** Frases (sin cortar en «p. ej.», «vel.», números ni dentro de paréntesis o comillas). */
function sentences(t) {
  const out = []; let cur = '', depth = 0;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i]; cur += ch;
    if ('(«'.includes(ch)) depth++; else if (')»'.includes(ch)) depth = Math.max(0, depth - 1);
    if (ch === '.' && depth === 0 && t[i + 1] === ' ' && /[A-ZÁÉÍÓÚÑ«¿0-9"]/.test(t[i + 2] || '') && !/\b(p\. ej|ej|vel|mín|máx|aprox|etc|n\.º)\.$/i.test(cur)) { out.push(cur.trim()); cur = ''; }
  }
  if (cur.trim()) out.push(cur.trim());
  return out.filter(Boolean);
}
/** En la frase de una versión antigua, cada parte separada por «,» o «;» es una novedad. */
function parts(t) {
  const out = []; let cur = '', depth = 0;
  for (const ch of t) {
    if ('(«'.includes(ch)) depth++; else if (')»'.includes(ch)) depth = Math.max(0, depth - 1);
    if ((ch === ';' || ch === ',') && depth === 0) { if (cur.trim()) out.push(cur.trim()); cur = ''; } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  // «… y X» al final de la lista se queda junto: las listas cortas se leen bien así.
  return out.length > 1 ? out : [t];
}
function kindOf(s) {
  const t = s.toLowerCase();
  // Arreglos: lo dice al empezar, o algo que fallaba «ya no» pasa (o «antes se salía»).
  if (/^(revisión: vuelve|arreglad|arregla\b|corregid|corrige\b)/.test(t) || /\b(arreglad[oa]s?|corregid[oa]s?)\b/.test(t)) return 'fix';
  if (/\bya no (se )?(pierde|pierden|desaparece|sale|salen|sube|repinta|encoge|congela|cuelga|mueve|mueven|movía|duplica|tapa|corta|cortan)\b|\b(antes )?se (salía|salían|perdía|cortaba|movía|colgaba)\b|\bya no se va\b|pantalla azul|no cargaba|se perdió|congelad/.test(t)) return 'fix';
  // Quitado: «Fuera …» al empezar, «se quitó / se ha quitado», «sin vídeo».
  if (/^(fuera\b|sin vídeo|quitad|se quit)|(^|[:;] )fuera (el|la|los|las)\b|\b(se quitó|se ha quitado|se han quitado|se quitan?\b(?! (solo|con|pulsánd)))|\bsin vídeo\b|eliminad[oa]s?\b/.test(t)) return 'del';
  if (/\bnuev[oa]s?\b/.test(t)) return 'add';
  // Cambiado: lo que ya había y ahora va distinto.
  if (/\b(antes[,:)]? |en vez de |pasa a |pasan a |vuelve |por defecto|se redondean|más (compact|clar|visual|grande|ancho|cómod|rápid|ligero|editable|sencill)|rehech|ya no )/.test(t)) return 'chg';
  return 'add';
}

function build() {
  const R = fromReadme(fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8'));
  const G = fromGit();
  const pkg = norm(require(path.join(ROOT, 'package.json')).version);
  const vs = [...new Set([...R.keys(), ...G.keys()])].sort((a, b) => vcmp(b, a));
  const list = vs.map(v => {
    const text = (R.get(v) || G.get(v)).text;
    const old = !R.has(v);
    const items = [];
    for (const s of sentences(text)) {
      const ps = old ? parts(s) : [s];
      for (const p of ps) items.push({ k: kindOf(p), t: p.replace(/\.$/, '') });
    }
    // El número tal y como se publicó (0.36.1, 0.20.0, y las primeras como «0.5»).
    return { v: (R.get(v) || G.get(v)).orig, date: (G.get(v) || {}).date || (R.get(v) && !G.get(v) && v === [...R.keys()][0] ? new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10) : ''), items };
  });
  if (list.length && vcmp(list[0].v, pkg) !== 0 && !R.has(pkg)) throw new Error(`Falta la versión ${pkg} en el README`);
  return list;
}

function write() {
  const list = build();
  const body = `'use strict';\n/* Generado por tools/changelog.js a partir del README y de git: no editar a mano. */\n/* eslint-disable */\nconst CHANGELOG = ${JSON.stringify(list, null, 0).replace(/\},\{"v"/g, '},\n{"v"')};\nif (typeof module !== 'undefined') module.exports = CHANGELOG;\n`;
  fs.writeFileSync(path.join(ROOT, 'renderer', 'changelog.js'), body);
  return list;
}

if (require.main === module) {
  const L = write();
  const n = k => L.reduce((s, e) => s + e.items.filter(i => i.k === k).length, 0);
  console.log(`${L.length} versiones · ${n('add')} añadido · ${n('chg')} cambiado · ${n('fix')} arreglado · ${n('del')} quitado`);
}
module.exports = { build, fromReadme, sentences, kindOf };
