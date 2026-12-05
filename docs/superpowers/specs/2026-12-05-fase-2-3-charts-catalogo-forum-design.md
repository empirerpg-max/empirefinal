# Fase 2 + 3 do Beta — Charts; Catálogo e Fórum (design)

Data: 2026-12-05 · Base: `main` em `08f1c0d` (1d.2 no main) · Branch: `claude/fervent-lamport-i8kzeu`.
Fonte de produto: spec `2026-11-25-reorganizacao-do-app-design.md` (5.3, 5.4, 5.5, 5.7.2, 6.22,
tabela 8) e o protótipo `docs/superpowers/prototipos/2026-11-25-nova-navegacao.html`
(`catalogo()`, `forum()`, `charts()`, `aoVivo()`, `chartPlaylist()`, `pages.lancamento`,
`pages.lancamentos`, `pages.editar`, `pages.genero`, `openShare`/`shareCard`). Este documento
**não repete** o spec: registra as decisões desta fase e o que o spec deixou em aberto.

## 1. Intenção e porquê

Terminar a navegação nova do Beta nas três abas que ainda mostram telas antigas dentro da casca
nova (Catálogo, Fórum, Charts), com **máxima fidelidade ao protótipo e sem perder nenhuma função
de hoje**. O dono pediu as fases 2 e 3 juntas para o painel de playlists não ficar num lugar só
por um tempo (sai do Catálogo, entra em Charts › Ao vivo) e porque as duas mexem no mesmo mundo
(catálogo, player, página do lançamento).

Pedido explícito do dono nesta conversa (05/12): **"cuidado com o limite do Cloudflare, não
podemos derrubar nada; quero continuar gratuito; o foco é manter a qualidade de hoje."**

## 2. Objetivos, não-objetivos, anti-objetivos

**Objetivos**
- Charts no Beta: abas `Ao vivo · Global 100 · Paradas · Spotify · Apple Music · YouTube ·
  Álbuns · Sales` (`ScrollRow`), Ao vivo = o painel de hoje (`PlaylistsInicio` + `TelaPlaylist`
  + `VitrineClipes`), os outros 7 como `ChartPlaylist` (spec 5.5.2), ⋯ por linha, Tocar/Aleatório,
  **Compartilhar** (6.22) no ⋯ das linhas e no ⋯ do player (P9 da 1c).
- Catálogo no Beta: `Início · Buscar · Biblioteca` (5.3.1–5.3.3), página de gênero, catálogo
  único (material antigo junto, ano real), sem caminhos repetidos.
- Fórum no Beta: lista nova (5.4) e **página do lançamento** (5.3.4) = o tópico de hoje.
- `/meus-lancamentos` (5.7.2) no Beta.
- Linha "Playlists ao vivo › Charts › Ao vivo" nas boas-vindas e tema do tutorial atualizado.
- O "▲ N" do cartão Global 100 · #1 do Para você (variação que a API já manda).

**Não-objetivos**
- Nenhuma mudança de cálculo, ingestão, D1, planilha, rotas ou respostas dos charts (5.5.2).
- "3ª semana no topo" no cartão Global 100 (precisaria de histórico; decidido em 05/12: fica fora).
- Pico, semanas no chart, filtros de estreia/alta/queda, histórico (descartados no spec).
- Social (fase 4), modo claro (fase 5), apagar telas antigas (fase 6).

**Anti-objetivos (falha mesmo que "funcione")**
- Qualquer mudança visível ou de bytes na versão anterior (`anterior-igual.mjs` ≠ 0).
- Derrubar o plano gratuito: passar de D1 5 M linhas lidas/100 k gravadas, Workers 100 k
  requisições, KV 100 k leituras/1 k gravações por dia.
- Perder uma função do tópico de hoje, do `EditModal` ou da Gestão Pre save.
- Texto cortado com "…" em fileira de abas; alvo de toque < 44 px; camada de histórico órfã.

## 3. Restrições de custo (pedido do dono, vale para todo o plano)

