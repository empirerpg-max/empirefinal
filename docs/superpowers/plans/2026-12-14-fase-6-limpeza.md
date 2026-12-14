# Fase 6 — Limpeza (caminho B) — plano de execução

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: `superpowers:subagent-driven-development`
> ou `superpowers:executing-plans`, tarefa a tarefa. Os passos usam `- [ ]`.

**Objetivo:** apagar o código morto que o dono confirmou em 14/12 — 110 arquivos e 42
linhas, cerca de 9.164 linhas — **sem mudar uma vírgula do comportamento das duas
versões**, e deixar escrito (não executado) o projeto que aposenta a versão anterior.

**Arquitetura:** a fase não acrescenta função nenhuma. Ela apaga o que um resolvedor de
imports prova que ninguém usa, e a prova de que nada quebrou é a esteira com o
`anterior-igual` verde — a mesma que fechou a fase 5 com 0 diferenças em 8 rodadas. Duas
catracas novas nascem junto: uma que ensina a catraca de escopo a lidar com arquivo
apagado, e uma que impede arquivo morto de voltar.

**Pilha:** TypeScript, Bun (`bun test`), Playwright nos roteiros, Cloudflare Workers.

**Spec:** `docs/superpowers/specs/2026-11-25-reorganizacao-do-app-design.md`, tabela 8,
linha "6. Limpeza". Lista aprovada pelo dono e o levantamento que a gerou: a seção
"Fase 6" de `docs/superpowers/proximos-passos.md` (escrita na Task 7).

## Global Constraints

- **A versão anterior fica idêntica, byte e pixel.** Caminho B, escolhido pelo dono em
  14/12: a versão anterior **continua no ar**. `anterior-igual` verde é a prova da fase.
- **As 4 exceções do `anterior-igual` ficam** (`tokens-de-cor`, `script-tema`,
  `seguidores-formula`, `ganchos-r24`). Tirar qualquer uma faz a comparação reprovar
  sozinha. Elas só saem no projeto A.
- **Só sai o que está na lista aprovada.** 39 arquivos sem import + 71 `adminDiag*` + as
  42 linhas do bloco Bolsa/Empresas. Nada além disso, nem "de brinde".
- **Fora do escopo, com decisão do dono em 14/12:** o anel de foco cortado nas pílulas da
  `ScrollRow` e a extração do player/chat duplicado vão para o projeto A; a duplicidade
  "Votação do VMA aberta"/"Votação do VMA" fica como está (o dono não autorizou).
- **Não apagar `src/client.tsx` nem `src/server.ts`:** aparecem como "sem import" porque
  são as ENTRADAS do TanStack Start.
- **`ChartsRealTime` fica:** usado pelo `charts.tsx` (versão anterior) **e** pelo
  `AoVivoBeta.tsx` (Beta).
- **Commits pequenos a cada passo verificado** (modo econômico; o limite de uso derruba
  construtor no meio).
- **Uma esteira de cada vez**, e conferir se está viva com `pgrep -af` (com `-f`;
  aprendizado 35). Nunca rodar `bun run build` com o laço de servidor de pé
  (aprendizado 31): parar o laço → build → subir → esperar responder → rodar.

## Review Focus

Cinco modos de falha que esta fase pode causar e que nenhum teste de tarefa pega sozinho.
Cada linha tem o teste que a prende, na tarefa dona:

1. **Apagar uma entrada do framework** (`src/client.tsx`, `src/server.ts`) derruba o app
   inteiro, e nenhum import aponta para elas. → Task 1, `morto-de-verdade.test.ts`: as
   entradas são permitidas pelo nome e o teste prova que continuam existindo.
2. **Arquivo alcançado só por `import()` dinâmico** (todo o Beta é carregado assim) seria
   lido como morto. → Task 1: o resolvedor trata `import(` igual a `from`, e o teste
   prova com um caso de `import()` que o resolvedor tem de enxergar.
3. **Apagar arquivo faz a catraca de escopo estourar com erro confuso** em vez de dizer o
   que houve (`readFileSync` em arquivo que não existe mais). → Task 2.
4. **Tirar um ramo de rota do `api.ts` pode cortar o ramo do vizinho** (a cadeia é um
   `else if` de 3.156 linhas). → Task 5: contagem de ramos antes/depois e `tsc`.
