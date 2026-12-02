// Rulings do FAQ oficial do Vendetta (14/08/2026; docs/BRIEF-RULINGS-2026-12.md, seção C): um teste por item, que monta a
// situação do ruling e confere o resultado. Rodar: npx tsx --test <este arquivo>
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Scenario } from './harness';
import type { Decision, Obj, P } from '../src/engine/types';

const BF0 = { t: 'bf', i: 0 } as const;
const BF1 = { t: 'bf', i: 1 } as const;
const base = (p: P) => ({ t: 'base', p }) as const;
const rs = (code: string, n: number) => Array.from({ length: n }, () => code);
const R = { mind: 'OGN-089', calm: 'OGN-042', body: 'OGN-126', chaos: 'OGN-166', order: 'OGN-214', fury: 'OGN-007' };

/** Responde decisões até voltar a uma decisão de ação. `h` responde as que quiser; o resto: passar / sim / primeira opção. */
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
const pickBy = (d: Decision, re: RegExp) => {
  const o = d.options.find((x) => re.test(x.label));
  return o ? [o.id] : undefined;
};
const pickObj = (d: Decision, o: Obj) => {
  const x = d.options.find((y) => y.obj === o.id || y.id === o.id);
  return x ? [x.id] : undefined;
};
/** Troca o campo i por outra carta de campo. */
function setBf(s: Scenario, i: number, code: string, owner: P = 0) {
  const e = s.e;
  e.bfs[i].objId = e.newObj(code, owner, 'battlefieldZone').id;
}

// ───────────── C1 Flow "then banish it" × Abandon; Kai'Sa, Evolutionary e Fizz, Trickster ─────────────
test('C1 Flow × Abandon: o spell jogado por Flow e devolvido à mão pelo Abandon é banido', () => {
  const s = new Scenario();
  const u = s.put(0, 'OGN-054', base(0));
  const df = s.put(0, 'VEN-116', 'trash'); // Dragon Form, [Flow][3]
  s.runes(0, rs(R.order, 3));
  const ab = s.put(1, 'UNL-131', 'hand');
  s.runes(1, rs(R.chaos, 2));
  s.go();
  s.pick('Jogar Dragon Form (Flow');
  let used = false;
  run(s, (d) => {
    if (d.player === 0 && d.kind !== 'priority' && d.options.some((o) => o.obj === u.id)) return pickObj(d, u);
    if (d.player === 1 && d.kind === 'priority' && !used) {
      used = true;
      return pickBy(d, /^Jogar Abandon/);
    }
    if (d.player === 1 && d.options.some((o) => o.obj === df.id)) return pickObj(d, df);
    if (/Predict|reciclar/i.test(d.prompt)) return d.min === 0 ? [] : undefined;
    return undefined;
  });
  assert.equal(ab.zone, 'trash', s.log(20));
  assert.equal(df.zone, 'banish', 'Flow: banido em vez de voltar à mão: ' + s.log(20));
  assert.equal(s.e.might(u), 3, 'Dragon Form não resolveu');
});

test("C1 Fizz, Trickster × Abandon: o spell jogado pelo Fizz ('then recycle it') e anulado pelo Abandon é reciclado, não volta à mão", () => {
  const s = new Scenario();
  const e = s.e;
  const u = s.put(0, 'OGN-054', base(0));
  const st = s.put(0, 'OGN-095', 'trash'); // Stupefy [1]
  s.put(0, 'SFD-140', 'hand'); // Fizz [3][Chaos]
  s.runes(0, rs(R.chaos, 4));
  const ab = s.put(1, 'UNL-131', 'hand');
  s.runes(1, rs(R.chaos, 2));
  s.go();
  s.pick('Jogar Fizz');
  let used = false;
  run(s, (d) => {
    if (d.prompt.includes('onde?')) return pickBy(d, /base/);
    if (d.player === 0 && d.options.some((o) => o.obj === st.id)) return pickObj(d, st);
    if (d.player === 0 && d.kind !== 'priority' && d.options.some((o) => o.obj === u.id)) return pickObj(d, u);
    if (d.player === 1 && d.kind === 'priority' && !used && e.chain.some((it) => it.cardId === st.id)) {
      used = true;
      return pickBy(d, /^Jogar Abandon/);
    }
    if (d.player === 1 && d.options.some((o) => o.obj === st.id)) return pickObj(d, st);
    if (/Predict|reciclar/i.test(d.prompt)) return d.min === 0 ? [] : undefined;
    return undefined;
  });
  assert.ok(used, s.log(30));
  assert.equal(ab.zone, 'trash', s.log(20));
  assert.equal(st.zone, 'mainDeck', 'reciclado: ' + s.log(20));
  assert.equal(e.might(u), 3);
});

test("C1 Kai'Sa, Evolutionary × Abandon: o spell jogado pela Kai'Sa e anulado pelo Abandon é reciclado", () => {
  const s = new Scenario();
  const e = s.e;
  e.pl[0].points = 3;
  const k = s.put(0, 'OGN-112', base(0), { ready: true });
  const st = s.put(0, 'OGN-095', 'trash'); // Stupefy [1] < 3 pontos
  const ab = s.put(1, 'UNL-131', 'hand');
  s.runes(1, rs(R.chaos, 2));
  s.go();
  s.pick('Mover unidades');
  if (s.d.prompt.startsWith('Quais unidades')) s.ok([k.id]);
  s.pick(e.name(e.bfs[0].objId));
  let used = false;
  run(s, (d) => {
    if (d.player === 0 && d.options.some((o) => o.obj === st.id)) return pickObj(d, st);
    if (d.player === 0 && d.kind !== 'priority' && d.options.some((o) => o.obj === k.id)) return pickObj(d, k);
    if (d.player === 1 && d.kind === 'priority' && !used && e.chain.some((it) => it.cardId === st.id)) {
      used = true;
      return pickBy(d, /^Jogar Abandon/);
    }
    if (d.player === 1 && d.options.some((o) => o.obj === st.id)) return pickObj(d, st);
    if (/Predict|reciclar/i.test(d.prompt)) return d.min === 0 ? [] : undefined;
    return undefined;
  });
  assert.ok(used, s.log(30));
  assert.equal(st.zone, 'mainDeck', 'reciclado: ' + s.log(20));
  assert.equal(e.might(k), 6);
});

