# Comentários automáticos no Empire Social — design

Data: 2026-11-30 · Status: aprovado em 22/12, **implementação só no
app novo** (depois do feed/timeline novos). Nada aqui depende do código do app
atual; os nomes de tabela/rota são propostas para o app novo.

## 1. Intenção e porquê

Ao publicar um post no Empire Social, quem publica marca uma de três opções:

- **Sem comentários automáticos**
- **Com comentários automáticos de fã**
- **Com comentários automáticos de fã e hater**

Se marcar uma das duas últimas, uma IA lê o post **uma vez** e escreve
comentários como se fossem de pessoas reais. Esses comentários vão
**aparecendo ao longo do dia**, junto com curtidas que crescem com o tempo.

Por quê:

- **Aumentar a interação**: o post parece vivo mesmo quando poucos jogadores
  estão online.
- **Construir a história do artista**: ele passa a ter uma "torcida" e
  "haters" com opinião consistente ao longo do tempo.
- **Gastar pouco**: soltar os comentários aos poucos, a partir de uma geração
  única, consome menos chamadas de IA e menos leituras e gravações no banco do
  que gerar e gravar tudo em tempo real.

O que precisa ficar parecendo é que **são pessoas reais, sem ser de fato**.

## 2. Objetivos, não-objetivos e anti-objetivos

**Objetivos**

- Três opções no momento de postar (padrão: *sem comentários automáticos*;
  ver §12).
- Elenco fixo de **perfis inventados (NPCs)**. Cada um é "um universo" próprio:
  nome, @, foto, jeito de escrever, personalidade.
- Cada NPC tem uma **relação fixa com cada artista** (fã, neutro, hater). Quem
  amou um artista ontem não o odeia hoje, e vice-versa.
- Tons variados: engraçado, irônico, apaixonado, crítico, muito bem escrito,
  gíria, erro de digitação, só emoji.
- **No máximo 100 comentários de NPC por post.**
- **Curtidas de NPC** no post e nos comentários.
- O engajamento varia de post para post (§6): um post pode ter 8 comentários e
  outro, 100.
- Posts de **imprensa** (TMZ, Pitchfork etc.): os comentários são fãs e haters
  opinando sobre o assunto da notícia.
- O **dono do artista** pode curtir e responder comentários de NPC. Às vezes, o
  NPC responde de volta (§9).
- Jogadores de verdade continuam curtindo e comentando normalmente. Os NPCs são
  um extra.
- Custo zero: plano gratuito do Gemini, com Workers AI (gratuito) de reserva.
  Mínimo de tokens e de linhas lidas/gravadas no D1.

**Não-objetivos**

- Resposta instantânea: o primeiro comentário pode levar até ~10 min.
- NPCs reagindo a acontecimentos posteriores ao post. O post é lido uma vez só.
- NPCs publicando posts próprios. Fica para o futuro, se fizer sentido.
- Conversa infinita entre artista e NPC (limite em §9).

**Anti-objetivos** (se acontecer, falhou mesmo "funcionando")

- **Engajamento de NPC contar para seguidores, prestígio, ranking ou qualquer
  coisa do jogo.** É só ambientação. Contar daria vantagem injusta a quem marca
  a opção.
- NPC mudar de lado com o artista de um dia para o outro.
- Comentários com cara de robô: todos do mesmo tamanho, mesma estrutura, mesmos
  elogios genéricos, todos chegando ao mesmo tempo.
- NPC usando o nome de um jogador real ou se passando por ele.
- Hater com discurso de ódio, ataque a pessoa real, conteúdo sexual com
  menores, ameaça. Hater critica a música, a imagem, o post, nunca ultrapassa
  isso.
- Custo extra: estourar a cota gratuita e cair num plano pago, ou ler o D1
  inteiro a cada poucos segundos.

## 3. Restrições

- Roda em **Cloudflare Workers + D1** (plano gratuito). O limite diário de
  linhas lidas do D1 é o gargalo real. Nada por pessoa, a cada poucos
  segundos, pode varrer tabelas grandes.
