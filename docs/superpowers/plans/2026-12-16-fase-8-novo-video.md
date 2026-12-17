# "Novo vídeo" no Beta — plano de implementação

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development ou
> superpowers:executing-plans para implementar tarefa por tarefa. Os passos usam caixinhas
> (`- [ ]`) para marcar o andamento.

**Objetivo:** dar ao jogador do Beta uma tela de cadastro de vídeo legível nos dois temas, com
exatamente os mesmos campos, validações, endpoints e payload da tela de hoje — **os dois
caminhos**: publicar direto e mandar para a fila do Admin da Empire TV.

**Arquitetura:** igual à entrega 1. Regras do jogo num módulo puro e testado
(`src/lib/gestao/novoVideo.ts`); a tela nova (`src/components/Gestao/beta/TelaNovoVideo.tsx` +
`useNovoVideo.ts`) é roupa em cima dele, montada com as peças que o Beta já tem. A rota escolhe
por um `if`; **`Gestao.tsx` não é tocado**.

**Pilha:** TanStack Start · React 19.2 · Tailwind 4.2 · `motion/react` · `bun test` para lógica
pura · Playwright (`scripts/navegador/*.mjs`) para tela.

**Desenho:** `docs/superpowers/specs/2026-12-16-fase-8-novo-video-design.md`
**Decisão do dono (16/12):** o interruptor do programa **entra nesta entrega**.

## Restrições globais

Valem para toda tarefa, sem repetir em cada uma:

- **`src/components/EmpirePlay/Gestao.tsx` não pode ser modificado.** Importar dele é permitido;
  editar, não (catraca `original-intocado`). Vale também para
  `src/lib/uploadVideoDireto.ts` e `src/hooks/use-image-crop.ts`: importar, nunca editar.
- **Nenhuma cor crua.** Nada de `text-white`, `bg-white/5`, `text-zinc-400`, `#fff`,
  `rgba(255,255,255,…)` nem `style={{ color: … }}`. Só tokens (`text-foreground`,
  `text-texto-secundario`, `bg-superficie-1`, `bg-folha`, `border-linha`, `text-destaque`). Cor
  que nenhum token tem: token novo em `src/styles.css`, valor no bloco escuro E no `.tema-claro`,
  registro em `@theme inline`.
- **Botão/pill/tab com texto:** `min-w-0` no item, padding horizontal real (nunca `px-0`), ícone
  com `shrink-0`, texto com `truncate`. Fileira de abas nunca corta texto: `ScrollRow`.
- **Toda camada por cima** (folha, modal, recorte) usa `Folha`/`useHistoryOverlay`: voltar fecha
  só a de cima.
- **Nenhum campo sem rótulo e nenhum botão só-ícone sem nome** (`aria-label` ou texto): é o que o
  `unslop-detector` mede, e a tela nova nasce em 0.
- **Commit a cada passo verificado.** O limite de uso pode derrubar o trabalho no meio.
- **A esteira roda uma de cada vez**, e se confere com `pgrep -af` (com `-f`).
- **Servidores:** 8799 = este projeto, 8798 = `/home/user/base-fase7` (base de comparação).
  Roteiro roda contra o `dist` → `bun run build` **com o servidor parado**.
- **Filtro de cenas nas auditorias é `TELAS=a,b,c`** (variável de ambiente), não `--telas=`.
- **Auditoria longa vai para arquivo** (`> log 2>&1` + `grep FALHA`), nunca `| tail`: o `tail`
  come as falhas do começo (aprendizado 51).

### Valores fixados pelo desenho, copiados da tela de hoje sem alterar

| O quê | Valor |
|---|---|
| `CATEGORIAS_VIDEO` | 13, nesta ordem: Music Video, Comercial, Live, Video, Dance Video, Lyric Video, Visualizer, Behind the Scenes, Performance, Alternative Video, Alternative Version, Trailer, Outro |
| Categoria inicial | `"Video"` (**não** "Music Video") |
| `CATEGORIAS_COM_PROGRAMA_EMPIRE_TV` | `["Music Video", "Comercial", "Performance"]` |
| Limite de músicas | `1` se Music Video, senão `3` |
| Endpoints | `/api/gestao/video-empire-tv-pendente` (interruptor marcado) · `/api/gestao/video` (sem ele) |
| Pasta/nome da capa | pasta `"video"`, `CAPA_VIDEO_${artista}_${titulo}_${Date.now()}.jpg` |
| Nome do vídeo | `VIDEO_${artista}_${titulo}_${Date.now()}` por `uploadVideoDireto` |
| Recorte da capa | **16:9** (`useImageCrop`) |
| Participantes | até 5, mesmo componente da música |

