import { registerCard } from '../../engine/script';
import { E, T, playBomb, showOff, showedOff, chooseDestination, chooseTokenLoc } from '../helpers';
import { NO_COST } from '../../engine/types';
import type { Obj } from '../../engine/types';

registerCard({
  code: 'RAD-115',
  activated: [
    {
      label: 'Devolver uma unidade aliada; jogar uma unidade com menos Might',
      cost: E(0, 'Chaos'),
      exhaustSelf: true,
      targets: [T.friendlyUnit('Transpositionist: devolver qual unidade aliada para a mão?')],
      resolve: function* (c) {
        const g = c.g;
        const u = c.targets[0][0];
        if (!u || u.zone !== 'board') return;
        const ver = u.zoneVersion;
        const m0 = g.might(u);
        g.returnToHand(u);
        // FAQ do Radiance (26/10/2026; 359.3.e.13): se a volta foi substituída (Gangplank, Naval empoderado: +3 neste
        // turno), "o Might que ela tinha" é lido depois: 6 → 9. Se saiu do tabuleiro, vale a última informação.
        const m = u.zone === 'board' && u.zoneVersion === ver ? g.might(u) : m0;
        const cands = g.pl[c.p].hand.map((id) => g.objs[id]).filter((o) => o && g.isUnit(o) && g.data(o).might < m);
        if (!cands.length || !(yield* g.yesNo(c.p, 'Jogar uma unidade com menos Might, ignorando o custo?'))) return;
        const [card] = yield* g.chooseObj(c.p, 'Transpositionist: jogar qual unidade?', cands);
        // "ignoring its cost": só o custo base vira zero; custos adicionais continuam (356.1.b.1)
        if (card) yield* g.playFromEffect(c.p, card, NO_COST);
      },
    },
  ],
});