5. **Tirar export de arquivo vivo** (`src/lib/api.ts`, que as DUAS versões usam) pode
   mudar o que chega na tela. → Task 6, com o `anterior-igual` da Task 8 como prova final.

---

### Task 1: resolvedor de imports e a catraca `morto-de-verdade`

**Arquivos:**
- Criar: `scripts/importados.ts`
- Criar: `scripts/morto-de-verdade.test.ts`
- Criar: `scripts/morto-de-verdade.json`

**Interfaces:**
- Produz: `arquivosSemUso(): string[]` em `scripts/importados.ts` — caminhos relativos à
  raiz, em ordem alfabética, dos arquivos de `src/` e `backend/src/` que nenhum outro
  arquivo importa. Ignora `*.test.ts(x)`, `*.d.ts` e `src/routes/` (roteadas pelo
  TanStack). Resolve `@/…`, caminho relativo, e as extensões `.ts`, `.tsx`,
  `/index.ts`, `/index.tsx`. Trata `import("…")` igual a `from "…"`.
- Produz: `PERMITIDOS: string[]` no mesmo arquivo — as entradas do framework
  (`src/client.tsx`, `src/server.ts`), com o motivo em comentário.

- [ ] **Passo 1: escrever o teste que falha**

```ts
// scripts/morto-de-verdade.test.ts
import { arquivosSemUso, PERMITIDOS } from "./importados";
const base = JSON.parse(readFileSync("scripts/morto-de-verdade.json", "utf8")) as string[];

test("as entradas do framework existem e são permitidas", () => {
  expect(PERMITIDOS).toEqual(["src/client.tsx", "src/server.ts"]);
  for (const f of PERMITIDOS) expect(existsSync(join(RAIZ, f))).toBe(true);
});

test("o resolvedor enxerga import() dinâmico", () => {
  // `src/components/Charts/beta/ChartsBeta.tsx` só é alcançado por import() em charts.tsx
  expect(arquivosSemUso()).not.toContain("src/components/Charts/beta/ChartsBeta.tsx");
});

test("nenhum arquivo morto NOVO (o número só pode cair)", () => {
  const agora = arquivosSemUso().filter((f) => !PERMITIDOS.includes(f));
  expect(agora.filter((f) => !base.includes(f))).toEqual([]);   // nenhum novo
  expect(agora.length).toBeLessThanOrEqual(base.length);        // e o total não sobe
});
```

- [ ] **Passo 2: rodar e ver falhar**

Rodar: `bun test scripts/morto-de-verdade.test.ts`
Esperado: FALHA — `Cannot find module "./importados"`.

- [ ] **Passo 3: implementar `arquivosSemUso()` e `PERMITIDOS` em `scripts/importados.ts`**

Varre com `find src backend/src -name '*.ts' -o -name '*.tsx'`, lê cada arquivo e casa
`/(?:from\s+|import\s*\(\s*)["']([^"']+)["']/g`; resolve cada alvo como descrito nas
Interfaces e junta num `Set`; devolve os que não estão nele, já filtrados e ordenados.

- [ ] **Passo 4: gravar a linha de base de hoje**

Rodar: `bun -e 'import {arquivosSemUso,PERMITIDOS} from "./scripts/importados"; console.log(JSON.stringify(arquivosSemUso().filter(f=>!PERMITIDOS.includes(f)),null,2))' > scripts/morto-de-verdade.json`
Esperado: 39 caminhos — exatamente os da lista aprovada (conferir que
`src/client.tsx` e `src/server.ts` **não** estão lá).

- [ ] **Passo 5: rodar e ver passar**

Rodar: `bun test scripts/morto-de-verdade.test.ts`
Esperado: PASSA, 3 testes.

- [ ] **Passo 6: provar por mutação que a catraca morde** (aprendizado 29: prova que não
      morde é pior que prova nenhuma)

```bash
printf 'export const naoUsado = 1;\n' > src/lib/morto-de-mentira.ts
bun test scripts/morto-de-verdade.test.ts   # tem de REPROVAR, citando o arquivo novo
rm src/lib/morto-de-mentira.ts
bun test scripts/morto-de-verdade.test.ts   # volta a passar
```

Esperado: reprova com o arquivo novo na mensagem, e passa de novo depois do `rm`. Se
passar com o arquivo lá, a catraca não existe: consertar antes de seguir.

- [ ] **Passo 7: pôr na esteira**

