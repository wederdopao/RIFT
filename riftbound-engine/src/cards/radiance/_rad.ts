// Helpers locais do lote Radiance (A): banir o topo e poder jogá-lo, escolher modo.
import type { Ctx } from '../../engine/script';
import type { Obj } from '../../engine/types';

/**
 * "Banish the top card of your Main Deck. Until your next Ending Phase, you may play that card."
 * A carta fica banida com data.playBy/playUntil; o motor oferece "Jogar" (via 'banished') enquanto valer.
 */
export function banishTopPlayable(c: Ctx): Obj | undefined {
  const g = c.g;
  const p = c.p;
  const s = g.pl[p];
  if (!s.mainDeck.length) return undefined;
  const o = g.objs[s.mainDeck[0]];
  g.banishObj(o);
  // playUntil = turno cujo Ending Phase encerra a permissão: no seu turno antes do Ending Phase, este; no do oponente, o
  // seu próximo (turn + 1); já no seu Ending Phase, o "próximo" é o do seu turno seguinte (turn + 2). playVer: só este
  // objeto (se a carta sair e voltar à zona de banidas, é outro objeto, 124.1).
  // multijogador: o seu próximo turno vem depois de `k` turnos (ordem de turno); no seu Ending Phase, depois de uma volta
  let k = 0;
  for (let q = g.active; q !== p && k < g.np; q = g.nextPlayer(q)) k++;
  const until = g.active === p ? (g.phase === 'ending' ? g.turn + g.players().length : g.turn) : g.turn + k;
  o.data = { ...(o.data || {}), playBy: p, playUntil: until, playVer: o.zoneVersion };
  return o;
}

/** Pergunta um modo ("Choose one"). Devolve undefined se não houver modo possível. */
export function* chooseMode(c: Ctx, prompt: string, opts: { id: string; label: string }[]) {
  if (!opts.length) return undefined;
  if (opts.length === 1) return opts[0].id;
  const [m] = yield* c.g.ask(c.p, 'choose', prompt, opts);
  return m as string;
}

/** Unidades e gear aliados no tabuleiro (exceto `except`). */
export const friendlyPermanents = (c: Ctx, except?: Obj) =>
  c.g.board().filter((o) => c.g.isFriendly(o, c.p) && o !== except && (c.g.isUnit(o) || c.g.isGear(o)));
