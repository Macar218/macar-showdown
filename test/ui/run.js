'use strict';
/*
 * Macar Showdown · pruebas de interfaz.
 * Abre la app de verdad (Electron) con una COPIA de tus datos, ejecuta cada escenario de test/ui/escenarios,
 * guarda capturas y la consola en test/ui/salida y falla si hay errores, pasos rotos, comprobaciones
 * que no se cumplen («FALLO …») o cosas que se salen de la pantalla. Nunca toca tus datos reales.
 *
 *   npm run test:ui                         todos los escenarios, 1366×740, en español
 *   npm run test:ui -- inicio partidas      solo esos
 *   npm run test:ui -- --todo               700, 1366 y 1920, en español y en inglés
 *   npm run test:ui -- --sizes 1000x740 --langs en
 *   npm run test:ui -- --datos <carpeta>    otra carpeta de datos (se copia, no se toca)
 *   npm run test:ui -- _directo             mira un combate público en directo (necesita internet)
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..', '..');
const OUT = path.join(__dirname, 'salida');
const CHK = require('./chk.js');

/* ---------- opciones ---------- */
const argv = process.argv.slice(2);
const opt = { names: [], sizes: null, langs: null, datos: '', todo: false };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--todo') opt.todo = true;
  else if (a === '--sizes') opt.sizes = argv[++i].split(',');
  else if (a === '--langs') opt.langs = argv[++i].split(',');
  else if (a === '--datos') opt.datos = argv[++i];
  else if (a === '--perfil') opt.perfil = argv[++i].replace(/\W/g, ''); // otro perfil: para lanzar varios escenarios a la vez
  else opt.names.push(a);
}
const sizes = (opt.sizes || (opt.todo ? ['700x740', '1366x740', '1920x1040'] : ['1366x740'])).map(s => s.split('x').map(Number));
const langs = opt.langs || (opt.todo ? ['es', 'en'] : ['es']);

/** La carpeta de datos que se copia: la que digas, la de OneDrive o la de por defecto. */
function sourceData() {
  if (opt.datos) return opt.datos;
  const one = path.join(os.homedir(), 'OneDrive', 'Macar Showdown');
  if (fs.existsSync(path.join(one, 'partidas'))) return one;
  const def = path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'Macar Showdown', 'datos');
  return fs.existsSync(def) ? def : '';
}

/* ---------- ayudas para los escenarios ---------- */
/**
 * ctx.J(js, wait, shot): un paso (JavaScript en la página).
 * ctx.A(js, wait): una comprobación; el JS devuelve un texto que empieza por «OK» o por «FALLO».
 * ctx.C(tag): mira si algo se sale de la pantalla y hace una captura.
 * ctx.size / ctx.lang / ctx.T(nombre): tamaño, idioma y nombre de captura.
 */
function helpers(lang, w, h) {
  const T = s => `${lang}_${w}_${s}`;
  const J = (js, wait = 1000, shot) => ({ js, wait, ...(shot ? { shot } : {}) });
  return {
    lang, w, h, T, J,
    A: (js, wait = 100) => J(`(async () => { try { return await (${js}); } catch (e) { return 'FALLO ' + (e && e.message || e); } })()`, wait),
    C: tag => J(`${CHK}(${JSON.stringify(tag)})`, 100, T(tag)),
    // Primer paso de todos: tamaño e idioma (si cambia el idioma, se recarga).
    start: (extra = '') => ({ size: [w, h], js: `localStorage.setItem('msLang2','${lang}'); ${extra} I18N.lang === '${lang}' ? 'same' : (location.reload(), 'reload')`, wait: 8000 }),
    wait: ms => J('1', ms)
  };
}

/* ---------- ejecutar ---------- */
function runOne(esc, lang, [w, h], src) {
  const name = `${esc.name}_${lang}_${w}`, dir = path.join(OUT, name), data = path.join(OUT, `${name}_datos`), prof = path.join(OUT, opt.perfil || 'perfil');
  for (const d of [dir, data]) fs.rmSync(d, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  if (src) fs.cpSync(src, data, { recursive: true }); else fs.mkdirSync(data, { recursive: true });
  const steps = esc.steps(helpers(lang, w, h));
  const pasos = path.join(dir, 'pasos.json');
  fs.writeFileSync(pasos, JSON.stringify(steps));
  // PDF y copia de seguridad sin diálogos: a archivos de la carpeta de salida.
  const env = { ...process.env, MACAR_PERFIL: prof, MACAR_DATOS: data, MACAR_CAPTURAS: dir, MACAR_PASOS: pasos, MACAR_PDF: path.join(dir, 'documento.pdf'), MACAR_COPIA: path.join(dir, 'copia.macarbackup') };
  delete env.ELECTRON_RUN_AS_NODE;
  return new Promise(resolve => {
    const t0 = Date.now();
    const p = spawn(require('electron'), [ROOT], { env, stdio: 'ignore' });
    const kill = setTimeout(() => { p.kill(); }, 10 * 60000);
    p.on('exit', () => {
      clearTimeout(kill);
      const log = fs.existsSync(path.join(dir, 'consola.txt')) ? fs.readFileSync(path.join(dir, 'consola.txt'), 'utf8').split(/\r?\n/).filter(Boolean) : ['[paso] sin consola: la app no llegó a arrancar'];
      const bad = [], info = [];
      for (const l of log) {
        if (/^\[(error|3|paso|captura)\]/.test(l)) bad.push(l);
        else if (/^\[js\] "FALLO/.test(l)) bad.push(l);
        else if (/^\[js\] ".+ \d+x\d+ · (?!OK")/.test(l)) bad.push(l); // algo se sale de la pantalla
        else if (/^\[js\] "(OK|.+ · OK")/.test(l)) info.push(l);
      }
      fs.rmSync(data, { recursive: true, force: true });
      resolve({ name, bad, info, secs: Math.round((Date.now() - t0) / 1000), dir });
    });
  });
}

(async () => {
  const all = fs.readdirSync(path.join(__dirname, 'escenarios')).filter(f => f.endsWith('.js')).sort()
    .map(f => ({ name: f.replace(/\.js$/, ''), ...require(path.join(__dirname, 'escenarios', f)) }));
  // Los que empiezan por «_» (necesitan internet, como _directo) solo se ejecutan si los nombras.
  const list = opt.names.length ? all.filter(e => opt.names.includes(e.name)) : all.filter(e => !e.name.startsWith('_'));
  if (!list.length) { console.error(`No hay escenarios con ese nombre. Hay: ${all.map(e => e.name).join(', ')}`); process.exit(2); }
  const src = sourceData();
  console.log(`Datos: ${src ? `copia de ${src}` : 'carpeta vacía (sin partidas: muchas comprobaciones se saltan)'}`);
  fs.mkdirSync(OUT, { recursive: true });
  let fails = 0;
  for (const esc of list) for (const lang of langs) for (const sz of sizes) {
    const r = await runOne(esc, lang, sz, src);
    const ok = !r.bad.length;
    if (!ok) fails++;
    console.log(`${ok ? '✓' : '✗'} ${r.name} (${r.secs} s)${ok ? '' : `\n${r.bad.map(l => `    ${l.slice(0, 400)}`).join('\n')}`}`);
  }
  console.log(`\nCapturas y consola en ${path.relative(ROOT, OUT)}`);
  console.log(fails ? `${fails} con fallos` : 'Todo correcto');
  process.exit(fails ? 1 : 0);
})();
