'use strict';
/* Solo a mano: cuántos cálculos de Mi PC cuadran con el set de cada Pokémon de tus equipos (datos copiados). */
module.exports = {
  desc: 'Cálculos que cuadran con cada set',
  steps: c => [
    c.start(''),
    c.A(`(async () => {
      const PC = await P.pcList(), out = [];
      for (const t of (await P.teams()).filter(t => t && t.side === 'me')) {
        for (const m of P.parseTeam(t.text).sets) {
          const raw = PC.filter(x => (x.side || 'me') === 'me' && P.regOf(x) === P.regOf(t)).filter(x => { const s = P.parseSet(x.text); return s && !s.bad && P.toID(P.baseSpecies(s.species)) === P.toID(P.baseSpecies(m.species)); }).flatMap(x => x.calcs || []);
          const sh = P.sharedCalcs(PC.filter(x => P.regOf(x) === P.regOf(t)), m);
          if (sh.length) out.push(t.name.slice(0, 18) + ' · ' + m.species + ' +' + sh.length + ' compartidos, ej.: ' + sh[0].c.t.slice(0, 80) + ' (de ' + sh[0].from + ')');
          if (!raw.length) continue;
          const bad = raw.filter(c => !P.calcFits(c, m));
          out.push(t.name.slice(0, 18) + ' · ' + m.species + ': ' + (raw.length - bad.length) + '/' + raw.length + (bad[0] ? ' · ej. no: ' + bad[0].t.slice(0, 90) + ' || set: ' + m.nature + ' ' + m.sp.join('/') + ' ' + m.item : ''));
        }
      }
      return 'OK ' + out.join(' ## ');
    })()`)
  ]
};
