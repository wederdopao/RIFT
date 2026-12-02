// Rulings de dezembro/2026 (docs/BRIEF-RULINGS-2026-12.md), parte do motor: seção A (patch notes das Core Rules do
// Radiance, 09/10/2026) e B16-B19 (Gravity Field / Angler Wyrm / Hunker Down). Um teste (ou mais) por item: monta a
// situação do ruling e confere o resultado. Rodar: npx tsx --test tests/rulings-2026-12-motor.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Scenario } from './harness';
import { Game } from '../src/engine/game';
import { scenarioDeck, type ScenarioSetup } from '../src/engine/scenario';
import type { Decision, Obj, P } from '../src/engine/types';

const BF0 = { t: 'bf', i: 0 } as const;
const BF1 = { t: 'bf', i: 1 } as const;
const base = (p: P) => ({ t: 'base', p }) as const;
const R = { fury: 'OGN-007', calm: 'OGN-042', mind: 'OGN-089', body: 'OGN-126', chaos: 'OGN-166', order: 'OGN-214' };
const rs = (code: string, n: number) => Array.from({ length: n }, () => code);
/** Runas de p que não estão mais prontas no tabuleiro (exauridas ou recicladas para pagar), de um total inicial n. */
const spent = (s: Scenario, p: P, n: number) => n - s.e.runesOf(p).filter((r) => !r.exhausted).length;
/** n runas de cada domínio. */
const all = (n: number) => Object.values(R).flatMap((c) => rs(c, n));

/** Responde decisões até voltar a uma decisão de ação. `h` responde as que quiser; o resto: passar / sim / 1ª opção. */
function run(s: Scenario, h: (d: Decision) => string[] | undefined = () => undefined, max = 120) {
  for (let i = 0; i < max && s.g.current; i++) {
    const d = s.d;
    if (d.kind === 'action' && d.root) return;
    const a = h(d);
    if (a) s.ok(a);
    else if (d.kind === 'priority' || d.kind === 'focus') s.pick('Passar');
    else if (d.kind === 'confirm') s.ok(['yes']);
    else s.ok(d.options.slice(0, Math.max(1, d.min)).map((o) => o.id));
  }
}
const opt = (d: Decision, o: Obj) => d.options.find((x) => x.obj === o.id || x.id === o.id);
const optTxt = (d: Decision, t: string | RegExp) => d.options.find((x) => (typeof t === 'string' ? x.label.includes(t) : t.test(x.label)));
const yes = (d: Decision) => [d.options.find((o) => o.id === 'yes' || o.label === 'Sim')!.id];
const no = (d: Decision) => [d.options.find((o) => o.id === 'no' || o.label === 'Não')!.id];
const isYesNo = (d: Decision) => d.options.length === 2 && d.options.some((o) => o.label === 'Sim');

/** Partida montada pelo GameConfig.scenario (desfazer/jogada ilegal refazem a partida pelas respostas: o estado não se perde). */
function cena(sc: ScenarioSetup): Scenario {
  const s = Object.create(Scenario.prototype) as Scenario;
  s.autoPay = true;
  s.g = new Game({ seed: 1, decks: [scenarioDeck(sc.sides[0], 'A'), scenarioDeck(sc.sides[1], 'B')], names: ['A', 'B'], firstPlayer: sc.active, scenario: sc });
  return s;
}
const LEG = ['OGN-251', 'OGN-257'];
const byCode = (s: Scenario, code: string, p?: P) => Object.values(s.e.objs).filter((o) => o.code === code && (p === undefined || o.controller === p));

/** Encerra o turno de quem está jogando e passa tudo até a próxima decisão de ação. */
function endTurn(s: Scenario, h: (d: Decision) => string[] | undefined = () => undefined) {
  s.pick('Encerrar o turno');
  run(s, h);
}

// ───────────── A1 Deploy ─────────────
test('A1 Deploy: gear com Deploy pode ir para o campo ocupado do inimigo; morre quando ele segura o campo', () => {
  const s = new Scenario();
  const e = s.e;
  s.put(1, 'OGN-049', BF0); // B controla o campo 0 (com unidade)
  const banner = s.put(0, 'RAD-002', 'hand');
  s.runes(0, all(1));
  s.go();
  s.pick('Jogar Banner of Conquest');
  const d = s.d;
  assert.match(d.prompt, /onde\? \(Deploy\)/);
  assert.equal(d.options.length, 2, 'qualquer campo: o do inimigo ocupado e o sem controle');
  s.pick('Campo Vazio A');
  run(s);
  assert.equal(banner.zone, 'board');
  assert.deepEqual(banner.loc, BF0, 'fica no campo (a limpeza não o chama de volta)');
  assert.equal(e.bfs[0].controller, 1);
  endTurn(s); // turno de B: B segura o campo 0 → o Banner de A morre
  assert.equal(banner.zone, 'trash', s.log(20));
});

test('A1 Deploy: segurar o próprio campo não mata o próprio gear com Deploy', () => {
  const s = new Scenario();
  s.put(0, 'OGN-049', BF0);
  const banner = s.put(0, 'RAD-002', BF0);
  s.go();
  endTurn(s);
  endTurn(s); // turno de A de novo: A segura o campo 0
  assert.equal(banner.zone, 'board', s.log(20));
});

