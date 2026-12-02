import { registerCard } from '../../engine/script';
import { E } from '../helpers';

// VEN-086 Gangplank, Naval
// [Empowered] "If a spell or ability that chooses me would stun me, give me -[Might], or return me to hand, give me +3
// [Might] instead." — substituição (CardScript.replaceChosen). O +3 vale neste turno (antes: enquanto no tabuleiro):
// FAQ do Vendetta 14/08 (Switcheroo, Blast Cone/Back Off) e do Radiance 26/10 (Transpositionist × Gangplank).
registerCard({
  code: 'VEN-086',
  empower: E(0, 'Body', 'Body'),
  replaceChosen: (g, self) => {
    if (!self.empowered || self.zone !== 'board') return false;
    g.addEffect({ target: self.id, might: 3, until: 'turn' });
    g.say(`${g.name(self)} recebe +3 de Might em vez disso.`, self.controller);
    return true;
  },
});
