# "Nova música" no Beta — plano de implementação

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development ou
> superpowers:executing-plans para implementar tarefa por tarefa. Os passos usam caixinhas
> (`- [ ]`) para marcar o andamento.

**Objetivo:** dar ao jogador do Beta uma tela de cadastro de música legível nos dois temas,
com exatamente os mesmos campos, validações e payload da tela de hoje.

**Arquitetura:** as regras do jogo saem para um módulo puro e testado
(`src/lib/gestao/novaMusica.ts`); a tela nova do Beta
(`src/components/Gestao/beta/`) é só roupa em cima desse módulo, montada com as peças que o
Beta já tem. A rota escolhe entre a tela nova e a `Gestao.tsx` de hoje por um `if`;
`Gestao.tsx` não é tocado.

**Pilha:** TanStack Start · React 19.2 · Tailwind 4.2 · `motion/react` · `bun test` para
lógica pura · Playwright (`scripts/navegador/*.mjs`) para tela.

**Desenho:** `docs/superpowers/specs/2026-12-15-fase-8-nova-musica-design.md`

## Restrições globais

Valem para toda tarefa, sem repetir em cada uma:

- **`src/components/EmpirePlay/Gestao.tsx` não pode ser modificado.** Importar dele é
  permitido; editar, não (catraca `original-intocado`).
- **Nenhuma cor crua.** Nada de `text-white`, `bg-white/5`, `text-zinc-400`, `#fff`,
  `rgba(255,255,255,…)` nem `style={{ color: … }}`. Só tokens
  (`text-foreground`, `text-texto-secundario`, `bg-superficie-1`, `bg-folha`,
  `border-linha`, `text-destaque`). Cor que nenhum token tem: token novo em
  `src/styles.css`, valor no bloco escuro E no `.tema-claro`, registro em `@theme inline`.
- **Botão/pill/tab com texto:** `min-w-0` no item, padding horizontal real (nunca `px-0`),
  ícone com `shrink-0`, texto com `truncate`. Fileira de abas nunca corta texto: `ScrollRow`.
- **Toda camada por cima** (folha, modal) usa `Folha`/`useHistoryOverlay`: voltar fecha só
  a de cima.
- **Nenhum campo sem rótulo e nenhum botão só-ícone sem nome** (`aria-label` ou texto):
  é o que o `unslop-detector` mede, e a tela nova nasce em 0.
- **Commit a cada passo verificado.** O limite de uso pode derrubar o trabalho no meio.
- **A esteira roda uma de cada vez**, e se confere com `pgrep -af` (com `-f`).
- Valores fixados pelo desenho, copiados da tela de hoje sem alterar:
  `TIPOS_SINGLE` (12 itens, "LEAD SINGLE" primeiro), `TIPOS_MUSICA`
  (`SOLO, PARCERIA, DUETO, CONJUNTO`), `OPCOES_CHART` (3 itens, nesta ordem:
  `a) Registrar essa música em chart`, `b) Substituir música no chart`,
  `c) Os comentários desse tópico devem valer para uma música já lançada`),
  rota `POST /api/gestao/musica`, pasta de upload `musica` para capa e `musicaAudio`
  para áudio.

## Foco da revisão

Casos que o desenho implica e que ninguém olha se não estiverem num teste. Cada um tem o
seu teste na tarefa que é dona do código:

1. **Jogador sem artista vinculado** (`associatedArtists` vazio): o campo vira texto livre
   (Tarefa 4) e publicar com ele em branco tem de ser barrado (Tarefa 2).
2. **Leitura do catálogo falha**: a busca de "qual música substituir" fica vazia e hoje
   diria "Nenhuma música encontrada" — dizer que o app não conseguiu ler, não que não
   existe nada. É a Regra 1 do `unslop-detector`. — Tarefa 5.
3. **Upload falha no meio**: não publicar com a URL em branco nem gravar link de pasta —
   o defeito real já documentado dentro de `Gestao.tsx`. — Tarefa 7.
4. **Título digitado com o artista junto** ("Taylor Swift - Anti-Hero"): `stripArtistPrefix`
   limpa antes de montar o título final, senão o nome duplica. — Tarefa 1.
5. **Dois toques seguidos em Publicar**: não pode publicar duas vezes. — Tarefa 8.

---

### Tarefa 1: As constantes e a limpeza do título, com catraca de fidelidade

**Arquivos:**
- Cria: `src/lib/gestao/novaMusica.ts`
- Cria: `src/lib/gestao/novaMusica.test.ts`

