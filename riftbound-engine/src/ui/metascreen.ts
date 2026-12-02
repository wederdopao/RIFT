// Decks do meta: o jogador escolhe uma lenda e vê as listas que ficaram no top 4 de torneios recentes, sem ter de
// procurar fora. Os dados são um retrato do RiftMeta (scripts/metadecks.mjs → src/data/metadecks.json, carregado só
// quando a tela abre). Cada lista pode ser salva nos decks da conta, copiada como código de deck ou jogada direto.
// main.ts só põe o botão na tela inicial, mostra a página 'meta' e repassa os cliques.
import * as acc from './account';
import { cardData, hasCard, kindOf } from '../engine/db';
import { checkDeck } from '../engine/deckcheck';
import { artUrl } from './art';
import { coverArt, domIcons } from './deckbuilder';
import { DOMAIN_PT, esc } from './text';
import type { Domain } from '../engine/types';
import { toDeckList, type MetaDeck, type MetaLegend, type MetaSnapshot } from './metadecks';
export { toDeckList };

interface Hooks {
  render(): void;
  home(): void;
  /** joga com um deck da conta (id 'my:<id>') */
  play(choice: string): void;
  /** abre o deck salvo no editor */
  edit(id: string): void;
}
let hooks: Hooks;
export function setMetaHooks(h: Hooks) {
  hooks = h;
}

let data: MetaSnapshot | null = null;
let loading: Promise<void> | null = null;
let failed = false;
/** Carrega o retrato (um pedaço à parte do código no site; embutido no offline). */
function load() {
  if (data || loading) return;
  loading = import('../data/metadecks.json')
    .then((m: any) => {
      data = (m.default ?? m) as MetaSnapshot;
    })
    .catch(() => {
      failed = true;
    })
    .finally(() => {
      loading = null;
      hooks.render();
    });
}

let legend: string | null = null;
let deckIdx = 0;
let query = '';
let sort: 'post' | 'all' = 'post';
let note = '';

const legendOk = (c: string) => hasCard(c) && kindOf(c) === 'legend';
const dateBr = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR');
const shortName = (code: string) => cardData(code).name;
const banDate = () => (data ? dateBr(data.ban) : '');

function toSaved(m: MetaDeck): acc.SavedDeck {
  const d = acc.fromDeckList(toDeckList(m), `${shortName(m.deck.legend).split(',')[0]} · ${m.player} (${m.rank}º ${m.event})`.slice(0, 60));
  d.side = Object.fromEntries(m.deck.side);
  return d;
}
/** Já salvo nesta conta? (mesma lista: lenda, campeão, principal, runas, campos) */
function savedId(m: MetaDeck): string | null {
  const code = acc.deckCode(toSaved(m));
  const hit = acc.profile().decks.find((d) => {
    try {
      return acc.deckCode(d) === code;
    } catch {
      return false;
    }
  });
  return hit?.id ?? null;
}

/** Cartas cuja arte a tela usa: as lendas da lista e as cartas do deck aberto. */
export function metaArtCodes(): string[] {
  if (!data) return [];
  const out = data.legends.filter((l) => legendOk(l.code)).flatMap((l) => [l.code, l.decks[0]?.deck.champion].filter((c): c is string => !!c && hasCard(c)));
  const L = legend ? data.legends.find((l) => l.code === legend) : null;
  const d = L?.decks[deckIdx];
  if (d) out.push(...d.deck.main.map(([c]) => c), ...d.deck.battlefields, ...d.deck.runes.map(([c]) => c), ...d.deck.side.map(([c]) => c));
  return out.filter((c) => hasCard(c));
}

function legendCard(l: MetaLegend): string {
  const champ = l.decks[0]?.deck.champion;
  const top = sort === 'post' ? l.topPost : l.top;
  const wins = sort === 'post' ? l.winsPost : l.wins;
  return `<button type="button" class="pick meta-leg${l.code === legend ? ' on' : ''}" data-act="metaleg" data-code="${esc(l.code)}">
    ${coverArt(l.code, champ && hasCard(champ) ? champ : null)}
    <span class="pkname">${esc(l.name)}</span>
    <span class="pksub">${top ? `${top}× no top 4` : 'sem top 4 no período'}${wins ? ` · ${wins} ${wins > 1 ? 'vitórias' : 'vitória'}` : ''}</span>
  </button>`;
}

