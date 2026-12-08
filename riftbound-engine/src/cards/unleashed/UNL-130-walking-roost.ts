import { registerCard } from '../../engine/script';
import { chooseTokenLoc } from '../helpers';
import type { P } from '../../engine/types';

// Unidade 6, Deflect. Quando você me joga, escolha um oponente. Ele joga uma ficha de unidade Bird de 1 de Might com
// [Deflect].
// - Quem joga a ficha é o oponente (é dele): o local é a base dele ou um campo que ele controla, à escolha dele
//   (185.2.a, 355.2.a). A ficha Bird já tem Deflect (187.7).
registerCard({
  code: 'UNL-130',
  keywords: { deflect: 1 },
  onPlay: [
    {
      label: 'O oponente joga uma ficha Bird',
      // o oponente é escolhido ao pôr na pilha (com um só, sem pergunta)
      prepare: function* (c) {
        c.data.opp = yield* c.g.chooseOpponent(c.p, 'Walking Roost: qual oponente joga a ficha Bird?');
        return true;
      },
      resolve: function* (c) {
        const op = c.data.opp as P | undefined;
        if (op === undefined) return;
        const loc = yield* chooseTokenLoc({ ...c, p: op }, 'Walking Roost: onde jogar a sua ficha Bird?');
        if (loc) yield* c.g.playTokenG('TOK-BIRD', op, loc);
      },
    },
  ],
});
