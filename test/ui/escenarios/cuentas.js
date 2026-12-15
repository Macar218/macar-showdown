'use strict';
/* 0.36.11: lista de usuarios de Showdown, uno activo, y el Dashboard con él. */
const W = 'await new Promise(r => setTimeout(r, 900))';
// Una segunda cuenta: 3 partidas tuyas copiadas con otro nombre, que siguen ahí cada vez que se relee la lista.
const DOS = `(async () => { const put = () => { if (M.some(s => /^fake/.test(s.id))) return; const b = M.filter(s => s.me && s.result).slice(0, 3); M = M.concat(b.map((o, i) => { const x = JSON.parse(JSON.stringify(o)); x.id = 'fake-' + i; x.endedAt = (o.endedAt || Date.now()) - 864e5; x[x.me].name = 'Otra Cuenta'; return x; })); }; const o = load; load = async () => { await o(); put(); render(false); }; await load(); return 1; })()`;
module.exports = {
  desc: 'Tus usuarios de Showdown: lista y activo',
  steps: c => [
    c.start(''),
    c.A(`(async () => { show('dash'); ${W}; const L = Users.list(); if (L.length !== 1) return 'OK ya hay varias'; return Users.active() === L[0].id && F.user !== 'all' ? 'OK una sola cuenta: activa' : 'FALLO una sola: ' + Users.active(); })()`),
    c.J(DOS, 800),
    c.J(`(() => { show('ajustes'); return 1; })()`, 1500),
    c.A(`(() => { const L = Users.list(), n = document.querySelectorAll('#v-ajustes .usrow').length, act = document.querySelectorAll('#v-ajustes .usrow.on').length; const t = L.reduce((a, u) => a + u.n, 0); return L.length >= 2 && n === L.length + 1 && act === 1 && t === M.filter(s => s.me).length ? 'OK lista: ' + L.length + ' usuarios, ' + t + ' partidas' : 'FALLO lista ' + L.length + ' ' + n + ' ' + act + ' ' + t; })()`),
    c.C('ajustes'),
    c.A(`(async () => { const f = document.querySelector('#v-ajustes .usadd'); f.querySelector('input').value = 'Cuenta Nueva, toto110'; f.requestSubmit(); ${W}; ${W}; const u = Users.list().find(x => x.id === 'cuentanueva'), s = await api.settings(); return u && u.saved && !u.n && /Cuenta Nueva/.test(s.showdownName) && s.showdownName.toLowerCase().split('toto110').length === 2 ? 'OK añadido sin repetir' : 'FALLO añadir: ' + s.showdownName; })()`),
    // Activo el segundo: el Dashboard se abre con él, también al recargar la app.
    c.A(`(async () => { const L = Users.list().filter(x => x.n), k = L[1].id; document.querySelector('#v-ajustes [data-usact="' + k + '"]').click(); ${W}; ${W}; F.reg = 'all'; show('dash'); ${W}; const s = document.querySelector('.dusersel'), ids = scopeIds(); return F.user === k && s.value === k && /✓/.test(s.selectedOptions[0].textContent) && ids.size === L[1].n && Stats.toID(Users.nameOf(F.user)) === k ? 'OK activo: ' + ids.size + ' partidas' : 'FALLO activo ' + F.user + ' ' + (ids && ids.size); })()`),
    c.C('dash_activo'),
    c.J(`location.reload(); 1`, 8000),
    c.J(DOS, 800),
    c.A(`(async () => { F.reg = 'all'; F.user = null; show('dash'); ${W}; const L = Users.list().filter(x => x.n); return F.user === L[1].id && Users.active() === L[1].id ? 'OK se recuerda' : 'FALLO al recargar: ' + F.user; })()`),
    // Mirar otro un momento no cambia el activo.
    c.A(`(async () => { const s = document.querySelector('.dusersel'), L = Users.list().filter(x => x.n); s.value = L[0].id; s.dispatchEvent(new Event('change', { bubbles: true })); ${W}; return scopeIds().size === L[0].n && Users.active() === L[1].id ? 'OK mirar otro' : 'FALLO mirar otro'; })()`),
    c.J(`(() => { document.querySelector('#v-dash [data-usopen]').click(); return 1; })()`, 600),
    c.C('ventana'),
    c.A(`(async () => { document.querySelector('#modalBox [data-usact="all"]').click(); ${W}; ${W}; const ok = document.querySelector('#modalBox .usrow.on [data-usact="all"]'); document.querySelector('#mClose').click(); ${W}; return ok && F.user === 'all' && scopeIds() === null && document.querySelector('.dusersel').value === 'all' ? 'OK todos' : 'FALLO todos ' + F.user; })()`),
    c.C('dash_todos'),
    // Usuario activo sin partidas, quitarlo y quitar uno con partidas tuyas.
    c.A(`(async () => { await Users.setActive('cuentanueva'); const a = F.user, n = scopeIds().size; await Users.remove('cuentanueva'); return a === 'cuentanueva' && n === 0 && F.user !== 'cuentanueva' && !Users.list().some(u => u.id === 'cuentanueva') ? 'OK quitar el activo: pasa a ' + F.user : 'FALLO quitar ' + a + ' ' + n + ' ' + F.user; })()`),
    c.A(`(async () => { const n = M.filter(s => s.me).length; for (const u of Users.list().filter(x => x.saved)) await Users.remove(u.id); const r = M.filter(s => s.me).length; return r === n ? 'OK las partidas capturadas siguen siendo tuyas' : 'FALLO ' + n + ' → ' + r; })()`)
  ]
};
