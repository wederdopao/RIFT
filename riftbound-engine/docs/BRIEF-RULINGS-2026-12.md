# Revisão de regras e rulings novos (dezembro/2026)

O motor foi escrito com as Core Rules de 16/07/2026 (`ref/riftbound/rules.json`) e os textos das cartas. Depois disso a
Riot publicou (fontes oficiais, lidas em 02/12/2026):

- **Core Rules: Radiance Patch Notes** (documento de 09/10, vale desde 16/10/2026) —
  https://playriftbound.com/en-us/news/announcements/core-rules-radiance-patch-notes-effective-october-16-2026/
- **Radiance Rules FAQ and Clarifications** (26/10/2026) —
  https://playriftbound.com/en-us/news/organizedplay/radiance-rules-faq-and-clarifications/
- **Vendetta Rules FAQ and Clarifications** (14/08/2026) —
  https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/

Precedência: o FAQ vale sobre o documento de regras de 09/10 até sair outro documento. Nada novo de regras saiu em
novembro (só ban list e política de torneio). O contêiner não lê essas páginas direto: o resumo abaixo veio de uma
leitura feita pelo agente de busca (paráfrase; números de regra como a Riot cita).

Padrão de sempre (ver `docs/BRIEF-EXATIDAO.md`): cada item vira um teste que reproduz a situação do ruling e confere o
resultado; se o motor já faz certo, o teste fica como prova. Nada simplificado; sem `notes`.

## A. Mudanças de regra (patch notes do Radiance)

1. **Deploy** (gear): pode ser jogado em qualquer campo (do inimigo ocupado, próprio, sem controle). Se um oponente
   **segura** (holds) um campo onde você tem gear com Deploy, esse gear morre. Fica no campo até ser destruído; efeitos
   podem movê-lo.
2. **Disarm** (unidade): gatilho de ataque — a 1ª vez que a unidade ataca em cada combate, uma unidade inimiga naquele
   campo recebe -X [M] neste turno (Disarm 2 = -2). Várias fontes somam num gatilho só (como Assault/Shield).
3. **Show Off** (unidades e spells): revelar uma carta que combina da mão **ou** escolher (pick) um objeto amigo no
   tabuleiro (carta ou ficha) com as características. O que for referenciado fica **travado** no momento em que foi
   mostrado (Primordial Roar: o dano continua mesmo que a unidade volte para a mão — Star-Crossed — ou seja descartada —
   Lunar Boon; mudanças de [M] depois não mudam o dano; 832.1.d.1). **Carta virada para baixo não pode ser mostrada**
   (Gutter Guardian; 811.5.a, 129.4): não tem características da frente. Só a carta da mão é revelada.
4. **Camada de cópia**: efeitos de cópia têm a **1ª camada** própria (antes de trait-altering, ability-altering,
   aritmética). Cópia só interage com cópia. Traço dado por efeito (tag Mech do Experimental Hexplate) **não** é copiado.
5. **Ação de jogo "copiar"**: objeto criado como cópia (fichas do Zilean, Time Mage) nasce com os traços copiáveis do
   original como se fossem impressos — não tem efeito de cópia.
6. **Decisões extras de deckbuilding** (Neeko) — já existe (`extraLegends`).
7. **Unidades não podem ser anexadas** a outros objetos. Objeto anexado que **vira unidade** se solta ao virar unidade
   (Orianna, Lady of Clockwork: o equipamento escolhido se solta; o equip dele pode ser ativado mas não anexa nada;
   gatilhos de Weaponmaster não fazem nada; 143.5, 435.1.h, 718.6). Efeito que tentaria anexar uma unidade sem antes
   ela deixar de ser unidade não faz nada.
8. **Cálculo de camadas por objeto**: cada objeto é calculado sozinho; se depende de outro, o outro é avaliado antes;
   referências mútuas são avaliadas juntas, camada por camada.
9. **"Pick" × "choose"**: "pick" é escolha sem alvo; "choose" é alvo.
10. **Escopo de cláusula condicional** codificado (sem texto disponível; só conferir nada óbvio quebrado).
11. **Ações na finalização**: instrução que pergunta se "você" fez algo na finalização confere se a ação foi feita,
    não por quem; se o controle mudar depois, continua valendo.
12. **Fazer novas escolhas** (substitui o modelo do FAQ do Vendetta): **todas** as decisões são refeitas (pode repetir
    as mesmas, não pode refazer só parte); todas têm de ser legais; habilidades que disparam ao ser alvo disparam de
    novo, mesmo com o mesmo alvo.
13. **Item pendente na pilha não é alvo legal** de spell/habilidade.
14. **Empower**: objeto com habilidade de Empower pode ter/ganhar permissão de ser empoderado várias vezes e ignora o
    "Play only if not Empowered"; ativar no máximo é permitido e não faz nada.