1. **Nenhum cron novo.** Nada que repita sozinho por pessoa, exceto o que já existe hoje
   (o painel Ao vivo atualiza a cada 30 s como hoje, e **pausa com a aba escondida**).
2. **Nenhuma rota nova, com uma exceção** (resumo do Fórum, §5.3). Tudo o mais reaproveita APIs
   existentes.
3. **Reaproveitar o que já está carregado:** React Query com chaves iguais às do Para você e das
   telas antigas onde a API é a mesma (ex.: `lancamentos-recentes`), `staleTime` longo
   (≥ 5 min) para listas de catálogo; a página de gênero e o "Lançamentos de {gênero}" derivam
   da lista de músicas que o Buscar já baixa (`/api/empire-play/musicas`), sem pedido a mais.
4. **Catálogo › Início não aciona o painel de 30 s:** o atalho "Charts ao vivo" lê a mesma
   chave do painel **uma vez** (sem `refetchInterval`).
5. Toda leitura em segundo plano nova entra em `IGNORADOS` (`src/lib/uso/coletor.ts`).
6. **Checagem automática de custo** (script novo no `conferir-tv.sh`): reprova
   `refetchInterval` sem pausa por visibilidade nos arquivos do Beta desta fase, `fetch` para rota
   que não está na lista permitida da fase, e conta os pedidos de rede ao abrir cada tela nova
   no navegador (teto por tela registrado no roteiro; passar do teto = reprova).

## 4. Abordagens consideradas (decididas pelo dono em 05/12: "você quem decide" → "pode")

**Entrega.** (a) Uma entrega única no fim; (b) **um plano, duas entregas ao main** —
**escolhida**: Entrega 1 = Charts + Catálogo (Início/Buscar/Biblioteca/gênero) + lista do Fórum;
Entrega 2 = página do lançamento + `/meus-lancamentos`. Motivo: o limite de uso pode cortar o
trabalho; a 1ª metade fica pronta e conferida, e o painel muda de lugar no mesmo dia em que o
Catálogo novo entra (sem buraco). O dono aprova cada entrega antes do main.

**Telas.** Telas novas ao lado das antigas; a rota escolhe pelo `useBeta().estado.versao`
(padrão da 1c/1d). Versão anterior não é tocada.

**Página do lançamento.** (A) reescrever do zero — maior risco de perder função; (B) extrair o
código do tópico de `Forum.tsx` para as duas versões — mexe na versão anterior; (C) **escolhida:**
visual novo por fora, **reaproveitando sem alterar** as peças de hoje (`CommentModal`,
`ReactionBar`, `EncarteViewer`, `ExtraMaterialButtons`/`VisualBlocosView`, `ScoreBadge`,
`AwardBadge`, `PreSaveCounterBadge`, `RichTextToolbar`, `SyncStudioModal` quando aplicável); a
lógica de carregar o tópico e os comentários é **copiada** para um hook do Beta. Duplicação
removida na fase 6 (mesmo precedente da 1d).

**Editor de `/meus-lancamentos`.** (a) abrir o `EditModal` de hoje como está — fiel em função,
infiel ao protótipo; (b) formulário novo único — risco de perder campo; (c) **escolhida:** lista e
editor no visual do protótipo (`pages.lancamentos`/`pages.editar`: campos em linhas com
"Editar"), cada campo chamando **as mesmas funções/rotas de salvar** do `EditModal`. Campo raro
que não couber no desenho abre o trecho correspondente do editor de hoje, **avisado na legenda
das capturas** e listado como pendência.

**Resumo do Fórum** (último comentário, nº de comentários, última atividade por tópico): sem o
resumo, a lista só mostraria "você ainda não comentou". **Escolhido (dono, 05/12): fazer o
resumo, guardado e compartilhado por todos** (§5.3).

## 5. Design (o que o spec não fixou)

### 5.1 Charts (Entrega 1)
- `/charts` no Beta abre em **Ao vivo** (`tab=live`); `?tab=` de hoje continua (links diretos
  da tabela 5.1, ex.: `hot100`). Cabeçalho do protótipo: título "Charts" + botão "Meu Ponto"
  (abre o Ponto empilhado da 1c) + barra da semana do protótipo (`semanaBar`) = o
  `CronometroSemana` que já existe no Para você (`src/components/Inicio/CronometroSemana.tsx`,
  conta no relógio do aparelho, sem pedido).