- Cron do Worker: no app atual roda a cada 10 min. No app novo, um cron de
  10 min basta.
- **IA principal: Gemini Flash-Lite pela API gratuita do Google AI Studio**
  (chave guardada como *secret* do Worker). O Claude foi descartado porque a
  assinatura do Claude não cobre a API e cada chamada seria cobrada à parte.
- **Reserva: Workers AI** (cota diária gratuita da Cloudflare), usado só quando
  o Gemini devolve erro de cota. O português é mais fraco; aceitável como
  reserva.
- Os limites exatos do plano gratuito do Gemini (chamadas por minuto e por dia)
  mudam com o tempo. Ficam **em configuração** (KV), nunca fixos no código.
- No plano gratuito, o Google pode usar o conteúdo enviado para melhorar os
  produtos dele. Aceito: é conteúdo de jogo fictício. Nunca mandar à IA dado
  pessoal de jogador (e-mail, id interno). Só o texto do post, o nome
  artístico e a legenda da mídia.

## 4. Abordagens consideradas

| | Como | Prós | Contras |
|---|---|---|---|
| A | Gerar na hora em que o post é publicado | Simples; comentários em segundos | Em pico (evento ao vivo) passa do limite por minuto do Gemini e falha; acabaria precisando de fila de qualquer jeito |
| **B (escolhida)** | **Fila no D1 + cron de 10 min gera até N posts por rodada** | Nunca passa do limite gratuito; pico só deixa a fila mais lenta; 0–10 min de espera parece natural; tréplicas usam a mesma fila | Primeiro comentário nunca é instantâneo |
| C | Gerar em pedaços ao longo do dia (várias chamadas por post) | NPC poderia reagir a novidades | Multiplica tokens por post, contra o objetivo de economia |

Escolha do usuário: **B**, porque não precisa ser instantâneo e é a única que
aguenta pico sem custo.

## 5. Elenco de NPCs

### 5.1 O que é um NPC

Tabela `npc_perfis`:

| campo | exemplo | observação |
|---|---|---|
| `id` | `npc_0412` | |
| `nome` | Bruna Taveira | inventado; checar que não coincide com nome de jogador |
| `handle` | @brunaaa.tv | |
| `foto_url` | R2 | avatar gerado ou ilustrado, nunca foto de pessoa real |
| `idade`, `cidade` | 19, Recife | dão cor; não vão para a IA (não precisa) |
| `estilo` | `"gíria nordestina, caixa baixa, 1-2 emojis, frases curtas, zoeira"` | **uma linha**, é o que vai para a IA |
| `escrita` | 1–5 | 1 = erros e abreviações; 5 = escreve muito bem |
| `humor` | `engraçado` / `irônico` / `sério` / `dramático` / `fofo` / `ácido` | |
| `verbosidade` | 1–3 | tamanho típico do comentário |
| `atividade` | 0.2–1.0 | o quanto aparece (gente que comenta tudo × gente que some) |
| `gosto_generos` | `["pop","funk"]` | ajuda a sortear a relação inicial com artistas |
| `ativo` | 1 | para aposentar sem apagar |

**Tamanho do elenco (proposta):** 400 NPCs no lançamento. Com teto de 100 por
post e `atividade` variada, isso dá rotatividade sem repetir sempre os mesmos
rostos, e ainda deixa "regulares" reconhecíveis (o que é bom: fã reconhecido
cria história).

**Criação:** um script de admin, rodado uma vez, gera os NPCs em lotes de ~25
por chamada de IA, com distribuição pedida explicitamente (idades, regiões,
estilos, níveis de escrita, humores). Depois, uma revisão humana rápida pela
tela de admin (§11). Custo único, fora do dia a dia.

### 5.2 Relação NPC × artista (a "memória" que garante coerência)

Tabela `npc_relacao` (`npc_id`, `artista_id`, `lado`, `intensidade`,
`gancho`, `atualizado_em`):

