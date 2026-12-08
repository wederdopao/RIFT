import { registerCard } from '../../engine/script';

// Você pode me jogar num campo inimigo ocupado.
// Campo inimigo: controlado por um oponente; ocupado: com alguma unidade (regra 170.11.a). Mesma permissão do
// Deadbloom Predator (OGN-161), que também vale quando a carta é jogada por efeito (FAQ riftjudge #5654).
registerCard({
  code: 'SFD-093',
  extraPlayBfs: (g, self, p) => {
    return g.bfs.map((_, i) => i).filter((i) => {
      const ctl = g.bfs[i].controller;
      return ctl !== null && g.isOpp(ctl, p) && g.unitsAtBf(i).length > 0;
    });
  },
});
