'use strict';
/* Solo a mano (internet): importa una hoja real, MACAR_GUIA=<enlace>, al equipo más nuevo de la copia de tus datos. */
module.exports = {
  desc: 'Guía real de Google Sheets',
  steps: c => [
    c.start(''),
    c.J(`(async () => { show('mu'); return 1; })()`, 2000),
    c.J(`(() => { document.querySelector('[data-muadd="guide"]').click(); return 1; })()`, 800),
    c.J(`(() => { document.querySelector('#mgUrl').value = ${JSON.stringify(process.env.MACAR_GUIA || '')}; document.querySelector('#mgGet').click(); return 1; })()`, 20000),
    c.A(`(() => { const r = document.querySelectorAll('.mgrow').length; return r ? 'OK ' + r + ' · ' + document.querySelector('#modalBox').textContent.slice(0, 200) + [...document.querySelectorAll('#mgList .errmsg')].map(x => x.textContent) : 'FALLO ' + document.querySelector('#mgMsg').textContent; })()`),
    c.C('lista'),
    c.J(`(() => { document.querySelector('#mgSave').click(); return 1; })()`, 2500),
    c.A(`(() => 'OK ' + [...document.querySelectorAll('.murow')].map(x => x.querySelector('.muname').value + ' [' + x.querySelectorAll('.murival .muspr').length + '] ' + x.querySelector('.muarch').textContent).join(' | '))()`),
    c.C('matchups')
  ]
};
