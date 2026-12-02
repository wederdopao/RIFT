// Retrato dos melhores decks por lenda, tirado do RiftMeta (https://riftmeta.northeurope.cloudapp.azure.com/), que junta
// os resultados de torneio (TopDeck, riftbound.gg, Riftools, BoundRift...). A API deles não libera o acesso direto do
// navegador (sem CORS), então o jogo usa este retrato: `npm run metadecks` grava `src/data/metadecks.json` (rode antes
// de `npm run publicar` para atualizar o site; sem internet, fica o retrato anterior).
//
// O que entra: torneios de Constructed desde o lançamento do Radiance, os 4 primeiros de cada um (é o que o RiftMeta
// publica), sem repetir o mesmo torneio vindo de fontes diferentes. Por lenda: quantas vezes ficou no top 4, quantas
// venceu (antes e depois da última ban list) e até MAX_DECKS listas — primeiro as de depois da ban list, depois pela
// colocação e pelo tamanho do torneio. Os códigos das cartas são passados para os nossos (variantes e artes
// alternativas viram a carta base pelo nome).
// node scripts/metadecks.mjs [--from 2026-10-16] [--ban 2026-11-23] [--max 8]
import { readFileSync, writeFileSync } from 'node:fs';

const BASE = 'https://riftmeta.northeurope.cloudapp.azure.com';
const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] : d;
};
const FROM = arg('from', '2026-10-16'); // lançamento do Radiance
const BAN = arg('ban', '2026-11-23'); // última ban list do Padrão
const MAX_DECKS = Number(arg('max', 8));
const OUT = 'src/data/metadecks.json';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(path) {
  for (let k = 0; ; k++) {
    try {
      const r = await fetch(BASE + path, { headers: { accept: 'application/json', 'user-agent': 'riftbound-mesa (projeto de fã; retrato de decks)' } });
      if (r.ok) return await r.json();
      if (r.status === 404) return null;
      throw new Error(`HTTP ${r.status}`);
    } catch (e) {
      if (k >= 2) throw new Error(`${path}: ${e.message}`);
      await sleep(1500 * (k + 1));
    }
  }
}

// cartas do jogo: código → nome; nome → código base (para variantes e artes alternativas)
const cards = JSON.parse(readFileSync('src/data/cards.json', 'utf8'));
const entries = Array.isArray(cards) ? cards.map((c) => [c.code, c]) : Object.entries(cards);
const known = new Map(entries);
const byName = new Map();
for (const [code, c] of entries) if (!byName.has(c.name)) byName.set(c.name, code);
let unknown = 0;
function ours(card) {
  const code = String(card.public_code || '').toUpperCase();
  if (known.has(code)) return code;
  const base = code.replace(/[A-Z*]+$/, '');
  if (known.has(base) && known.get(base).name === card.name) return base;
  const n = byName.get(card.name);
  if (n) return n;
  unknown++;
  return null;
}

// ── torneios ──
const events = [];
for (let offset = 0; ; offset += 50) {
  const page = await get(`/api/results?limit=50&offset=${offset}`);
  if (!page?.items?.length) break;
  events.push(...page.items);
  const oldest = page.items[page.items.length - 1].start_at.slice(0, 10);
  if (oldest < FROM || offset + 50 >= page.total) break;
  await sleep(400);
}
// o mesmo torneio aparece por várias fontes: fica um (o de mais colocações com deck)
const seen = new Map();
for (const ev of events) {
  if (ev.format !== 'Constructed' || ev.start_at.slice(0, 10) < FROM || !ev.top?.length) continue;
  const first = ev.top.find((t) => t.rank === 1) || ev.top[0];
  // fontes diferentes contam os jogadores de jeitos diferentes (515 × 513): a data e o campeão do torneio bastam
  const key = `${ev.start_at.slice(0, 10)}|${(first.player || '').trim().toLowerCase()}|${first.legend?.name}`;
  const prev = seen.get(key);
  if (!prev || ev.top.filter((t) => t.has_deck).length > prev.top.filter((t) => t.has_deck).length) seen.set(key, ev);
}
const evs = [...seen.values()];
console.log(`${events.length} resultados lidos, ${evs.length} torneios de Constructed desde ${FROM}`);

