import { test, expect, beforeEach, mock } from "bun:test";
import { instalarFakeD1 } from "./helpers/fakeD1";
// Fórum "D1 PRIMEIRO" (fases 2 e 3 da spec 2026-11-18): com a aba de
// comentário ligada no porteiro, comentar GRAVA no D1 e a planilha só recebe a
// cópia de backup pela fila. Este teste é o que garante as duas pontas:
//   - gravar não toca no Google e a linha nasce no D1 com a chave do tópico;
//   - ler o tópico pega só as linhas dele, da planilha virtual (NÃO do
//     `abas_espelho`, que para uma aba ligada nem é mais atualizado — ler lá
//     serviria comentário velho, o pior defeito possível no Fórum).
//
// Uso: scripts/rodar-testes-isolados.sh scripts/forum-d1-primeiro.test.ts
const R = new URL("../backend/src/", import.meta.url).pathname;
mock.module(R + "google/service-account.ts", () => ({
  getGoogleAccessToken: async () => "tok",
  getDriveOAuthAccessToken: async () => "tok",
  readRuntimeEnv: () => "",
}));
mock.module(R + "services/logSistemaService.ts", () => ({
  registrarLogSistema: async () => {},
  traduzirErroEscrita: () => ({ causaProvavel: "", comoResolver: "" }),
}));

let planilha: Record<string, string[][]> = {};
let chamadasGoogle: string[] = [];
const ok = (x: unknown = {}) => new Response(JSON.stringify(x), { status: 200 });
(globalThis as any).fetch = async (url: string, init: any) => {
  const u = decodeURIComponent(String(url));
  if (u.includes("oauth2") || u.includes("token")) return ok({ access_token: "t", expires_in: 3600 });
  chamadasGoogle.push((init?.method || "GET") + " " + u.replace(/^https:\/\/[^/]+/, ""));
  if (u.includes("?fields=sheets")) {
    return ok({ sheets: Object.keys(planilha).map((title, i) => ({ properties: { title, sheetId: i, gridProperties: { rowCount: 5000 } } })) });
  }
  if (u.includes("values:batchUpdate") || u.includes(":append")) return ok({ updates: { updatedRange: "'x'!A2:A2" } });
  const aba = u.match(/values\/'([^']+)'/)?.[1] ?? "";
  if (!(aba in planilha)) return new Response(JSON.stringify({ error: { message: "Unable to parse range: " + aba } }), { status: 400 });
  return ok({ values: planilha[aba] });
};
const kv = new Map<string, string>();
(globalThis as any).__FLAGS_KV__ = {
  get: async (k: string) => kv.get(k) ?? null,
  put: async (k: string, v: string) => void kv.set(k, v),
};

const { PLANILHA_VIRTUAL_CREATE_STATEMENTS } = await import(R + "services/planilhaVirtualD1.ts");
const { ESPELHO_CREATE_STATEMENTS, linhasPorChaveD1Cru, aposEscritaEmAbaEspelhada, abaEhD1Primeiro } = await import(
  R + "services/espelhoAbasD1.ts"
);
const { espelhoDeComentariosCompleto } = await import(R + "services/espelhoComentariosCompleto.ts");
const { limparCacheEstado } = await import(R + "services/porteiroD1.ts");
const A = await import(R + "controllers/adminD1PrimeiroController.ts");
const G = await import(R + "services/googleSheetsService.ts");
const { getCommentsController, invalidarCacheComentariosForum } = await import(R + "controllers/forumController.ts");
const { invalidarFotos } = await import(R + "services/fotoPerfilPorId.ts");
const db = () => (globalThis as any).__CATALOGO_DB__;
const RAPIDO = { esperaMs: 0 };

const CAB = ["ID do tópico", "ID do jogador", "Jogador", "Comentário", "Reações", "Data", "Pai", "Sem avaliação"];
beforeEach(async () => {
  const sqlite = instalarFakeD1();
  for (const s of [...PLANILHA_VIRTUAL_CREATE_STATEMENTS, ...ESPELHO_CREATE_STATEMENTS]) sqlite.exec(s);
  limparCacheEstado();
  invalidarCacheComentariosForum();
  invalidarFotos();
  kv.clear();
  chamadasGoogle = [];
  planilha = {
    Comentarios_Musicas: [
      CAB,
      ["musica_1", "111", "Ana", "gostei", "", "01/12/2026 10:00:00", "", ""],
      ["musica_2", "222", "Bia", "de outro tópico", "", "01/12/2026 11:00:00", "", ""],
    ],
    "Usuários": [["id", "nome", "foto_do_perfil"], ["111", "Ana", "https://foto/ana.jpg"]],
  };
});

async function ligarAba() {
  expect(await A.carregarAba("Comentarios_Musicas", RAPIDO)).toEqual({ ok: true, linhas: 3 });
  expect(await abaEhD1Primeiro("Comentarios_Musicas")).toBe(true);
  chamadasGoogle = [];
}