- `lado`: `fa` | `neutro` | `hater`
- `intensidade`: 1–3 (morno → fanático/hater raivoso)
- `gancho`: frase curta opcional que dá continuidade
  ("fã desde o primeiro EP", "acha que ela copia a Fulana"). Vai para a IA e
  faz o NPC soar consistente entre posts.

**Criada sob demanda:** na primeira vez que um NPC é sorteado para um post de
um artista, o sistema cria a relação com um sorteio ponderado pelo
`gosto_generos` do NPC versus os gêneros do artista. A relação é **gravada e
nunca sorteada de novo**. É isso que impede amar hoje e odiar amanhã.

**Mudança de lado:** só por regra explícita, devagar, nunca por sorteio. Ex.:
job semanal que, se o artista teve N fracassos seguidos, move alguns fãs de
intensidade 1 para `neutro`, ou, se ele estourou, puxa alguns neutros para
`fa`. No máximo um passo por semana por NPC (fã → neutro → hater leva ao menos
duas semanas). As regras exatas ficam para quando o sistema de seguidores e
charts do app novo existir. O design só garante o gancho (campo
`atualizado_em` + job).

Mudança de lado também atualiza o `gancho` ("era fã até a era X"), e isso
vira história.

## 6. Quanto engajamento cada post recebe

Calculado **uma vez**, quando o post é gerado. Revisto em 22/12 a pedido do
dono: as curtidas partem dos **seguidores** do artista com uma **taxa de
engajamento realista**, e os comentários saem das curtidas. Os seguidores já
crescem com a interação real (`P·posts + C·curtidas + M·comentários +
R·reposts`, `src/lib/social/seguidores.ts`): artista que posta e interage
mais tem mais seguidores, e por isso recebe mais curtidas e comentários de
NPC. Em produção (22/12), os perfis vão de 120 a ~12,5 mil seguidores, com
média de ~1,25 mil.

```
taxa       = curvaTaxa(seguidores)              // fração; ver abaixo
impacto    = nota 1..10 da IA (Parte A, sem IA: 5)
fator      = 0.6 + impacto * 0.08               // 0.68 .. 1.4 (5 → 1.0)
sorte      = aleatório entre 0.7 e 1.3
curtidas_npc    = min(round(seguidores * taxa * fator * sorte), floor(seguidores * 0.25))
razao      = aleatório entre 8 e 25             // curtidas por comentário
comentarios_npc = clamp(round(curtidas_npc / razao), min(3, curtidas_npc), 100)
```

- `curvaTaxa(seguidores)`: conta pequena engaja proporcionalmente mais, como
  em rede real. Pontos (interpolação em log10, presos nas pontas):
  100 → 12% · 1 mil → 8% · 10 mil → 5% · 100 mil → 3% · 1 mi+ → 1,5%.
  Ficam no KV para ajustar sem deploy.
- Exemplos com impacto 5 e sorte 1: 120 seguidores → ~14 curtidas e 3
  comentários; 1.250 → ~96 curtidas e 4–12 comentários; 12,5 mil → ~600
  curtidas e 24–76 comentários. Nunca mais curtidas que 25% dos seguidores.
- **Seguidores de verdade** (do jogo) entram como entrada. A saída (curtidas e
  comentários de NPC) **nunca** volta para seguidores (anti-objetivo).
- **Proporção fã/hater:**
  - Caixa "só fã": só NPCs com `lado` fã ou neutro sobre o artista. Neutros
    escrevem comentários neutros/curiosos.
  - Caixa "fã e hater": proporção alvo 70% fã / 10% neutro / 20% hater,
    ajustada pelo impacto. Post polêmico (a IA marca `polemico: true`) puxa
    haters para até 40%.
- **Problema da chamada única:** a IA só sabe a nota depois de ler o post, mas
  o número de comentários depende da nota. Solução: **pedir sempre o teto
  possível** para aquele artista (a meta com `impacto` 10, `sorte` 1,3 e
  `razao` 8, limitada a 100) e, depois da resposta, **guardar só os
  primeiros `comentarios_npc`**. Alternativa
  que o construtor pode escolher: fazer a nota numa chamada minúscula separada
  (~150 tokens) antes da grande. Custa uma chamada a mais por post; só vale se
  o limite diário de chamadas estiver folgado.