// ───────────── C2 Abandon × Mel, Newly Awakened empoderada ─────────────
test('C2 Abandon × Mel empoderada: não anula, o spell resolve e vai para o descarte; o Abandon só faz o Predict', () => {
  const s = new Scenario();
  const e = s.e;
  const mel = s.put(0, 'VEN-069', base(0));
  mel.empowered = true;
  const foe = s.put(1, 'OGN-054', base(1));
  const st = s.put(0, 'OGN-095', 'hand');
  s.runes(0, rs(R.mind, 1));
  s.put(1, 'UNL-131', 'hand');
  s.runes(1, rs(R.chaos, 2));
  s.go();
  s.pick('Jogar Stupefy');
  let used = false;
  run(s, (d) => {
    if (d.player === 0 && d.kind !== 'priority' && d.options.some((o) => o.obj === foe.id)) return pickObj(d, foe);
    if (d.player === 1 && d.kind === 'priority' && !used) {
      used = true;
      return pickBy(d, /^Jogar Abandon/);
    }
    if (d.player === 1 && d.options.some((o) => o.obj === st.id)) return pickObj(d, st);
    if (/Predict|reciclar/i.test(d.prompt)) return d.min === 0 ? [] : undefined;
    return undefined;
  });
  assert.ok(used);
  assert.match(s.log(40), /Predict/);
  assert.equal(st.zone, 'trash', 'não volta à mão: ' + s.log(30));
  assert.equal(e.might(foe), 1, 'Stupefy resolveu (-1 e -1 da Mel, mínimo 1): ' + s.log(30));
});

// ───────────── C3 Rebuttal × Mel ─────────────
function rebuttalMel(pay: boolean) {
  const s = new Scenario();
  const e = s.e;
  const mel = s.put(0, 'VEN-069', base(0));
  mel.empowered = true;
  const foe = s.put(1, 'OGN-049', base(1)); // 5
  const st = s.put(0, 'OGN-095', 'hand'); // Stupefy
  s.runes(0, rs(R.mind, 1));
  s.put(1, 'VEN-152', 'hand'); // Rebuttal [1][Rune]
  s.runes(1, rs(R.mind, pay ? 3 : 2));
  s.go();
  s.pick('Jogar Stupefy');
  let used = false;
  run(s, (d) => {
    if (d.player === 0 && d.kind !== 'priority' && d.options.some((o) => o.obj === foe.id)) return pickObj(d, foe);
    if (d.player === 1 && d.kind === 'priority' && !used) {
      used = true;
      return pickBy(d, /^Jogar Rebuttal/);
    }
    if (d.player === 1 && d.options.some((o) => o.obj === st.id)) return pickObj(d, st);
    if (/Rebuttal: pagar/.test(d.prompt)) return [pay ? 'yes' : 'no'];
    if (/Rebuttal: refazer|Rebuttal: escolher novo|Rebuttal: fazer novas escolhas/.test(d.prompt)) return ['no'];
    return undefined;
  });
  return { s, e, st, foe, used };
}
test('C3 Rebuttal × Mel empoderada: pagando [Rune], ganha o controle (ganhar o controle não é anular)', () => {
  const { s, e, foe, used } = rebuttalMel(true);
  assert.ok(used);
  assert.match(s.log(40), /ganha o controle de Stupefy/);
  assert.equal(e.might(foe), 4, 'Stupefy resolveu controlado por B: só -1 (a Mel não vale para spell de B): ' + s.log(30));
  assert.equal(e.pl[1].hand.length, 1, 'B compra 1');
});
test('C3 Rebuttal × Mel empoderada: sem pagar, tenta anular e não consegue; o Stupefy resolve', () => {
  const { s, e, foe, st } = rebuttalMel(false);
  assert.match(s.log(40), /não pode ser anulado/);
  assert.equal(st.zone, 'trash');
  assert.equal(e.might(foe), 3, '-1 e -1 da Mel: ' + s.log(30));
});

// ───────────── C4 Iascylla × Azir, Sovereign ─────────────
test('C4 Iascylla: o gatilho atrasado usa o campo que ela segurou, mesmo que ela tenha saído de lá', () => {
  const s = new Scenario();
  const e = s.e;
  const ia = s.put(0, 'UNL-050', BF0);
  const foe = s.put(1, 'OGN-054', base(1));
  s.go();
  // resolve o gatilho de hold no campo 0 (cria o atrasado) e tira a Iascylla de lá
  const t = e.script(ia).triggers![0];
  e.runSync(t.resolve(e.ctx(ia, 0, { ev: { type: 'hold', player: 0, units: [ia.id], bf: 0 } })));
  e.moveUnits([ia], base(0), 0);
  s.go();
  const h = (d: Decision) => {
    if (/Iascylla/.test(d.prompt) && d.kind === 'confirm') return ['yes'];
    if (/Iascylla/.test(d.prompt)) return pickObj(d, foe);
    return undefined;
  };
  s.pick('Encerrar');
  run(s, h);
  assert.equal(e.active, 1);
  s.pick('Encerrar');
  run(s, h);
  assert.equal(e.active, 0, s.log(20));
  assert.deepEqual(foe.loc, BF0, 'movida para o campo que a Iascylla segurou: ' + s.log(20));
});

test('C4 Azir, Sovereign: "este campo" é lido na resolução; se ele saiu do campo, as fichas não se movem', () => {
  const s = new Scenario();
  const e = s.e;
  const az = s.put(0, 'SFD-177', base(0));
  const tok = s.put(0, 'TOK-RECRUIT', base(0));
  tok.token = true;
  s.put(1, 'OGN-054', BF0);
  e.bfs[0].controller = 1;
  s.put(0, 'OGS-011', 'hand'); // Flash
  s.runes(0, rs(R.chaos, 2));
  s.go();
  s.pick('Mover unidades');
  if (s.d.prompt.startsWith('Quais unidades')) s.ok([az.id]);
  s.pick(e.name(e.bfs[0].objId));
  let flashed = false;
  run(s, (d) => {
    if (/Azir/.test(d.prompt) && d.kind === 'confirm') return ['yes'];
    if (/Azir: quais fichas/.test(d.prompt)) return pickObj(d, tok);
    if (d.player === 0 && d.kind === 'priority' && !flashed && e.chain.some((it) => /fichas de unidade/.test(it.label))) {
      flashed = true;
      return pickBy(d, /^Jogar Flash/);
    }
    if (/Flash/.test(d.prompt) && d.options.some((o) => o.obj === az.id)) return pickObj(d, az);
    return undefined;
  });
  assert.ok(flashed, s.log(30));
  assert.deepEqual(az.loc, base(0), s.log(30));
  assert.deepEqual(tok.loc, base(0), 'a ficha não se move: ' + s.log(30));
});

// ───────────── C5 Moonfall × Mel ─────────────
test('C5 Moonfall × Mel empoderada: a unidade escolhida recebe -3, as outras inimigas do campo -2', () => {
  const s = new Scenario();
  const e = s.e;
  const mel = s.put(0, 'VEN-069', BF0);
  mel.empowered = true;
  const other = s.put(1, 'UNL-118', BF0); // Elder Dragon 10 (sobrevive ao combate que se segue)
  const chosen = s.put(1, 'UNL-118', BF1); // 10
  s.put(0, 'UNL-198', 'hand');
  s.runes(0, rs(R.mind, 4));
  s.go();
  s.pick('Jogar Moonfall');
  run(s, (d) => {
    if (/escolha um campo/.test(d.prompt)) return pickObj(d, e.objs[e.bfs[0].objId]);
    if (/mover até uma unidade inimiga/.test(d.prompt)) return pickObj(d, chosen);
    return undefined;
  });
  assert.deepEqual(chosen.loc, BF0, s.log(20));
  assert.equal(e.might(chosen), 7, 'escolhida: -3 ' + s.log(20));
  assert.equal(e.might(other), 8, 'outra: -2 ' + s.log(20));
});

