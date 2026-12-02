// Decks do meta: tipos do retrato (src/data/metadecks.json, feito por scripts/metadecks.mjs) e a conversão de uma lista
// para o deck da partida. Sem tela (os testes usam); a tela está em metascreen.ts.
import { cardData } from '../engine/db';
import type { DeckList } from '../engine/engine';

export interface MetaDeck {
  id: string;
  player: string;
  rank: number;
  record: [number, number, number];
  event: string;
  date: string;
  players: number;
  /** depois da última ban list */
  post: boolean;
  url: string;
  deck: { legend: string; champion: string; main: [string, number][]; runes: [string, number][]; battlefields: string[]; side: [string, number][] };
}
export interface MetaLegend {
  code: string;
  name: string;
  /** vezes no top 4 e vitórias desde o Radiance; e só depois da última ban list */
  top: number;
  wins: number;
  topPost: number;
  winsPost: number;
  decks: MetaDeck[];
}
export interface MetaSnapshot {
  generated: string;
  source: { name: string; url: string };
  from: string;
  ban: string;
  events: number;
  eventsPost: number;
  legends: MetaLegend[];
}

const shortName = (code: string) => cardData(code).name;

/** O deck do meta no formato da partida (o campeão escolhido fica fora do principal). */
export function toDeckList(m: MetaDeck): DeckList {
  // a zona "main" do RiftMeta já vem sem o campeão escolhido (ele vem na zona "champion"), como o nosso DeckList
  const main = m.deck.main.filter(([, n]) => n > 0);
  return {
    name: `${shortName(m.deck.legend).split(',')[0]} · ${m.player}`.slice(0, 40),
    legend: m.deck.legend,
    champion: m.deck.champion,
    main,
    runes: m.deck.runes,
    battlefields: m.deck.battlefields,
  };
}
