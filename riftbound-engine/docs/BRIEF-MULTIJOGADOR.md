# Multijogador — revisão das cartas (FFA3, FFA4, 2v2)

O motor agora roda partidas de 2 a 4 jogadores (Core Rules de 09/10/2026, seções 483-491, 649-652). Muitas cartas foram
escritas para o 1v1 e assumem "o oponente" como `1 - p` / `opp(p)` — com 3 ou 4 jogadores isso dá jogador inexistente
(-1, 2...) e quebra, ou erra o efeito. No 2v2, "friendly" inclui o companheiro de time e "enemy" não inclui.

## Regras dos modos (resumo fiel)

- `duel` (487): 2 jogadores, 8 pontos, 2 campos. Quem joga em segundo canaliza 1 runa a mais no 1º turno.
- `ffa3` Skirmish (489): 3 jogadores, cada um com 2 oponentes, sem times, 8 pontos, 3 campos (1 de cada). Quem começa não
  compra na 1ª Fase de Compra; quem joga por último canaliza 1 runa a mais.
- `ffa4` War (490): 4 jogadores, 3 oponentes, 8 pontos, 3 campos (quem começa não traz campo). 1º turno como o FFA3.
- `2v2` Magma Chamber (491): times 0+2 × 1+3 (sentados alternados; a ordem de turno alterna os times), 11 pontos, 3 campos.
  - 491.8.d: pontos são do time (os dois companheiros sempre com o mesmo total; "ganhar/perder pontos" vale para o time).
  - 491.8.e: **"Friendly" = controlado por você OU pelo companheiro.** Ex.: "When you play me, ready a friendly unit" pode
    escolher unidade do companheiro. "Your"/"you control" continua sendo só você. "Enemy"/"opponent" = o outro time.
  - 491.8.c: controle não é compartilhado (não esconde carta em campo do companheiro, não move unidade dele).
  - 491.8.b: cada campo pontua uma vez por time por turno; campo do companheiro na etapa de pontuar fica desqualificado.
- Combate é sempre entre dois jogadores (316.7.d). Unidades não podem ir para um campo com unidades de 2 outros jogadores
  (451.2), nem para um combate de outros (449.2.a), nem para campo ocupado pelo companheiro (449.2.b); um movimento forçado
  para lá vira recall (449.2.c). O motor já trata isso.
- Focus e prioridade passam em ordem de turno por todos os jogadores (338-347). Gatilhos simultâneos: a partir do jogador
  do turno, em ordem de turno (383.3.d.1). O motor já trata isso.
- Burn Out: quem queima escolhe um oponente para ganhar o ponto (432.2.c). O motor já trata.

## API do motor (src/engine/engine.ts) — use sempre estas

- `g.np` (nº de jogadores), `g.multi` (mais de 2), `g.cfg.mode` (`'duel' | 'ffa3' | 'ffa4' | '2v2'`).
- `g.players(from = g.active)` — jogadores na partida, em ordem de turno a partir de `from` (use para "each player", na
  ordem APNAP). `g.allP` — todos os índices, inclusive quem saiu.
- `g.opponents(p)` — oponentes de p na partida, em ordem de turno depois de p ("each opponent").
- `g.teammates(p)` — companheiros (2v2). `g.isOpp(p, q)` — times diferentes. `g.team(p)`.
- `g.isEnemy(o, p)` / `g.isFriendly(o, p)` — objeto inimigo/amigo para p (com times). `o.controller === p` = "your/you control".
- `yield* g.chooseOpponent(p, prompt, filter?)` — "choose an opponent" e o "oponente" implícito: com um só, devolve ele sem
  perguntar; com vários, p escolhe. Devolve `P | undefined` (undefined se não houver).
- `g.soleOpponent(p)` — o único oponente, ou undefined se houver mais de um.
- `g.nextPlayer(p)` — próximo na ordem de turno.
- Helpers de carta (src/cards/helpers.ts): `friendly(c, o)` e `enemy(c, o)` já são cientes de times; `yours(c, o)` = você.
- Proibido: `1 - p`, `(1 - c.p) as P`, `opp(...)` (de `engine` ou de `vendetta/_ha`), `[0, 1] as P[]`, `pl[0]`/`pl[1]`.

## Como traduzir o texto da carta

| Texto | Código |
|---|---|
| "an opponent" numa condição ("if an opponent has 5+ points", "if an opponent controls a battlefield") | `g.opponents(p).some(...)` |
| "choose an opponent", ou efeito sobre "the opponent"/"an opponent" sem dizer qual (revelar mão, comprar, ganhar ponto, mover a unidade dele...) | `const q = yield* g.chooseOpponent(c.p, '…: qual oponente?'); if (q === undefined) return;` |
| "each opponent" | `for (const q of g.opponents(c.p))` |
| "each player" / "all players" | `for (const q of g.players())` (ordem de turno a partir do jogador do turno) |
| "enemy unit/gear/…" | `enemy(c, o)` ou `g.isEnemy(o, c.p)` (não `o.controller !== c.p`) |
| "friendly unit/…", "allies"/"ally" | `friendly(c, o)` ou `g.isFriendly(o, c.p)` |
| "your units", "units you control", "you control" | `o.controller === c.p` |
| "an opponent's base", "their base" | o jogador vem do contexto (o dono/controlador da unidade, ou o oponente escolhido) |
| "units you don't control" | `o.controller !== c.p` (inclui o companheiro — é o texto) |
| "enemy battlefield" / "battlefield an opponent controls" | `b.controller !== null && g.isOpp(b.controller, c.p)` |

Num efeito sem escolha explícita que no 1v1 só podia ser "o outro jogador" (ex.: "Your opponent draws 1"), use
`chooseOpponent` — no 1v1 continua automático, sem pergunta nova. Quando a carta diz "that player"/"they" referindo-se a um
jogador já determinado (o controlador da unidade alvo, quem jogou o spell...), use esse jogador, não peça escolha.

No 1v1 o comportamento tem de ficar idêntico (sem perguntas novas): `chooseOpponent` com um só oponente não pergunta.

## Como conferir

- `npx tsc --noEmit -p .` limpo.
- Testes do 1v1 continuam passando: `node --import tsx --test tests/<arquivos da coleção>.test.ts` (e no fim todos).
- Fuzz multijogador só com as cartas da coleção: `npx tsx tests/fuzz.ts --codes OGN-001..OGN-300 --mode ffa4 --games 40`
  (também `--mode ffa3` e `--mode 2v2`). Zero erros.
- Cada carta mudada: comentário curto em português dizendo a leitura multijogador quando não for óbvia.
