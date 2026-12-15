'use strict';
/**
 * Versión descargada y pendiente de instalar (0.36.6). Nunca se instala al cerrar la app: si justo después se apaga el
 * ordenador, Windows corta el instalador a medias y el programa desaparece. Se instala al volver a abrirla, antes de
 * enseñar la ventana, y solo se intenta una vez por versión (luego queda el botón «Reiniciar ahora»).
 */
const fs = require('fs');

const read = file => { try { const j = JSON.parse(fs.readFileSync(file, 'utf8')); return j && j.version ? j : null; } catch (e) { return null; } };
const write = (file, j) => { try { fs.writeFileSync(file, JSON.stringify(j)); return true; } catch (e) { return false; } };
const clear = file => { try { fs.unlinkSync(file); } catch (e) { /* no estaba */ } };

/** Apunta que hay una versión descargada (sin olvidar si ya se intentó instalar). */
function mark(file, version, lang) {
  const j = read(file);
  return write(file, { version, lang: lang || (j && j.lang) || 'en', tried: !!(j && j.version === version && j.tried) });
}

/**
 * Al abrir: si hay una versión apuntada, la busca (ya está descargada: solo se comprueba) y la instala.
 * Devuelve true si se está instalando (la app se cierra y se abre sola). Sin conexión, con error, si hay que
 * descargar otra más nueva o si tarda más de `ms`, false: la app se abre como siempre.
 */
async function installOnOpen({ updater, file, current, ms = 8000, onInstall = () => {} }) {
  const p = read(file);
  if (!p) return false;
  if (p.version === current) { clear(file); return false; }
  if (p.tried) return false;
  const version = await new Promise(resolve => {
    let timer = null;
    const ev = { 'update-downloaded': i => done(i && i.version), 'update-not-available': () => done(null), 'download-progress': () => done(null), error: () => done(null) };
    const done = v => { clearTimeout(timer); for (const k of Object.keys(ev)) updater.removeListener(k, ev[k]); resolve(v || null); };
    for (const k of Object.keys(ev)) updater.on(k, ev[k]);
    timer = setTimeout(() => done(null), ms);
    Promise.resolve().then(() => updater.checkForUpdates()).catch(() => done(null));
  });
  if (!version) return false;
  // Sin poder apuntar el intento no se instala: podría repetirse cada vez que se abre.
  if (!write(file, { ...p, version, tried: true })) return false;
  onInstall(version, p.lang);
  updater.quitAndInstall(true, true); // en silencio y la vuelve a abrir
  return true;
}

module.exports = { read, mark, clear, installOnOpen };