// ───────────── A2 Disarm ─────────────
test('A2 Disarm: várias fontes somam num gatilho só (Disarm impresso + Clanging Sentry num Mech pelo Hexplate)', () => {
  const s = new Scenario();
  const e = s.e;
  const peddler = s.put(0, 'RAD-054', base(0)); // Disarm
  const hex = s.put(0, 'SFD-073', base(0)); // "I am a Mech" (texto de efeito)
  e.attach(hex, peddler);
  s.put(0, 'RAD-055', base(0)); // Clanging Sentry: seus Mechs têm Disarm
  const foe = s.put(1, 'OGN-049', BF0); // 5 de Might
  s.go();
  assert.equal(e.kw(peddler).disarm, 2, 'o Mech dado pelo Hexplate é visto pela Sentry (camadas por objeto, A8)');
  s.pick('Mover unidades');
  if (s.d.prompt.startsWith('Quais unidades')) s.ok([peddler.id]);
  s.pick('Campo Vazio A');
  let disarms = 0;
  run(s, (d) => {
    if (/Disarm/.test(d.prompt)) {
      disarms++;
      const o = opt(d, foe);
      return o ? [o.id] : undefined;
    }
    return undefined;
  });
  assert.ok(disarms <= 1, 'no máximo uma escolha de Disarm');
  assert.equal(e.log.filter((l) => /Playful Phantom recebe -2 de Might/.test(l.text)).length, 1, 'um gatilho só, de -2: ' + s.log(30));
  assert.ok(!e.log.some((l) => /recebe -1 de Might/.test(l.text)), s.log(30));
  assert.equal(e.log.filter((l) => /Na pilha: .*Disarm/.test(l.text)).length, 1, s.log(30));
});

// ───────────── A3 Show Off ─────────────
function roar(s: Scenario, shown: Obj, target: Obj) {
  s.pick('Jogar Primordial Roar');
  for (let i = 0; i < 10 && s.d.kind !== 'priority' && !s.d.root; i++) {
    const d = s.d;
    if (isYesNo(d) && /Show Off/.test(d.prompt)) s.ok(yes(d));
    else if (/Show Off/.test(d.prompt)) s.pickObj(shown);
    else if (/dano em qual/.test(d.prompt)) s.pickObj(target);
    else s.ok([d.options[0].id]);
  }
  assert.equal(s.d.kind, 'priority', 'B pode responder (tem uma Reaction)');
}
/** B com uma Reaction na mão e runa para ela: assim ele recebe a prioridade com o Roar na pilha. */
function reactionB(s: Scenario) {
  s.put(1, 'RAD-034', 'hand');
  s.runes(1, rs(R.calm, 1));
}
test('A3 Show Off: o Might mostrado fica travado — a unidade volta para a mão antes da resolução e o dano continua', () => {
  const s = new Scenario();
  const e = s.e;
  const shown = s.put(0, 'RAD-054', base(0)); // 3 de Might
  const wyrm = s.put(1, 'RAD-113', BF0); // 8 de Might
  s.put(0, 'RAD-082', 'hand');
  s.runes(0, rs(R.body, 6));
  reactionB(s);
  s.go();
  roar(s, shown, wyrm);
  e.returnToHand(shown); // como um Star-Crossed em resposta
  run(s);
  assert.equal(shown.zone, 'hand');
  assert.equal(wyrm.damage, 3, s.log(15));
});

test('A3 Show Off: mudanças de Might depois de mostrar não mudam o dano (832.1.d.1)', () => {
  const s = new Scenario();
  const e = s.e;
  const shown = s.put(0, 'RAD-054', base(0)); // 3 de Might
  const wyrm = s.put(1, 'RAD-113', BF0);
  s.put(0, 'RAD-082', 'hand');
  s.runes(0, rs(R.body, 6));
  reactionB(s);
  s.go();
  roar(s, shown, wyrm);
  e.giveMight(shown, 3);
  run(s);
  assert.equal(e.might(shown), 6);
  assert.equal(wyrm.damage, 3, s.log(15));
});

test('A3 Show Off: carta virada para baixo não pode ser mostrada (Gutter Guardian; 811.5.a, 129.4)', () => {
  const s = new Scenario();
  const e = s.e;
  const fd = e.newObj('OGN-213', 0, 'setAside'); // Hidden Blade escondida no campo 0
  fd.zone = 'facedown';
  fd.loc = BF0;
  fd.hiddenTurn = 0;
  e.bfs[0].facedown.push(fd.id);
  const gg = s.put(0, 'RAD-103', 'hand');
  s.runes(0, rs(R.chaos, 3));
  s.go();
  s.pick('Jogar Gutter Guardian');
  const prompts: string[] = [];
  run(s, (d) => {
    prompts.push(d.prompt);
    if (/onde\?/.test(d.prompt)) return [optTxt(d, 'base')!.id];
    return undefined;
  });
  assert.equal(gg.zone, 'board');
  assert.ok(!prompts.some((p) => /Show Off/.test(p)), 'só havia a carta virada: nada para mostrar\n' + prompts.join('\n'));
});

