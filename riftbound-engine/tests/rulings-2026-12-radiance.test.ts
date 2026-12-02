// Rulings novos do Radiance (Core Rules 09/10/2026, FAQ do Radiance 26/10, FAQ do Vendetta 14/08) — seção B do
// `docs/BRIEF-RULINGS-2026-12.md`, itens B1–B15 e B20. Cada teste monta a situação do ruling e confere o resultado.
// Rodar: node --import tsx --test tests/rulings-2026-12-radiance.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Scenario, RUNE } from './harness';
import type { Decision, Obj, P } from '../src/engine/types';
import { Game } from '../src/engine/game';
import { scenarioDeck, type ScenarioSetup } from '../src/engine/scenario';
import { banishTopPlayable } from '../src/cards/radiance/_rad';

const BF0 = { t: 'bf', i: 0 } as const;
const base = (p: P) => ({ t: 'base', p }) as const;
const rs = (code: string, n: number) => Array.from({ length: n }, () => code);
const MIND = 'OGN-089';
const ORDER = 'OGN-214';
const YORDLE = 'OGN-087'; // Lecturing Yordle: unidade [2], Might 2, Tank

function setLegend(s: Scenario, p: P, code: string): Obj {
  const z = s.e.newObj(code, p, 'legend');
  s.e.legendOf(p).zone = 'gone';
  s.e.pl[p].legend = z.id;
  return z;
}
function setBf(s: Scenario, i: number, code: string, ctrl: P | null = null) {
  const e = s.e;
  const o = e.newObj(code, (ctrl ?? i) as P, 'battlefieldZone');
  e.bfs[i].objId = o.id;
  e.bfs[i].controller = ctrl;
  e.script(o).bfSetup?.(e, o);
  return o;
}
const pickBy = (d: Decision, re: RegExp) => {
  const o = d.options.find((x) => re.test(x.label));
  if (!o) throw new Error(`sem opção ${re} em: ${d.prompt} → ${d.options.map((x) => x.label).join(' | ')}`);
  return [o.id];
};
/** Passa a prioridade e responde o que vier (com `other`) até voltar a uma decisão de ação. */
function run(s: Scenario, other?: (d: Decision) => string[] | undefined, max = 60) {
  for (let i = 0; i < max && s.g.current && s.d.kind !== 'action'; i++) {
    const d = s.d;
    if (d.kind === 'priority' || d.kind === 'focus') s.pick('Passar');
    else if (d.prompt.startsWith('Distribuir dano')) s.ok([d.options[0].id]);
    else {
      const a = other?.(d);
      if (!a) return;
      s.ok(a);
    }
  }
}

/** Partida montada por `GameConfig.scenario` (começa na fase principal do ativo), com os ajudantes do harness. */
function fromScenario(sc: ScenarioSetup): Scenario {
  const s = new Scenario();
  s.g = new Game({ seed: 1, decks: [scenarioDeck(sc.sides[0], 'A'), scenarioDeck(sc.sides[1], 'B')], names: ['A', 'B'], firstPlayer: sc.first ?? sc.active, scenario: sc });
  return s;
}
const find = (s: Scenario, code: string, owner?: P) => Object.values(s.e.objs).find((o) => o.code === code && (owner === undefined || o.owner === owner) && o.zone !== 'gone')!;
const optOf = (d: Decision, o: Obj) => d.options.find((x) => x.obj === o.id || x.id === o.id);

// ───────────── B1. Ekko, Boy Who Shattered Time + Unlicensed Armory ─────────────
test('B1 Ekko (lenda) + Unlicensed Armory: "Kill me at end of turn" é só deste turno e dispara uma vez só', () => {
  const s = new Scenario();
  const e = s.e;
  const ekko = setLegend(s, 0, 'RAD-139');
  e.empowerObj(ekko, 0);
  const armory = s.put(0, 'OGN-023', base(0));
  const u = s.put(0, YORDLE, 'hand');
  s.put(0, YORDLE, 'hand'); // para descartar no Armory
  s.runes(0, [RUNE.fury]);
  s.go();
  s.pick(/Disempower em mim/);
  run(s);
  s.pick('Jogar Lecturing Yordle'); // [2] → [0]
  run(s, (d) => (/onde\?/.test(d.prompt) ? pickBy(d, /base/i) : undefined));
  assert.equal(u.zone, 'board', s.log());
  s.pick('Unlicensed Armory');
  run(s, (d) => (d.prompt.startsWith('Unlicensed Armory: descarte') ? [d.options[0].id] : d.options.some((o) => o.obj === u.id) ? [d.options.find((o) => o.obj === u.id)!.id] : undefined));
  assert.equal(armory.exhausted, true, s.log());
  // fim do turno: o "Kill me" dispara; o Armory troca a morte por recall (paga [Fury])
  s.pick('Encerrar o turno');
  let asked = 0;
  run(s, (d) => {
    if (/Fury|Armory|pagar/i.test(d.prompt) && d.options.some((o) => /Sim|Pagar/i.test(o.label))) {
      asked++;
      return pickBy(d, /Sim|Pagar/i);
    }
    return undefined;
  });
  assert.equal(asked, 1, 'o Armory perguntou uma vez: ' + s.log(20));
  assert.equal(u.zone, 'board', 'salvo pelo Armory: ' + s.log(20));
  assert.equal(u.loc?.t, 'base');
  // o "Kill me" dado não dispara de novo (nem no turno do oponente nem no próximo turno dele)
  for (let t = 0; t < 2; t++) {
    if (s.d.kind === 'action') s.pick('Encerrar o turno');
    run(s, (d) => (d.player === 1 || d.player === 0 ? [d.options[0].id] : undefined));
  }
  assert.equal(u.zone, 'board', 'o texto dado acabou com o turno: ' + s.log(30));
});

