'use strict';
/*
 * Quita de un CSS las declaraciones que nunca se aplican: las que más abajo, en el mismo contexto (fuera de @media o en
 * un @media con la misma condición) y con el mismo selector exacto, vuelven a fijar la misma propiedad (con la misma o
 * más importancia). Solo entre reglas distintas (dentro de una regla no toca nada). Borra las reglas que se quedan vacías.
 * Uso: node cssdedupe.js entrada.css salida.css
 */
const fs = require('fs');
const [, , inp, out] = process.argv;
const src = fs.readFileSync(inp, 'utf8');

// Lector con posiciones: comentarios, reglas y bloques @.
let i = 0;
const rules = []; // {ctx, sel, start, end, decls:[{prop, imp, start, end}]}
function skipWs() { while (i < src.length) { if (/\s/.test(src[i])) i++; else if (src.startsWith('/*', i)) { const j = src.indexOf('*/', i + 2); i = j < 0 ? src.length : j + 2; } else break; } }
function readUntil(chars) { // hasta un carácter de chars fuera de comillas, paréntesis y comentarios
  let depth = 0, q = '';
  while (i < src.length) {
    const c = src[i];
    if (q) { if (c === '\\') { i += 2; continue; } if (c === q) q = ''; i++; continue; }
    if (src.startsWith('/*', i)) { const j = src.indexOf('*/', i + 2); i = j < 0 ? src.length : j + 2; continue; }
    if (c === '"' || c === "'") { q = c; i++; continue; }
    if (c === '(') depth++; else if (c === ')') depth--;
    if (!depth && chars.includes(c)) return c;
    i++;
  }
  return '';
}
function skipBlock() { // i en '{': salta hasta su '}'
  let depth = 0;
  while (i < src.length) {
    const c = readUntil('{}');
    if (c === '{') depth++; else if (c === '}') { depth--; if (!depth) { i++; return; } }
    i++;
  }
}
function parseRule(ctx) {
  const start = i;
  readUntil('{');
  const sel = src.slice(start, i).replace(/\/\*[\s\S]*?\*\//g, '').trim().replace(/\s+/g, ' ');
  i++; // {
  const decls = [];
  for (;;) {
    skipWs();
    if (src[i] === '}') { i++; break; }
    const ds = i;
    const c = readUntil(';}');
    const text = src.slice(ds, i);
    const colon = text.indexOf(':');
    if (colon > 0) {
      const prop = text.slice(0, colon).trim().toLowerCase();
      const imp = /!\s*important\s*$/i.test(text.trim());
      decls.push({ prop, imp, start: ds, end: c === ';' ? i + 1 : i, last: c !== ';' });
    }
    if (c === ';') i++;
    else if (c === '}') { i++; break; } else break;
  }
  rules.push({ ctx, sel, start, end: i, decls });
}
function parseBlock(ctx, stopAtBrace) {
  for (;;) {
    skipWs();
    if (i >= src.length) return;
    if (src[i] === '}') { if (stopAtBrace) { i++; return; } i++; continue; }
    if (src[i] === '@') {
      const s = i;
      const c = readUntil('{;');
      const head = src.slice(s, i).trim().replace(/\s+/g, ' ');
      if (c === ';') { i++; continue; }
      if (/^@(media|supports)\b/.test(head)) { i++; parseBlock(`${ctx}|${head}`, true); continue; }
      skipBlock(); continue; // @keyframes, @font-face…: tal cual
    }
    parseRule(ctx);
  }
}
parseBlock('', false);

// De abajo arriba: lo que ya se ha visto más abajo en el mismo contexto y selector.
const seen = new Map(); // ctx \u0000 sel \u0000 prop -> importancia de la de más abajo
const kill = new Set();
for (let r = rules.length - 1; r >= 0; r--) {
  const R = rules[r];
  if (!R.sel || /[{}]/.test(R.sel)) continue;
  const local = new Map();
  for (const d of R.decls) local.set(d.prop, d); // dentro de la regla, solo cuenta la última
  for (const d of R.decls) {
    const k = `${R.ctx}\u0000${R.sel}\u0000${d.prop}`;
    if (seen.has(k) && (seen.get(k) || !d.imp)) kill.add(d);
  }
  for (const [prop, d] of local) { const k = `${R.ctx}\u0000${R.sel}\u0000${prop}`; if (!seen.has(k) || d.imp) seen.set(k, seen.get(k) || d.imp); }
}

// Quitar (de atrás adelante para no mover posiciones).
const cuts = [];
let nDecl = 0, nRule = 0;
for (const R of rules) {
  const dead = R.decls.filter(d => kill.has(d));
  if (!dead.length) continue;
  if (dead.length === R.decls.length) { // regla entera: con su salto de línea si ocupa la línea
    let s = R.start, e = R.end;
    while (s > 0 && (src[s - 1] === ' ' || src[s - 1] === '\t')) s--;
    if (src[e] === '\r') e++;
    if (src[e] === '\n' && (s === 0 || src[s - 1] === '\n')) e++;
    cuts.push([s, e]); nRule++; nDecl += dead.length; continue;
  }
  for (const d of dead) {
    let s = d.start, e = d.end;
    if (d.last) { // la última sin «;»: quitar el «;» de antes
      let p = s - 1; while (p > R.start && /\s/.test(src[p])) p--;
      if (src[p] === ';') s = p;
    }
    cuts.push([s, e]); nDecl++;
  }
}
// Juntar los cortes que se tocan o se solapan (dos declaraciones seguidas comparten su «;»).
cuts.sort((a, b) => a[0] - b[0]);
const merged = [];
for (const c of cuts) { const l = merged[merged.length - 1]; if (l && c[0] <= l[1]) l[1] = Math.max(l[1], c[1]); else merged.push([c[0], c[1]]); }
cuts.length = 0; cuts.push(...merged.reverse());
let res = src;
for (const [s, e] of cuts) res = res.slice(0, s) + res.slice(e);
fs.writeFileSync(out, res);
console.log(JSON.stringify({ rules: rules.length, declsRemoved: nDecl, rulesRemoved: nRule, before: src.length, after: res.length, linesBefore: src.split('\n').length, linesAfter: res.split('\n').length }));