**Interfaces:**
- Consome: nada.
- Produz: `TIPOS_SINGLE: string[]`, `TIPOS_MUSICA: string[]`,
  `OPCOES_CHART: { key: string; value: string; title: string; desc: string }[]`,
  `stripArtistPrefix(nome: string, artista: string): string`,
  `acharDuplicata(opcaoChart: string, titulo: string, artista: string, catalogo: ExistingTrack[]): ExistingTrack | null`,
  `type ExistingTrack = { id: string; title: string; artist: string; capaUrl?: string; audioUrl?: string }`.

- [ ] **Passo 1: escrever os testes que falham**

```ts
test("as 3 opções de chart são as mesmas da tela de hoje, na mesma ordem", () => {
  const fonte = readFileSync("src/components/EmpirePlay/Gestao.tsx", "utf8");
  for (const o of OPCOES_CHART) expect(fonte).toContain(`value: "${o.value}"`);
  expect(OPCOES_CHART.map((o) => o.key)).toEqual(["a", "b", "c"]);
});

test("TIPOS_SINGLE e TIPOS_MUSICA são os mesmos da tela de hoje", () => {
  const fonte = readFileSync("src/components/EmpirePlay/Gestao.tsx", "utf8");
  for (const t of [...TIPOS_SINGLE, ...TIPOS_MUSICA]) expect(fonte).toContain(`"${t}"`);
  expect(TIPOS_SINGLE[0]).toBe("LEAD SINGLE");
  expect(TIPOS_MUSICA).toEqual(["SOLO", "PARCERIA", "DUETO", "CONJUNTO"]);
});

test("stripArtistPrefix tira o nome do artista colado no título", () => {
  expect(stripArtistPrefix("Taylor Swift - Anti-Hero", "Taylor Swift")).toBe("Anti-Hero");
  expect(stripArtistPrefix("Anti-Hero", "Taylor Swift")).toBe("Anti-Hero");
});

test("acharDuplicata só avisa em Lançamento Novo, e casa por título contido", () => {
  const cat = [{ id: "1", title: "Anti Hero", artist: "Taylor Swift" }];
  expect(acharDuplicata(OPCOES_CHART[0].value, "anti hero!", "Taylor Swift", cat)?.id).toBe("1");
  expect(acharDuplicata(OPCOES_CHART[0].value, "Anti Hero (Remix)", "Taylor Swift", cat)?.id).toBe("1");
  expect(acharDuplicata(OPCOES_CHART[1].value, "anti hero!", "Taylor Swift", cat)).toBeNull();
  expect(acharDuplicata(OPCOES_CHART[0].value, "an", "Taylor Swift", cat)).toBeNull();
  expect(acharDuplicata(OPCOES_CHART[0].value, "Anti Hero", "Outro Artista", cat)).toBeNull();
});

// Limite herdado da tela de hoje, de propósito (ver "Achados fora do escopo" no fim do plano).
test("limite de hoje: hífen contra espaço NÃO casa", () => {
  const cat = [{ id: "1", title: "Anti Hero", artist: "Taylor Swift" }];
  expect(acharDuplicata(OPCOES_CHART[0].value, "Anti-Hero", "Taylor Swift", cat)).toBeNull();
});
```

- [ ] **Passo 2: rodar e ver falhar**

Roda: `bun test src/lib/gestao/novaMusica.test.ts`
Esperado: FALHA, "Cannot find module".

- [ ] **Passo 3: escrever `src/lib/gestao/novaMusica.ts`**

`stripArtistPrefix` e o corpo de `acharDuplicata` são cópia do que
`src/components/EmpirePlay/Gestao.tsx` já faz (linhas 448 e 633): mesma normalização
(`NFD`, tira acento, tira o que não for `a-z0-9 `), mesmo piso de 3 letras, mesma
comparação (igual OU um contido no outro), mesmo filtro por artista. Copiar, não
reinventar: o teste acima é o que impede a cópia de divergir.

- [ ] **Passo 4: rodar e ver passar**

Roda: `bun test src/lib/gestao/novaMusica.test.ts`
Esperado: PASSA, 6 testes (5 do plano + o da duplicata com pontuação).

- [ ] **Passo 5: commitar**

```bash
git add src/lib/gestao/novaMusica.ts src/lib/gestao/novaMusica.test.ts
git commit -m "regras da nova música: constantes e limpeza do título, com catraca de fidelidade"
```

---

### Tarefa 2: Validação, resumo do duplo aviso e payload

**Arquivos:**
- Modifica: `src/lib/gestao/novaMusica.ts`
- Modifica: `src/lib/gestao/novaMusica.test.ts`

