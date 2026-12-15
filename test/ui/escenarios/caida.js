'use strict';
/* 0.36.12: si el proceso de Showdown se cae, vuelve solo; a la cuarta seguida se para y ⟳ lo levanta. */
const ver = `document.querySelector('#capState').innerText`;
const VIVO = (txt, ms = 15000) => `(async () => { const t0 = Date.now(); let r = ''; while (Date.now() - t0 < ${ms}) { try { r = await Promise.race([document.querySelector('#sd').executeJavaScript('!!(window.app || window.PS) && document.body.innerText.length'), new Promise(k => setTimeout(() => k(0), 1500))]); } catch (e) { r = 0; } if (r > 50 && /Captura activa|Capture on/.test(${ver})) return 'OK ${txt} en ' + Math.round((Date.now() - t0) / 100) / 10 + ' s'; await new Promise(k => setTimeout(k, 400)); } return 'FALLO ${txt}: ' + r + ' · ' + ${ver}; })()`;
module.exports = {
  desc: 'Showdown se cae y vuelve solo',
  steps: c => [
    c.start(''),
    c.J(`(() => { show('jugar'); return 1; })()`, 1500),
    c.A(VIVO('abierto')),
    { crash: true, js: '1', wait: 100 },
    c.A(VIVO('vuelve solo')),
    c.C('vuelve'),
    { crash: true, js: '1', wait: 9000 }, { crash: true, js: '1', wait: 12000 }, { crash: true, js: '1', wait: 8000 },
    c.A(`(() => /varias veces|several times/.test(${ver}) ? 'OK se para y avisa' : 'FALLO aviso: ' + ${ver})()`),
    c.C('parado'),
    c.J(`(() => { document.querySelector('#reloadSd').click(); return 1; })()`, 500),
    c.A(VIVO('con el botón'))
  ]
};