// ── colocações por lenda ──
const legends = new Map();
for (const ev of evs) {
  const date = ev.start_at.slice(0, 10);
  const post = date >= BAN;
  for (const t of ev.top) {
    if (!t.legend) continue;
    const code = ours(t.legend);
    if (!code) continue;
    const L = legends.get(code) || { code, name: known.get(code).name, top: 0, wins: 0, topPost: 0, winsPost: 0, cands: [] };
    L.top++;
    if (t.rank === 1) L.wins++;
    if (post) {
      L.topPost++;
      if (t.rank === 1) L.winsPost++;
    }
    if (t.has_deck && t.deck_id) L.cands.push({ id: t.deck_id, rank: t.rank, player: t.player, record: [t.wins, t.losses, t.draws], event: ev.name, eventId: ev.id, date, players: ev.players || 0, post });
    legends.set(code, L);
  }
}

// ── listas ──
const zone = { legend: 'legend', champion: 'champion', main: 'main', runes: 'runes', battlefields: 'battlefields', side: 'side' };
let fetched = 0;
let skipped = 0;
const out = [];
for (const L of [...legends.values()].sort((a, b) => b.topPost - a.topPost || b.top - a.top)) {
  const picked = L.cands.sort((a, b) => Number(b.post) - Number(a.post) || a.rank - b.rank || b.players - a.players || (a.date < b.date ? 1 : -1));
  const decks = [];
  const sigs = new Set();
  for (const c of picked) {
    if (decks.length >= MAX_DECKS) break;
    const d = await get(`/api/decks/public/${c.id}`);
    fetched++;
    await sleep(250);
    if (!d?.cards?.length) continue;
    const list = { legend: '', champion: '', main: {}, runes: {}, battlefields: [], side: {} };
    for (const x of d.cards) {
      const code = ours(x.card);
      const z = zone[x.zone];
      if (!code || !z) continue;
      if (z === 'legend') list.legend = code;
      else if (z === 'champion') list.champion = code;
      else if (z === 'battlefields') list.battlefields.push(code);
      else list[z][code] = (list[z][code] || 0) + x.quantity;
    }
    if (!list.legend || !list.champion) continue;
    // lista incompleta na fonte (ex.: só parte do deck publicada): fica de fora
    const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
    if (sum(list.main) + 1 < 40 || sum(list.runes) !== 12 || list.battlefields.length !== 3) {
      skipped++;
      continue;
    }
    const pairs = (o) => Object.entries(o).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    // a mesma lista do mesmo jogador (torneio repetido por outra fonte, ou a lista repetida em dois torneios): uma só
    const sig = `${c.player.trim().toLowerCase()}|${JSON.stringify([list.champion, pairs(list.main), pairs(list.runes), [...list.battlefields].sort()])}`;
    if (sigs.has(sig)) continue;
    sigs.add(sig);
    decks.push({
      id: c.id,
      player: c.player,
      rank: c.rank,
      record: c.record,
      event: c.event,
      date: c.date,
      players: c.players,
      post: c.post,
      url: `${BASE}/decks/${c.id}`,
      deck: { legend: list.legend, champion: list.champion, main: pairs(list.main), runes: pairs(list.runes), battlefields: list.battlefields, side: pairs(list.side) },
    });
  }
  out.push({ code: L.code, name: L.name, top: L.top, wins: L.wins, topPost: L.topPost, winsPost: L.winsPost, decks });
}

const snapshot = {
  generated: new Date().toISOString(),
  source: { name: 'RiftMeta', url: BASE },
  from: FROM,
  ban: BAN,
  events: evs.length,
  eventsPost: evs.filter((e) => e.start_at.slice(0, 10) >= BAN).length,
  legends: out,
};
writeFileSync(OUT, JSON.stringify(snapshot));

// memória de meta da IA (src/ai/ai.ts): por lenda, quantas cópias de cada carta aparecem nas listas (principal +
// campeão) — com ela a IA imagina a mão provável do oponente sem olhar a de verdade
const prior = {};
for (const l of out) {
  const w = {};
  for (const d of l.decks) for (const [c, n] of [...d.deck.main, [d.deck.champion, 1]]) w[c] = (w[c] || 0) + n;
  if (Object.keys(w).length) prior[l.code] = Object.entries(w).sort((a, b) => b[1] - a[1]);
}
writeFileSync('src/data/metaprior.json', JSON.stringify(prior));
console.log(`${out.length} lendas, ${fetched} listas lidas, ${out.reduce((n, l) => n + l.decks.length, 0)} guardadas (${skipped} incompletas ficaram de fora); cartas sem correspondência: ${unknown} → ${OUT}`);