test('A3 Show Off: a carta com Hidden da mão pode ser mostrada (Gutter Guardian)', () => {
  const s = new Scenario();
  const e = s.e;
  const blade = s.put(0, 'OGN-213', 'hand');
  s.put(0, 'RAD-103', 'hand');
  s.runes(0, rs(R.chaos, 3));
  s.go();
  s.pick('Jogar Gutter Guardian');
  run(s, (d) => {
    if (/onde\?/.test(d.prompt)) return [optTxt(d, 'base')!.id];
    if (/Show Off/.test(d.prompt) && opt(d, blade)) return [opt(d, blade)!.id];
    return undefined;
  });
  assert.ok(e.log.some((l) => /faz Show Off com Hidden Blade/.test(l.text)), s.log(10));
  assert.equal(blade.zone, 'hand', 'revelar não tira a carta da mão');
  void e;
});

// ───────────── A4 / A5 cópia ─────────────
test('A4 Cópia: a camada de cópia vem primeiro e só copia o impresso — Mech dado pelo Hexplate e buffs não são copiados', () => {
  const s = new Scenario();
  const e = s.e;
  const peddler = s.put(0, 'RAD-054', base(0)); // 3 de Might, Yordle
  const hex = s.put(0, 'SFD-073', base(0));
  e.attach(hex, peddler);
  peddler.buffs = 1;
  assert.ok(e.hasTag(peddler, 'Mech'));
  assert.equal(e.might(peddler), 3 + 1 + e.data(hex).mightBonus);
  s.put(0, 'UNL-200', 'hand');
  s.runes(0, all(2));
  s.go();
  s.pick('Jogar Mirror Image');
  run(s, (d) => (/copiar/.test(d.prompt) && opt(d, peddler) ? [opt(d, peddler)!.id] : undefined));
  const refl = Object.values(e.objs).find((o) => o.zone === 'board' && o.token && o.code === 'RAD-054');
  assert.ok(refl, 'a Reflection virou uma cópia do Trinket Peddler: ' + s.log(10));
  assert.equal(e.might(refl!), 3, 'Might impresso (o buff não é copiado)');
  assert.ok(!e.hasTag(refl!, 'Mech'), 'o Mech do Hexplate não é copiado');
  assert.ok(e.hasTag(refl!, 'Yordle'));
  assert.ok(e.kw(refl!).temporary, 'o [Temporary] dado depois continua (camadas seguintes)');
  assert.equal(e.kw(refl!).disarm, 1, 'texto copiado (Disarm impresso)');
});

test('A5 Ação "copiar": a ficha a mais do Zilean nasce com os traços impressos, sem efeito de cópia', () => {
  const s = new Scenario();
  const e = s.e;
  s.put(0, 'UNL-086', BF0); // Zilean, Time Mage num campo
  s.put(0, 'RAD-127', 'hand'); // Rousing Display: duas fichas Recruit
  s.runes(0, rs(R.order, 5));
  s.go();
  s.pick('Jogar Rousing Display');
  run(s, (d) => (/Zilean/.test(d.prompt) && isYesNo(d) ? yes(d) : undefined));
  const recruits = e.units().filter((u) => u.token && u.controller === 0 && /Recruit/.test(e.name(u)));
  assert.equal(recruits.length, 3, s.log(10));
  for (const r of recruits) {
    assert.equal(r.printed, undefined, 'não é cópia: o código é o impresso');
    assert.equal(r.data?.copyWhile, undefined);
    assert.equal(e.might(r), 1);
  }
});

// ───────────── A7 unidades não podem ser anexadas ─────────────
function oriannaMain(s: Scenario, gear: Obj) {
  // A encerra, B encerra; no começo da fase principal de A, a Lady of Clockwork pergunta
  endTurn(s);
  s.pick('Encerrar o turno');
  run(s, (d) => {
    if (/Lady of Clockwork|unit gear/.test(d.prompt) && isYesNo(d)) return yes(d);
    if (/Lady of Clockwork/.test(d.prompt) && opt(d, gear)) return [opt(d, gear)!.id];
    return undefined;
  });
}
test('A7 Unidades não podem ser anexadas: o equipamento escolhido pela Lady of Clockwork se solta ao virar unidade (143.5, 435.1.h)', () => {
  const s = new Scenario();
  const e = s.e;
  e.pl[0].legend = e.newObj('RAD-145', 0, 'legend').id;
  const poro = s.put(0, 'OGN-049', BF0);
  const hex = s.put(0, 'SFD-073', BF0);
  e.attach(hex, poro);
  s.runes(0, all(1));
  s.go();
  oriannaMain(s, hex);
  assert.ok(e.isUnit(hex), s.log(20));
  assert.equal(hex.attachedTo, undefined, 'virou unidade: desanexado');
  assert.ok(!poro.attached?.includes(hex.id));
  assert.equal(e.might(hex), 1, 'Might = custo de energia');
  assert.ok(!e.hasTag(poro, 'Mech'), 'o texto de efeito não vale mais na unidade');
});

test('A7 Equip de um equipamento que é unidade pode ser ativado, mas não anexa nada (718.6)', () => {
  const s = new Scenario();
  const e = s.e;
  e.pl[0].legend = e.newObj('RAD-145', 0, 'legend').id;
  const poro = s.put(0, 'OGN-049', base(0));
  const hex = s.put(0, 'SFD-073', base(0));
  s.runes(0, all(2));
  s.go();
  oriannaMain(s, hex);
  assert.ok(e.isUnit(hex), s.log(20));
  const eq = optTxt(s.d, 'Equipar Experimental Hexplate');
  assert.ok(eq, 'a habilidade de Equip continua ativável: ' + s.d.options.map((o) => o.label).join(' | '));
  s.ok([eq!.id]);
  run(s, (d) => (opt(d, poro) ? [opt(d, poro)!.id] : undefined));
  assert.equal(hex.attachedTo, undefined, 'não anexa nada: ' + s.log(10));
  assert.ok(e.isUnit(hex));
});

