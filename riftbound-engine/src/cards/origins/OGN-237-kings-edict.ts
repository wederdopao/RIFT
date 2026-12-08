import { registerCard } from '../../engine/script';
import type { Obj } from '../../engine/types';

// Começando pelo próximo jogador, cada outro jogador escolhe uma unidade que você não controla e que ainda não foi
// escolhida para este spell. Mate essas unidades. Não é alvo (regra 355.10.e): a escolha é feita na resolução.
// Multijogador: cada outro jogador (companheiro incluído, no 2v2) escolhe uma, em ordem de turno; morrem juntas.
registerCard({
  code: 'OGN-237',
  spell: {
    label: "King's Edict",
    resolve: function* (c) {
      const g = c.g;
      const chosen: Obj[] = [];
      for (const o of g.players(g.nextPlayer(c.p)).filter((q) => q !== c.p)) {
        const us = g.units().filter((u) => u.controller !== c.p && !chosen.includes(u));
        if (!us.length) break;
        const [u] = yield* g.chooseObj(o, `King's Edict: escolha uma unidade que ${g.pname(c.p)} não controla (ela morre)`, us);
        if (u) chosen.push(u);
      }
      if (chosen.length) yield* g.killG(chosen);
    },
  },
});