// ───────────── C6 Stupefy × Mel ─────────────
test('C6 Stupefy × Mel empoderada: -2 até o mínimo de 1 (a substituição herda o mínimo)', () => {
  const s = new Scenario();
  const e = s.e;
  const mel = s.put(0, 'VEN-069', base(0));
  mel.empowered = true;
  const foe = s.put(1, 'RAD-054', base(1));
  s.put(0, 'OGN-095', 'hand');
  s.runes(0, rs(R.mind, 1));
  s.go();
  const m0 = e.might(foe);
  s.pick('Jogar Stupefy');
  run(s, (d) => (d.kind !== 'priority' && d.options.some((o) => o.obj === foe.id) ? pickObj(d, foe) : undefined));
  assert.equal(m0, 3);
  assert.equal(e.might(foe), 1, s.log(10));
  // num de 2: fica em 1
  const s2 = new Scenario();
  const mel2 = s2.put(0, 'VEN-069', base(0));
  mel2.empowered = true;
  const two = s2.put(1, 'OGN-103', base(1)); // Ravenbloom Student 2
  s2.put(0, 'OGN-095', 'hand');
  s2.runes(0, rs(R.mind, 1));
  s2.go();
  s2.pick('Jogar Stupefy');
  run(s2, (d) => (d.kind !== 'priority' && d.options.some((o) => o.obj === two.id) ? pickObj(d, two) : undefined));
  assert.equal(s2.e.might(two), 1, s2.log(10));
});

// ───────────── C7 Shady Spectacles / Svellsongur / Akshan, Mischievous / Aphelios, Exalted ─────────────
/** Equipa `gear` em `unit` pela ação Equip e responde a cópia do Spectacles com `copy`. */
function equip(s: Scenario, gear: Obj, unit: Obj, copy?: Obj) {
  s.pick(`Equipar ${s.e.name(gear)}`);
  run(s, (d) => {
    if (/Shady Spectacles: copiar/.test(d.prompt) && copy) return pickObj(d, copy);
    if (d.kind !== 'priority' && d.options.some((o) => o.obj === unit.id)) return pickObj(d, unit);
    return undefined;
  });
}
test('C7 Shady Spectacles: a cópia de uma unidade empoderada não fica empoderada; modificações temporárias ficam', () => {
  const s = new Scenario();
  const e = s.e;
  const host = s.put(0, 'OGN-054', base(0)); // Sunlit Guardian 3
  const kayle = s.put(0, 'VEN-134', base(0));
  e.empowerObj(kayle, 0);
  assert.equal(e.empowerCount(kayle), 1);
  e.giveMight(host, 2);
  const sp = s.put(0, 'VEN-137', base(0));
  s.runes(0, rs(R.order, 2));
  s.go();
  equip(s, sp, host, kayle);
  assert.equal(host.code, 'VEN-134', s.log(10));
  assert.equal(host.empowered, false, 'o status empowered não é copiado');
  assert.equal(e.empowerCount(host), 0);
  assert.equal(e.might(host), 3 + 2, 'Might impresso da Kayle (3), sem +2 de empower, e o +2 temporário do host');
});

test('C7 Akshan rouba o Shady Spectacles equipado: o antigo perde a cópia; Akshan copia o Aphelios e o gatilho do Aphelios não dispara', () => {
  const s = new Scenario();
  const e = s.e;
  const x = s.put(1, 'OGN-054', base(1));
  const y = s.put(1, 'OGN-049', base(1));
  const sp = s.put(1, 'VEN-137', base(1));
  sp.attachedTo = x.id;
  x.attached = [sp.id];
  e.becomeCopy(x, y, sp);
  assert.equal(x.code, 'OGN-049');
  const aph = s.put(0, 'SFD-049', base(0));
  const ak = s.put(0, 'SFD-109', 'hand');
  s.runes(0, rs(R.body, 6));
  s.go();
  s.pick('Jogar Akshan');
  let asked = false;
  run(s, (d) => {
    if (d.prompt.includes('onde?')) return pickBy(d, /base/);
    if (/Pagar \[Body\]\[Body\]|roubar/.test(d.prompt) && d.kind === 'confirm') return ['yes'];
    if (/Akshan: mover qual gear/.test(d.prompt)) return pickObj(d, sp);
    if (/Shady Spectacles: copiar/.test(d.prompt)) return pickObj(d, aph);
    if (/Aphelios/.test(d.prompt)) asked = true;
    return undefined;
  });
  assert.equal(sp.attachedTo, ak.id, s.log(20));
  assert.equal(x.code, 'OGN-054', 'o antigo perdeu a cópia: ' + s.log(20));
  assert.equal(ak.code, 'SFD-049', 'Akshan virou cópia do Aphelios: ' + s.log(20));
  assert.ok(!asked && !/Aphelios.*modo|Preparar 2 runas|Canalizar 1 runa/.test(s.log(20)), 'o gatilho do Aphelios não dispara: ' + s.log(20));
});

test('C7 Svellsongur no Aphelios: o gatilho dispara uma vez só ao receber o Svellsongur', () => {
  const s = new Scenario();
  const e = s.e;
  const aph = s.put(0, 'SFD-049', base(0));
  const sv = s.put(0, 'SFD-059', base(0));
  s.runes(0, rs(R.calm, 2));
  s.go();
  let modes = 0;
  s.pick('Equipar Svellsongur');
  run(s, (d) => {
    if (/Aphelios: escolha um modo/.test(d.prompt)) {
      modes++;
      return pickBy(d, /Canalizar/);
    }
    if (d.kind !== 'priority' && d.options.some((o) => o.obj === aph.id)) return pickObj(d, aph);
    return undefined;
  });
  assert.equal(sv.attachedTo, aph.id);
  assert.equal(modes, 1, s.log(20));
  void e;
});

