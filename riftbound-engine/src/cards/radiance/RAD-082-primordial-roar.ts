import { registerCard } from '../../engine/script';
import { E, T, playBomb, showOff, showedOff, chooseDestination, chooseTokenLoc } from '../helpers';
import { NO_COST } from '../../engine/types';
import type { Obj } from '../../engine/types';

registerCard({
  code: 'RAD-082',
  asPlayed: showOff((g, o) => g.isUnit(o), 'Show Off uma unidade'),
  spell: {
    label: 'Primordial Roar',
    targets: [{ prompt: 'Primordial Roar: dano em qual unidade?' }],
    resolve: function* (c) {
      const u = c.targets[0][0];
      const info = showedOff(c);
      if (!u || u.zone !== 'board' || !info) return;
      // Patch notes das Core Rules do Radiance (832.1.d.1): o que foi mostrado fica travado no momento do Show Off —
      // o Might anotado vale mesmo que a unidade volte para a mão (Star-Crossed) ou seja descartada (Lunar Boon), e
      // mudanças de Might depois não mudam o dano.
      const m = info.might;
      if (m > 0) c.g.dealDamage(u, m, c.self);
    },
  },
});