Em `scripts/conferir-tv.sh`, junto das outras catracas estáticas (depois da linha
`etapa "o ORIGINAL não muda (catraca de escopo)"`):

```bash
# Fase 6: nenhum arquivo de src/ ou backend/src/ sem ninguém que o importe (o número só pode cair).
# Depois de apagar, regravar a base: bun -e '…' > scripts/morto-de-verdade.json
etapa "arquivo morto (catraca)" bun test scripts/morto-de-verdade.test.ts
```

- [ ] **Passo 8: commit**

```bash
git add scripts/importados.ts scripts/morto-de-verdade.test.ts scripts/morto-de-verdade.json scripts/conferir-tv.sh
git commit -m "conferência: catraca de arquivo morto, provada por mutação"
```

---

### Task 2: a catraca de escopo aceita arquivo apagado-e-sem-uso

**Arquivos:**
- Modificar: `scripts/original-intocado.test.ts`

**Interfaces:**
- Consome: `arquivosSemUso()` da Task 1 — mas na forma "este caminho tinha algum
  importador?", então exporte também `temImportador(caminho: string): boolean` em
  `scripts/importados.ts` e use-o aqui.

Hoje, em arquivo apagado, o `readFileSync` da linha 85 estoura com erro confuso, e a
etapa reprova por motivo que não é o código (aprendizado 33).

- [ ] **Passo 1: escrever o teste que falha**

No próprio `scripts/original-intocado.test.ts`, acrescentar ao `describe` existente:

```ts
test("arquivo apagado passa só se ninguém o importava", () => {
  expect(temImportador("src/components/ui/sidebar.tsx")).toBe(false);
  expect(temImportador("src/lib/api.ts")).toBe(true);
});
```

- [ ] **Passo 2: rodar e ver falhar**

Rodar: `bun test scripts/original-intocado.test.ts`
Esperado: FALHA — `temImportador` não existe.

- [ ] **Passo 3: implementar**

Em `scripts/importados.ts`, exportar `temImportador`. Em `original-intocado.test.ts`, no
`test.each(doApp)`, antes do `readFileSync`: se o arquivo não existe mais em disco, então
`expect(temImportador(f)).toBe(false)` e `return` — apagado e sem importador é a própria
limpeza desta fase; apagado COM importador reprova com a mensagem
`"${f} foi apagado, mas ainda há quem o importe"`.

- [ ] **Passo 4: rodar e ver passar**

Rodar: `bun test scripts/original-intocado.test.ts`
Esperado: PASSA (a contagem de testes sobe em 1).

- [ ] **Passo 5: commit**

```bash
git add scripts/importados.ts scripts/original-intocado.test.ts
git commit -m "conferência: a catraca de escopo entende arquivo apagado sem importador"
```

---

### Task 3: apagar os 34 `ui/*` sem uso e o `PlanilhaGrid` (3.835 linhas)

**Arquivos:**
- Apagar: os 34 de `src/components/ui/` listados em `scripts/morto-de-verdade.json`
  (os 12 vivos — `button`, `calendar`, `command`, `dialog`, `input`, `label`,
  `separator`, `sheet`, `skeleton`, `switch`, `toggle`, `tooltip` — **ficam**)
- Apagar: `src/components/PlanilhaGrid.tsx`
- Modificar: `scripts/morto-de-verdade.json`

- [ ] **Passo 1: apagar, pelo que a catraca lista** (não à mão, para não errar arquivo)

```bash
bun -e 'import {arquivosSemUso} from "./scripts/importados"; for (const f of arquivosSemUso()) if (f.startsWith("src/components/ui/") || f === "src/components/PlanilhaGrid.tsx") console.log(f)' | xargs git rm
```

- [ ] **Passo 2: provar que o app ainda compila e os 12 vivos ficaram**

Rodar: `bunx tsc --noEmit -p .` e `ls src/components/ui/ | wc -l`
Esperado: tsc sem erro; 12 arquivos.

- [ ] **Passo 3: baixar a linha de base da catraca e rodar a esteira estática**

Rodar: regravar `scripts/morto-de-verdade.json` com o comando do Passo 4 da Task 1, depois
`bun test scripts/morto-de-verdade.test.ts scripts/original-intocado.test.ts && bun test src`
Esperado: PASSA; a base cai de 39 para 4.

- [ ] **Passo 4: commit**