// ───────────── C8 Sand Soldier copiando Azir, Ascendant ─────────────
test('C8 Sand Soldier copiando Azir, Ascendant: reanexar o Spectacles dá uma habilidade nova, usável de novo no turno', () => {
  const s = new Scenario();
  const e = s.e;
  const sand = s.put(0, 'TOK-SAND', base(0));
  sand.token = true;
  const azir = s.put(0, 'SFD-050', BF0);
  const other = s.put(0, 'OGN-054', BF1);
  const sp = s.put(0, 'VEN-137', base(0));
  s.runes(0, [...rs(R.order, 4), ...rs(R.calm, 2)]);
  s.go();
  equip(s, sp, sand, azir);
  assert.equal(sand.code, 'SFD-050');
  e.giveMight(sand, 1); // modificação temporária
  const acts = () => s.d.options.filter((o) => o.label.includes('[Calm]: trocar de lugar') && o.obj === sand.id);
  assert.equal(acts().length, 1, s.d.options.map((o) => o.label).join(' | '));
  s.ok([acts()[0].id]);
  run(s, (d) => (d.kind !== 'priority' && d.options.some((o) => o.obj === other.id) ? pickObj(d, other) : undefined));
  assert.deepEqual(sand.loc, BF1, s.log(10));
  assert.equal(acts().length, 0, 'uma vez por turno');
  // solta e reanexa ao mesmo Sand Soldier
  e.detach(sp, 0);
  assert.equal(sand.code, 'TOK-SAND');
  s.go();
  equip(s, sp, sand, azir);
  assert.equal(sand.code, 'SFD-050', s.log(10));
  assert.equal(e.might(sand), 6 + 1, 'o +1 temporário continua');
  assert.equal(acts().length, 1, 'habilidade nova: pode usar de novo: ' + s.d.options.map((o) => o.label).join(' | '));
});

// ───────────── C9 Ki Barrier + Lotus Trap (substituições na atribuição do dano de combate) ─────────────
function kiLotus(order: 'prevent' | 'double') {
  const s = new Scenario();
  const e = s.e;
  const mine = s.put(0, 'OGN-054', base(0), { ready: true }); // Sunlit Guardian 3
  e.giveMight(mine, 1); // 4
  const foe = s.put(1, 'VEN-082', BF0); // Profiteer 4
  e.bfs[0].controller = 1;
  mine.prevent += 7; // Ki Barrier
  e.addEffect({ target: mine.id, player: 1, until: 'turn', flag: 'doubleDamage' }); // Lotus Trap
  s.go();
  s.pick('Mover unidades');
  if (s.d.prompt.startsWith('Quais unidades')) s.ok([mine.id]);
  s.pick(e.name(e.bfs[0].objId));
  let asked: P | undefined;
  run(s, (d) => {
    if (/qual substituição se aplica primeiro/.test(d.prompt)) {
      asked = d.player;
      return [order];
    }
    return undefined;
  });
  return { s, e, mine, foe, asked };
}
test('C9 Ki Barrier + Lotus Trap: o controlador escolhe; Ki Barrier primeiro → nenhum dano e sobram 3 de prevenção', () => {
  const { s, mine, foe, asked } = kiLotus('prevent');
  assert.equal(asked, 0, 'quem escolhe é o controlador da unidade: ' + s.log(20));
  assert.equal(mine.zone, 'board');
  assert.ok(!s.log(20).split('\n').some((l) => l.startsWith(s.e.name(mine) + ' recebe') && /de dano/.test(l)), s.log(20));
  assert.equal(mine.prevent, 3, s.log(20));
  assert.equal(foe.zone, 'trash');
});
test('C9 Ki Barrier + Lotus Trap: Lotus Trap primeiro → 1 de dano e não sobra prevenção', () => {
  const { s, mine } = kiLotus('double');
  assert.equal(mine.prevent, 0, s.log(20));
  assert.ok(s.log(20).split('\n').some((l) => l.startsWith(s.e.name(mine) + ' recebe 1 de dano')), s.log(20));
});
test('C9 Ki Barrier + Lotus Trap: a ordem vale na atribuição (a unidade com 2 de prevenção e dano dobrado)', () => {
  const s = new Scenario();
  const e = s.e;
  const u = s.put(0, 'RAD-054', base(0)); // 3
  u.prevent = 2;
  e.addEffect({ target: u.id, player: 1, until: 'turn', flag: 'doubleDamage' });
  (u.data ||= {}).dmgOrder = 'prevent';
  assert.equal(e.lethalNeed(u), 2 + 2, 'prevenir 2, depois 2 dobrado = 4 ≥ 3');
  u.data.dmgOrder = 'double';
  assert.equal(e.lethalNeed(u), 3, '3 dobrado = 6, menos 2 = 4 ≥ 3 (2 dobrado = 4 - 2 = 2 não basta)');
});

// ───────────── C10 Hwei, Brooding Painter ─────────────
test('C10 Hwei: Patched Porobot descartado → um reflexivo por tipo (+3 e preparar até 2 runas), na ordem do jogador', () => {
  const s = new Scenario();
  const e = s.e;
  const h = s.put(0, 'UNL-080', base(0));
  s.put(0, 'OGN-001', 'deckTop');
  const pb = s.put(0, 'VEN-058', 'hand');
  const ex = s.put(0, R.mind, base(0), { ready: false });
  s.go();
  s.pick('Mover unidades');
  if (s.d.prompt.startsWith('Quais unidades')) s.ok([h.id]);
  s.pick(e.name(e.bfs[0].objId));
  let order: string[] = [];
  run(s, (d) => {
    if (/Hwei: descarte/.test(d.prompt)) return pickObj(d, pb);
    if (/Qual vai para a pilha primeiro/.test(d.prompt)) {
      order = d.options.map((o) => o.label);
      return pickBy(d, /\+3/); // o +3 vai primeiro (resolve por último)
    }
    if (/Hwei: quais runas/.test(d.prompt)) return pickObj(d, ex);
    return undefined;
  });
  assert.equal(order.length, 2, 'o jogador escolhe a ordem dos dois reflexivos: ' + s.log(20));
  assert.equal(pb.zone, 'trash');
  assert.equal(e.might(h), 8, s.log(20));
  assert.equal(ex.exhausted, false, s.log(20));
  const log = s.log(20);
  assert.ok(log.indexOf('Resolve: Hwei, Brooding Painter: Gear') < log.indexOf('Resolve: Hwei, Brooding Painter: Unidade'), 'o +3 resolve por último: ' + log);
});

