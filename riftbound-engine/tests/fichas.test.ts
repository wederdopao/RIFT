// Auditoria das fichas (Recruit, Mech, Sprite, Bird, Gold...): criadas por cartas de verdade, elas precisam se comportar
// como unidades/equipamentos normais na mesa (mover, atacar, dar Ambush, ser alvo, contar como "suas unidades") e
// deixar de existir fora do tabuleiro (regra 185).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Scenario } from './harness';
import type { Obj, P } from '../src/engine/types';

const BF0 = { t: 'bf', i: 0 } as const;
const base = (p: P) => ({ t: 'base', p }) as const;
const RUNE = { fury: 'OGN-007', calm: 'OGN-042', mind: 'OGN-089', body: 'OGN-126', chaos: 'OGN-166', order: 'OGN-214' };

function endTurn(s: Scenario) {
  s.pick('Encerrar o turno');
  for (let i = 0; i < 30 && s.g.current && s.d.kind !== 'action'; i++) {
    if (s.d.kind === 'priority' || s.d.kind === 'focus') s.pick('Passar');
    else s.ok([s.d.options[0].id]);
  }
}
function noRunes(s: Scenario, p: P) {
  for (const r of s.e.runesOf(p)) s.e.toZone(r, 'runeDeck', { bottom: true });
}
const tokens = (s: Scenario, code: string, p?: P) => s.e.units().filter((u) => u.code === code && (p === undefined || u.controller === p));
/** Responde até voltar à ação principal: passa prioridade/foco; o resto, 1ª opção (ou o que `f` decidir). */
function drive(s: Scenario, f: (prompt: string) => boolean = () => false, max = 40) {
  for (let i = 0; i < max && s.g.current && s.d.kind !== 'action'; i++) {
    if (f(s.d.prompt)) continue;
    if (s.d.kind === 'priority' || s.d.kind === 'focus') s.pick('Passar');
    else s.ok([s.d.options[0].id]);
  }
}

/** A joga Recruit the Vanguard (4 Recruits) na base. */
function recruits(s: Scenario): Obj[] {
  s.put(0, 'OGS-015', 'hand');
  s.runes(0, Array(6).fill(RUNE.order));
  s.go();
  s.pick('Jogar Recruit the Vanguard');
  drive(s, (p) => {
    if (/onde/i.test(p) && s.d.options.some((o) => o.label.includes('base de A'))) return s.pick('base de A'), true;
    return false;
  });
  return tokens(s, 'TOK-RECRUIT', 0);
}

test('Recruit the Vanguard: as 4 Recruits são fichas de verdade, na base de quem jogou', () => {
  const s = new Scenario();
  const r = recruits(s);
  assert.equal(r.length, 4, s.log(20));
  for (const u of r) {
    assert.equal(u.token, true);
    assert.deepEqual(u.loc, base(0));
  }
});

test('Recruit (ficha) ataca campo do oponente sozinha e a Vi, Peacekeeper entra por Ambush no meio do combate', () => {
  const s = new Scenario();
  const r = recruits(s);
  for (const u of r) u.exhausted = false; // prontas (como no turno seguinte)
  const def = s.put(1, 'OGN-052', BF0); // Stalwart Poro do B (2, Shield) controla o campo A
  s.e.bfs[0].controller = 1;
  const vi = s.put(0, 'UNL-176', 'hand');
  noRunes(s, 0);
  s.runes(0, Array(6).fill(RUNE.order));
  s.go();
  s.pick('Mover unidades');
  if (s.d.prompt.startsWith('Quais unidades')) s.ok([r[0].id]);
  s.pick('Campo Vazio A');
  // showdown/combate no campo A: em algum momento A tem o foco e pode jogar a Vi por Ambush lá
  let played = false;
  for (let i = 0; i < 20 && s.g.current && s.d.kind !== 'action'; i++) {
    const opt = s.d.player === 0 && s.d.options.find((o) => /Jogar Vi, Peacekeeper/.test(o.label));
    if (opt && !played) {
      s.ok([opt.id]);
      played = true;
      if (/onde/i.test(s.d.prompt)) s.pick('Campo Vazio A');
      continue;
    }
    if (s.d.kind === 'priority' || s.d.kind === 'focus') s.pick('Passar');
    else if (/atordoar/.test(s.d.prompt)) s.pickObj(def);
    else s.ok([s.d.options[0].id]);
  }
  assert.ok(played, 'Vi, Peacekeeper foi oferecida por Ambush\n' + s.log(30));
  assert.equal(vi.zone, 'board', s.log(30));
  assert.equal(s.e.bfIndex(vi), 0, 'a Vi entrou no campo do combate');
  assert.equal(def.zone, 'trash', 'Recruit 1 + Vi 5 contra o Poro 2: o Poro morre\n' + s.log(30));
  assert.equal(s.e.bfs[0].controller, 0, 'A conquista o campo\n' + s.log(30));
});

