'use strict';
/* 1.0.1: guía de matchups de Google Sheets al equipo elegido (respuestas falsas: sin internet). */
const path = require('path'), fs = require('fs');
const G = require('../../../src/guide');
const guide = { ok: true, ...G.parse(G.csv(fs.readFileSync(path.join(__dirname, '..', '..', 'fixtures', 'guia.csv'), 'utf8'))) };
const mon = (n, it) => `${n} @ ${it}\nLevel: 50\nEVs: 32 HP\nAdamant Nature\n- Protect`;
const MINE = [mon('Garchomp', 'Life Orb'), mon('Rillaboom', 'Assault Vest'), mon('Incineroar', 'Sitrus Berry')].join('\n\n');
const FOE = [mon('Tyranitar', 'Leftovers'), mon('Excadrill', 'Focus Sash'), mon('Gholdengo', 'Life Orb')].join('\n\n');
const read = `document.querySelector('#mgUrl').value = 'https://docs.google.com/spreadsheets/d/prueba'; document.querySelector('#mgGet').click();`;
module.exports = {
  desc: 'Guía de matchups desde Google Sheets (1.0.1)',
  steps: c => [
    c.start(''),
    c.J(`(async () => { window.__eq = await P.teams(); window.__mu = (await DB.get('matchups')) || {}; const st = Matchups.state; st.guideGet = async u => (/prueba/.test(u) ? ${JSON.stringify(guide)} : { ok: false, why: 'priv' }); st.pasteGet = async () => ({ ok: true, text: ${JSON.stringify(FOE)} }); await DB.set('equipos', [{ id: 'gui1', name: 'Equipo guía', side: 'me', notes: '', reg: P.regCur(), up: 1, text: ${JSON.stringify(MINE)} }]); await DB.set('matchups', { gui1: { paste: '', code: '', rows: [{ id: 'mio', name: 'El mío', arch: '', mons: ['', '', '', '', '', ''], sets: '', paste: 'https://pokepast.es/bbbb', code: '', a: ['', '', '', ''], b: ['', '', '', ''], notes: '' }] } }); show('mu'); return 1; })()`, 1800),
    c.J(`(() => { document.querySelector('[data-muadd="guide"]').click(); return 1; })()`, 600),
    c.J(`(() => { document.querySelector('#mgUrl').value = 'x'; document.querySelector('#mgGet').click(); return 1; })()`, 600),
    c.A(`(() => /privada|private/.test(document.querySelector('#mgMsg').textContent) ? 'OK avisa si es privada' : 'FALLO aviso')()`),
    c.J(`(() => { ${read} return 1; })()`, 1200),
    c.A(`(() => { const t = document.querySelector('#mgList').textContent, r = document.querySelectorAll('.mgrow'); return r.length === 2 && [...r].every(x => x.querySelector('input').checked) && /Sneasler/.test(t) ? 'OK lista y aviso de los que no llevas' : 'FALLO lista: ' + t; })()`),
    c.C('lista'),
    c.J(`(() => { document.querySelector('#mgSave').click(); return 1; })()`, 1500),
    c.A(`(async () => { const D = (await DB.get('matchups')).gui1, r = D.rows[0]; return D.rows.length === 2 && r.id === 'mio' && r.name === 'El mío' && D.paste === 'https://pokepast.es/aaaa' && r.mons.slice(0, 3).join() === 'Tyranitar,Excadrill,Gholdengo' && /Tyranitar/.test(r.sets) && r.a.join() === 'Garchomp,Rillaboom,Incineroar,Sneasler' && /Protect/.test(r.notes) && /replay\\.pokemon/.test(r.notes) && /Plan C: Sneasler/.test(r.bn) && document.querySelector('#modal').classList.contains('hide') && document.querySelectorAll('.murow').length === 2 ? 'OK importada' : 'FALLO importada: ' + JSON.stringify(D); })()`),
    c.C('matchups'),
    // Otra vez: los que ya tienes van sin marcar; al marcar uno se sustituye sin repetirse.
    c.J(`(() => { document.querySelector('[data-muadd="guide"]').click(); return 1; })()`, 600),
    c.J(`(() => { ${read} return 1; })()`, 1200),
    c.A(`(() => [...document.querySelectorAll('.mgrow input')].every(x => !x.checked) ? 'OK sin marcar los que ya están' : 'FALLO repetidos')()`),
    c.J(`(() => { document.querySelector('.mgrow input').click(); document.querySelector('#mgSave').click(); return 1; })()`, 1200),
    c.A(`(async () => (await DB.get('matchups')).gui1.rows.length === 2 ? 'OK se sustituye' : 'FALLO duplicado')()`),
    c.J(`(async () => { window.confirm = () => true; await Undo.undo(); await Undo.undo(); return 1; })()`, 800),
    c.A(`(async () => (await DB.get('matchups')).gui1.rows.length === 1 ? 'OK se deshace' : 'FALLO deshacer')()`),
    c.J(`(async () => { delete Matchups.state.guideGet; delete Matchups.state.pasteGet; await DB.set('equipos', window.__eq); await DB.set('matchups', window.__mu); return 1; })()`, 500)
  ]
};
