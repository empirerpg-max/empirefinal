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
