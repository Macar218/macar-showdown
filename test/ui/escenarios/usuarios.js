'use strict';
/* 0.36.5: Dashboard por usuario de Showdown (por defecto el tuyo de ahora o el de tu última partida) y BSS con su nombre. */
module.exports = {
  desc: 'Dashboard por usuario y BSS (0.36.5)',
  steps: c => [
    c.start(''),
    c.J(`(() => { const b = M.filter(s => s.me && s.result).sort((a, b) => (b.endedAt || 0) - (a.endedAt || 0)); if (!b.length) return 'sin partidas';
      const o = b[b.length - 1]; const x = JSON.parse(JSON.stringify(o)); x.id = 'fakeuser-1'; x.endedAt = (o.endedAt || Date.now()) - 864e5; x[x.me].name = 'Otra Cuenta';
      const y = JSON.parse(JSON.stringify(o)); y.id = 'fakebss-1'; y.formatId = 'gen9championsbssregmd'; y.endedAt = x.endedAt;
      M.push(x, y); window.__last = Stats.userOf(b[0]); F.user = null; F.reg = P.regCur(); show('dash'); return 1; })()`, 1500),
    c.A(`(() => { const s = document.querySelector('#v-dash .dusersel'); if (!s) return 'FALLO sin selector de usuario'; const o = [...s.options].map(x => x.value); return F.user === window.__last && o[0] === 'all' && o.includes('otracuenta') ? 'OK usuario por defecto ' + F.user + ' · ' + o.length + ' opciones' : 'FALLO ' + F.user + ' / ' + o.join(','); })()`),
    c.A(`(() => { const s = document.querySelector('#v-dash .dregsel'); const t = [...s.options].map(x => x.textContent); const md = t.filter(x => /M-D/.test(x)); return md.length === 2 && md.some(x => /^BSS /.test(x)) && md.some(x => !/BSS/.test(x)) ? 'OK ' + md.join(' | ') : 'FALLO ' + t.join(' | '); })()`),
    c.C('dash_usuario'),
    c.J(`(() => { const s = document.querySelector('#v-dash .dusersel'); s.value = 'otracuenta'; s.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`, 1000),
    c.A(`(() => { const ids = scopeIds(); return ids && ids.has('fakeuser-1') && [...ids].every(id => Stats.userOf(M.find(m => m.id === id)) === 'otracuenta') ? 'OK solo esa cuenta (' + ids.size + ')' : 'FALLO ' + (ids ? [...ids].join(',') : 'null'); })()`),
    c.J(`(() => { const s = document.querySelector('#v-dash .dusersel'); s.value = 'all'; s.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`, 1000),
    c.A(`(() => { const ids = scopeIds(); return ids && ids.has('fakeuser-1') && [...ids].some(id => Stats.userOf(M.find(m => m.id === id)) !== 'otracuenta') ? 'OK todos tus usuarios' : 'FALLO todos'; })()`),
    c.C('dash_todos'),
    c.J(`(() => { M = M.filter(s => !/^fake/.test(s.id)); F.user = null; render(); return 1; })()`, 500),
  ],
};
