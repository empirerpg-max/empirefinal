import { test, expect, mock, beforeEach } from "bun:test";
// Banners do Catálogo (SOCIAL_BANNERS) no D1 (fase 4, Task 7b).
// Comparador obrigatório: o leitor de HOJE (copiado literalmente de socialController.ts) × o do D1, mesmas
// abas falsas, JSON byte a byte. Mais: carga/contagem, desvio com queda para a planilha, escrita no mesmo
// batch com a cópia na fila, 503 em transição e o gate de admin intacto.
// Uso: bash scripts/rodar-testes-isolados.sh scripts/social-banners-d1.test.ts
import { instalarFakeD1 } from "./helpers/fakeD1";
const R = new URL("../backend/src/", import.meta.url).pathname;
mock.module(R + "google/service-account.ts", () => ({
  getGoogleAccessToken: async () => "tok",
  getDriveOAuthAccessToken: async () => "tok",
  readRuntimeEnv: () => "",
}));
// A criação da aba (Google) é efeito: o teste só precisa de que não vá para a rede.
const origSheets = await import(R + "services/googleSheetsService.ts");
mock.module(R + "services/googleSheetsService.ts", () => ({ ...origSheets, ensureSheetTab: async () => {} }));
const { googleSheetsService, normalizeText } = origSheets;
const { ADMIN_TG_ID, issueSessionToken } = await import(R + "services/sessionService.ts");
const C = await import(R + "controllers/socialController.ts");
const S = await import(R + "services/socialDbService.ts");

const CAB = ["id", "imagem_url", "link_destino", "ativo", "ordem", "data_criacao", "telegram_id", "legenda"];
const ban = (id: string, img: string, link: string, ativo: string, ordem: string, legenda = "", data = "2026-12-01T10:00:00.000Z"): string[] =>
  [id, img, link, ativo, ordem, data, "77", legenda];
const abaDeBanners = (): string[][] => [
  CAB,
  ban("B-1", "a.jpg", "/empire-play/forum", "1", "3", "Legenda A"), // linha 2
  ban("B-2", "b.jpg", "", "1", "1"), // linha 3: sem link nem legenda (somem do JSON)
  ban("B-3", "c.jpg", "/x", "", "0"), // linha 4: inativo
  ban("B-4", "", "/y", "1", "0"), // linha 5: sem imagem
  ban("B-5", "e.jpg", "", "1", "2", "Empate 1"), // linha 6: ordem 2 (primeiro do empate)
  ban("A-6", "f.jpg", "", "1", "2", "Empate 2"), // linha 7: ordem 2, id "menor" (empate NÃO é por id)
  ban("B-7", "g.jpg", "", "1", "abc"), // linha 8: ordem torta vira 0
  ban("B-8", "h.jpg", "", "1", "-1.5"), // linha 9: ordem negativa
  ["", "", "", "", "", "", "", ""], // linha 10: banner apagado (A:H limpa)
  ban("B-9", "i.jpg", "", "0", "9"), // linha 11: inativo ("0" não é "1")
];

/** O leitor de HOJE, copiado literalmente de `getSocialBannersController` (readRows + map + filter + sort). */
function antigoBanners(rowsComCabecalho: string[][]): string {
  const rows = rowsComCabecalho.slice(1).filter((row) => row.some((cell) => normalizeText(cell)));
  const banners = rows
    .map((row) => ({
      id: normalizeText(row[0]),
      imagem_url: normalizeText(row[1]),
      link_destino: normalizeText(row[2]) || undefined,
      ativo: normalizeText(row[3]) === "1",
      ordem: Number(normalizeText(row[4])) || 0,
      data: normalizeText(row[5]),
      legenda: normalizeText(row[7]) || undefined,
    }))
    .filter((b) => b.id && b.imagem_url && b.ativo)
    .sort((a, b) => a.ordem - b.ordem);
  return JSON.stringify(banners);
}

const originais = { readValues: googleSheetsService.usuarios.readValues, updateValues: googleSheetsService.usuarios.updateValues, appendRow: googleSheetsService.usuarios.appendRow };
let sqlite: ReturnType<typeof instalarFakeD1>;
let banners: string[][];
let leituras: string[];
let escritas: string[];
let tokenAdmin: string;
let tokenJogador: string;
beforeEach(async () => {
  banners = abaDeBanners();
  leituras = [];
  escritas = [];
  googleSheetsService.usuarios.readValues = (async (aba: string) => {
    leituras.push(aba);
    if (aba === "SOCIAL_BANNERS") return banners.map((l) => [...l]);
    if (aba === "Usuários") return [["ID", "Usuário", "Tipo de Perfil"], ["55555", "Jogadora", "Jogador"]];
    return [];
  }) as typeof originais.readValues;
  googleSheetsService.usuarios.updateValues = (async (aba: string, faixa: string) => {
    escritas.push(`update ${aba}!${faixa}`);
    return true;
  }) as typeof originais.updateValues;
  googleSheetsService.usuarios.appendRow = (async (aba: string) => {
    escritas.push(`append ${aba}`);
    return 12;
  }) as typeof originais.appendRow;
  sqlite = instalarFakeD1();
  S._zerarCacheSocialParaTeste();
  tokenAdmin = await issueSessionToken("Admin", ADMIN_TG_ID);
  tokenJogador = await issueSessionToken("Jogadora", "55555");
});

