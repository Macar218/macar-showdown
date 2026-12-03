'use strict';
/* Jugar: tus errores antes de jugar y el matchup preparado en la team preview (combate simulado con Play.fake). */
module.exports = {
  desc: 'Antes de jugar y matchups en la team preview',
  steps: c => [
    c.start(),
    // Un equipo con el que juegas, un matchup preparado contra unos 6 y motivos en tus derrotas.
    c.J(`(async () => {
      const me = (await P.teamsReg()).find(t => t.side === 'me') || (await P.teams()).find(t => t.side === 'me');
      if (!me) return 'sin equipos';
      if (SET.teamId !== me.id) { await api.setSettings({ teamId: me.id }); SET.teamId = me.id; }
      window.__six = ['Incineroar', 'Rillaboom', 'Kingambit', 'Sneasler', 'Farigiraf', 'Garchomp'];
      const A = { ...((await DB.get('matchups')) || {}) }, D = A[me.id] || { paste: '', code: '', rows: [] };
      D.rows = [...(D.rows || []), { id: newId('mu'), name: 'Prueba TR', arch: 'Trick Room', mons: window.__six, sets: '', paste: '', code: '', a: ['Garchomp', 'Sylveon', 'Charizard', 'Kingambit'], b: ['Aerodactyl', 'Garchomp', 'Sylveon', 'Farigiraf'], notes: 'Cuidado con Fake Out del Incineroar', up: Date.now() }];
      A[me.id] = D; await DB.set('matchups', A);
      const L = M.filter(x => x.me && x.result === 'loss').slice(0, 3); for (const x of L) { x.review = { why: ['macro', 'predict'], lesson: '' }; await api.setReview(x.id, x.review); }
      show('jugar'); return me.name; })()`, 3000),
    // El menú lateral se pliega y se despliega pulsando en un hueco vacío (aquí, el logo).
    c.J(`(() => { window.__nm = document.body.classList.contains('navmini'); document.querySelector('aside.side .brand').click(); return 1; })()`, 400),
    c.A(`(() => document.body.classList.contains('navmini') !== window.__nm ? 'OK el menú se pliega con un clic en un hueco' : 'FALLO el menú no se pliega')()`),
    c.J(`(() => { document.querySelector('aside.side .brand').click(); return 1; })()`, 400),
    c.A(`(() => document.body.classList.contains('navmini') === window.__nm ? 'OK y se vuelve a sacar' : 'FALLO no vuelve')()`),
    // Entre combates: la franja con tus errores.
    c.J(`Play.fake(null); 1`, 1500),
    c.A(`(() => { const b = document.querySelector('#preTips'); if (!M.some(x => x.me && x.result === 'loss')) return 'OK (sin derrotas)'; return b && !b.classList.contains('hide') && b.querySelectorAll('.ptw').length ? 'OK antes de jugar: ' + [...b.querySelectorAll('.ptw')].map(x => x.textContent.trim()).join(', ') : 'FALLO sin la franja antes de jugar'; })()`),
    c.C('antes_de_jugar'),
    // Team preview contra los 6 preparados (5 iguales): sale el plan.
    c.J(`Play.fake({ player: true, opp: 'Rival de prueba', mid: 'fake-1', turn: 0, foeMons: ['Incineroar', 'Rillaboom', 'Kingambit', 'Sneasler', 'Farigiraf', 'Pelipper'] }); 1`, 1500),
    c.A(`(() => { if (!SET.teamId) return 'OK (sin equipo)'; const b = document.querySelector('#muPrep'); const t = b ? b.innerText : ''; return !b.classList.contains('hide') && /Prueba TR/.test(t) && b.querySelectorAll('.mpplan').length === 2 ? 'OK matchup preparado con Plan A y B' : 'FALLO matchup: ' + t.slice(0, 120); })()`),
    c.A(`(() => document.querySelector('#preTips').classList.contains('hide') ? 'OK la franja se esconde en el combate' : 'FALLO la franja sigue en el combate')()`),
    c.A(`(() => { if (!SET.teamId) return 'OK (sin equipo)'; const s = document.querySelectorAll('#muPrep .mpsix .spr').length, off = document.querySelectorAll('#muPrep .mpsix .off').length; return s >= 5 && off === s - 5 ? 'OK los 6 del matchup (' + s + ', ' + off + ' apagado)' : 'FALLO sprites del matchup: ' + s + '/' + off; })()`),
    c.C('team_preview'),
    // Marcas en directo: en el turno 3, las tres marcas apuntan su línea en las notas sin abrirlas.
    c.J(`Play.fake({ player: true, opp: 'Rival de prueba', mid: 'fake-1', turn: 3, foeMons: window.__six }); document.querySelector('#nbText').value = ''; 1`, 800),
    c.J(`(() => { for (const k of ['Por analizar', 'Mal hecho', 'Buena jugada']) document.querySelector('#nbMarks [data-lm="' + k + '"]').click(); return 1; })()`, 600),
    c.A(`(() => { const v = document.querySelector('#nbText').value, L = v.split('\\n'); const ok = L.length >= 3 && L.slice(0, 3).every(l => /^\\[T3\\] /.test(l)) && L.slice(0, 3).map(l => Stats.tagOf(l) && Stats.tagOf(l).k).join() === 'tolook,bplay,gplay'; return ok ? 'OK marcas en directo: ' + L.join(' | ') : 'FALLO marcas: ' + JSON.stringify(v); })()`),
    c.A(`(() => { const v = document.querySelector('#nbTurn').value; return v === '3' ? 'OK turno por defecto: 3' : 'FALLO turno: ' + v; })()`),
    // Otro turno elegido a mano y la opción «Nota»: la línea con ese turno, lista para escribir; luego vuelve al de ahora.
    c.J(`(() => { const t = document.querySelector('#nbTurn'); t.value = '2'; t.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('#nbMark').click(); return 1; })()`, 600),
    c.A(`(() => { const L = document.querySelector('#nbText').value.split('\\n'); return L[L.length - 1] === '[T2] ' && document.querySelector('#nbTurn').value === '3' ? 'OK nota en el turno 2 y vuelve al 3' : 'FALLO nota: ' + JSON.stringify(L.slice(-1)) + ' turno ' + document.querySelector('#nbTurn').value; })()`),
    c.C('marcas_directo'),
    c.J(`document.querySelector('#nbText').value = ''; 1`, 200),
    // Otros 6: sin matchup; guardarlo para prepararlo.
    c.J(`Play.fake({ player: true, opp: 'Otro rival', mid: 'fake-2', turn: 0, foeMons: ['Pikachu', 'Dragonite', 'Gengar', 'Tyranitar', 'Excadrill', 'Amoonguss'] }); 1`, 1500),
    c.A(`(() => { if (!SET.teamId) return 'OK (sin equipo)'; const b = document.querySelector('#muPrep [data-mp=save]'); return b ? 'OK sin matchup, con botón para guardarlo' : 'FALLO sin botón de guardar'; })()`),
    c.J(`(() => { const b = document.querySelector('#muPrep [data-mp=save]'); if (b) b.click(); return 1; })()`, 1500),
    c.A(`(async () => { if (!SET.teamId) return 'OK (sin equipo)'; const rows = (((await DB.get('matchups')) || {})[SET.teamId] || {}).rows || []; return rows.some(r => r.name === 'vs Otro rival' && r.mons.includes('Gengar')) ? 'OK guardado en Matchups' : 'FALLO no se ha guardado'; })()`),
    c.C('sin_matchup'),
    c.J(`Play.fake(null); 1`, 800)
  ]
};
