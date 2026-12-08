import { registerCard } from '../../engine/script';

// Quando você me joga, os oponentes não podem jogar cartas neste turno.
registerCard({
  code: 'OGN-026',
  onPlay: [
    {
      label: 'Oponentes não podem jogar cartas neste turno',
      resolve: function* (c) {
        for (const q of c.g.opponents(c.p)) {
          c.g.addEffect({ player: q, flag: 'cantPlay', until: 'turn' });
          c.g.say(`${c.g.pname(q)} não pode jogar cartas neste turno.`, c.p);
        }
      },
    },
  ],
});