// ───────────── C11 Crumbling Sands ─────────────
test('C11 Crumbling Sands: anula o 1º de dois spells jogados em sequência, mesmo que o 2º tenha sido anulado', () => {
  const s = new Scenario();
  const e = s.e;
  const foe = s.put(1, 'OGN-049', base(1));
  const x = s.put(0, 'OGN-095', 'hand');
  const y = s.put(0, 'OGN-095', 'hand');
  s.runes(0, rs(R.mind, 2));
  const cs1 = s.put(1, 'VEN-039', 'hand');
  const cs2 = s.put(1, 'VEN-039', 'hand');
  s.runes(1, rs(R.calm, 4));
  s.go();
  s.ok([s.d.options.find((o) => o.obj === x.id)!.id]);
  let step = 0;
  run(s, (d) => {
    if (d.kind !== 'priority' && /Stupefy/.test(d.prompt) && d.options.some((o) => o.obj === foe.id)) return pickObj(d, foe);
    if (d.player === 0 && d.kind === 'priority' && step === 0) {
      step = 1;
      return pickObj(d, y);
    }
    if (d.player === 1 && d.kind === 'priority' && step === 1) {
      step = 2;
      return pickObj(d, cs1);
    }
    if (/Crumbling Sands: anular/.test(d.prompt) && step === 2) return pickObj(d, y);
    if (d.player === 1 && d.kind === 'priority' && step === 2) {
      step = 3;
      return pickObj(d, cs2);
    }
    if (/Crumbling Sands: anular/.test(d.prompt) && step === 3) return pickObj(d, x);
    return undefined;
  });
  assert.equal(step, 3, s.log(30));
  assert.equal((s.log(30).match(/Stupefy foi anulado/g) || []).length, 2, s.log(30));
  assert.equal(e.might(foe), 5, 'nenhum Stupefy resolveu');
  assert.equal(x.zone, 'trash');
  assert.equal(y.zone, 'trash');
});

// ───────────── C12 Fallen Feline ─────────────
test('C12 Fallen Feline: dá para reagir antes de nomear; o nome é escolhido na resolução; depois o oponente não joga o spell nomeado', () => {
  const s = new Scenario();
  const e = s.e;
  s.put(0, 'OGN-054', BF0);
  const ff = s.put(0, 'VEN-132', 'hand');
  s.runes(0, rs(R.order, 3));
  const st = s.put(1, 'OGN-095', 'hand');
  s.put(1, 'OGN-095', 'hand');
  s.runes(1, rs(R.mind, 2));
  s.go();
  s.pick('Jogar Fallen Feline');
  let reacted = false;
  let namesOffered: string[] = [];
  run(s, (d) => {
    if (d.prompt.includes('onde?')) return pickObj(d, e.objs[e.bfs[0].objId]) ?? pickBy(d, /Campo Vazio A/);
    if (d.player === 1 && d.kind === 'priority' && !reacted && e.chain.some((it) => /nomear/.test(it.label))) {
      reacted = true;
      assert.ok(!ff.data?.named, 'ainda não nomeou');
      return pickObj(d, st);
    }
    if (/Stupefy/.test(d.prompt) && d.player === 1 && d.kind !== 'priority') return [d.options[0].id];
    if (/Fallen Feline: nomeie/.test(d.prompt)) {
      namesOffered = d.options.map((o) => o.id);
      return ['Stupefy'];
    }
    return undefined;
  });
  assert.ok(reacted, 'B jogou o Stupefy em resposta ao gatilho: ' + s.log(20));
  assert.equal(st.zone, 'trash');
  assert.equal(ff.data?.named, 'Stupefy', s.log(20));
  assert.ok(!namesOffered.includes('Kai\'Sa'), 'só nomes de cartas que existem (e de spells)');
  assert.ok(!e.canPlayCard(1, e.objs[e.pl[1].hand.find((id) => e.objs[id].code === 'OGN-095')!], 'hand', 'priority'), 'B não pode jogar Stupefy');
});

// ───────────── C13 Kayle, Justified ─────────────
test('C13 Kayle, Justified: empowered acumula até 3; Disempower tira um; no máximo, empoderar de novo não faz nada', () => {
  const s = new Scenario();
  const e = s.e;
  const k = s.put(0, 'VEN-134', base(0));
  for (let i = 0; i < 3; i++) assert.ok(e.empowerObj(k, 0));
  assert.equal(e.empowerCount(k), 3);
  assert.equal(e.might(k), 3 + 6);
  assert.equal(e.kw(k).deflect, 3);
  assert.ok(e.kw(k).ganking);
  assert.equal(e.empowerObj(k, 0), false, 'no máximo: nada acontece');
  assert.equal(e.empowerCount(k), 3);
  e.disempower(k);
  assert.equal(e.empowerCount(k), 2, 'Disempower tira um só');
  assert.ok(k.empowered);
  assert.equal(e.might(k), 3 + 4);
  assert.ok(!e.kw(k).ganking);
});

// ───────────── C14 Akali, Silent + Star-Crossed / Flash ─────────────
test('C14 Akali, Silent: escolhida em combate por spell inimigo; se fica inalvejável antes de resolver, só a instrução dela é ignorada', () => {
  const s = new Scenario();
  const e = s.e;
  const ak = s.put(1, 'VEN-038', BF0);
  e.bfs[0].controller = 1;
  const mine = s.put(0, 'OGN-049', base(0)); // atacante
  const fr = s.put(0, 'OGN-054', base(0)); // a unidade aliada do Star-Crossed
  s.put(0, 'UNL-128', 'hand');
  s.runes(0, rs(R.chaos, 4));
  s.put(1, 'OGS-011', 'hand'); // Flash
  s.runes(1, rs(R.chaos, 2));
  // fora de combate, Akali não pode ser escolhida por A
  assert.ok(e.untargetableBy(ak, 0));
  s.go();
  s.pick('Mover unidades');
  if (s.d.prompt.startsWith('Quais unidades')) s.ok([mine.id]);
  s.pick(e.name(e.bfs[0].objId));
  let played = false;
  let flashed = false;
  run(s, (d) => {
    if (d.player === 0 && (d.kind === 'focus' || d.kind === 'priority') && !played && e.showdown?.combat) {
      played = true;
      assert.ok(!e.untargetableBy(ak, 0), 'em combate pode ser escolhida');
      return pickBy(d, /^Jogar Star-Crossed/);
    }
    if (/Star-Crossed: devolver qual unidade aliada/.test(d.prompt)) return pickObj(d, fr);
    if (/Star-Crossed: devolver qual unidade inimiga/.test(d.prompt)) return pickObj(d, ak);
    if (d.player === 1 && d.kind === 'priority' && played && !flashed) {
      flashed = true;
      return pickBy(d, /^Jogar Flash/);
    }
    if (/Flash/.test(d.prompt) && d.player === 1 && d.kind !== 'priority') return pickObj(d, ak) ?? undefined;
    return undefined;
  });
  assert.ok(played && flashed, s.log(30));
  assert.equal(ak.zone, 'board', 'Akali mal-alvejada: não volta à mão: ' + s.log(30));
  assert.deepEqual(ak.loc, base(1));
  assert.equal(fr.zone, 'hand', 'a unidade aliada ainda volta: ' + s.log(30));
});

