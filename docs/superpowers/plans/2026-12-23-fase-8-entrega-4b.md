# FASE 8, entrega 4b — Performance Award e Material antigo no Beta — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** no Beta, "Performance Award" e o editor de álbum legado viram telas novas, o item "Material antigo" do Criar passa a abrir o álbum com o interruptor ligado, e a edição de álbum legado para de poder perder faixa.

**Architecture:** o mesmo molde da entrega 4a: regras puras em `src/lib/gestao/*.ts` (sem React, com teste), estado em `use*.ts`, tela em `src/components/Gestao/beta/Tela*.tsx`, e a rota escolhendo entre tela nova (Beta) e componente de hoje (versão anterior). O servidor ganha um conserto dentro do endpoint que já existe: o plano de linhas sai numa função pura testada, e a gravação passa a ser "escreve antes de limpar", sob `withWriteLock`.

**Tech Stack:** React 19, TanStack Router, Tailwind v4 com tokens do projeto, `bun test`, Playwright (roteiros `scripts/navegador/*.mjs`), Cloudflare Workers no servidor.

**Spec:** `docs/superpowers/specs/2026-12-23-fase-8-entrega-4b-design.md`

## Global Constraints

- **Tela nova nasce nos dois temas.** Nenhuma cor crua (`text-white`, `bg-white/5`, `#fff`, `rgba(255,255,255,…)`, `style={{color:…}}`): só token (`text-foreground`, `text-texto-secundario`, `bg-superficie-1`, `bg-folha-2`, `border-linha`, `text-destaque`). `bun scripts/cor-sem-token.ts --conferir` não pode subir (hoje: 428).
- **Botão/pill/tab com texto:** `min-w-0` no item, padding horizontal real (nunca `px-0`), ícone `shrink-0`, texto `truncate`. Barra de abas nunca corta palavra: fileira rolável (`ScrollRow`), nunca `grid-cols-N`.
- **Voltar = tela anterior.** Toda camada por cima (folha, modal, player) usa `useHistoryOverlay`. Não misturar com `use-back-close.ts`.
- **EDIÇÃO CHARTS: o app só grava de A até Q**, e o Código único em BD nunca se escreve. Nada nesta entrega grava em EDIÇÃO CHARTS.
- **Número de linha não é identidade.** Nenhuma tela desta entrega manda número de linha ao servidor: Performance manda `awardId` + `artista`, o legado manda `id`.
- **O nome do artista mora no título.** Nenhum caminho desta entrega grava título de música/álbum/clipe; o legado grava `artista` em coluna própria (`Playlists_Albuns`!B).
- **Catraca `original-intocado`:** não tocar `src/components/EmpirePlay/*`. `src/lib/casca/criar.ts` já tem exceção escrita (decisão 4 da 4a) e muda de novo — o motivo em `scripts/original-intocado.test.ts` (`EXCECOES`) precisa cobrir também esta mudança, com motivo verdadeiro de mais de 20 caracteres.
- **Versão anterior idêntica:** `anterior-igual` sem nenhuma diferença.
- **Modo econômico:** commits pequenos a cada passo verificado; saída de roteiro vai inteira para arquivo, nunca `| tail`.
- **Toda asserção nova vem com mutação**, e a mutação é o entregável: o relatório traz o texto da FALHA que a asserção dá com o código quebrado de propósito.

## Review Focus

Cinco casos que o desenho implica e que nenhuma tarefa pegaria sozinha. Cada um já está preso à tarefa dona:

1. **Pendência que some entre ler e enviar** (outra aba enviou primeiro): o servidor responde 404 "Nenhuma inscrição pendente encontrada pra esse artista" e a tela precisa mostrar essa frase, não um erro genérico. → Tarefa 8, Passo 3 (roteiro `gestao-performance.mjs`, com o 404 simulado).
2. **Upload que responde `success` sem `fileUrl`**: não pode virar envio com link vazio (o servidor exigiria 400). → Tarefa 2, Passo 1.
3. **Faixas legadas com o mesmo título no mesmo álbum**: a conta de faixa sumida é por identidade local, não por título — duas faixas "Interlude" não podem se anular. → Tarefa 5, Passo 1.
4. **Álbum legado cuja leitura devolveu lista vazia ou falhou**: salvar fica bloqueado (sem a lista lida não há com o que comparar), em vez de mandar lista vazia e o servidor recusar com 400. → Tarefa 5, Passo 1.
5. **Jogador sem artista nenhum**: `pendentes` devolve `[]`, o item do Criar não aparece e, por endereço direto, a tela mostra o vazio, nunca o erro de leitura. → Tarefa 4, Passo 1.

---

## File Structure

| Arquivo | Responsabilidade |
|---|---|
| `backend/src/controllers/playlistsController.ts` (modificar) | `planejarRegravacaoFaixas` (nova, exportada) e `editarAlbumAntigoController` gravando antes de limpar, sob trava |
| `backend/src/controllers/albumLegadoRegravacao.test.ts` (criar) | teste da função pura do plano de linhas |
| `src/lib/gestao/performance.ts` (criar) | regras puras do Performance Award: validação, nome do arquivo, corpo do POST |
| `src/lib/gestao/performance.test.ts` (criar) | prova das regras e do corpo do POST, campo a campo contra o modal de hoje |
| `src/components/Gestao/beta/usePerformance.ts` (criar) | leitura das pendências, upload, envio, estados |
| `src/components/Gestao/beta/TelaPerformance.tsx` (criar) | a tela |
| `src/lib/casca/telaGestao.ts` (modificar) | `"performance"` em `ACOES_TELA_PROPRIA`, `TelaNova` e `telaNovaDoCaso` |
| `src/routes/empire-play.gestao.index.tsx` (modificar) | desenha `TelaPerformance`; repassa `materialAntigoInicial` |
| `src/lib/casca/criar.ts` (modificar) | `"antigo"` em `ACOES`; destino do item `antigo`; marca "só com pendência" no item `performance`; descrição nova |
| `src/components/Casca/FolhaCriar.tsx` (modificar) | esconde item marcado sem pendência |
| `src/lib/gestao/albumLegado.ts` (criar) | identidade local das faixas, faixas que sumiram, validação, corpo do POST |
| `src/lib/gestao/albumLegado.test.ts` (criar) | prova da guarda (a parte que não pode falhar) |
| `src/components/Gestao/beta/useAlbumLegado.ts` (criar) | leitura, uploads, salvar, excluir |
| `src/components/Gestao/beta/TelaAlbumLegado.tsx` (criar) | o editor e a folha de excluir |
| `src/routes/empire-play.gestao.album-antigo.tsx` (modificar) | escolhe por versão; o componente de hoje vira o ramo "anterior", sem uma linha mudada |
| `src/components/Gestao/beta/{TelaNovoAlbum,RegistrarAlbum}.tsx`, `useNovoAlbum.ts` (modificar) | `materialAntigoInicial` e reação ao carimbo do Criar, nos dois interruptores |
| `scripts/navegador/cenas-beta.mjs`, `dados-editor-2-3.mjs` (modificar) | 6 cenas novas e os dados simulados delas |
| `scripts/navegador/gestao-performance.mjs`, `gestao-album-legado.mjs` (criar) | roteiros próprios |
| `scripts/conferir-tv.sh`, `casca-beta.mjs`, `original-intocado.test.ts`, `docs/tutorial/tutorial-beta-test.md` (modificar) | esteira, expectativas do Criar, exceção escrita, tutorial |