15. **Instrução ignorada × anulada**: *ignorada* = alvo ilegal na resolução (mistarget) → as instruções seguintes
    ligadas a ela também são ignoradas. *Anulada* = substituída, pulada, impossível (ou "não pode") → as seguintes
    ligadas **ainda acontecem**. Exemplos oficiais (FAQ do Vendetta): unidade que "não pode morrer" escolhida pelo
    Hidden Blade → o dono compra 2 (anulada); unidade escolhida pelo Hidden Blade e movida para a base pelo Flash em
    resposta → não compra (ignorada); unidade salva pela Zhonya's Hourglass em resposta → compra 2 (anulada); Ride the
    Wind numa unidade em Vilemaw's Lair (não pode ir para a base) → a unidade **é preparada** (anulada).
16. **Exigências obrigatórias e restrições**: duas exigências positivas contraditórias (Temporal Breach + Dragon Roost
    com Elder Dragon) → o jogador escolhe uma; restrição ("só num campo que você conquistou neste turno": Perched
    Grimwyrm) vence permissão: não dá para jogar o Grimwyrm no Dragon Roost sem ter conquistado o Dragon Roost neste
    turno; Grimwyrm + Rockfall Path sem conquistar = não dá para jogar. Pagar e falhar desfaz tudo e a carta volta.
    (054.2, 369.3)

## B. Rulings de cartas — Radiance (patch notes + FAQ de 26/10)

1. **Ekko, Boy Who Shattered Time + Unlicensed Armory**: "at end of turn" = fim **deste** turno; o "Kill me" dado só
   dispara uma vez; se a unidade muda de zona antes, o texto dado some (359.3.e.16, 124.1).
2. **Chronobreak** (bane várias unidades): cada dono ordena as próprias; as do jogador do turno entram primeiro na
   pilha, depois os outros na ordem de turno; nada entra na pilha ao mesmo tempo; pendentes finalizam do mais velho
   para o mais novo (303.2.a).
3. **Transpositionist** (habilidade ativada) num Gangplank, Naval empoderado de 6 [M]: a volta para a mão é
   substituída por +3 [M] neste turno, o Transpositionist lê 9 [M] e permite jogar Angler Wyrm (359.3.e.13 e .a).
4. **Orianna, Lady of Clockwork**: (a) equipamento anexado escolhido se solta ao virar unidade (ver A7); (b) gear com
   Deploy num campo vira unit-gear na resolução; se o controlador não controla o campo, o campo fica contestado e um
   combate/showdown é montado na próxima limpeza, abrindo quando a pilha esvaziar (190.3.a, 323.7/8/11/12); (c) ao
   escolher outro gear, o anterior deixa de ser unidade mas os equipamentos anexados **continuam anexados** (o bônus de
   [M] não vale, o texto vale); gear de Deploy na base continua na base; no intervalo entre os dois gatilhos nenhum é
   unidade (137.3.b).
5. **Neeko, Blending In**: 3 lendas escolhidas no deckbuilding, comuns a todas as Neekos; diferentes entre si e da
   lenda campeã; a Neeko jogada põe uma na Legend Zone enquanto estiver no tabuleiro (saiu → a lenda deixa de
   existir); cada lenda no máximo uma vez (a 4ª Neeko falha); são cartas de lenda, não fichas; entram prontas; "Ready
   your legend" não tem alvo, "Ready a friendly legend" tem (103.1, 440.2.a, 440.3.b/c, 355.10.g).
6. **Kharox + Neeko** jogada do descarte do oponente: o oponente não ganha uma lenda das escolhas **dele**… (ruling
   exato: se o deck de quem jogou tem pelo menos uma Neeko, ele põe uma das **próprias** lendas de deckbuilding como se
   tivesse jogado uma Neeko sua; sem Neeko no deck principal ou no side, a instrução é ignorada).
7. **Ahri, Confident**: "redução" = um objeto seu faz uma unidade receber efeito de -[M]. Discipline numa unidade
   atordoada de 1 [M] perto de Leona, Zealot **dispara** a Ahri (passa de -0 para -2); numa de 3 [M] já com -2 da
   Leona, não dispara. -[M] diferente de zero de spell/gatilho/ativada dispara.
8. **Mobilize / Catalyst of Aeons / Seraphic Wyvern**: com o Wyvern em jogo e só 1 runa no deck de runas, Mobilize
   **não** compra (referência à ação é à ação original, não ao objeto que o Wyvern canaliza); Catalyst com 2 runas
   restantes também não compra (359.3.e.14.c).
9. **Meticulous Restorationist + Mordekaiser, Iron Revenant**: pode banir carta do descarte com o Mordekaiser para
   pagar ao jogar o Restorationist do descarte pelo gatilho dele (356.1.a). O Power do Mordekaiser só paga **unidades**.