// ───────────── C15 Ravenbloom Student + Rebuttal + Stupefy ─────────────
test('C15 Ravenbloom Student + Rebuttal + Stupefy: o Student dispara duas vezes; Battering Ram custa [4]; Legion do oponente continua', () => {
  const s = new Scenario();
  const e = s.e;
  const stu = s.put(1, 'OGN-103', base(1)); // Student de B, 2
  const foe = s.put(1, 'OGN-049', base(1));
  const st = s.put(0, 'OGN-095', 'hand');
  s.runes(0, rs(R.mind, 1));
  s.put(1, 'VEN-152', 'hand');
  const ram = s.put(1, 'SFD-012', 'hand');
  s.runes(1, rs(R.mind, 3));
  s.go();
  s.pick('Jogar Stupefy');
  let used = false;
  run(s, (d) => {
    if (d.player === 0 && d.kind !== 'priority' && d.options.some((o) => o.obj === foe.id)) return pickObj(d, foe);
    if (d.player === 1 && d.kind === 'priority' && !used) {
      used = true;
      return pickBy(d, /^Jogar Rebuttal/);
    }
    if (d.player === 1 && d.options.some((o) => o.obj === st.id) && d.kind !== 'priority') return pickObj(d, st);
    if (/Rebuttal: pagar/.test(d.prompt)) return ['yes'];
    if (/Rebuttal: refazer|Rebuttal: escolher novo|Rebuttal: fazer novas escolhas/.test(d.prompt)) return ['no'];
    return undefined;
  });
  assert.match(s.log(40), /ganha o controle de Stupefy/);
  assert.equal(e.might(stu), 2 + 2, 'Student: +1 pelo Rebuttal e +1 pelo Stupefy que resolveu sob o controle de B: ' + s.log(30));
  assert.equal(e.minCostFor(1, ram, 'hand').energy, 4, 'B finalizou só o Rebuttal');
  assert.ok(e.legion(e.objs[e.pl[0].legend!], 0), 'A finalizou o Stupefy: Legion de A continua');
});

// ───────────── C16 Swain, Visionary ─────────────
test('C16 Swain, Visionary: Patched Porobot e Stupefy jogados no turno → conquistar dá 2 pontos', () => {
  const s = new Scenario();
  const e = s.e;
  const sw = s.put(0, 'VEN-065', base(0));
  const pb = s.put(0, 'VEN-058', base(0));
  const st = s.put(0, 'OGN-095', 'trash');
  e.pl[0].played.push(pb.id, st.id);
  s.go();
  s.pick('Mover unidades');
  if (s.d.prompt.startsWith('Quais unidades')) s.ok([sw.id]);
  s.pick(e.name(e.bfs[0].objId));
  run(s);
  assert.equal(e.pl[0].points, 2, s.log(15));
});

// ───────────── C17–C19 Gangplank, Naval empoderado ─────────────
test('C17 Switcheroo × Gangplank, Naval empoderado: 2 e 6 viram 6 e 9 (o -[M] dele vira +3 neste turno)', () => {
  const s = new Scenario();
  const e = s.e;
  const gp = s.put(1, 'VEN-086', BF0);
  gp.empowered = true;
  const two = s.put(0, 'OGN-103', BF0); // Ravenbloom Student 2
  e.bfs[0].controller = 1;
  s.put(0, 'SFD-145', 'hand');
  s.runes(0, rs(R.chaos, 4));
  s.go();
  s.pick('Jogar Switcheroo');
  run(s, (d) => {
    if (/primeira unidade/.test(d.prompt)) return pickObj(d, two);
    if (/segunda unidade/.test(d.prompt)) return pickObj(d, gp);
    return undefined;
  });
  assert.match(s.log(10), /\+3 de Might em vez disso/, s.log(10));
  // o combate pode ter acontecido depois: confere os efeitos de Might "neste turno" criados
  const fx = (o: Obj) => e.effects.filter((x) => x.target === o.id && x.might);
  assert.deepEqual(fx(gp).map((x) => [x.might, x.until]), [[3, 'turn']], 'Gangplank: +3 neste turno em vez de -4');
  assert.match(s.log(15), /Ravenbloom Student recebe \+4 de Might neste turno/, 'a menor: 2 → 6');
  if (gp.zone === 'board') assert.equal(e.might(gp), 9);
});

test('C18 Blast Cone × Gangplank empoderado: o stun do Blast Cone não o escolhe (atordoa); Back Off nele já atordoado não dá +3', () => {
  const s = new Scenario();
  const e = s.e;
  const gp = s.put(1, 'VEN-086', BF0);
  gp.empowered = true;
  e.bfs[0].controller = 1;
  s.put(0, 'UNL-133', 'hand'); // Blast Cone [4][Chaos]
  s.put(0, 'UNL-042', 'hand'); // Back Off [3]
  s.runes(0, [...rs(R.chaos, 5), ...rs(R.calm, 3)]);
  s.go();
  s.pick('Jogar Blast Cone');
  run(s, (d) => {
    if (/Blast Cone: mover qual/.test(d.prompt)) return pickObj(d, gp);
    if (/Blast Cone: mover .* para onde/.test(d.prompt)) return pickBy(d, /base/);
    return undefined;
  });
  assert.deepEqual(gp.loc, base(1), s.log(15));
  assert.ok(gp.stunned, 'atordoado: ' + s.log(15));
  assert.equal(e.might(gp), 6, 'sem +3: ' + s.log(15));
  s.pick('Jogar Back Off');
  run(s, (d) => (d.kind !== 'priority' && d.options.some((o) => o.obj === gp.id) ? pickObj(d, gp) : undefined));
  assert.match(s.log(10), /Back Off/);
  assert.ok(!/\+3 de Might em vez disso/.test(s.log(10)), s.log(10));
  assert.equal(e.might(gp), 6);
});

test('C19 Stupefy num Gangplank empoderado de 1 [M]: sem +3 (o -1 vira -0); num de 2 [M], +3', () => {
  for (const [start, want] of [
    [1, 1],
    [2, 5],
  ] as const) {
    const s = new Scenario();
    const e = s.e;
    const gp = s.put(1, 'VEN-086', base(1));
    gp.empowered = true;
    e.addEffect({ target: gp.id, might: start - 6, until: 'turn' });
    assert.equal(e.might(gp), start);
    s.put(0, 'OGN-095', 'hand');
    s.runes(0, rs(R.mind, 1));
    s.go();
    s.pick('Jogar Stupefy');
    run(s, (d) => (d.kind !== 'priority' && d.options.some((o) => o.obj === gp.id) ? pickObj(d, gp) : undefined));
    assert.equal(e.might(gp), want, `Gangplank de ${start}: ` + s.log(10));
  }
});

