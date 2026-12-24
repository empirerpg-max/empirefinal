# Abertura da cerimônia do Wrapped Empire 2026 — plano de implementação

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: use
> superpowers:subagent-driven-development ou superpowers:executing-plans para
> implementar tarefa por tarefa. Os passos usam caixas (`- [ ]`).

**Objetivo:** produzir `abertura.mp4`, 1920×1080, 465 quadros a 30 fps, com a
estrutura medida da referência e a mascote Fama.

**Arquitetura:** um projeto Remotion próprio em `video/`, com `package.json`
separado — o app não ganha dependência nenhuma, porque ele builda para
Cloudflare Workers e o peso do Remotion ali é risco sem retorno. As
composições importam os tokens e a fonte do app por caminho relativo, do mesmo
repositório. Os fundos continuam vindo do `scripts/wrapped/aurora.sh`.

**Tecnologias:** Remotion 4, React 19, Tailwind v4, ffmpeg, `bun test`.

**Spec:** `docs/superpowers/specs/2026-12-24-cerimonia-wrapped-design.md`

## Restrições globais

- 1920×1080, **30 fps**, 465 quadros (15,5s).
- Fonte **Geist Variable**, de `@fontsource-variable/geist` (já instalada).
- **Cor só por token** `--wrapped-*` de `src/styles.css`; nunca cor crua.
- **Sequências PNG, nunca os `.webm`** do pacote: nenhum tem canal alfa.
- A Fama em sequência **não passa de 752 px** de altura (ações) ou **251 px**
  (líquido); acima disso, só as peças de `pecas/` (1287×1880).
- O texto da chegada é **"Wrapped Empire 2026"**, nesta ordem.
- A Fama é **ela**.
- Nada escreve em `src/` do app: a abertura não altera a tela.

## Foco de revisão

Cinco modos de falha que o spec implica e que cada tarefa abaixo pinta com um
teste próprio:

1. **Um `.webm` entra no lugar da sequência PNG** e a Fama vira um retângulo
   preto sobre a aurora — só visível com a peça pronta (Tarefa 3).
2. **A fonte cai para a do sistema no render** e descaracteriza tudo sem
   quebrar nada (Tarefa 1).
3. **Uma faixa de quadros pedida excede a sequência** e o componente mostra o
   último quadro congelado, que parece travamento (Tarefa 3).
4. **A aurora não fecha o loop** e a emenda salta a cada volta (Tarefa 2).
5. **O nome do campeão ou a data estoura a coluna da direita** na chegada
   (Tarefa 5).

---

## Estrutura de arquivos

```
video/
  package.json            deps do Remotion, separadas do app
  remotion.config.ts      Chromium da nuvem + Tailwind v4
  src/
    index.ts              entrada
    Root.tsx              registra as composições
    estilo.css            importa a fonte e os tokens do app
    comum/Aurora.tsx      a aurora em loop, por família de cor
    comum/Fama.tsx        toca uma faixa de uma sequência PNG
    abertura/fases.ts     a tabela dos 465 quadros (dado puro)
    abertura/Abertura.tsx a composição
    abertura/Chegada.tsx  logo à esquerda, nome à direita
  publico/
    aurora-16x9.webp      gerado por scripts/wrapped/aurora.sh
    fama/<acao>/*.png     as sequências, copiadas do pacote
scripts/
  abertura-fases.test.ts  bun test, sobre fases.ts
  navegador/abertura-conferencia.mjs   legibilidade e corte
```

---

### Tarefa 1: o projeto de vídeo renderiza com a fonte e os tokens do app

É o risco que o spec manda provar antes de qualquer prazo: ninguém verificou
que Tailwind v4 e os tokens atravessam o empacotador do Remotion.

**Arquivos:**
- Criar: `video/package.json`, `video/remotion.config.ts`, `video/src/index.ts`,
  `video/src/Root.tsx`, `video/src/estilo.css`
- Criar: `video/src/Sonda.tsx` (composição de 1 quadro, descartada na Tarefa 6)