const contar = async (sql: string, ...bind: unknown[]) =>
  Number((await db().prepare(sql).bind(...bind).first())?.n ?? 0);

test("comentar numa aba ligada grava no D1 (com a chave do tópico) e só enfileira o backup", async () => {
  await ligarAba();
  const linha = await G.appendRow("principal", "Comentarios_Musicas", ["musica_1", "333", "Caio", "novo", "", "05/12/2026 10:00:00", "", ""]);
  expect(linha).toBe(4);
  expect(chamadasGoogle.filter((u) => u.includes("sheets"))).toEqual([]);
  expect(await contar("SELECT count(*) AS n FROM fila_backup_planilha WHERE aba = ?", "Comentarios_Musicas")).toBe(1);
  const r = await db().prepare("SELECT chave FROM planilha_virtual WHERE aba = ? AND linha = 4").bind("Comentarios_Musicas").first();
  expect(r.chave).toBe("musica_1");
});

test("o tópico lê as linhas dele da planilha virtual, não do espelho (que fica vazio)", async () => {
  await ligarAba();
  await G.appendRow("principal", "Comentarios_Musicas", ["musica_1", "333", "Caio", "novo", "", "05/12/2026 10:00:00", "", ""]);
  // Espelho antigo: a carga apagou o que havia e nada mais escreve nele.
  expect(await contar("SELECT count(*) AS n FROM abas_espelho WHERE aba = ?", "Comentarios_Musicas")).toBe(0);
  const linhas = await linhasPorChaveD1Cru("Comentarios_Musicas", ["musica_1"]);
  expect(linhas?.map((l) => l.linha)).toEqual([1, 2, 4]);
  expect(JSON.parse(linhas![2].celulas_json)[3]).toBe("novo");
});

test("editar e reagir mudam a linha certa no D1, sem tocar no Google", async () => {
  await ligarAba();
  // Mesma coisa que editCommentController (coluna D) e toggleCommentReaction (coluna E) fazem.
  expect(await G.updateValues("principal", "Comentarios_Musicas", "D2", [["editado"]])).toBe(true);
  expect(await G.updateValues("principal", "Comentarios_Musicas", "E2", [['{"👍":["111"]}']])).toBe(true);
  expect(chamadasGoogle.filter((u) => u.includes("sheets"))).toEqual([]);
  const linhas = await linhasPorChaveD1Cru("Comentarios_Musicas", ["musica_1"]);
  const celulas = JSON.parse(linhas!.find((l) => l.linha === 2)!.celulas_json);
  expect(celulas[3]).toBe("editado");
  expect(celulas[4]).toBe('{"👍":["111"]}');
  expect(await contar("SELECT count(*) AS n FROM fila_backup_planilha WHERE aba = ?", "Comentarios_Musicas")).toBe(2);
});

test("aba ligada dispensa a marca de confiança e não ressincroniza espelho nenhum", async () => {
  await ligarAba();
  // Sem nenhuma marca no KV: a lista do D1 é completa por construção.
  expect(kv.size).toBe(0);
  expect(await espelhoDeComentariosCompleto("musica")).toBe(true);
  await aposEscritaEmAbaEspelhada("Comentarios_Musicas");
  expect(await contar("SELECT count(*) AS n FROM abas_espelho WHERE aba = ?", "Comentarios_Musicas")).toBe(0);
  expect(chamadasGoogle.filter((u) => u.includes("Comentarios_Musicas"))).toEqual([]);
});

test("aba desligada continua no caminho antigo (espelho da planilha)", async () => {
  expect(await abaEhD1Primeiro("Comentarios_Musicas")).toBe(false);
  await aposEscritaEmAbaEspelhada("Comentarios_Musicas");
  expect(await contar("SELECT count(*) AS n FROM abas_espelho WHERE aba = ?", "Comentarios_Musicas")).toBe(3);
  expect(await espelhoDeComentariosCompleto("musica")).toBe(true); // marca gravada pela sincronização
});

test("/api/forum/comments devolve o comentário novo sem ler a planilha", async () => {
  await ligarAba();
  await G.appendRow("principal", "Comentarios_Musicas", ["musica_1", "111", "Ana", "do D1", "", "05/12/2026 10:00:00", "", ""]);
  const res = await getCommentsController(
    new Request("https://x/api/forum/comments?idTopico=musica_1&tipoMedia=musica"),
  );
  const json = (await res.json()) as any;
  expect(json.success).toBe(true);
  expect(json.data.map((c: any) => c.comentario)).toEqual(["gostei", "do D1"]);
  // A linha de verdade (é com ela que reagir/editar acham a célula certa).
  expect(json.data.map((c: any) => c.rowIndex)).toEqual([2, 4]);
  expect(chamadasGoogle.filter((u) => u.includes("Comentarios_Musicas"))).toEqual([]);
});