test('A7 Weaponmaster escolhendo um equipamento que é unidade não faz nada (nem paga)', () => {
  const s = new Scenario();
  const e = s.e;
  e.pl[0].legend = e.newObj('RAD-145', 0, 'legend').id;
  const hex = s.put(0, 'SFD-073', base(0));
  const vp = s.put(0, 'SFD-099', 'hand'); // Veteran poro, Weaponmaster
  s.runes(0, all(2));
  s.go();
  oriannaMain(s, hex);
  assert.ok(e.isUnit(hex));
  s.pick('Jogar Veteran poro');
  let wmAsked = false;
  run(s, (d) => {
    if (/onde\?/.test(d.prompt)) return [optTxt(d, 'base')!.id];
    if (/Weaponmaster/.test(d.prompt) && isYesNo(d)) {
      wmAsked = true;
      return yes(d);
    }
    if (/Weaponmaster/.test(d.prompt) && opt(d, hex)) return [opt(d, hex)!.id];
    return undefined;
  });
  assert.equal(vp.zone, 'board', s.log(10));
  assert.ok(wmAsked, 'o Hexplate (unidade) é um Equipamento que o gatilho pode escolher: ' + s.log(10));
  assert.equal(hex.attachedTo, undefined);
  assert.ok(e.log.some((l) => /Weaponmaster: Experimental Hexplate é uma unidade/.test(l.text)), s.log(10));
});

// ───────────── A9 pick × choose ─────────────
test('A9 "Pick" não é escolher: apontar uma unidade aliada no Show Off não dispara "quando você escolhe" (Spirit Wheel)', () => {
  const s = new Scenario();
  const e = s.e;
  const sentry = s.put(0, 'RAD-055', base(0)); // Mech
  s.put(0, 'SFD-144', base(0)); // Spirit Wheel
  const ic = s.put(0, 'RAD-011', 'hand');
  s.runes(0, rs(R.fury, 4).concat(rs(R.calm, 2)));
  s.go();
  s.pick('Jogar Incorrigible Construct');
  const prompts: string[] = [];
  run(s, (d) => {
    prompts.push(d.prompt);
    if (/onde\?/.test(d.prompt)) return [optTxt(d, 'base')!.id];
    if (/Show Off/.test(d.prompt) && isYesNo(d)) return yes(d);
    if (/Show Off/.test(d.prompt) && opt(d, sentry)) return [opt(d, sentry)!.id];
    return undefined;
  });
  assert.equal(ic.zone, 'board');
  assert.equal(ic.exhausted, false, 'mostrou: entra pronta');
  assert.ok(!prompts.some((p) => /Spirit Wheel/.test(p)), prompts.join('\n'));
});

// ───────────── A11 ações na finalização ─────────────
test('A11 "Se você mostrou" confere a ação feita na finalização, não quem a fez: Battle Preparations roubada continua "mostrada"', () => {
  const s = new Scenario();
  const e = s.e;
  s.put(0, 'SFD-144', base(0)); // gear de A para o Show Off
  const unit = s.put(1, 'OGN-049', base(1));
  s.put(0, 'RAD-032', 'hand');
  s.runes(0, rs(R.calm, 2));
  s.put(1, 'OGN-080', 'hand');
  s.runes(1, rs(R.calm, 7));
  for (let k = 0; k < 2; k++) s.put(1, R.calm, base(1), { ready: false }); // duas runas de B já exauridas
  s.go();
  s.pick('Jogar Battle Preparations');
  for (let i = 0; i < 8 && s.d.kind !== 'priority'; i++) {
    const d = s.d;
    if (isYesNo(d) && /Show Off/.test(d.prompt)) s.ok(yes(d));
    else if (opt(d, unit)) s.pickObj(unit);
    else s.ok([d.options[0].id]);
  }
  s.pick('Jogar Mystic Reversal', 1);
  let chosen: Obj[] = [];
  run(s, (d) => {
    if (/novas escolhas/.test(d.prompt) && isYesNo(d)) return yes(d);
    if (d.player === 1 && opt(d, unit) && !/runas/.test(d.prompt)) return [opt(d, unit)!.id];
    if (d.player === 1 && /preparar quais runas/.test(d.prompt)) {
      chosen = d.options.map((o) => e.objs[o.obj!]).filter((r) => r && r.controller === 1 && r.exhausted).slice(0, 2);
      return chosen.map((r) => opt(d, r)!.id);
    }
    return undefined;
  });
  assert.equal(chosen.length, 2, 'B (novo controlador) ainda "mostrou": as runas fazem parte das escolhas: ' + s.log(40));
  for (const r of chosen) assert.equal(r.exhausted, false, s.log(15));
  assert.ok(e.log.some((l) => /B prepara 2 runa/.test(l.text)), s.log(15));
});

