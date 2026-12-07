import { expect, mock, test } from "bun:test";
// Task 21: /api/editar só para o dono do artista ou admin. O controlador de verdade roda com planilhas e perfil falsos;
// o token de sessão é o de verdade (issueSessionToken), então vale o mesmo mecanismo das outras rotas protegidas.
// Uso: bun test scripts/editar-acesso.test.ts   (mock.module: roda isolado, ver scripts/rodar-testes-isolados.sh)

const R = new URL("../backend/src/", import.meta.url).pathname;
const escritas: string[] = [];
const linhaMusica = (() => { const l = Array(31).fill(""); l[7] = "Ana - Vidro"; l[13] = "Ana"; l[14] = "Bia"; l[25] = "EMP001"; return l; })();
const musicas: string[][] = [Array(31).fill(""), linhaMusica];
const albuns: string[][] = [Array(12).fill(""), (() => { const l = Array(12).fill(""); l[6] = "Ana - Prisma"; return l; })()];
const abas: Record<string, string[][]> = { Musicas: musicas, Albuns: albuns, "Music Videos": [[], []] };
// Perfil por id de jogador: quem é dono de quê.
const perfis: Record<string, string[]> = { "100": ["Ana"], "200": ["Caio"], "300": ["Bia"] };
const adminDaPlanilha = new Set<string>(["900"]);

const realDrive = await import(R + "services/googleDriveService.ts");
const real = await import(R + "services/googleSheetsService.ts");
mock.module(R + "services/googleSheetsService.ts", () => ({
  ...real,
  googleSheetsService: {
    principal: {
      // Com intervalo (ex. "G2:G2"), devolve só as colunas pedidas, como a planilha de verdade.
      readValues: async (aba: string, intervalo?: string) => {
        if (!intervalo) return abas[aba] ?? [];
        const m = /^([A-Z]+)\d+:([A-Z]+)\d+$/.exec(intervalo)!;
        const col = (c: string) => [...c].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
        return [(abas[aba]?.[1] ?? []).slice(col(m[1]), col(m[2]) + 1)];
      },
      updateValues: async (aba: string, intervalo: string) => { escritas.push(`${aba} ${intervalo}`); },
    },
    edicaoCharts: { readValues: async () => [], updateValues: async () => {} },
    registrosCharts: { readValues: async () => [[], []], updateValues: async () => {}, appendRow: async () => {} },
    usuarios: {
      readValues: async () => [["ID", "Usuário", "Tipo de Perfil"], ...[...adminDaPlanilha].map((id) => [id, `u${id}`, "Admin"])],
    },
  },
}));
mock.module(R + "services/googleDriveService.ts", () => ({ ...realDrive, DRIVE_FOLDERS: { musicas: "m", albuns: "a", musicVideos: "v" }, uploadFileToDrive: async () => "https://drive.exemplo.com/capa" }));
mock.module(R + "services/musicasDbService.ts", () => ({ getCatalogoDb: () => null, buildMusicaUpsertStatement: () => ({ run: async () => {} }) }));
mock.module(R + "controllers/userController.ts", () => ({
  getUserProfile: async (id: string) => ({ associatedArtists: perfis[id] ?? ["Artista Independente"] }),
}));
const { updateReleaseController, getReleasesForEditController } = await import(R + "controllers/editController.ts");
const { issueSessionToken, ADMIN_TG_ID } = await import(R + "services/sessionService.ts");
const { _zerarCacheAdmin } = await import(R + "services/donoDaRequisicao.ts");

async function cab(id?: string): Promise<Record<string, string>> {
  return id ? { Authorization: `Bearer ${await issueSessionToken(`u${id}`, id)}` } : {};
}
async function put(id: string | undefined, extra: Record<string, unknown> = {}) {
  const corpo = { tipo: "musicas", rowIndex: 2, titulo: "Vidro 2", artista: "Ana", ...extra };
  return updateReleaseController(new Request("http://x/api/editar", { method: "PUT", headers: { "Content-Type": "application/json", ...(await cab(id)) }, body: JSON.stringify(corpo) }));
}
async function get(id: string | undefined, artist: string, tipo = "musicas") {
  return getReleasesForEditController(new Request(`http://x/api/editar?${new URLSearchParams({ artist, tipo })}`, { headers: await cab(id) }));
}

test("PUT: o dono do artista edita", async () => {
  escritas.length = 0;
  const r = await put("100");
  expect(r.status).toBe(200);
  expect(escritas.length).toBeGreaterThan(0);
});

test("PUT: outro jogador recebe 403 e nada é gravado", async () => {
  escritas.length = 0;
  const r = await put("200");
  expect(r.status).toBe(403);
  expect((await r.json()).error).toMatch(/dono/);
  expect(escritas).toEqual([]);
});

test("PUT: mandar o artista do dono no corpo não engana (o artista vem da planilha)", async () => {
  escritas.length = 0;
  expect((await put("200", { artista: "Caio" })).status).toBe(403);
  expect(escritas).toEqual([]);
});

test("PUT: participante (ARTISTA 2) da música também edita, como a lista dele já mostra", async () => {
  expect((await put("300")).status).toBe(200);
});

test("PUT: sem sessão ou com token falso dá 401", async () => {
  escritas.length = 0;
  expect((await put(undefined)).status).toBe(401);
  const falso = await updateReleaseController(new Request("http://x/api/editar", { method: "PUT", headers: { Authorization: "Bearer falso" }, body: JSON.stringify({ tipo: "musicas", rowIndex: 2, titulo: "x" }) }));
  expect(falso.status).toBe(401);
  expect(escritas).toEqual([]);
});

test("PUT: admin (id antigo e Tipo de Perfil = Admin na planilha) edita qualquer um", async () => {
  _zerarCacheAdmin();
  expect((await put(ADMIN_TG_ID)).status).toBe(200);
  expect((await put("900")).status).toBe(200);
});

test("PUT: perfil que falha ao ler / artista genérico nunca é dono", async () => {
  expect((await put("777")).status).toBe(403); // "Artista Independente"
});

test("PUT: álbum segue a mesma regra (artista pelo prefixo do título gravado)", async () => {
  expect((await put("100", { tipo: "albuns" })).status).toBe(200);
  expect((await put("200", { tipo: "albuns" })).status).toBe(403);
});

test("PUT: rowIndex fora do padrão é recusado a quem não é admin", async () => {
  expect((await put("100", { rowIndex: "2:Z9" })).status).toBe(400);
});

test("GET ?artist=: dono lê, outro jogador 403, sem sessão 401, admin lê", async () => {
  expect((await get("100", "Ana")).status).toBe(200);
  const r = await get("200", "Ana");
  expect(r.status).toBe(403);
  expect((await r.json()).data).toBeUndefined();
  expect((await get(undefined, "Ana")).status).toBe(401);
  _zerarCacheAdmin();
  expect((await get(ADMIN_TG_ID, "Ana")).status).toBe(200);
  expect((await get("900", "Ana")).status).toBe(200);
  expect((await get("100", "ana")).status).toBe(200); // sem diferenciar maiúscula
});

test("PUT: se a planilha não puder ser lida para achar o dono, nega com 503 e não grava", async () => {
  escritas.length = 0;
  const original = abas.Musicas;
  Object.defineProperty(abas, "Musicas", { get() { throw new Error("cota do Google"); }, configurable: true });
  try {
    expect((await put("100")).status).toBe(503);
  } finally {
    Object.defineProperty(abas, "Musicas", { value: original, writable: true, configurable: true, enumerable: true });
  }
  expect(escritas).toEqual([]);
});