## 7. Liberação ao longo do dia (sem cron, sem gravação)

Cada comentário gerado é gravado **uma vez**, com `libera_em`. A leitura do
post filtra `WHERE libera_em <= agora`. Não existe job que "solta" comentário.

**Curva de liberação:** parecida com rede social real, com muito movimento no
começo e um rastro longo.

- 40% nas primeiras 2 h, 30% entre 2 h e 6 h, 20% entre 6 h e 14 h, 10% entre
  14 h e 24 h.
- Dentro de cada faixa, horários aleatórios com leve agrupamento (às vezes 3
  comentários no mesmo minuto, como quando um post "pega").
- **Horário de silêncio** (proposta): entre 2 h e 7 h (horário de Brasília),
  libera 70% menos. Os que cairiam ali são empurrados para as 7–9 h.
- O primeiro comentário nunca sai antes de 2 min depois da geração.

**Curtidas de NPC no post:** não são linhas. O post guarda `curtidas_npc_total`
e `gerado_em`. O número mostrado é
`curtidas_npc_total * curvaCurtidas(agora - gerado_em)` (mesma curva, só que
contínua), somado às curtidas reais. Calculado na leitura, sem gravar nada.

**Curtidas de NPC em comentários:** cada comentário de NPC (só de NPC, ver
§14) ganha `curtidas_npc_total` sorteado na geração. Comentário de NPC com
`intensidade` 3 ou engraçado tende a mais curtidas. Exibido pela mesma curva,
a partir do `libera_em` do comentário.

**Ordem de exibição:** como numa rede social (mais recentes ou "relevantes"),
misturando jogadores reais e NPCs. O app novo decide a ordenação. O design só
exige que NPC e jogador apareçam juntos, sem separação visual.

## 7.1 Como as curtidas estão hoje (achado de 22/12)

Conferido no D1 de produção (`social_post.analytics_json`): **de setembro
em diante, `likes` é exatamente igual ao número de jogadores em `likedBy`**
em todos os posts (dez: 314 = 314; nov: 725 = 725). Só julho/agosto têm
`likes` maior que `likedBy`, porque são de antes de o app guardar quem curtiu.

Ou seja: **não existe curtida fictícia nem automática hoje.** O compositor
sempre cria o post com `likes: 0` (`SocialPostComposer.tsx`), e o único
caminho que mexe em `likes` é a curtida de jogador (`curtirNoD1`, +1). Por
isso, no Beta, o número grande do coração e o selo "curtida de verdade"
mostram o mesmo valor, e nada cresce sozinho.

Os seguidores já fazem a coisa certa para este projeto: somam
`social_contador.curtidas`, que só sobe com curtida real
(`subirContador` dentro de `curtirNoD1`).

Consequência para o design:

- `analytics.likes` continua significando **curtidas reais** (não mudar,
  senão o selo e os seguidores se confundem).
- As curtidas de NPC entram como campo separado (`curtidas_npc_total` +
  `npc_gerado_em`, §7/§11) e o número grande passa a ser
  `likes + curtidasNpcVisiveis(agora)`, calculado na leitura. O selo continua
  mostrando só as reais — e aí, pela primeira vez, os dois números diferem.
- Se quiser curtidas fictícias **antes** dos comentários de NPC, dá para
  entregar só essa parte primeiro: a fórmula de §6 sem a nota da IA
  (`impacto` fixo em 5) e a curva de §7. Zero IA, zero gravação por
  curtida.

## 8. A chamada de IA (onde mora a economia de tokens)

### 8.1 Fluxo

1. Post publicado com caixa ≠ "sem". Grava `ia_fila(post_id, tipo='post',
   status='pendente', tentativas=0, criado_em)`.