## Foco da revisão

Casos que o desenho implica e que ninguém olha se não estiverem num teste. Cada um tem o seu
teste na tarefa que é dona do código:

1. **Trocar de categoria tem efeito colateral** — a tela de hoje faz duas coisas no `onChange`
   (`Gestao.tsx:2461`): indo para Music Video, **corta a lista de músicas para a primeira**;
   indo para uma categoria sem programa, **desliga o interruptor e limpa a data**. Esquecer isso
   deixa o jogador publicar por um endpoint que a tela não mostra mais. — Tarefa 1 (regra pura) e
   Tarefa 5 (tela).
2. **Com o interruptor marcado, NENHUMA das duas travas de música vale** — nem "pelo menos uma",
   nem "Music Video só uma": as duas moram dentro do mesmo `if (!lancarNoProgramaEmpireTv)`
   (`Gestao.tsx:1197`). É contraintuitivo e é o comportamento de hoje. — Tarefa 1.
3. **Publicação que falha depois de o vídeo subir precisa descartar o arquivo**
   (`descartarVideoEnviado`). Sem isso, cada tentativa deixa lixo no Drive. — Tarefa 2 (devolver
   a URL enviada) e Tarefa 8 (chamar o descarte no catch).
4. **O título do vídeo vai cru** — ao contrário da música, o vídeo **não** usa
   `stripArtistPrefix`. Fiel ao que existe; está registrado como pendência na seção 7 do desenho.
   O teste tem de **fixar** isso, para ninguém "consertar" sem o dono pedir. — Tarefa 1.
5. **Leitura do catálogo falha**: a busca de música vinculada fica vazia e diria "Nenhuma música
   encontrada" — dizer que o app não conseguiu ler, não que não existe nada (Regra 1 do
   `unslop-detector`). — Tarefa 6.
6. **Dois toques em Publicar mandam um POST só.** — Tarefa 8.
7. **O `warning` do servidor aparece junto do sucesso**, não no lugar dele. — Tarefa 8.
8. **A tela nova não vaza**: nunca na versão anterior, nunca nas outras abas, nunca com `?acao=`.
   — Tarefa 3.

---

## Tarefa 1 — As regras do vídeo num módulo puro

**Arquivo novo:** `src/lib/gestao/novoVideo.ts` · **Teste:** `src/lib/gestao/novoVideo.test.ts`

- [ ] Escrever o teste primeiro (TDD), cobrindo:
  - [ ] as 13 categorias, na ordem, e a inicial `"Video"`;
  - [ ] `CATEGORIAS_COM_PROGRAMA_EMPIRE_TV` com os 3 nomes;
  - [ ] `limiteMusicas("Music Video") === 1`, `limiteMusicas(<qualquer outra>) === 3`;
  - [ ] **`aoTrocarCategoria`**: para Music Video corta a lista em 1; para categoria sem programa
        desliga o interruptor e limpa a data; para Comercial com o interruptor ligado **mantém**;
  - [ ] `validarNovoVideo`: sem artista → "Selecione ou informe o Artista Responsável.";
        sem título → "Informe o Título do Vídeo."; **sem interruptor** e sem música →
        "Selecione pelo menos uma Música Vinculada."; **sem interruptor**, Music Video com 2 →
        "Music Video só pode ter uma única Música Vinculada."; material antigo sem data →
        "Informe a data real de lançamento do material antigo."; interruptor sem data do programa
        → "Informe a data do programa da Empire TV."; **com o interruptor marcado, Music Video
        com 2 músicas e zero músicas PASSAM** (caso 2 do foco);
  - [ ] `montarResumo`: os itens na ordem de hoje, participantes só quando há algum, "Programa
        Empire TV" só com o interruptor, músicas vazias viram "Nenhuma ainda — o Admin precisa
        escolher antes de publicar"; e os **dois** textos de `aviso` (programa / categoria que não
        é Music Video), `undefined` quando é Music Video sem programa;
  - [ ] `montarPayload`: campos exatos de `Gestao.tsx:1285`, `musicasVinculadas` como
        `"${artist} - ${title}"`, `dataLancamento` só com material antigo, `dataPrograma` só com o
        interruptor, **`tituloVideo` cru** (caso 4 do foco), `nomeJogador` com o mesmo encadeado
        e **sem `jogadorId`** (a música manda, o vídeo não);
  - [ ] `escolherEndpoint(interruptor)` → os dois caminhos;
  - [ ] `mensagemSucesso`: as três variantes de hoje (`Gestao.tsx:1311`).
