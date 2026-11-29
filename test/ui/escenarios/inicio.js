'use strict';
/* Inicio: sin datos, con una sesión abierta, la Semana (nota, mínimo y cómo fue), Calendario, Temporada, cerrar la sesión y la otra ventana. */
module.exports = {
  desc: 'Inicio de punta a punta',
  steps: c => [
    c.start("localStorage.removeItem('msHomeTab');"),
    // 1) Sin nada: ni sesiones, ni plan, ni partidas.
    c.J(`(async () => { await Sess.open(''); await DB.set('sesiones', []); await DB.set('plan', {}); M.splice(0); await Home.bar(); return 1; })()`, 1500),
    ...['hoy', 'semana', 'cal', 'temp', 'torneos'].flatMap(k => [c.J(`Home.state.tab = '${k}'; show('inicio'); Home.render(); 1`, 1500), c.C(`vacio_${k}`)]),
    // 2) Con datos: una sesión cerrada ayer, una prevista y una abierta con 35' medidos.
    { js: 'location.reload(); 1', wait: 9000 },
    c.J(`(async () => {
      const t = Season.today();
      const a = await Sess.create({ type: 'serious', goal: 'Bo3 serio', day: Season.addDays(t, -1), planMin: 60 }, true);
      await Sess.finish(a.id, { ok: true, lesson: 'Guardar Fake Out para el turno 2' });
      window.__plan = (await Sess.create({ type: 'tbplay', goal: 'Ajustar el equipo', day: t, planMin: 120 }, false)).id;
      const c = await Sess.create({ type: 'play', goal: 'Jugar 10 partidas', day: t, planMin: 90 }, true);
      await Sess.update(c.id, { track: { tb: 0, play: 25.2, serious: 0, an: 9.7 } });
      show('inicio'); Home.state.tab = 'hoy'; Home.render(); await Home.bar(); return 1; })()`, 2500),
    c.A(`(() => { const t = document.querySelector('#sbTimer'); return t && t.textContent.trim() === "35'" ? 'OK cronómetro del menú ' + t.textContent : 'FALLO cronómetro del menú: ' + (t && t.textContent); })()`),
    c.A(`(() => document.querySelector('.hyfocus') ? 'OK Tu foco' : 'FALLO sin Tu foco')()`),
    c.C('hoy_abierta'),
    // 3) Semana: la nota, el mínimo de horas y cómo fue, a la vez; se guardan los tres.
    c.J(`Home.state.tab = 'semana'; Home.render(); 1`, 1500),
    c.J(`(() => { const n = document.querySelector('[data-hmw=note]'); n.value = 'Nota de prueba'; n.dispatchEvent(new Event('input', { bubbles: true })); const g = document.querySelector('[data-hmw=target]'); g.value = '5'; g.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('[data-hmrate=bad]').click(); return 1; })()`, 2500),
    c.A(`(async () => { const w = (await DB.get('plan')).weeks[Season.weekOf(Season.today())] || {}; return w.rate === 'bad' && w.note === 'Nota de prueba' && +w.target === 5 ? 'OK nota, mínimo y cómo fue guardados' : 'FALLO semana guardada: ' + JSON.stringify(w); })()`),
    c.C('semana'),
    // Borrar una prevista sin partidas: sin preguntar y con Deshacer.
    c.J(`(() => { window.__c = 0; window.confirm = () => { window.__c++; return true; }; document.querySelector('[data-hm=del][data-id="' + window.__plan + '"]').click(); return 1; })()`, 1500),
    c.A(`(async () => { const L = await Sess.list(); return !L.some(s => s.id === window.__plan) && window.__c === 0 ? 'OK prevista borrada sin preguntar' : 'FALLO borrar: confirmaciones ' + window.__c + ' · sigue ' + L.some(s => s.id === window.__plan); })()`),
    // 4) Calendario y Temporada.
    c.J(`Home.state.tab = 'cal'; Home.render(); 1`, 1500),
    c.A(`(() => document.querySelectorAll('.hmwk').length >= 4 ? 'OK casillas de la semana' : 'FALLO sin casillas de la semana')()`),
    c.C('calendario'),
    c.J(`Home.state.tab = 'temp'; Home.render(); 1`, 1500),
    c.A(`(() => { const t = document.querySelector('.hmtypes'); return t && /50%/.test(t.innerText) && /70%/.test(t.innerText) ? 'OK tipos en porcentajes' : 'FALLO tipos de sesión'; })()`),
    c.C('temporada'),
    // 5) Cerrar la abierta: los minutos medidos, exactos.
    c.J(`(async () => { const id = SET.sessionId || (await Sess.list()).find(s => s.state === 'open').id; await Home.sessDialog(id, 'close'); return 1; })()`, 1500),
    c.A(`(() => { const v = (document.querySelector('#sfRMin') || {}).value; return v === '35' ? 'OK cerrar con 35 minutos' : 'FALLO minutos al cerrar: ' + v; })()`),
    c.C('cerrar'),
    c.J('closeModal(); 1', 500),
    // 6) La otra ventana.
    { js: `location.href = location.pathname + '?w=2&view=inicio'; 1`, wait: 9000 },
    c.J(`Home.state.tab = 'hoy'; Home.render(); 1`, 1500),
    c.C('otra_hoy'),
    c.J(`Home.state.tab = 'semana'; Home.render(); 1`, 1500),
    c.C('otra_semana')
  ]
};
