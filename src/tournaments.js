'use strict';
/*
 * Macar Showdown · torneos (Limitless).
 * Lee los torneos online de la regulación actual (últimos 30 días, 16 jugadores o más) y sus hojas de equipo:
 * - sets de torneo: por Pokémon, los objetos, habilidades, naturalezas y movimientos más llevados;
 * - equipos de torneo: los del top 8 de cada torneo, listos para cargar.
 * Las hojas de equipo no traen puntos (SP): esos salen de Smogon.
 * Se guarda en <datos>/torneos.json y se renueva como mucho cada 12 horas.
 */
const fs = require('fs');
const path = require('path');

const { datesOf } = require('./regs');
const API = 'https://play.limitlesstcg.com/api';
const FORMAT = 'M-D';
const DAYS = 30, MIN_PLAYERS = 16, MAX_TOURS = 30, TOP = 8, REFRESH = 12 * 3600 * 1000;

const toID = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');

async function getJSON(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(30000), headers: { accept: 'application/json' } });
  if (!r.ok) throw new Error(`Limitless respondió ${r.status}`);
  return r.json();
}
async function pool(items, n, fn) {
  const out = [];
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; try { out[k] = await fn(items[k]); } catch (e) { out[k] = null; } } }));
  return out;
}
const pct = (n, tot) => Math.round((n / tot) * 1000) / 10;
/** Limitless escribe algunos nombres de dos formas («Flash Fire», «flash fire»): se suman en la más usada. */
const merge = m => { const g = new Map(); for (const [k, v] of [...m.entries()].sort((a, b) => b[1] - a[1])) { const x = g.get(toID(k)); if (x) x[1] += v; else g.set(toID(k), [k, v]); } return new Map(g.values()); };
const top = (m, n, tot) => [...merge(m).entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => [k, pct(v, tot)]);

/**
 * ¿Es de esta regulación? Limitless no tiene etiqueta para la M-D: los organizadores ponen «CUSTOM» o dejan «M-C». Manda el
 * nombre del torneo si dice una regulación; si no, la fecha, cuando se sabe cuándo empieza la regulación; si no, la etiqueta.
 */
function isReg(t, code, dates = datesOf(code)) {
  const named = [...String(t.name || '').matchAll(/\bM[-/ ]?([A-Z])\b/gi)].map(x => `M-${x[1].toUpperCase()}`).filter(x => /^M-[A-F]$/.test(x));
  if (named.length) return named.includes(code);
  const d = String(t.date || '').slice(0, 10);
  if (dates.from || dates.to) return (!dates.from || d >= dates.from) && (!dates.to || d <= dates.to) && (t.format === code || /^(|CUSTOM|M-[A-Z])$/.test(t.format || ''));
  return t.format === code;
}
/** Solo Champions: la mayoría de equipos lleva una megapiedra (Escarlata y Púrpura no tienen). */
const isStone = it => /ite( [XYZ])?$/i.test(String(it || '')) && !/^eviolite$/i.test(it);
const isChampions = st => { const L = (st || []).filter(p => Array.isArray(p.decklist) && p.decklist.length); return L.length > 0 && L.filter(p => p.decklist.some(d => isStone(d.item))).length >= L.length / 2; };

