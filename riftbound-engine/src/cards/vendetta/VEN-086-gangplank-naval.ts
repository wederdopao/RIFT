import { registerCard } from '../../engine/script';
import { E } from '../helpers';

// VEN-086 Gangplank, Naval
// [Empowered] "If a spell or ability that chooses me would stun me, give me -[Might], or return me to hand, give me +3
// [Might] instead." — substituição (CardScript.replaceChosen). Mudou (FAQ oficial do Vendetta, Switcheroo × Gangplank e
// Blast Cone/Back Off: "he will not receive +3 [M] this turn"): o +3 vale neste turno (antes: enquanto no tabuleiro).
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
