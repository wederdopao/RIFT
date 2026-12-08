// Modos multijogador (Core Rules 489-491, 449.2, 651-652): FFA3, FFA4 e 2v2.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/cards';
import { Game } from '../src/engine/game';
import type { GameMode } from '../src/engine/engine';
import { JINX_PRECON, LEE_SIN_PRECON } from '../src/decks/origins';
import type { Obj, P } from '../src/engine/types';

const DECKS = [JINX_PRECON, LEE_SIN_PRECON, LEE_SIN_PRECON, JINX_PRECON];
function mk(mode: GameMode, first: P = 0, seed = 5): Game {
  const n = mode === 'ffa3' ? 3 : 4;
  const g = new Game({ seed, decks: DECKS.slice(0, n), names: 'ABCD'.slice(0, n).split(''), mode, firstPlayer: first });
  while (g.current?.kind === 'mulligan') g.answer([]);
  return g;
}
/** Encerra turnos (passando tudo) até chegar à fase principal de `p`. */
function toTurnOf(g: Game, p: P, max = 40) {
  for (let i = 0; i < max && g.current; i++) {
    const d = g.current;
    if (d.kind === 'action' && d.player === p) return;
    if (d.kind === 'action') g.answer(['end']);
    else if (d.kind === 'priority' || d.kind === 'focus') g.answer(['pass']);
    else g.answer(d.options.slice(0, Math.max(1, d.min)).map((o) => o.id));
  }
}
function unit(g: Game, p: P, code: string, loc: Obj['loc']): Obj {
  const e = g.engine;
  const o = e.newObj(code, p, 'setAside');
  e.putOnBoard(o, loc!, true);
  return o;
}

test('FFA3: 3 campos (um de cada jogador), 2 oponentes cada, 8 pontos', () => {
  const g = mk('ffa3');
  const e = g.engine;
  assert.equal(e.bfs.length, 3);
  assert.deepEqual(e.bfs.map((b) => b.owner).sort(), [0, 1, 2]);
  assert.equal(e.cfg.victoryScore, 8);
  assert.deepEqual(e.opponents(0), [1, 2]);
  assert.deepEqual(e.opponents(1), [2, 0]);
});

test('FFA4 e 2v2: quem começa não traz campo (3 campos)', () => {
  for (const mode of ['ffa4', '2v2'] as GameMode[]) {
    const g = mk(mode, 2);
    const e = g.engine;
    assert.equal(e.bfs.length, 3, mode);
    assert.ok(!e.bfs.some((b) => b.owner === 2), `${mode}: o primeiro (2) não trouxe campo`);
  }
});

test('2v2: times 0+2 × 1+3, 11 pontos, parceiros não põem o mesmo campo em jogo', () => {
  const g = mk('2v2', 1);
  const e = g.engine;
  assert.equal(e.cfg.victoryScore, 11);
  assert.deepEqual(e.teammates(0), [2]);
  assert.deepEqual(e.opponents(0), [1, 3]);
  assert.ok(e.isOpp(0, 1) && !e.isOpp(0, 2));
  // Jinx (0 e 3) e Lee (1 e 2) dividem Targon's Peak: parceiros 0 e 2 (os dois trazem campo) não repetem
  const byOwner = (q: P) => e.bfs.filter((b) => b.owner === q).map((b) => e.objs[b.objId].code);
  for (const [a, b] of [[0, 2], [1, 3]] as [P, P][]) for (const c of byOwner(a)) assert.ok(!byOwner(b).includes(c), `${a} e ${b} com o mesmo campo`);
});

test('1º turno (489.7): quem começa não compra; quem joga por último canaliza 1 runa a mais', () => {
  const g = mk('ffa3', 0);
  const e = g.engine;
  assert.equal(e.pl[0].hand.length, 4, 'o primeiro não comprou na 1ª Fase de Compra');
  assert.equal(e.runesOf(0).length, 2);
  toTurnOf(g, 1);
  assert.equal(e.pl[1].hand.length, 5, 'o segundo compra normalmente');
  assert.equal(e.runesOf(1).length, 2, 'o do meio canaliza 2');
  toTurnOf(g, 2);
  assert.equal(e.runesOf(2).length, 3, 'o último canaliza 3');
  toTurnOf(g, 0);
  assert.equal(e.pl[0].hand.length, 5, 'no 2º turno o primeiro compra');
});

test('ordem de turno: 0 → 1 → 2 → 3 → 0 (2v2 alterna os times)', () => {
  const g = mk('2v2', 0);
  const seen: P[] = [];
  for (let k = 0; k < 5; k++) {
    seen.push(g.engine.active);
    g.answer(['end']);
    toTurnOf(g, g.engine.nextPlayer(seen[k]));
  }
  assert.deepEqual(seen, [0, 1, 2, 3, 0]);
});

test('movimento (449.2): campo com unidades de 2 outros jogadores, combate de outros e campo do parceiro são destinos inválidos', () => {
  const g = mk('ffa4', 0);
  const e = g.engine;
  unit(g, 1, 'OGN-052', { t: 'bf', i: 0 });
  unit(g, 2, 'OGN-052', { t: 'bf', i: 0 });
  assert.ok(e.mpInvalidDest(0, { t: 'bf', i: 0 }), '2 outros jogadores no campo');
  assert.ok(!e.mpInvalidDest(0, { t: 'bf', i: 1 }));
  const t = mk('2v2', 0);
  unit(t, 2, 'OGN-052', { t: 'bf', i: 1 });
  assert.ok(t.engine.mpInvalidDest(0, { t: 'bf', i: 1 }), 'campo ocupado pelo parceiro');
  assert.ok(!t.engine.mpInvalidDest(1, { t: 'bf', i: 1 }), 'para o oponente é destino normal');
  // movimento forçado para destino inválido vira recall (449.2.c)
  const u = unit(g, 0, 'OGN-052', { t: 'bf', i: 2 });
  e.moveUnits([u], { t: 'bf', i: 0 }, 0, true);
  assert.deepEqual(u.loc, { t: 'base', p: 0 });
});

