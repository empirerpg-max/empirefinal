import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// 15/12 — a folha Info (a nota do artista num lançamento) apareceu para o dono com o texto
// todo branco sobre a folha clara. A catraca `branco-sobre-superficie.test.ts` não via, porque
// só olha o caso em que o fundo e a cor estão no MESMO elemento; ali o fundo está no ancestral.
// A auditoria de navegador também não via, porque aquela folha é CAMADA, não rota, e a catraca
// de cobertura (`rota-sem-cena.test.ts`) só conta rota.
//
// Em vez de uma terceira catraca parcial, esta fecha a regra do CLAUDE.md pela raiz: no app
// não existe `text-white` cru. Todo branco é token — `texto-sobre-midia` quando está por cima
// de foto/vídeo/degradê (mesmo valor nos dois temas) ou `texto-principal` quando está sobre
// fundo do app (muda com o tema). No ORIGINAL os dois valem o mesmo branco de sempre, e é
// `original-intocado.test.ts` que prova que nada mudou de pixel lá.
//
// `text-black` entra junto, com o seu próprio teto: hoje é sempre tinta escura sobre botão de
// cor (verde, âmbar), onde funciona nos dois temas, mas se alguém escrever um novo sobre fundo
// de superfície ele some no ORIGINAL — então também não pode crescer. Virar token é pendência,
// não urgência (no claro, tinta escura sobre botão de cor continua legível).

// 15/12 (noite) — a fase 7 entrou no main com os componentes `liquid-glass/`, escritos no outro
// idioma de tema: `text-neutral-900 dark:text-white` em vez de token. A catraca reprovou, e
// estava ERRADA: aquilo funciona nos dois temas por construção. O que ela contava eram três
// coisas que não são o defeito:
//
//   1. `text-white` dentro de COMENTÁRIO (o exemplo de uso no topo de `glass-card.tsx`);
//   2. `dark:text-white` — a variante de tema, que só pinta no ORIGINAL;
//   3. branco cru num `className` que TAMBÉM tem `dark:text-…` (o par claro/escuro) ou um fundo
//      de cor fixa (`bg-[#3291FF]`), que é a regra 3 do CLAUDE.md: em cima de cor que não muda
//      de tema, o texto também não muda.
//
// O defeito continua contado: branco ou preto cru, em código, sem par de tema e sem fundo fixo —
// que é exatamente o caso da folha Info. `hover:text-white` segue contando (era um dos defeitos
// daquela folha): a isenção é só de `dark:`, a variante que o tema liga e desliga.
//
// Contando assim, o teto do preto cai de 114 para 97 (dos 104 no arquivo, 7 são par de tema ou
// fundo fixo). O teto antigo tinha virado folga de 17 — teto frouxo não é catraca.

const BRANCO = /\btext-white(\/\d+)?\b/g;
const PRETO = /\btext-black(\/\d+)?\b/g;

// Único branco cru que fica, com motivo escrito.
const MOTIVO: Record<string, string> = {
  "src/routes/__root.tsx":
    "placeholder:text-white/10 do campo de código: marca d'água decorativa, não é texto a ler",
};
const TETO_BRANCO = 1;
const TETO_PRETO = 97;

/** Tira comentário de linha e de bloco, para não contar exemplo de uso escrito em comentário. */
function semComentario(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
}

/** O pedaço de `className` em volta da posição: entre as aspas (ou crases) que o cercam. */
function trechoDaClasse(src: string, i: number): string {
  const ini = Math.max(
    src.lastIndexOf('"', i),
    src.lastIndexOf("'", i),
    src.lastIndexOf("`", i),
  );
  const fim = Math.min(
    ...['"', "'", "`"].map((q) => {
      const j = src.indexOf(q, i);
      return j === -1 ? src.length : j;
    }),
  );
  return src.slice(ini === -1 ? 0 : ini, fim);
}

function varrer(re: RegExp): { arquivo: string; n: number }[] {
  const arquivos: string[] = [];
  (function anda(d: string) {
    for (const e of readdirSync(d)) {
      const p = join(d, e);
      if (statSync(p).isDirectory()) anda(p);
      else if (p.endsWith(".tsx") || p.endsWith(".ts")) arquivos.push(p);
    }
  })("src");
  const out: { arquivo: string; n: number }[] = [];
  for (const a of arquivos) {
    const src = semComentario(readFileSync(a, "utf8"));
    let n = 0;
    for (const m of src.matchAll(re)) {
      const i = m.index ?? 0;
      // `dark:text-white`, e também cadeia longa como `dark:[[data-x]_&]:text-white`: a
      // variante de tema só pinta no ORIGINAL. Olha a classe INTEIRA (do espaço/aspas até aqui),
      // não só os 5 caracteres anteriores, senão a cadeia longa escapa.
      const classe = src.slice(0, i).split(/[\s"'`{}]/).pop() ?? "";
      if (classe.includes("dark:")) continue;
      const trecho = trechoDaClasse(src, i);
      // Par claro/escuro no mesmo className, ou fundo de cor fixa (hex/rgb) atrás do texto.
      if (/dark:text-/.test(trecho)) continue;
      if (/bg-\[(#|rgb)/.test(trecho)) continue;
      n++;
    }
    if (n) out.push({ arquivo: a, n });
  }
  return out;
}

describe("sem cor crua branca ou preta no app", () => {
  test(`no máximo ${TETO_BRANCO} text-white cru, e só o que tem motivo escrito`, () => {
    const achados = varrer(BRANCO);
    const total = achados.reduce((s, a) => s + a.n, 0);
    const semMotivo = achados.filter((a) => !MOTIVO[a.arquivo]);
    expect(
      semMotivo.map((a) => `${a.arquivo} (${a.n})`).join("\n") || "nenhum",
    ).toBe("nenhum");
    expect(total).toBeLessThanOrEqual(TETO_BRANCO);
  });

  test(`no máximo ${TETO_PRETO} text-black cru (não pode crescer)`, () => {
    const total = varrer(PRETO).reduce((s, a) => s + a.n, 0);
    expect(total).toBeLessThanOrEqual(TETO_PRETO);
  });
});
