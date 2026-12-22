# Seguidores reais dos artistas (charts + redes do app) — desenho

Data: 22/12/2026 · Estado: aguardando aprovação do dono

## Objetivo

Dar a cada perfil de artista do Empire Social (Instagram, TikTok, Twitter) um
número de seguidores com cara de real, que reflita a história do artista nos
charts desde mai/2020 e o que ele faz nas redes do app — e que continue
crescendo sozinho, mês a mês, de forma orgânica.

Decisões do dono:

- Escala de charts: o topo fica na casa de 100 mi; **teto de 120 mi** no Instagram.
- O que o artista ganha postando **continua somando** por cima (conta atual
  `P·posts + C·curtidas + M·comentários + R·reposts`, sem mudança).
- Todas as músicas contam, **participações (feat.) incluídas**.
- As postagens nas redes do app entram na conta junto com os charts.
- **MAX e Max Gorghan são artistas diferentes.**
- A lógica de crescimento orgânico (perda mensal, TikTok puxado por YouTube,
  Twitter com bônus de 1º lugar) já foi aprovada.
- Engajamento de NPC continua não contando para seguidores.

Perfis de mídia (`telegram_id = "Todos"`) não mudam: seguem com `seguidores_fixo`.

## Número exibido

```
seguidores = min(teto da rede, base_charts) + P·posts + C·curtidas + M·comentários + R·reposts
```

- `base_charts` = o número que vem dos charts e das redes (este desenho), guardado no D1.
- A segunda parte é a conta que já existe hoje (`seguidoresDoPerfil`), igual.
- Tetos da base: Instagram 120 mi, TikTok 60 mi, Twitter 50 mi.
- Piso: perfil de artista que nunca entrou nos charts começa com **50 mil** em
  cada rede que tem, e cresce só pelo que posta.

## Como a base é calculada

### 1. Quem é creditado em cada música

O campo `artistas` do chart muitas vezes só tem o artista principal. Os nomes
são lidos também do título:

- antes do " - " (aceitando "–" e "—"): artistas principais, separados por
  `,` `&` `x` `vs` `and` `+`;
- "feat." / "ft." / "featuring" em qualquer ponto depois do " - ", e
  "with" / "com" só dentro de parênteses/colchetes: participações;
- nomes juntam sem acento e sem maiúscula; o nome do perfil do app vence;
- lista de apelidos para erros de digitação (`A Young`/`AYoung` → A-Young,
  `Alexxa` → Alexxa Hills, `Abigal` → Abigail, `Annibal Paris` → Anníbal Páris,
  `Toonya` → Toonya Parker). **"MAX" fica separado de "Max Gorghan".**
- Divisão do crédito: principais dividem 70%, participações dividem 30%;
  sem participação, 100% para quem canta.

Artista sem perfil no app também acumula (Raven, Paul Carter, Yasmin…): se o
perfil for criado depois, já nasce com o número.

### 2. Força do mês, por chart

O total de cada chart muda muito de ano para ano (Spotify: ~2,3 bi/semana em
2020, ~0,8 bi em 2022, ~2,7 bi em 2025). Para não punir quem fez sucesso num
ano "pequeno", a força é a **fatia do chart**: quanto daquela semana foi do
artista. Billboard (que só tem pontos) usa a posição: `(101 − pos) / 5050`.

Força do mês = média semanal da fatia, ponderada por chart:

| Chart | Peso |
|---|---|
| Spotify | 35% |
| YouTube | 25% |
| Apple Music | 15% (existe desde jan/2022) |
| Digital Sales | 15% (existe desde abr/2025) |
| Billboard Hot 100 | 10% |

Chart que não existe no mês tem o peso dividido entre os outros. Meses sem
dado nenhum (jan/2023, dez/2023–mar/2024, mai–nov/2024) são preenchidos
ligando o mês conhecido anterior ao seguinte.

### 3. Acúmulo mês a mês (retroativo e daqui pra frente — a mesma conta)

Para cada artista e rede, desde mai/2020:

```
sat   = 1 − base / teto            (mais difícil crescer perto do teto)
base  = base · (1 − perda) + K · ganho · sat
```

| Rede | Ganho do mês | Perda/mês | K |
|---|---|---|---|
| Instagram | força | 0,4% | 60 mi |
| TikTok | ½ força + ½ força só do YouTube (×0,6 antes de 2022) | 1,2% | 25,2 mi |
| Twitter | força × (1 + 0,25 por semana em 1º, até 4) | 0,8% | 21 mi |

Quem já estava nos charts em mai/2020 começa com o equivalente a um ano de
carreira naquele nível.

### 4. Ajuste pelas redes do app

- **Retroativo (uma vez):** fator de 0,86 a 1,16 sobre a base, a partir de
  todas as postagens do artista desde mai/2026:
  `fator = min(1,15; 0,92 + 0,035·√posts) × limite(0,9…1,12; (engajamento/9)^0,35)`,
  com `engajamento = (curtidas + 2·comentários) / posts` (só curtidas e
  comentários de gente; NPC não entra). Perfil que nunca postou: 0,90.
- **Daqui pra frente (toda semana de chart):** o ganho da semana é multiplicado
  pelo fator calculado só com os posts dos 7 dias anteriores; perfil sem post
  nenhum nesses 7 dias perde 0,3%/mês a mais (convertido para semana). Isso some com o "artista sumido" e premia quem gera
  conversa — além da conta `P·C·M·R` que já soma por post.

Prévia (com os dados de hoje): TED 100,8 mi, Marco 98,7 mi, EVA 88,3 mi,
Samantha Cooper 70,8 mi, Rayna 70,8 mi, Max Gorghan 14,1 mi, Eduarda Papper
7,8 mi, Nicholas Cook 50 mil. Raven (sem perfil) teria 103,9 mi.

