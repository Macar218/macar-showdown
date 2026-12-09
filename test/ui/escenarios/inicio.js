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
    // 0.35.6: tipos nuevos (TB + Jugar al 33-67 %) y varios objetivos en una sesión, con ✔ / ✘ en la Semana.
    c.A(`(() => { const x = Season.split(120, 'tbp'), y = Season.split(60, 'oan'); return Season.TYPE.tbs && Season.TYPE.oplay && Season.TYPE.oserious && x.tb === 40 && x.play === 80 && y.an === 60 ? 'OK tipos nuevos: TB + Jugar ' + x.tb + '/' + x.play : 'FALLO tipos nuevos: ' + JSON.stringify(x); })()`),
    c.J(`(async () => { const s = await Sess.create({ type: 'tbs', goal: ['Menos errores de Macro', 'Probar Trick Room', 'Analizar las derrotas'].join(String.fromCharCode(10)), day: Season.today(), planMin: 90 }, false); window.__mg = s.id; Home.render(); return 1; })()`, 1500),
    c.A(`(() => { const b = [...document.querySelectorAll('.hmbs')].find(x => x.querySelector('[data-hmsg^="' + window.__mg + '|"]')); return b && b.querySelectorAll('.hmgli').length === 3 ? 'OK 3 objetivos en la Semana' : 'FALLO objetivos en la Semana: ' + (b ? b.querySelectorAll('.hmgli').length : 'sin tarjeta'); })()`),
    c.J(`(() => { document.querySelector('[data-hmsg="' + window.__mg + '|0"]').click(); return 1; })()`, 900),
    c.J(`(() => { document.querySelector('[data-hmsg="' + window.__mg + '|1"]').click(); return 1; })()`, 900),
    c.J(`(() => { document.querySelector('[data-hmsg="' + window.__mg + '|1"]').click(); return 1; })()`, 900),
    c.A(`(async () => { const s = (await Sess.list()).find(x => x.id === window.__mg); const G = Season.goalsOf(s); return G[0].ok === true && G[1].ok === false && G[2].ok === null && s.ok === false ? 'OK ✔ / ✘ en cada objetivo' : 'FALLO marcas: ' + JSON.stringify(G) + ' ok=' + s.ok; })()`),
    c.A(`(() => { const w = Season.week(Season.weekOf(Season.today()), [], {}, [], ''); return 'OK'; })()`),
    c.J(`(() => { const b = document.querySelector('[data-hmsg^="' + window.__mg + '|"]'); b.closest('.hmbday').scrollIntoView({ block: 'center' }); return 1; })()`, 600),
    c.C('semana_objetivos'),
    c.J(`(async () => { await Home.sessDialog(window.__mg); return document.querySelectorAll('#sfGoals .rfgoal').length; })()`, 900),
    c.A(`(() => document.querySelectorAll('#sfGoals .rfgoal').length === 3 && document.querySelector('#sfGoals .rfgoal[data-ok="1"]') ? 'OK la ventana de la sesión trae los 3 objetivos' : 'FALLO ventana de la sesión')()`),
    c.J(`(() => { document.querySelector('#modalBox [data-gadd]').click(); const L = document.querySelectorAll('#sfGoals .rfgoal input'); L[L.length - 1].value = 'Cuarto objetivo'; document.querySelector('#modalBox [data-sf="save"]') ? document.querySelector('#modalBox [data-sf="save"]').click() : [...document.querySelectorAll('#modalBox [data-sf]')].pop().click(); return 1; })()`, 1200),
    c.A(`(async () => { const s = (await Sess.list()).find(x => x.id === window.__mg); const G = Season.goalsOf(s); return G.length === 4 && G[3].t === 'Cuarto objetivo' && G[0].ok === true ? 'OK objetivo añadido en la ventana' : 'FALLO guardar objetivos: ' + JSON.stringify(G); })()`),
    c.J(`(async () => { await Sess.remove(window.__mg); Home.render(); return 1; })()`, 800),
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
    c.A(`(() => { const v = (document.querySelector('#sfRMin') || {}).value; return v === '35' || v === '36' ? 'OK cerrar con ' + v + ' minutos (el cronómetro sigue contando)' : 'FALLO minutos al cerrar: ' + v; })()`),
    c.C('cerrar'),
    c.J('closeModal(); 1', 500),
    // 4b) Regulación con varios objetivos: arriba del todo, marcar uno ahí mismo, editarlos y «Todas las regulaciones».
    c.J(`(async () => { const t = Season.today(); const p = (await DB.get('plan')) || {}; p.regs = [{ id: 'rT', name: 'M-T', start: Season.addDays(t, -10), end: Season.addDays(t, 20), goals: [{ t: 'Llegar a 1500', ok: null }, { t: 'Top 8 en un Regional', ok: false }] }, { id: 'rV', name: 'M-V', start: Season.addDays(t, -120), end: Season.addDays(t, -11), goal: 'Jugar 200 partidas', ok: true }]; await DB.set('plan', p); Home.state.tab = 'temp'; Home.state.reg = 'rT'; Home.render(); return 1; })()`, 1500),
    c.A(`(() => { const h = document.querySelector('#v-inicio .hmreghero'); return h && h.querySelectorAll('.hmrg').length === 2 && /0\\s*\\/\\s*2/.test(h.querySelector('.hmrgc').textContent) && h.querySelector('.hmrg.ko') ? 'OK regulación arriba con 2 objetivos' : 'FALLO regulación arriba: ' + (h && h.innerText.slice(0, 200)); })()`),
    c.J(`(() => { document.querySelector('[data-hmgok="rT|0|1"]').click(); return 1; })()`, 1200),
    c.A(`(async () => { const r = (await DB.get('plan')).regs.find(x => x.id === 'rT'); const n = document.querySelectorAll('#v-inicio .hmreghero .hmrg.ok').length; return r.goals[0].ok === true && r.ok === false && n === 1 ? 'OK objetivo marcado ahí mismo' : 'FALLO marcar: ' + JSON.stringify(r.goals) + ' ok ' + r.ok + ' · ' + n; })()`),
    c.C('temporada_regulacion'),
    c.J(`(() => { document.querySelector('#v-inicio .hmreghero [data-hm=regedit]').click(); return 1; })()`, 1000),
    c.A(`(() => document.querySelectorAll('#modalBox .rfgoal').length === 2 ? 'OK diálogo con los 2 objetivos' : 'FALLO diálogo: ' + document.querySelectorAll('#modalBox .rfgoal').length)()`),
    c.J(`(() => { document.querySelector('#modalBox [data-gadd]').click(); const L = document.querySelectorAll('#modalBox .rfgoal'); L[2].querySelector('input').value = 'Analizar todas las derrotas'; L[2].querySelector('[data-gok="1"]').click(); L[1].querySelector('[data-gok="1"]').click(); return L.length; })()`, 600),
    c.C('regulacion_dialogo'),
    c.J(`(() => { document.querySelector('#modalBox [data-rf=save]').click(); return 1; })()`, 1500),
    c.A(`(async () => { const r = (await DB.get('plan')).regs.find(x => x.id === 'rT'); return r.goals.length === 3 && r.goals.every(g => g.ok === true) && r.ok === true && /Analizar/.test(r.goal) ? 'OK 3 objetivos guardados, todos cumplidos' : 'FALLO guardar objetivos: ' + JSON.stringify(r.goals) + ' ok ' + r.ok; })()`),
    c.J(`Home.state.reg = 'allregs'; Home.render(); 1`, 1200),
    c.A(`(() => { const L = document.querySelectorAll('#v-inicio .hmregmini2'); const v = [...L].find(x => /M-V/.test(x.textContent)); return L.length === 2 && v && v.querySelector('.hmrg.ok') ? 'OK todas las regulaciones en breve (la antigua con su objetivo cumplido)' : 'FALLO todas: ' + L.length; })()`),
    c.C('temporada_todas'),
    c.J(`(() => { document.querySelector('[data-hmregpick="rV"]').click(); return 1; })()`, 1000),
    c.A(`(() => { const h = document.querySelector('#v-inicio .hmreghero'); return h && /M-V/.test(h.textContent) && /Terminada|Finished/.test(h.textContent) ? 'OK abrir una desde Todas' : 'FALLO abrir desde Todas'; })()`),
    // 4c) Calendario: la casilla de las horas abre el resumen de la semana debajo.
    c.J(`(() => { Home.state.tab = 'cal'; Home.state.month = Season.today().slice(0, 7); Home.render(); return 1; })()`, 1200),
    c.J(`(() => { const b = document.querySelector('[data-hmwksum="' + Season.weekOf(Season.today()) + '"]'); if (b) b.click(); return !!b; })()`, 1200),
    c.A(`(() => { const w = document.querySelector('#v-inicio .hmwksum'); return w && w.querySelectorAll('.hmws').length >= 4 && /5/.test(w.innerText) ? 'OK resumen de la semana: ' + w.querySelector('.hmwsgrid').innerText.replace(/\\s+/g, ' ').slice(0, 160) : 'FALLO sin resumen de la semana'; })()`),
    c.C('calendario_semana'),
    c.J(`(() => { document.querySelector('.hmwksum [data-hmwksum]').click(); return 1; })()`, 800),
    c.A(`(() => !document.querySelector('#v-inicio .hmwksum') ? 'OK el resumen se cierra' : 'FALLO el resumen no se cierra')()`),
    // 5a) Una sesión prevista ayer: al cerrarla con «La hice», el día sale ya como ayer.
    c.J(`(async () => { const y = Season.addDays(Season.today(), -1); const s = await Sess.create({ type: 'play', goal: 'Ayer', day: y, planMin: 60 }, false); window.__ay = s.id; await Home.sessDialog(s.id, 'close'); return 1; })()`, 1500),
    c.A(`(() => { const v = (document.querySelector('#sfRDay') || {}).value, y = Season.addDays(Season.today(), -1); return v === y ? 'OK cerrar una sesión de ayer: día ' + v : 'FALLO día al cerrar: ' + v + ' (esperado ' + y + ')'; })()`),
    c.J(`(async () => { closeModal(); await Sess.remove(window.__ay); Home.render(); return 1; })()`, 800),
    // 5b) Dos sesiones previstas hoy: su reparto aproximado, cambiar el orden y cerrar «Otra sesión hoy».
    c.J(`(async () => { const t = Season.today(); await Sess.create({ type: 'tbplay', goal: 'Primera', day: t, planMin: 60 }, false); await Sess.create({ type: 'tb', goal: 'Segunda', day: t, planMin: 60 }, false); Home.state.tab = 'hoy'; Home.render(); return 1; })()`, 1500),
    c.A(`(() => { const s = [...document.querySelectorAll('#v-inicio .hytask .hmsplit')].map(x => x.innerText.replace(/\\s+/g, ' ')); return s.some(x => /TB/.test(x) && /Anál|Anal/.test(x)) ? 'OK reparto en Hoy: ' + s.join(' | ') : 'FALLO sin reparto: ' + s.join(' | '); })()`),
    c.J(`(() => { const T = [...document.querySelectorAll('#v-inicio .hytask')]; window.__ord = T.map(x => (x.querySelector('.hytg') || {}).textContent || ''); const t = T.find(x => x.querySelector('[data-hm=up]')); window.__mv = t ? t.querySelector('.hytg').textContent : ''; if (t) t.querySelector('[data-hm=up]').click(); return window.__mv; })()`, 1500),
    c.A(`(() => { const now = [...document.querySelectorAll('#v-inicio .hytask')].map(x => (x.querySelector('.hytg') || {}).textContent || ''); const a = window.__ord, i = a.indexOf(window.__mv); return window.__mv && i > 0 && now.indexOf(window.__mv) === i - 1 ? 'OK orden cambiado: ' + now.join(', ') : 'FALLO orden: ' + a.join(',') + ' → ' + now.join(','); })()`),
    c.J(`(() => { const b = document.querySelector('[data-hm=moretoday]'); if (b) b.click(); return !!b; })()`, 800),
    c.J(`(() => { const b = document.querySelector('[data-hm=lesstoday]'); if (b) b.click(); return !!b; })()`, 800),
    c.A(`(() => !document.querySelector('[data-hm=lesstoday]') && document.querySelector('[data-hm=moretoday]') ? 'OK «Otra sesión hoy» se cierra' : 'FALLO no se cierra')()`),
    c.C('hoy_dos'),
    c.J(`Home.state.tab = 'semana'; Home.state.week = Season.weekOf(Season.today()); Home.render(); 1`, 1500),
    c.A(`(() => { const n = document.querySelectorAll('#v-inicio .hmbs .hmsplit').length, up = document.querySelectorAll('#v-inicio .hmbs [data-hm=up]').length; return n && up ? 'OK Semana con reparto (' + n + ') y ↑ (' + up + ')' : 'FALLO Semana: reparto ' + n + ', ↑ ' + up; })()`),
    c.C('semana_dos'),
    // Semana con torneos oficiales (la del Regional de Stuttgart).
    c.J(`Home.state.off = 'all'; Home.state.week = '2026-11-23'; Home.render(); 1`, 1200),
    c.A(`(() => { const t = [...document.querySelectorAll('#v-inicio .hmbtour')].map(x => x.textContent.trim()); return t.some(x => /Stuttgart/.test(x)) ? 'OK torneos en la Semana: ' + t.join(', ') : 'FALLO sin torneos en la Semana'; })()`),
    c.C('semana_torneos'),
    // Cronómetro con lo previsto de cada actividad (sesión de TB + Jugar + Análisis de 1 h).
    c.J(`(async () => { const s = await Sess.create({ type: 'tbplay', goal: 'Cronómetro', day: Season.today(), planMin: 60 }, true); window.__ts = s.id; show('inicio'); Home.state.tab = 'hoy'; Home.render(); await Home.bar(); return 1; })()`, 2000),
    c.A(`(() => { const side = document.querySelectorAll('#sessTimer .sbbar').length, hoy = document.querySelectorAll('#v-inicio .sbacts.big .sbbar').length, tx = (document.querySelector('#sessTimer .sbacts') || {}).innerText || ''; return side === 3 && hoy === 3 ? 'OK previsto en el cronómetro y en Hoy: ' + tx.replace(/\\s+/g, ' ') : 'FALLO barras: menú ' + side + ', Hoy ' + hoy; })()`),
    c.C('cronometro_previsto'),
    c.J(`(async () => { await Sess.finish(window.__ts, {}); await Home.bar(); return 1; })()`, 1000),
    // Calendario: los oficiales de noviembre de 2026 (LAIC y Stuttgart), su filtro y «Lo voy a jugar».
    c.J(`Home.state.tab = 'cal'; Home.state.month = '2026-11'; Home.state.day = '2026-11-28'; Home.state.off = 'all'; Home.render(); 1`, 1500),
    c.A(`(() => { const t = [...document.querySelectorAll('#v-inicio .hmchip.off')].map(x => x.textContent.trim()); return t.some(x => /LAIC/.test(x)) && t.some(x => /Stuttgart/.test(x)) ? 'OK oficiales: ' + [...new Set(t)].join(', ') : 'FALLO oficiales: ' + t.join(', '); })()`),
    c.A(`(() => document.querySelector('#v-inicio .hmdoff [data-hm=offadd]') ? 'OK detalle del día con «Lo voy a jugar»' : 'FALLO sin detalle del oficial')()`),
    c.C('cal_oficiales'),
    c.J(`(() => { const s = document.querySelector('[data-hmoff]'); s.value = 'big'; s.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`, 1200),
    c.A(`(() => { const t = [...document.querySelectorAll('#v-inicio .hmchip.off')].map(x => x.textContent.trim()); return t.length && t.every(x => /LAIC/.test(x)) ? 'OK filtro: solo Internacionales y Mundial' : 'FALLO filtro: ' + t.join(', '); })()`),
    c.J(`(() => { const s = document.querySelector('[data-hmoff]'); s.value = 'all'; s.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`, 800),
    // 6) La otra ventana.
    { js: `location.href = location.pathname + '?w=2&view=inicio'; 1`, wait: 9000 },
    c.J(`Home.state.tab = 'hoy'; Home.render(); 1`, 1500),
    c.C('otra_hoy'),
    c.J(`Home.state.tab = 'semana'; Home.render(); 1`, 1500),
    c.C('otra_semana')
  ]
};