**Interfaces:**
- Consome: `OPCOES_CHART`, `stripArtistPrefix` da Tarefa 1.
- Produz:
  - `type FormularioMusica = { artista: string; titulo: string; tipoSingle: string; tipoMusica: string; opcaoChart: string; foco: string; referencia: ExistingTrack | null; participantes: string[]; letra: string; dataAntiga: string; capaUrl: string; mediaUrl: string }`
  - `exigeFoco(opcaoChart: string): boolean`
  - `validarNovaMusica(f: FormularioMusica): string | null` — a mensagem do primeiro erro, ou `null`.
  - `montarResumo(f: FormularioMusica): { label: string; valor: string }[]`
  - `montarPayload(f: FormularioMusica, jogador: { nome: string; id: string }): Record<string, unknown>`

- [ ] **Passo 1: escrever os testes que falham**

```ts
test("valida na mesma ordem e com as mesmas frases da tela de hoje", () => {
  const base = { artista: "", titulo: "", tipoSingle: "LEAD SINGLE", tipoMusica: "SOLO",
    opcaoChart: OPCOES_CHART[0].value, foco: "", referencia: null, participantes: [],
    letra: "", dataAntiga: "", capaUrl: "", mediaUrl: "" };
  expect(validarNovaMusica(base)).toBe("Selecione ou informe o Artista Responsável.");
  expect(validarNovaMusica({ ...base, artista: "T" })).toBe("Informe o Título da Música.");
  expect(validarNovaMusica({ ...base, artista: "T", titulo: "A" })).toBe("Escolha o foco do lançamento.");
  expect(validarNovaMusica({ ...base, artista: "T", titulo: "A", foco: "Global" })).toBeNull();
});

test("substituir e vincular exigem a música de referência", () => {
  const f = { artista: "T", titulo: "A", tipoSingle: "LEAD SINGLE", tipoMusica: "SOLO",
    opcaoChart: OPCOES_CHART[1].value, foco: "", referencia: null, participantes: [],
    letra: "", dataAntiga: "", capaUrl: "", mediaUrl: "" };
  expect(validarNovaMusica(f)).toBe("Selecione qual música existente essa opção se refere.");
  expect(exigeFoco(OPCOES_CHART[1].value)).toBe(false);
});

test("o payload leva o título já limpo e o nome completo", () => {
  const p = montarPayload({ artista: "Taylor Swift", titulo: "Taylor Swift - Anti-Hero",
    tipoSingle: "LEAD SINGLE", tipoMusica: "SOLO", opcaoChart: OPCOES_CHART[0].value,
    foco: "Global", referencia: null, participantes: ["", " Ed "], letra: " ",
    dataAntiga: "", capaUrl: "c", mediaUrl: "m" }, { nome: "Jogador", id: "7" });
  expect(p.nomeMusica).toBe("Anti-Hero");
  expect(p.tituloMusica).toBe("Taylor Swift - Anti-Hero");
  expect(p.participantes).toEqual(["Ed"]);
  expect(p.letra).toBe("");
  expect(p).not.toHaveProperty("dataLancamento");
});

test("material antigo manda a data; sem data, o campo nem vai", () => {
  const base = { artista: "T", titulo: "A", tipoSingle: "LEAD SINGLE", tipoMusica: "SOLO",
    opcaoChart: OPCOES_CHART[0].value, foco: "Global", referencia: null, participantes: [],
    letra: "", capaUrl: "", mediaUrl: "" };
  expect(montarPayload({ ...base, dataAntiga: "2020-01-02" }, { nome: "J", id: "1" }).dataLancamento).toBe("2020-01-02");
  expect(validarNovaMusica({ ...base, dataAntiga: "" })).toBeNull();
});

test("o resumo do duplo aviso traz os mesmos rótulos da tela de hoje", () => {
  const r = montarResumo({ artista: "Taylor Swift", titulo: "Anti-Hero", tipoSingle: "LEAD SINGLE",
    tipoMusica: "SOLO", opcaoChart: OPCOES_CHART[0].value, foco: "Global", referencia: null,
    participantes: ["Ed"], letra: "", dataAntiga: "", capaUrl: "", mediaUrl: "" });
  expect(r.map((i) => i.label)).toEqual(["Artista Responsável", "Título", "Tipo de Single",
    "Tipo de Música", "Objetivo no Chart", "Foco do lançamento", "Participantes"]);
  expect(r[1].valor).toBe("Taylor Swift - Anti-Hero");
});
```

- [ ] **Passo 2: rodar e ver falhar**