2. Cron (a cada 10 min) pega até `N` itens pendentes (N em KV; começar com 5),
   mais antigos primeiro, respeitando o orçamento do dia (§10).
3. Para cada post:
   - calcula `base` e o teto a pedir (§6);
   - sorteia os NPCs (ponderado por `atividade`, respeitando a proporção de
     lados e evitando repetir o mesmo NPC em 2 posts seguidos do mesmo artista
     quando possível);
   - cria `npc_relacao` que ainda não existam;
   - monta o prompt compacto e chama a IA;
   - valida a saída, aplica o filtro de segurança (§8.4), sorteia `libera_em` e
     grava tudo num **único `batch` do D1**;
   - marca a fila como `feito`.
4. Erro: `tentativas += 1`; após 3, `status='falhou'` (post fica sem
   comentários de NPC, sem erro para o usuário).

### 8.2 Prompt compacto

Instruções fixas curtas (~350 tokens), com o mesmo texto sempre (fica pronto
para cache de prompt se um dia isso valer a pena). Depois, só o variável:

```
POST [Twitter] de @artista (cantora pop, 2º álbum):
"<texto do post>"  [mídia: foto do clipe novo]  [é imprensa: não]
NPCs (id|lado+int|estilo|gancho):
1|F3|caixa alta, muitos emojis, fanática|fã desde o 1º EP
2|H2|irônico, escreve bem, frases longas|acha o vocal fraco
3|N1|curioso, curto, sem emoji|
...
Responda só nas linhas abaixo, sem mais nada:
NOTA <1-10> POLEMICO <s|n>
<n>|<resp_a ou ->|<texto>
```

- NPCs referidos por **número curto** (1..100), não por id. O código mapeia de
  volta.
- Saída em **linhas com `|`**, não JSON: corta ~30% dos tokens de saída e é
  mais tolerante a erro (linha inválida é só descartada).
- `resp_a`: número da linha de outro comentário. Permite **conversa entre
  NPCs** ("2 respondendo 1"), o que deixa o post muito mais real. Proposta:
  pedir que 10–20% das linhas sejam respostas.
- O mesmo NPC pode aparecer em até 2 linhas (comentário + resposta).
- Instruções-chave: variar o tamanho (de 1 emoji a 3 frases), não começar
  comentários iguais, não repetir elogio genérico, respeitar `escrita` (nível
  1 erra de propósito), haters criticam o trabalho e nunca a pessoa (§8.4),
  imprensa → comentar o assunto da notícia, não o veículo.

### 8.3 Estimativa de custo por post (teto de 100)

- Entrada: ~350 (instruções) + ~150 (post) + 100 × ~20 (NPCs) ≈ **2,5 mil
  tokens**.
- Saída: 100 × ~25 ≈ **2,5 mil tokens**.
- Post médio (~30 comentários): ~1 mil de entrada, ~0,8 mil de saída.
- **1 chamada por post**, independente de quantos comentários.

Cabe com folga no plano gratuito para o volume do app (dezenas a poucas
centenas de posts com a caixa marcada por dia). Se o volume crescer, o
orçamento (§10) segura antes de estourar.

### 8.4 Segurança e qualidade da saída

Antes de gravar, cada linha passa por:

- tamanho entre 1 e 280 caracteres;
- lista de palavras proibidas (ofensas, termos de ódio, sexualização) → linha
  descartada;
- nenhuma menção `@` a jogador real nem nome de jogador real (lista de nomes
  vinda do banco do app, em cache) → linha descartada;
- duplicata quase idêntica dentro do mesmo post → descartada;
- se mais de 40% das linhas forem descartadas → refaz uma vez; se falhar de
  novo, grava o que passou.

Haters: as instruções pedem crítica ao trabalho (música, clipe, look,
divulgação), sarcasmo e "não gostei". Nunca aparência física de forma
humilhante, ameaça, preconceito ou assunto pessoal.

## 9. Artista curtindo e respondendo NPC