// ───────────── A12 novas escolhas ─────────────
test('A12 Novas escolhas: todas são refeitas; repetir o mesmo alvo dispara "quando escolhido" de novo (Irelia, Fervent)', () => {
  const s = new Scenario();
  const e = s.e;
  const irelia = s.put(1, 'SFD-057', base(1)); // 4 de Might; "When you choose or ready me, +1"
  s.put(0, 'RAD-032', 'hand'); // Battle Preparations: +2 numa unidade
  s.runes(0, rs(R.calm, 3)); // 2 + Deflect
  s.put(1, 'OGN-080', 'hand');
  s.runes(1, rs(R.calm, 7));
  s.go();
  s.pick('Jogar Battle Preparations');
  for (let i = 0; i < 8 && s.d.kind !== 'priority'; i++) {
    const d = s.d;
    if (opt(d, irelia)) s.pickObj(irelia);
    else if (isYesNo(d)) s.ok(no(d));
    else s.ok([d.options[0].id]);
  }
  assert.equal(e.might(irelia), 4, 'A escolheu: não é "você" (controlador da Irelia)');
  s.pick('Jogar Mystic Reversal', 1);
  const prompts: string[] = [];
  run(s, (d) => {
    prompts.push(d.prompt);
    if (/novas escolhas/.test(d.prompt) && isYesNo(d)) return yes(d);
    if (opt(d, irelia) && !/Mystic/.test(d.prompt)) return [opt(d, irelia)!.id];
    return undefined;
  });
  assert.equal(prompts.filter((p) => /novas escolhas/.test(p)).length, 1, 'uma pergunta só (não dá para refazer só uma parte): ' + prompts.join(' / '));
  assert.equal(e.might(irelia), 4 + 1 + 2, 'escolhida de novo (mesmo alvo) → gatilho; depois +2: ' + s.log(15));
});

test('A12 Novas escolhas: recusar mantém todas as escolhas (Charm roubado erra o alvo)', () => {
  const s = new Scenario();
  const mine = s.put(1, 'OGN-065', BF0);
  s.put(0, 'OGN-065', BF1);
  s.put(0, 'OGN-043', 'hand');
  s.runes(0, rs(R.calm, 2));
  s.put(1, 'OGN-080', 'hand');
  s.runes(1, rs(R.calm, 7));
  s.go();
  s.pick('Jogar Charm');
  s.maybeObj(mine);
  s.pick('base de B');
  s.pick('Jogar Mystic Reversal', 1);
  const prompts: string[] = [];
  run(s, (d) => {
    prompts.push(d.prompt);
    return isYesNo(d) ? no(d) : undefined;
  });
  assert.equal(prompts.filter((p) => /novas escolhas/.test(p)).length, 1, prompts.join(' / '));
  assert.deepEqual(mine.loc, BF0, s.log(10));
});

// ───────────── A13 item pendente não é alvo ─────────────
test('A13 Item pendente na pilha não é alvo legal: Mystic Reversal sendo jogado não escolhe a si mesmo', () => {
  const s = new Scenario();
  const e = s.e;
  const foe = s.put(1, 'OGN-065', BF0);
  const charm = s.put(0, 'OGN-043', 'hand');
  s.runes(0, rs(R.calm, 2));
  const mr = s.put(1, 'OGN-080', 'hand');
  s.runes(1, rs(R.calm, 7));
  s.go();
  s.pick('Jogar Charm');
  s.maybeObj(foe);
  s.pick('base de B');
  s.pick('Jogar Mystic Reversal', 1);
  // durante a jogada (pendente), o Mystic Reversal não está entre os candidatos
  if (s.d.prompt.includes('ganhar o controle')) assert.ok(!opt(s.d, mr), s.d.options.map((o) => o.label).join(' | '));
  const item = e.chain.find((it) => it.cardId === mr.id);
  if (item) assert.deepEqual(item.targetIds[0], [charm.id]);
  run(s, (d) => (isYesNo(d) ? no(d) : undefined));
  assert.ok(e.log.some((l) => /B ganha o controle de Charm/.test(l.text)), s.log(10));
});

// ───────────── A14 Empower várias vezes ─────────────
test('A14 Empower: com permissão de várias vezes não há "só se não Empowered"; ativar no máximo é permitido e não faz nada', () => {
  const s = new Scenario();
  const e = s.e;
  const kayle = s.put(0, 'VEN-134', base(0));
  for (let k = 0; k < 3; k++) e.empowerObj(kayle, 0);
  assert.equal(e.empowerCount(kayle), 3);
  s.runes(0, rs(R.order, 3));
  s.go();
  const act = optTxt(s.d, /Kayle.*Empower/);
  assert.ok(act, 'pode ativar no máximo: ' + s.d.options.map((o) => o.label).join(' | '));
  s.ok([act!.id]);
  run(s);
  assert.equal(e.empowerCount(kayle), 3, 'não passa de 3');
  assert.equal(e.might(kayle), 3 + 6);
  assert.equal(e.runesOf(0).filter((r) => r.exhausted).length, 3, 'o custo foi pago');
});