---

## Task 1: Servidor — gravar antes de limpar, sob trava

**Files:**
- Modify: `backend/src/controllers/playlistsController.ts`
- Test: `backend/src/controllers/albumLegadoRegravacao.test.ts`

**Interfaces:**
- Consumes: `FaixaAntigaInput` (já existe no arquivo), `withWriteLock` de `../services/writeLockService`.
- Produces:
  ```ts
  export type PlanoRegravacao = {
    escrever: { linha: number; valores: string[] }[]; // linha 1-based, na ordem
    limpar: number[];                                  // linhas 1-based das faixas velhas
  };
  export function planejarRegravacaoFaixas(
    faixasRows: string[][],      // a aba inteira, linha 0 = cabeçalho
    albumId: string,
    faixas: FaixaAntigaInput[],
    artistaPadrao: string,
  ): PlanoRegravacao;
  ```

- [ ] **Step 1: Write the failing test**

```ts
// backend/src/controllers/albumLegadoRegravacao.test.ts
import { describe, expect, it } from "bun:test";
import { planejarRegravacaoFaixas } from "./playlistsController";

const cab = ["AlbumId", "Numero", "Titulo", "Artistas", "Duracao", "Url", "Letra"];
const linha = (id: string, titulo: string) => [id, "1", titulo, "Ana", "", "https://a", ""];
const nova = (titulo: string) => ({ numero: 1, titulo, artistas: "", duracao: "", drive_url: "https://b", letra: "" });

describe("planejarRegravacaoFaixas", () => {
  it("escreve DEPOIS da última linha com conteúdo, sem reusar as linhas do próprio álbum", () => {
    const rows = [cab, linha("ALB-1", "F1"), linha("ALB-1", "F2"), linha("ALB-9", "Outro")];
    const p = planejarRegravacaoFaixas(rows, "ALB-1", [nova("N1"), nova("N2")], "Ana");
    expect(p.escrever.map((e) => e.linha)).toEqual([5, 6]);
  });

  it("nenhuma linha escrita está na lista de limpar", () => {
    const rows = [cab, linha("ALB-1", "F1"), linha("ALB-1", "F2")];
    const p = planejarRegravacaoFaixas(rows, "ALB-1", [nova("N1")], "Ana");
    expect(p.escrever.some((e) => p.limpar.includes(e.linha))).toBe(false);
  });

  it("limpa exatamente as linhas velhas do álbum, e nenhuma outra", () => {
    const rows = [cab, linha("ALB-1", "F1"), linha("ALB-9", "Outro"), linha("ALB-1", "F2")];
    expect(planejarRegravacaoFaixas(rows, "ALB-1", [nova("N1")], "Ana").limpar).toEqual([2, 4]);
  });

  it("numera as faixas novas de 1 a n e completa o artista vazio com o padrão", () => {
    const p = planejarRegravacaoFaixas([cab], "ALB-1", [nova("N1"), nova("N2")], "Ana");
    expect(p.escrever.map((e) => [e.valores[1], e.valores[3]])).toEqual([["1", "Ana"], ["2", "Ana"]]);
  });

  it("álbum sem faixa nenhuma na aba: escreve na primeira linha livre e não limpa nada", () => {
    const p = planejarRegravacaoFaixas([cab, linha("ALB-9", "Outro")], "ALB-1", [nova("N1")], "Ana");
    expect(p).toEqual({ escrever: [{ linha: 3, valores: ["ALB-1", "1", "N1", "Ana", "", "https://b", ""] }], limpar: [] });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test backend/src/controllers/albumLegadoRegravacao.test.ts`
Expected: FAIL — `planejarRegravacaoFaixas` não existe.

- [ ] **Step 3: Implement `planejarRegravacaoFaixas` in `backend/src/controllers/playlistsController.ts`**

