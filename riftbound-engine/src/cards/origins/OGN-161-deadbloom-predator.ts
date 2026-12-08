import { registerCard } from '../../engine/script';

// Deflect. Você pode me jogar num campo inimigo ocupado.
// Campo inimigo: controlado por um oponente; ocupado: com alguma unidade (regra 170.11.a). A permissão vale também
// quando a carta é jogada por efeito (Dazzling Aurora: FAQ riftjudge #5654).
registerCard({
  code: 'OGN-161',
  keywords: { deflect: 1 },
  extraPlayBfs: (g, self, p) => {
    return g.bfs.map((_, i) => i).filter((i) => {
      const ctl = g.bfs[i].controller;
      return ctl !== null && g.isOpp(ctl, p) && g.unitsAtBf(i).length > 0;
    });
  },
});