// ───────────── C20 Hidden Blade × Akali, Deadly Weapon ─────────────
test('C20 Akali, Deadly Weapon: o campo de/para onde ela se moveu é lido na hora do gatilho; o dano acontece mesmo se ela sai de lá', () => {
  const s = new Scenario();
  const e = s.e;
  const ak = s.put(0, 'VEN-021', base(0));
  const foe = s.put(1, 'OGN-054', BF0);
  e.bfs[0].controller = 1;
  s.put(0, 'OGS-011', 'hand'); // Flash
  s.runes(0, rs(R.chaos, 2));
  s.go();
  s.pick('Mover unidades');
  if (s.d.prompt.startsWith('Quais unidades')) s.ok([ak.id]);
  s.pick(e.name(e.bfs[0].objId));
  let flashed = false;
  run(s, (d) => {
    if (/Akali: dano em qual/.test(d.prompt)) return pickObj(d, foe);
    if (/Causar dano/.test(d.prompt) && d.kind === 'confirm') return ['yes'];
    if (d.player === 0 && d.kind === 'priority' && !flashed && e.chain.some((it) => /Dano numa unidade/.test(it.label))) {
      flashed = true;
      return pickBy(d, /^Jogar Flash/);
    }
    if (/Flash/.test(d.prompt) && d.kind !== 'priority' && d.options.some((o) => o.obj === ak.id)) return [d.options.find((o) => o.obj === ak.id)!.id];
    return undefined;
  });
  assert.ok(flashed, s.log(30));
  assert.deepEqual(ak.loc, base(0), s.log(30));
  assert.match(s.log(30), /Sunlit Guardian recebe 1 de dano/, 'o dano acontece: ' + s.log(30));
});

// ───────────── C21 Heimerdinger, Inventor × Jayce, Defender of Tomorrow ─────────────
test('C21 Heimerdinger × Jayce: ganha a [Empowered][>] do Jayce; ativa quando o Heimerdinger está empoderado, não o Jayce', () => {
  const s = new Scenario();
  const e = s.e;
  const jayce = e.newObj('VEN-149', 0, 'legend');
  e.pl[0].legend = jayce.id;
  const h = s.put(0, 'OGN-111', base(0));
  s.put(0, 'VEN-058', base(0), { ready: false });
  s.put(0, 'VEN-058', base(0), { ready: false });
  s.runes(0, rs(R.mind, 2));
  const two = () => s.d.options.filter((o) => o.obj === h.id && /preparar 2 gear/.test(o.label));
  jayce.empowered = true;
  s.go();
  assert.equal(two().length, 0, 'Jayce empoderado não basta: ' + s.d.options.map((o) => o.label).join(' | '));
  jayce.empowered = false;
  h.empowered = true;
  s.go();
  assert.equal(two().length, 1, 'Heimerdinger empoderado: ' + s.d.options.map((o) => o.label).join(' | '));
});

// ───────────── C22 Astral Heron (errata) ─────────────
test('C22 Astral Heron: texto com a errata; o desconto vale para a próxima carta jogada neste turno, depois do gatilho', () => {
  const s = new Scenario();
  const e = s.e;
  assert.match(e.data(s.put(0, 'VEN-044', 'trash')).text, /the next card you play this turn costs \[2\]\[Rune\]\[Rune\] less/);
  s.put(0, 'VEN-044', BF0);
  const first = s.put(0, 'OGN-095', 'hand'); // Stupefy [1]
  const next = s.put(0, 'SFD-145', 'hand'); // Switcheroo [2] + 2 power
  s.runes(0, rs(R.mind, 1));
  s.go();
  assert.deepEqual([e.minCostFor(0, next, 'hand').energy, e.minCostFor(0, next, 'hand').power.length], [2, 2]);
  s.pick('Jogar Stupefy');
  run(s, (d) => (d.kind !== 'priority' && d.options.length && d.options[0].obj ? [d.options[0].id] : undefined));
  assert.equal(first.zone, 'trash');
  assert.match(s.log(15), /Astral Heron/);
  const c = e.minCostFor(0, next, 'hand');
  assert.deepEqual([c.energy, c.power.length], [0, 0], 'a próxima carta custa [2][Rune][Rune] a menos');
});

// ───────────── C23 Temporal Breach / Elder Dragon / Dragon Roost; Perched Grimwyrm / Dragon Roost / Rockfall Path ─────────────
// A regra geral (exigências positivas contraditórias: o jogador escolhe; restrição vence permissão) é da seção A16.
test('C23 Perched Grimwyrm × Dragon Roost: sem ter conquistado o Dragon Roost neste turno, não dá para jogá-lo lá', () => {
  const s = new Scenario();
  const e = s.e;
  setBf(s, 0, 'VEN-157');
  const gw = s.put(0, 'SFD-015', 'hand');
  s.runes(0, rs(R.fury, 8));
  s.go();
  assert.ok(!s.d.options.some((o) => o.obj === gw.id && /^Jogar/.test(o.label)), 'sem campo conquistado neste turno: ' + s.d.options.map((o) => o.label).join(' | '));
  // conquistou o Dragon Roost neste turno: pode
  e.bfs[0].controller = 0;
  e.conqueredThisTurn.push('0-0');
  s.go();
  assert.ok(s.d.options.some((o) => o.obj === gw.id && /^Jogar/.test(o.label)));
});

test('C23 Perched Grimwyrm × Rockfall Path conquistado: unidades não podem ser jogadas lá — não dá para jogar', () => {
  const s = new Scenario();
  const e = s.e;
  setBf(s, 0, 'SFD-216');
  const gw = s.put(0, 'SFD-015', 'hand');
  s.runes(0, rs(R.fury, 4));
  e.bfs[0].controller = 0;
  e.conqueredThisTurn.push('0-0');
  s.go();
  assert.ok(!s.d.options.some((o) => o.obj === gw.id && /^Jogar/.test(o.label)), s.d.options.map((o) => o.label).join(' | '));
});

test(
  'C23 Temporal Breach num Elder Dragon com Dragon Roost: as duas exigências de local se contradizem — o dono escolhe',
  { todo: 'depende da regra geral A16 (exigências obrigatórias contraditórias), da seção A' },
  () => {
    const s = new Scenario();
    const e = s.e;
    setBf(s, 1, 'VEN-157');
    const dr = s.put(0, 'UNL-118', base(0));
    s.put(0, 'VEN-066', 'hand');
    s.runes(0, rs(R.mind, 5));
    s.go();
    s.pick('Jogar Temporal Breach');
    let offered: string[] = [];
    run(s, (d) => {
      if (/onde\?/.test(d.prompt)) {
        offered = d.options.map((o) => o.label);
        return pickBy(d, /custo adicional/);
      }
      if (d.kind !== 'priority' && d.options.some((o) => o.obj === dr.id)) return pickObj(d, dr);
      return undefined;
    });
    assert.ok(offered.some((l) => /base/.test(l)) && offered.some((l) => /custo adicional/.test(l)), 'mesmo local ou Dragon Roost: ' + offered.join(' | '));
    assert.deepEqual(dr.loc, BF1, s.log(15));
    void e;
  },
);