test('B1 Ekko (lenda): se a unidade muda de zona antes do fim do turno, o "Kill me" dado some', () => {
  const s = new Scenario();
  const e = s.e;
  const ekko = setLegend(s, 0, 'RAD-139');
  e.empowerObj(ekko, 0);
  const u = s.put(0, YORDLE, 'hand');
  s.runes(0, [RUNE.calm]);
  s.go();
  s.pick(/Disempower em mim/);
  run(s);
  s.pick('Jogar Lecturing Yordle');
  run(s, (d) => (/onde\?/.test(d.prompt) ? pickBy(d, /base/i) : undefined));
  assert.equal(u.zone, 'board');
  // volta para a mão e é jogada de novo (outro objeto, 124.1): o texto dado não acompanha
  e.toZone(u, 'hand');
  s.runes(0, rs(RUNE.calm, 3));
  s.go();
  s.pick('Jogar Lecturing Yordle');
  run(s, (d) => (/onde\?/.test(d.prompt) ? pickBy(d, /base/i) : undefined));
  assert.equal(u.zone, 'board');
  s.pick('Encerrar o turno');
  run(s);
  assert.equal(u.zone, 'board', s.log(20));
});

// ───────────── B2. Chronobreak ─────────────
test('B2 Chronobreak: cada dono ordena as próprias; as do jogador do turno voltam primeiro, uma de cada vez', () => {
  const s = new Scenario();
  const e = s.e;
  const a1 = s.put(0, YORDLE, base(0));
  const a2 = s.put(0, 'OGN-049', base(0));
  const stolen = s.put(1, YORDLE, base(0)); // dono B, controlada por A (Possession)
  stolen.controller = 0;
  s.put(0, 'RAD-140', 'hand');
  s.runes(0, rs(RUNE.fury, 5));
  const plays: string[] = [];
  const emit0 = e.emit.bind(e);
  e.emit = (ev: any) => {
    if (ev.type === 'play' && ev.obj && [a1, a2, stolen].includes(ev.obj)) plays.push(`${ev.obj.id}:${ev.player}`);
    emit0(ev);
  };
  s.go();
  s.pick('Jogar Chronobreak');
  const askedBy: P[] = [];
  run(s, (d) => {
    if (/quanto Power pagar/.test(d.prompt)) return pickBy(d, /^3$/);
    if (/Chronobreak: banir/.test(d.prompt)) return [a1.id, a2.id, stolen.id];
    if (/qual unidade sua volta agora/.test(d.prompt)) {
      askedBy.push(d.player);
      return [d.options.find((o) => o.obj === a2.id || o.id === a2.id)?.id ?? d.options[0].id];
    }
    return undefined;
  });
  assert.deepEqual(askedBy, [0], 'só A ordena (as dela); a de B é uma só: ' + s.log(20));
  assert.deepEqual(plays, [`${a2.id}:0`, `${a1.id}:0`, `${stolen.id}:1`], s.log(20));
  assert.equal(stolen.controller, 1, 'o dono joga de volta e controla');
});

// ───────────── B3. Transpositionist × Gangplank, Naval ─────────────
test('B3 Transpositionist num Gangplank empoderado de 6: a volta vira +3 neste turno, lê 9 e permite Angler Wyrm (8)', () => {
  const s = new Scenario();
  const e = s.e;
  const gp = s.put(0, 'VEN-086', base(0));
  e.empowerObj(gp, 0);
  s.put(0, 'RAD-115', base(0));
  const wyrm = s.put(0, 'RAD-113', 'hand'); // Angler Wyrm, Might 8
  s.runes(0, [RUNE.chaos]);
  s.go();
  s.pick('Transpositionist');
  run(s, (d) => {
    if (d.options.some((o) => o.obj === gp.id) && /devolver/.test(d.prompt)) return [d.options.find((o) => o.obj === gp.id)!.id];
    if (/menos Might/.test(d.prompt)) return pickBy(d, /Sim/);
    if (/jogar qual unidade/.test(d.prompt)) return [d.options.find((o) => o.obj === wyrm.id || o.id === wyrm.id)!.id];
    if (/onde\?/.test(d.prompt)) return pickBy(d, /base/i);
    return undefined;
  });
  assert.equal(gp.zone, 'board', 'a volta foi substituída');
  assert.equal(e.might(gp), 9);
  assert.equal(wyrm.zone, 'board', 'com 9 lidos, o Angler Wyrm (8) pode ser jogado: ' + s.log(20));
  // o +3 é só neste turno
  s.pick('Encerrar o turno');
  run(s);
  assert.equal(e.might(gp), 6, s.log(10));
});