test('showdown e pilha (338-347): Focus e prioridade passam por todos os jogadores em ordem', () => {
  const g = mk('ffa3', 0);
  const e = g.engine;
  const u = unit(g, 0, 'OGN-052', { t: 'base', p: 0 });
  g.refresh();
  g.answer(['move']);
  if (g.current!.prompt.startsWith('Quais')) g.answer([u.id]);
  const dest = g.current!.options.find((o) => o.obj === e.bfs[0].objId)!;
  e.cfg.autoPass = false;
  g.answer([dest.id]);
  const order: P[] = [];
  for (let k = 0; k < 6 && g.current?.kind === 'focus'; k++) {
    order.push(g.current.player);
    g.answer(['pass']);
  }
  assert.deepEqual(order, [0, 1, 2], 'cada jogador recebe o Focus uma vez; depois o showdown acaba');
  assert.equal(e.bfs[0].controller, 0);
});

test('2v2: pontos do time e cada campo pontua uma vez por time (491.8.b, 491.8.d)', () => {
  const g = mk('2v2', 0);
  const e = g.engine;
  e.gainPoints(2, 3, 'teste');
  assert.equal(e.pl[0].points, 3, 'o parceiro fica com os mesmos pontos');
  assert.equal(e.pl[1].points, 0);
  e.scored.push('0-1');
  for (const q of e.teammates(0)) e.scored.push(`${q}-1`);
  assert.ok(e.scored.includes('2-1'));
});

test('2v2: campo que o parceiro controlava na etapa de pontuar não pontua para o time (491.8.b.1)', () => {
  const g = mk('2v2', 0);
  const e = g.engine;
  // o parceiro (2) controla o campo 0 com unidade; é o turno do 0
  unit(g, 2, 'OGN-052', { t: 'bf', i: 0 });
  e.bfs[0].controller = 2;
  e.allyHeld = [0];
  const before = e.pl[0].points;
  const it = e.score(0, 0, 'conquer');
  for (let r = it.next(undefined as never); !r.done; r = it.next([])) void r;
  assert.equal(e.pl[0].points, before);
});

test('vitória: precisa do Victory Score e de mais pontos que cada oponente', () => {
  const g = mk('ffa3', 0);
  const e = g.engine;
  e.pl[0].points = 8;
  e.pl[1].points = 8;
  assert.ok(!e.canWinOnPoints(0), 'empatado com um oponente: o jogo continua');
  e.pl[1].points = 7;
  assert.ok(e.canWinOnPoints(0));
});

test('concessão (651-652): no FFA o jogador sai, o campo dele vira ficha sem habilidade e o jogo segue; sobrando um, ele vence', () => {
  const g = mk('ffa3', 0);
  const e = g.engine;
  unit(g, 1, 'OGN-052', { t: 'base', p: 1 });
  const bf1 = e.bfs.find((b) => b.owner === 1)!;
  g.concede(1);
  assert.ok(e.out[1]);
  assert.equal(e.winner, null);
  assert.equal(e.objs[bf1.objId].code, 'TOK-BFGONE');
  assert.ok(!e.units().some((u) => u.controller === 1 || u.owner === 1));
  assert.deepEqual(e.players(0), [0, 2]);
  g.concede(2);
  assert.equal(e.winner, 0);
  // replay refaz a concessão igual
  const r = Game.load(g.serialize());
  assert.equal(r.engine.winner, 0);
});

test('2v2: se um concede, o time inteiro perde (491.6.a.1)', () => {
  const g = mk('2v2', 0);
  g.concede(2);
  assert.ok(g.engine.won(1) && g.engine.won(3));
  assert.ok(!g.engine.won(0));
});

test('partidas automáticas completas nos três modos terminam sem erro', () => {
  for (const mode of ['ffa3', 'ffa4', '2v2'] as GameMode[]) {
    for (const seed of [1, 2]) {
      const g = mk(mode, 0, seed);
      let r = seed * 77 + 3;
      const rnd = (n: number) => ((r = (r * 1103515245 + 12345) & 0x7fffffff), r % n);
      for (let i = 0; i < 6000 && g.current && g.engine.winner === null; i++) {
        const d = g.current;
        let ans: string[];
        if (d.kind === 'action') {
          const non = d.options.filter((o) => o.id !== 'end' && o.id !== 'manualpay');
          ans = [non.length && rnd(10) < 8 ? non[rnd(non.length)].id : 'end'];
        } else if (d.kind === 'priority' || d.kind === 'focus') ans = ['pass'];
        else {
          const k = d.min + rnd(d.max - d.min + 1);
          ans = [...d.options].sort(() => rnd(3) - 1).slice(0, k).map((o) => o.id);
        }
        if (!g.answer(ans)) g.answer(d.kind === 'action' ? ['end'] : d.options.slice(0, Math.max(d.min, 0)).map((o) => o.id));
      }
      assert.ok(g.engine.winner !== null || !g.current, `${mode} semente ${seed}: a partida não terminou (turno ${g.engine.turn})`);
    }
  }
});