A última linha com conteúdo conta **inclusive** as linhas deste álbum (elas ainda não foram limpas quando a escrita acontece) — é a diferença para o cálculo de hoje, que as trata como em branco. Comparar id com `normalizeText`, como o resto do arquivo.

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test backend/src/controllers/albumLegadoRegravacao.test.ts`
Expected: PASS (5 testes).

- [ ] **Step 5: Prove the test can fail (mutação, entregável)**

Troque, só para medir, o cálculo da última linha para ignorar as linhas do próprio álbum (o jeito de hoje) e rode de novo. Registre no relatório o texto da FALHA (esperado: o 1º teste, `[5, 6]` virando `[2, 3]`, e o 2º acusando escrita dentro de `limpar`). Desfaça a mutação.

- [ ] **Step 6: Rewire `editarAlbumAntigoController` to write before clearing, under one lock**

O bloco inteiro — ler `Playlists_Faixas`, planejar, **escrever** as linhas novas e só então **limpar** as velhas — fica dentro de um `withWriteLock(\`playlists:${SHEET_FAIXAS}\`, …)`, como `criarAlbumAntigoController` já faz (trava aberta do cálculo até a última escrita). A escrita da linha do álbum (`B:H`) continua onde está. Nenhuma mudança no corpo do pedido nem na resposta.

- [ ] **Step 7: Run the backend tests**

Run: `bun test backend/src/controllers/`
Expected: PASS, sem regressão nos testes que já existiam.

- [ ] **Step 8: Commit**

```bash
git add backend/src/controllers/playlistsController.ts backend/src/controllers/albumLegadoRegravacao.test.ts
git commit -m "servidor: edição de álbum legado grava antes de limpar, sob trava"
```

---

## Task 2: Regras puras do Performance Award

**Files:**
- Create: `src/lib/gestao/performance.ts`
- Test: `src/lib/gestao/performance.test.ts`

**Interfaces:**
- Consumes: nada de tarefas anteriores.
- Produces:
  ```ts
  export type PendenciaPerformance = { awardId: string; premiacao: string; artista: string };
  export type FormularioPerformance = { pendencia: PendenciaPerformance | null; link: string; arquivo: File | null };
  export type CorpoPerformance = { awardId: string; artista: string; telegramId: string; link: string };

  export function validarPerformance(f: FormularioPerformance): string | null;
  export function nomeArquivoPerformance(artista: string, nomeOriginal: string, agora: number): string;
  export function montarCorpoPerformance(f: FormularioPerformance, telegramId: string, link: string): CorpoPerformance;
  ```

- [ ] **Step 1: Write the failing test**

```ts
// src/lib/gestao/performance.test.ts
import { describe, expect, it } from "bun:test";
import { montarCorpoPerformance, nomeArquivoPerformance, validarPerformance, type FormularioPerformance } from "./performance";

const p = { awardId: "VMA2026", premiacao: "VMA 2026", artista: "Ana Luz" };
const form = (extra: Partial<FormularioPerformance> = {}): FormularioPerformance => ({ pendencia: p, link: "", arquivo: null, ...extra });
const arquivo = () => new File(["v"], "minha performance.mp4", { type: "video/mp4" });

describe("validarPerformance", () => {
  it("sem artista escolhido: recusa", () => {
    expect(validarPerformance(form({ pendencia: null, link: "https://x" }))).toBe("Escolha o artista.");
  });
  it("sem link e sem arquivo: recusa com a mesma frase do modal de hoje", () => {
    expect(validarPerformance(form())).toBe("Cole um link ou envie um arquivo.");
  });
  it("com link: aceita", () => expect(validarPerformance(form({ link: " https://x " }))).toBeNull());
  it("com arquivo: aceita", () => expect(validarPerformance(form({ arquivo: arquivo() }))).toBeNull());
});

describe("nomeArquivoPerformance", () => {
  it("é PERFORMANCE_<artista>_<agora>_<nome>, como o modal de hoje", () => {
    expect(nomeArquivoPerformance("Ana Luz", "clipe.mp4", 1700)).toBe("PERFORMANCE_Ana Luz_1700_clipe.mp4");
  });
});

describe("montarCorpoPerformance", () => {
  it("manda exatamente awardId, artista, telegramId e link — nenhum número de linha", () => {
    const c = montarCorpoPerformance(form({ link: " https://x " }), "jogador-1", "https://x");
    expect(Object.keys(c).sort()).toEqual(["artista", "awardId", "link", "telegramId"]);
    expect(c).toEqual({ awardId: "VMA2026", artista: "Ana Luz", telegramId: "jogador-1", link: "https://x" });
  });
  it("o link vem do parâmetro (o do upload), não do campo digitado", () => {
    expect(montarCorpoPerformance(form({ arquivo: arquivo() }), "jogador-1", "https://drive/abc").link).toBe("https://drive/abc");
  });
  it("link vazio nunca vira corpo válido (upload que respondeu sem fileUrl)", () => {
    expect(() => montarCorpoPerformance(form({ arquivo: arquivo() }), "jogador-1", "")).toThrow();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test src/lib/gestao/performance.test.ts`
Expected: FAIL — módulo não existe.

- [ ] **Step 3: Implement the three functions in `src/lib/gestao/performance.ts`**

As frases de erro são as do modal de hoje (`PerformanceAwardModal.tsx`), copiadas, não reescritas. `montarCorpoPerformance` lança quando `link` chega vazio: é a guarda do caso 2 do Review Focus (upload que respondeu `success` sem `fileUrl`), e quem chama trata como erro de envio.

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test src/lib/gestao/performance.test.ts`
Expected: PASS (9 testes).

- [ ] **Step 5: Prove the tests can fail (mutação)**

Acrescente `linha: 0` ao corpo devolvido e rode: o teste "nenhum número de linha" tem de falhar. Registre o texto da FALHA e desfaça.

- [ ] **Step 6: Commit**

```bash
git add src/lib/gestao/performance.ts src/lib/gestao/performance.test.ts
git commit -m "regras puras do Performance Award"
```

---

## Task 3: Tela e rota do Performance Award

**Files:**
- Create: `src/components/Gestao/beta/usePerformance.ts`, `src/components/Gestao/beta/TelaPerformance.tsx`
- Modify: `src/lib/casca/telaGestao.ts`, `src/routes/empire-play.gestao.index.tsx`
- Test: `src/lib/casca/telaGestao.test.ts`

**Interfaces:**
- Consumes: Tarefa 2 (`validarPerformance`, `nomeArquivoPerformance`, `montarCorpoPerformance`, `PendenciaPerformance`).
- Produces:
  ```ts
  export type EstadoPerformance = {
    pendencias: PendenciaPerformance[]; carregando: boolean; erro: boolean; recarregar: () => void;
    escolhida: PendenciaPerformance | null; escolher: (p: PendenciaPerformance | null) => void;
    link: string; setLink: (v: string) => void; arquivo: File | null; setArquivo: (f: File | null) => void;
    enviando: boolean; erroEnvio: string | null; enviada: boolean; enviar: () => void;
  };
  export function usePerformance(): EstadoPerformance;
  export function TelaPerformance(): JSX.Element;
  ```

- [ ] **Step 1: Write the failing tests**

```ts
// src/lib/casca/telaGestao.test.ts — acrescentar
it("?acao=performance sem tab abre a tela nova do Beta", () => {
  expect(telaNovaDoCaso({ beta: true, acao: "performance" })).toBe("performance");
});
it("?acao=performance com tab: quem manda é a aba, como antes", () => {
  expect(telaNovaDoCaso({ beta: true, tab: "musica", acao: "performance" })).toBeNull();
});
it("performance tem tela própria: o ?acao= não sai da URL", () => {
  expect(acaoTemTelaPropria("performance")).toBe(true);
});
it("na versão anterior, ?acao=performance continua na Gestão de hoje", () => {
  expect(telaNovaDoCaso({ beta: false, acao: "performance" })).toBeNull();
});
```

O caso 1 do Review Focus ("pendência que some entre ler e enviar") é de tela, não de função pura: quem prova é o roteiro da Tarefa 8, com o servidor simulado respondendo 404. Aqui, o contrato que ele depende é só este: `erroEnvio` recebe a frase do servidor **sem traduzir**.

- [ ] **Step 2: Run tests to verify they fail**

Run: `bun test src/lib/casca/telaGestao.test.ts`
Expected: FAIL — `telaNovaDoCaso` devolve `null` para `performance`.

- [ ] **Step 3: Wire the route**

Em `src/lib/casca/telaGestao.ts`: `"performance"` entra em `ACOES_TELA_PROPRIA` e em `TelaNova`, e `telaNovaDoCaso` devolve `"performance"` quando `!a.tab && a.acao === "performance"`. Em `src/routes/empire-play.gestao.index.tsx`, `telaNova === "performance"` desenha `<TelaPerformance />`. A guarda que apaga o `?acao=` já cobre o caso (`!tab && acaoTemTelaPropria(acao)`): não mexer nela.

- [ ] **Step 4: Run tests to verify they pass**

Run: `bun test src/lib/casca/telaGestao.test.ts`
Expected: PASS.

- [ ] **Step 5: Implement `usePerformance` in `src/components/Gestao/beta/usePerformance.ts`**

Lê `api.listarPendenciasPerformance(jogadorId)` (jogador por `useJogador`), descartando o `linha` de cada item — o tipo `PendenciaPerformance` não tem esse campo. Uma pendência só já vem escolhida, como o modal de hoje. `enviar` faz, nesta ordem: upload (quando há arquivo) com `nomeArquivoPerformance` e `folderType: "performanceAward"`; `montarCorpoPerformance`; `api.enviarPerformance`. Erro do servidor vai cru para `erroEnvio` (é ele que diz "Nenhuma inscrição pendente…"), e o que foi digitado não se perde. `carregando` fica `false` quando a leitura termina, não enquanto o perfil carrega (o defeito corrigido em `useFaixaAlbum.ts`; `useNovaMusica.ts` ainda tem).

- [ ] **Step 6: Implement `TelaPerformance` in `src/components/Gestao/beta/TelaPerformance.tsx`**

Molde de `TelaFaixaAlbum.tsx`: `TituloTela`, `Secao`, `Grupo`, `LinhaCampo`, `ListaOpcoes`, `Mensagem`, `CAMPO_EDITOR`, `BOTAO_PRI`, `BOTAO_SEC`. Os sete estados da tabela 6.3 do desenho, cada um com seu texto. Campo de link e botão de arquivo com rótulo ligado (`htmlFor`), `accept="video/*"`, um desabilitando o outro, e alvos de 44 px. Sem folha de confirmação.

- [ ] **Step 7: Verify in the browser**

Run: `npm run dev` e abrir `/empire-play/gestao?acao=performance` no Beta; conferir os estados "sem pendência" e "com pendências" (pelo roteiro da Tarefa 8, se ele já existir).
Expected: a tela abre, recarregar reabre, e a URL mantém o `?acao=performance`.

- [ ] **Step 8: Commit**

```bash
git add src/lib/casca/telaGestao.ts src/lib/casca/telaGestao.test.ts src/routes/empire-play.gestao.index.tsx src/components/Gestao/beta/usePerformance.ts src/components/Gestao/beta/TelaPerformance.tsx
git commit -m "tela do Performance Award no Beta"
```

---

## Task 4: O item do Criar só com pendência

**Files:**
- Modify: `src/lib/casca/criar.ts`, `src/components/Casca/FolhaCriar.tsx`
- Test: `src/lib/casca/criar.test.ts` (criar se não existir)

**Interfaces:**
- Consumes: Tarefa 2 (`PendenciaPerformance`).
- Produces: `ItemCriar` ganha `soComPendencia?: "performance"`; `export function itensVisiveis(itens: readonly ItemCriar[], a: { admin: boolean; pendenciasPerformance: number | null }): ItemCriar[]`.

- [ ] **Step 1: Write the failing test**

```ts
// src/lib/casca/criar.test.ts
import { describe, expect, it } from "bun:test";
import { CRIAR_MAIS, itensVisiveis } from "./criar";

const ids = (a: { admin: boolean; pendenciasPerformance: number | null }) => itensVisiveis(CRIAR_MAIS, a).map((i) => i.id);

describe("itensVisiveis", () => {
  it("com pendência, o Performance Award aparece", () => {
    expect(ids({ admin: false, pendenciasPerformance: 1 })).toContain("performance");
  });
  it("sem pendência, não aparece", () => {
    expect(ids({ admin: false, pendenciasPerformance: 0 })).not.toContain("performance");
  });
  it("resposta ainda não chegou (null): não aparece — o tutorial promete 'quando houver um pendente'", () => {
    expect(ids({ admin: false, pendenciasPerformance: null })).not.toContain("performance");
  });
  it("jogador sem artista nenhum (0 pendências): não aparece, e os outros itens continuam", () => {
    const r = ids({ admin: false, pendenciasPerformance: 0 });
    expect(r).not.toContain("performance");
    expect(r).toContain("antigo");
  });
  it("item só-admin continua escondido para jogador", () => {
    expect(ids({ admin: false, pendenciasPerformance: 1 })).not.toContain("banners");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test src/lib/casca/criar.test.ts`
Expected: FAIL — `itensVisiveis` não existe.

- [ ] **Step 3: Implement `itensVisiveis` in `src/lib/casca/criar.ts` and mark the item**

O item `performance` ganha `soComPendencia: "performance"`. `itensVisiveis` aplica, na ordem, o filtro de `soAdmin` que `FolhaCriar` já faz e o de pendência.

- [ ] **Step 4: Use it in `src/components/Casca/FolhaCriar.tsx`**

A folha lê a contagem da **mesma chave de cache do Início** — `chaveInicio("performance", jogadorId)` com as opções `CATALOGO` (ver `src/hooks/useDadosInicio.ts:159`) — para não disparar consulta nova. Sem jogador, a consulta fica desligada e a contagem é `null`.

- [ ] **Step 5: Run tests to verify they pass**

Run: `bun test src/lib/casca/criar.test.ts`
Expected: PASS (5 testes).

- [ ] **Step 6: Prove the test can fail (mutação)**

Faça `itensVisiveis` tratar `null` como "mostrar" e rode: o 3º teste tem de falhar. Registre o texto da FALHA e desfaça.

- [ ] **Step 7: Commit**

```bash
git add src/lib/casca/criar.ts src/lib/casca/criar.test.ts src/components/Casca/FolhaCriar.tsx
git commit -m "Criar: Performance Award só aparece com pendência"
```

---

## Task 5: Regras puras do álbum legado — a guarda de faixa sumida

**Files:**
- Create: `src/lib/gestao/albumLegado.ts`
- Test: `src/lib/gestao/albumLegado.test.ts`

**Interfaces:**
- Consumes: nada de tarefas anteriores.
- Produces:
  ```ts
  export type FaixaLegada = { chave: string; numero: number; titulo: string; artistas: string; duracao: string; drive_url: string; letra: string };
  export type AlbumLegado = { id: string; artista: string; titulo: string; genero: string; data: string; descricao: string; capa_url: string; contracapa_url: string; faixas: FaixaLegada[] };

  export function lerAlbumLegado(bruto: unknown): AlbumLegado | null;      // dá `chave` a cada faixa lida
  export function faixaNova(): FaixaLegada;                                // `chave` nova, campos vazios
  export function faixasQueSumiram(lidas: readonly FaixaLegada[], agora: readonly FaixaLegada[]): FaixaLegada[];
  export function errosDoAlbumLegado(a: AlbumLegado): Record<string, string>; // chave da faixa → erro
  export function podeSalvar(a: { lido: AlbumLegado | null; erros: Record<string, string> }): boolean;
  export function montarCorpoLegado(a: AlbumLegado, tgId: string): Record<string, unknown>;
  ```

- [ ] **Step 1: Write the failing test**

```ts
// src/lib/gestao/albumLegado.test.ts
import { describe, expect, it } from "bun:test";
import { errosDoAlbumLegado, faixaNova, faixasQueSumiram, lerAlbumLegado, montarCorpoLegado, podeSalvar, type AlbumLegado, type FaixaLegada } from "./albumLegado";

const cru = (faixas: { titulo: string; drive_url: string }[]) => ({
  id: "ALB-1", artista: "Ana", titulo: "Demos", genero: "Pop", data: "2010-05-01",
  descricao: "", capa_url: "", contracapa_url: "",
  faixas: faixas.map((f, i) => ({ numero: i + 1, titulo: f.titulo, artistas: "Ana", duracao: "", drive_url: f.drive_url, letra: "" })),
});
const album = (faixas: FaixaLegada[]): AlbumLegado => ({ ...lerAlbumLegado(cru([]))!, faixas });

describe("lerAlbumLegado", () => {
  it("dá uma chave própria a cada faixa lida, e chaves diferentes para títulos iguais", () => {
    const a = lerAlbumLegado(cru([{ titulo: "Interlude", drive_url: "https://a" }, { titulo: "Interlude", drive_url: "https://b" }]))!;
    expect(new Set(a.faixas.map((f) => f.chave)).size).toBe(2);
  });
  it("resposta sem álbum: null", () => expect(lerAlbumLegado(null)).toBeNull());
});

describe("faixasQueSumiram", () => {
  it("tirar uma faixa: acusa ela, pelo título", () => {
    const lidas = lerAlbumLegado(cru([{ titulo: "F1", drive_url: "https://a" }, { titulo: "F2", drive_url: "https://b" }]))!.faixas;
    expect(faixasQueSumiram(lidas, [lidas[0]]).map((f) => f.titulo)).toEqual(["F2"]);
  });
  it("tirar uma e acrescentar outra (total igual): continua acusando a que saiu", () => {
    const lidas = lerAlbumLegado(cru([{ titulo: "F1", drive_url: "https://a" }, { titulo: "F2", drive_url: "https://b" }]))!.faixas;
    expect(faixasQueSumiram(lidas, [lidas[0], faixaNova()]).map((f) => f.titulo)).toEqual(["F2"]);
  });
  it("duas faixas de título igual: tirar UMA acusa uma só", () => {
    const lidas = lerAlbumLegado(cru([{ titulo: "Interlude", drive_url: "https://a" }, { titulo: "Interlude", drive_url: "https://b" }]))!.faixas;
    expect(faixasQueSumiram(lidas, [lidas[1]])).toHaveLength(1);
  });
  it("só reordenar ou renomear: não acusa nada", () => {
    const lidas = lerAlbumLegado(cru([{ titulo: "F1", drive_url: "https://a" }, { titulo: "F2", drive_url: "https://b" }]))!.faixas;
    expect(faixasQueSumiram(lidas, [{ ...lidas[1], titulo: "outro nome" }, lidas[0]])).toEqual([]);
  });
});

describe("errosDoAlbumLegado e podeSalvar", () => {
  it("faixa sem título ou sem link vira erro de campo, nunca sumiço silencioso", () => {
    const [a, b] = lerAlbumLegado(cru([{ titulo: "", drive_url: "https://a" }, { titulo: "F2", drive_url: "" }]))!.faixas;
    expect(Object.keys(errosDoAlbumLegado(album([a, b])))).toEqual([a.chave, b.chave]);
  });
  it("leitura que falhou (lido null): não deixa salvar", () => {
    expect(podeSalvar({ lido: null, erros: {} })).toBe(false);
  });
  it("com erro de campo: não deixa salvar", () => {
    const a = lerAlbumLegado(cru([{ titulo: "", drive_url: "" }]))!;
    expect(podeSalvar({ lido: a, erros: errosDoAlbumLegado(a) })).toBe(false);
  });
});

describe("montarCorpoLegado", () => {
  it("manda id e tgId, renumera as faixas de 1 a n e NÃO manda a chave local", () => {
    const lidas = lerAlbumLegado(cru([{ titulo: "F1", drive_url: "https://a" }, { titulo: "F2", drive_url: "https://b" }]))!;
    const c = montarCorpoLegado({ ...lidas, faixas: [lidas.faixas[1], lidas.faixas[0]] }, "jogador-1") as any;
    expect(c.id).toBe("ALB-1");
    expect(c.tgId).toBe("jogador-1");
    expect(c.faixas.map((f: any) => [f.numero, f.titulo])).toEqual([[1, "F2"], [2, "F1"]]);
    expect(JSON.stringify(c)).not.toContain("chave");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test src/lib/gestao/albumLegado.test.ts`
Expected: FAIL — módulo não existe.

- [ ] **Step 3: Implement the functions in `src/lib/gestao/albumLegado.ts`**

A `chave` é identidade **local**, nunca vai no POST: serve só para casar faixa lida com faixa na tela depois de reordenar, renomear e trocar o áudio. `faixasQueSumiram` compara conjuntos de `chave` (por isso título repetido não se anula).

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test src/lib/gestao/albumLegado.test.ts`
Expected: PASS (11 testes).

- [ ] **Step 5: Prove the tests can fail (mutação, entregável)**

Troque `faixasQueSumiram` para comparar por **contagem** (o que o desenho dizia antes da correção do revisor) e rode: "tirar uma e acrescentar outra" tem de falhar. Depois troque para comparar por **título** e rode: "duas faixas de título igual" tem de falhar. Registre os dois textos de FALHA e desfaça.

- [ ] **Step 6: Commit**

```bash
git add src/lib/gestao/albumLegado.ts src/lib/gestao/albumLegado.test.ts
git commit -m "regras puras do álbum legado, com a guarda de faixa sumida"
```

---

## Task 6: Tela do editor de álbum legado, e a rota por versão

**Files:**
- Create: `src/components/Gestao/beta/useAlbumLegado.ts`, `src/components/Gestao/beta/TelaAlbumLegado.tsx`
- Modify: `src/routes/empire-play.gestao.album-antigo.tsx`

**Interfaces:**
- Consumes: Tarefa 5 (todas as funções puras).
- Produces:
  ```ts
  export type EstadoAlbumLegado = {
    lido: AlbumLegado | null; atual: AlbumLegado | null; carregando: boolean; erro: boolean; recarregar: () => void;
    mudar: (p: Partial<AlbumLegado>) => void; mudarFaixa: (chave: string, p: Partial<FaixaLegada>) => void;
    acrescentar: () => void; remover: (chave: string) => void; mover: (chave: string, dir: -1 | 1) => void;
    subirCapa: (f: File) => void; subirAudio: (chave: string, f: File) => void; subindo: string | null;
    erros: Record<string, string>; podeSalvar: boolean; sumiram: FaixaLegada[];
    salvando: boolean; erroSalvar: string | null; pedirSalvar: () => void; confirmarSalvar: () => void;
    excluindo: boolean; pedirExcluir: () => void; confirmarExcluir: () => void;
  };
  export function useAlbumLegado(id: string): EstadoAlbumLegado;
  export function TelaAlbumLegado({ id }: { id: string }): JSX.Element;
  ```

- [ ] **Step 1: Split the route by version**

Em `src/routes/empire-play.gestao.album-antigo.tsx`, o componente de hoje vira uma função com **outro nome** (`AlbumAntigoAnterior`), sem uma linha do corpo mudada, e o componente da rota passa a escolher: `useBeta().estado.versao === "beta"` com `?id=` → `<TelaAlbumLegado id={id} />`; sem `?id=` no Beta → `navigate({ to: "/meus-lancamentos", search: { aba: "albuns" }, replace: true })`; versão anterior → `<AlbumAntigoAnterior />`.

- [ ] **Step 2: Verify the previous version is untouched**

Run: `git diff -- src/routes/empire-play.gestao.album-antigo.tsx` e conferir que, fora do invólucro novo e da renomeação, nenhuma linha do componente antigo mudou.
Expected: só o invólucro aparece no diff.

- [ ] **Step 3: Implement `useAlbumLegado` in `src/components/Gestao/beta/useAlbumLegado.ts`**

Lê `api.getAlbumAntigo(id)` por `lerAlbumLegado`, e guarda **o lido** separado **do atual** (é o lido que a guarda compara). Uploads pelo mesmo caminho de hoje: `/api/gestao/upload` por FormData com retrocesso para Base64, `folderType: "album"` na capa e `"playlistTracks"` no áudio. `pedirSalvar` só confirma quando `sumiram.length > 0`; senão salva direto. Salvar usa `montarCorpoLegado` + `api.editarAlbumAntigo`; excluir usa `api.deletarAlbumAntigo(id, tgId)`. Depois de salvar ou excluir, vai para `/meus-lancamentos?aba=albuns`.

- [ ] **Step 4: Implement `TelaAlbumLegado` in `src/components/Gestao/beta/TelaAlbumLegado.tsx`**

Peças de `PecasEditor` e `Folha`, no desenho da seção 7.4. Duas camadas, as duas com `useHistoryOverlay`: a folha de **excluir** (com o título do álbum escrito nela) e a folha de **faixa que vai sair** (quantas e quais, por título). Faixa com erro mostra a mensagem no campo. **Sem** caixa de "quantidade de faixas". Letra por faixa num campo que abre e fecha. Alvos de 44 px em ✕, 🗑, ▲▼ e botões; cada ícone sozinho com `aria-label`.

- [ ] **Step 5: Verify in the browser**

Run: `npm run dev`, abrir `/empire-play/gestao/album-antigo?id=<um dos 27>` no Beta e, sem salvar, conferir: carrega os campos e as faixas; tirar uma faixa e tentar salvar abre a folha dizendo qual; voltar fecha só a folha.
Expected: os três comportamentos, nos dois temas.

- [ ] **Step 6: Commit**

```bash
git add src/routes/empire-play.gestao.album-antigo.tsx src/components/Gestao/beta/useAlbumLegado.ts src/components/Gestao/beta/TelaAlbumLegado.tsx
git commit -m "editor de álbum legado no Beta, com a rota escolhendo por versão"
```

---

## Task 7: Criar › Material antigo abre o álbum com o interruptor ligado

**Files:**
- Modify: `src/lib/casca/criar.ts`, `src/routes/empire-play.gestao.index.tsx`, `src/components/Gestao/beta/TelaNovoAlbum.tsx`, `src/components/Gestao/beta/RegistrarAlbum.tsx`, `src/components/Gestao/beta/useNovoAlbum.ts`
- Test: `src/lib/casca/criar.test.ts`, `src/lib/casca/telaGestao.test.ts`

**Interfaces:**
- Consumes: Tarefa 4 (`itensVisiveis` e o arquivo de teste de `criar.ts`).
- Produces: `RegistrarAlbum` passa a aceitar `materialAntigoInicial?: boolean` e `carimbo?: number`; `useNovoAlbum(artistaInicial, retroativoInicial, ativo, materialAntigoInicial, carimbo)`.

- [ ] **Step 1: Write the failing tests**

```ts
// src/lib/casca/criar.test.ts — acrescentar
it("Material antigo abre o álbum com o interruptor ligado, não a rota do legado", () => {
  const item = CRIAR_MAIS.find((i) => i.id === "antigo")!;
  expect(item.destino).toEqual({ tipo: "rota", to: "/empire-play/gestao", search: { tab: "album", acao: "antigo" } });
  expect(item.descricao).toContain("charts");
});
it("'antigo' é ação válida da Gestão", () => expect(lerAcaoGestao("antigo")).toBe("antigo"));

// src/lib/casca/telaGestao.test.ts — acrescentar
it("?tab=album&acao=antigo é a tela nova do álbum", () => {
  expect(telaNovaDoCaso({ beta: true, tab: "album", acao: "antigo" })).toBe("album");
});
```

E, para o defeito dos interruptores, um teste da regra pura que decide o estado:

```ts
// src/lib/gestao/novoAlbum.test.ts — acrescentar
import { interruptorDoCarimbo } from "./novoAlbum";
it("carimbo novo com acao=antigo liga o Material antigo sem apagar o resto", () => {
  expect(interruptorDoCarimbo({ acao: "antigo", carimbo: 2, carimboVisto: 1 })).toEqual({ materialAntigo: true });
});
it("carimbo novo com acao=retroativo liga o Retroativo", () => {
  expect(interruptorDoCarimbo({ acao: "retroativo", carimbo: 2, carimboVisto: 1 })).toEqual({ retroativo: true });
});
it("mesmo carimbo: não mexe em interruptor nenhum", () => {
  expect(interruptorDoCarimbo({ acao: "antigo", carimbo: 1, carimboVisto: 1 })).toBeNull();
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `bun test src/lib/casca/criar.test.ts src/lib/casca/telaGestao.test.ts src/lib/gestao/novoAlbum.test.ts`
Expected: FAIL nos três arquivos.

- [ ] **Step 3: Implement**

`ACOES` em `criar.ts` ganha `"antigo"`; o item `antigo` passa a `rota(GESTAO, { tab: "album", acao: "antigo" })` com `descricao` dizendo que entra nos charts na semana da data real. `interruptorDoCarimbo` em `src/lib/gestao/novoAlbum.ts`. A rota repassa `materialAntigoInicial={acao === "antigo"}` e o `carimbo` que ela já lê (`useCarimboCriar`) até `useNovoAlbum`, que liga o interruptor quando o carimbo muda — **sem** tocar nos outros campos do formulário.

- [ ] **Step 4: Run tests to verify they pass**

Run: `bun test src/lib/casca/criar.test.ts src/lib/casca/telaGestao.test.ts src/lib/gestao/novoAlbum.test.ts`
Expected: PASS.

- [ ] **Step 5: Verify the bug that started this**

Run: `npm run dev`; no Beta, abrir `/empire-play/gestao?tab=album` e, **com a tela já aberta**, tocar em Criar › Material antigo; repetir com Criar › Novo álbum › Retroativo.
Expected: o interruptor liga nas duas, e o que estava digitado continua lá.

- [ ] **Step 6: Commit**

```bash
git add src/lib/casca/criar.ts src/lib/casca/criar.test.ts src/lib/casca/telaGestao.test.ts src/lib/gestao/novoAlbum.ts src/lib/gestao/novoAlbum.test.ts src/routes/empire-play.gestao.index.tsx src/components/Gestao/beta/TelaNovoAlbum.tsx src/components/Gestao/beta/RegistrarAlbum.tsx src/components/Gestao/beta/useNovoAlbum.ts
git commit -m "Criar: Material antigo abre o álbum com o interruptor ligado (e conserta o Retroativo)"
```

---

## Task 8: Cenas, roteiros e esteira

**Files:**
- Create: `scripts/navegador/gestao-performance.mjs`, `scripts/navegador/gestao-album-legado.mjs`
- Modify: `scripts/navegador/cenas-beta.mjs`, `scripts/navegador/dados-editor-2-3.mjs`, `scripts/conferir-tv.sh`

**Interfaces:**
- Consumes: Tarefas 3, 6 e 7 (as telas e os endereços).
- Produces: as cenas `gestao-performance`, `gestao-performance-escolhida`, `gestao-performance-vazio`, `gestao-album-legado`, `gestao-album-legado-excluir`, `gestao-album-legado-sumiu`; chaves `'performance'` e `'album-legado'` em `dadosDaCena`.

- [ ] **Step 1: Add the mock data**

Em `scripts/navegador/dados-editor-2-3.mjs`, acrescentar as rotas simuladas: `/api/premiacoes/performance/pendentes` (duas pendências, e uma variante vazia), `/api/premiacoes/performance/enviar`, `/api/albuns-antigos/:id` (um álbum com 4 faixas, uma delas com título repetido), `/api/playlists/albuns/editar`, `/api/playlists/albuns/deletar` e `/api/gestao/upload`, todas gravando o pedido em `capt` como as que já existem.

- [ ] **Step 2: Declare the six scenes**

Em `scripts/navegador/cenas-beta.mjs`, no padrão das cenas da 4a (`{ nome, url, dados, abrirFolha }`), e `dadosDaCena` passa a resolver `'performance'` e `'album-legado'`.

- [ ] **Step 3: Write the roteiros**

Molde de `scripts/navegador/gestao-faixa-album.mjs`. O que cada um tem de provar, no mínimo:

`gestao-performance.mjs` — a tela certa pela **marca da tela** (nunca por texto que também esteja na barra lateral; foi o furo do `casca-beta` na 4a); os sete estados; link e arquivo se desabilitando; o corpo do POST campo a campo contra `PerformanceAwardModal.tsx`, **sem número de linha**; a frase do servidor aparecendo crua quando a pendência some (404); e a URL mantendo `?acao=performance` depois de recarregar.

`gestao-album-legado.mjs` — a tela carregada; tirar uma faixa e tentar salvar abrindo a folha com **quantas e quais**; tirar uma e acrescentar outra (total igual) **também** abrindo a folha; faixa sem link recusada no campo, e o POST **não** saindo; o excluir confirmando na folha; voltar fechando só a folha; e, sem `?id=`, o Beta indo para `/meus-lancamentos`.

- [ ] **Step 4: Run both roteiros, output to file**

Run: `node scripts/navegador/gestao-performance.mjs > /tmp/perf.txt 2>&1; node scripts/navegador/gestao-album-legado.mjs > /tmp/legado.txt 2>&1` e ler os arquivos inteiros.
Expected: 0 falha nos dois, nos dois temas.

- [ ] **Step 5: Prove every new assertion can fail (mutação, entregável)**

Para cada asserção nova, quebre de propósito o código que ela mede, rode o roteiro e registre o texto da FALHA. Asserção que "passa" com o código quebrado é defeito da prova, não do app — conserte a prova.

- [ ] **Step 6: Run the audits over the new scenes**

Run: `node scripts/navegador/tv-beta-auditoria.mjs > /tmp/aud.txt 2>&1; node scripts/navegador/contraste-nao-texto.mjs > /tmp/nao-texto.txt 2>&1`
Expected: 0 falha nas cenas novas, nos dois temas, e **nenhuma cena nova no `semMedir`** do resumo (cena não medida não reprova sozinha).

- [ ] **Step 7: Add the two steps to the esteira**

Em `scripts/conferir-tv.sh`, duas `etapa` novas, ao lado da etapa da faixa de álbum.

- [ ] **Step 8: Commit**

```bash
git add scripts/navegador/gestao-performance.mjs scripts/navegador/gestao-album-legado.mjs scripts/navegador/cenas-beta.mjs scripts/navegador/dados-editor-2-3.mjs scripts/conferir-tv.sh
git commit -m "provas das duas telas novas: 6 cenas, 2 roteiros e as etapas da esteira"
```

---

## Task 9: Catracas, tutorial e fechamento

**Files:**
- Modify: `scripts/original-intocado.test.ts`, `scripts/navegador/casca-beta.mjs`, `docs/tutorial/tutorial-beta-test.md`, `docs/superpowers/projetos/telas-antigas-no-beta.md`, `docs/superpowers/proximos-passos.md`

- [ ] **Step 1: Update the written exception and the Criar expectations**

Em `scripts/original-intocado.test.ts`, o motivo da exceção de `src/lib/casca/criar.ts` passa a cobrir também esta mudança (destino do item `antigo` e a marca de pendência do `performance`) — motivo verdadeiro, não vago. Em `scripts/navegador/casca-beta.mjs`, as expectativas dos itens `antigo` (destino novo) e `performance` (tela própria, `mantemAcao: true`, e some sem pendência).

- [ ] **Step 2: Update the tutorial**

`docs/tutorial/tutorial-beta-test.md:152`: "Material antigo" passa a dizer também que o álbum entra nos charts na semana da data real.

- [ ] **Step 3: Merge the main and check every POST field by field**

Run: `git fetch origin main && git merge --no-edit origin/main`, depois conferir o corpo de cada POST desta entrega campo a campo contra o modal/tela de hoje.
Expected: nenhum campo novo exigido pelo servidor fora do corpo (foi o que quase derrubou a 4a: o git junta sem conflito e nada publica).

- [ ] **Step 4: Run every ratchet and the suite**

Run: `bash scripts/catracas.sh > /tmp/catracas.txt 2>&1; bun test > /tmp/testes.txt 2>&1; bun scripts/cor-sem-token.ts --conferir`
Expected: `cor-sem-token` não sobe de 428; as falhas que restarem são as herdadas do main (comparar nome a nome, como a 4a fez) — **quem relatar um número que mudou confere a causa**.

- [ ] **Step 5: Prove the previous version is identical**

Run: `node scripts/navegador/anterior-igual.mjs` em `/empire-play/gestao?acao=performance` e `/empire-play/gestao/album-antigo?id=…`, 390 e 1300 px, jogador e admin, contra o main.
Expected: 0 diferença.

- [ ] **Step 6: Write the closing**

A seção "Entrega 4b" em `docs/superpowers/projetos/telas-antigas-no-beta.md` (números medidos, divergências, pendências, decisões tomadas sem perguntar e o que custa se estiverem erradas) e a linha da fase 8 em `docs/superpowers/proximos-passos.md`, com os aprendizados de processo desta rodada.

- [ ] **Step 7: Commit**

```bash
git add scripts/original-intocado.test.ts scripts/navegador/casca-beta.mjs docs/tutorial/tutorial-beta-test.md docs/superpowers/projetos/telas-antigas-no-beta.md docs/superpowers/proximos-passos.md
git commit -m "fase 8: fechamento da entrega 4b"
```

---

## Ordem e dependências

Tarefa 1 é independente (servidor). Tarefas 2→3→4 são a corrente do Performance Award; 5→6 a do álbum legado; 7 depende de 4 (mesmo arquivo de teste). Tarefa 8 depende de 3, 6 e 7. Tarefa 9 fecha. 1, 2 e 5 podem andar em paralelo.

**Nada vai para o main sem o OK do dono, e nenhum PR sem pedido.**