- [ ] Um teste lê `Gestao.tsx` e confere que as 13 categorias e as 3 com programa **são as
      mesmas** — se a tela de hoje mudar, o teste cai (foi o que segurou a entrega 1).
- [ ] Implementar até passar. **Sem React, sem `fetch`, sem DOM** neste arquivo.
- [ ] `bun test novoVideo` verde · `bunx tsc --noEmit` limpo nos arquivos novos · commit.

## Tarefa 2 — Envio da capa e do vídeo, com porcentagem e descarte

**No mesmo módulo** (`subirArquivosVideo`) · teste no mesmo arquivo.

- [ ] Teste primeiro, com enviadores de mentira:
  - [ ] capa vai para a pasta `"video"` com `CAPA_VIDEO_…jpg`; vídeo por `uploadVideoDireto` com
        `VIDEO_…`;
  - [ ] só link colado → nenhum upload, `mediaUrl` é o link;
  - [ ] arquivo de vídeo **vence** o link colado (igual à música);
  - [ ] **capa falha → erro e o vídeo NÃO é enviado**;
  - [ ] vídeo falha → erro, e `videoEnviadoAgora` volta `null`;
  - [ ] sucesso devolve **`videoEnviadoAgora`** (a URL do que subiu agora) para o descarte da
        Tarefa 8 — `null` quando o jogador só colou link;
  - [ ] erro sem mensagem usa `ERRO_ENVIO_PADRAO`;
  - [ ] a barra vai até 50% na capa e **nunca diminui**.
- [ ] Implementar reusando `fatia()` e `ERRO_ENVIO_PADRAO` de `novaMusica.ts` (extrair para
      `src/lib/gestao/envioCompartilhado.ts` se a importação cruzada ficar feia — **sem duplicar**).
- [ ] `bun test novoVideo novaMusica` verde (não quebrar a entrega 1) · commit.

## Tarefa 3 — Esqueleto da tela, desvio na rota e o roteiro

**Arquivos novos:** `src/components/Gestao/beta/TelaNovoVideo.tsx`, `useNovoVideo.ts`,
`scripts/navegador/gestao-novo-video.mjs` · **1 linha** em
`src/routes/empire-play.gestao.index.tsx`.

- [ ] Tela com `TituloTela` "Novo vídeo", as seções vazias e o botão Publicar desabilitado.
- [ ] Desvio: Beta **e** `?tab=video` **e** sem `?acao=`. O `if` já existe — é uma condição a
      mais, depois de todos os hooks.
- [ ] Roteiro com as cenas de desvio, **nos dois temas**: aparece no Beta em `?tab=video`; **não**
      aparece na versão anterior; **não** em `?tab=musica`/`?tab=album`/sem `tab`; **não** com
      `?acao=substituir`.
- [ ] `node scripts/navegador/gestao-novo-video.mjs` verde · commit.

## Tarefa 4 — Seção "O vídeo"

- [ ] Material antigo (interruptor) → **Data real de lançamento** só quando marcado, com `max` de
      hoje.
- [ ] **Artista Responsável**: dos `associatedArtists`; sem nenhum vinculado, vira texto livre
      (mesma regra da música).
- [ ] **Título do Vídeo** com a ajuda de hoje, que é **só "Certo:"** (a da música tem "Certo"
      e "Errado"; a do vídeo, não), **sem limpar o prefixo**.
- [ ] **Categoria** (13 opções) — o `onChange` chama `aoTrocarCategoria` da Tarefa 1.
- [ ] Verificações no roteiro para cada campo, nos dois temas · commit.

## Tarefa 5 — O interruptor do programa da Empire TV

- [ ] Interruptor **só aparece** em Music Video, Comercial e Performance; marcado, mostra a
      **Data do programa** (obrigatória).
- [ ] Trocar para uma das outras 10 categorias **some com o interruptor, desliga e limpa a data** —
      e o roteiro prova que depois disso a publicação vai pelo endpoint normal.
- [ ] Trocar para Music Video com 2 músicas escolhidas **corta para a primeira**, com aviso à
      vista de que isso aconteceu (hoje corta calado; dizer o que mudou é a Regra 1 do unslop —
      **se o dono quiser calado igual a hoje, é só tirar a frase**).