function cardRows(list: [string, number][]): string {
  const rows = list
    .filter(([c]) => hasCard(c))
    .map(([c, n]) => ({ c, n, d: cardData(c) }))
    .sort((a, b) => (a.d.energy ?? 99) - (b.d.energy ?? 99) || a.d.name.localeCompare(b.d.name));
  return rows
    .map(({ c, n, d }) => {
      const art = artUrl(c);
      return `<li class="meta-card" title="${esc(d.text || d.name)}">${art ? `<img src="${art}" alt="" loading="lazy" draggable="false">` : '<i></i>'}<b class="meta-n">${n}×</b><span class="meta-cn">${esc(d.name)}</span>${typeof d.energy === 'number' ? `<span class="meta-cost">${d.energy}</span>` : ''}</li>`;
    })
    .join('');
}
function typeGroups(m: MetaDeck): string {
  const groups: Record<string, [string, number][]> = {};
  const label = (c: string) => {
    const t = String(cardData(c).type || '').toLowerCase();
    return t.includes('unit') ? 'Unidades' : t.includes('spell') ? 'Feitiços' : t.includes('gear') ? 'Equipamentos' : 'Outras';
  };
  const main = [...m.deck.main];
  if (!main.some(([c]) => c === m.deck.champion)) main.push([m.deck.champion, 1]);
  for (const [c, n] of main) (groups[label(c)] ??= []).push([c, n]);
  const order = ['Unidades', 'Feitiços', 'Equipamentos', 'Outras'];
  return order
    .filter((g) => groups[g]?.length)
    .map((g) => `<div class="meta-grp"><h4>${g} <small>${groups[g].reduce((s, [, n]) => s + n, 0)}</small></h4><ul>${cardRows(groups[g])}</ul></div>`)
    .join('');
}

function deckHtml(L: MetaLegend): string {
  if (!L.decks.length) return '<p class="muted">Nenhuma lista desta lenda no período.</p>';
  deckIdx = Math.min(deckIdx, L.decks.length - 1);
  const m = L.decks[deckIdx];
  const dl = toDeckList(m);
  const rep = checkDeck(dl);
  const saved = savedId(m);
  const tabs = L.decks
    .map(
      (d, i) =>
        `<button type="button" role="tab" class="meta-tab${i === deckIdx ? ' on' : ''}" data-act="metadeck" data-i="${i}" aria-selected="${i === deckIdx}"><b>${d.rank}º</b> ${esc(d.player)}<small>${esc(dateBr(d.date))} · ${d.players || '?'} jogadores${d.post ? '' : ' · antes da ban list'}</small></button>`,
    )
    .join('');
  const warn = rep.errors.length
    ? `<p class="err">Esta lista não fecha nas regras daqui: ${esc(rep.errors[0])}</p>`
    : rep.banned.length
      ? `<p class="meta-ban">Tem carta banida no Padrão desde ${banDate()}: <b>${esc(rep.banned.join(', '))}</b>. Dá para jogar no Casual.</p>`
      : '';
  const runes = m.deck.runes.map(([c, n]) => `${n}× ${esc(shortName(c))}`).join(' · ');
  const bfs = m.deck.battlefields.map((c) => esc(shortName(c))).join(' · ');
  return `<div class="meta-tabs" role="tablist" aria-label="Listas">${tabs}</div>
    <article class="meta-deck">
      <header class="meta-dhead">
        <div><span class="tour-kicker">${m.rank}º lugar · ${m.record[0]}-${m.record[1]}${m.record[2] ? `-${m.record[2]}` : ''}</span>
          <h3>${esc(m.player)}</h3>
          <p class="muted small">${esc(m.event)} · ${esc(dateBr(m.date))}${m.players ? ` · ${m.players} jogadores` : ''} · <a href="${esc(m.url)}" target="_blank" rel="noopener">ver no RiftMeta</a></p>
          <p class="small">Campeão: <b>${esc(shortName(m.deck.champion))}</b></p>
        </div>
        <div class="btns meta-acts">
          ${saved ? `<button type="button" class="primary" data-act="metaplay" data-saved="${esc(saved)}">Jogar com este deck</button><button type="button" data-act="metaedit" data-saved="${esc(saved)}">Abrir em Meus decks</button>` : `<button type="button" class="primary" data-act="metasave">Salvar nos meus decks</button><button type="button" data-act="metasaveplay">Salvar e jogar</button>`}
          <button type="button" data-act="metacopy">Copiar código</button>
        </div>
      </header>
      ${warn}${note ? `<p class="meta-note">${esc(note)}</p>` : ''}
      <div class="meta-cols">
        <div class="meta-main">${typeGroups(m)}</div>
        <aside class="meta-side">
          <div class="meta-grp"><h4>Runas</h4><p class="small">${runes}</p></div>
          <div class="meta-grp"><h4>Campos de batalha</h4><p class="small">${bfs}</p></div>
          ${m.deck.side.length ? `<div class="meta-grp"><h4>Side <small>${m.deck.side.reduce((s, [, n]) => s + n, 0)}</small></h4><ul>${cardRows(m.deck.side)}</ul></div>` : ''}
        </aside>
      </div>
    </article>`;
}

