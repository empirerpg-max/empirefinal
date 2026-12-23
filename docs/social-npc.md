# Comentários e curtidas automáticos (NPCs do Empire Social)

Spec: `docs/superpowers/specs/2026-11-30-comentarios-automaticos-social-design.md`.
NPC nunca conta para seguidores, prestígio, ranking ou notificação.
Elenco fixo, torcidas, curtidas e trava: `docs/superpowers/specs/2026-12-22-elenco-npc-rivalidades-design.md`.

## Opções no formulário de postagem

As duas versões do app usam a mesma peça (`src/components/Social/OpcaoComentariosNpc.tsx`):

| Opção | `npc_modo` | Quem comenta |
|---|---|---|
| Fãs, haters e jogadores | `fa_hater` | NPCs fãs, haters e neutros, mais jogadores |
| Fãs e jogadores | `fa` | NPCs fãs e neutros, mais jogadores |
| Apenas jogadores | `nenhum` | só jogadores (é o padrão) |
| Trancado para comentários | `trancado` | ninguém |

- As duas opções com NPC só geram comentários com "Comentários automáticos" ligado.
- **Trancado** é trava de servidor: grava uma linha em `social_post_trava` no mesmo batch do post, e comentar
  responde 403 "Comentários desativados neste post.", mesmo por chamada direta. A tela mostra "Comentários
  desativados" no lugar do campo. Vale com as duas chaves desligadas. Não há como trocar a opção depois de
  publicar. A trava é do caminho D1 (o que o Social usa hoje); um post criado pelo caminho antigo, só na
  planilha, sairia destrancado.
- **Story e Blackout** não têm NPC (nem curtidas) e a trava não se aplica a eles.
- **Perfil de mídia** só tem NPC com um artista marcado (sem ele, nem curtidas). O campo "Artista marcado"
  vale para qualquer opção.

## Curtidas automáticas

Chave própria (`curtidasLigado`), separada da dos comentários; não usa IA nem elenco.

- Ligada, todo post novo de artista ganha curtidas em qualquer das quatro opções (menos Story e Blackout;
  mídia só com artista marcado, pelos seguidores do próprio perfil de mídia). Sobem ao longo de 24 h.
- **Retroativo**: roda quando a chave passa de desligada para ligada. Todo post de artista ainda sem curtidas
  de NPC ganha as dele pelos seguidores de hoje, já todas visíveis, sem comentários. Ficam de fora Story,
  posts de mídia e autor sem perfil na rede. Nenhum post ganha em dobro. Se o retroativo falhar, a chave fica
  salva e só o log avisa: desligar e ligar de novo repete.
- Desligar não apaga curtidas já dadas. Post com comentários de NPC continua ganhando curtidas mesmo com esta
  chave desligada.

## Tela de admin

`/admin/npcs` (só admin; há um link em `/beta-admin`). Abas:

- **Elenco**: "Carregar elenco do projeto", "Gerar lote de 25", "Novo NPC", editar, ativar/desativar e
  "Ativar todos". NPC desativado some dos comentários e do número no card.
- **Fila da IA**: chamadas de hoje, contagem por situação e "Reprocessar" no que falhou ou expirou.
- **Denúncias**: comentários de NPC denunciados, com "Ocultar" no menu ⋯.
- **Configuração**: liga/desliga dos comentários e das curtidas automáticas (chaves separadas), teto de
  chamadas, posts por rodada, chance de tréplica e modelo.

Rotas (403 para quem não é admin): `GET/POST /api/admin/npc/elenco`, `GET /api/admin/npc/fila`,
`POST /api/admin/npc/fila/reprocessar`, `GET /api/admin/npc/denuncias`, `GET/POST /api/admin/npc/config`.
Código: `backend/src/services/socialNpcAdmin.ts`, `src/routes/admin.npcs.tsx`.

## O elenco do projeto e as fotos