**Interfaces:**
- Produz: a composição `Sonda`, 1920×1080, 1 quadro, com a palavra "Empire" em
  Geist 200px sobre `bg-wrapped-palco`, cor `text-wrapped-coral`.

- [ ] **Passo 1: escrever a conferência que falha**

`scripts/abertura-render.test.ts`, com `bun test`: renderiza a composição
`Sonda` para PNG e afirma, lendo os pixels com ffmpeg:
```
o pixel do canto vale #0c0e14            (--wrapped-palco)
existe pixel #ed957f                     (--wrapped-coral)
a largura da palavra fica entre 520 e 700 px   (Geist a 200px; a fonte do
                                                sistema cai fora dessa faixa)
```

- [ ] **Passo 2: rodar e ver falhar** — `bun test scripts/abertura-render.test.ts`.
  Esperado: FALHA, a composição não existe.

- [ ] **Passo 3: criar o projeto.** `video/package.json` com `remotion`,
  `@remotion/cli`, `@remotion/tailwind-v4`, `react`, `react-dom` — **sem tocar
  no `package.json` do app**. `video/src/estilo.css` importa
  `@fontsource-variable/geist/wght.css` e `../../src/styles.css`.
  `remotion.config.ts` copia a detecção do Chromium de
  `/home/user/editarvideos/remotion/remotion.config.ts` e habilita o Tailwind.

- [ ] **Passo 4: rodar e ver passar.** Se a largura da palavra cair fora da
  faixa, a fonte não carregou: resolver antes de seguir, é o modo de falha 2.

- [ ] **Passo 5: commitar** `video/` e o teste.

**Plano B, se o Tailwind não atravessar.** Em vez de insistir, montar o projeto
no `editarvideos`, onde o Remotion já roda, e levar para lá só o que a abertura
precisa do app: os valores dos tokens `--wrapped-*` e o `.woff2` do Geist —
dados, não componentes. A abertura não usa `CartaWrapped` nem `ListaWrapped`,
então **nada diverge**: a anti-meta do direcionamento (identidade que escorrega
porque se copiou componente) só morde nos modelos de categoria, que importam
componentes de verdade. Esses continuam no `empirefinal` quando chegarem.
Decidir isto no fim da Tarefa 1, pelo que ela mostrar, e não antes.

---

### Tarefa 2: a aurora 1920×1080 em loop

**Arquivos:**
- Criar: `video/publico/aurora-16x9.webp` (gerado, não escrito à mão)
- Criar: `video/src/comum/Aurora.tsx`
- Modificar: `scripts/abertura-render.test.ts`

**Interfaces:**
- Produz: `<Aurora familia={FamiliaAcento} forca={number} />`, onde `forca` de
  0 a 1 multiplica a opacidade. Importa `FamiliaAcento` de
  `src/components/Wrapped/acentos.ts` e o giro de matiz de cada família de
  `src/components/Wrapped/Palco.tsx` — não redefinir os ângulos aqui.

- [ ] **Passo 1: gerar o fundo.**
  `GRAO=0 L=1920 A=1080 SEMENTE=2 scripts/wrapped/aurora.sh`, converter para
  WebP qualidade 84 em `video/publico/aurora-16x9.webp`.

- [ ] **Passo 2: escrever o teste do loop que falha.** Em
  `scripts/abertura-render.test.ts`: renderizar o primeiro e o último quadro de
  uma composição de 60 quadros com `<Aurora>`, e afirmar que a diferença média
  entre eles **não passa de 1,5× a diferença entre dois quadros vizinhos do
  meio**. É a mesma prova que a aurora do app já passou (emenda 1,51 contra par
  normal 1,25).

- [ ] **Passo 3: rodar e ver falhar.**

- [ ] **Passo 4: implementar `Aurora`.** A arte é uma imagem; o movimento vem de
  deslocar `background-position` em X ao longo da duração, voltando ao ponto de
  partida no último quadro. A família aplica `hue-rotate` com os ângulos de
  `Palco.tsx`.