10. **Atakhan + Mordekaiser**: não dá para matar uma unidade pelo custo adicional do Atakhan e banir a mesma para pagar
    o Power: Energy e Power são pagos antes dos custos adicionais não padrão (357.1, 357.2).
11. **Runeblade Anvil** ("até a sua próxima Ending Phase"): morta no turno do oponente → pode jogar até começar a
    Ending Phase do seu próximo turno; morta no seu turno → **não** pode na Ending Phase desse mesmo turno (a permissão
    acaba quando começa a sua próxima Ending Phase); morta na sua própria Ending Phase → até a Ending Phase do seu
    próximo turno.
12. **Hunters' Circle + Baron Nashor** sem Baron Pit: pode jogar por [9][C][C][C] (o desconto vale na finalização; o
    "entra no Baron Pit" é depois) (355.2).
13. **Riven, The Exile + Baron Nashor** (controla um campo, sem Baron Pit): o Baron entra **pronto** no Baron Pit (as
    duas substituições se aplicam; 355.2).
14. **Riven, Broken Blade** (gatilho de exaurir, "escolha um que não foi escolhido neste turno"): o buff é gasto na
    **resolução**, não na finalização (383.3.b).
15. **Riven, Broken Blade + Stellacorn Herder** com Standard Move: o gatilho de exaurir (Riven) entra na pilha antes do
    de mover; o custo do movimento é pago antes do movimento (203).
16. **Standard Move + Gravity Field**: não dá para tentar o movimento se ele for impossível ou o custo não puder ser
    pago; se não puder, tudo é desfeito e o movimento é cancelado (não dá para "recusar o custo e exaurir a unidade").
17. **Charm + Gravity Field**: Charm manda **você** mover a unidade inimiga: você paga [1][A] só se o Gravity Field for
    do seu oponente (412.2).
18. **Angler Wyrm (ativada) + Gravity Field**: o oponente tem de pagar; se não pagar, a unidade não se move (412.2,
    204.4/.b/.c).
19. **Angler Wyrm + Hunker Down**: o oponente manda você mover uma unidade — tem de ser uma que **pode** se mover; se
    nenhuma pode, a instrução é anulada.
20. **Possession + Ekko, Revolutionary** (do oponente): pode usar a habilidade dele para banir e jogar de novo, e você
    o controla quando volta (378, 191.2).

## C. Rulings de cartas — Vendetta (FAQ de 14/08)

1. **Flow "then banish it"** = se o spell sairia da pilha depois de finalizar e a saída não veio da própria execução,
   é banido. **Abandon** devolvendo à mão conta como sair da pilha → banido. Idem Kai'Sa, Evolutionary e Fizz,
   Trickster. (Já há código: `data.flowBy`; conferir os três.)
2. **Abandon × Mel, Newly Awakened** empoderada: Abandon não anula (Mel), a substituição "volta para a mão" não tem o
   que substituir; o spell vai para o descarte; o Abandon só faz o Predict.
3. **Rebuttal**: ganhar o controle não é anular; quem impede anular não impede; sem pagar [A], não ganha o controle e o
   spell não é anulado. (Novas escolhas: ver A12.)
4. **Iascylla** (gatilho atrasado) refere o campo que ela segurou (informação da condição, na hora do gatilho);
   **Azir, Sovereign** (gatilho de ataque) refere o campo onde ele está **na resolução**; se não está em campo, a
   instrução é ignorada (359.3.f.1–3.b).
5. **Moonfall × Mel** empoderada: a escolhida -3 [M], as outras inimigas do campo -2 cada; a substituição só vale para
   a escolhida (370.1, 370.1.b).
6. **Stupefy × Mel** empoderada: -2 [M] até mínimo 1 (a substituição herda o mínimo; 375).
7. **Shady Spectacles / Svellsongur / Akshan, Mischievous / Aphelios, Exalted**: Spectacles numa unidade não
   empoderada copiando uma empoderada → o *empowered* não é copiado; modificações temporárias ficam (477.1.b.1.b).
   Anexar é uma substituição: primeiro anexa, depois aplica a cópia. Akshan rouba o Spectacles equipado → o antigo
   perde a cópia; Akshan vira cópia de uma unidade amiga escolhida; se for o Aphelios, o gatilho do Aphelios **não**
   dispara. Svellsongur no Aphelios **não** dispara duas vezes (substitui o FAQ do Spiritforged) (369.1, 370.1.b.1,
   370.1.a.2).
8. **Sand Soldier copiando Azir, Ascendant** (Spectacles): reanexar dá direito a usar a ativada copiada de novo (cada
   cópia é uma habilidade nova); modificações temporárias persistem.