// ───────────── A15 ignorada × anulada ─────────────
test('A15 Hidden Blade × Flash em resposta: a unidade foi para a base (alvo ilegal) → instrução ignorada, ninguém compra', () => {
  const s = new Scenario();
  const e = s.e;
  const u = s.put(1, 'OGN-049', BF0);
  s.put(0, 'OGN-213', 'hand');
  s.runes(0, rs(R.order, 2));
  s.put(1, 'OGS-011', 'hand');
  s.runes(1, rs(R.chaos, 2));
  s.go();
  const hand1 = e.pl[1].hand.length;
  s.pick('Jogar Hidden Blade');
  s.maybeObj(u);
  run(s, (d) => {
    if (d.player === 1 && d.kind === 'priority' && optTxt(d, 'Jogar Flash')) return [optTxt(d, 'Jogar Flash')!.id];
    if (d.player === 1 && opt(d, u)) return [opt(d, u)!.id];
    return undefined;
  });
  assert.deepEqual(u.loc, base(1), s.log(15));
  assert.equal(u.zone, 'board');
  assert.equal(e.pl[1].hand.length, hand1 - 1, 'jogou o Flash e não comprou 2: ' + s.log(15));
});

test('A15 Hidden Blade × Zhonya\'s Hourglass em resposta: a morte é substituída (anulada) → o controlador compra 2', () => {
  const s = new Scenario();
  const e = s.e;
  const u = s.put(1, 'OGN-049', BF0);
  const z = e.newObj('OGN-077', 1, 'setAside'); // Zhonya's escondida no campo 0
  z.zone = 'facedown';
  z.loc = BF0;
  z.hiddenTurn = 0;
  e.bfs[0].facedown.push(z.id);
  s.put(0, 'OGN-213', 'hand');
  s.runes(0, rs(R.order, 2));
  s.go();
  const hand1 = e.pl[1].hand.length;
  s.pick('Jogar Hidden Blade');
  s.maybeObj(u);
  run(s, (d) => {
    if (d.player === 1 && d.kind === 'priority' && optTxt(d, /Jogar Zhonya/)) return [optTxt(d, /Jogar Zhonya/)!.id];
    return undefined;
  });
  assert.equal(u.zone, 'board', s.log(15));
  assert.deepEqual(u.loc, base(1));
  assert.equal(z.zone, 'trash');
  assert.equal(e.pl[1].hand.length, hand1 + 2, s.log(15));
});

test('A15 Ride the Wind em Vilemaw\'s Lair: o movimento é impossível (anulado) → a unidade ainda é preparada', () => {
  const s = new Scenario();
  const e = s.e;
  e.bfs[0].objId = e.newObj('OGN-295', 0, 'battlefieldZone').id; // Vilemaw's Lair
  const u = s.put(0, 'OGN-049', BF0, { ready: false });
  s.put(0, 'OGN-173', 'hand');
  s.runes(0, rs(R.chaos, 2));
  s.go();
  s.pick('Jogar Ride the Wind');
  s.maybeObj(u);
  run(s, (d) => (/para onde\?/.test(d.prompt) ? [optTxt(d, 'base')!.id] : undefined));
  assert.deepEqual(u.loc, BF0, s.log(10));
  assert.equal(u.exhausted, false, s.log(10));
});

// ───────────── A16 exigências e restrições ─────────────
test('A16 Temporal Breach + Dragon Roost com Elder Dragon: duas exigências contraditórias → o jogador escolhe uma', () => {
  const s = new Scenario();
  const e = s.e;
  e.bfs[1].objId = e.newObj('VEN-157', 1, 'battlefieldZone').id; // Dragon Roost no campo 1
  const elder = s.put(0, 'UNL-118', BF0);
  s.put(0, 'VEN-066', 'hand');
  s.runes(0, rs(R.mind, 2).concat(rs(R.body, 2)));
  s.go();
  s.pick('Jogar Temporal Breach');
  s.maybeObj(elder);
  let offered: string[] = [];
  run(s, (d) => {
    if (/Jogar Elder Dragon onde\?/.test(d.prompt)) {
      offered = d.options.map((o) => o.label);
      return [optTxt(d, 'custo adicional')!.id];
    }
    return undefined;
  });
  assert.equal(offered.length, 2, 'o mesmo local ou o Dragon Roost pagando [A][A]: ' + offered.join(' | ') + '\n' + s.log(15));
  assert.equal(elder.zone, 'board', s.log(15));
  assert.deepEqual(elder.loc, BF1);
  assert.ok(e.log.some((l) => /A paga 0 de energia \+ 2 power/.test(l.text)), 'ignorando o custo; só o [A][A] do Dragon Roost: ' + s.log(15));
});

test('A16 Temporal Breach + Dragon Roost: pode escolher o mesmo local (sem pagar o custo adicional)', () => {
  const s = new Scenario();
  const e = s.e;
  e.bfs[1].objId = e.newObj('VEN-157', 1, 'battlefieldZone').id;
  const elder = s.put(0, 'UNL-118', BF0);
  s.put(0, 'VEN-066', 'hand');
  s.runes(0, rs(R.mind, 2).concat(rs(R.body, 2)));
  s.go();
  s.pick('Jogar Temporal Breach');
  s.maybeObj(elder);
  run(s, (d) => (/Jogar Elder Dragon onde\?/.test(d.prompt) ? [d.options.find((o) => !o.label.includes('custo adicional'))!.id] : undefined));
  assert.equal(elder.zone, 'board', s.log(15));
  assert.deepEqual(elder.loc, BF0);
});

