# Modo claro (fase 5) — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O jogador do Beta escolhe entre tema escuro (o de hoje) e tema claro, e o app inteiro obedece, sem mudar um pixel do escuro nem da versão anterior.

**Architecture:** Três camadas independentes. (1) A paleta: `.tema-claro` no `styles.css` ganha a paleta B e os tokens de base que faltam. (2) A aplicação: uma chave de aparelho lida por um script inline no `<head>` (antes da primeira pintura) põe/tira `tema-claro` e `dark` no `<html>` e no `<body>`; um hook mantém isso em dia quando o jogador troca de tema ou de versão. (3) A migração: um substituidor automático troca classe de cor crua por token, com a regra "um token por valor escuro existente, valor claro compartilhado", provado por igualdade de pixel no escuro e por duas auditorias de contraste no claro.

**Tech Stack:** React 19 + TanStack Router (`ssr: false`), Tailwind v4 (`@theme inline`), bun test, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-14-modo-claro-design.md`

## Global Constraints

- **A versão anterior fica idêntica**, byte e pixel (`scripts/navegador/anterior-igual.mjs`). Ela nunca recebe `tema-claro`.
- **Nenhum pixel do escuro muda.** É anti-objetivo da fase. Toda substituição de classe por token usa um token cujo **valor escuro é exatamente a cor de hoje**.
- **Nenhum pedido ao servidor e nenhuma linha lida no D1** por causa do tema.
- **Padrão é Escuro.** Ninguém vê o app diferente sem ter pedido.
- **Duas opções: Escuro e Claro.** Sem "Automático" nesta fase; a chave aceita um terceiro valor no futuro.
- **A linha "Aparência" fica atrás de `useIsAdmin()`** até o último passo da fase.
- Paleta clara (decidida pelo dono em 14/12, "violeta frio"): `--background #f6f5fc`, `--card`/`--popover`/`--folha` `#ffffff`, `--superficie-1`/`--surface` `#f1eff9`, `--superficie-2`/`--muted`/`--secondary` `#e7e3f3`, `--foreground #16131f`, `--texto-secundario`/`--muted-foreground` `#565068`, `--linha`/`--border`/`--input` `rgba(36,22,78,.13)`, `--destaque`/`--ring` `#6c4ce8`. Semânticos mantidos: `--alta #087a54`, `--queda #d1323a`, `--ouro #92400e`, `--ao-vivo #d61f35`.
- **Cor sobre foto/vídeo não vira com o tema**: `--texto-sobre-midia`, `--texto-sobre-midia-suave`, `--veu-midia`, `--vidro-acoes`, `--vidro-acoes-linha`, `--vidro-selo` e os 20 `--artista-N-a/b` ficam iguais nos dois temas, como já estão.
- `bun scripts/cor-sem-token.ts --conferir` tem de continuar passando: cor nova entra como definição de token em `styles.css`, nunca como classe solta.
- Regra do voltar: a folha "Aparência" usa `Folha`/`useHistoryOverlay`.

## Review Focus

1. **Jogador no claro volta para a versão anterior sem recarregar** — a anterior tem de ficar escura na hora, não no próximo carregamento. (Task 3)
2. **Dois logins no mesmo aparelho** — um no Beta com claro, outro fora do Beta: o segundo vê escuro. (Task 3)
3. **`localStorage` indisponível ou com valor torto** (`empire_tema = "roxo"`, modo privado) — cai em escuro e não derruba a tela. (Task 2)
4. **Texto e véu sobre foto no claro** — legenda, trilho de ações e selo continuam claros sobre escuro; escurecer ali apaga o texto contra a imagem. (Task 8)
5. **Trocar de tema com camada aberta** (folha, modal, player) — a camada não fecha, não pisca e não perde a entrada no histórico. (Task 4)

---

### Task 1: A paleta clara, com o contraste travado por teste

**Files:**
- Modify: `src/styles.css`
- Create: `scripts/tema-claro-contraste.test.ts`

**Interfaces:**
- Produces: o bloco `.tema-claro` completo (tokens de base + os do Beta, valores das Global Constraints) e `PARES_DE_CONTRASTE`/`contraste(a, b)` exportados do teste para as tasks seguintes reusarem.

