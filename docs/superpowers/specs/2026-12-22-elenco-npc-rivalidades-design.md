# Elenco de NPCs com torcidas fixas, rivalidades e opções de comentário — desenho (22/12/2026)

Continua o desenho de 30/11 (`2026-11-30-comentarios-automaticos-social-design.md`, partes A e B já no
main: curtidas e comentários automáticos de NPC, chave ainda desligada, nenhum NPC criado). Manual atual:
`docs/social-npc.md`.

## Por quê

O dono quer o Social do app **natural e realista**: cada artista com uma torcida e uma oposição que são
sempre as mesmas pessoas, briga de fã-clube coerente ("o hater de uma é fã da outra"), gente que escreve
mal e gente que escreve muito bem, e comparações entre artistas com números de verdade. Também quer que o
artista escolha, ao postar, se quer comentários automáticos, e que todo post tenha curtidas plausíveis.

## Objetivos

1. **Curtidas de NPC em todo post de artista**, qualquer que seja a opção de comentários (inclusive
   "Apenas jogadores" e "Trancado"). Quantidade pela curva já existente (`metaDoPost`/`taxaDeCurtidas`
   em `src/lib/social/npc/engajamento.ts`), sobre os seguidores exibidos (que agora vêm dos charts).
   Continua valendo: curtida/comentário de NPC **não conta** para seguidores (decisão de 30/11).
2. **Quatro opções no formulário de postagem**, nas duas versões do app (Beta e anterior):
   - Fãs, haters e jogadores (hoje `fa_hater`)
   - Fãs e jogadores (hoje `fa`)
   - Apenas jogadores (hoje `nenhum`: sem comentário de NPC, jogadores comentam)
   - Trancado para comentários (novo: ninguém comenta, nem NPC nem jogador)
3. **Trancado é trava de servidor**: o endpoint de comentar recusa post trancado (não basta esconder o
   campo); a tela mostra "Comentários desativados" no lugar do campo. Quem postou pode trocar a opção
   depois? **Não nesta fase** (fica como pendência).
4. **Curtidas retroativas**: carga única que dá a cada um dos posts de artista já existentes (546 hoje,
   perfis de mídia fora) as curtidas de NPC que teria pelos seguidores de hoje, **todas já visíveis**
   (sem a subida de 24 h). Sem comentários retroativos.
5. **Elenco de ~500 NPCs fixos**, cada um com personalidade própria e coerente, **escrito à mão** (sem IA
   para criar o elenco) num arquivo de dados do projeto; carga no D1 com todos **inativos**; o dono revisa
   na tela `/admin/npcs` e ativa.
6. **Mapa fixo de torcidas**: cada NPC já nasce sabendo de quem é fã, de quem é hater e com quem não liga;
   isso não muda sozinho.
7. **Comparações entre artistas** nos comentários, com fatos reais dos charts quando houver.

## Fora do escopo / anti-objetivos

- NPC não conta para seguidores, ranking, Fortuna ou qualquer número de jogo.
- Nada de NPC em perfil de mídia sem artista marcado (regra de 30/11 continua).
- Não reescrever a fila de IA, o orçamento diário nem o cron: só o que muda o elenco, o mapa, as opções e
  o retroativo de curtidas.
- **Anti-objetivo:** comentário que pareça robô ou genérico ("Que lindo! 😍" de 40 contas iguais); hater
  que xinga sem motivo ou ataca a pessoa (crítica é sobre música, estética, números, atitude pública);
  todo mundo escrevendo igual; o mesmo NPC fã e hater do mesmo artista.

## Restrições

- Cloudflare Workers plano gratuito: ≤ 50 consultas ao D1 por chamada, CPU curta; cron a cada 10 min.
- Orçamento diário de IA já existente (`docs/social-npc.md`); o elenco maior **não** pode aumentar o
  número de chamadas por post (mais NPCs por chamada, não mais chamadas).
- Tela nova/alterada nasce nos dois temas, só tokens; peças do Beta (`ScrollRow`, `ActionSheet`,
  `useHistoryOverlay`); botões/pills com texto seguem a regra de `min-w-0`/`truncate`.
- POST automático em segundo plano entra em `IGNORADOS` (`src/lib/uso/coletor.ts`).
- Conteúdo de NPC é ficção: nomes inventados, nunca pessoa real nem artista real de fora do jogo.

## Abordagens consideradas (escolhida: 1)