async function ligarD1(conferir = true) {
  const r = await S.migrarSocialDasAbas({ posts: [["h"]], comentarios: [["h"]], perfis: [["h"]], news: [["h"]], banners });
  if (!conferir) return r;
  expect(r.conferido).toBe(true);
  await S.definirLeituraSocialNoD1(true);
  S._zerarCacheSocialParaTeste();
  leituras = [];
  return r;
}
const jBanners = async () => JSON.stringify(await (await C.getSocialBannersController()).json());
const pedido = (corpo: unknown, token: string | null) =>
  new Request("http://x/api/social/banners", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(corpo),
  });
const fila = () =>
  sqlite.query("SELECT aba, operacao, intervalo, valores_json FROM fila_backup_planilha ORDER BY id").all() as {
    aba: string; operacao: string; intervalo: string; valores_json: string | null;
  }[];
const noD1 = (id: string) => sqlite.query("SELECT * FROM social_banner WHERE id = ?").get(id) as Record<string, unknown> | null;

test("comparador: o leitor de hoje e o do D1 devolvem o MESMO JSON, campo a campo e na ordem", async () => {
  const antigo = antigoBanners(banners);
  // sanidade do próprio comparador: o caso tem de exercitar o que a spec manda (se o filtro/ordem sumir, isto avisa)
  const lista = JSON.parse(antigo) as { id: string; ordem: number }[];
  expect(lista.map((b) => b.id)).toEqual(["B-8", "B-7", "B-2", "B-5", "A-6", "B-1"]); // -1.5, 0 (torto), 1, 2, 2 (ordem da aba), 3
  expect(antigo).not.toContain("link_destino\":\"\"");
  expect(await jBanners()).toBe(antigo); // ainda pela planilha (estado off)
  await ligarD1();
  expect(await jBanners()).toBe(antigo);
  expect(leituras).toEqual([]); // a aba não foi lida: 0 chamadas ao Google
});

test("carga: conta os banners com id dos dois lados e a linha sem id vai para `ignoradas`", async () => {
  const r = await ligarD1();
  expect(r.banners).toBe(9); // 10 linhas com conteúdo ... menos a apagada (linha vazia nem entra)
  expect(r.noD1.banners).toBe(9);
  expect(r.ignoradas).toEqual([]);
  banners.push(["", "x.jpg", "", "1", "1", "", "", ""]); // linha 12: sem id, mas com conteúdo
  const r2 = await S.migrarSocialDasAbas({ posts: [["h"]], comentarios: [["h"]], perfis: [["h"]], news: [["h"]], banners });
  expect(r2.ignoradas).toEqual([12]);
  expect(r2.conferido).toBe(true);
  expect(sqlite.query("SELECT linha FROM social_banner WHERE id = 'B-3'").get()).toEqual({ linha: 4 });
});

test("a conferência reprova banner duplicado (o D1 guarda um id uma vez só)", async () => {
  banners.push(ban("B-1", "dup.jpg", "", "1", "5")); // mesmo id
  const r = await ligarD1(false);
  expect(r.conferido).toBe(false);
  expect(r.duplicadas.banners).toEqual([12]);
});

test("R15: com o D1 ligado e a tabela vazia a rota devolve lista vazia e NÃO lê a planilha", async () => {
  await S.migrarSocialDasAbas({ posts: [["h"]], comentarios: [["h"]], perfis: [["h"]], news: [["h"]], banners: [CAB] });
  await S.definirLeituraSocialNoD1(true);
  S._zerarCacheSocialParaTeste();
  leituras = [];
  expect(await jBanners()).toBe("[]");
  expect(leituras).toEqual([]);
});

test("erro do D1 na leitura de banners ainda cai para a planilha", async () => {
  await ligarD1();
  const g = globalThis as unknown as { __CATALOGO_DB__: { prepare: (s: string) => any } };
  const prep = g.__CATALOGO_DB__.prepare;
  g.__CATALOGO_DB__.prepare = (sql: string) => {
    if (/FROM social_banner\s+WHERE ativo/.test(sql)) throw new Error("D1 fora do ar");
    return prep(sql);
  };
  expect(await jBanners()).toBe(antigoBanners(banners));
  expect(leituras).toEqual(["SOCIAL_BANNERS"]);
});

