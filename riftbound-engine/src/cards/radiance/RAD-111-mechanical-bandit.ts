import { registerCard } from '../../engine/script';
import { E, T, playBomb, showOff, showedOff, chooseDestination, chooseTokenLoc } from '../helpers';
import { NO_COST } from '../../engine/types';
import type { Obj } from '../../engine/types';

registerCard({
  code: 'RAD-111',
  triggers: [
    {
      on: 'beginStart',
      label: 'Revelar o topo de cada deck; o menor custo compra',
      cond: (c, ev) => ev.player === c.p,
      resolve: function* (c) {
        const g = c.g;
        const [mine] = yield* g.revealTop(c.p, 1, c.p);
        // "each player reveals": cada oponente revela o próprio deck (é ele quem revela: Void Hatchling dele vale)
        const theirs: Obj[] = [];
        for (const q of g.opponents(c.p)) {
          const [t] = yield* g.revealTop(q, 1, q);
          if (t) theirs.push(t);
        }
        // "the lowest": empate com o menor também vale
        const lowest = mine && theirs.every((t) => g.data(mine).energy <= g.data(t).energy);
        if (lowest && mine.zone === 'mainDeck' && g.pl[c.p].mainDeck[0] === mine.id) yield* g.draw(c.p, 1);
        const rest = [mine, ...theirs].filter((o) => o && o.zone === 'mainDeck');
        if (rest.length) yield* g.recycleCards(rest, { by: c.p });
      },
    },
  ],
});