1. **Elenco escrito à mão num arquivo de dados** (escolhida pelo dono): nome, @, bio, jeito de escrever,
   tom, tendência e torcidas definidos um a um. Não gasta IA, o dono controla cada um, dá para corrigir.
2. IA gerando o elenco em lotes (botão "gerar lote" que já existe): rápido, mas coerência e variedade
   dependem da sorte; revisão do mesmo tamanho.
3. 50 tipos escritos à mão e a IA multiplicando: os gerados tendem a parecer cópia dos tipos.

## Rivalidades e amizades (aprovadas pelo dono)

Tiradas dos charts (rival = os dois no top 3 do mesmo chart no mesmo mês, álbuns incluídos; amigo =
música juntos), corrigidas pelo dono. Ficam num arquivo de dados versionado (editável depois).

**Rivalidade principal do jogo: Samantha Cooper × SA5M** (definida pelo dono; peso máximo).

Rivalidades (peso pela quantidade de disputas): TED × EVA (70), EVA × Rose Thompson (42), EVA × Nathan
(39), Rayna × Rose Thompson (33), EVA × Anne Gray (33), Luke × EVA (29), Mark × EVA (29), Anníbal Páris ×
Alexxa Hills (25), Luke × Raven (23), Dagny × Alexxa Hills (23), TED × Kyeh (21), Dagny × Raven (21),
Angela × Dagny (19), Elettra × Alexxa Hills (18), Sabine × Rayna (14), SA5M × Nathan (13), Samantha Cooper ×
Cowboy Fresh (12), Cowboy Fresh × Jessica Johnson (12), Max Gorghan × Cowboy Fresh (9).

Amizades: **Matthew + Alexxa Hills** (o dono trocou de rivalidade para amizade), TED + Raven (8), TED +
SA5M (6), EVA + Raven (6), Anníbal Páris + Helenna (6), Sabine + Brandy (6), SA5M + MOON GIRLS (5), Rayna +
Paul Carter (5), Raphael Sparrow + Raven (5), Marco + Alexxa Hills (4), EVA + El Coyotte (4).

Artistas sem perfil no app (Rose Thompson, Raven, Nathan…) entram no mapa como torcida e como alvo de
comparação, mesmo sem postar.

## O elenco (~500)

Cada NPC tem os campos que `npc_perfil` já tem, preenchidos com intenção, mais **tendência**:

- **nome e @** inventados, variados (países, idades, estilos de @); nenhum nome real.
- **bio** curta, com uma vida: "estudante de moda em BH, stan da EVA desde 2021".
- **escrita 1–5** com tiques concretos no `estilo`: 1 = erra muito ("vc nao intende nd"), sem pontuação;
  2 = abreviação e caixa alta; 3 = normal de rede social; 4 = cuidadoso; 5 = escreve como crítico, frases
  completas, vocabulário rico. Emojis, bordões, gírias regionais e inglês solto só onde o estilo pede.
- **humor/tom**: fã que elogia tudo, fã exigente, irônico, debochado, desanimado, analítico, fofoqueiro,
  nostálgico ("a era 2020 era melhor")…
- **verbosidade 1–3** e **atividade** (quanto comenta).
- **gostos de gênero** (POP, R&B, LATIN, RAP/HIP-HOP, DANCE/ELECTRONIC, ALTERNATIVE/ROCK).
- **tendência** (novo): quão fácil a pessoa critica (elogia-tudo ↔ crítica-tudo), usada no tom do
  comentário e na intensidade.

Distribuição alvo (minha proposta): escrita 1: 12%, 2: 25%, 3: 35%, 4: 18%, 5: 10%; tom variado sem nenhum
passar de ~15%.

**Fotos (decisão do dono):** imagens prontas de banco aberto, sem gerar nada (custo zero). Proposta:
Lorem Picsum (`https://picsum.photos/id/<n>/200/200`, fotos do Unsplash com licença livre, endereço fixo
por número, sem chave nem hospedagem). Preferir paisagem, objeto, bicho e cena; foto com rosto de pessoa
real não deve ficar como avatar (o dono troca na revisão em `/admin/npcs` qualquer uma que pareça uma
pessoa). ~30% dos NPCs ficam sem foto (círculo com inicial), como em rede de verdade. Nenhuma foto repete.

