import { registerCard } from '../../engine/script';

// Entro pronta se uma unidade ou gear aliado morreu neste turno.
registerCard({
  code: 'RAD-005',
  entersReady: (g, self) => {
    // aliado: seu ou do companheiro (2v2)
    return g.players().some((q) => !g.isOpp(q, self.controller) && (g.pl[q].unitDeaths || 0) + (g.pl[q].gearDeaths || 0) > 0);
  },
});
