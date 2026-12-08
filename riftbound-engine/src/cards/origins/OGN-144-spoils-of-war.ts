import { registerCard } from '../../engine/script';

// Reaction. Se uma unidade inimiga morreu neste turno, custa 2 a menos. Compre 2.
registerCard({
  code: 'OGN-144',
  keywords: { reaction: true },
  selfCostMod: (g, self, p) => (g.opponents(p).some((q) => (g.pl[q].unitDeaths || 0) > 0) ? -2 : 0),
  spell: {
    label: 'Spoils of War',
    resolve: function* (c) {
      yield* c.g.draw(c.p, 2);
    },
  },
});