Roda: `bun test src/lib/gestao/novaMusica.test.ts`
Esperado: FALHA nos 5 testes novos; os 5 da Tarefa 1 continuam passando.

- [ ] **Passo 3: implementar as quatro funções**

As frases de erro, a ordem das validações, os rótulos do resumo e os campos do payload são
os de `handleSubmitMusica` e `publicarMusica` (`Gestao.tsx`, linhas 1004–1140). `foco` só é
exigido quando `opcaoChart === OPCOES_CHART[0].value`; `referencia` só quando não é.
`participantes` entra no payload já sem os vazios e sem espaço nas pontas.
`dataLancamento` só aparece quando `dataAntiga` tem valor — **mudança aprovada pelo dono em
15/12**: a data virou campo opcional do formulário, não mais um modo escolhido antes de
entrar, então ela não é mais obrigatória.

- [ ] **Passo 4: rodar e ver passar**

Roda: `bun test src/lib/gestao/novaMusica.test.ts`
Esperado: PASSA, 10 testes.

- [ ] **Passo 5: commitar**

```bash
git add src/lib/gestao/novaMusica.ts src/lib/gestao/novaMusica.test.ts
git commit -m "regras da nova música: validação, resumo do duplo aviso e payload"
```

---

### Tarefa 3: O desvio na rota e a casca da tela nova

**Arquivos:**
- Cria: `src/components/Gestao/beta/TelaNovaMusica.tsx`
- Modifica: `src/routes/empire-play.gestao.index.tsx`
- Modifica: `scripts/original-intocado.test.ts`
- Cria: `scripts/navegador/gestao-nova-musica.mjs`

**Interfaces:**
- Consome: nada das tarefas anteriores ainda.
- Produz: `TelaNovaMusica({ artistaInicial }: { artistaInicial?: string }): ReactNode`.

- [ ] **Passo 1: escrever o roteiro que falha**

`scripts/navegador/gestao-nova-musica.mjs`, no molde de
`scripts/navegador/prova-pecas-no-app.mjs` (mesma montagem de `abrirPagina`, mesmos dados
de `/api/user/me` com `artistName` e `associatedArtists`), nos dois temas:

- Beta em `/empire-play/gestao?tab=musica` mostra `[data-tela="nova-musica"]`.
- Versão anterior na mesma URL **não** mostra esse marcador (é a tela de hoje).
- Beta em `/empire-play/gestao?tab=video`, `?tab=album`, `/empire-play/gestao` e
  `?acao=editar` também **não** mostram (não são desta entrega).

- [ ] **Passo 2: rodar e ver falhar**

Roda: `node scripts/navegador/gestao-nova-musica.mjs`
Esperado: FALHA — o marcador não existe em lugar nenhum.

- [ ] **Passo 3: criar a casca da tela**

`TelaNovaMusica` com `data-tela="nova-musica"`: cabeçalho com o título "Nova música" e as
cinco seções vazias (`Secao` de `components/Lancamento/beta/PecasEditor.tsx`), com os
títulos "O lançamento", "No chart", "Quem participa", "Arquivos" e "Extras". Sem campo
ainda.

- [ ] **Passo 4: ligar o desvio na rota**

Em `src/routes/empire-play.gestao.index.tsx`, dentro de `EmpirePlayGestao`:
renderizar `<TelaNovaMusica artistaInicial={nome} />` quando `beta && tab === "musica" && !acao`;
em todo o resto, o `<Gestao …/>` de hoje com as mesmas props. O `useEffect` que tira o
`?acao=` da URL continua antes do desvio e não muda.

- [ ] **Passo 5: escrever a exceção na catraca**

Em `EXCECOES` de `scripts/original-intocado.test.ts`, entrada para
`src/routes/empire-play.gestao.index.tsx` dizendo: fase 8, aprovada pelo dono em 15/12; a
rota passou a escolher entre a tela nova do Beta e a `Gestao.tsx` de hoje; o ramo da versão
anterior renderiza o mesmo `<Gestao>` com as mesmas props, e o `anterior-igual` prova por
pixel que ela não mudou.

- [ ] **Passo 6: rodar e ver passar**

Roda: `node scripts/navegador/gestao-nova-musica.mjs`
Esperado: PASSA, 2 temas × 6 verificações.
Roda: `bun test scripts/original-intocado.test.ts`
Esperado: PASSA.

- [ ] **Passo 7: provar que a versão anterior não mudou**

Roda: `bash scripts/conferir-tv.sh` na parte do `anterior-igual` de `/empire-play/gestao`
(com `?tab=musica`, `?tab=video`, `?tab=album`), nas duas versões.
Esperado: **0 diferenças**. Uma esteira de cada vez; conferir com `pgrep -af`.

