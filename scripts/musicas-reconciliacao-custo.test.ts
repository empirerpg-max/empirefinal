// Reconciliação Musicas planilha -> D1: prova de que rodada SEM mudança não grava nada.
//
// Por que este teste existe: em 09/12 o cron de 10 min regravava o catálogo inteiro a cada
// rodada. Cada música custa 5 linhas gravadas no D1 (a tabela + 4 índices), então ~1.000
// músicas x 144 rodadas = ~738 mil linhas/dia contra um limite diário de 100 mil — a conta
// estourou em 95% num e-mail da Cloudflare. Os testes de unidade cobrem a assinatura; este
// cobre a LIGAÇÃO (é lá que o bug morava): roda a função de verdade contra um SQLite de
// verdade, com o schema de verdade, e conta o que foi gravado.
//
// Uso: scripts/rodar-testes-isolados.sh scripts/musicas-reconciliacao-custo.test.ts
import { test, expect, beforeEach, mock } from "bun:test";
import { instalarFakeD1 } from "./helpers/fakeD1";

const R = new URL("../backend/src/", import.meta.url).pathname;

/** A planilha que o teste finge ter. Trocada à vontade entre as rodadas. */
let planilha: string[][] = [];

// O módulo real é importado ANTES do mock (importá-lo de dentro da fábrica trava o teste) e
// só as duas leituras do Google são trocadas — normalizeText, parseDateToIso etc. continuam
// os de verdade, senão o teste não provaria nada sobre a comparação.
// Os módulos reais são importados ANTES dos mocks (importar de dentro da fábrica trava o
// teste) e só as DUAS leituras do Google são trocadas — normalizeText, parseDateToIso,
// musicaDaLinhaPlanilha etc. continuam os de verdade, senão o teste não provaria nada sobre
// a comparação. Sem isto o teste sai pra rede de verdade buscar a planilha.
const realSheets = await import(R + "services/googleSheetsService.ts");
const realMigrar = await import(R + "controllers/adminMigrarMusicasD1Controller.ts");
mock.module(R + "services/googleSheetsService.ts", () => ({
  ...realSheets,
  readValuesFresh: async () => planilha,
}));
mock.module(R + "controllers/adminMigrarMusicasD1Controller.ts", () => ({
  ...realMigrar,
  lerExtrasMusicas: async () => new Map(), // aba Extra_Musicas: vazia neste teste
}));
mock.module(R + "services/logSistemaService.ts", () => ({
  registrarLogSistema: async () => {},
  traduzirErroEscrita: () => ({ causaProvavel: "", comoResolver: "" }),
}));

const { MUSICAS_CREATE_STATEMENTS } = await import(R + "services/musicasDbService.ts");
const { reconciliarMusicasD1 } = await import(R + "services/musicasReconciliacaoD1.ts");

/** Linha da aba Musicas nas colunas que `musicaDaLinhaPlanilha` lê. */
function linhaPlanilha(n: number, over: Record<number, string> = {}): string[] {
  const r = Array.from({ length: 31 }, () => "");
  r[0] = "01/01/2026";              // A data
  r[1] = `topico-${n}`;             // B id do tópico
  r[4] = `letra da ${n}`;           // E
  r[7] = `MUSICA ${n}`;             // H título
  r[10] = `ALBUM ${n % 7}`;         // K álbum
  r[11] = "3";                      // L weeks
  r[13] = `ARTISTA ${n % 5}`;       // N act principal
  r[20] = String(n);                // U ordem
  r[25] = `EMP${String(n).padStart(3, "0")}`; // Z código único
  for (const [i, v] of Object.entries(over)) r[Number(i)] = v;
  return r;
}

const CABECALHO = Array.from({ length: 31 }, (_, i) => `col${i}`);
const TOTAL = 120; // acima de MINIMO_LINHAS_PLANILHA (100), senão a reconciliação se recusa

let sqlite: any;
let db: any;
beforeEach(async () => {
  sqlite = instalarFakeD1();
  for (const sql of MUSICAS_CREATE_STATEMENTS) sqlite.exec(sql);
  db = (globalThis as any).__CATALOGO_DB__;
  planilha = [CABECALHO, ...Array.from({ length: TOTAL }, (_, i) => linhaPlanilha(i + 1))];
});

const rodar = () => reconciliarMusicasD1(db, { confirmar: true });
const carimbos = () =>
  sqlite.query("SELECT chave, atualizado_em FROM musicas ORDER BY chave").all().map((r: any) => `${r.chave}=${r.atualizado_em}`);

test("1ª rodada enche o espelho vazio", async () => {
  const r = await rodar();
  expect(r.gravadas).toBe(TOTAL);
  expect(r.inalteradas).toBe(0);
  expect(sqlite.query("SELECT COUNT(*) n FROM musicas").get().n).toBe(TOTAL);
});

test("2ª rodada, planilha igual: grava ZERO (o bug que estourou a cota)", async () => {
  await rodar();
  const antes = carimbos();

  const r = await rodar();

  expect(r.gravadas).toBe(0);
  expect(r.inalteradas).toBe(TOTAL);
  expect(r.apagar).toEqual([]);
  expect(r.alerta).toBeUndefined();
  // Prova independente de que nada encostou no banco: `atualizado_em` é datetime('now')
  // em TODO upsert, então qualquer gravação escondida mudaria algum carimbo.
  expect(carimbos()).toEqual(antes);
});

test("10 rodadas seguidas continuam gravando zero (não acumula)", async () => {
  await rodar();
  let total = 0;
  for (let i = 0; i < 10; i++) total += (await rodar()).gravadas;
  expect(total).toBe(0);
});

test("mudança de verdade na planilha ainda chega ao D1 — e só ela", async () => {
  await rodar();
  planilha[3] = linhaPlanilha(3, { 7: "MUSICA 3 (REGRAVADA)" });

  const r = await rodar();

  expect(r.gravadas).toBe(1);
  expect(r.inalteradas).toBe(TOTAL - 1);
  // A música 3 trocou de título, mas a chave vem do tópico, então é a MESMA linha.
  const linha = sqlite.query("SELECT titulo FROM musicas WHERE chave = 't:topico-3'").get();
  expect(linha.titulo).toBe("MUSICA 3 (REGRAVADA)");
  expect(sqlite.query("SELECT COUNT(*) n FROM musicas").get().n).toBe(TOTAL);
});

test("campo que não vira chave (álbum, ordem, letra) também é detectado", async () => {
  await rodar();
  planilha[5] = linhaPlanilha(5, { 10: "ALBUM NOVO", 20: "999" });
  planilha[6] = linhaPlanilha(6, { 4: "letra corrigida" });

  const r = await rodar();

  expect(r.gravadas).toBe(2);
  expect(sqlite.query("SELECT album, ordem FROM musicas WHERE chave = 't:topico-5'").get()).toEqual({
    album: "ALBUM NOVO",
    ordem: 999,
  });
});

test("linha que saiu da planilha sai do D1, e as outras não são tocadas", async () => {
  await rodar();
  planilha = planilha.filter((_, i) => i !== 4); // tira a MUSICA 4
  const antes = carimbos().filter((c: string) => !c.startsWith("t:topico-4="));

  const r = await rodar();

  expect(r.gravadas).toBe(0);
  expect(r.apagar.map((a: any) => a.chave)).toEqual(["t:topico-4"]);
  expect(sqlite.query("SELECT COUNT(*) n FROM musicas").get().n).toBe(TOTAL - 1);
  expect(carimbos()).toEqual(antes);
});
