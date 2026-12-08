import { registerCard } from '../../engine/script';
import { NO_COST } from '../../engine/types';
import { E, T, chooseTokenLoc } from '../helpers';
import { runes, hasDomain, empowerAbility } from './_ha';

// Oasis Raider
registerCard({
  code: 'VEN-006',
  triggers: [
    {
      on: 'beginStart',
      label: '+2 Might e Ganking (menos runas que um oponente)',
      cond: (c, ev) => ev.player === c.p && c.g.opponents(c.p).some((q) => runes(c.g, c.p) < runes(c.g, q)),
      resolve: function* (c) {
        c.g.giveMight(c.self, 2);
        c.g.giveKw(c.self, { ganking: true });
      },
    },
  ],
});