500 NPCs escritos à mão em `src/lib/social/npc/elenco/` (`lote-01.json` a `lote-10.json`), cada um com nome,
@, bio, estilo, escrita (1 a 5), tom, tendência de crítica, verbosidade, atividade, gêneros e foto. Checagem:
`scripts/social-npc-elenco.test.ts`.

- "Carregar elenco do projeto" grava os 500 em `npc_perfil` e o mapa de torcidas em `npc_relacao`. Não gasta
  IA. Novos nascem **inativos**; quem já existe mantém o ativo/inativo.
- **Repetir a carga só acrescenta o que falta**: NPC que já está no banco fica como está (nome, @, foto, bio,
  estilo editados na tela continuam) e par NPC-artista do mapa que já existe também; nada é apagado. Mudança
  no JSON do lote não chega a um NPC que já foi carregado: editar na tela.
- **Fotos**: 350 têm foto do Lorem Picsum (`https://picsum.photos/id/<n>/200/200`, sem repetir) e 150 não têm
  (aparece a inicial do nome). Foto que não carrega também vira a inicial. Alguma com rosto de gente, o dono
  troca em `/admin/npcs` (⋯, Editar, "Foto (endereço https)").

## Rivalidades e torcidas

- `src/lib/social/npc/rivalidades.ts`: 20 rivalidades (a principal é Samantha Cooper x SA5M) e 11 amizades,
  com peso. Editar ali muda o mapa na próxima carga.
- `src/lib/social/npc/torcidas.ts`: mapa fixo e determinístico (semente única, mesma entrada dá o mesmo
  mapa). Cada NPC é fã de até 3 e hater de até 2, cerca de 15% são neutros, a torcida cresce com os
  seguidores, o hater de um tende a ser fã do rival, e ninguém é fã e hater do mesmo artista. NPC sem linha
  com o artista comenta como neutro morno.
- **O mapa inicial é calculado fora do Worker** (montá-lo numa requisição passa do limite de CPU):
  `scripts/npc-mapa-torcidas.ts` lê o elenco, as rivalidades e `scripts/dados/npc-artistas-mapa.json` e grava
  `src/lib/social/npc/elenco/mapa-torcidas.json`. A carga só insere esse arquivo. O teste
  `scripts/social-npc-torcidas.test.ts` falha se o arquivo não bater com as entradas.
- Artistas do mapa (`npc-artistas-mapa.json`): perfis que não são de mídia mais os nomes das rivalidades e
  amizades (mesmo sem perfil), com os seguidores do Instagram (`social_seguidores_base`, rede `instagram`,
  coluna `base`) e o gênero (`artista_info.genero`, vazio quando não houver). Para refazer, depois de mudar
  elenco, rivalidades ou seguidores:

  ```bash
  # 1. atualizar scripts/dados/npc-artistas-mapa.json com o D1 (consultas abaixo)
  bunx wrangler d1 execute CATALOGO_DB --remote --json --command \
    "SELECT DISTINCT artista FROM social_perfil WHERE artista <> '' AND LOWER(TRIM(telegram_id)) <> 'todos'"
  bunx wrangler d1 execute CATALOGO_DB --remote --json --command \
    "SELECT artista_norm, base FROM social_seguidores_base WHERE rede_norm = 'instagram'"
  bunx wrangler d1 execute CATALOGO_DB --remote --json --command "SELECT nome_upper, nome, genero FROM artista_info"
  # 2. regravar e conferir o mapa
  bun scripts/npc-mapa-torcidas.ts
  bun scripts/npc-mapa-torcidas.ts --conferir
  ```

  Na próxima carga só entram os pares que ainda não estão no banco: o mapa já gravado não muda. Para
  refazer do zero, apagar antes as linhas de `npc_relacao` dos NPCs do projeto.

- **Artista novo** (perfil criado depois do arquivo) ganha torcida sozinho no primeiro post que for para os
  comentários, sem passo manual.

