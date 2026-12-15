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
// de superfície ele some no ORIGINAL — então também não pode crescer. Hoje são 114; virar
// token é pendência, não urgência (no claro, tinta escura sobre botão de cor continua legível).

const BRANCO = /\btext-white(\/\d+)?\b/g;
const PRETO = /\btext-black(\/\d+)?\b/g;

// Único branco cru que fica, com motivo escrito.
const MOTIVO: Record<string, string> = {
  "src/routes/__root.tsx":
    "placeholder:text-white/10 do campo de código: marca d'água decorativa, não é texto a ler",
};
const TETO_BRANCO = 1;
const TETO_PRETO = 114;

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
    const n = (readFileSync(a, "utf8").match(re) || []).length;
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
