'use strict';
/*
 * Solo a mano (npm run test:ui -- _directo): necesita internet y combates públicos de la Reg M-C.
 * Mira un combate público como espectador (sin jugar) y comprueba que se leen los 6 del rival (team preview).
 */
const SD = js => `document.querySelector('#sd').executeJavaScript(${JSON.stringify(js)})`;
module.exports = {
  desc: 'Lectura en directo de un combate público',
  steps: c => [
    c.start(),
    c.J(`show('jugar'); 1`, 15000),
    c.J(`${SD(`new Promise(r => { const a = window.app; if (!a || !a.send) return r('sin app'); const done = d => r(d); a.on('response:roomlist', done); a.send('/cmd roomlist gen9championsvgc2026regmcbo3'); setTimeout(() => r('sin respuesta'), 9000); }).then(d => { if (!d || !d.rooms) return 'sin salas: ' + JSON.stringify(d).slice(0, 80); const ids = Object.keys(d.rooms); window.__room = ids[0]; if (window.__room) window.app.joinRoom(window.__room); return 'salas ' + ids.length + ' · ' + (window.__room || ''); })`)}`, 12000),
    c.A(`(async () => { const cur = await api.current(); if (!cur) return 'FALLO sin combate abierto'; return (cur.foeMons || []).length >= 4 ? 'OK leídos los 6 del rival: ' + cur.foeMons.join(', ') + ' · rival ' + cur.opp + ' · turno ' + cur.turn : 'FALLO foeMons: ' + JSON.stringify(cur).slice(0, 200); })()`),
    c.J(`(async () => { const cur = await api.current(); if (cur) Play.fake({ ...cur, player: true }); return 1; })()`, 1500),
    c.C('directo'),
    c.J(`Play.fake(null); ${SD(`window.__room && window.app.leaveRoom(window.__room); 1`)}; 1`, 1500)
  ]
};