function grimwyrmScene(bf0: string, conquered: boolean): Scenario {
  const s = cena({
    turn: 3,
    active: 0,
    sides: [
      { legend: LEG[0], hand: ['SFD-015'], runes: rs(R.fury, 6) },
      { legend: LEG[1] },
    ],
    battlefields: [
      { code: bf0, controller: 0, units: [['OGN-049'], []] },
      { code: 'TOK-BFB', units: [[], []] },
    ],
  });
  if (conquered) s.e.conqueredThisTurn.push('0-0');
  s.go();
  return s;
}
test('A16 Restrição vence permissão: Perched Grimwyrm não vai para o Dragon Roost sem tê-lo conquistado neste turno', () => {
  const s = grimwyrmScene('VEN-157', false);
  const play = optTxt(s.d, 'Jogar Perched Grimwyrm');
  if (play) {
    const ok = s.g.answer([play.id]);
    if (ok) assert.ok(!(s.d.options.some((o) => /Dragon Roost/.test(o.label))), s.d.options.map((o) => o.label).join(' | '));
  }
  assert.ok(byCode(s, 'SFD-015')[0].zone !== 'board');
  const s2 = grimwyrmScene('VEN-157', true);
  s2.pick('Jogar Perched Grimwyrm');
  run(s2, (d) => (/onde\?/.test(d.prompt) ? [optTxt(d, 'Dragon Roost')!.id] : undefined));
  assert.equal(byCode(s2, 'SFD-015')[0].zone, 'board', s2.log(10));
});

test('A16 Perched Grimwyrm + Rockfall Path: mesmo conquistado neste turno, não dá para jogar lá', () => {
  const s = grimwyrmScene('SFD-216', true);
  const play = optTxt(s.d, 'Jogar Perched Grimwyrm');
  if (play) assert.equal(s.g.answer([play.id]) && s.d.options.some((o) => /Rockfall/.test(o.label)), false);
  assert.notEqual(byCode(s, 'SFD-015')[0].zone, 'board');
});

// ───────────── B16-B19 Gravity Field / Angler Wyrm / Hunker Down ─────────────
function gravityScene(runesA: number, extra: Partial<ScenarioSetup['sides'][0]> = {}): Scenario {
  return cena({
    turn: 3,
    active: 0,
    sides: [
      { legend: LEG[0], runes: rs(R.calm, runesA), base: ['RAD-054'], ...extra },
      { legend: LEG[1], base: ['OGN-065'] },
    ],
    battlefields: [
      { code: 'TOK-BFA', owner: 1, controller: 1, units: [[], ['RAD-062', 'RAD-054']] }, // Gravity Field de B no campo 0
      { code: 'TOK-BFB', units: [[], []] },
    ],
  });
}
test('B16 Standard Move + Gravity Field: sem poder pagar [1][A], o campo não é destino', () => {
  const s = gravityScene(0);
  const e = s.e;
  const u = byCode(s, 'RAD-054', 0)[0];
  assert.ok(byCode(s, 'RAD-062', 1)[0].zone === 'board');
  s.pick('Mover unidades');
  if (s.d.prompt.startsWith('Quais unidades')) s.ok([u.id]);
  assert.ok(!s.d.options.some((o) => /Campo Vazio A/.test(o.label)), s.d.options.map((o) => o.label).join(' | '));
  void e;
});

test('B16 Standard Move + Gravity Field: recusar o custo desfaz tudo (a unidade não fica exaurida)', () => {
  const s = gravityScene(2);
  const e = s.e;
  const u = byCode(s, 'RAD-054', 0)[0];
  s.pick('Mover unidades');
  if (s.d.prompt.startsWith('Quais unidades')) s.ok([u.id]);
  s.pick('Campo Vazio A');
  assert.ok(isYesNo(s.d), s.d.prompt);
  const ok = s.g.answer(no(s.d));
  assert.equal(ok, false, 'movimento cancelado');
  const u2 = byCode(s, 'RAD-054', 0).find((o) => o.zone === 'board' && o.loc?.t === 'base')!;
  assert.ok(u2, 'continua na base');
  assert.equal(u2.exhausted, false, 'não dá para "recusar o custo e exaurir a unidade"');
  assert.equal(s.e.runesOf(0).filter((r) => r.exhausted).length, 0);
  void e;
});

test('B16 Standard Move + Gravity Field: pagando [1][A], move', () => {
  const s = gravityScene(2);
  const e = s.e;
  const u = byCode(s, 'RAD-054', 0)[0];
  s.pick('Mover unidades');
  if (s.d.prompt.startsWith('Quais unidades')) s.ok([u.id]);
  s.pick('Campo Vazio A');
  s.ok(yes(s.d));
  assert.deepEqual(u.loc, BF0, s.log(10));
  assert.equal(spent(s, 0, 2), 1, 'uma runa: exaurir [1] e reciclar [A]');
});