/** De las hojas de equipo a sets por Pokémon y equipos del top. */
function summarize(tours) {
  const mons = new Map();
  const teams = [];
  let nTeams = 0;
  for (const t of tours) {
    if (!t || !t.standings) continue;
    const ranked = t.standings.filter(p => Array.isArray(p.decklist) && p.decklist.length);
    // Si el torneo no tiene puestos, se ordena por récord.
    ranked.sort((a, b) => (a.placing || 999) - (b.placing || 999) || ((b.record || {}).wins || 0) - ((a.record || {}).wins || 0));
    ranked.forEach((p, idx) => {
      nTeams++;
      for (const d of p.decklist) {
        const id = toID(d.id || d.name);
        if (!id) continue;
        if (!mons.has(id)) mons.set(id, { id, name: d.name, n: 0, items: new Map(), abilities: new Map(), natures: new Map(), moves: new Map(), mates: new Map() });
        const x = mons.get(id);
        x.n++;
        if (d.item) x.items.set(d.item, (x.items.get(d.item) || 0) + 1);
        if (d.ability) x.abilities.set(d.ability, (x.abilities.get(d.ability) || 0) + 1);
        if (d.nature) x.natures.set(d.nature, (x.natures.get(d.nature) || 0) + 1);
        for (const mv of d.attacks || []) x.moves.set(mv, (x.moves.get(mv) || 0) + 1);
        for (const o of p.decklist) if (o !== d) { const k = toID(o.id || o.name); x.mates.set(k, (x.mates.get(k) || 0) + 1); }
      }
      const place = p.placing || idx + 1;
      if (place <= TOP) {
        teams.push({
          tour: t.name, tourId: t.id, date: t.date, players: t.players, place, player: p.name, country: p.country || '',
          record: p.record || null,
          team: p.decklist.map(d => ({ id: toID(d.id || d.name), name: d.name, item: d.item || '', ability: d.ability || '', nature: d.nature || '', moves: (d.attacks || []).slice(0, 4) }))
        });
      }
    });
  }
  const sets = {};
  for (const x of mons.values()) {
    sets[x.id] = {
      name: x.name, n: x.n, usage: pct(x.n, nTeams || 1),
      items: top(x.items, 5, x.n), abilities: top(x.abilities, 3, x.n), natures: top(x.natures, 4, x.n), moves: top(x.moves, 10, x.n), mates: top(x.mates, 6, x.n)
    };
  }
  teams.sort((a, b) => new Date(b.date) - new Date(a.date) || a.place - b.place);
  return { sets, teams: teams.slice(0, 400), nTeams };
}

class Tournaments {
  /** code: el código de Limitless de la regulación elegida en Ajustes (p. ej. 'M-C'). */
  constructor(dir, code = () => FORMAT) { this.file = path.join(dir, 'torneos.json'); this.code = code; this.mem = null; this.pending = null; }
  read() {
    if (this.mem) return this.mem;
    try { this.mem = JSON.parse(fs.readFileSync(this.file, 'utf8')); } catch (e) { this.mem = null; }
    return this.mem;
  }
  async download() {
    const FORMAT = this.code();
    if (!FORMAT) throw new Error('Pon el código de Limitless de tu regulación en Ajustes');
    const since = Date.now() - DAYS * 86400000, list = [];
    for (let page = 1; page <= 6; page++) {
      const L = await getJSON(`${API}/tournaments?game=VGC&limit=100&page=${page}`);
      if (!Array.isArray(L) || !L.length) break;
      list.push(...L);
      if (new Date(L[L.length - 1].date).getTime() < since) break;
    }
    const chosen = list
      .filter(t => isReg(t, FORMAT) && (t.players || 0) >= MIN_PLAYERS && new Date(t.date).getTime() >= since && new Date(t.date).getTime() <= Date.now())
      .sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, MAX_TOURS);
    const full = await pool(chosen, 4, async t => ({ ...t, standings: await getJSON(`${API}/tournaments/${t.id}/standings`) }));
    const good = full.filter(t => t && isChampions(t.standings));
    const s = summarize(good);
    const out = { format: FORMAT, v: 2, checked: Date.now(), tours: good.length, days: DAYS, ...s };
    fs.writeFileSync(this.file, JSON.stringify(out));
    this.mem = out;
    return out;
  }
  async get(force) {
    const r = this.read(), c = r && r.format === this.code() && r.v === 2 ? r : null; // los de otra regulación no sirven
    if (c && !force && Date.now() - (c.checked || 0) < REFRESH) return c;
    if (!this.pending) this.pending = this.download().finally(() => { this.pending = null; });
    try { return await this.pending; } catch (e) { if (c) return c; throw e; }
  }
}

module.exports = { Tournaments, summarize, isReg, isChampions };