// ───────────── B4. Orianna, Lady of Clockwork ─────────────
/** B joga o turno 1 e encerra; o turno de A começa e a Lady pergunta (gear escolhido por `pick`). */
function ladyTurn(sc: ScenarioSetup, pick: (s: Scenario) => Obj | undefined) {
  const s = fromScenario(sc);
  s.pick('Encerrar o turno', 1);
  run(s, (d) => {
    if (/pagar \[1\] para escolher um gear/.test(d.prompt)) return pickBy(d, /Sim/);
    if (/Lady of Clockwork: qual gear/.test(d.prompt)) return [optOf(d, pick(s)!)!.id];
    return undefined;
  });
  return s;
}
const LADY_SIDE = (extra: Partial<ScenarioSetup['sides'][0]> = {}) => ({ legend: 'RAD-145', runes: [RUNE.calm], ...extra });
const OPP_SIDE = { legend: 'OGN-257' };

test('B4a Lady of Clockwork: o equipamento anexado escolhido se solta ao virar unidade e fica no local', () => {
  const s = ladyTurn(
    { turn: 1, active: 1, first: 1, sides: [LADY_SIDE({ base: [{ code: YORDLE, gear: ['SFD-133'] }] }), OPP_SIDE], battlefields: [{ code: 'TOK-BFA' }, { code: 'TOK-BFB' }] },
    (s) => find(s, 'SFD-133'),
  );
  const boots = find(s, 'SFD-133');
  const y = find(s, YORDLE, 0);
  assert.equal(s.e.isUnit(boots), true, s.log(20));
  assert.equal(boots.attachedTo, undefined, 'desanexado');
  assert.ok(!(y.attached || []).includes(boots.id));
  assert.equal(s.e.might(boots), 3, 'Might = custo de energia');
  assert.equal(s.e.might(y), 2, 'o bônus de +2 da bota não vale mais para a Yordle');
  // o Equip dele pode até ser ativado, mas não anexa nada (unidade não se anexa; A7)
  assert.equal(s.e.attach(boots, y, 0), false);
});

test('B4b Lady of Clockwork: Deploy num campo do oponente vira unidade na resolução; campo disputado e combate quando a pilha esvazia', () => {
  const s = ladyTurn(
    {
      turn: 1,
      active: 1,
      first: 1,
      sides: [LADY_SIDE(), OPP_SIDE],
      battlefields: [{ code: 'TOK-BFA', controller: 1, units: [['RAD-146'], [YORDLE]] }, { code: 'TOK-BFB' }],
    },
    (s) => find(s, 'RAD-146'),
  );
  const ball = find(s, 'RAD-146');
  const foe = find(s, YORDLE, 1);
  run(s, (d) => (/Distribuir|Atribuir|dano/.test(d.prompt) ? [d.options[0].id] : undefined));
  assert.ok(s.e.log.some((l) => /combate/i.test(l.text)), 'houve combate: ' + s.log(30));
  assert.notEqual(foe.zone, 'board', s.log(30));
  assert.equal(ball.zone, 'board');
  assert.equal(s.e.bfs[0].controller, 0, 'A conquista: ' + s.log(30));
});

test('B4c Lady of Clockwork: ao escolher outro gear, o anterior deixa de ser unidade mas os equipamentos continuam anexados (texto vale); Deploy na base fica na base', () => {
  const sc: ScenarioSetup = { turn: 1, active: 1, first: 1, sides: [LADY_SIDE({ base: ['RAD-146', 'OGN-228', 'SFD-133'] }), OPP_SIDE], battlefields: [{ code: 'TOK-BFA' }, { code: 'TOK-BFB' }] };
  const s0 = fromScenario(sc);
  const lady = s0.e.legendOf(0);
  const ball = find(s0, 'RAD-146');
  const boots = find(s0, 'SFD-133');
  s0.e.makeUnitGear(ball, lady); // a Ball (Deploy) virou unidade antes, na base
  assert.ok(s0.e.attach(boots, ball, 0), 'equipamento anexado ao unit gear');
  assert.equal(s0.e.might(ball), 7);
  s0.pick('Encerrar o turno', 1);
  run(s0, (d) => {
    if (/pagar \[1\] para escolher um gear/.test(d.prompt)) return pickBy(d, /Sim/);
    if (/Lady of Clockwork: qual gear/.test(d.prompt)) return [optOf(d, find(s0, 'OGN-228'))!.id];
    return undefined;
  });
  assert.equal(s0.e.isUnit(ball), false, s0.log(20));
  assert.ok(s0.e.isUnit(find(s0, 'OGN-228')));
  assert.equal(boots.attachedTo, ball.id, 'a bota continua anexada à Ball');
  assert.equal(s0.e.kw(ball).ganking, true, 'o texto da bota continua valendo');
  assert.equal(ball.zone, 'board');
  assert.equal(ball.loc?.t, 'base', 'Deploy na base continua na base');
});