- **Curtir comentário de NPC:** grava uma curtida real normal (do dono do
  artista) no comentário. Não aciona IA nem conta para nada além do próprio
  comentário.
- **Responder comentário de NPC:** grava a resposta normal. Com probabilidade
  ~35% (configurável), enfileira `ia_fila(tipo='treplica', comentario_id)`.
- **Tréplica:** o cron junta **todas as tréplicas pendentes numa única
  chamada** (até ~30 por chamada), cada uma com: estilo + lado + gancho do NPC,
  o comentário original dele e a resposta do artista. Saída: uma linha por
  tréplica. `libera_em` = 5–90 min depois da resposta do artista. Fã
  respondido tende a reagir animado ("ELA ME RESPONDEU 😭"); hater pode
  insistir, ironizar ou "dar o braço a torcer" (sem mudar `lado`).
- **Limite:** no máximo 1 tréplica por NPC por fio. A conversa para aí
  (não-objetivo: conversa infinita).
- Jogador que **não** é o dono do artista respondendo a um NPC: grava normal,
  sem tréplica (economia). Proposta, pode ser revista.

## 10. Orçamento e falhas

- KV `ia-social-config`: `{ ligado, chamadas_dia_max, posts_por_rodada,
  curva_seguidores, prob_treplica, modelo }`. Liga/desliga sem deploy.
- Contador diário de chamadas (KV, uma chave por dia). Ao chegar a 90% de
  `chamadas_dia_max`, só processa tréplicas e posts de artistas que ainda não
  tiveram post com NPC no dia. Ao chegar a 100%, a fila espera o dia
  seguinte. Itens com mais de 24 h na fila viram `expirado` (comentário de
  ontem chegando hoje não faz sentido).
- Erro de cota do Gemini (429) → tenta Workers AI no mesmo item → se falhar,
  volta para a fila.
- Post apagado → apaga os comentários de NPC dele e tira da fila.
- Post editado → **não** gera de novo (economia). Comentários já gerados
  continuam.

## 11. Banco (D1) e leituras

Tabelas novas: `npc_perfis`, `npc_relacao`, `ia_fila`. Comentários de NPC vão
na **mesma tabela de comentários** do app novo, com `autor_tipo = 'npc'`,
`npc_id`, `libera_em`, `resp_a` e `curtidas_npc_total`. Post ganha
`npc_modo` (`nenhum` / `fa` / `fa_hater`), `curtidas_npc_total`,
`npc_gerado_em`.

Índices: `comentarios(post_id, libera_em)`, `ia_fila(status, criado_em)`,
`npc_relacao(npc_id, artista_id)` (PK).

Leituras:

- Abrir um post: a mesma consulta de comentários que já existiria, só com
  `AND libera_em <= ?`. Zero leitura extra.
- Feed: contadores (`comentarios`, `curtidas`) mostrados no card precisam
  contar só os já liberados. Proposta: o card mostra
  `comentarios_reais + round(comentarios_npc_total * curvaComentarios(t))`,
  calculado pelos campos do próprio post, sem contar linhas. Aproximação boa
  o bastante (pode divergir em ±1 da lista aberta; aceitável).
- Dados do NPC (nome, foto, handle): cache em memória/KV do elenco inteiro
  (400 linhas, muda raramente), invalidado quando o admin edita. Nunca join
  por leitura.
- Cron: lê até `N` itens da fila + relações dos NPCs sorteados. Grava em batch.

Admin (`/admin/npcs`): listar e editar NPCs, ver/editar relações de um artista,
reprocessar item da fila, ver contador do dia, ligar/desligar.

**Sem medição de uso para os POSTs do cron**, que são de servidor. Se o app
novo tiver medição de uso no cliente, nenhum texto de comentário de NPC entra
nela.

## 12. Tela

No compositor de post, abaixo da legenda:

```
Comentários automáticos
( • ) Sem comentários automáticos
(   ) Fãs
(   ) Fãs e haters
```