## O que vai no pedido de comentários

`src/lib/social/npc/geracao.ts` e `fatos.ts`, uma chamada de IA por post:

- rivais e amigos do artista e até 3 fatos reais: posições na semana mais nova dos charts e seguidores do
  Instagram. Sem fato, a comparação é só de opinião; a instrução proíbe inventar número. No máximo 1 em cada
  4 comentários compara;
- por NPC: lado e intensidade, escrita, humor (tom e tendência de crítica), tamanho e estilo;
- regras contra texto com cara de IA (sem frase genérica, sem emoji em fila, sem começos repetidos) e limite
  da crítica (música, estética, números e atitude pública, nunca ataque pessoal).

## Como ligar (nesta ordem)

Antes de tudo, a chave do Gemini como *secret* do Worker: `npx wrangler secret put GEMINI_API_KEY`. Ela nunca
vai para o cliente, o log, o KV ou o repositório, e a tela não a mostra.

1. **Carregar elenco**: em `/admin/npcs`, "Carregar elenco do projeto". A tela mostra quantos NPCs e torcidas
   entraram.
2. **Revisar e ativar**: conferir os NPCs, trocar as fotos que não servirem, então "Ativar todos" (ou um por
   um pelo ⋯). Fazer isso depois da última carga.
3. **Ligar "Curtidas automáticas"** na aba Configuração. O retroativo roda na hora.
4. **Ligar "Comentários automáticos"**. Vale para posts novos.

Opcional: gerar mais NPCs pela IA ("Gerar lote de 25", 3 chamadas por lote; pelo terminal:
`BASE=... TOKEN=<sessão de admin> node scripts/npc-criar-elenco.mjs`). Nascem inativos e sem torcida no mapa.

## KV (`FLAGS`)

| Chave | Conteúdo |
|---|---|
| `ia-social-config` | JSON só com o que foi mudado; o resto segue o padrão abaixo |
| `ia-social-chamadas:<AAAA-MM-DD>` (UTC) | chamadas de IA do dia; expira em 2 dias |
| `npc-elenco` | cache do elenco inteiro (ativos e inativos), por 1 dia; toda escrita pela tela apaga |
| `npc-nomes-jogadores` | nomes de jogadores e perfis que o filtro e o admin consultam, por 1 h |

Quem mexer em `npc_perfil` por fora da tela precisa apagar `npc-elenco`.

Campos de `ia-social-config`:

| Campo | Padrão | O que é |
|---|---|---|
| `ligado` | `false` | liga a geração de comentários (vale para posts novos) |
| `curtidasLigado` | `false` | curtidas automáticas; ligar roda o retroativo (ver acima) |
| `chamadasDiaMax` | 200 | teto de chamadas de IA por dia |
| `postsPorRodada` | 5 | itens por rodada do cron (o código limita a 2) |
| `probTreplica` | 0.35 | chance de o NPC responder a resposta de um jogador |
| `modelo` | `gemini-flash-lite-latest` | modelo do Gemini |
| `curvaTaxaCurtidas` | ver `src/lib/social/npc/engajamento.ts` | pontos `[seguidores, taxa]`; só pela API |

## Número de comentários no card

`social_npc_agenda` guarda, por post, os instantes de liberação dos comentários de NPC visíveis (não
ocultos, de NPC ativo). O card soma os que já passaram aos comentários reais, sem consulta a mais. Toda
escrita que muda a lista regrava a agenda no mesmo batch (`gravarAgendaNpc`); quem mexer nas tabelas por
fora precisa regravá-la. A liberação conta a partir da hora do post: se o cron atrasar, o que já venceu
aparece na hora.

## Cron

A cada 10 minutos, no máximo 2 itens da fila. As tréplicas vão num lote que ocupa uma dessas vagas.
Item com mais de 24 h expira; depois de 3 tentativas fica como falhou. O "gerar lote" do admin conta
no mesmo orçamento diário.
