import { registerCard } from '../../engine/script';
import type { Engine } from '../../engine/engine';
import type { P } from '../../engine/types';

// gear aliado: no 2v2 inclui os do companheiro (489.8.e)
const friendlyGear = (g: Engine, p: P) => g.board().filter((o) => g.isGear(o) && g.isFriendly(o, p));

// Como custo adicional para me jogar, devolva um gear aliado para a mão do dono (custo: não é alvo, regra 355.10.c).
registerCard({
  code: 'SFD-044',
  mandatoryCost: {
    label: 'Legion Quartermaster: é preciso devolver um gear seu para a mão para jogá-lo.',
    canPay: (g, self, p) => friendlyGear(g, p).length > 0,
    pay: function* (c) {
      const gs = friendlyGear(c.g, c.p);
      if (!gs.length) return false;
      const [o] = yield* c.g.chooseObj(c.p, 'Legion Quartermaster: devolver qual gear aliado para a mão (custo adicional)?', gs);
      c.g.returnToHand(o);
      return true;
    },
  },
});