- `ChartPlaylist` usa **as mesmas chamadas** de `src/routes/charts.tsx` (mesmos parâmetros, mesmas
  respostas). Tocar/Aleatório e toque na linha cruzam por título com `buscarNoCatalogo` (o mesmo
  do painel); linha sem áudio fica e é pulada.
- Movimento: `st` da API → `NEW`, `▲n`, `▼n`, `=` (formato já devolvido; o plano lista os
  formatos reais: `"+2"`, `"↑"`, `"NEW"`…).
- ⋯ da linha (`ActionSheet`): Adicionar à playlist · Salvar · Abrir no Fórum · Compartilhar.
  Álbuns: toque abre a página do álbum (Entrega 2: página nova; Entrega 1: a tela de álbum de hoje).
- **Compartilhar (6.22):** folha com Feed 4:5 / Stories 9:16, prévia, "Postar no Feed/Stories"
  (abre o `SocialPostComposer` de hoje com o arquivo já anexado), "Baixar imagem", "Copiar link"
  (`/charts?tab=…` na música). Cartão em `canvas` no aparelho (custo zero), capa pelo proxy de
  imagem do app (um pedido por compartilhamento, raro; aceitável); sem capa → degradê. Fora dos Charts (player, Catálogo): selo "♛ EMPIRE HUB", sem
  posição.
- Para você: o cartão Global 100 · #1 lê `api.topCharts()`, que **não traz** o `st` (só música,
  artista, foto, data). Trazer exigiria acrescentar o campo `status` ao mesmo `SELECT` de
  `numero1DaUltimaSemana` (zero leitura a mais, mas é mudança na resposta de uma rota de charts,
  que o spec proíbe). **Padrão: o "▲ N" fica fora**; vai ao dono como P no plano, com essa conta.

### 5.2 Catálogo (Entrega 1)
- `/empire-play` no Beta = `Início · Buscar · Biblioteca` (segmentado do protótipo, `seg`).
  Rotas novas `/empire-play/buscar` (`?tipo=`) e `/empire-play/biblioteca` (e `genero/$genero`,
  `album/$id`, `/meus-lancamentos`). Arquivo de rota novo é permitido (a 1d criou `/notificacoes`
  assim): `anterior-igual.mjs` compara as telas da anterior, que nunca linkam para essas rotas. Se
  alguém da versão anterior abrir uma delas pela URL, redireciona para a tela de hoje
  equivalente (`buscar?tipo=musicas` → `/empire-play/musicas`, `biblioteca` →
  `/empire-play/playlists`, `album/$id` → tópico de hoje, `/meus-lancamentos` → `/empire-play`). Redirecionamentos da tabela 5.1 (`/empire-play/musicas` →
  `buscar?tipo=musicas` etc.) **só no Beta**.
- "Continue ouvindo" / "Tocadas recentemente": histórico local do player (`localStorage`, últimos
  álbuns/playlists tocados, máx. 20), call do construtor.
- "Mais comentados no Fórum (7 dias)": vem do resumo do Fórum (§5.3, campo `total7d`), não de
  pedido próprio. Sem resumo (vazio ou erro), a prateleira some (não mostra lista errada).
- Página de gênero (`/empire-play/genero/$genero`, camada empilhada com voltar = fecha só ela):
  Top {gênero} da semana = a playlist `semana:genero:{G}` do painel (mesma chave/consulta do Ao
  vivo, lida uma vez); Lançamentos/Álbuns/Artistas/Clipes derivados da lista de músicas e vídeos
  já carregadas. `normalizarGenero` reaproveitado.
- Catálogo único: álbuns antigos em Álbuns com o ano real; faixas deles em Músicas. A lista de
  álbuns antigos já lê as faixas (`getAlbunsAntigosController`): o plano verifica se devolver as
  faixas junto é **sem leitura nova**; se exigir leitura nova, as faixas antigas ficam fora de
  Buscar › Músicas e entram só na página do álbum e na do artista (pendência avisada na legenda).