// ───────────── B5. Neeko, Blending In ─────────────
test('B5 Neeko: cada Neeko põe uma lenda escolhida (pronta, carta de lenda); uma de cada no máximo; a 4ª falha; saiu, a lenda some', () => {
  const s = new Scenario();
  const e = s.e;
  e.pl[0].extraLegends = ['OGN-265', 'OGN-253', 'OGN-267'].map((c) => e.newObj(c, 0, 'setAside').id);
  const extras = e.pl[0].extraLegends.map((id) => e.objs[id]);
  const neekos: Obj[] = [];
  const offered: number[] = [];
  const playNeeko = () => {
    const n = s.put(0, 'RAD-167', 'hand');
    neekos.push(n);
    s.runes(0, rs(RUNE.calm, 7));
    s.go();
    s.pick('Jogar Neeko, Blending In');
    run(s, (d) => {
      if (/onde\?/.test(d.prompt)) return pickBy(d, /base/i);
      if (/Neeko: qual lenda/.test(d.prompt)) {
        offered.push(d.options.length);
        return [d.options[0].id];
      }
      return undefined;
    });
    for (const l of extras) if (l.data?.legendWhile === n.id) assert.equal(l.exhausted, false, 'entra pronta');
  };
  playNeeko();
  playNeeko();
  playNeeko();
  assert.deepEqual(offered, [3, 2], 'a lenda já na Legend Zone não é oferecida de novo (a 3ª Neeko só tem uma: automática)');
  assert.ok(extras.every((l) => l.zone === 'legend' && !l.token && e.kind(l) === 'legend'), 'cartas de lenda, não fichas: ' + s.log(20));
  assert.equal(e.legendsOf(0).length, 4);
  playNeeko(); // a 4ª falha: não há lenda escolhida que não esteja na Legend Zone
  assert.equal(e.legendsOf(0).length, 4, s.log(10));
  // a 1ª Neeko sai: a lenda dela deixa de existir (sai da Legend Zone); outra Neeko pode pôr aquela lenda de novo
  // ("at most one legend on the board per legend chosen during deckbuilding")
  const first = extras.find((l) => l.data?.legendWhile === neekos[0].id)!;
  e.killAll([neekos[0]]);
  assert.notEqual(first.zone, 'legend');
  assert.equal(e.legendsOf(0).length, 3);
  playNeeko();
  assert.equal(first.zone, 'legend', s.log(10));
});

test('B5 Neeko: "ready a friendly legend" (Heartening Soul) tem alvo e pode ser qualquer lenda aliada (a da Neeko também)', () => {
  const s = new Scenario();
  const e = s.e;
  e.pl[0].extraLegends = ['OGN-265'].map((c) => e.newObj(c, 0, 'setAside').id);
  const vik = e.objs[e.pl[0].extraLegends[0]];
  const n = s.put(0, 'RAD-167', base(0));
  e.addLegendWhile(0, vik, n);
  vik.exhausted = true;
  e.legendOf(0).exhausted = true;
  s.put(0, 'RAD-040', 'hand');
  s.runes(0, rs(RUNE.calm, 8));
  s.go();
  s.pick('Jogar Heartening Soul');
  let cands = 0;
  run(s, (d) => {
    if (/onde\?/.test(d.prompt)) return pickBy(d, /base/i);
    if (/Heartening Soul: preparar qual lenda/.test(d.prompt)) {
      cands = d.options.length;
      return [optOf(d, vik)!.id];
    }
    return undefined;
  });
  assert.equal(cands, 2, s.log(10));
  assert.equal(vik.exhausted, false);
  assert.equal(e.legendOf(0).exhausted, true);
});

