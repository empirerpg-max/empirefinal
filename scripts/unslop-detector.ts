#!/usr/bin/env bun
// Detector do unslop: padrões que a visita de 01/12 teve de achar À MÃO viram checagem automática
// (regra do CLAUDE.md, "melhorar a cada rodada"). Roda em segundos, sem servidor e sem rede.
//
// Uso: bun scripts/unslop-detector.ts [--gravar]
//
// Regra 1 — ERRO VIRA VAZIO (catraca dura: o número só pode cair).
//   O defeito Crítico que a visita achou: o componente GRAVA um estado de erro quando a leitura
//   falha, mas nunca o RENDERIZA, então cai no mesmo ramo do "vazio" e o app diz ao jogador
//   "Nenhuma faixa salva ainda" quando na verdade não conseguiu ler nada. Mentir sobre os dados da
//   pessoa é o pior tipo de slop.
//   A conferência é POR VARIÁVEL, não por arquivo (a primeira versão era por arquivo e deu 10
//   falsos positivos: achava que `streamError &&` e `publicasError ?` não eram leitura).
//     a) LoadState: o arquivo escreve `status: "error"` e em lugar nenhum compara com "error".
//     b) Booleano: existe `setFooErro(true)` e `fooErro` não aparece em nenhuma outra linha além
//        da declaração `useState` e das próprias chamadas `setFooErro(...)`. Quem trata o erro
//        necessariamente lê a variável em algum ponto para desenhar.
//
// Regra 4 — ERRO ENGOLIDO (catraca por arquivo: nenhum arquivo pode ganhar mais).
//   O terceiro Crítico de 01/12 tinha outra forma, que a Regra 1 não pega: o `catch` não grava
//   estado nenhum, só `console.error`. A lista fica vazia e o painel diz "Nenhuma notificação
//   ainda" — mesma mentira, sem estado para detectar. Aqui não dá para exigir conserto de todos:
//   parte dos 29 é efeito secundário (medir uso, haptic) onde engolir é a escolha certa. Então a
//   catraca é "nenhum arquivo ganha um novo", para uma tela nova não nascer engolindo erro.
//
// Regra 2 — PLACEHOLDER COMO ÚNICO RÓTULO (relatório).
//   `<input placeholder="Nome">` sem rótulo visível nem `aria-label`: o rótulo some assim que a
//   pessoa digita, e o leitor de tela pode não anunciar nada.
//
// Regra 3 — CAIXA ALTA ESPAÇADA (relatório).
//   `uppercase` com `tracking-` é a assinatura visual mais comum de interface gerada. No Empire ela
//   É da marca em vários lugares (selo BETA, "Só admin", títulos de seção — está no chart em
//   Accepted), então aqui é relatório, nunca catraca.
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const RAIZ = new URL("../src/", import.meta.url).pathname;
export const ARQUIVO_CATRACA = new URL("./navegador/unslop-erro-vira-vazio.json", import.meta.url).pathname;
// Pastas de código de terceiros copiado verbatim (mesma isenção de cor-sem-token.ts).
const VERBATIM = ["liquid-glass"];

export function arquivos(dir = RAIZ): string[] {
  const out: string[] = [];
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) {
      if (!VERBATIM.includes(nome)) out.push(...arquivos(caminho));
    } else if (/\.tsx?$/.test(nome) && !/\.test\.tsx?$/.test(nome)) out.push(relative(RAIZ, caminho));
  }
  return out.sort();
}