test("criar banner: D1 + `update A{linha}:H{linha}` na fila, no mesmo batch, e aparece na leitura", async () => {
  await ligarD1();
  const r = await C.saveSocialBannerController(pedido({ imagem_url: " nova.jpg ", link_destino: "/l", legenda: " oi ", ordem: 1.5, tgId: "1" }, tokenAdmin));
  const corpo = (await r.json()) as { ok: boolean; id: string };
  expect(corpo.ok).toBe(true);
  expect(leituras).toEqual([]);
  expect(escritas).toEqual([]);
  const linha = noD1(corpo.id)!;
  expect(linha).toMatchObject({ imagem_url: "nova.jpg", link_destino: "/l", ativo: 1, ordem: 1.5, legenda: "oi", linha: 12 });
  const [item] = fila();
  expect(item).toMatchObject({ aba: "SOCIAL_BANNERS", operacao: "update", intervalo: "A12:H12" });
  const celulas = JSON.parse(item.valores_json!)[0] as string[];
  expect(celulas).toHaveLength(8);
  expect(celulas.slice(0, 5)).toEqual([corpo.id, "nova.jpg", "/l", "1", "1.5"]);
  expect(celulas[7]).toBe("oi");
  expect(JSON.parse(await jBanners()).map((b: { id: string }) => b.id)).toContain(corpo.id);
});

test("editar banner: `update B:E` e `H` da linha dele; desativar some da leitura", async () => {
  await ligarD1();
  const r = await C.saveSocialBannerController(pedido({ id: "B-2", imagem_url: "b2.jpg", ativo: false, ordem: 4, legenda: "nova" }, tokenAdmin));
  expect(((await r.json()) as { ok: boolean }).ok).toBe(true);
  expect(fila().map((i) => [i.operacao, i.intervalo])).toEqual([["update", "B3:E3"], ["update", "H3"]]);
  expect(JSON.parse(fila()[0].valores_json!)).toEqual([["b2.jpg", "", "", "4"]]);
  expect(JSON.parse(await jBanners()).map((b: { id: string }) => b.id)).not.toContain("B-2");
  expect((await C.saveSocialBannerController(pedido({ id: "nao-existe", imagem_url: "x.jpg" }, tokenAdmin))).status).toBe(404);
});

test("excluir banner: `clear A:H` (nunca delete de linha) e some da leitura", async () => {
  await ligarD1();
  const r = await C.deleteSocialBannerController(pedido({ id: "B-1" }, tokenAdmin));
  expect(r.status).toBe(200);
  expect(fila()).toEqual([{ aba: "SOCIAL_BANNERS", operacao: "clear", intervalo: "A2:H2", valores_json: null }]);
  expect(noD1("B-1")).toBeNull();
  expect(JSON.parse(await jBanners()).map((b: { id: string }) => b.id)).not.toContain("B-1");
  expect(escritas).toEqual([]);
  expect((await C.deleteSocialBannerController(pedido({ id: "B-1" }, tokenAdmin))).status).toBe(404);
});

test("o gate de admin não mudou: sem sessão e jogador comum com token válido recebem 403, e nada é gravado", async () => {
  await ligarD1();
  for (const token of [null, tokenJogador]) {
    expect((await C.saveSocialBannerController(pedido({ imagem_url: "x.jpg" }, token))).status).toBe(403);
    expect((await C.deleteSocialBannerController(pedido({ id: "B-1" }, token))).status).toBe(403);
  }
  expect(fila()).toEqual([]);
  expect(noD1("B-1")).not.toBeNull();
});

test("em transição (carregando/pausado) a escrita é recusada com 503 e nada é gravado", async () => {
  await ligarD1();
  for (const estado of ["carregando", "pausado"]) {
    sqlite.query("INSERT OR REPLACE INTO catalogo_estado_aba (aba, estado, atualizado_em_ms) VALUES ('Social', ?, ?)").run(estado, Date.now());
    S._zerarCacheSocialParaTeste();
    expect((await C.saveSocialBannerController(pedido({ imagem_url: "x.jpg" }, tokenAdmin))).status).toBe(503);
    expect((await C.deleteSocialBannerController(pedido({ id: "B-1" }, tokenAdmin))).status).toBe(503);
  }
  expect(fila()).toEqual([]);
  expect(escritas).toEqual([]);
});

test("com a leitura desligada (off) o cadastro continua indo para a planilha, como hoje", async () => {
  const r = await C.saveSocialBannerController(pedido({ imagem_url: "x.jpg" }, tokenAdmin));
  expect(((await r.json()) as { ok: boolean }).ok).toBe(true);
  expect(escritas).toContain("append SOCIAL_BANNERS");
  expect(fila()).toEqual([]);
});

test("P7: a consulta dos banners usa o índice de ordem (sem SCAN da tabela nem ordenação à parte)", async () => {
  await ligarD1();
  const plano = (sqlite.query(
    `EXPLAIN QUERY PLAN SELECT id, imagem_url, link_destino, ordem, data, legenda FROM social_banner
      WHERE ativo = 1 AND id != '' AND imagem_url != '' ORDER BY ordem ASC, linha ASC`,
  ).all() as { detail: string }[]).map((p) => p.detail).join(" | ");
  expect(plano).toMatch(/idx_social_banner_ordem/);
  expect(plano).not.toMatch(/TEMP B-TREE/);
});