9. **Ki Barrier + Lotus Trap**: 4 [M] × 4 [M]: você escolhe a ordem das substituições (Ki Barrier primeiro → nenhum
   dano e sobra 3 de prevenção; Lotus Trap primeiro → 1 de dano e não sobra prevenção). Substituições de dano de combate
   valem na **atribuição** do dano, inclusive as que aumentam (465.2.c.4.a, 465.2.c.5).
10. **Hwei, Brooding Painter**: não é "faça um"; carta descartada com vários tipos que servem → um gatilho reflexo por
    tipo, na ordem do controlador (Patched Porobot → +3 [M] e prepara até 2 runas) (387.1.b).
11. **Crumbling Sands**: pode anular o 1º de dois spells jogados em sequência ("jogado" = finalizado) (419.4.b).
12. **Fallen Feline** (nomear): dá para reagir antes de nomear; o nome é escolhido na resolução; não se nomeia o que
    não existe; nomear por informação única ("Kai'Sa" com duas cartas = não nomeou uma carta) (761, 762).
13. **Kayle, Justified**: empowered acumula até 3; Disempower tira um; ativar no máximo não faz nada (ver A14).
14. **Akali, Silent + Star-Crossed/Flash**: em combate ela pode ser escolhida por spell inimigo; se depois virar
    inalvejável antes da resolução, está mal-alvejada e as instruções que só a escolhem são ignoradas (757.1, 758).
15. **Ravenbloom Student + Rebuttal + Stupefy**: o Student dispara duas vezes no total; Battering Ram custa [4]; Legion
    do oponente continua (ganhou controle depois da finalização) (419.4).
16. **Swain, Visionary**: conquistar com Patched Porobot e um Stupefy jogados no turno = 2 pontos (confere se foram
    jogadas unidade não ficha, gear não ficha e spell, não cartas).
17. **Switcheroo × Gangplank, Naval** empoderado: a troca dá +[M] à maior e -[M] à menor; Gangplank troca o -[M] por +3
    neste turno (2→6 e 6→9).
18. **Blast Cone / Back Off × Gangplank** empoderado: o stun do Blast Cone não escolhe o Gangplank, então o stun
    acontece e a substituição dá +3; Back Off num Gangplank já atordoado não atordoa → sem +3 (423.1.a.1).
19. **Stupefy num Gangplank empoderado de 1 [M]**: sem +3 (o -1 vira -0; não há evento de -[M]) (477.3.b).
20. **Hidden Blade × Akali, Deadly Weapon** (gatilho de mover): o dano acontece mesmo com Hidden Blade em resposta;
    "o campo para onde/de onde me movi" é lido na hora do gatilho (359.3.f.3).
21. **Heimerdinger, Inventor × Jayce, Defender of Tomorrow**: ganha a ativada [Empowered][>] inteira, inclusive a
    dependente; ativa quando o **Heimerdinger** está empoderado, não importa o Jayce (727.1.b).
22. **Astral Heron**: o desconto vale para a próxima carta jogada neste turno depois de o gatilho resolver; errata: a
    próxima carta jogada neste turno custa [2][A][A] a menos.
23. **Temporal Breach / Elder Dragon / Dragon Roost**, **Perched Grimwyrm / Dragon Roost / Rockfall Path**: ver A16.
24. **Profiteer × Ambessa, Matriarch of War / Kayle**: pode tirar o empowered da sua Ambessa para empoderar a Kayle.
25. **Dragon Form + Stupefy × Fiora, Grand Duelist**: numa unidade com -1 do Stupefy, Dragon Form **não** dispara a
    Fiora (Might base trocado na camada, numa avaliação só: vai direto para 4, nunca 5).
26. **Hostile Takeover + Temporal Breach**: a unidade não pode ser jogada na base de outro jogador → fica no Banimento
    e tudo é desfeito.
27. **Renekton, Brute**: "become 10 or more" é mudança de estado; se já estava em 10+, não dispara de novo.
28. **Icathian Rain / Heisho, Shell of the World / Irelia, Fervent**: ignora o custo de Deflect só se pelo menos um alvo
    está no Heisho, e só para aquele spell/habilidade (766, 767). (Já implementado: conferir.)
29. **Hextech Ray + Imperial Decree + Immortal Phoenix**: com o gatilho atrasado do Decree ativo e Phoenix no descarte,
    Hextech Ray num Elder Dragon → o Decree pode disparar a Phoenix, e dá para jogá-la do descarte.

## D. Abertos (registrar a decisão, não inventar)
- Mordekaiser + Restorationist: a pergunta fala de "unidade ou gear", a resposta diz que o Power só paga unidades.
- Switcheroo × Gangplank: a Riot disse que vai esclarecer numa atualização de regras.
- Pendências antigas do CONTINUAR ("Pendências / casos sem ruling"): conferir se algum desses rulings resolve.