- Rádio de 3 opções (são excludentes, embora o pedido fale em "caixinhas").
- Padrão: **Sem** (proposta: ninguém ganha comentário de NPC sem pedir).
  Proposta extra: lembrar a última escolha do jogador.
- Itens seguem as regras de botão/pill do app (padding real, `min-w-0`,
  texto inteiro).
- Comentário de NPC aparece igual ao de jogador: foto, nome, @, horário
  relativo, curtir, responder. Tocar no NPC abre um mini-perfil (foto, nome,
  @, bio curta gerada junto com o perfil). **Não** abre perfil de jogo,
  seguidores etc.
- Quem é dono do post vê os comentários chegando normalmente. Não mostra
  "faltam X comentários" nem nada que revele a programação.

## 13. Decidido pelo usuário

- NPCs são perfis inventados, cada um um universo, com coerência de opinião
  por artista.
- Até 100 comentários por post; tons e níveis de escrita variados.
- Imprensa: comentários são opiniões de fãs e haters sobre a notícia.
- Jogadores reais continuam interagindo; NPC é adicional.
- Dono do artista pode curtir e responder NPC.
- Curtidas de NPC também existem.
- Engajamento de NPC **não conta** para seguidores (justiça do jogo).
- Abordagem B (fila + cron). Não precisa ser instantâneo.
- Gemini gratuito (Claude descartado por custo de API).
- Implementação só no app novo, depois do feed/timeline.
- **Os artistas do jogo são inventados.** Haters podem ser ácidos com o
  trabalho deles; as travas de §8.4 continuam (nada de ódio, ameaça,
  sexualização, nem jogador real).
- **Post de imprensa marca o artista de quem fala.** Esse artista marcado é
  quem define a relação dos NPCs e os seguidores da conta de §6. Post de
  imprensa sem artista marcado não recebe NPC (a opção fica desabilitada no
  compositor).

## 14. Calls minhas (propostas, revisáveis)

- Elenco inicial de 400 NPCs, criados uma vez por IA + revisão humana.
- Relação NPC × artista criada sob demanda e mudando só por regra semanal.
- Fórmula de engajamento (§6) e curvas de liberação (§7), parametrizadas em KV.
- Saída da IA em linhas com `|` e NPCs numerados, para economizar tokens.
- Conversas entre NPCs no mesmo post (10–20% das linhas).
- Tréplica do NPC em ~35% das respostas do dono do artista, no máximo 1 por
  fio, geradas em lote.
- Workers AI como reserva do Gemini.
- Padrão "sem comentários automáticos" no compositor.
- Post editado não gera de novo; post apagado apaga os NPCs.
- Horário de silêncio de madrugada.
- Comentários sempre em português (com gíria/inglês solto quando o estilo do
  NPC pedir).
- Sem notificação por comentário de NPC (liberar por horário não tem job para
  avisar; e avisar 100 vezes por post seria ruído).
- O filtro de §8.4 bloqueia nomes e @ de **contas de jogador**; nomes de
  **artistas** podem aparecer (comparações e ganchos dependem disso).
- Relação nova NPC × artista é sorteada só pelo gosto, sem puxar para o lado
  que o post pediu. Se faltar fã para a caixa "só fãs", o post recebe menos
  comentários (audiência natural > bater meta).
- Só comentários de NPC ganham curtidas de NPC; comentário de jogador fica só
  com curtidas reais (justiça). Corrige o §7.
- O dono do post pode **ocultar** um comentário de NPC (some só daquele post);
  qualquer pessoa pode **denunciar**; denúncias aparecem no admin de §11.

## 15. Deixado para quem constrói

- Ordenação dos comentários e layout final do feed/timeline novos.
- Regras exatas de mudança de lado (dependem do sistema de seguidores/charts
  do app novo).
- Geração/estilo das fotos dos NPCs.
- Textos finais do prompt (a estrutura do §8.2 é obrigatória; a redação, não).
- Lista de palavras proibidas.
- Escolher o modelo Gemini exato (o Flash-Lite mais novo disponível no plano
  gratuito na época) e os limites reais da cota daquele momento.
