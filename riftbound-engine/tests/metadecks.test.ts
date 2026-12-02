// Decks do meta (src/data/metadecks.json, retrato do RiftMeta feito por scripts/metadecks.mjs): toda lista tem de virar
// um deck que o jogo conhece e valida, para dar para salvar e jogar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/cards';
import { hasCard, kindOf } from '../src/engine/db';
import { checkDeck } from '../src/engine/deckcheck';
import { isImplemented } from '../src/engine/script';
import data from '../src/data/metadecks.json';
import { toDeckList, type MetaSnapshot } from '../src/ui/metadecks';

const snap = data as unknown as MetaSnapshot;

test('retrato dos decks do meta: formato e datas', () => {
  assert.ok(snap.legends.length > 10, 'lendas no retrato');
  assert.ok(snap.events > 0 && snap.eventsPost <= snap.events);
  assert.ok(snap.from <= snap.ban);
  assert.match(snap.source.url, /^https:\/\//);
  for (const l of snap.legends) {
    assert.ok(hasCard(l.code) && kindOf(l.code) === 'legend', `${l.code} é lenda`);
    assert.ok(l.topPost <= l.top && l.winsPost <= l.wins && l.wins <= l.top, `${l.code}: contagens`);
    for (const d of l.decks) assert.equal(d.deck.legend, l.code, `${l.code}: lista de outra lenda`);
  }
});

test('toda lista vira um deck do jogo: cartas conhecidas, implementadas e dentro das regras de montagem', () => {
  const problems: string[] = [];
  let n = 0;
  for (const l of snap.legends)
    for (const d of l.decks) {
      n++;
      const dl = toDeckList(d);
      const all = [dl.legend, dl.champion, ...dl.battlefields, ...dl.main.map(([c]) => c), ...dl.runes.map(([c]) => c), ...d.deck.side.map(([c]) => c)];
      for (const c of all) if (!hasCard(c) || (kindOf(c) !== 'rune' && !isImplemented(c))) problems.push(`${d.id}: ${c} desconhecida ou sem script`);
      const rep = checkDeck(dl);
      // lendas extras da Neeko não vêm do RiftMeta: o jogador completa no editor (o jogo avisa)
      const errs = rep.errors.filter((e) => !/lenda/i.test(e) || !dl.main.some(([c]) => c === 'RAD-167'));
      if (errs.length) problems.push(`${l.name} · ${d.player} (${d.event}): ${errs.join('; ')}`);
    }
  assert.ok(n > 50, 'listas no retrato');
  assert.deepEqual(problems, []);
});