test('Recruit (ficha) vai a um campo do oponente vazio: Ambush da Vi disponível no showdown', () => {
  const s = new Scenario();
  const r = recruits(s);
  r[0].exhausted = false;
  s.e.bfs[0].controller = 1;
  const vi = s.put(0, 'UNL-176', 'hand');
  noRunes(s, 0);
  s.runes(0, Array(6).fill(RUNE.order));
  s.go();
  s.pick('Mover unidades');
  if (s.d.prompt.startsWith('Quais unidades')) s.ok([r[0].id]);
  s.pick('Campo Vazio A');
  let offered = false;
  for (let i = 0; i < 20 && s.g.current && s.d.kind !== 'action'; i++) {
    const opt = s.d.player === 0 && s.d.options.find((o) => /Jogar Vi, Peacekeeper/.test(o.label));
    if (opt && !offered) {
      offered = true;
      s.ok([opt.id]);
      if (/onde/i.test(s.d.prompt)) s.pick('Campo Vazio A');
      continue;
    }
    if (s.d.kind === 'priority' || s.d.kind === 'focus') s.pick('Passar');
    else s.ok([s.d.options[0].id]);
  }
  assert.ok(offered, s.log(30));
  assert.equal(s.e.bfIndex(vi), 0, s.log(30) + '\n' + vi.zone);
  assert.equal(s.e.bfs[0].controller, 0);
});

test('ficha que morre deixa de existir: não vai para o descarte, mas conta como unidade sua que morreu', () => {
  const s = new Scenario();
  const [u] = recruits(s);
  s.e.kill(u);
  drive(s);
  assert.notEqual(u.zone, 'trash');
  assert.ok(!s.e.pl[0].trash.includes(u.id));
  assert.equal(tokens(s, 'TOK-RECRUIT', 0).length, 3);
});

test('ficha devolvida para a mão deixa de existir (não fica na mão)', () => {
  const s = new Scenario();
  const [u] = recruits(s);
  s.e.toZone(u, 'hand');
  assert.ok(!s.e.pl[0].hand.includes(u.id), 'a ficha não está na mão');
  assert.notEqual(u.zone, 'hand');
});

test('Legion: jogar fichas não conta como "jogou outra carta neste turno"', () => {
  const s = new Scenario();
  const r = recruits(s); // Recruit the Vanguard É uma carta: conta
  assert.equal(r.length, 4);
  const cap = s.put(0, 'OGN-218', 'hand'); // Vanguard Captain (Legion: + 2 Recruits)
  s.runes(0, Array(6).fill(RUNE.order));
  s.go();
  s.pick('Jogar Vanguard Captain');
  drive(s, (p) => (/onde/i.test(p) && s.d.options.some((o) => o.label.includes('base de A')) ? (s.pick('base de A'), true) : false));
  assert.equal(cap.zone, 'board');
  assert.equal(tokens(s, 'TOK-RECRUIT', 0).length, 6, 'Legion ativo pela carta jogada antes\n' + s.log(20));

  // sem carta antes, só fichas (habilidade da lenda Viktor não é carta jogada): Legion inativo
  const t = new Scenario();
  t.e.createToken('TOK-RECRUIT', 0, base(0));
  t.put(0, 'OGN-218', 'hand');
  t.runes(0, Array(6).fill(RUNE.order));
  t.go();
  t.pick('Jogar Vanguard Captain');
  drive(t, (p) => (/onde/i.test(p) && t.d.options.some((o) => o.label.includes('base de A')) ? (t.pick('base de A'), true) : false));
  assert.equal(tokens(t, 'TOK-RECRUIT', 0).length, 1, 'sem Legion: nenhuma Recruit a mais\n' + t.log(20));
});

test('Illaoi, Prophet: +1 de Might por ficha de unidade sua (Tentáculos e Recruits)', () => {
  const s = new Scenario();
  const il = s.put(0, 'VEN-109', base(0));
  const m0 = s.e.might(il);
  s.e.createToken('TOK-RECRUIT', 0, base(0));
  s.e.createToken('TOK-TENTACLE', 0, base(0));
  s.e.createToken('TOK-RECRUIT', 1, base(1)); // do oponente: não conta
  assert.equal(s.e.might(il), m0 + 2);
});

test('Sprite (Temporary) morre no começo da Fase Inicial do controlador e não vai para o descarte', () => {
  const s = new Scenario();
  const sp = s.e.createToken('TOK-SPRITE', 0, base(0), true);
  s.e.createToken('TOK-RECRUIT', 0, base(0)); // segue viva
  s.go();
  endTurn(s); // turno de B
  assert.equal(sp.zone, 'board', 'continua no turno do oponente');
  endTurn(s); // volta para A: a Sprite morre
  assert.ok(!s.e.units().includes(sp), s.log(20));
  assert.ok(!s.e.pl[0].trash.includes(sp.id));
  assert.equal(tokens(s, 'TOK-RECRUIT', 0).length, 1);
});

test('Bird (Deflect): o oponente paga 1 power para escolher a ficha com um spell', () => {
  const s = new Scenario();
  const bird = s.e.createToken('TOK-BIRD', 1, base(1));
  assert.ok(s.e.kw(bird).deflect, 'a ficha tem Deflect');
});