- [ ] **Passo 8: commitar**

```bash
git add src/components/Gestao/beta/TelaNovaMusica.tsx src/routes/empire-play.gestao.index.tsx scripts/original-intocado.test.ts scripts/navegador/gestao-nova-musica.mjs
git commit -m "nova música: o desvio por versão e a casca da tela"
```

---

### Tarefa 4: Seção "O lançamento"

**Arquivos:**
- Cria: `src/components/Gestao/beta/useNovaMusica.ts`
- Modifica: `src/components/Gestao/beta/TelaNovaMusica.tsx`
- Modifica: `scripts/navegador/gestao-nova-musica.mjs`

**Interfaces:**
- Consome: `TIPOS_SINGLE`, `TIPOS_MUSICA` da Tarefa 1.
- Produz: `useNovaMusica(artistaInicial?: string): EstadoNovaMusica`, com pelo menos
  `artista`, `setArtista`, `artistasDoJogador: string[]`, `titulo`, `setTitulo`,
  `tipoSingle`, `setTipoSingle`, `tipoMusica`, `setTipoMusica`, `dataAntiga`,
  `setDataAntiga`, `carregandoPerfil: boolean`.

- [ ] **Passo 1: acrescentar ao roteiro as verificações que falham**

Nos dois temas, em `/empire-play/gestao?tab=musica` no Beta:
- a linha "Artista responsável" mostra o artista do perfil;
- tocar em "Tipo de single" abre folha com as 12 opções e escolher "AVULSO" muda a linha;
- tocar em "Tipo de música" abre folha com 4 opções;
- o campo de título tem rótulo acessível e a ajuda "Certo:"/"Errado:" aparece;
- "Data real de lançamento" começa em "definir" e aceita uma data.

- [ ] **Passo 2: rodar e ver falhar**

Roda: `node scripts/navegador/gestao-nova-musica.mjs`
Esperado: FALHA nas verificações novas.

- [ ] **Passo 3: escrever `useNovaMusica.ts` (só a parte desta seção)**

Lê `/api/user/me` como a tela de hoje (`Gestao.tsx`, ~linha 785): `artistName` ou o
primeiro de `associatedArtists` vira o artista inicial, salvo quando `artistaInicial` veio
na URL.

- [ ] **Passo 4: desenhar a seção**

`Grupo` + `LinhaCampo` para artista, tipo de single, tipo de música e data; campo direto
(`CAMPO_EDITOR`) para o título, com o texto de ajuda de hoje, palavra por palavra. Cada
escolha abre uma `Folha` (`movimento="beta"`) com a lista; sem `associatedArtists`, a linha
do artista vira campo de texto com `aria-label="Artista responsável"`.

- [ ] **Passo 5: rodar e ver passar**

Roda: `node scripts/navegador/gestao-nova-musica.mjs`
Esperado: PASSA.

- [ ] **Passo 6: commitar**

```bash
git add src/components/Gestao/beta/ scripts/navegador/gestao-nova-musica.mjs
git commit -m "nova música: a seção O lançamento"
```

---

### Tarefa 5: Seção "No chart"

**Arquivos:**
- Modifica: `src/components/Gestao/beta/useNovaMusica.ts`, `TelaNovaMusica.tsx`,
  `scripts/navegador/gestao-nova-musica.mjs`

**Interfaces:**
- Consome: `OPCOES_CHART`, `acharDuplicata`, `exigeFoco` das Tarefas 1 e 2.
- Produz, no estado: `opcaoChart`, `setOpcaoChart`, `foco`, `setFoco`, `referencia`,
  `setReferencia`, `catalogo: ExistingTrack[]`, `erroCatalogo: boolean`, `duplicata`.

- [ ] **Passo 1: acrescentar ao roteiro as verificações que falham**

- os 3 cartões aparecem com os títulos de hoje e só um fica ativo;
- em "Lançamento novo" aparece "Foco do lançamento"; em "Substituir existente" some e
  aparece "Qual música você quer substituir?";
- digitar um título que já existe no catálogo do artista faz surgir o aviso de duplicata, e
  o botão "Na verdade, é pra substituir essa música" troca a opção e já deixa a música
  escolhida;
- **com `/api/empire-play/musicas` caindo** (`route.abort('connectionfailed')`), a busca diz
  que não deu para ler e oferece tentar de novo — e **não** diz "Nenhuma música encontrada".

- [ ] **Passo 2: rodar e ver falhar**