- [ ] **Passo 5: rodar e ver passar. Commitar.**

---

### Tarefa 3: a Fama toca uma faixa de uma sequência PNG

**Arquivos:**
- Criar: `video/publico/fama/<acao>/` (PNG copiados do pacote enviado)
- Criar: `video/src/comum/Fama.tsx`
- Modificar: `scripts/abertura-render.test.ts`

**Interfaces:**
- Produz: `<Fama acao={Acao} de={number} ate={number} altura={number} />`, onde
  `Acao` é `"dormir" | "piscar" | "sorrir" | "susto" | "esticar" |
  "esticar-e-partir"`, `de`/`ate` são índices na sequência e `altura` é em
  pixels de tela.
- Produz: `ALTURA_MAXIMA: Record<Acao, number>` — 752 para as ações, 251 para
  as de líquido.

- [ ] **Passo 1: escrever os três testes que falham.**
```
1. transparência: um quadro com <Fama> sobre fundo #ff00ff tem pixel #ff00ff
   fora da silhueta.  (pega o .webm sem alfa — modo de falha 1)
2. faixa fora do alcance: <Fama acao="piscar" de={0} ate={99} /> — piscar tem
   39 quadros — lança erro, não congela no último.  (modo de falha 3)
3. tamanho: <Fama acao="esticar" altura={600} /> lança erro, porque
   ALTURA_MAXIMA["esticar"] é 251.  (o upscale que borra)
```

- [ ] **Passo 2: rodar e ver os três falharem.**

- [ ] **Passo 3: copiar as sequências** do pacote para `video/publico/fama/`,
  **só os PNG**, só as seis ações usadas pela abertura.

- [ ] **Passo 4: implementar `Fama`.** Usa `staticFile` e o índice derivado de
  `useCurrentFrame()`, interpolando de `de` a `ate` ao longo da duração da
  `<Sequence>` que o envolve. Valida `ate` contra o tamanho da sequência e
  `altura` contra `ALTURA_MAXIMA` — erro claro, não silêncio.

- [ ] **Passo 5: rodar e ver passar. Commitar.**

---

### Tarefa 4: a tabela das fases

Dado puro, testável sem renderizar nada — é o que torna a Tarefa 6 verificável.

**Arquivos:**
- Criar: `video/src/abertura/fases.ts`
- Criar: `scripts/abertura-fases.test.ts`

**Interfaces:**
- Produz: `FASES: Fase[]`, onde
  `Fase = { nome: string; de: number; ate: number; cortes: number[]; brilho: [number, number] }`.
  Os valores saem da tabela da §6.1 do spec, verbatim.
- Produz: `TOTAL = 465`.

- [ ] **Passo 1: escrever os testes que falham**, em `scripts/abertura-fases.test.ts`:
```
as fases cobrem 0..TOTAL sem buraco e sem sobreposição
TOTAL === 465  e  TOTAL / 30 === 15.5
a soma dos cortes de todas as fases é 29
todo corte cai dentro da sua fase
o brilho começa em 43 e a última fase termina em 173
a fase "metralhadora" tem 14 cortes, espaçados de exatamente 2 quadros
```

- [ ] **Passo 2: rodar e ver falhar.**

- [ ] **Passo 3: escrever `fases.ts`** com os números da §6.1.

- [ ] **Passo 4: rodar e ver passar. Commitar.**

---

### Tarefa 5: a chegada

**Arquivos:**
- Criar: `video/src/abertura/Chegada.tsx`
- Criar: `scripts/navegador/abertura-conferencia.mjs`

**Interfaces:**
- Consome: `<Fama>` da Tarefa 3.
- Produz: `<Chegada data={string} />` — a Fama à esquerda (~30% da largura), o
  nome e a data à direita (~60%, alinhados à esquerda).

- [ ] **Passo 1: escrever a conferência que falha.**
  `scripts/navegador/abertura-conferencia.mjs` abre a composição num Chromium a
  1920×1080 e afirma:
