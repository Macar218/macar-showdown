# @smogon/calc con la Reg M-D

Motor de daño de Smogon (licencia MIT, `LICENSE`), compilado sin cambios desde el repositorio oficial
smogon/damage-calc, rama `master`, commit 89ac6e1 (14-12-2026), que ya incluye la Reg M-D (#866). npm sigue en la 0.12.0, sin ella.

Cómo se hizo: `npm ci --ignore-scripts` en la raíz y en `calc`, `npx tsc -p .` y `node bundle` en `calc`; aquí van los `.js` de `calc/dist` sin las pruebas.

Cuando Smogon publique en npm la versión con la M-D, volver a `@smogon/calc` y borrar esta carpeta.