// ───────────── B7. Ahri, Confident ─────────────
function ahriDiscipline(foeCode: string) {
  const s = new Scenario();
  const e = s.e;
  const ahri = s.put(0, 'RAD-038', BF0);
  s.put(0, 'OGN-079', BF0); // Leona, Zealot: inimigas atordoadas aqui -8, mínimo 1
  const foe = s.put(1, foeCode, BF0);
  s.put(0, 'OGN-058', 'hand'); // Discipline: +2 de Might neste turno
  s.runes(0, rs(RUNE.calm, 2));
  s.go();
  e.stun(foe, 0);
  e.checkAuraReduce();
  const m0 = e.might(ahri);
  s.pick('Jogar Discipline');
  run(s, (d) => (optOf(d, foe) ? [optOf(d, foe)!.id] : undefined));
  return { s, gained: e.might(ahri) - m0, foe };
}
test('B7 Ahri, Confident: Discipline numa inimiga atordoada de 1 [M] perto da Leona (-0 → -2) dispara a Ahri', () => {
  const { s, gained, foe } = ahriDiscipline('OGN-096'); // Watchful Sentry, Might 1
  assert.equal(s.e.might(foe), 1, 'a Leona segura em 1');
  assert.equal(gained, 1, s.log(15));
});
test('B7 Ahri, Confident: numa inimiga de 3 [M] que já tinha -2 da Leona, Discipline não dispara a Ahri', () => {
  const { s, gained } = ahriDiscipline('OGN-175'); // Shipyard Skulker, Might 3
  assert.equal(gained, 0, s.log(15));
});
test('B7 Ahri, Confident: -[M] diferente de zero de spell dispara (Stupefy)', () => {
  const s = new Scenario();
  const e = s.e;
  const ahri = s.put(0, 'RAD-038', BF0);
  const foe = s.put(1, 'OGN-175', BF0);
  s.put(0, 'OGN-095', 'hand'); // Stupefy: -1
  s.runes(0, rs(RUNE.calm, 2));
  s.go();
  const m0 = e.might(ahri);
  s.pick('Jogar Stupefy');
  run(s, (d) => (optOf(d, foe) ? [optOf(d, foe)!.id] : undefined));
  assert.equal(e.might(ahri), m0 + 1, s.log(15));
});

// ───────────── B6. Kharox + Neeko do descarte do oponente ─────────────
function kharoxNeeko(withOwn: boolean) {
  const s = new Scenario();
  const e = s.e;
  e.pl[1].extraLegends = ['OGN-265'].map((c) => e.newObj(c, 1, 'setAside').id); // as escolhas do oponente
  if (withOwn) e.pl[0].extraLegends = ['OGN-253'].map((c) => e.newObj(c, 0, 'setAside').id); // A tem Neeko no deck
  s.put(0, 'VEN-114', base(0));
  const neeko = s.put(1, 'RAD-167', 'trash');
  for (let i = 0; i < 3; i++) s.put(1, 'OGN-049', 'deckTop');
  s.runes(0, rs(RUNE.chaos, 8));
  s.go();
  s.pick('Kharox: Empower');
  run(s, (d) => {
    if (/Kharox: jogar uma unidade do descarte/.test(d.prompt)) return pickBy(d, /Sim/);
    if (/Kharox: jogar qual/.test(d.prompt)) return [optOf(d, neeko)!.id];
    if (/onde\?/.test(d.prompt)) return pickBy(d, /base/i);
    if (/Neeko: qual lenda/.test(d.prompt)) return [d.options[0].id];
    return undefined;
  });
  return { s, e, neeko };
}
test('B6 Kharox + Neeko do oponente: quem jogou põe uma das PRÓPRIAS lendas de deckbuilding', () => {
  const { s, e, neeko } = kharoxNeeko(true);
  assert.equal(neeko.zone, 'board', s.log(20));
  assert.equal(neeko.controller, 0);
  const mine = e.objs[e.pl[0].extraLegends![0]];
  assert.equal(mine.zone, 'legend', s.log(20));
  assert.ok(e.legendsOf(0).includes(mine));
  assert.equal(e.objs[e.pl[1].extraLegends![0]].zone, 'setAside', 'as escolhas do oponente não entram');
});
test('B6 Kharox + Neeko do oponente: sem Neeko no próprio deck, a instrução é ignorada', () => {
  const { s, e, neeko } = kharoxNeeko(false);
  assert.equal(neeko.zone, 'board', s.log(20));
  assert.equal(e.legendsOf(0).length, 1);
  assert.equal(e.objs[e.pl[1].extraLegends![0]].zone, 'setAside');
});