Roda: `node scripts/navegador/gestao-nova-musica.mjs`
Esperado: FALHA nas verificações novas.

- [ ] **Passo 3: carregar o catálogo no `useNovaMusica`**

`GET /api/empire-play/musicas`, mapeado como em `Gestao.tsx` (~linha 802) e filtrado pelos
artistas do jogador. A falha grava `erroCatalogo`, que a tela **desenha** — é a Regra 1 do
`unslop-detector`: estado de erro que ninguém desenha vira "você não tem nada".

- [ ] **Passo 4: desenhar a seção**

Os 3 cartões com ícone e texto de hoje; `FocoSelect` dentro de uma `Folha`; a busca da
música de referência numa `Folha` com campo de busca rotulado e `LoadErrorState` quando
`erroCatalogo`; o aviso de duplicata com o botão que troca para "Substituir".

- [ ] **Passo 5: rodar e ver passar**

Roda: `node scripts/navegador/gestao-nova-musica.mjs`
Esperado: PASSA.

- [ ] **Passo 6: commitar**

```bash
git add src/components/Gestao/beta/ scripts/navegador/gestao-nova-musica.mjs
git commit -m "nova música: a seção No chart, com o aviso de duplicata e a falha de leitura visível"
```

---

### Tarefa 6: Seções "Quem participa" e "Extras"

**Arquivos:**
- Modifica: `src/components/Gestao/beta/useNovaMusica.ts`, `TelaNovaMusica.tsx`,
  `scripts/navegador/gestao-nova-musica.mjs`

**Interfaces:**
- Produz, no estado: `participantes: string[]`, `trocarParticipante(i, v)`,
  `tirarParticipante(i)`, `porParticipante()`, `letra`, `setLetra`, `extra`, `setExtra`,
  `artistasConhecidos: string[]`.

- [ ] **Passo 1: acrescentar ao roteiro as verificações que falham**

- começa com 1 campo de participante, "Adicionar participante" chega a 5 e some depois;
- cada campo tem `aria-label` com o número ("Artista participante #2");
- a lixeira de cada participante tem nome acessível;
- a letra é uma área de texto rotulada e opcional.

- [ ] **Passo 2: rodar e ver falhar**

Roda: `node scripts/navegador/gestao-nova-musica.mjs`
Esperado: FALHA nas verificações novas.

- [ ] **Passo 3: implementar**

`ArtistaParticipanteInput` (do app original, importado sem alteração) com `extras` =
artistas do catálogo + do perfil, como em `Gestao.tsx` (~linha 528). Letra em `AREA_EDITOR`.
`ExtraMaterialEditor` com `folderType="materiaisMusica"` e
`contexto={\`${artista} ${titulo}\`.trim()}`, igual hoje.

- [ ] **Passo 4: rodar e ver passar**

Roda: `node scripts/navegador/gestao-nova-musica.mjs`
Esperado: PASSA.

- [ ] **Passo 5: commitar**

```bash
git add src/components/Gestao/beta/ scripts/navegador/gestao-nova-musica.mjs
git commit -m "nova música: participantes, letra e os botões do tópico"
```

---

### Tarefa 7: Seção "Arquivos", com porcentagem real

**Arquivos:**
- Modifica: `src/components/Gestao/beta/useNovaMusica.ts`, `TelaNovaMusica.tsx`,
  `scripts/navegador/gestao-nova-musica.mjs`

**Interfaces:**
- Consome: `enviarParaDrive`, `fatia` (`src/lib/envioComProgresso.ts`),
  `FaixaEnvio`, `type EnvioEmAndamento` (`src/components/Beta/FaixaEnvio.tsx`).
- Produz, no estado: `capa: File | null`, `previaCapa: string | null`, `porCapa(f)`,
  `mediaFile`, `porMedia(f)`, `linkMedia`, `setLinkMedia`, `envio: EnvioEmAndamento | null`,
  `subirArquivos(): Promise<{ capaUrl: string; mediaUrl: string } | null>`.

- [ ] **Passo 1: acrescentar ao roteiro as verificações que falham**

- escolher uma capa mostra a miniatura e o botão tem nome acessível;
- o campo de link tem rótulo e o placeholder de hoje, e aceita texto;
- escolher um áudio mostra o nome do arquivo, e o botão de tirar apaga isso;
- a seção "Arquivos" existe e **nada mais** diz "Em construção.".

**Ajuste feito na hora de construir (16/12).** O plano pedia aqui mais duas provas pelo
navegador — a `FaixaEnvio` com um número entre 1 e 99 durante um envio segurado pelo roteiro,
e "quando o upload falha, a tela avisa e não segue para a publicação". Nenhuma das duas é
verificável nesta tarefa: **quem dispara o envio é o botão Publicar, que só nasce na Tarefa
8**. Inventar um botão descartável só para o teste seria pior que adiar. Então:

