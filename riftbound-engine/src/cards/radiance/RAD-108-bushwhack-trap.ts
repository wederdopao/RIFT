import { registerCard } from '../../engine/script';
import { E, T, playBomb, showOff, showedOff, chooseDestination, chooseTokenLoc } from '../helpers';
import { NO_COST } from '../../engine/types';
import type { Obj } from '../../engine/types';

registerCard({
  code: 'RAD-108',
  keywords: { deploy: true },
  auras: [
    {
      // "you or an ally": no 2v2 o companheiro que controla o campo também ganha o espaço extra
      hideExtra: (g, src, i, p) => {
        const ctrl = g.bfs[i]?.controller;
        return g.bfIndex(src) === i && ctrl != null && !g.isOpp(ctrl, src.controller) && p === ctrl ? 1 : 0;
      },
    },
  ],
});
