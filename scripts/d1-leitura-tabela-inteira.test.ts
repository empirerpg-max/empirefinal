// Catraca: leitura de TABELA INTEIRA em caminho de usuário só pode diminuir.
//
// O caso (30/12/2026, terceiro estouro do teto de 5 M de linhas lidas por dia):
// o consumo não vinha de um pico, vinha de consultas que leem a tabela toda
// (`SELECT * FROM musicas`, ~1.000 linhas) chamadas em caminhos quentes, com a
// única proteção sendo um cache por isolate — que no Cloudflare não é teto, é
// sorte. Nada no projeto reparava numa consulta dessas sendo acrescentada.
//
// Esta catraca conta quantas existem fora de código administrativo. O número só
// pode CAIR. Ao acrescentar uma, a pergunta não é "como faço a catraca passar",
// é "essa consulta precisa mesmo ler a tabela inteira num pedido de usuário?".
// Se precisar, ela vai atrás de um cache COMPARTILHADO (o KV, ver
// services/fotoCatalogoKv.ts), não de um cache de isolate.
import { test, expect } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const RAIZ = new URL("../backend/src/", import.meta.url).pathname;

/**
 * Quantas leituras de tabela inteira existem hoje fora de código de admin.
 *
 * Nasce no número MEDIDO (42 em 30/12/2026), não numa meta: catraca que reprova
 * o código de hoje vira ruído e alguém a desliga na primeira pressa. Ela existe
 * para o número só CAIR. Baixou? Grave o número novo aqui junto com a correção.
 * Subiu? Ver o cabeçalho.
 *
 * As maiores de hoje, para quem for atrás: `artistasD1.ts` (8),
 * `videosD1Sync.ts` (5), `empirePlayController.ts` (4, já atrás da foto do KV),
 * `chartsD1/repo.ts` (4) e `socialDbService.ts` (4, o feed sem LIMIT).
 */
const TETO = 42;

/** Arquivos que não são caminho de usuário: rotina de admin, migração, reparo. */
const FORA = /admin|migrar|migracao|rekey|reconciliacao|backfill|espelho|dump|fix|recuperar|limpar|conferir|testar|sentinela/i;

function arquivos(dir: string, achados: string[] = []): string[] {
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) {
      arquivos(caminho, achados);
    } else if (nome.endsWith(".ts") && !FORA.test(nome)) {
      achados.push(caminho);
    }
  }
  return achados;
}

/**
 * Uma consulta que varre a tabela: `FROM <tabela>` sem `WHERE` e sem `LIMIT`
 * até o fim da declaração. Não pega tudo (SQL montado em pedaços escapa), mas
 * pega a forma que causou este caso, e é determinística.
 */
export function leiturasDeTabelaInteira(sql: string): string[] {
  const achados: string[] = [];
  const re = /FROM\s+([a-z_][a-z0-9_]*)([^;`"']*)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(sql))) {
    const [, tabela, resto] = m;
    if (/\b(WHERE|LIMIT|JOIN)\b/i.test(resto)) continue;
    // Agregação lê a tabela toda, mas devolve uma linha e não vira JSON na tela:
    // não é o padrão que estourou o teto.
    const antes = sql.slice(Math.max(0, m.index - 200), m.index);
    // Só conta se for SQL de verdade: prosa de comentário ("vem from the ...")
    // casava com a regex e inflava o número.
    if (!/\bSELECT\b/i.test(antes)) continue;
    if (/\b(COUNT|SUM|MAX|MIN|AVG)\s*\(/i.test(antes)) continue;
    if (/sqlite_master|pragma/i.test(tabela)) continue;
    achados.push(tabela);
  }
  return achados;
}

test("a regex da catraca acha o padrão que estourou o teto", () => {
  expect(leiturasDeTabelaInteira("SELECT * FROM musicas")).toEqual(["musicas"]);
  expect(leiturasDeTabelaInteira("SELECT a FROM t WHERE x = ?")).toEqual([]);
  expect(leiturasDeTabelaInteira("SELECT a FROM t ORDER BY x LIMIT 10")).toEqual([]);
  expect(leiturasDeTabelaInteira("SELECT COUNT(*) AS n FROM t")).toEqual([]);
});

test("leitura de tabela inteira em caminho de usuário não pode aumentar", () => {
  const porArquivo: { arquivo: string; tabelas: string[] }[] = [];
  for (const caminho of arquivos(RAIZ)) {
    const tabelas = leiturasDeTabelaInteira(readFileSync(caminho, "utf-8"));
    if (tabelas.length) porArquivo.push({ arquivo: caminho.replace(RAIZ, ""), tabelas });
  }
  const total = porArquivo.reduce((s, a) => s + a.tabelas.length, 0);
  const detalhe = porArquivo
    .sort((a, b) => b.tabelas.length - a.tabelas.length)
    .map((a) => `${a.arquivo}: ${a.tabelas.join(", ")}`)
    .join("\n");
  expect(
    total,
    `Leituras de tabela inteira em caminho de usuário: ${total} (teto ${TETO}).\n` +
      `Se subiu, ver o cabeçalho de scripts/d1-leitura-tabela-inteira.test.ts.\n` +
      `Se baixou, grave o número novo em TETO.\n\n${detalhe}`,
  ).toBeLessThanOrEqual(TETO);
});
