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
// Regra 5 — BOTÃO SÓ COM ÍCONE E SEM NOME (catraca por arquivo).
//   `<button><Send /></button>`: quem usa leitor de tela ouve "botão" e mais nada. Vale para o
//   Voltar de uma tela, o Anterior/Próxima do player, os Enviar. A conferência olha o CONTEÚDO
//   INTEIRO do botão, não a abertura da tag: um `{enviando ? "Salvando..." : "Publicar"}` antes
//   do ícone É nome, e a primeira versão desta regra acusava esses botões por não olhar ali.
//   Tem nome quando: `aria-label`, `title`, `aria-labelledby`, um `sr-only`, ou qualquer texto
//   que sobre depois de tirar as tags de ícone.
//
// Regra 2 — PLACEHOLDER COMO ÚNICO RÓTULO (relatório).
//   `<input placeholder="Nome">` sem rótulo visível nem `aria-label`: o rótulo some assim que a
//   pessoa digita, e o leitor de tela pode não anunciar nada.
//
// Regra 3 — CAIXA ALTA ESPAÇADA (relatório).
//   `uppercase` com `tracking-` é a assinatura visual mais comum de interface gerada. No Empire ela
//   É da marca em vários lugares (selo BETA, "Só admin", títulos de seção — está no chart em
//   Accepted), então aqui é relatório, nunca catraca.
//
// Regra 6 — INTERPOLAÇÃO QUE IMPRIME "undefined" (relatório, contado por arquivo).
//   `{`${a} • Álbum ${f.album}`}` num filho de elemento: se `f.album` vier vazio o jogador lê
//   "Álbum undefined" (apareceu duas vezes de verdade, no Meu Império). Só olha o que o JSX
//   renderiza como TEXTO (expressão filha de elemento), nunca atributo (`src={`${a}/${b}`}`).
//   Acusa `${x.y}` / `${x?.y}` dentro de template, e `{x?.y}` solto, quando a expressão não tem
//   guarda (`?` ternário, `??`, `||`, `&&`). Não lê chamada de função nem `.length`.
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

/**
 * Fim da abertura de uma tag JSX que começa em `i`: o `>` no nível de fora.
 * Escrito à mão porque `<tag[^>]*>` ERRA em JSX: para no `>` da seta de
 * `onChange={(e) => ...}` e devolve meia tag. Foi assim que a regra do placeholder deixou
 * passar os campos de /tours e do chat da TV, que têm `onChange` antes do `placeholder`.
 * Conta chaves e pula o que está entre aspas.
 */
export function fimDaAbertura(txt: string, i: number): number {
  let chaves = 0;
  let aspas = "";
  for (let k = i; k < txt.length; k++) {
    const c = txt[k];
    if (aspas) {
      if (c === aspas && txt[k - 1] !== "\\") aspas = "";
      continue;
    }
    if (c === '"' || c === "'" || c === "`") aspas = c;
    else if (c === "{") chaves++;
    else if (c === "}") chaves--;
    else if (c === ">" && chaves === 0) return k;
  }
  return -1;
}

/** Cada tag `<nome ...>` do texto: seus atributos e onde a abertura acaba. */
function* tags(txt: string, nome: string): Generator<{ atributos: string; fim: number; inicio: number }> {
  const re = new RegExp(`<${nome}\\b`, "g");
  for (const m of txt.matchAll(re)) {
    const fim = fimDaAbertura(txt, m.index);
    if (fim < 0) continue;
    yield { atributos: txt.slice(m.index + nome.length + 1, fim), fim, inicio: m.index };
  }
}

/** Texto que um leitor de tela anunciaria: 2+ letras seguidas. */
const TEM_LETRAS = /[A-Za-zÀ-ÿ]{2,}/;
export function botaoSemNome(texto?: (rel: string) => string, lista?: string[]): Array<{ arquivo: string; icone: string; age: boolean }> {
  const ler = texto ?? ((rel: string) => readFileSync(join(RAIZ, rel), "utf8"));
  const out: Array<{ arquivo: string; icone: string; age: boolean }> = [];
  for (const rel of lista ?? arquivos()) {
    const txt = ler(rel);
    for (const { atributos, fim } of tags(txt, "button")) {
      if (/aria-label|aria-labelledby|\btitle=/.test(atributos)) continue;
      const corte = txt.indexOf("</button>", fim);
      if (corte < 0) continue;
      const dentro = txt.slice(fim + 1, corte);
      if (/<button\b/.test(dentro)) continue; // o fecho achado é de um botão de dentro
      if (/sr-only/.test(dentro)) continue;
      // Tira as tags (ícone e qualquer elemento) e os comentários; o que sobra é o que se lê.
      const sobra = dentro.replace(/<[^>]*>/g, " ").replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, " ");
      if (TEM_LETRAS.test(sobra)) continue;
      // Sobrou uma expressão: o rótulo pode ser dinâmico (`<RotuloPilula>{r}</RotuloPilula>`,
      // nas pílulas do Beta). Numa catraca vale mais deixar passar do que acusar quem fez certo.
      if (/\{[^}]*\w[^}]*\}/.test(sobra)) continue;
      const icone = dentro.match(/<([A-Z]\w+)/)?.[1];
      if (!icone) continue; // botão sem ícone e sem texto é outro problema, não este
      // `age`: tem ação. Sem ação é botão decorativo — outro defeito, que nome nenhum conserta.
      out.push({ arquivo: rel, icone, age: /onClick|onPointer|type="submit"/.test(atributos) });
    }
  }
  return out;
}