// ───────────── B8. Mobilize / Catalyst of Aeons / Seraphic Wyvern ─────────────
function channelSpell(code: string, name: string, runesLeft: number) {
  const s = new Scenario();
  const e = s.e;
  s.put(0, 'RAD-092', base(0)); // Seraphic Wyvern
  // deck de runas com só `runesLeft` runas
  for (const id of [...e.pl[0].runeDeck]) e.toZone(e.objs[id], 'gone' as any);
  e.pl[0].runeDeck = [];
  for (let i = 0; i < runesLeft; i++) e.pl[0].runeDeck.push(e.newObj(MIND, 0, 'runeDeck').id);
  s.put(0, code, 'hand');
  s.runes(0, rs(MIND, 4));
  s.go();
  const hand0 = e.pl[0].hand.length;
  const runes0 = e.runesOf(0).length;
  s.pick('Jogar ' + name);
  run(s);
  return { s, drew: e.pl[0].hand.length - (hand0 - 1), channeled: e.runesOf(0).length - runes0 };
}
test('B8 Mobilize + Seraphic Wyvern com 1 runa no deck de runas: canaliza 1 e não compra (a ação referida é a original)', () => {
  const r = channelSpell('OGN-134', 'Mobilize', 1);
  assert.equal(r.channeled, 1, r.s.log(10));
  assert.equal(r.drew, 0, r.s.log(10));
});
test('B8 Catalyst of Aeons + Seraphic Wyvern com 2 runas no deck de runas: canaliza 2 e não compra', () => {
  const r = channelSpell('OGN-138', 'Catalyst of Aeons', 2);
  assert.equal(r.channeled, 2, r.s.log(10));
  assert.equal(r.drew, 0, r.s.log(10));
});

// ───────────── B9. Meticulous Restorationist + Mordekaiser, Iron Revenant ─────────────
test('B9 Restorationist do descarte pelo gatilho: o [Order] pode ser pago com o Power do Iron Revenant (banindo OUTRA carta do descarte)', () => {
  const s = new Scenario();
  const e = s.e;
  const morde = setLegend(s, 0, 'RAD-143');
  const resto = s.put(0, 'RAD-120', 'trash');
  const fodder = s.put(0, YORDLE, 'trash');
  s.put(0, 'RAD-113', 'hand'); // Angler Wyrm [8]
  s.runes(0, rs(RUNE.chaos, 8));
  s.go();
  s.pick('Jogar Angler Wyrm');
  const banishOpts: string[][] = [];
  run(s, (d) => {
    if (/onde\?/.test(d.prompt)) return pickBy(d, /base/i);
    if (/Restorationist do descarte/.test(d.prompt)) return pickBy(d, /Sim/);
    if (/Usar .*Iron Revenant/.test(d.prompt)) return pickBy(d, /Sim/);
    if (/Iron Revenant: banir qual/.test(d.prompt)) {
      banishOpts.push(d.options.map((o) => o.obj ?? o.id));
      return [optOf(d, fodder)!.id];
    }
    if (/^Como pagar/.test(d.prompt)) return [d.options[0].id];
    return undefined;
  });
  assert.equal(resto.zone, 'board', s.log(20));
  assert.equal(morde.exhausted, true, 'pagou com o Power do Mordekaiser');
  assert.equal(fodder.zone, 'banish');
  for (const opts of banishOpts) assert.ok(!opts.includes(resto.id), 'a carta sendo jogada não está mais no descarte (356.1.a)');
});

// ───────────── B10. Atakhan + Mordekaiser, Iron Revenant ─────────────
function atakhan(trash: string[]) {
  const s = new Scenario();
  const e = s.e;
  const morde = setLegend(s, 0, 'RAD-143');
  const victim = s.put(0, YORDLE, base(0)); // [3]: Atakhan fica [7][O][O][O]
  for (const c of trash) s.put(0, c, 'trash');
  s.put(0, 'UNL-170', 'hand');
  s.runes(0, [...rs(ORDER, 2), ...rs(RUNE.fury, 5)]); // falta um [O]: só o Power do Mordekaiser completa
  s.go();
  return { s, e, morde, victim };
}
test('B10 Atakhan + Mordekaiser: não dá para banir a unidade morta pelo custo adicional para pagar o Power', () => {
  const { s } = atakhan([]);
  assert.ok(!s.d.options.some((o) => /Jogar Atakhan/.test(o.label)), 'sem outra carta no descarte, não há como pagar');
});
test('B10 Atakhan + Mordekaiser: com outra carta no descarte, paga — e a morta pelo custo não é oferecida para banir', () => {
  const { s, morde, victim } = atakhan(['OGN-096']);
  const sentry = Object.values(s.e.objs).find((o) => o.code === 'OGN-096')!;
  s.pick('Jogar Atakhan');
  const banishOpts: string[][] = [];
  run(s, (d) => {
    if (/onde\?/.test(d.prompt)) return pickBy(d, /base/i);
    if (/Matar uma unidade sua/.test(d.prompt)) return pickBy(d, /Sim/);
    if (/Atakhan: matar qual/.test(d.prompt)) return [optOf(d, victim)!.id];
    if (/Usar .*Iron Revenant/.test(d.prompt)) return pickBy(d, /Sim/);
    if (/Iron Revenant: banir qual/.test(d.prompt)) {
      banishOpts.push(d.options.map((o) => o.obj ?? o.id));
      return [optOf(d, sentry)!.id];
    }
    if (/^Como pagar/.test(d.prompt)) return [d.options[0].id];
    return undefined;
  });
  assert.equal(victim.zone, 'trash', s.log(20));
  assert.equal(morde.exhausted, true, s.log(20));
  assert.equal(sentry.zone, 'banish');
  for (const opts of banishOpts) assert.ok(!opts.includes(victim.id), 'a unidade morta pelo custo adicional não pode ser banida para o Power');
  assert.ok(s.e.units().some((u) => u.code === 'UNL-170'), s.log(20));
});

