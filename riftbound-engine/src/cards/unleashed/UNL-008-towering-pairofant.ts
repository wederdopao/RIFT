import { registerCard } from '../../engine/script';

// Towering Pairofant. Assault. Se uma unidade morreu neste turno (de qualquer jogador, fichas incluídas), entro pronta.
registerCard({
  code: 'UNL-008',
  keywords: { assault: 1 },
  entersReady: (g) => g.allP.some((q) => (g.pl[q].unitDeaths || 0) > 0),
});
