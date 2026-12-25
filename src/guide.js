'use strict';
/*
 * Macar Showdown · guía de matchups de una hoja de Google Sheets (1.0.1).
 * Lee la pestaña del enlace como CSV y busca los bloques «PLAN 1 / GAMEPLAN NOTES / PLAN 2…»: el nombre del rival y su
 * Pokepaste a la izquierda, dos filas de Pokémon por plan (leads y los de atrás) y las notas al lado de cada plan.
 * La hoja es solo texto: nada de lo que diga se ejecuta.
 */
const MAX = 5 * 1024 * 1024;

/** Texto CSV → filas de celdas (comillas, comas y saltos de línea dentro de una celda). */
function csv(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  const s = String(text || '').replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch !== '"') cell += ch;
      else if (s[i + 1] === '"') { cell += '"'; i++; } else q = false;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; } else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (ch !== '\r') cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

const PASTE = /https?:\/\/(?:www\.)?pokepast\.es\/[a-z0-9]+/i;
const PLAN = /^plan\s*([1-9a-e])\b/i;
const planNo = c => { const m = String(c || '').trim().match(PLAN); return m ? (/\d/.test(m[1]) ? +m[1] : m[1].toLowerCase().charCodeAt(0) - 96) : 0; };
/** Una nota sin las líneas vacías ni los guiones sueltos de la plantilla. */
const clean = t => String(t || '').split(/\r?\n/).map(x => x.trim()).filter(x => x.replace(/^[-•*·\s]+/, '')).join('\n');

/** Filas → { paste (el de tu equipo, encima de los bloques), rows: [{ name, paste, plans: [{ mons: [4], note }], replays }] }. */
function parse(R) {
  const heads = [];
  R.forEach((r, i) => { if (r.some(c => planNo(c) === 1)) heads.push(i); });
  const out = { paste: '', rows: [] };
  for (let i = 0; i < (heads.length ? heads[0] : 0) && !out.paste; i++) for (const c of R[i]) { const m = String(c).match(PASTE); if (m) { out.paste = m[0]; break; } }
  heads.forEach((h, n) => {
    const head = R[h], end = Math.min(n + 1 < heads.length ? heads[n + 1] : R.length, h + 12);
    const cols = head.map((c, i) => ({ i, p: planNo(c) })).filter(x => x.p).sort((a, b) => a.i - b.i);
    const c0 = cols[0].i, body = R.slice(h + 1, end), cell = (r, i) => String(r[i] == null ? '' : r[i]).trim();
    const rep = head.findIndex(c => /^\s*replays?\s*$/i.test(c)), last = rep > c0 ? rep : Math.max(...R.slice(h, end).map(r => r.length));
    const row = { name: '', paste: '', plans: [], replays: [] };
    for (const r of [head, ...body]) for (let i = 0; i < c0; i++) {
      const c = cell(r, i), m = c.match(PASTE);
      if (m) { if (!row.paste) row.paste = m[0]; } else if (c && !row.name && r !== head) row.name = c.replace(/\s+/g, ' ').slice(0, 80);
    }
    cols.forEach((x, k) => {
      const stop = k + 1 < cols.length ? cols[k + 1].i : last;
      let nc = -1;
      for (let i = x.i + 1; i < stop; i++) if (/plan|note|nota/i.test(cell(head, i))) { nc = i; break; }
      const monEnd = nc > 0 ? nc : Math.min(stop, x.i + 2);
      const L = body.map(r => { const a = []; for (let i = x.i; i < monEnd; i++) if (cell(r, i)) a.push(cell(r, i).slice(0, 40)); return a.slice(0, 2); }).filter(a => a.length).slice(0, 2);
      const mons = [0, 1].flatMap(j => [(L[j] || [])[0] || '', (L[j] || [])[1] || '']);
      const note = nc > 0 ? clean(body.map(r => r.slice(nc, stop).join('\n')).join('\n')) : '';
      row.plans.push({ mons, note });
    });
    if (rep >= 0) for (const r of body) for (const c of r.slice(rep)) for (const m of String(c).matchAll(/https?:\/\/\S+/g)) row.replays.push(m[0]);
    if (row.name || row.paste || row.plans.some(p => p.note || p.mons.some(Boolean))) out.rows.push(row);
  });
  return out;
}

/** El enlace de una hoja → la dirección de su CSV (la pestaña del enlace), o null si no es de Google Sheets. */
function csvUrl(url) {
  let u;
  try { u = new URL(String(url).trim()); } catch (e) { return null; }
  if (u.protocol !== 'https:' || u.hostname !== 'docs.google.com') return null;
  const m = u.pathname.match(/^\/spreadsheets\/(?:u\/\d+\/)?d\/([A-Za-z0-9_-]{20,})/);
  if (!m || m[1] === 'e') return null;
  const g = (u.hash + '&' + u.search).match(/gid=(\d+)/);
  return `https://docs.google.com/spreadsheets/d/${m[1]}/export?format=csv${g ? `&gid=${g[1]}` : ''}`;
}

/** Baja y lee la guía. `why` = priv (hace falta permiso), url, none (sin matchups en esa pestaña), big o el error. */
async function load(url, get = fetch) {
  const u = csvUrl(url);
  if (!u) return { ok: false, why: 'url' };
  try {
    const r = await get(u, { signal: AbortSignal.timeout(30000), credentials: 'omit' });
    const type = String(r.headers.get('content-type') || '');
    if (r.status === 401 || r.status === 403 || (r.ok && !/csv/i.test(type))) return { ok: false, why: 'priv' };
    if (!r.ok) return { ok: false, why: `Google Sheets: ${r.status}` };
    const text = await r.text();
    if (text.length > MAX) return { ok: false, why: 'big' };
    const g = parse(csv(text));
    return g.rows.length ? { ok: true, ...g } : { ok: false, why: 'none' };
  } catch (e) { return { ok: false, why: e.message }; }
}

module.exports = { csv, parse, csvUrl, load };