// ───────────── B11. Runeblade Anvil ("até a sua próxima Ending Phase") ─────────────
/** O Anvil sai do tabuleiro no turno `turn` de `active` na fase `phase`; depois confere em quais momentos A pode jogar. */
function anvil(active: P, phase: 'main' | 'ending') {
  const s = new Scenario();
  const e = s.e;
  s.put(0, 'OGN-058', 'deckTop'); // Discipline (Reaction: dá para ver a permissão em qualquer momento)
  s.runes(0, rs(RUNE.calm, 4));
  s.put(0, YORDLE, base(0)); // alvo para a Discipline
  const T = e.turn;
  e.active = active;
  e.phase = phase as any;
  const card = banishTopPlayable({ g: e, p: 0 } as any)!;
  const can = (turn: number, act: P, ph: 'main' | 'ending') => {
    e.turn = turn;
    e.active = act;
    e.phase = ph as any;
    return e.actionOptions(0, 'priority').some((o) => o.obj === card.id && /banida/.test(o.label));
  };
  return { T, can };
}
test('B11 Runeblade Anvil morto no turno do oponente: pode jogar até começar a Ending Phase do seu próximo turno', () => {
  const { T, can } = anvil(1, 'main');
  assert.equal(can(T, 1, 'ending'), true, 'ainda no turno do oponente (Ending dele)');
  assert.equal(can(T + 1, 0, 'main'), true);
  assert.equal(can(T + 1, 0, 'ending'), false, 'acabou quando começou a sua Ending Phase');
});
test('B11 Runeblade Anvil morto no seu turno: NÃO pode na Ending Phase desse mesmo turno', () => {
  const { T, can } = anvil(0, 'main');
  assert.equal(can(T, 0, 'main'), true);
  assert.equal(can(T, 0, 'ending'), false);
  assert.equal(can(T + 1, 1, 'main'), false);
});
test('B11 Runeblade Anvil morto na sua Ending Phase: pode até a Ending Phase do seu próximo turno', () => {
  const { T, can } = anvil(0, 'ending');
  assert.equal(can(T, 0, 'ending'), true);
  assert.equal(can(T + 1, 1, 'main'), true);
  assert.equal(can(T + 2, 0, 'main'), true);
  assert.equal(can(T + 2, 0, 'ending'), false);
});

// ───────────── B12/B13. Baron Nashor + Hunters' Circle / Riven, The Exile ─────────────
function baron(opts: { circle?: boolean; exile?: boolean; runes: number }) {
  const s = new Scenario();
  const e = s.e;
  if (opts.circle) setBf(s, 0, 'RAD-163', 0);
  else e.bfs[0].controller = 0;
  if (opts.exile) setLegend(s, 0, 'RAD-149');
  s.put(0, YORDLE, BF0); // A controla o campo 0
  const b = s.put(0, 'UNL-147', 'hand');
  s.runes(0, rs(RUNE.chaos, opts.runes));
  s.go();
  return { s, e, b };
}
test("B12 Hunters' Circle + Baron Nashor sem Baron Pit: joga por [9][C][C][C] (o desconto vale na finalização)", () => {
  const { s, e, b } = baron({ circle: true, runes: 9 });
  s.pick('Jogar Baron Nashor');
  run(s, (d) => (/onde\?/.test(d.prompt) ? pickBy(d, /Hunters/) : undefined));
  assert.equal(b.zone, 'board', s.log(15));
  const pit = e.bfs.findIndex((x) => e.objs[x.objId].code === 'TOK-BARONPIT');
  assert.ok(pit >= 0);
  assert.equal(e.bfIndex(b), pit, 'entra no Baron Pit');
  // sem o Hunters' Circle, 9 runas não bastam
  const r2 = baron({ runes: 9 });
  assert.ok(!r2.s.d.options.some((o) => /Jogar Baron Nashor/.test(o.label)));
});
test('B13 Riven, The Exile + Baron Nashor jogado num campo que você controla: entra PRONTO no Baron Pit', () => {
  const { s, e, b } = baron({ exile: true, runes: 10 });
  s.pick('Jogar Baron Nashor');
  run(s, (d) => (/onde\?/.test(d.prompt) ? [d.options.find((o) => o.obj === e.bfs[0].objId)!.id] : undefined));
  assert.equal(b.zone, 'board', s.log(15));
  assert.equal(e.objs[e.bfs[e.bfIndex(b)].objId].code, 'TOK-BARONPIT');
  assert.equal(b.exhausted, false, 'as duas substituições se aplicam: pronto no Baron Pit');
});

