import { expect, mock, test } from "bun:test";
// Task 21b: POST /api/gestao/extra (Shop/Info/Visual por codigoUnico) só para o dono do lançamento ou admin.
// O dono vem dos dados (Musicas!Z / Albuns!L), nunca do corpo. Uso: bun test scripts/extra-material-acesso.test.ts (mock.module: isolado)

const R = new URL("../backend/src/", import.meta.url).pathname;
const escritas: string[] = [];
const mus = (titulo: string, principal: string, z: string) => { const l = Array(31).fill(""); l[7] = titulo; l[13] = principal; l[25] = z; return l; };
const alb = (g: string, l: string, e = "", f = "") => { const r = Array(12).fill(""); r[4] = e; r[5] = f; r[6] = g; r[11] = l; return r; };
const abas: Record<string, string[][]> = {
  Musicas: [Array(31).fill(""), mus("Ana - Vidro", "Ana", "EMP001"), mus("Caio - Azul", "Caio", "EMP002"), mus("Caio - Azul (ref)", "Caio", "EMP002"), mus("Ana - Sem", "Ana", "")],
  Albuns: [Array(12).fill(""), alb("Ana - Prisma", "EMPALBM001"), alb("Caio - Mar", "EMPALBM002"), alb("Sem Prefixo", "EMPALBM003", "100")],
  Extra_Musicas: [["Código", "Shop", "Info", "Arte"]],
  Extra_Albuns: [["Código", "Shop", "Info", "Arte"]],
};
const perfis: Record<string, string[]> = { "100": ["Ana"], "200": ["Caio"] };
const real = await import(R + "services/googleSheetsService.ts");
mock.module(R + "services/googleSheetsService.ts", () => ({
  ...real,
  googleSheetsService: {
    principal: {
      readValues: async (aba: string) => abas[aba] ?? [],
      updateValues: async (aba: string, i: string) => { escritas.push(`update ${aba} ${i}`); },
      appendRow: async (aba: string) => { escritas.push(`append ${aba}`); },
    },
    usuarios: { readValues: async () => [["ID", "Usuário", "Tipo de Perfil"], ["900", "u900", "Admin"]] },
  },
}));
mock.module(R + "services/logSistemaService.ts", () => ({ registrarLogSistema: async () => {} }));
mock.module(R + "controllers/userController.ts", () => ({
  getUserProfile: async (id: string) => {
    if (id === "888") throw new Error("fora do ar");
    return { associatedArtists: perfis[id] ?? ["Artista Independente"], playerName: "" };
  },
}));
const { saveExtraMaterialController, getExtraMaterialController } = await import(R + "controllers/extraMaterialController.ts");
const { issueSessionToken, ADMIN_TG_ID } = await import(R + "services/sessionService.ts");

async function post(id: string | undefined, corpo: Record<string, unknown>) {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (id) h.Authorization = `Bearer ${await issueSessionToken(`u${id}`, id)}`;
  return saveExtraMaterialController(new Request("http://x/api/gestao/extra", { method: "POST", headers: h, body: JSON.stringify(corpo) }));
}
const corpo = (codigoUnico: string, tipo = "musica") => ({ codigoUnico, tipo, shop: [], info: "oi", arte: [] });

test("dono da música grava (e vale o código da linha, mesmo com outra caixa)", async () => {
  escritas.length = 0;
  expect((await post("100", corpo("emp001"))).status).toBe(200);
  expect(escritas).toEqual(["append Extra_Musicas"]);
});
test("outro jogador → 403 e nada gravado", async () => {
  escritas.length = 0;
  const r = await post("200", corpo("EMP001"));
  expect(r.status).toBe(403);
  expect(escritas).toEqual([]);
});
test("sem sessão ou token falso → 401", async () => {
  escritas.length = 0;
  expect((await post(undefined, corpo("EMP001"))).status).toBe(401);
  const falso = await saveExtraMaterialController(new Request("http://x", { method: "POST", headers: { Authorization: "Bearer x" }, body: JSON.stringify(corpo("EMP001")) }));
  expect(falso.status).toBe(401);
  expect(escritas).toEqual([]);
});
test("admin (id antigo e da planilha) grava em qualquer código", async () => {
  expect((await post(ADMIN_TG_ID, corpo("EMP001"))).status).toBe(200);
  expect((await post("900", corpo("EMP002"))).status).toBe(200);
});
test("código repetido em linhas de donos diferentes: só quem é dono de todas passa", async () => {
  abas.Musicas.push(mus("Ana - Referência", "Ana", "EMP002")); // a Ana referenciou a música do Caio
  try {
    escritas.length = 0;
    expect((await post("100", corpo("EMP002"))).status).toBe(403);
    expect(escritas).toEqual([]);
  } finally { abas.Musicas.pop(); }
});
test("código inexistente ou de linha com Z vazio não tem dono: nega (não adivinha)", async () => {
  expect((await post("100", corpo("EMP999"))).status).toBe(403);
  expect((await post("100", corpo("EMP004"))).status).toBe(403);
});
test("perfil ou planilha que falha: nega e não grava", async () => {
  escritas.length = 0;
  expect((await post("888", corpo("EMP001"))).status).toBe(403); // perfil lança: sem artista, e o código não é dele
  const original = abas.Musicas;
  Object.defineProperty(abas, "Musicas", { get() { throw new Error("cota"); }, configurable: true });
  try { expect((await post("100", corpo("EMP001"))).status).toBe(503); }
  finally { Object.defineProperty(abas, "Musicas", { value: original, writable: true, configurable: true, enumerable: true }); }
  expect(escritas).toEqual([]);
});
test("álbum: dono pelo título (Albuns!L), pelo criador E sem prefixo; outro não", async () => {
  expect((await post("100", corpo("EMPALBM001", "album"))).status).toBe(200);
  expect((await post("200", corpo("EMPALBM001", "album"))).status).toBe(403);
  expect((await post("100", corpo("EMPALBM003", "album"))).status).toBe(200); // E = 100
  expect((await post("200", corpo("EMPALBM003", "album"))).status).toBe(403);
});
test("o corpo não escolhe o dono: campos extras (artista, jogador) não mudam nada", async () => {
  expect((await post("200", { ...corpo("EMP001"), artista: "Ana", tgId: "100" })).status).toBe(403);
});
test("sem tipo/código válidos: 400 (depois da sessão)", async () => {
  expect((await post("100", { codigoUnico: "", tipo: "musica" })).status).toBe(400);
});
test("leitura (GET) segue aberta, sem sessão", async () => {
  const r = await getExtraMaterialController(new Request("http://x/api/gestao/extra?codigoUnico=EMP001&tipo=musica"));
  expect(r.status).toBe(200);
});