/** `<input>` cujo placeholder é o único rótulo. Não acusa quem tem aria-label, aria-labelledby ou id (que um <label htmlFor> pode citar). */
export function placeholderSemRotulo(texto?: (rel: string) => string, lista?: string[]): Array<{ arquivo: string; trecho: string }> {
  const ler = texto ?? ((rel: string) => readFileSync(join(RAIZ, rel), "utf8"));
  const out: Array<{ arquivo: string; trecho: string }> = [];
  for (const rel of lista ?? arquivos()) {
    const txt = ler(rel);
    for (const { atributos, inicio } of tags(txt, "input")) {
      if (!/placeholder=/.test(atributos)) continue;
      if (/aria-label|aria-labelledby|\bid=/.test(atributos)) continue;
      // Dentro de um <label> aberto: o texto do label É o rótulo, e o navegador liga os dois
      // sozinho. Sem isto a regra acusava quem fez certo (os dois campos do Beta, 15/12).
      const antes = txt.slice(0, inicio);
      if (antes.lastIndexOf("<label") > antes.lastIndexOf("</label>")) continue;
      const ph = atributos.match(/placeholder=(\{[^}]*\}|"[^"]*"|'[^']*')/)?.[1] ?? "";
      out.push({ arquivo: rel, trecho: `placeholder=${ph}`.replace(/\s+/g, " ").slice(0, 80) });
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

export type Achado = { linha: number; trecho: string };

/** Índice do `}` que fecha o `{` em `i`, pulando aspas e templates (com `${}` aninhado). -1 se não fecha. */
function fechaChave(txt: string, i: number): number {
  let prof = 0;
  for (let k = i; k < txt.length; k++) {
    const c = txt[k];
    if (c === '"' || c === "'") {
      for (k++; k < txt.length && txt[k] !== c; k++) if (txt[k] === "\\") k++;
    } else if (c === "`") {
      for (k++; k < txt.length && txt[k] !== "`"; k++) {
        if (txt[k] === "\\") k++;
        else if (txt[k] === "$" && txt[k + 1] === "{") {
          const f = fechaChave(txt, k + 1);
          if (f < 0) return -1;
          k = f;
        }
      }
    } else if (c === "{") prof++;
    else if (c === "}" && --prof === 0) return k;
  }
  return -1;
}

/** Tem guarda: `??`, `||`, `&&` ou `?` de ternário (o `?.` não conta). */
const TEM_GUARDA = /\?\?|\|\||&&|\?(?!\.)/;
const ACESSO = /[\w$)\]]\??\.[\w$]/;

function podeImprimirUndefined(expr: string): boolean {
  if (/<[A-Za-z]/.test(expr)) return false; // tem JSX dentro: os filhos dele são olhados à parte
  // `{x?.y}` solto
  if (/^\s*[\w$]+(\??\.[\w$]+)*\s*$/.test(expr)) return expr.includes("?.");
  // Esqueleto: o texto sem o miolo dos templates. Guarda no topo cobre o template inteiro.
  let esqueleto = "";
  const partes: string[] = [];
  for (let k = 0; k < expr.length; k++) {
    if (expr[k] !== "`") {
      esqueleto += expr[k];
      continue;
    }
    esqueleto += "``";
    for (k++; k < expr.length && expr[k] !== "`"; k++) {
      if (expr[k] === "$" && expr[k + 1] === "{") {
        const f = fechaChave(expr, k + 1);
        if (f < 0) return false;
        partes.push(expr.slice(k + 2, f));
        k = f;
      }
    }
  }
  if (TEM_GUARDA.test(esqueleto)) return false;
  return partes.some((p) => ACESSO.test(p) && !TEM_GUARDA.test(p) && !/\(/.test(p) && !/\.length\s*$/.test(p));
}

/** Props que não são texto de gente: classe, chave, endereço, estilo, `data-*`. */
const SEM_TEXTO = /^(?:aria-.*|class(?:Name)?|key|src|href|to|id|style|name|type|value|data-.*)$/;

/** Do `>` em `desde` até o próximo `<`: as expressões `{...}` que são texto filho. */
function achaFilhos(fonte: string, desde: number, out: Achado[], vistos: Set<number>): void {
  for (let k = desde + 1; k < fonte.length && fonte[k] !== "<"; k++) {
    if (fonte[k] !== "{") continue;
    const f = fechaChave(fonte, k);
    if (f < 0) return;
    const expr = fonte.slice(k + 1, f);
    if (!vistos.has(k) && podeImprimirUndefined(expr)) {
      vistos.add(k);
      out.push({ linha: fonte.slice(0, k).split("\n").length, trecho: `{${expr}}`.replace(/\s+/g, " ").slice(0, 80) });
    }
    k = f;
  }
}

/** Expressões `{...}` que são FILHAS de elemento JSX (texto visível), não atributo. */
export function regra6(fonte: string): Achado[] {
  const out: Achado[] = [];
  const vistos = new Set<number>();
  // Filhos que vêm DEPOIS de um elemento (`<b>x</b> · {faixa?.album}`) começam no `>` do fecho.
  for (const m of fonte.matchAll(/<\/[A-Za-z][\w.]*\s*>/g)) achaFilhos(fonte, m.index + m[0].length - 1, out, vistos);
  for (const m of fonte.matchAll(/<([A-Za-z][\w.]*)(?=[\s>/])/g)) {
    // `useState<string | null>(`: `<` colado numa palavra é genérico de TS, não tag.
    if (m.index > 0 && /[\w$)\]]/.test(fonte[m.index - 1])) continue;
    const fim = fimDaAbertura(fonte, m.index);
    if (fim < 0) continue;
    // Prop de COMPONENTE (`<Linha apoio={`${a} • Álbum ${f.album}`} />`): o componente a desenha
    // como texto. Só vale template com palavra solta no meio (texto de gente) e prop que não é
    // classe/chave/endereço; atributo de tag nativa (`<img src=...>`) nunca entra.
    if (/[A-Z]/.test(m[1][0])) {
      const abertura = fonte.slice(m.index, fim);
      for (const a of abertura.matchAll(/\s([\w-]+)=\{/g)) {
        const ini = m.index + a.index + a[0].length - 1;
        if (SEM_TEXTO.test(a[1]) || vistos.has(ini)) continue;
        const f = fechaChave(fonte, ini);
        if (f < 0 || f > fim) continue;
        const expr = fonte.slice(ini + 1, f);
        if (!/^\s*`/.test(expr) || !/[A-Za-zÀ-ÿ]{3,}/.test(expr.replace(/\$\{[^}]*\}/g, " "))) continue;
        if (podeImprimirUndefined(expr)) {
          vistos.add(ini);
          out.push({ linha: fonte.slice(0, ini).split("\n").length, trecho: `${a[1]}={${expr}}`.replace(/\s+/g, " ").slice(0, 80) });
        }
      }
    }
    if (fonte[fim - 1] === "/") continue;
    achaFilhos(fonte, fim, out, vistos);
  }
  return out;
}

/** Quantos achados da regra 6 por arquivo. */
export function interpolacaoUndefined(texto?: (rel: string) => string, lista?: string[]): Record<string, number> {
  const ler = texto ?? ((rel: string) => readFileSync(join(RAIZ, rel), "utf8"));
  const fora: Record<string, number> = {};
  for (const rel of lista ?? arquivos()) {
    const n = regra6(ler(rel)).length;
    if (n > 0) fora[rel] = n;
  }
  return fora;
}

/** Quantos por arquivo, para catraca de "nenhum arquivo ganha mais". */
function porArquivo(itens: Array<{ arquivo: string }>): Record<string, number> {
  const r: Record<string, number> = {};
  for (const i of itens) r[i.arquivo] = (r[i.arquivo] ?? 0) + 1;
  return r;
}

const chave = (e: ErroMudo) => `${e.arquivo} :: ${e.estado}`;

if (import.meta.main) {
  const args = process.argv.slice(2);
  const agora = erroViraVazio();

  const engolido = erroEngolido();
  const semRotulo = porArquivo(placeholderSemRotulo());
  const semNome = porArquivo(botaoSemNome().filter((b) => b.age));
  if (args.includes("--gravar")) {
    writeFileSync(
      ARQUIVO_CATRACA,
      JSON.stringify({ erroViraVazio: agora.map(chave), erroEngolido: engolido, placeholderSemRotulo: semRotulo, botaoSemNome: semNome }, null, 2) + "\n",
    );
    const soma = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
    console.log(`Gravado: ${agora.length} erro(s) nunca mostrado(s); ${soma(engolido)} engolido(s); ${soma(semRotulo)} campo(s) sem rótulo; ${soma(semNome)} botão(ões) sem nome.`);
    process.exit(0);
  }

  type Gravado = {
    erroViraVazio: string[];
    erroEngolido: Record<string, number>;
    placeholderSemRotulo: Record<string, number>;
    botaoSemNome: Record<string, number>;
  };
  const vazio: Gravado = { erroViraVazio: [], erroEngolido: {}, placeholderSemRotulo: {}, botaoSemNome: {} };
  const gravado: Gravado = (() => {
    try {
      return { ...vazio, ...JSON.parse(readFileSync(ARQUIVO_CATRACA, "utf8")) };
    } catch {
      return vazio;
    }
  })();
  /** Arquivos que ganharam mais do que tinham. */
  const piorou = (agora: Record<string, number>, antes: Record<string, number>) =>
    Object.entries(agora).filter(([f, n]) => n > (antes[f] ?? 0));
  const soma = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
  const antes = gravado.erroViraVazio ?? [];

  console.log("== Regra 2: campo sem rótulo nenhum (CATRACA por arquivo) ==");
  const piores2 = piorou(semRotulo, gravado.placeholderSemRotulo);
  console.log(`  ${soma(semRotulo)} em ${Object.keys(semRotulo).length} arquivo(s)`);
  for (const [f, n] of piores2) console.log(`  PIOROU  ${f}: ${gravado.placeholderSemRotulo[f] ?? 0} -> ${n}`);

  console.log("\n== Regra 5: botão só-ícone que age, sem nome (CATRACA por arquivo) ==");
  const piores5 = piorou(semNome, gravado.botaoSemNome);
  console.log(`  ${soma(semNome)} em ${Object.keys(semNome).length} arquivo(s)`);
  for (const [f, n] of piores5) console.log(`  PIOROU  ${f}: ${gravado.botaoSemNome[f] ?? 0} -> ${n}`);

  const ca = caixaAltaEspacada();
  const total = Object.values(ca).reduce((s, n) => s + n, 0);
  console.log(`\n== Regra 3: caixa alta espaçada (relatório; parte é da marca, ver o chart) ==\n  ${total} uso(s) em ${Object.keys(ca).length} arquivo(s)`);

  const r6 = interpolacaoUndefined();
  console.log(`\n== Regra 6: interpolação que pode imprimir "undefined" em texto visível (relatório) ==\n  ${soma(r6)} em ${Object.keys(r6).length} arquivo(s)`);
  for (const [f, n] of Object.entries(r6)) console.log(`  ${f}: ${n}`);

  console.log("\n== Regra 4: erro engolido (`catch` só com console) (CATRACA por arquivo) ==");
  const piores = piorou(engolido, gravado.erroEngolido);
  console.log(`  ${soma(engolido)} em ${Object.keys(engolido).length} arquivo(s)`);
  for (const [f, n] of piores) console.log(`  PIOROU  ${f}: ${gravado.erroEngolido[f] ?? 0} -> ${n}`);

  console.log('\n== Regra 1: erro gravado e nunca mostrado (CATRACA) ==');
  for (const e of agora) console.log(`  ${antes.includes(chave(e)) ? "conhecido" : "NOVO     "}  ${chave(e)}  [${e.motivo}]`);
  const novos = agora.filter((e) => !antes.includes(chave(e)));
  if (piores.length + piores2.length + piores5.length > 0) {
    console.log(`\nPIOROU: ${piores.length} arquivo(s) engolindo mais erro, ${piores2.length} com mais campo sem rótulo, ${piores5.length} com mais botão sem nome.`);
    console.log("Campo sem rótulo e botão só-ícone sem nome: quem usa leitor de tela ouve \"editar texto\" e \"botão\", e mais nada.");
    process.exit(1);
  }
  if (novos.length > 0) {
    console.log(`\nPIOROU: ${novos.length} estado(s) de erro novo(s) que o jogador nunca vê.`);
    console.log('Quem grava um estado de erro tem de desenhá-lo (ex.: <LoadErrorState onRetry={...} />).');
    process.exit(1);
  }
  console.log(`\nOK: ${agora.length} (catraca: ${antes.length}). O número só pode cair.`);
}