- a regra crítica ("se um envio falhar, devolve erro e NÃO segue") passou a ser guardada por
  `bun test`, não pelo navegador: `subirArquivos` virou função de `src/lib/gestao/novaMusica.ts`
  que recebe o enviador por parâmetro, e os testes provam que a capa falhando nem chega a
  tentar o áudio;
- as duas provas de navegador (barra no meio do envio, aviso de falha, publicação travada)
  passaram para a **Tarefa 8**, onde o botão existe. Não foram descartadas.

- [ ] **Passo 2: rodar e ver falhar**

Roda: `node scripts/navegador/gestao-nova-musica.mjs`
Esperado: FALHA nas verificações novas.

- [ ] **Passo 3: implementar `subirArquivos`**

`enviarParaDrive(capa, "musica", { nome: \`CAPA_${artista}_${titulo}_${Date.now()}.jpg\`, aoAndar })`
e `enviarParaDrive(media, "musicaAudio", { nome: \`AUDIO_${artista}_${titulo}_${Date.now()}\`, aoAndar })`,
com `fatia` repartindo a barra entre os dois quando os dois existem. Devolve `null` quando
qualquer um volta com `url === null` — e quem chama **não publica**. Em "Substituir"/
"Vincular", sem arquivo novo, fica a capa/áudio da música referenciada, como hoje; o link
colado em `linkMedia` tem prioridade sobre o arquivo, como hoje.

- [ ] **Passo 4: rodar e ver passar**

Roda: `node scripts/navegador/gestao-nova-musica.mjs`
Esperado: PASSA.

- [ ] **Passo 5: commitar**

```bash
git add src/components/Gestao/beta/ scripts/navegador/gestao-nova-musica.mjs
git commit -m "nova música: capa e áudio com a porcentagem real do envio"
```

---

### Tarefa 8: Publicar — duplo aviso, envio e o que acontece depois

**Arquivos:**
- Modifica: `src/components/Gestao/beta/useNovaMusica.ts`, `TelaNovaMusica.tsx`,
  `scripts/navegador/gestao-nova-musica.mjs`

**Interfaces:**
- Consome: `validarNovaMusica`, `montarResumo`, `montarPayload` da Tarefa 2;
  `subirArquivos` da Tarefa 7.
- Produz, no estado: `enviando: boolean`, `erro: string | null`, `sucesso: string | null`,
  `resumo: { label: string; valor: string }[] | null`, `pedirConfirmacao()`, `publicar()`.

- [ ] **Passo 1: acrescentar ao roteiro as verificações que falham**

- *(vindas da Tarefa 7)* durante um envio de verdade (a resposta do upload segurada pelo
  roteiro) a `FaixaEnvio` aparece com um número entre 1 e 99, e a foto é tirada no meio, não
  depois; e **quando o upload falha**, a tela avisa e **não** manda o POST;
- Publicar com o título vazio mostra "Informe o Título da Música." e **não** abre o aviso;
- preenchido, Publicar abre a folha com o resumo (os 7 rótulos da Tarefa 2) e dois botões;
- confirmar manda **um** `POST /api/gestao/musica`, e o roteiro guarda o corpo e confere
  campo a campo contra este objeto, que é o que a tela de hoje manda para a mesma entrada:
  `{ opcaoChart: "a) Registrar essa música em chart", tituloMusica: "Artista Teste - Faixa Nova",
  nomeMusica: "Faixa Nova", artistaPrincipal: "Artista Teste", participantes: [], tipoSingle:
  "LEAD SINGLE", tipoMusica: "SOLO", capaUrl: "", mediaUrl: "", letra: "", musicaReferencia: "" }`
  (`nomeJogador` e `jogadorId` vêm do login e não entram na comparação);
- **dois toques seguidos em Publicar não mandam dois POST** (o botão fica desligado enquanto
  `enviando`);
- a resposta de erro do servidor aparece na tela; o sucesso limpa o formulário.

- [ ] **Passo 2: rodar e ver falhar**

Roda: `node scripts/navegador/gestao-nova-musica.mjs`
Esperado: FALHA nas verificações novas.

- [ ] **Passo 3: implementar**