function charmGravity(gfOwner: P) {
  const s = new Scenario();
  const e = s.e;
  const gf = s.put(gfOwner, 'RAD-062', BF0); // Gravity Field no campo 0 (campo sem unidades)
  e.bfs[0].controller = null;
  const foe = s.put(1, 'OGN-065', base(1));
  s.put(0, 'OGN-043', 'hand');
  s.runes(0, rs(R.calm, 3));
  s.go();
  s.pick('Jogar Charm');
  s.maybeObj(foe);
  s.pick('Campo Vazio A');
  const asked: string[] = [];
  run(s, (d) => {
    if (isYesNo(d) && /custo aplicado/.test(d.prompt)) {
      asked.push(`${d.player}`);
      return yes(d);
    }
    return undefined;
  });
  return { s, e, foe, asked, gf };
}
test('B17 Charm + Gravity Field do oponente: você (quem move) paga [1][A] (412.2)', () => {
  const { s, e, foe, asked } = charmGravity(1);
  assert.deepEqual(asked, ['0'], 'A escolhe pagar: ' + s.log(10));
  assert.deepEqual(foe.loc, BF0, s.log(10));
  assert.equal(spent(s, 0, 3), 2, 'Charm [1][Calm] + [1][A]');
});
test('B17 Charm + o seu próprio Gravity Field: você não paga nada', () => {
  const { s, e, foe, asked } = charmGravity(0);
  assert.deepEqual(asked, [], s.log(10));
  assert.deepEqual(foe.loc, BF0, s.log(10));
  assert.equal(spent(s, 0, 3), 1);
});

function wyrmScene(bRunes: number, hunker: boolean, bUnits = 1) {
  const s = new Scenario();
  const e = s.e;
  s.put(0, 'RAD-113', BF0); // Angler Wyrm de A no campo 0
  s.put(0, 'RAD-062', BF0); // Gravity Field de A no campo 0
  const us = Array.from({ length: bUnits }, () => s.put(1, 'OGN-065', base(1)));
  if (hunker) us[0].noMoveTurn = e.turn; // como o Hunker Down ("It can't move this turn")
  s.runes(1, rs(R.calm, bRunes));
  s.go();
  return { s, e, us };
}
function activateWyrm(s: Scenario, h: (d: Decision) => string[] | undefined) {
  s.pick(/Angler Wyrm: O oponente move/);
  const seen: Decision[] = [];
  run(s, (d) => {
    seen.push(d);
    return h(d);
  });
  return seen;
}
test('B18 Angler Wyrm + Gravity Field: o oponente tem de pagar; se não pagar, a unidade não se move (412.2, 204.4)', () => {
  const { s, e, us } = wyrmScene(2, false);
  activateWyrm(s, (d) => (d.player === 1 && isYesNo(d) && /custo aplicado/.test(d.prompt) ? no(d) : undefined));
  assert.deepEqual(us[0].loc, base(1), s.log(10));
  const w = wyrmScene(2, false);
  activateWyrm(w.s, (d) => (d.player === 1 && isYesNo(d) && /custo aplicado/.test(d.prompt) ? yes(d) : undefined));
  assert.ok(w.e.log.some((l) => /Wizened Elder → Campo Vazio A/.test(l.text)), w.s.log(10));
  assert.equal(spent(w.s, 1, 2), 1, 'B pagou [1][A]');
  void e;
});
test('B18 Angler Wyrm + Gravity Field: sem poder pagar, nada se move', () => {
  const { s, us } = wyrmScene(0, false);
  activateWyrm(s, () => undefined);
  assert.deepEqual(us[0].loc, base(1), s.log(10));
});
test('B19 Angler Wyrm + Hunker Down: tem de ser uma unidade que pode se mover; se nenhuma pode, a instrução é anulada', () => {
  const a = wyrmScene(2, true, 1);
  const seenA = activateWyrm(a.s, () => undefined);
  assert.deepEqual(a.us[0].loc, base(1));
  assert.ok(!seenA.some((d) => d.player === 1 && /Angler Wyrm/.test(d.prompt)), 'nenhuma pode se mover: nada a escolher');
  const b = wyrmScene(2, true, 2);
  let cands: string[] = [];
  activateWyrm(b.s, (d) => {
    if (d.player === 1 && /Angler Wyrm/.test(d.prompt)) cands = d.options.map((o) => o.obj ?? o.id);
    if (d.player === 1 && isYesNo(d) && /custo aplicado/.test(d.prompt)) return yes(d);
    return undefined;
  });
  assert.ok(!cands.includes(b.us[0].id), 'a unidade do Hunker Down não é opção');
  assert.deepEqual(b.us[0].loc, base(1));
  assert.ok(b.e.log.some((l) => /Wizened Elder → Campo Vazio A/.test(l.text)), b.s.log(10));
  assert.notDeepEqual(b.us[1].loc, base(1));
});

test('B19 Hunker Down de verdade: a unidade preparada não pode ser movida pelo Angler Wyrm neste turno', () => {
  const s = new Scenario();
  const e = s.e;
  s.put(0, 'RAD-113', BF0);
  const u = s.put(1, 'OGN-065', base(1), { ready: false });
  s.put(1, 'RAD-034', 'hand');
  s.runes(1, rs(R.calm, 1));
  s.go();
  s.pick(/Angler Wyrm: O oponente move/);
  run(s, (d) => {
    if (d.player === 1 && d.kind === 'priority' && optTxt(d, 'Jogar Hunker Down')) return [optTxt(d, 'Jogar Hunker Down')!.id];
    return undefined;
  });
  assert.equal(u.exhausted, false, s.log(10));
  assert.deepEqual(u.loc, base(1), s.log(10));
  void e;
});
