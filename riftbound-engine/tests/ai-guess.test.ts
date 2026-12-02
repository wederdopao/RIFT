// IA com a mão provável do oponente (Difícil): a mão e o deck escondidos dele viram cartas sorteadas da memória de meta
// na simulação — a decisão não pode depender das cartas de verdade dele (sem trapaça).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/cards';
import { Game } from '../src/engine/game';
import { AiPlayer, planAction } from '../src/ai/ai';
import { JINX_PRECON, LEE_SIN_PRECON } from '../src/decks/origins';
import type { P } from '../src/engine/types';

/** Difícil sem limite de tempo (só o orçamento de folhas): a mesma mesa dá sempre a mesma decisão. */
const HARD_NO_CLOCK = { budget: 120, ms: 1e9, myBr: 4, oppBr: 2, turnK: 2, depth: 2, turnMs: 1e9, verifyK: 3, verifyMs: 1e9, guess: 2, oppPlays: 3 };

const NORMAL_NO_CLOCK = { budget: 60, ms: 1e9, myBr: 4, oppBr: 2, turnK: 2, depth: 2, turnMs: 1e9, verifyK: 3, verifyMs: 1e9, guess: 0, oppPlays: 0 };

function midGame(seed: number): Game {
  const g = new Game({ seed, decks: [JINX_PRECON, LEE_SIN_PRECON], names: ['A', 'B'], firstPlayer: 0 });
  const ais = [new AiPlayer(0 as P, 'easy'), new AiPlayer(1 as P, 'easy')];
  // até uma decisão de ação do jogador 0 no turno 5 ou depois
  for (let i = 0; i < 3000 && g.current; i++) {
    const d = g.current;
    if (d.kind === 'action' && d.player === 0 && g.engine.turn >= 5 && g.engine.pl[1].hand.length >= 2) return g;
    g.answer(ais[d.player].decide(g));
  }
  throw new Error('a partida acabou antes do turno 5');
}

test('IA (mão provável): a decisão não muda quando só a mão e o deck de verdade do oponente mudam', () => {
  for (const seed of [11, 23, 37]) {
    const g = midGame(seed);
    const a = planAction(g.engine, 0, HARD_NO_CLOCK);
    const an = planAction(g.engine, 0, NORMAL_NO_CLOCK);
    // troca as cartas escondidas do oponente por outras (mesmo número): a IA não pode perceber
    const e = g.engine;
    for (const id of [...e.pl[1].hand, ...e.pl[1].mainDeck]) if (!e.objs[id].revealed) e.objs[id].code = 'OGN-049';
    const b = planAction(e, 0, HARD_NO_CLOCK);
    assert.deepEqual(b.seq, a.seq, `semente ${seed}: a jogada mudou com a mão de verdade do oponente`);
    assert.deepEqual(planAction(e, 0, NORMAL_NO_CLOCK).seq, an.seq, `semente ${seed} (Normal): a jogada mudou com a mão de verdade do oponente`);
  }
});

test('IA (mão provável): a simulação não mexe na partida de verdade', () => {
  const g = midGame(11);
  const e = g.engine;
  const snap = () => JSON.stringify([e.pl[1].hand, e.pl[1].mainDeck, e.pl[0].mainDeck].map((z) => z.map((id) => e.objs[id].code)));
  const before = snap();
  planAction(e, 0, HARD_NO_CLOCK);
  assert.equal(snap(), before, 'mão/deck do oponente e ordem do próprio deck intactos');
});