`pedirConfirmacao` roda `validarNovaMusica` e, passando, abre a folha com `montarResumo`.
`publicar` faz `subirArquivos` → `POST /api/gestao/musica` com `montarPayload` → e, com o
`codigoUnico` da resposta, grava o material extra (`saveExtraMaterial`) e o foco
(`salvarFoco`), exatamente como `publicarMusica` faz hoje (`Gestao.tsx`, 1063–1174),
inclusive o aviso "Música registrada, mas o foco não foi salvo. Defina na edição." quando o
foco falha depois da música já criada.

- [ ] **Passo 4: rodar e ver passar**

Roda: `node scripts/navegador/gestao-nova-musica.mjs`
Esperado: PASSA.

- [ ] **Passo 5: commitar**

```bash
git add src/components/Gestao/beta/ scripts/navegador/gestao-nova-musica.mjs
git commit -m "nova música: publicar, com o duplo aviso e sem publicar duas vezes"
```

---

### Tarefa 9: Entrar nas auditorias, na esteira e na documentação

**Arquivos:**
- Modifica: `scripts/navegador/cenas-beta.mjs`, `scripts/conferir-tv.sh`,
  `docs/beta-fundacoes.md`, `docs/superpowers/proximos-passos.md`,
  `docs/superpowers/projetos/telas-antigas-no-beta.md`

- [ ] **Passo 1: cadastrar a cena**

Em `TELAS_NOVAS` (`scripts/navegador/cenas-beta.mjs`):
`{ nome: 'gestao-nova-musica', url: '/empire-play/gestao?tab=musica' }`. Só a URL cadastrada
é auditada — tela sem cena não é medida.

- [ ] **Passo 2: rodar as auditorias de contraste**

Roda, uma de cada vez: `node scripts/navegador/tv-beta-auditoria.mjs`,
`TEMA=claro node scripts/navegador/tv-beta-auditoria.mjs`,
`node scripts/navegador/contraste-nao-texto.mjs`, `node scripts/navegador/tema.mjs`.
Esperado: nenhuma falha NOVA. Falha na cena nova conserta-se agora, não vira pendência: a
regra é que a tela nasce nos dois temas.

- [ ] **Passo 3: conferir as outras catracas**

Roda: `bun scripts/cor-sem-token.ts --conferir` (a tela nova entra com 0; o número de
`Gestao.tsx` não muda), `bun test scripts/unslop-detector.test.ts` e
`bun run scripts/unslop-detector.ts` (0 campo sem rótulo e 0 botão sem nome nos arquivos
novos), `bun test scripts/rota-sem-cena.test.ts`.

- [ ] **Passo 4: pôr o roteiro na esteira**

Em `scripts/conferir-tv.sh`, uma etapa `"nova música no Beta (fase 8)"` que roda
`scripts/navegador/gestao-nova-musica.mjs`.

- [ ] **Passo 5: rodar a esteira inteira**

Roda: `bash scripts/catracas.sh` e `bash scripts/conferir-tv.sh` — uma de cada vez,
conferindo com `pgrep -af`.
Esperado: todas passam.

- [ ] **Passo 6: escrever o que mudou**

Em `docs/beta-fundacoes.md`, na tabela "Criar: destinos": que "Nova música" agora abre a
tela nova do Beta, e que vídeo/álbum/painel continuam na de hoje. Em
`telas-antigas-no-beta.md`, marcar a primeira linha como entregue. Em
`proximos-passos.md`, o estado da fase 8 e os aprendizados que esta entrega produziu.

- [ ] **Passo 7: commitar**

```bash
git add scripts/navegador/cenas-beta.mjs scripts/conferir-tv.sh docs/
git commit -m "nova música: cena nas auditorias, etapa na esteira e documentação"
```


---

## Achado da Tarefa 1, já decidido pelo dono (15/12)

**O aviso de duplicata não enxergava hífen contra espaço.** A normalização da tela de hoje
(`Gestao.tsx`, ~linha 633) apaga a pontuação em vez de trocá-la por espaço: "Anti-Hero"
digitado virava `antihero` e "Anti Hero" do catálogo virava `anti hero`; nenhum contém o
outro, então o aviso não aparecia — justamente no caso que ele foi criado para pegar.

**Decisão do dono:** *"o de duplicata poderia só retomar informando qual música existe, mas
não deveria ser impeditivo"*. Feito em `cb4980c2`: na tela nova a pontuação vira espaço, e
o aviso continua informativo, com o botão que oferece trocar para "Substituir". É a única
divergência proposital em relação à tela de hoje, e ela só faz o aviso APARECER mais. Dois
testes guardam isso: "hífen contra espaço casa" e "duplicata avisa, nunca impede de
publicar". `Gestao.tsx` não foi tocado — a versão anterior fica como está.