const GRAVA_LOADSTATE = /status:\s*["']error["']/;
const LE_LOADSTATE = /["']error["']\s*[=!]==|[=!]==\s*["']error["']|\bcase\s+["']error["']/;
const GRAVA_BOOL = /\bset([A-Za-z0-9_]*(?:[Ee]rro|[Ee]rror)[A-Za-z0-9_]*)\s*\(\s*true\s*\)/g;

/** Um estado de erro gravado e nunca mostrado. */
export type ErroMudo = { arquivo: string; estado: string; motivo: "load-state" | "booleano" };

export function erroViraVazio(texto?: (rel: string) => string, lista?: string[]): ErroMudo[] {
  const ler = texto ?? ((rel: string) => readFileSync(join(RAIZ, rel), "utf8"));
  const out: ErroMudo[] = [];
  for (const rel of lista ?? arquivos()) {
    const txt = ler(rel);

    // (a) LoadState com status: "error" que ninguém testa.
    if (GRAVA_LOADSTATE.test(txt) && !LE_LOADSTATE.test(txt)) {
      out.push({ arquivo: rel, estado: 'status: "error"', motivo: "load-state" });
    }

    // (b) Booleano de erro que ninguém lê.
    const setters = new Set<string>();
    for (const m of txt.matchAll(GRAVA_BOOL)) setters.add(m[1]);
    for (const nome of setters) {
      const variavel = nome[0].toLowerCase() + nome.slice(1);
      const usos = txt
        .split("\n")
        .map((linha, i) => ({ linha, i }))
        // Tira as chamadas do próprio setter, para sobrar só a leitura.
        .filter(({ linha }) => new RegExp(`\\b${variavel}\\b`, "i").test(linha.replace(new RegExp(`\\bset${nome}\\s*\\(`, "g"), "")))
        // Tira a linha da declaração (`const [x, setX] = useState`), que não é leitura.
        .filter(({ linha }) => !/useState|useRef|useMemo\(/.test(linha));
      if (usos.length === 0) out.push({ arquivo: rel, estado: variavel, motivo: "booleano" });
    }
  }
  return out.sort((a, b) => (a.arquivo + a.estado).localeCompare(b.arquivo + b.estado));
}

/** `catch` cujo corpo inteiro é uma linha de console: o erro não vira estado nem aviso. */
const ENGOLIDO = /catch\s*\([^)]*\)\s*\{\s*console\.\w+\([^;]*\);?\s*\}/g;
export function erroEngolido(texto?: (rel: string) => string, lista?: string[]): Record<string, number> {
  const ler = texto ?? ((rel: string) => readFileSync(join(RAIZ, rel), "utf8"));
  const fora: Record<string, number> = {};
  for (const rel of lista ?? arquivos()) {
    const n = (ler(rel).match(ENGOLIDO) || []).length;
    if (n > 0) fora[rel] = n;
  }
  return fora;
}

const INPUT = /<input\b[^>]*>/g;
/** `<input>` cujo placeholder é o único rótulo. Não acusa quem tem aria-label, aria-labelledby ou id (que um <label htmlFor> pode citar). */
export function placeholderSemRotulo(texto?: (rel: string) => string, lista?: string[]): Array<{ arquivo: string; trecho: string }> {
  const ler = texto ?? ((rel: string) => readFileSync(join(RAIZ, rel), "utf8"));
  const out: Array<{ arquivo: string; trecho: string }> = [];
  for (const rel of lista ?? arquivos()) {
    for (const tag of ler(rel).match(INPUT) ?? []) {
      if (!/placeholder=/.test(tag)) continue;
      if (/aria-label|aria-labelledby|\bid=/.test(tag)) continue;
      out.push({ arquivo: rel, trecho: tag.replace(/\s+/g, " ").slice(0, 110) });
    }
  }
  return out;
}

const CAIXA_ALTA = /class(?:Name)?=["'`][^"'`]*(?:\buppercase\b[^"'`]*\btracking-|\btracking-[^"'`]*\buppercase\b)[^"'`]*["'`]/g;
/** Quantas vezes cada arquivo usa caixa alta espaçada. */
export function caixaAltaEspacada(texto?: (rel: string) => string, lista?: string[]): Record<string, number> {
  const ler = texto ?? ((rel: string) => readFileSync(join(RAIZ, rel), "utf8"));
  const fora: Record<string, number> = {};
  for (const rel of lista ?? arquivos()) {
    const n = (ler(rel).match(CAIXA_ALTA) || []).length;
    if (n > 0) fora[rel] = n;
  }
  return fora;
}

const chave = (e: ErroMudo) => `${e.arquivo} :: ${e.estado}`;

if (import.meta.main) {
  const args = process.argv.slice(2);
  const agora = erroViraVazio();

  const engolido = erroEngolido();
  if (args.includes("--gravar")) {
    writeFileSync(ARQUIVO_CATRACA, JSON.stringify({ erroViraVazio: agora.map(chave), erroEngolido: engolido }, null, 2) + "\n");
    console.log(`Gravado: ${agora.length} erro(s) nunca mostrado(s); ${Object.values(engolido).reduce((a, b) => a + b, 0)} engolido(s) em ${Object.keys(engolido).length} arquivo(s).`);
    process.exit(0);
  }

  const gravado: { erroViraVazio: string[]; erroEngolido: Record<string, number> } = (() => {
    try {
      return JSON.parse(readFileSync(ARQUIVO_CATRACA, "utf8"));
    } catch {
      return { erroViraVazio: [], erroEngolido: {} };
    }
  })();
  const antes = gravado.erroViraVazio ?? [];

  console.log("== Regra 2: placeholder como único rótulo (relatório) ==");
  const ph = placeholderSemRotulo();
  console.log(ph.length === 0 ? "  nenhum" : ph.map((x) => `  ${x.arquivo}: ${x.trecho}`).join("\n"));

  const ca = caixaAltaEspacada();
  const total = Object.values(ca).reduce((s, n) => s + n, 0);
  console.log(`\n== Regra 3: caixa alta espaçada (relatório; parte é da marca, ver o chart) ==\n  ${total} uso(s) em ${Object.keys(ca).length} arquivo(s)`);

  console.log("\n== Regra 4: erro engolido (`catch` só com console) (CATRACA por arquivo) ==");
  const piores = Object.entries(engolido).filter(([f, n]) => n > (gravado.erroEngolido?.[f] ?? 0));
  const totalEng = Object.values(engolido).reduce((a, b) => a + b, 0);
  console.log(`  ${totalEng} em ${Object.keys(engolido).length} arquivo(s)`);
  for (const [f, n] of piores) console.log(`  PIOROU  ${f}: ${gravado.erroEngolido?.[f] ?? 0} -> ${n}`);

  console.log('\n== Regra 1: erro gravado e nunca mostrado (CATRACA) ==');
  for (const e of agora) console.log(`  ${antes.includes(chave(e)) ? "conhecido" : "NOVO     "}  ${chave(e)}  [${e.motivo}]`);
  const novos = agora.filter((e) => !antes.includes(chave(e)));
  if (piores.length > 0) {
    console.log(`\nPIOROU: ${piores.length} arquivo(s) engolindo mais erro que antes.`);
    console.log("Um `catch` que só escreve no console deixa o jogador com uma tela que mente.");
    process.exit(1);
  }
  if (novos.length > 0) {
    console.log(`\nPIOROU: ${novos.length} estado(s) de erro novo(s) que o jogador nunca vê.`);
    console.log('Quem grava um estado de erro tem de desenhá-lo (ex.: <LoadErrorState onRetry={...} />).');
    process.exit(1);
  }
  console.log(`\nOK: ${agora.length} (catraca: ${antes.length}). O número só pode cair.`);
}