// ───────────── C24 Profiteer × Ambessa, Matriarch of War / Kayle ─────────────
test('C24 Profiteer: pode tirar o empowered da sua Ambessa (lenda) para empoderar a Kayle (que pode ter até 3)', () => {
  const s = new Scenario();
  const e = s.e;
  const amb = e.newObj('VEN-153', 0, 'legend');
  e.pl[0].legend = amb.id;
  amb.empowered = true;
  const k = s.put(0, 'VEN-134', base(0));
  e.empowerObj(k, 0);
  s.put(0, 'VEN-082', 'hand');
  s.runes(0, rs(R.body, 4));
  s.go();
  s.pick('Jogar Profiteer');
  run(s, (d) => {
    if (d.prompt.includes('onde?')) return pickBy(d, /base/);
    if (/Profiteer: desempower qual/.test(d.prompt)) return pickObj(d, amb);
    if (/Profiteer: empower qual/.test(d.prompt)) return pickObj(d, k);
    return undefined;
  });
  assert.match(s.log(20), /Ambessa, Matriarch of War deixa de estar Empowered/, s.log(20));
  assert.equal(e.empowerCount(k), 2, s.log(20));
  // "When you empower something else, empower me": a Ambessa volta a ficar empoderada pelo gatilho dela
  assert.ok(amb.empowered, s.log(20));
});

// ───────────── C25 Dragon Form + Stupefy × Fiora, Grand Duelist ─────────────
test('C25 Dragon Form numa unidade com -1 do Stupefy: vai direto para 4 (nunca 5) e a Fiora não dispara', () => {
  for (const stupefied of [true, false]) {
    const s = new Scenario();
    const e = s.e;
    const f = e.newObj('SFD-205', 0, 'legend');
    e.pl[0].legend = f.id;
    const u = s.put(0, 'OGN-054', base(0)); // 3
    if (stupefied) e.giveMight(u, -1, 'turn', 1);
    s.put(0, 'VEN-116', 'hand');
    s.runes(0, rs(R.order, 3));
    s.go();
    s.pick('Jogar Dragon Form');
    let asked = false;
    run(s, (d) => {
      if (/Fiora/.test(d.prompt)) {
        asked = true;
        return ['no'];
      }
      if (d.kind !== 'priority' && d.options.some((o) => o.obj === u.id)) return pickObj(d, u);
      return undefined;
    });
    assert.equal(e.might(u), stupefied ? 4 : 5, s.log(10));
    assert.equal(asked, !stupefied, `Fiora ${stupefied ? 'não ' : ''}dispara: ` + s.log(10));
  }
});

// ───────────── C26 Hostile Takeover + Temporal Breach ─────────────
test('C26 Hostile Takeover + Temporal Breach: a unidade do oponente na sua base não pode ser jogada lá pelo dono — fica banida', () => {
  const s = new Scenario();
  const e = s.e;
  const u = s.put(1, 'OGN-054', base(0)); // de B, tomada por A e movida para a base de A
  u.controller = 0;
  s.put(0, 'VEN-066', 'hand');
  s.runes(0, rs(R.mind, 3));
  s.go();
  s.pick('Jogar Temporal Breach');
  run(s, (d) => (d.kind !== 'priority' && d.options.some((o) => o.obj === u.id) ? pickObj(d, u) : undefined));
  assert.equal(u.zone, 'banish', s.log(10));
  assert.ok(!e.units().includes(u));
});

// ───────────── C27 Renekton, Brute ─────────────
test('C27 Renekton, Brute: "become 10 or more" é mudança de estado — já em 10+, não dispara de novo', () => {
  const s = new Scenario();
  const e = s.e;
  const r = s.put(0, 'VEN-092', base(0)); // 4
  e.giveMight(r, 5); // 9
  s.runes(0, rs(R.body, 3));
  s.go();
  const act = () => s.pick('+1 Might neste turno');
  act();
  run(s);
  assert.equal(e.might(r), 10);
  assert.ok(r.empowered, 'ficou 10: empodera ' + s.log(10));
  e.disempower(r); // (Profiteer tirando o empowered)
  s.go();
  act();
  run(s);
  assert.equal(e.might(r), 11);
  assert.ok(!r.empowered, 'já estava em 10+: não dispara de novo ' + s.log(10));
  // Stupefy de 11 para 10: continua 10+, não dispara
  e.giveMight(r, -1, 'turn', 1);
  s.go();
  act();
  run(s);
  assert.ok(!r.empowered, s.log(10));
});

// ───────────── C28 Icathian Rain / Heisho / Irelia, Fervent ─────────────
test('C28 Icathian Rain com um alvo no Heisho: não paga o Deflect da Irelia em outro campo; só para aquele spell', () => {
  const s = new Scenario();
  const e = s.e;
  setBf(s, 0, 'VEN-158');
  const here = s.put(1, 'UNL-118', BF0); // Elder Dragon 10
  const ir = s.put(1, 'SFD-057', BF1); // Irelia, Fervent [Deflect]
  e.bfs[0].controller = 1;
  e.bfs[1].controller = 1;
  s.put(0, 'OGN-248', 'hand');
  s.runes(0, [...rs(R.fury, 5), ...rs(R.mind, 5)]); // [7] + 3 power: sem sobra para o Deflect
  s.go();
  s.pick('Jogar Icathian Rain');
  let n = 0;
  run(s, (d) => {
    if (/Icathian Rain: 2 de dano/.test(d.prompt)) return pickObj(d, n++ === 0 ? ir : here);
    return undefined;
  });
  assert.match(s.log(30), /Irelia, Fervent recebe 2 de dano/, s.log(30));
  assert.equal(e.deflectCost([[ir.id]], 0).power.length, 1, 'outro spell só na Irelia paga o Deflect');
});

// ───────────── C29 Hextech Ray + Imperial Decree + Immortal Phoenix ─────────────
test('C29 Hextech Ray num Elder Dragon com Imperial Decree ativo: o Decree mata, a Phoenix dispara e pode ser jogada do descarte', () => {
  const s = new Scenario();
  const e = s.e;
  const dr = s.put(1, 'UNL-118', BF0);
  e.bfs[0].controller = 1;
  const ph = s.put(0, 'OGN-037', 'trash');
  s.put(0, 'OGN-221', 'hand');
  s.put(0, 'OGN-009', 'hand');
  s.runes(0, [...rs(R.order, 7), ...rs(R.fury, 4)]);
  s.go();
  s.pick('Jogar Imperial Decree');
  run(s);
  s.pick('Jogar Hextech Ray');
  let asked = false;
  run(s, (d) => {
    if (/Immortal Phoenix/.test(d.prompt) && d.kind === 'confirm') {
      asked = true;
      return ['yes'];
    }
    if (d.prompt.includes('onde?')) return pickBy(d, /base/);
    if (d.kind !== 'priority' && d.options.some((o) => o.obj === dr.id)) return pickObj(d, dr);
    return undefined;
  });
  assert.equal(dr.zone, 'trash', s.log(20));
  assert.ok(asked, 'a Phoenix dispara: ' + s.log(20));
  assert.equal(ph.zone, 'board', s.log(20));
});