export function metaHtml(topbar: string): string {
  load();
  const top = `<div class="lad-top"><button type="button" data-act="metahome">← Início</button></div>`;
  const head = `<div class="hero"><h1>Decks do meta</h1><p>Escolha uma lenda e veja as listas que ficaram entre os 4 primeiros em torneios recentes. Dá para salvar nos seus decks e jogar na hora.</p></div>`;
  if (!data)
    return `${topbar}<main class="setup meta">${top}${head}<p class="muted">${failed ? 'Não deu para carregar os decks agora.' : 'Carregando…'}</p></main>`;
  const q = query.trim().toLowerCase();
  const legends = data.legends
    .filter((l) => legendOk(l.code) && l.decks.length && (!q || l.name.toLowerCase().includes(q) || cardData(l.code).domains.some((d) => d.toLowerCase().includes(q))))
    .sort((a, b) => (sort === 'post' ? b.topPost - a.topPost || b.winsPost - a.winsPost : 0) || b.top - a.top || b.wins - a.wins || a.name.localeCompare(b.name));
  const L = legend ? data.legends.find((l) => l.code === legend) ?? null : null;
  const doms = L ? (cardData(L.code).domains as Domain[]) : [];
  const legendBox = L
    ? `<section class="mz meta-detail" aria-label="Listas de ${esc(L.name)}">
        <div class="meta-lhead">${coverArt(L.code, L.decks[0]?.deck.champion ?? null)}<div><span class="tour-kicker">${domIcons(doms)} ${doms.map((d) => DOMAIN_PT[d] ?? d).join(' · ')}</span><h2>${esc(L.name)}</h2>
          <p class="muted small">${L.topPost}× no top 4 e ${L.winsPost} ${L.winsPost === 1 ? 'vitória' : 'vitórias'} depois da ban list de ${banDate()} · ${L.top}× no top 4 e ${L.wins} ${L.wins === 1 ? 'vitória' : 'vitórias'} desde o Radiance</p>
          <button type="button" data-act="metaback">Outras lendas</button></div></div>
        ${deckHtml(L)}
      </section>`
    : '';
  const list = `<section class="mz meta-list" aria-label="Lendas">
      <div class="meta-filter"><input id="metaq" value="${esc(query)}" placeholder="Buscar lenda ou domínio" autocomplete="off" aria-label="Buscar lenda">
        <div class="hub-viss" role="radiogroup" aria-label="Ordem">
          <button type="button" role="radio" class="hub-vis${sort === 'post' ? ' on' : ''}" data-act="metasort" data-v="post" aria-checked="${sort === 'post'}"><b>Depois da ban list</b><span>desde ${banDate()}</span></button>
          <button type="button" role="radio" class="hub-vis${sort === 'all' ? ' on' : ''}" data-act="metasort" data-v="all" aria-checked="${sort === 'all'}"><b>Desde o Radiance</b><span>desde ${dateBr(data.from)}</span></button>
        </div></div>
      <div class="pkgrid meta-legs">${legends.map(legendCard).join('') || '<p class="muted">Nenhuma lenda com esse nome.</p>'}</div>
    </section>`;
  const foot = `<p class="note fineprint">Dados do <a href="${esc(data.source.url)}" target="_blank" rel="noopener">${esc(data.source.name)}</a> (resultados de torneios do TopDeck.gg, riftbound.gg, Riftools e BoundRift): ${data.events} torneios de Constructed desde ${dateBr(data.from)}, ${data.eventsPost} depois da ban list. Retrato de ${new Date(data.generated).toLocaleDateString('pt-BR')}.</p>`;
  return `${topbar}<main class="setup meta">${top}${head}${legendBox}${list}${foot}</main>`;
}

function current(): MetaDeck | null {
  const L = data && legend ? data.legends.find((l) => l.code === legend) : null;
  return L?.decks[deckIdx] ?? null;
}
const ACTS = new Set('metahome metaleg metaback metadeck metasort metasave metasaveplay metaplay metaedit metacopy'.split(' '));
export function onMetaClick(t: HTMLElement): boolean {
  const el = t.closest('[data-act]') as HTMLElement | null;
  const a = el?.dataset.act;
  if (!el || !a || !ACTS.has(a) || !document.querySelector('.setup.meta')) return false;
  if (a !== 'metacopy') note = '';
  if (a === 'metahome') return hooks.home(), true;
  if (a === 'metaleg') {
    legend = el.dataset.code!;
    deckIdx = 0;
    hooks.render();
    window.scrollTo(0, 0);
    return true;
  }
  if (a === 'metaback') legend = null;
  else if (a === 'metadeck') deckIdx = Number(el.dataset.i) || 0;
  else if (a === 'metasort') sort = el.dataset.v === 'all' ? 'all' : 'post';
  else if (a === 'metasave' || a === 'metasaveplay') {
    const m = current();
    if (m) {
      const d = toSaved(m);
      acc.saveDeck(d);
      if (a === 'metasaveplay') return hooks.play(`my:${d.id}`), true;
      note = `Salvo em Meus decks como "${d.name}".`;
    }
  } else if (a === 'metaplay') return hooks.play(`my:${el.dataset.saved}`), true;
  else if (a === 'metaedit') return hooks.edit(el.dataset.saved!), true;
  else if (a === 'metacopy') {
    const m = current();
    if (m) {
      const code = acc.deckCode(toSaved(m));
      navigator.clipboard?.writeText(code).then(
        () => ((note = 'Código do deck copiado.'), hooks.render()),
        () => ((note = code), hooks.render()),
      );
    }
    return true;
  }
  hooks.render();
  return true;
}
if (typeof document !== 'undefined')
  document.addEventListener('input', (ev) => {
    const el = ev.target as HTMLInputElement;
    if (el?.id !== 'metaq') return;
    query = el.value;
    hooks.render();
  });