```bash
git add -A src/components scripts/morto-de-verdade.json
git commit -m "limpeza: 34 componentes ui/ sem uso e o PlanilhaGrid"
```

---

### Task 4: apagar os 4 arquivos soltos sem uso (489 linhas)

**Arquivos:**
- Apagar: `src/services/api.ts`, `src/services/telegram.ts`,
  `src/lib/kick.functions.ts`, `src/integrations/supabase/auth-middleware.ts`
- Modificar: `scripts/morto-de-verdade.json`

`src/services/` fica vazio e sai junto. `auth-middleware.ts` é andaime gerado ("This file
is automatically generated"): se voltar sozinho numa geração futura, a catraca da Task 1
acusa. Os outros 4 arquivos de `src/integrations/supabase/` estão vivos e ficam.

- [ ] **Passo 1: apagar**

```bash
git rm src/services/api.ts src/services/telegram.ts src/lib/kick.functions.ts src/integrations/supabase/auth-middleware.ts
```

- [ ] **Passo 2: provar que compila e que o Supabase vivo ficou**

Rodar: `bunx tsc --noEmit -p . && ls src/integrations/supabase/`
Esperado: tsc sem erro; `auth-attacher.ts`, `client.server.ts`, `client.ts`, `types.ts`.

- [ ] **Passo 3: regravar a base e rodar as catracas**

Rodar: regravar `scripts/morto-de-verdade.json`, depois
`bun test scripts/morto-de-verdade.test.ts scripts/original-intocado.test.ts && bun test src`
Esperado: PASSA; a base fica em `[]`.

- [ ] **Passo 4: commit**

```bash
git add -A src scripts/morto-de-verdade.json
git commit -m "limpeza: api.ts do Apps Script, telegram.ts, kick.functions e o andaime do Supabase"
```

---

### Task 5: apagar os 71 controllers `adminDiag*` e seus ramos de rota (4.798 linhas)

**Arquivos:**
- Apagar: `backend/src/controllers/adminDiag*.ts` (os 71)
- Modificar: `backend/src/routes/api.ts` (71 imports e 71 ramos `else if`)

Inventário com a rota de cada um: a seção "Fase 6" de `proximos-passos.md` (Task 7). São
todos só de leitura (conferido um a um: as 3 ocorrências de `appendRow` estão em
comentário). **Não tocar** nos `adminFix*`, `adminLimpar*` e `adminStop*`, que são ações e
gravam de verdade.

- [ ] **Passo 1: contar os ramos antes** (para o Passo 4 ter com o que comparar)

Rodar: `grep -c 'url.pathname === ' backend/src/routes/api.ts`
Esperado: anotar o número N.

- [ ] **Passo 2: apagar os controllers e tirar os imports e ramos**

```bash
git rm backend/src/controllers/adminDiag*.ts
```

Depois, em `backend/src/routes/api.ts`, tirar as 71 linhas `import { adminDiag…`e os 71
blocos `} else if (url.pathname === "…") { response = await adminDiag…(…);`, mantendo a
cadeia `else if` ligada (o `}` que abre o ramo seguinte não pode sumir).

- [ ] **Passo 3: provar que compila e que nenhum `adminDiag` sobrou**

Rodar: `bunx tsc --noEmit -p . && grep -c adminDiag backend/src/routes/api.ts`
Esperado: tsc sem erro; `grep` devolve 0 (sai com código 1, que aqui é o esperado).

- [ ] **Passo 4: provar que só sumiram 71 ramos, nenhum vizinho junto**

Rodar: `grep -c 'url.pathname === ' backend/src/routes/api.ts`
Esperado: exatamente **N − 71**.

- [ ] **Passo 5: as catracas de rota continuam verdes**

Rodar: `bun test scripts/rotas-d1-primeiro.test.ts scripts/social-rotas-admin.test.ts && bun scripts/medir-custo-servidor.ts --conferir && bun scripts/schema-vs-servico.ts`
Esperado: PASSA; nenhuma rota de caminho de jogador ficou mais cara.

- [ ] **Passo 6: commit**

```bash
git add -A backend
git commit -m "limpeza: 71 diagnósticos de investigações encerradas saem do backend"
```

---

### Task 6: tirar o bloco Bolsa/Empresas de `src/lib/api.ts` (42 linhas)

**Arquivos:**
- Modificar: `src/lib/api.ts`

Único item que edita arquivo vivo — o cliente de API que as duas versões usam. São dois
trechos: as interfaces `EmpresaBolsa` e `BolsaLogItem` (linhas 167–189) e os métodos
`listarEmpresas`, `minhasEmpresas` e `historicoBolsa` (733–751), com zero usos fora do
arquivo.

- [ ] **Passo 1: provar o "zero usos" antes de tirar**

Rodar: `grep -rn 'listarEmpresas\|minhasEmpresas\|historicoBolsa\|EmpresaBolsa\|BolsaLogItem' src backend scripts --include='*.ts' --include='*.tsx' | grep -v '^src/lib/api.ts'`
Esperado: nenhuma linha.

- [ ] **Passo 2: tirar os dois trechos**, com os comentários `// ---- Bolsa de Valores ----`

- [ ] **Passo 3: provar que compila e que a catraca de escopo registra o motivo**

Rodar: `bunx tsc --noEmit -p . && bun test src scripts/original-intocado.test.ts`
Esperado: tsc sem erro. Se `original-intocado` reprovar por `src/lib/api.ts`, acrescentar
a exceção com o motivo escrito: `"as 3 ações mortas da Bolsa, sem nenhum chamador (fase
6, aprovado pelo dono em 14/12)"` — é assim que a decisão fica registrada no código.

- [ ] **Passo 4: commit**

```bash
git add src/lib/api.ts scripts/original-intocado.test.ts
git commit -m "limpeza: a Bolsa de Valores sai do cliente de API (sem chamador)"
```

---

### Task 7: o projeto A, escrito e não executado

**Arquivos:**
- Criar: `docs/superpowers/projetos/aposentar-versao-anterior.md`
- Modificar: `docs/superpowers/proximos-passos.md` (seção "Fase 6" e a tabela "Onde estamos")
- Modificar: `docs/beta-fundacoes.md` (seção "Fase 6 — limpeza")
- Modificar: `docs/superpowers/specs/2026-11-25-reorganizacao-do-app-design.md` (tabela 8)

O documento é o que o dono aciona dizendo **"quero manter apenas o beta e transformá-lo em
oficial"**. Ele tem de ser legível por quem nunca viu o projeto e conter, nesta ordem:

1. **A frase-gatilho**, em destaque, e o aviso de que nada ali roda antes dela.
2. **A porta de entrada: a prova de pleno funcionamento.** Item por item de
   `docs/superpowers/specs/2026-11-25-cobertura-funcionalidades.md` (664 linhas) e do
   `comparativo-original-beta.md`, cada um com "existe no Beta? provado por qual
   roteiro?". Enquanto um item estiver sem resposta, a versão anterior não sai do ar.
3. **A ordem de desligar:** chave do Beta em `obrigatorio` → esperar (o modo chega aos
   jogadores em até ~5 min + 60 s do cache do Worker + ~60 s de propagação do KV) → só
   então mexer em código.
4. **O que sai, e só então:** as telas antigas dentro das rotas (`social.tsx` 3.041,
   `tv.tsx` 3.005, `acervo.tsx` 2.157, `charts.tsx` 980, `index.tsx` 740 e as demais),
   `ChartsRealTime`, as rotas legadas viram redirecionamento, as 4 exceções do
   `anterior-igual`, o atributo `data-seguidores`, e por último o próprio
   `anterior-igual`, o `laco.sh`, as worktrees de base e a catraca `original-intocado`.
5. **O que só fica barato lá:** o anel de foco das pílulas da `ScrollRow` e a extração do
   player/presença/chat duplicado (`tv.tsx` + `ChatPecas.tsx` × `ChatBeta.tsx` +
   `useChatSala.ts`) — adiados pelo dono em 14/12 justamente por isso.
6. **O que se perde ao apertar o botão**, dito sem rodeio: some a rede de segurança do
   jogador (faixa "Versão anterior", "Voltar para a versão anterior") e some a catraca
   mais forte do projeto, que é a comparação com a versão anterior.

- [ ] **Passo 1: escrever `docs/superpowers/projetos/aposentar-versao-anterior.md`** com
      os 6 blocos acima, cada número desta fase medido, não estimado (aprendizado 24).

- [ ] **Passo 2: registrar a fase nos 3 documentos de sempre**

Em `proximos-passos.md`: a linha "6 — Limpeza" da tabela "Onde estamos" vira o estado
real, e nasce a seção "Fase 6" com a lista do que saiu (os 3 grupos, com os números), o
inventário dos 71 `adminDiag*` com a rota de cada um, as duas catracas novas, os dois
achados do ambiente (o clone cortado em 58 commits, que escondia que `3cb6b1cf` já estava
no main e deixava o `anterior-igual` sem base; e a catraca de escopo que estourava em
arquivo apagado) e os aprendizados de processo novos. Em `beta-fundacoes.md`: seção
"Fase 6 — limpeza" com o que a fase fixou. Na tabela 8 do spec: a linha 6 marcada com o
que ficou para o projeto A.

- [ ] **Passo 3: commit**

```bash
git add docs
git commit -m "docs: a fase 6 e o projeto que aposenta a versão anterior"
```

---

### Task 8: a esteira inteira, com a versão anterior comparada contra o main

**Arquivos:** nenhum (só o relatório, e o conserto do que ela achar)

É a prova da fase: a versão anterior tem de sair **idêntica** ao main de onde a fase
partiu, depois de 9 mil linhas apagadas.

- [ ] **Passo 1: subir a base em `:8798`** (a base desta fase é o main de partida,
      `3cb6b1cf`)

```bash
git worktree add /home/user/base-fase6 3cb6b1cf
ln -s /home/user/empirefinal/node_modules /home/user/base-fase6/node_modules
cd /home/user/base-fase6 && bun run build
scripts/laco.sh /home/user/base-fase6 8798
```

- [ ] **Passo 2: construir e subir o app em `:8799`**, nesta ordem (aprendizado 31)

Rodar: parar o laço do `:8799` se houver → `bun run build` → `scripts/laco.sh /home/user/empirefinal 8799` → esperar `/tv` responder.

- [ ] **Passo 3: conferir que não há esteira de pé antes de subir a sua** (aprendizado 35)

Rodar: `pgrep -af "conferir""-tv.sh"`
Esperado: nenhuma linha além do próprio `pgrep`. (O padrão vai partido em duas para o
vigia não se encontrar.)

- [ ] **Passo 4: rodar a esteira completa, solta, e ler só o resumo**

```bash
setsid nohup bash scripts/conferir-tv.sh > /tmp/claude-0/s/329945975833/scratchpad/esteira-fase-6.log 2>&1 &
```

Esperado ao fim: `TUDO OK`. Leva ~65 min. A única reprovação aceita é a passada de
contraste do app ESCURO (9 falhas pré-existentes, fora de escopo, decisão do dono em
13/12). Etapa derrubada por queda do servidor local: refazer só ela.

- [ ] **Passo 5: conferir que o `anterior-igual` mediu de verdade**

No log, cada etapa `anterior-igual` tem de dizer **0 diferenças** e citar as exceções
usadas. Rodada que não cita exceção nenhuma é rodada que não comparou: conferir os
servidores antes de dar por boa.

- [ ] **Passo 6: desmontar a base e commitar o relatório**

```bash
git worktree remove /home/user/base-fase6
git add docs && git commit -m "conferência: a esteira da fase 6 em TUDO OK"
```

---

## Autorrevisão (feita, 14/12)

1. **Cobertura da lista aprovada:** os 39 arquivos sem import (Tasks 3 e 4), os 71
   `adminDiag*` (Task 5) e as 42 linhas da Bolsa (Task 6). O `ChartsRealTime`, as rotas
   legadas e as telas antigas estão nomeados nos Global Constraints como fora de escopo,
   com o motivo, e reaparecem no projeto A (Task 7).
2. **Passos:** cada passo tem comando e resultado esperado. Os únicos blocos de código
   são os testes da Task 1 e a assinatura do resolvedor — o resto é apagar, e apagar se
   descreve com o comando que apaga.
3. **Nomes:** `arquivosSemUso()`, `temImportador()` e `PERMITIDOS` vêm de
   `scripts/importados.ts` nas Tasks 1, 2, 3 e 4, com a mesma grafia.
4. **Review Focus:** as 5 linhas têm dono — 1 e 2 na Task 1, 3 na Task 2, 4 na Task 5,
   5 na Task 6 com a prova final na Task 8.
5. **Proporção:** 8 tarefas para ~9.164 linhas apagadas e ~120 escritas (as duas
   catracas). O plano é maior que o código novo de propósito: o risco desta fase não está
   em escrever, está em apagar o arquivo errado.