- Biblioteca: a lista do protótipo (Minhas playlists, Comunidade salvas, Salvos, Artistas,
  Álbuns, Vídeos) **só com o que existe de dado hoje**; o que não existir (ex.: "Artistas que
  sigo" antes da fase 4) fica fora. Call do construtor por padrão, registrado no plano item a
  item: Minhas playlists e Comunidade (aba "Comunidade" de hoje) e Salvos (`/api/salvos`) existem;
  "Comunidade salvas", "Artistas que sigo", "Álbuns salvos", "Vídeos salvos" só entram se o plano
  achar o dado hoje; senão ficam fora e entram como pendência (fase 4 para Artistas).
- Lupa do topo ganha "Ver tudo no Catálogo" (5.1).

### 5.3 Resumo do Fórum (Entrega 1; única rota nova)
- `GET /api/forum/resumo` → `{ [topicoChave]: { total, total7d, ultimoEm, ultimoAutor, ultimoTrecho } }`
  para músicas, álbuns e vídeos (trecho ≤ 80 caracteres, texto puro; **nunca a nota** de
  música/álbum — regra das notas do spec 5.3.4).
- **Guardado e compartilhado:** uma linha JSON numa tabela D1 nova `forum_resumo` (`id=1`,
  `json`, `gerado_em`). Requisição lê 1 linha; se `gerado_em` tiver mais de **10 min**, um único
  pedido refaz (trava com o mesmo padrão de `despachante_lock`), os outros recebem o guardado.
  Cache em memória do isolate por 60 s em cima. Cliente: `staleTime` 5 min.
- **Custo medido antes de ligar:** o plano mede as linhas lidas por reconstrução (planilha de
  comentários de músicas/álbuns não conta no D1; `comentarios_videos` conta). Teto: ≤ 150 mil
  linhas/dia (3% do limite) e ≤ 300 gravações/dia; se passar, sobe o intervalo (30 min) antes de
  ligar. Leituras da planilha: no máximo 144 reconstruções/dia × 2 abas.
- Comentário novo **não** atualiza o resumo na hora (aparece em até 10 min). A página do
  lançamento sempre lê os comentários ao vivo, como hoje.
- **Falha ou vazio:** sem resumo (primeira geração falhou, D1 fora), a reconstrução que falha
  mantém o JSON anterior; a lista mostra os tópicos sem a linha de último comentário e sem
  número (nunca "0 comentários"). O "você ainda não comentou" vem de `meus-comentarios`, não do
  resumo: só aparece quando `meus-comentarios` respondeu.

### 5.4 Lista do Fórum (Entrega 1)
- `/empire-play/forum` no Beta: filtros `Tudo · Músicas · Vídeos · Álbuns · Não comentei`
  (`ScrollRow`), fileira de tipo de vídeo em Vídeos, busca com botão Filtros dentro do campo
  (artista, de, até, limpar). Linha do tópico conforme protótipo `forum()` (capa, título, tipo,
  artista ✓, 👍 nota só em vídeo, 🏆, 🚀 pre-save, último comentário, nº, tempo, "você ainda não
  comentou"). Dados: as mesmas 3 listas de hoje + `meus-comentarios` + resumo + awards de hoje.
- `?tab=&id=` abre direto a página do lançamento (Entrega 1: o tópico de hoje dentro da casca;
  Entrega 2: a página nova). Estados carregando/erro/vazio do protótipo.

### 5.5 Página do lançamento (Entrega 2)
- Rota `/empire-play/album/$id` (prefixo `antigo-` para material antigo) e abertura por cima da
  lista do Fórum/Catálogo/Charts com `useHistoryOverlay` (voltar = fecha só ela).
- **Antes de construir:** inventário item a item do `selectedTopic` de `Forum.tsx` (ações de
  admin, comentários, respostas, reações, edição, letras sincronizadas, encarte, faixas por
  disco, "Ver tópico", Visual, Shop/Info, selos, pre-save, vídeo relacionado, links com `id`) em
  `docs/superpowers/specs/2026-12-05-inventario-topico.md`; roteiro de navegador confere cada linha.
- Conteúdo e ordem: spec 5.3.4 inteira (inclui o botão "Avaliar & Comentar" fixo no rodapé e a
  linha avisando que a nota vai para o Metacritic). O player mantém "Ver no Fórum" → esta página.

### 5.6 `/meus-lancamentos` (Entrega 2)
- Abas `Músicas · Vídeos · Álbuns · Pre-save` (`ScrollRow`); lista com Editar/Publicar; editor
  conforme §4 (c); aba Pre-save com as ações de `GestaoPreSave` (editar faixas, missões, Top,
  "Contador em 0? Verificar/corrigir", cancelar). Entradas: Criar › Editar meus lançamentos,
  Meu Império › Estúdio › Meus lançamentos, ⋯ da página do lançamento (dono e admin).
- Na versão anterior a rota não aparece em nenhum menu (o `EditModal` e a Gestão continuam lá).

## 5.7 Decisões do dono de 05/12 (depois do plano)
- **P1 aprovado:** o cartão Global 100 · #1 mostra "▲ N" — `numero1DaUltimaSemana` passa a ler também `status`
  (mesma linha, 0 leitura a mais); a resposta de `topCharts` ganha `variacao` (a versão anterior ignora).
- **P2 aprovado:** a Biblioteca ganha o salvar de verdade (só no Beta): ♡ em álbum, vídeo, playlist da comunidade e
  artista, guardado em `biblioteca_item` no D1 (1 gravação por toque, leitura só das linhas do jogador), identidade
  pela sessão. "Artistas que sigo" do protótipo vira **"Artistas salvos"** (lista pessoal; o Seguir do Social é
  outra coisa, fase 4). Rotas novas: `/api/biblioteca`, `/salvar`, `/remover`.

## 6. Riscos e armadilhas (vão para o Global Constraints do plano)
- Camada antiga de histórico (`VitrineClipes.tsx`, `use-back-close.ts`) misturada com
  `useHistoryOverlay`: o painel Ao vivo usa `VitrineClipes`/`TelaPlaylist` — migrar a camada no
  Beta ou isolar antes de empilhar (Limites conhecidos de `beta-fundacoes.md`).
- Nunca `replace: true` com camada aberta.
- Regra das notas (Metacritic nunca no Fórum para música/álbum), inclusive no resumo e no cartão.
- Comentário: o campo de nome é só leitura (não há anônimo).
- Simuladores de API nos testes recusam corpo/coluna inexistente (aprendizado 1d.2).
- Para cada ação só de admin/dono (Editar lançamento, Excluir tópico, Marcar pendente), um
  roteiro "jogador comum tenta" (aprendizado 1d.2).
- EDIÇÃO CHARTS: o app só escreve A:Q (CLAUDE.md) — vale para o editor de lançamentos.

## 7. Conferência e fechamento
- Cada entrega: `conferir-tv.sh` completo (com navegador, `:8799` reconstruído) depois do
  último commit; `anterior-igual.mjs` = 0; teto de pedidos por tela (§3.6) = pedidos medidos na
  tela de hoje equivalente + 2 (call do construtor, registrado no roteiro); auditoria `tv-beta-auditoria.mjs` estendida às telas
  novas (320/390/1300 e deitado) **sem exceção nova** sem o OK do dono; checagem de custo (§3.6).
- Revisão final no modelo mais caro por entrega; corrigir só Critical/Important.
- Capturas protótipo | app com `LEGENDAS=` no fim de cada entrega; manual
  (`docs/beta-fundacoes.md`, seção "Fase 2 + 3"), cobertura e tabela 8; `proximos-passos.md`.

## 8. O que fica para o construtor
Nomes de arquivos/componentes, chaves do React Query, formato do histórico local, como desenhar
o cartão no canvas, divisão de código por rota, ícones (lucide), desde que siga o protótipo.
