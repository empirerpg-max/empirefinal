Empire Hub — começar a ENTREGA 4 da FASE 8 (o que ainda abre tela ANTIGA no menu
"Criar": "Mais opções" e os dois atalhos da Gestão que sobraram).

As entregas 1 a 3 já estão no main: `?tab=musica` (16/12), `?tab=video` (17/12),
`?tab=album` nos modos Registrar e Substituir (20–21/12) e o painel de entrada
`/empire-play/gestao` (22/12). Hoje, no Beta, essas quatro portas abrem tela nova
(`src/components/Gestao/beta/*`). Esta entrega continua na MESMA área Criar/Gestão,
pegando o que ficou.

Antes de qualquer coisa, leia:
- CLAUDE.md
- docs/superpowers/projetos/telas-antigas-no-beta.md — o projeto da fase. Leia até
  o fim: as três últimas seções são de 22/12 e contam o que acabou de acontecer
  (o painel, as 48 falhas do casca-beta e os dois defeitos achados nelas).
- docs/superpowers/specs/2026-12-15-fase-8-nova-musica-design.md — o desenho da
  entrega 1, que é o molde (seção 3: limites que já valem).
- docs/superpowers/abertura-fase-8-entrega-2.md — a abertura anterior. O que está
  lá em "como eu quero trabalhar" e "o que já está decidido" continua valendo
  inteiro; não vou repetir aqui.
- docs/superpowers/proximos-passos.md — "Aprendizados de processo" (são 69) e a
  linha da fase 8 na tabela "Onde estamos".
- docs/beta-fundacoes.md

## O escopo medido (22/12) — o que ainda é tela antiga no Criar

| Item do Criar | Para onde vai | Quem desenha hoje | Linhas | Quem usa |
|---|---|---|---|---|
| Lançar Faixa de Álbum | `?acao=faixa-album` | `LancarFaixaAlbumModal.tsx` | 541 | jogador |
| Material antigo | `/empire-play/gestao/album-antigo` | rota própria | 517 | jogador |
| Performance Award | `?acao=performance` | `PerformanceAwardModal.tsx` | 174 | jogador |
| Sincronizar letra | `?acao=editar` | modal dentro de `Gestao.tsx` | — | jogador |
| Banners | `?acao=banners` | `BannersManager.tsx` | 428 | só admin |
| Grade da TV / Painel do catálogo | `?acao=empiretv` | `GestaoEmpireTv` + `PainelCatalogoD1` + `PainelSocialD1` | 280+233+159 | só admin |
| Nova turnê | `/acoes/tour` | rota | 163 | jogador |
| Nova playlist | `/empire-play/playlists/nova` | `PlaylistEditor.tsx` | 417 | jogador |
| Novo artista | modal "Gerenciar Artistas" | — | — | jogador |

Os itens Notícia, Revista e Entrevista levam à Imprensa (`/acervo`), que **já é
tela do Beta** — nada a fazer neles (o "Revista" foi consertado em 22/12: o
destino não dizia a aba e caía em News).

## O que eu quero decidir antes do plano

1. **Onde esta entrega para.** A minha proposta é: só o que é do JOGADOR dentro da
   Gestão — Lançar Faixa de Álbum, Performance Award e Material antigo — e deixar
   admin (Banners, Grade da TV, Painel do catálogo) para a entrega 5, porque é
   menos gente e menos risco. Me diga se concorda ou se quer outra divisão.

2. **"Sincronizar letra" talvez não precise de tela nova.** O Beta já tem o editor
   de lançamento pronto (`/meus-lancamentos` + `src/components/Lancamento/beta/
   EditorLancamento.tsx`, com letra, capa, tracklist e encarte), e o item "Editar
   meus lançamentos" já aponta para lá. Me diga se "Sincronizar letra" deve passar
   a abrir ESSE editor direto no passo da letra, em vez de ganhar tela nova — é
   mais barato e tira uma porta duplicada. Se sim, isso é mudança de destino em
   `src/lib/casca/criar.ts`, não tela nova.

3. **"Material antigo" tem duas portas hoje.** A rota
   `/empire-play/gestao/album-antigo` (517 linhas) e o interruptor "Material
   antigo" que já existe dentro da tela nova do álbum. Me diga se a rota antiga
   vira tela nova ou se o item do Criar passa a levar ao álbum novo com o
   interruptor ligado — de novo, uma porta só em vez de duas.

4. **O que cada uma escreve hoje**, antes de desenhar: endpoint, aba da planilha,
   colunas e ordem. Lembrando que em EDIÇÃO CHARTS o app só grava de A até Q, e o
   Código único em BD não se escreve nunca.

## O que NÃO tocar nesta entrega

- As falhas de contraste do app ESCURO (pré-existentes, decisão minha em 13/12).
- Qualquer coisa do projeto "aposentar a versão anterior" (caminho A).
- As 6 rotas de teste e diagnóstico (`/tv-teste-hls`, `/tv-teste-som`,
  `/beta-peca-envio`, `/acesso-rapido`, `/uso-do-app`, `/registro-album-pendente`).
- `GestaoPreSave.tsx` (2.043 linhas): é a maior que sobra, mas não é desta entrega
  a menos que eu diga.

## De onde começar (estado em 22/12, tudo já no main)

- `casca-beta`: **921/921, 0 falha, 0 pendência** (era 864/912 com 48 falhas em
  21/12). A lista `PENDENCIAS` no topo do roteiro está vazia e só pode encolher.
- `catracas.sh`: saída 0. `anterior-igual`: 0 diferenças em 20 combinações.
- `bun test`: 395 fail / 12 errors — **todas herdadas do main**, medidas no main
  intocado com as mesmas dependências. Medir de novo antes de começar e comparar
  com um worktree em `origin/main` (foi assim que se provou que nenhuma era nossa).
- `cor-sem-token --conferir`: 428 com a catraca gravada em 430 (pendência antiga).

Infra que a conversa anterior usava, para repetir:
- Servidor de prévia: `setsid nohup bash scripts/laco.sh <dir> <porta> <log> &`.
  **8799 = este repositório; 8796 = worktree em `origin/main`** (para
  `anterior-igual`); o worktree precisa de `node_modules` por symlink, senão o
  `bun test` lá dá erros falsos.
- Depois de dois builds seguidos o wrangler da 8799 serve bundle velho: matar só
  `pkill -f "wrangler.*8799"` e deixar o laço subir de novo (~25 s).
- **Nunca** dois roteiros de navegador ao mesmo tempo, e nunca buildar com um
  roteiro rodando (troca o dist debaixo dele).
- Filtros: `SO=<parte>` nos roteiros, `TELAS=` e `TEMA=claro` na auditoria,
  `BASE=http://localhost:8796` no `casca-beta`.

## A lição mais cara de 21–22/12, para não repetir

**Prova que não pode falhar esconde defeito, e prova por prefixo não é prova.**
Duas vezes nesta área: (a) o roteiro "mordia" dois toques no Publicar sem
conseguir mandar dois POSTs, e o defeito real (2 cadastros) ficou escondido;
(b) eu relatei como defeito um voltar que funcionava, porque comparei só os 90
primeiros caracteres da tela — que são o cabeçalho, igual com a camada aberta ou
fechada. Toda asserção nova desta entrega vem com **mutação** (quebrar de
propósito e ver FALHA limpa), e quando a prova for "a tela mudou", medir a parte
que muda, não o começo do texto.