```
no DOM: nenhum elemento de texto tem scrollWidth > clientWidth
        (é onde "cortado" se mede; num quadro renderizado não dá)
no pixel: cada texto passa 4,5:1 contra o fundo encostado nas letras
        (a medição por vizinhança de scripts/navegador/wrapped-auditoria.mjs)
o texto é exatamente "Wrapped Empire 2026"
```
  E um **controle**: com `data` trocada por uma string de 80 caracteres, a
  conferência precisa **acusar**. Sem esse controle a checagem não vale —
  é o aprendizado de 24/12 registrado em `docs/superpowers/proximos-passos.md`.

- [ ] **Passo 2: rodar e ver falhar** (a composição não existe).

- [ ] **Passo 3: implementar `Chegada`.** Fundo: o violeta da marca clareado ao
  nível de brilho 173 — token novo `--wrapped-chegada`, **em
  `video/src/estilo.css`, não em `src/styles.css`**. A regra do `CLAUDE.md`
  (token com valor nos dois blocos de tema) existe porque o app tem modo claro
  e escuro; o vídeo renderiza num tema só e nenhuma tela usa essa cor, então
  pô-la no app seria sujar a folha de estilo de produção com uma cor que ela
  nunca aplica. Se algum dia uma tela precisar dela, aí ela sobe para o app,
  com os dois valores. A Fama é o último quadro de `piscar`, em repouso.

- [ ] **Passo 4: rodar a conferência e o controle.** A conferência passa; o
  controle acusa.

- [ ] **Passo 5: commitar.**

---

### Tarefa 6: a abertura inteira

**Arquivos:**
- Criar: `video/src/abertura/Abertura.tsx`
- Modificar: `video/src/Root.tsx` (registra `Abertura`, remove `Sonda`)
- Modificar: `scripts/abertura-render.test.ts`

**Interfaces:**
- Consome: `FASES` (4), `<Aurora>` (2), `<Fama>` (3), `<Chegada>` (5).

- [ ] **Passo 1: escrever a medição que falha.** Renderiza a peça inteira e
  mede o MP4 com ffmpeg, do mesmo jeito que a referência foi medida:
```
465 quadros, 1920x1080, 30 fps
a curva de brilho abre abaixo de 60 e as últimas 60 amostras ficam em 173 ± 12
os cortes detectados (scene > 0.25) caem, com tolerância de 2 quadros, nos
  quadros que FASES declara — nem mais, nem menos
nenhum corte entre os quadros 0 e 146   (o primeiro ato é contínuo)
nenhum corte depois do quadro 278       (a chegada é contínua)
```

- [ ] **Passo 2: rodar e ver falhar.**

- [ ] **Passo 3: implementar `Abertura`.** Uma `<Sequence>` por fase de `FASES`.
  Os cortes são trocas de família da `<Aurora>` nos quadros que a fase declara;
  a Fama corre contínua por baixo, sem corte — é o ponto que o spec insiste.
  O estouro do quadro 249 é um quadro branco, e é ele que cobre a passagem de
  partida para inteira.

- [ ] **Passo 4: rodar e ver passar.** Se aparecer corte entre 0 e 146, a
  transição de cenário foi resolvida com corte em vez de movimento — refazer,
  é o erro que o spec nomeia.

- [ ] **Passo 5: renderizar `saida/abertura.mp4` e olhar.** A medição não
  substitui ver.

- [ ] **Passo 6: commitar.**

---

### Tarefa 7: o roteiro e o registro

**Arquivos:**
- Criar: `video/roteiro.md`
- Modificar: `docs/superpowers/proximos-passos.md`

- [ ] **Passo 1: escrever `video/roteiro.md`** com uma linha por peça, na ordem
  de exibição, começando por `abertura`. As outras entram quando existirem.

- [ ] **Passo 2: anexar os aprendizados** da fase em "Aprendizados de processo".

- [ ] **Passo 3: commitar.**