// ───────────── B14/B15. Riven, Broken Blade ─────────────
function moveTo(s: Scenario, unitIds: string[], bfLabel: string) {
  s.pick('Mover unidades');
  if (s.d.prompt.startsWith('Quais unidades')) s.ok(unitIds);
  if (s.d.prompt.startsWith('Para onde')) s.pick(bfLabel);
}
test('B14 Riven, Broken Blade: o "gastar meu buff" é conferido na RESOLUÇÃO (sem buff nessa hora, nada)', () => {
  const s = new Scenario();
  const e = s.e;
  const riven = s.put(0, 'RAD-043', base(0));
  riven.buffs = 1;
  s.go();
  moveTo(s, [riven.id], e.name(e.bfs[0].objId));
  // o buff some antes de resolver (aqui, à mão): o modo "gastar meu buff" não tem o que gastar e não prepara
  const push0 = e.pushChain.bind(e);
  e.pushChain = (item) => {
    if (/Riven/.test(item.label)) riven.buffs = 0;
    return push0(item);
  };
  run(s, (d) => (/Riven: escolha um/.test(d.prompt) ? pickBy(d, /me preparar/) : undefined));
  assert.equal(riven.exhausted, true, 'sem buff na resolução, não prepara: ' + s.log(15));
});
test('B14 Riven, Broken Blade: quando o gatilho vai para a pilha (finalizado), o buff ainda está lá', () => {
  const s = new Scenario();
  const e = s.e;
  const riven = s.put(0, 'RAD-043', base(0));
  riven.buffs = 1;
  s.go();
  let atPush = -1;
  const push0 = e.pushChain.bind(e);
  e.pushChain = (item) => {
    if (/Riven/.test(item.label)) atPush = riven.buffs;
    return push0(item);
  };
  moveTo(s, [riven.id], e.name(e.bfs[0].objId));
  run(s, (d) => (/Riven: escolha um/.test(d.prompt) ? pickBy(d, /me preparar/) : undefined));
  assert.equal(atPush, 1, 'não gastou ao finalizar: ' + s.log(15));
  assert.equal(riven.buffs, 0, 'gastou ao resolver');
  assert.equal(riven.exhausted, false);
});
test('B15 Riven, Broken Blade + Stellacorn Herder (movimento padrão): o gatilho de exaurir entra na pilha antes do de mover', () => {
  const s = new Scenario();
  const e = s.e;
  const riven = s.put(0, 'RAD-043', base(0));
  const herder = s.put(0, 'SFD-048', base(0));
  s.go();
  const pushed: string[] = [];
  const push0 = e.pushChain.bind(e);
  e.pushChain = (item) => {
    pushed.push(item.label);
    return push0(item);
  };
  moveTo(s, [riven.id, herder.id], e.name(e.bfs[0].objId));
  run(s, (d) => (/Riven: escolha um/.test(d.prompt) ? pickBy(d, /Buff a mim/) : /ordem|primeiro/i.test(d.prompt) ? [d.options[0].id] : undefined));
  const iR = pushed.findIndex((l) => /Riven/.test(l));
  const iH = pushed.findIndex((l) => /Comprar 1/.test(l));
  assert.ok(iR >= 0 && iH >= 0, pushed.join(' | ') + '\n' + s.log(15));
  assert.ok(iR < iH, 'exaurir antes de mover: ' + pushed.join(' | '));
  assert.equal(riven.buffs, 1);
});

// ───────────── B20. Possession + Ekko, Revolutionary (do oponente) ─────────────
test('B20 Possession no Ekko, Revolutionary do oponente: pode usar a habilidade dele (banir e jogar de novo) e o controla quando volta', () => {
  const s = new Scenario();
  const e = s.e;
  const ekko = s.put(1, 'RAD-021', BF0);
  s.put(0, 'OGN-203', 'hand'); // Possession
  s.put(0, YORDLE, 'hand'); // para descartar
  s.runes(0, [...rs(RUNE.chaos, 8), ...rs(RUNE.fury, 2)]);
  s.go();
  s.pick('Jogar Possession');
  run(s, (d) => (optOf(d, ekko) ? [optOf(d, ekko)!.id] : /^Como pagar/.test(d.prompt) ? [d.options[0].id] : undefined));
  assert.equal(ekko.controller, 0, s.log(15));
  assert.equal(ekko.loc?.t, 'base');
  s.pick('Ekko, Revolutionary');
  run(s, (d) => (/descartar qual/.test(d.prompt) ? [d.options[0].id] : undefined));
  assert.equal(ekko.zone, 'board', s.log(15));
  assert.equal(ekko.controller, 0, 'A joga e controla');
  assert.equal(ekko.owner, 1);
  assert.deepEqual(ekko.loc, base(0));
});

