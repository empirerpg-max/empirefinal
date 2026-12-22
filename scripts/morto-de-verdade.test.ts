// Catraca da fase 6: nenhum arquivo de `src/` ou `backend/src/` sem ninguém que o importe.
//
// A fase 6 apagou 110 arquivos que ninguém importava. Esta catraca existe para que a
// limpeza não precise ser refeita na fase que vem: arquivo morto NOVO reprova, e o total
// só pode cair. A linha de base fica em `scripts/morto-de-verdade.json` (mesmo padrão de
// `cor-sem-token.json` e `leituras-sem-faixa.json`).
//
// Depois de apagar algo, regravar a base:
//   bun -e 'import {arquivosSemUso,PERMITIDOS} from "./scripts/importados"; console.log(JSON.stringify(arquivosSemUso().filter(f=>!PERMITIDOS.includes(f)),null,2))' > scripts/morto-de-verdade.json
//
// Provada por mutação (aprendizado 29: prova que não morde é pior que prova nenhuma):
// criar um `src/lib/morto-de-mentira.ts` tem de reprovar o terceiro teste daqui.
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { arquivosSemUso, PERMITIDOS } from "./importados";

const RAIZ = join(import.meta.dir, "..");
const base = JSON.parse(readFileSync(join(RAIZ, "scripts/morto-de-verdade.json"), "utf8")) as string[];

describe("catraca: nenhum arquivo morto em src/ e backend/src/", () => {
  test("as entradas do framework existem e são permitidas", () => {
    // Elas NÃO são importadas por ninguém — o TanStack Start as acha por convenção.
    // Sem esta permissão a catraca mandaria apagar o cliente e o servidor do app.
    expect(PERMITIDOS).toEqual(["src/client.tsx", "src/server.ts"]);
    for (const f of PERMITIDOS) expect(existsSync(join(RAIZ, f))).toBe(true);
  });

  test("o resolvedor enxerga import() dinâmico", () => {
    // Todo o Beta é alcançado por `lazy(() => import(...))`. Um resolvedor que só
    // olhasse `from "..."` leria o Beta inteiro como morto.
    expect(arquivosSemUso()).not.toContain("src/components/Charts/beta/ChartsBeta.tsx");
  });

  test("nenhum arquivo morto NOVO (o número só pode cair)", () => {
    const agora = arquivosSemUso().filter((f) => !PERMITIDOS.includes(f));
    expect(agora.filter((f) => !base.includes(f))).toEqual([]);
    expect(agora.length).toBeLessThanOrEqual(base.length);
  });
});

// Rota apagada deixa rastro em OUTRO lugar: o `supportedPaths` de
// `backend/src/routes/api.ts` é o portão que diz "esta rota existe". Entrada que ficou
// sem ramo passa o portão, cai no `default: return null` e o Worker devolve a PÁGINA em
// vez de JSON — e ainda gasta uma leitura de KV no `barrarSeBloqueado`. Achado pela
// revisão da fase 6 à mão; virou checagem (pedido do dono: o que a revisão achar à mão
// vira script). O piso de 30 é a dívida herdada, medida em 3cb6b1cf: só pode cair.
describe("catraca: rota no portão sem ramo que a atenda", () => {
  const ORFAS_HERDADAS = 30;

  const semRamo = () => {
    const s = readFileSync(join(RAIZ, "backend/src/routes/api.ts"), "utf8");
    const bloco = s.match(/supportedPaths\s*=\s*new Set\(\s*\[(.*?)\]\s*\)/s);
    expect(bloco, "não achei o Set supportedPaths em api.ts").not.toBeNull();
    const portao = new Set([...bloco![1].matchAll(/"([^"]+)"/g)].map((m) => m[1]));
    const ramos = new Set([...s.matchAll(/url\.pathname === "([^"]+)"/g)].map((m) => m[1]));
    return [...portao].filter((p) => !ramos.has(p)).sort();
  };

  test(`no máximo as ${ORFAS_HERDADAS} herdadas (o número só pode cair)`, () => {
    expect(semRamo().length).toBeLessThanOrEqual(ORFAS_HERDADAS);
  });

  test("nenhuma rota de diagnóstico apagada ficou no portão", () => {
    expect(semRamo().filter((p) => /\/diag/.test(p))).toEqual([]);
  });
});