**Escrita com apoio das skills de escrita (pedido do dono):** quem escreve o elenco usa as skills de
escrita disponíveis (ex.: `social-media-skills:voice-builder` e `writing-style-and-tone` para dar a cada
NPC uma voz própria e concreta; `anti-ai-writing` para tirar cara de IA) e pode analisar escritas reais de
rede social como referência de ritmo e erro, sem copiar texto de ninguém. As regras anti-IA (sem frases
de efeito genéricas, sem estrutura repetida, sem emoji em fila) também entram nas instruções fixas da
chamada de comentários.

## Mapa de torcidas (fixo)

- Cada NPC: **fã de 1 a 3** artistas, **hater de 0 a 2**, indiferente ao resto. ~15% são **neutros**
  (sem fã nem hater fixo: comentam de leve, pouco).
- **Tamanho da torcida proporcional à fama** (seguidores de Instagram exibidos): TED/Marco com muito
  mais fãs e haters que um artista começando; todo artista com perfil tem pelo menos ~8 fãs e ~3 haters.
- **Briga de fã-clube**: o hater de X é, na grande maioria, fã de um rival de X (Samantha × SA5M em
  primeiro). Fã de X tende a gostar dos amigos de X. Fã e hater do mesmo artista nunca.
- **Coerência de gênero**: fã de artista POP tende a gostar de POP; hater pode ser de outro gênero.
- **Artista que criar perfil depois**: recebe torcida e oposição tiradas dos neutros e de quem gosta do
  gênero dele, pela mesma regra (automático, sem passo manual).
- Guardado em `npc_relacao` (já existe: `lado`, `intensidade`, `gancho`), pré-preenchido pela carga; o
  sorteio de relação no primeiro comentário (`relacaoNova`) deixa de criar fã/hater: NPC sem relação com
  o artista é indiferente.

## Comentários

- Escolha dos NPCs de um post: fãs e (se a opção permitir) haters fixos do artista, mais alguns
  indiferentes e neutros, por atividade. "Fãs e jogadores" = só fãs e indiferentes positivos.
- **Comparações**: a chamada de IA recebe, por post, os rivais e amigos do artista e até ~3 **fatos reais**
  curtos dos charts quando houver (posição atual do artista e do rival na semana mais recente, vendas do
  último álbum dos dois, disputas no topo). Hater debocha com o número, fã defende com ele. Sem fato
  disponível, comparação só de opinião. Fatos são calculados sem ler o histórico inteiro do D1 a cada post
  (usar o que já está à mão: semana mais recente e a base de seguidores).
- Limites de 30/11 continuam (máx. 100 comentários por post, chegada aos poucos, tréplicas).

## Decisões do revisor de construção (minhas, para o dono conferir)

- **Curtidas de NPC têm interruptor próprio** ("Curtidas automáticas" na tela de NPCs), separado da chave
  dos comentários, desligado por padrão. Não dependem de elenco nem de IA (são só números). O retroativo
  roda **quando esse interruptor é ligado pela primeira vez**, com os seguidores daquele dia, e cobre todos
  os posts de artista criados até ali (sem buraco entre a publicação e o ligar).
- **Post de perfil de mídia** ganha curtidas só se marcar um artista (regra de 30/11), agora em qualquer
  das quatro opções; o campo "Artista marcado" aparece sempre para perfil de mídia. A quantidade usa os
  seguidores do perfil de mídia. O retroativo não inclui posts de mídia.

## O que fica para o construtor

- Formato do arquivo do elenco (JSON/TS) e da carga (script ou endpoint admin), desde que versionado e
  repetível sem duplicar NPCs.
- Como guardar a opção "trancado" no post (coluna nova ou valor novo em `npc_modo`) e onde travar o POST
  de comentário.
- Como o retroativo de curtidas é aplicado (uma linha de meta por post com `gerado_em_ms` no passado, ou
  outro jeito), desde que seja uma vez só e não conte para seguidores.
- Divisão do elenco em lotes para escrever (vários construtores em paralelo), com checagem automática de
  nomes/@ repetidos e da distribuição.
- Textos exatos das opções no formulário (seguindo os rótulos acima).

## Ordem sugerida

1. Opções no formulário + trava de "trancado" + curtidas em todo post.
2. Retroativo de curtidas.
3. Rivalidades/amizades em arquivo + regra do mapa (testada).
4. Elenco (lotes) + carga inativa + mapa pré-preenchido.
5. Comparações com fatos nos comentários.
6. Dono revisa em `/admin/npcs`, ativa e liga a chave.
