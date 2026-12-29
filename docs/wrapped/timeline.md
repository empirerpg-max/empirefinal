# Wrapped Empire 2026: o que falta, em ordem

Atualizado em 26/12/2026. Marque aqui a cada etapa concluída.

## 1. Cerimônia: categorias

- [x] Modelo aprovado pelo dono (Música do Ano)
- [x] Pódios conferidos contra os charts do app (`bun scripts/apurar-podios.ts`)
- [x] Clipe escolhido para todo colocado do Geral, nas 54 categorias
- [x] Obra que trocou de nome no ano conta uma vez (25/12): `NOME_ATUAL`, em `apuracao.ts`. O Solivagant é um
      álbum só (decisão do dono), e com isso o TED leva o Álbum do Ano. `apurar-podios.ts` acusa caso novo sozinho.
- [x] 25/12: refeitos e enviados um a um os 22 vídeos de categoria, o encerramento, o corredor e o 9:16
- [x] Resultados conferidos com uma conta à parte: `docs/wrapped/revisao-dos-resultados.md`
- [x] Dono confirmou em 25/12 os quatro pontos da revisão, mantidos como estão nos vídeos (Solivagant, The Next Route, LoReina, edições especiais)
- [x] Correção no ar e apurada de novo em 25/12: os 138 recortes (682 colocados) iguais aos pódios, 73 artistas
- [x] 25/12: melhor estreia de single (vídeos 23 a 26) e a Melhor Semana do Ano (27) e as onze de cada lado (28 a 49): Hino, Icon, No Repeat, Parou Tudo, Chiclete, Crush e os quatro Estouros (Spotify, Apple Music, YouTube e Geral) e Melhor Semana
- [ ] Dono assiste e diz quais trechos trocar
- [x] Som dos clipes confirmado pelo dono (24/12): EVA, TED e Rayna ficam com o som do próprio clipe
- Lista de tudo o que já saiu: `docs/wrapped/entrega.md` (`bun scripts/montar-entrega.ts`)
- [ ] Decidir se Feminino, Masculino e Banda também viram vídeo. As 53 do Geral
      já somam 1 h 7 min.

## 2. App: Wrapped só para o dono

- [x] Tela, prévia só para admin, botão de liberar e de recolher (no branch)
- [x] Apuração corrigida: do jeito que estava, os charts de música sairiam vazios
- [x] No ar em 24/12, só para administradores. Para o jogador a aba nem aparece
- [x] Apurado e comparado com os pódios: 73 artistas, nenhuma diferença
- [ ] Dono valida o Wrapped geral
- [x] Wrapped individual ("Ver como"): o jogador escolhe um artista dele e vê o ano dele, em telas cheias.
      Sai da mesma apuração (tabela `wrapped_artista`): depois de publicar, apertar **Apurar 2026** uma vez para montar.
      Dados em `backend/src/services/wrapped/individual.ts`, roteiro das telas em `src/lib/wrappedIndividual.ts`.
- [x] Compartilhar cada tela do "Ver como" no Social do app, ou baixar. No ar em 24/12
- [x] Erro "This promise was created by a request that has since ended": corrigido e no ar em 24/12
- [x] 25/12: Rainha do Billboard 200 conta só álbum lançado em 2026; nasce Maior Catálogo do Billboard 200 (22 categorias)
- [x] 22 categorias no ar em 25/12
- [x] Dono apurou de novo em 25/12 e o gravado foi comparado com os pódios: 22 categorias, 139 recortes, 687 colocados, 73 artistas, nenhuma diferença (exato até 1 milhão; acima disso, na precisão que o pódio guarda: 2 casas de milhão, 1 casa a partir de 100 milhões, 2 casas de bilhão)
- [x] 49 categorias no ar em 26/12, apuradas e conferidas com os pódios, sem diferença
- [x] 26/12: publicadas e apuradas. Conferido no banco, 0 diferenças. Era: publicar as quatro extras (Artista Revelação, Parceria do Ano, Maior Salto e Melhor Semana de um Álbum) e a navegação por discos, e apertar **Apurar 2026**: tem de dar 53 categorias, 409 recortes e 1.915 colocados
- [ ] Liberar para todos, pelo botão

## 3. Cerimônia: o resto

- [x] Abertura nova (28 s), com trilha original: `video/src/despertar/`. Refazer do zero:
      `scripts/corredor-clipes.sh`, `scripts/abertura-mosaico.sh`, `python3 scripts/abertura-trilha.py x.wav`
      (loudnorm a −15 para `video/public/abertura/trilha.m4a`) e `bun scripts/render-premiacao.ts abertura`.
      A v3 (`video/src/abertura/`, `video/src/mundo/`) sai do repositório quando o dono aprovar a nova.
- [x] Modelo do anúncio de performance (12 s)
- [x] 27/12: anúncio do Max Gorghan pronto, padrão aprovado pelo dono
- [x] 29/12: os onze nomes de quem se apresenta, com os onze anúncios prontos, em `video/src/performance/performers.ts`
- [x] Encerramento (64,2 s, 15 vencedores), contado dos pódios
- [x] Corredor com todos os clipes (`corredor`): fora da cerimônia desde 28/12, fica de reserva
- [x] 26/12: enviados um a um os vídeos 50 a 53, o encerramento (53 categorias) e o corredor novos
- [x] 28/12: categoria 54, Os Cinco nº 1 (apuração, vídeo e encerramento). No ar e apurada: 54 categorias, 410 recortes, 73 artistas, iguais aos pódios
- [x] 28/12: o corredor virou a **entrada da Música do Ano** (`caminho`, 29 s). A categoria 1 passa a ser a última da noite, depois das performances e logo antes do encerramento
- [ ] Publicar a categoria 54 no app (precisa do ok do dono) e o dono apertar "Apurar 2026"
- [x] 28/12: grande abertura com mais artistas e menos repetição de Marco e TED
- [ ] Dono confirma a data da cerimônia (nenhum vídeo novo crava data)
- [ ] Montagem final na ordem do programa

## 3b. Divulgação

- [x] Vídeo em pé que explica o Wrapped (1 min 03 s): `video/src/explica/`. Telas por
      `scripts/explica-telas.mjs`, som por `scripts/explica-trilha.sh`, render com o grupo `explica`.
      Artista e números de exemplo, para não entregar o ano de ninguém.

## 4. Playlists do Wrapped no Catálogo

- [ ] Aparecem junto com a liberação do item 2

## Pendências de dados

- OVERDRIVE está sem tipo no cadastro. A apuração já a trata como Banda
  (`SEXO_DECIDIDO`, em `edicao.ts`), mas o certo é gravar no cadastro.
- Datas erradas na planilha de álbuns: `23/0/2026`, `30/07/2026` e `12/08/2026`.
  A apuração já corrige; o filtro de semanas do app ainda mostra as erradas.
- Os DADOS de 2026 estão encerrados (dono, 24/12); o envio de performances segue
  até 28/12, às 21h. A última semana que conta é 23/12; chart
  publicado depois não entra na apuração (`ENCERRADO_EM`, em `edicao.ts`).
