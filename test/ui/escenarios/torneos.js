'use strict';
/* Tus torneos: añadir uno previsto con lo básico (Semana), verlo en Semana y Calendario, y cuando pasa, rellenar cómo fue (Hoy). Sin bloquearse. */
module.exports = {
  desc: 'Torneo previsto → cómo fue',
  steps: c => [
    c.start(),
    // 1) Desde la Semana, un torneo dentro de una semana: solo lo básico.
    c.J(`show('inicio'); Home.state.tab = 'semana'; Home.state.week = Season.weekOf(Season.addDays(Season.today(), 7)); Home.state.add.day = Season.addDays(Season.today(), 7); Home.render(); 1`, 1500),
    c.J(`(() => { const b = document.querySelector('[data-hm=tnewday]'); if (b) b.click(); return !!b; })()`, 1200),
    c.A(`(() => { const r = document.querySelector('#modalBox .tfres'); return r && r.classList.contains('hide') && document.querySelector('#tfDate').value === Season.addDays(Season.today(), 7) ? 'OK solo lo básico, con el día de la Semana' : 'FALLO la ventana no está en modo básico'; })()`),
    c.J(`(() => { document.querySelector('#tfName').value = 'Regional de prueba'; document.querySelector('#tfVenue').value = 'Madrid'; document.querySelector('#tfFormat').value = 'Reg M-D · Bo3'; const t = document.querySelector('#tfTier'); t.value = 'regional'; t.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`, 500),
    c.C('torneo_basico'),
    c.J(`(() => { window.__t0 = Date.now(); document.querySelector('[data-tf=save]').click(); return 1; })()`, 2000),
    c.A(`(async () => { const t = ((await DB.get('misTorneos')) || []).find(x => x.name === 'Regional de prueba'); window.__tid = t && t.id; return t && t.planned && t.venue === 'Madrid' && document.querySelector('#modal').classList.contains('hide') ? 'OK guardado como previsto' : 'FALLO no se ha guardado bien: ' + JSON.stringify(t); })()`),
    c.A(`(() => [...document.querySelectorAll('#v-inicio .hmbtour.mine')].some(x => /Regional de prueba/.test(x.textContent)) ? 'OK sale en la Semana' : 'FALLO no sale en la Semana')()`),
    c.C('torneo_semana'),
    // Arrastrar: una etiqueta suelta no se arrastra (colgaba la ventana); las sesiones previstas, sí.
    c.A(`(() => { const ev = () => new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: new DataTransfer() }); const chip = document.querySelector('#v-inicio .hmbtour'), e1 = ev(); chip.dispatchEvent(e1); const card = document.querySelector('#v-inicio [draggable=true]'), e2 = ev(); if (card) card.dispatchEvent(e2); return e1.defaultPrevented && (!card || !e2.defaultPrevented) ? 'OK solo se arrastran las sesiones' : 'FALLO arrastre: etiqueta ' + e1.defaultPrevented + ', sesión ' + (card && e2.defaultPrevented); })()`),
    c.J(`Home.state.tab = 'cal'; Home.state.month = Season.addDays(Season.today(), 7).slice(0, 7); Home.state.day = Season.addDays(Season.today(), 7); Home.render(); 1`, 1200),
    c.A(`(() => [...document.querySelectorAll('#v-inicio .hmchip.hmtourc')].some(x => /Regional de prueba/.test(x.textContent)) && document.querySelector('#v-inicio .hmdtour [data-hm=tedit]') ? 'OK sale en el Calendario' : 'FALLO no sale en el Calendario')()`),
    // 2) Ya ha pasado: en Hoy pide cómo fue y se rellena entero.
    c.J(`(async () => { const L = ((await DB.get('misTorneos')) || []).map(x => (x.id === window.__tid ? { ...x, date: Season.addDays(Season.today(), -1) } : x)); await DB.set('misTorneos', L); Home.state.tab = 'hoy'; Home.render(); return 1; })()`, 1500),
    c.A(`(() => document.querySelector('#v-inicio .hytpend [data-hm=tedit]') ? 'OK en Hoy pide cómo fue' : 'FALLO Hoy no lo pide')()`),
    c.J(`(() => { document.querySelector('#v-inicio .hytpend [data-hm=tedit]').click(); return 1; })()`, 1200),
    c.A(`(() => { const r = document.querySelector('#modalBox .tfres'); return r && !r.classList.contains('hide') ? 'OK se abre con todo' : 'FALLO no se abre entero'; })()`),
    c.J(`(() => { document.querySelector('#tfPlace').value = '20'; document.querySelector('#tfPlayers').value = '300'; document.querySelector('#tfPlace').dispatchEvent(new Event('input', { bubbles: true })); return 1; })()`, 500),
    c.C('torneo_resultado'),
    c.J(`(() => { document.querySelector('[data-tf=save]').click(); return 1; })()`, 2000),
    c.A(`(async () => { const t = ((await DB.get('misTorneos')) || []).find(x => x.id === window.__tid); return t && !t.planned && +t.place === 20 && !document.querySelector('#v-inicio .hytpend') ? 'OK jugado, ya no está pendiente' : 'FALLO ' + JSON.stringify(t); })()`),
    // 3) Un oficial del Calendario: «Lo voy a jugar» abre lo básico.
    c.J(`Home.state.tab = 'cal'; Home.state.month = '2027-01'; Home.state.day = '2027-01-30'; Home.render(); 1`, 1200),
    c.J(`(() => { const b = document.querySelector('[data-hm=offadd]'); if (b) b.click(); return !!b; })()`, 1200),
    c.A(`(() => { const r = document.querySelector('#modalBox .tfres'); return r && r.classList.contains('hide') && /Birmingham/.test(document.querySelector('#tfName').value) ? 'OK «Lo voy a jugar» con lo básico' : 'FALLO «Lo voy a jugar»'; })()`),
    c.J(`(() => { document.querySelector('[data-tf=save]').click(); return 1; })()`, 1500),
    c.J(`Home.state.tab = 'torneos'; Home.render(); 1`, 1200),
    c.C('torneos_lista'),
    c.A(`(() => document.querySelectorAll('#v-inicio .hmtour .hmstate').length ? 'OK la lista enseña el estado' : 'FALLO sin estado en la lista')()`)
  ]
};
