# Comentários e curtidas automáticos (NPCs do Empire Social)

Spec: `docs/superpowers/specs/2026-11-30-comentarios-automaticos-social-design.md`.
NPC nunca conta para seguidores, prestígio, ranking ou notificação.

## Tela de admin

`/admin/npcs` (só admin; há um link em `/beta-admin`). Abas:

- **Elenco**: "Carregar elenco do projeto", gerar lote de 25, criar, editar, ativar/desativar e "Ativar todos".
  A foto é um endereço https. NPC desativado some dos comentários e do número no card.
  "Carregar elenco do projeto" grava os 500 NPCs de `src/lib/social/npc/elenco/` (novos nascem inativos; quem
  já existe é atualizado sem mudar o ativo) e o mapa fixo de torcidas em `npc_relacao` (semente fixa: repetir
  a carga dá o mesmo mapa). Artistas do mapa: perfis que não são de mídia + nomes das rivalidades e amizades;
  seguidores do Instagram (`social_seguidores_base`) e gênero (`artista_info`). O job não sorteia relação:
  NPC sem linha no mapa comenta como indiferente, e artista sem nenhum fã ganha a torcida no primeiro post.
- **Fila da IA**: chamadas de hoje, contagem por situação e "Reprocessar" no que falhou ou expirou.
- **Denúncias**: comentários de NPC denunciados, com "Ocultar" no menu ⋯.
- **Configuração**: liga/desliga dos comentários e das curtidas automáticas (chaves separadas), teto de chamadas, posts por rodada, chance de tréplica e modelo.

Rotas (403 para quem não é admin): `GET/POST /api/admin/npc/elenco`, `GET /api/admin/npc/fila`,
`POST /api/admin/npc/fila/reprocessar`, `GET /api/admin/npc/denuncias`, `GET/POST /api/admin/npc/config`.
Código: `backend/src/services/socialNpcAdmin.ts`, `src/routes/admin.npcs.tsx`.

## Como ligar (uma vez)

1. Guardar a chave do Gemini como *secret* do Worker: `npx wrangler secret put GEMINI_API_KEY`.
   Ela nunca vai para o cliente, o log, o KV ou o repositório, e a tela não a mostra.
2. Em `/admin/npcs`, tocar em "Carregar elenco do projeto" (sem IA). Gerar lote pela IA continua possível
   (cada lote gasta 3 chamadas); pelo terminal: `BASE=... TOKEN=<sessão de admin> node scripts/npc-criar-elenco.mjs`.
3. Revisar: quem vem de "Gerar lote" nasce **inativo** e não comenta. Editar ou deixar de fora o que não
   servir e então tocar em "Ativar todos" (liga todos os inativos; desativar um por um é pelo ⋯).
4. Na aba Configuração, ligar. Vale para posts novos.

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
| `ligado` | `false` | liga a geração de comentários |
| `curtidasLigado` | `false` | curtidas automáticas em todo post novo de artista, menos Story e Blackout (não usa IA nem elenco) |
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