- [ ] **Step 1: Write the failing test**

Em `scripts/tema-claro-contraste.test.ts`, lendo `src/styles.css` como texto e extraindo os valores do bloco `.tema-claro`:

```ts
test("a paleta clara tem todos os tokens de base", () => {
  for (const t of ["--background", "--foreground", "--card", "--card-foreground", "--popover", "--popover-foreground", "--muted", "--muted-foreground", "--secondary", "--secondary-foreground", "--border", "--input", "--ring", "--surface", "--surface-2"])
    expect(temaClaro()).toHaveProperty(t);
});
test("todo par de texto sobre fundo passa AA (4,5:1)", () => {
  for (const [texto, fundo] of PARES_DE_CONTRASTE) expect(contraste(temaClaro()[texto], temaClaro()[fundo])).toBeGreaterThanOrEqual(4.5);
});
test("o que fica sobre foto NÃO muda entre escuro e claro", () => {
  for (const t of ["--texto-sobre-midia", "--texto-sobre-midia-suave", "--veu-midia", "--vidro-acoes", "--vidro-acoes-linha", "--vidro-selo"])
    expect(temaClaro()[t]).toBe(raiz()[t]);
});
```

`PARES_DE_CONTRASTE` são os 11 pares da tabela do spec (`--foreground` sobre `--background`/`--card`/`--superficie-1`/`--superficie-2`, `--texto-secundario` sobre os mesmos quatro, `--destaque` sobre três) mais `--alta`/`--queda`/`--ouro`/`--ao-vivo` sobre `--background`.

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test scripts/tema-claro-contraste.test.ts`
Expected: FAIL — `.tema-claro` não tem `--background`.

- [ ] **Step 3: Escrever a paleta em `.tema-claro`**

Trocar os valores existentes e acrescentar os de base, exatamente os das Global Constraints. Não mexer no `:root` nem no `.dark`.

- [ ] **Step 4: Verify**

Run: `bun test scripts/tema-claro-contraste.test.ts && bun scripts/cor-sem-token.ts --conferir`
Expected: PASS; `styles.css` limpo.

- [ ] **Step 5: Commit**

```bash
git add src/styles.css scripts/tema-claro-contraste.test.ts
git commit -m "modo claro: a paleta violeta fria, com contraste AA travado por teste"
```

---

### Task 2: A escolha do tema (lógica pura)

**Files:**
- Create: `src/lib/tema.ts`
- Create: `scripts/tema.test.ts`

**Interfaces:**
- Produces:
  - `export type Tema = "escuro" | "claro";`
  - `export const CHAVE_TEMA = "empire_tema";` — a escolha do jogador, sobrevive à troca de versão.
  - `export const CHAVE_TEMA_ATIVO = "empire_tema_ativo";` — presente (`"claro"`) só quando o claro deve valer AGORA. É a única coisa que o script antes da primeira pintura lê, porque ele não sabe quem está logado.
  - `export function temaSalvo(): Tema` — torto, ausente ou sem storage = `"escuro"`.
  - `export function salvarTema(t: Tema): void`
  - `export function temaEfetivo(escolha: Tema, noBeta: boolean): Tema` — fora do Beta é sempre `"escuro"`.
  - `export function sincronizarTemaAtivo(efetivo: Tema): void` — grava ou apaga `CHAVE_TEMA_ATIVO`.
  - `export function classesDoTema(efetivo: Tema): { poe: string[]; tira: string[] }` — claro: põe `["tema-claro"]`, tira `["dark"]`; escuro: o contrário.

- [ ] **Step 1: Write the failing test**

```ts
test("sem nada salvo: escuro", () => expect(temaSalvo()).toBe("escuro"));
test("valor torto cai em escuro", () => { localStorage.setItem(CHAVE_TEMA, "roxo"); expect(temaSalvo()).toBe("escuro"); });
test("salva e sobrevive", () => { salvarTema("claro"); expect(temaSalvo()).toBe("claro"); });
test("REVIEW FOCUS 3: storage que explode não derruba a tela", () => {
  (globalThis as any).localStorage = { getItem: () => { throw new Error("negado"); }, setItem: () => { throw new Error("negado"); }, removeItem: () => { throw new Error("negado"); } };
  expect(temaSalvo()).toBe("escuro");
  expect(() => salvarTema("claro")).not.toThrow();
  expect(() => sincronizarTemaAtivo("claro")).not.toThrow();
});
test("fora do Beta o claro não vale, mesmo escolhido", () => {
  expect(temaEfetivo("claro", false)).toBe("escuro");
  expect(temaEfetivo("claro", true)).toBe("claro");
});
test("a chave que o script lê só existe quando o claro vale agora", () => {
  sincronizarTemaAtivo("claro"); expect(localStorage.getItem(CHAVE_TEMA_ATIVO)).toBe("claro");
  sincronizarTemaAtivo("escuro"); expect(localStorage.getItem(CHAVE_TEMA_ATIVO)).toBeNull();
});
test("classesDoTema troca dark por tema-claro e volta", () => {
  expect(classesDoTema("claro")).toEqual({ poe: ["tema-claro"], tira: ["dark"] });
  expect(classesDoTema("escuro")).toEqual({ poe: ["dark"], tira: ["tema-claro"] });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test scripts/tema.test.ts`
Expected: FAIL — `Cannot find module '../src/lib/tema'`.

- [ ] **Step 3: Implementar `src/lib/tema.ts`**

Mesmo padrão de `armazenamento()` de `src/lib/social/abas.ts` antes da remoção: todo acesso ao `localStorage` dentro de `try`.

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test scripts/tema.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/tema.ts scripts/tema.test.ts
git commit -m "modo claro: a escolha do tema, pura e a prova de storage quebrado"
```

---

### Task 3: Aplicar o tema (antes da primeira pintura e ao vivo)

**Files:**
- Modify: `src/routes/__root.tsx`
- Create: `src/hooks/useTema.ts`
- Create: `scripts/navegador/tema.mjs`

**Interfaces:**
- Consumes: tudo da Task 2.
- Produces: `export function useTema(): { tema: Tema; efetivo: Tema; trocar: (t: Tema) => void }` — lê `useBeta()` para saber se o jogador está no Beta, mantém `CHAVE_TEMA_ATIVO` e as classes do `<html>` e do `<body>` em dia, e reage à troca de versão.

- [ ] **Step 1: Escrever o roteiro que reprova**

`scripts/navegador/tema.mjs`, blocos `pintura`, `troca`, `anterior`, `dois-logins`, no padrão de `scripts/navegador/social-explorar.mjs` (função `abrir()`, `confere()`, `LARGURAS`):

- `pintura`: com `empire_tema_ativo="claro"` já no aparelho, a **primeira** foto da tela (sem esperar o React) já tem fundo claro — nada de piscar escuro. Mede `getComputedStyle(document.body).backgroundColor` no `document.readyState === "loading"`.
- `troca`: escolher Claro muda o fundo na hora, sem recarregar; escolher Escuro volta.
- `anterior` (REVIEW FOCUS 1): no claro, trocar para a versão anterior **sem recarregar** deixa a tela escura imediatamente, e `document.documentElement.classList.contains("tema-claro") === false`.
- `dois-logins` (REVIEW FOCUS 2): jogador A no Beta com claro; trocar para o jogador B, que não está no Beta → escuro.

- [ ] **Step 2: Run to verify it fails**

Run: `node scripts/navegador/tema.mjs`
Expected: FALHA em todos os blocos (nada aplica o tema ainda).

- [ ] **Step 3: Implementar**

No `<head>` do `RootShell`, um segundo `<script dangerouslySetInnerHTML>` ao lado do que já existe: lê `localStorage.getItem("empire_tema_ativo")` dentro de `try` e, se for `"claro"`, troca as classes no `document.documentElement`. O `<body>` ainda não existe quando ele roda, então ele também registra o mesmo ajuste para o `DOMContentLoaded`. `useTema` cuida do resto em React.

- [ ] **Step 4: Verify**

Run: `bun run build && node scripts/navegador/tema.mjs`
Expected: TUDO OK

- [ ] **Step 5: `theme-color`, `color-scheme` e a tela de carregamento**

Bloco `fora-da-arvore` no roteiro: no claro, `<meta name="theme-color">` tem a cor clara
(senão a barra do celular fica escura num app claro) e `getComputedStyle(document.documentElement).colorScheme`
é `"light"` (barra de rolagem e campos nativos). O `.tema-claro` ganha `color-scheme: light`;
o `:root`/`.dark` ganha `color-scheme: dark`. A `<meta>` é atualizada pelo mesmo script inline
e pelo `useTema`. A tela de carregamento do `index.html`/shell usa `var(--background)`, não cor fixa.

- [ ] **Step 6: Provar por mutação (aprendizado 23)**

Quebrar de propósito: (a) tirar o `DOMContentLoaded` do script — `pintura` reprova; (b) não reagir à troca de versão no `useTema` — `anterior` reprova. Restaurar e reconferir.

- [ ] **Step 7: Commit**

```bash
git add src/routes/__root.tsx src/styles.css src/hooks/useTema.ts scripts/navegador/tema.mjs
git commit -m "modo claro: aplicar antes da primeira pintura e ao vivo, nunca na versao anterior"
```

---

### Task 4: A folha "Aparência"

**Files:**
- Create: `src/components/Beta/FolhaAparencia.tsx`
- Modify: `src/components/Beta/FolhaBeta.tsx`
- Modify: `scripts/navegador/tema.mjs`

**Interfaces:**
- Consumes: `useTema()` da Task 3; `Folha` de `src/components/Beta/Folha.tsx`; `LinhaBeta` de `FolhaBeta.tsx`.
- Produces: `export function FolhaAparencia({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void })`.

- [ ] **Step 1: Escrever os blocos que reprovam**

Em `scripts/navegador/tema.mjs`, blocos `folha` e `camada`:

- `folha`: como admin, a folha do BETA tem a linha "Aparência" com a linha de apoio dizendo o tema atual ("Escuro"/"Claro"); tocar abre outra folha por cima; `history.back()` fecha só ela e a folha do BETA continua aberta; **como jogador não admin a linha não existe**.
- `camada` (REVIEW FOCUS 5): com a folha Aparência aberta, trocar de tema não a fecha, e um `history.back()` depois ainda volta para a folha do BETA (a entrada no histórico não se perdeu).

- [ ] **Step 2: Run to verify it fails**

Run: `BLOCOS=folha,camada node scripts/navegador/tema.mjs`
Expected: FALHA — não existe linha "Aparência".

- [ ] **Step 3: Implementar**

`FolhaAparencia` é uma `Folha` com duas opções em `role="radio"`: **Escuro** (apoio "Como o app é hoje") e **Claro**. A linha nova em `FolhaBeta` usa `LinhaBeta` com o ícone `Palette` do lucide, entre "Como usar" e "Voltar para a versão anterior", envolvida em `useIsAdmin() && (...)`.

- [ ] **Step 4: Verify**

Run: `bun run build && node scripts/navegador/tema.mjs`
Expected: TUDO OK

- [ ] **Step 5: Commit**

```bash
git add src/components/Beta/FolhaAparencia.tsx src/components/Beta/FolhaBeta.tsx scripts/navegador/tema.mjs
git commit -m "modo claro: a folha Aparencia (so admin ate o fim da fase)"
```

---

### Task 5: O substituidor, provado no caso de risco zero

**Files:**
- Create: `scripts/tokenizar-cores.ts`
- Create: `scripts/tokenizar-cores.test.ts`

**Interfaces:**
- Produces:
  - `export type Mapa = Record<string, string>;` — classe crua → classe de token (`"border-white/10"` → `"border-linha"`).
  - `export const MAPA: Mapa` — começa com as **três** que casam exatamente hoje: `border-white/10`→`border-linha`, `bg-white/5`→`bg-superficie-1`, `bg-white/10`→`bg-superficie-2` (1.013 ocorrências, conferidas pelo substituidor e por `grep`).
  - `export function trocar(fonte: string, mapa: Mapa): { saida: string; trocas: number }` — troca só em palavra inteira dentro de `className`/`cn(...)`, nunca em comentário nem em string de outra coisa.
  - `export function inventario(raiz: string): Array<{ classe: string; vezes: number }>` — o levantamento que gerou os números do spec, para as tasks seguintes.
  - CLI: `bun scripts/tokenizar-cores.ts --conferir` (não escreve; lista o que mudaria) e `--aplicar`.

- [ ] **Step 1: Write the failing test**

```ts
test("troca em palavra inteira, não em pedaço de outra classe", () => {
  expect(trocar('className="border-white/10"', MAPA).saida).toBe('className="border-linha"');
  expect(trocar('className="border-white/100"', MAPA).trocas).toBe(0);
  expect(trocar('className="hover:border-white/10"', MAPA).saida).toBe('className="hover:border-linha"');
});
test("não mexe em comentário", () => {
  expect(trocar('// antes era border-white/10 aqui', MAPA).trocas).toBe(0);
});
test("o mapa só tem classes cujo valor escuro é o do token", () => {
  // As três de hoje. Qualquer entrada nova entra junto com o token que a iguala no escuro (Task 6).
  expect(Object.keys(MAPA).sort()).toEqual(["bg-white/10", "bg-white/5", "border-white/10"]);
});
test("o inventário acha as 5.056 ocorrências que o spec mediu", () => {
  const i = inventario("src");
  expect(i.reduce((s, x) => s + x.vezes, 0)).toBeGreaterThan(4500);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test scripts/tokenizar-cores.test.ts`
Expected: FAIL — módulo não existe.

- [ ] **Step 3: Implementar `scripts/tokenizar-cores.ts`**

- [ ] **Step 4: Aplicar e provar que o escuro não mudou**

Run: `bun scripts/tokenizar-cores.ts --aplicar && bun run build` e, com os dois servidores de pé, `anterior-igual` com `ANTES` apontando para um `git worktree` do commit **anterior a esta task** (não o merge-base: aqui o que se prova é que a substituição é um nada).
Expected: todas IGUAL, 0 DIFERE. Qualquer DIFERE é entrada errada no `MAPA`.

- [ ] **Step 5: Commit**

```bash
git add scripts/tokenizar-cores.ts scripts/tokenizar-cores.test.ts src
git commit -m "modo claro: o substituidor, provado nas 1.013 trocas de risco zero"
```

---

### Task 6: Um token por valor escuro, valor claro compartilhado

**Files:**
- Modify: `src/styles.css`
- Modify: `scripts/tokenizar-cores.ts`
- Modify: `scripts/tokenizar-cores.test.ts`
- Modify: `scripts/tema-claro-contraste.test.ts`

**Interfaces:**
- Consumes: `MAPA` e `trocar` da Task 5.
- Produces: `MAPA` completo; e, no `styles.css`, um token por valor escuro distinto, registrado em `@theme inline` como `--color-<nome>: var(--<nome>)`.

- [ ] **Step 1: Write the failing test**

```ts
test("CATRACA: todo token do mapa tem valor escuro IGUAL à classe que ele substitui", () => {
  // cores[classe] = a cor que a classe pinta hoje (tabela do Tailwind, no próprio teste);
  // raiz()[token] = o valor escuro do token em styles.css.
  for (const [classe, destino] of Object.entries(MAPA)) expect(corDoToken(destino)).toBe(corDaClasse(classe));
});
test("tokens de papel igual compartilham o valor no claro", () => {
  const cinzas = ["--texto-secundario", "--texto-secundario-2", "--texto-secundario-3"];
  expect(new Set(cinzas.map((t) => temaClaro()[t])).size).toBe(1);
});
test("o mapa cobre pelo menos 80% das ocorrências levantadas", () => {
  const i = inventario("src"); const total = i.reduce((s, x) => s + x.vezes, 0);
  const cobertas = i.filter((x) => MAPA[x.classe]).reduce((s, x) => s + x.vezes, 0);
  expect(cobertas / total).toBeGreaterThanOrEqual(0.8);
});
```

`text-white`, `bg-white` e `text-black` **ficam fora do `MAPA`** nesta task (decisão do spec): são 873 ocorrências que a auditoria do claro vai nomear na Task 8.

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test scripts/tokenizar-cores.test.ts scripts/tema-claro-contraste.test.ts`
Expected: FAIL — cobertura abaixo de 80%.

- [ ] **Step 3: Mintar os tokens e completar o `MAPA`**

Para cada classe crua restante do inventário: se já houver token com o mesmo valor escuro, aponta para ele; senão cria um token novo cujo valor escuro é exatamente a cor de hoje e cujo valor claro é o da paleta B para aquele papel (texto secundário, superfície, linha, semântico).

- [ ] **Step 4: Aplicar e provar**

Run: `bun scripts/tokenizar-cores.ts --aplicar && bun run build`, depois `anterior-igual` contra o worktree do commit anterior.
Expected: todas IGUAL, 0 DIFERE; `bun scripts/cor-sem-token.ts --conferir` OK.

- [ ] **Step 5: Commit**

```bash
git add src/styles.css scripts/tokenizar-cores.ts scripts/tokenizar-cores.test.ts scripts/tema-claro-contraste.test.ts src
git commit -m "modo claro: um token por valor escuro, valor claro compartilhado"
```

---

### Task 7: A checagem de contraste de borda e de ícone

**Files:**
- Create: `scripts/navegador/contraste-nao-texto.mjs`
- Modify: `scripts/navegador/tv-beta-auditoria.mjs`

**Interfaces:**
- Produces: `export const SONDA_NAO_TEXTO` — função de página que devolve `{ bordas: [...], icones: [...] }` com o que estiver abaixo de **3:1** contra o fundo atrás. Reaproveita `lum()` e `fundo(el)` da sonda que já existe em `tv-beta-auditoria.mjs` (linhas 95-113), extraídas para serem importadas pelos dois.

- [ ] **Step 1: Write the failing test**

Bloco `prova` no próprio `contraste-nao-texto.mjs`, contra uma página estática montada no próprio roteiro: uma borda `rgba(0,0,0,.02)` sobre branco **reprova**; a mesma borda com `rgba(36,22,78,.13)` **passa**; um `<svg>` com `color` quase igual ao fundo reprova.

- [ ] **Step 2: Run to verify it fails**

Run: `node scripts/navegador/contraste-nao-texto.mjs`
Expected: FALHA — a sonda não existe.

- [ ] **Step 3: Implementar a sonda e rodá-la nas cenas do Beta, no claro**

A auditoria existente mede texto; esta mede `borderColor` de elemento com borda visível e `color` de `<svg>`/ícone, contra `fundo(el)`. Roda nas mesmas cenas de `tv-beta-auditoria.mjs`, com o tema claro ligado.

- [ ] **Step 4: Verify**

Run: `node scripts/navegador/contraste-nao-texto.mjs`
Expected: a prova passa; a lista de reprovações do app é o insumo da Task 8 (ainda não precisa estar vazia).

- [ ] **Step 5: Commit**

```bash
git add scripts/navegador/contraste-nao-texto.mjs scripts/navegador/tv-beta-auditoria.mjs
git commit -m "modo claro: contraste de borda e de icone vira checagem automatica"
```

---

### Task 8: A varredura do claro (é aqui que o `text-white` se resolve)

**Files:**
- Modify: `src/**` (só o que as auditorias nomearem)
- Modify: `scripts/navegador/tv-beta-auditoria.mjs` (cenas novas)

**Interfaces:**
- Consumes: as duas auditorias (texto, da Task 7 a de não-texto), rodando com o tema claro ligado.

- [ ] **Step 1: Levantar a lista**

Run: com o claro ligado, `node scripts/navegador/tv-beta-auditoria.mjs` e `node scripts/navegador/contraste-nao-texto.mjs`
Expected: uma lista de reprovações. **Essa lista é o trabalho desta task** — nada de procurar `text-white` a olho.

- [ ] **Step 2: Ampliar as cenas**

Toda rota que o substituidor tocou e nenhuma cena cobre entra como cena nova, e toda rota nova entra também na lista de `ROTAS` do `anterior-igual` no `conferir-tv.sh`.

- [ ] **Step 3: Corrigir, caso a caso**

Para cada reprovação: se o elemento está **sobre foto ou vídeo**, a cor certa é o token de sobre-mídia (`text-texto-sobre-midia` etc.) e ela fica igual nos dois temas (REVIEW FOCUS 4); se está sobre superfície, vira o token de tema (`text-foreground`, `border-linha`…).

- [ ] **Step 4: Os 91 pontos que o substituidor não pega**

Medidos no spec: 29 `style={{...}}` com cor, 60 `rgb()/rgba()` em TSX e 2 classes `dark:`
(e zero `fill=`/`stroke=` fixo). Percorrer os 91 um a um — é lista curta e contável. Cada um:
fica como está (porque é sobre foto, gradiente de artista ou cor de marca) ou vira
`var(--token)`. Regra: nenhum vira cor nova; `bun scripts/cor-sem-token.ts --conferir` tem de
continuar passando, e a catraca por arquivo só pode cair.

```bash
grep -rnE "style=\{\{[^}]*(color|background|border)" src --include=*.tsx
grep -rnE "rgba?\([0-9]" src --include=*.tsx
grep -rn "dark:" src --include=*.tsx
```

- [ ] **Step 5: Verify**

Run: `bun run build`, depois as duas auditorias no claro **e** `anterior-igual` contra o worktree do commit anterior (o escuro continua intacto).
Expected: zero reprovação nas duas auditorias; todas IGUAL no `anterior-igual`.

- [ ] **Step 6: Commit** (um por lote de telas, não um só no fim)

```bash
git add src scripts/navegador/tv-beta-auditoria.mjs
git commit -m "modo claro: <lote> legivel no claro (lista das auditorias)"
```

---

### Task 9: Abrir para todos e registrar

**Files:**
- Modify: `src/components/Beta/FolhaBeta.tsx`
- Modify: `scripts/conferir-tv.sh`
- Modify: `docs/beta-fundacoes.md`
- Modify: `docs/superpowers/proximos-passos.md`

- [ ] **Step 1: Tirar a trava de admin**

Só depois das duas auditorias zeradas: remover o `useIsAdmin() &&` da linha "Aparência" e trocar o bloco do roteiro que exigia a linha ausente para o jogador comum.

- [ ] **Step 2: Registrar as etapas novas no `conferir-tv.sh`**

```bash
etapa "paleta clara (contraste AA)" bun test scripts/tema-claro-contraste.test.ts
etapa "escolha do tema" bun test scripts/tema.test.ts
etapa "substituidor de cores (catraca)" bun test scripts/tokenizar-cores.test.ts
etapa "tema (pintura, troca, versao anterior)" node scripts/navegador/tema.mjs
etapa "contraste de borda e icone no claro" node scripts/navegador/contraste-nao-texto.mjs
```

- [ ] **Step 3: A lista aceita os testes novos**

Run: `bash scripts/checar-testes-na-lista.sh && bash scripts/checar-testes-na-lista.sh --prova`
Expected: OK

- [ ] **Step 4: A esteira inteira**

Run: `PULAR=navegador bash scripts/conferir-tv.sh` e depois a metade do navegador em lotes (a completa passa de 2 h).
Expected: TUDO OK, incluindo `anterior-igual` contra o merge-base da branch.

- [ ] **Step 5: Capturas lado a lado e registro**

Capturas escuro × claro das telas principais, com legenda, para o dono. Seção "Modo claro" em `docs/beta-fundacoes.md` (mapa dos arquivos, a regra "um token por valor escuro", o que fica igual sobre foto, as travas) e fase 5 marcada em `docs/superpowers/proximos-passos.md`, com os aprendizados de processo da fase.

- [ ] **Step 6: Commit e push**

```bash
git add -A && git commit -m "modo claro: aberto para todos do Beta, esteira e registro"
git push -u origin claude/dazzling-noether-66zne0
```