- [ ] Verificações nos dois temas · commit.

## Tarefa 6 — Músicas vinculadas (até 3, ou 1)

- [ ] Folha de busca no catálogo (`Folha` + `useHistoryOverlay`): tocar numa música
      **acrescenta** e a folha continua aberta até o limite; música já escolhida aparece marcada e
      não entra duas vezes.
- [ ] Lista na tela com botão de tirar por item (com nome, não só ícone).
- [ ] Botão de acrescentar **some no limite** (1 para Music Video, 3 nas outras).
- [ ] **Catálogo que falha diz que não deu para ler**, não "nenhuma música encontrada" (caso 5).
- [ ] Verificações nos dois temas · commit.

## Tarefa 7 — Participantes, descrição e capa com recorte 16:9

- [ ] Participantes (até 5) com o mesmo componente da música.
- [ ] **Descrição do Vídeo (Opcional)** em `AREA_EDITOR`.
- [ ] **Capa / Thumbnail** com `useImageCrop` em **16:9**, prévia e troca; o modal de recorte é
      camada por cima — voltar fecha só ele.
- [ ] **Arquivo ou Link do Vídeo**: um ou outro, com `FaixaEnvio` ligada na porcentagem real do
      `uploadVideoDireto`.
- [ ] Verificações nos dois temas · commit.

## Tarefa 8 — Publicar

- [ ] Duplo aviso (`Folha`) com o resumo da Tarefa 1 e **os dois textos de aviso**.
- [ ] Publicar: `subirArquivosVideo` → se falhar, **nenhum POST** e a mensagem aparece **junto do
      botão Publicar** (foi o achado Important da revisão da entrega 1 — nasce certo aqui).
- [ ] POST no endpoint escolhido pelo interruptor; **falhou depois de o vídeo subir →
      `descartarVideoEnviado(videoEnviadoAgora)`** (caso 3).
- [ ] Sucesso: a mensagem certa das três, **com o `warning` do servidor junto** (caso 7) — o
      warning vem em **`data.data?.warning`**, não em `data.warning`.
- [ ] **A limpeza do formulário copia a de hoje, que é parcial** (`Gestao.tsx:1317`). Limpa:
      título, busca de música, músicas vinculadas, capa (arquivo, URL e prévia), arquivo de
      vídeo, participantes, data do material antigo, interruptor do programa e data do programa.
      **NÃO limpa:** artista, categoria, descrição, link do vídeo e o próprio interruptor
      "material antigo". Fiel: fazer igual, nem mais nem menos.
- [ ] **Dois toques = um POST** (caso 6).
- [ ] Verificações nos dois temas · commit.

## Tarefa 9 — Cenas, esteira e documentação

- [ ] Cenas novas em `scripts/navegador/cenas-beta.mjs`, com `dados: true`: a tela, **a folha de
      busca de música**, **o modal de recorte** e **o duplo aviso** (a lição da entrega 1 foi que
      cada camada precisa da sua cena).
- [ ] Etapa `"novo vídeo no Beta (fase 8)"` em `scripts/conferir-tv.sh`, ao lado da de música,
      dentro do bloco `if [ "${PULAR:-}" != "navegador" ]` e **fora** de `LONGOS` · `bash -n`.
- [ ] Auditorias com `TELAS=` só nas cenas novas: `tv-beta-auditoria` nos dois blocos,
      `contraste-nao-texto`, `tema.mjs`.
- [ ] `bun test` (novoVideo, novaMusica, original-intocado, rota-sem-cena, unslop-detector),
      `cor-sem-token --conferir`, `anterior-igual` nas rotas da Gestão.
- [ ] Documentar: `docs/beta-fundacoes.md` (tabela "Criar: destinos"),
      `docs/superpowers/telas-antigas-no-beta.md` (segunda linha entregue) e
      `docs/superpowers/proximos-passos.md` (fase 8 entrega 2 + aprendizados novos).
- [ ] Commit com os números da verificação.

---

## Como se sabe que acabou

- Roteiro `gestao-novo-video.mjs` **verde nos dois temas**, com o POST conferido campo a campo
  nos **dois** endpoints.
- `anterior-igual` **sem nenhuma diferença** nas rotas da Gestão.
- `Gestao.tsx` com **0 linhas de diff** contra o main.
- Catracas verdes (tirando as 2 falhas de `original-intocado` herdadas do main, já provadas como
  não minhas).
- Pendências registradas, nenhuma consertada por conta própria.