## Onde roda

Decisão do dono (22/12): o passado já foi lido uma vez — não ler de novo.
Daqui pra frente, só o que entra de novo, semana a semana.

1. **Retroativo — uma vez, com a leitura que já foi feita:** os dados de
   charts agregados por mês já extraídos do D1 nesta análise (e as postagens
   do app) alimentam a conta pura localmente; o resultado vira um `.sql` com a
   base de cada artista/rede até a última semana de chart lida (16/12/2026),
   aplicado uma vez no D1. Nenhuma releitura dos charts antigos.
2. **Semanal — junto com cada leva nova de charts:** toda semana, quando a
   semana nova entra (`ingerirSemana`), a próxima rodada do cron (até 10 min
   depois) lê só aquela semana (~500 linhas) e aplica um passo semanal. A
   marca da última semana aplicada fica no KV; semana reenviada ou semana
   antiga fora de ordem não é aplicada de novo.

Passo semanal = passo mensal convertido: perda `1 − (1 − perda_mês)^(12/52)`,
ganho `K · força_da_semana · 12/52` (soma das semanas de um mês ≈ o passo
mensal). Fator social e "sem post" usam os 7 dias antes da data do chart.

## Peças

- `src/lib/social/seguidoresCharts.ts` (pura, com teste): leitura dos créditos
  do título, apelidos, força do mês, passo mensal, fator social, tetos e piso.
  O script e o cron usam a mesma função.
- Tabela `social_seguidores_base(artista_norm, rede_norm, base, fator,
  atualizado_mes)` — PK `(artista_norm, rede_norm)`; inclui artistas sem perfil.
- `SELECT_PERFIL_COM_CONTADOR` ganha `LEFT JOIN social_seguidores_base`;
  `perfilDaLinha` soma a base (ou o piso de 50 mil) ao número atual.
- Admin (tela de pesos do Social): coluna "Base dos charts" e "Fator" na
  prévia; liga/desliga no KV (`seguidores-charts-config {ligado}`), começa
  desligado — com ele desligado o app mostra exatamente o número de hoje.

## Efeitos em outras partes

- **Curtidas de NPC:** a meta usa os seguidores (curva termina em 1,5% a 1 mi).
  Com 100 mi, um post do topo chegaria a ~1,5 mi de curtidas NPC — plausível
  para um astro. Comentários continuam limitados a 100. Guardado como número,
  não linha a linha, então não pesa no D1. Sem mudança.
- Ranking/prestígio que leia seguidores passa a ver os números novos; conferir
  na implementação e listar o que muda.
- Formatação ("100,8 mi") já existe.

## Fora deste trabalho

- Perfis de mídia, "seguindo", e a conta `P·C·M·R` (ficam como estão).
- Nomes nos títulos sem perfil (KRØN, 808, Toshie, TDI, Meggan Colins, Lexa,
  Isla) acumulam na tabela, mas não aparecem em lugar nenhum enquanto não
  houver perfil.

## Testes e conferência

- Teste da função pura: créditos (feat., "with" entre parênteses, "–", "vs",
  apelidos, MAX ≠ Max Gorghan), fatia com chart ausente, preenchimento de
  buraco, teto/saturação, piso, fator social nos extremos.
- Script em modo `--previa` imprime a tabela sem gerar SQL; comparar com a
  prévia acima antes de aplicar.
- Com a chave desligada, `lerPerfisDoD1` devolve o mesmo número de hoje
  (teste).

## Adendo (22/12): charts de álbuns (Billboard 200)

**Por quê:** a Sa5m reclamou com razão: o cálculo só via os charts de músicas. Nas vendas de álbuns ela tem
~15 mi e a Samantha ~6 mi. **Decisão do dono:** os álbuns entram, mas **não vão para o D1** (não há envio
semanal da planilha de álbuns e ele não quer carga a mais).

**Abordagens consideradas:** (1) copiar o Billboard 200 para o D1 e ler como os outros charts — descartada
pelo dono (sem automação, carga a mais); (2) script no Google enviando álbuns toda semana — exigiria
automação nova; (3) **escolhida:** ler direto da planilha "DADOS ÁLBUNS": o passado uma vez, por uma tarefa
do GitHub com a credencial que já existe, guardado em `scripts/dados/seguidores-retro/albuns.json.gz`; e
toda semana só as linhas da data nova.

**Regras:**
- Peso do `BILLBOARD 200` = 0,15 (igual a vendas digitais); entra na mesma média ponderada.
- Fatia da semana = vendas da semana do álbum ÷ total de vendas daquela semana no chart.
- Crédito: o artista da coluna M (e o que o título trouxer antes de " - ", ex.: "SA5M & Moon Girls").
  "Various Artists" não credita ninguém. Álbum em #1 conta no bônus de #1 do Twitter, como música.
- Recalcular a base de todos uma vez com os álbuns (data 2026-12-16).
- Passo semanal: depois de achar a semana nova de músicas (data D), lê da planilha as linhas do Billboard
  200 com data D, a partir da linha guardada no KV `seguidores-albuns-linha` (para ler só o fim). Se a data
  D ainda não estiver lá, espera (tenta de novo no máximo 1× por hora) e, passados 3 dias, aplica sem os
  álbuns. Leitura com erro = mesma espera. Nada de álbum vai para o D1.
- **Ajuste achado com os álbuns:** o "ano de carreira inicial" de quem já estava nos charts em maio/2020
  passa a usar a força média dos 12 primeiros meses, não só a do 1º mês (maio/2020 tem uma semana só; a
  estreia de eve/lilith com 69% das vendas da semana virava um ano inteiro).
