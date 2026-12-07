import { expect, mock, test } from "bun:test";
// Task 21: /api/editar só para o dono do artista ou admin. O controlador de verdade roda com planilhas e perfil falsos;
// o token de sessão é o de verdade (issueSessionToken), então vale o mesmo mecanismo das outras rotas protegidas.
// Uso: bun test scripts/editar-acesso.test.ts   (mock.module: roda isolado, ver scripts/rodar-testes-isolados.sh)

const R = new URL("../backend/src/", import.meta.url).pathname;
const escritas: string[] = [];
const upsertsD1: string[] = [];
const mus = (titulo: string, principal: string, z: string, ...parts: string[]) => { const l = Array(31).fill(""); l[7] = titulo; l[13] = principal; parts.forEach((p, i) => { l[14 + i] = p; }); l[25] = z; return l; };
const alb = (g: string, e = "", f = "") => { const l = Array(12).fill(""); l[4] = e; l[5] = f; l[6] = g; return l; };
const vid = (b: string, a = "") => { const l = Array(20).fill(""); l[0] = a; l[1] = b; return l; };
const cab0 = Array(31).fill("");
// Linha n da planilha = índice n-1.
const musicas: string[][] = [cab0, mus("Ana - Vidro", "Ana", "EMP001", "Bia"), mus("Caio - Azul", "Caio", "EMP002"), mus("Mariana - Mar", "Mariana", "EMP003"), mus("Ana & Bia - Duo", "Ana & Bia", "EMP004"), mus("Ana - SemCodigo", "Ana", "")];
const albuns: string[][] = [Array(12).fill(""), alb("Ana - Prisma"), alb("Prisma Sem Prefixo", "100", "Criador Cem"), alb("Mariana - Z"), alb("Outro Sem Prefixo", "999", "Alguem")];
const videos: string[][] = [[], vid("Ana - Clipe"), vid("Caio - Clipe2"), vid("Sem Prefixo", "100")];
const abas: Record<string, string[][]> = { Musicas: musicas, Albuns: albuns, "Music Videos": videos };
// EDIÇÃO CHARTS: B = título, BD (índice 55) = código único.
const edicaoRows = [Array(60).fill(""), ...[["Ana - Vidro", "EMP001"], ["Caio - Azul", "EMP002"]].map(([t, c]) => { const l = Array(60).fill(""); l[1] = t; l[55] = c; return l; })];
let comD1 = false;
// Perfil por id de jogador: quem é dono de quê (nome = nome do jogador, para o criador de álbum sem prefixo).
const perfis: Record<string, string[]> = { "100": ["Ana"], "200": ["Caio"], "300": ["Bia"] };
const nomes: Record<string, string> = { "100": "Criador Cem" };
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
        const linha = Number(/(\d+)/.exec(intervalo)![1]);
        return [(abas[aba]?.[linha - 1] ?? []).slice(col(m[1]), col(m[2]) + 1)];
      },
      updateValues: async (aba: string, intervalo: string) => { escritas.push(`${aba} ${intervalo}`); },
    },
    edicaoCharts: { readValues: async () => edicaoRows, updateValues: async (aba: string, intervalo: string) => { escritas.push(`edicaoCharts ${aba} ${intervalo}`); } },
    registrosCharts: { readValues: async () => [[], []], updateValues: async () => {}, appendRow: async () => {} },
    usuarios: {
      readValues: async () => [["ID", "Usuário", "Tipo de Perfil"], ...[...adminDaPlanilha].map((id) => [id, `u${id}`, "Admin"])],
    },
  },
}));
mock.module(R + "services/googleDriveService.ts", () => ({ ...realDrive, DRIVE_FOLDERS: { musicas: "m", albuns: "a", musicVideos: "v" }, uploadFileToDrive: async () => "https://drive.exemplo.com/capa" }));
mock.module(R + "services/musicasDbService.ts", () => ({ getCatalogoDb: () => (comD1 ? {} : null), buildMusicaUpsertStatement: (_db: unknown, m: { codigoUnico: string }) => ({ run: async () => { upsertsD1.push(m.codigoUnico); } }) }));
mock.module(R + "controllers/userController.ts", () => ({
  getUserProfile: async (id: string) => {
    if (id === "888") throw new Error("planilha fora do ar");
    return { associatedArtists: perfis[id] ?? ["Artista Independente"], playerName: nomes[id] ?? "" };
  },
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

test("PUT: perfil que falha ao ler (getUserProfile lança) ou artista genérico nunca é dono", async () => {
  escritas.length = 0;
  expect((await put("888")).status).toBe(403);
  expect((await put("777")).status).toBe(403); // "Artista Independente"
  expect(escritas).toEqual([]);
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

// ---- Rodada de correção 1 ----

test("CRÍTICO: dono de uma música com o codigoUnico de OUTRA no corpo → 403 e nada na EDIÇÃO CHARTS nem no D1", async () => {
  escritas.length = 0; upsertsD1.length = 0; comD1 = true;
  try {
    const r = await put("100", { rowIndex: 2, codigoUnico: "EMP002" }); // EMP002 = música do Caio
    expect(r.status).toBe(403);
    expect(escritas).toEqual([]);
    expect(upsertsD1).toEqual([]);
  } finally { comD1 = false; }
});

test("CRÍTICO: com o codigoUnico da própria linha o dono segue editando (EDIÇÃO CHARTS e D1 usam o da linha)", async () => {
  escritas.length = 0; upsertsD1.length = 0; comD1 = true;
  try {
    expect((await put("100", { rowIndex: 2, codigoUnico: "emp001" })).status).toBe(200);
    expect(escritas.filter((e) => e.startsWith("edicaoCharts"))).toEqual(["edicaoCharts EDIÇÃO CHARTS B2"]);
    expect(upsertsD1).toEqual(["EMP001"]); // vale o valor da linha (Z), não o do corpo
  } finally { comD1 = false; }
});

test("CRÍTICO: Z vazio: nenhum codigoUnico do corpo vale (a fórmula depende da linha da EDIÇÃO CHARTS, não da Musicas)", async () => {
  // Musicas linha 6 (Z vazio) ≠ EDIÇÃO CHARTS: o código "EMP005" aqui apontaria a OUTRA música. Linhas diferentes de propósito.
  escritas.length = 0; upsertsD1.length = 0; comD1 = true;
  try {
    for (const codigo of ["EMP005", "EMP002", "EMP001"]) expect((await put("100", { rowIndex: 6, codigoUnico: codigo })).status).toBe(403);
    expect(escritas).toEqual([]);
    expect(upsertsD1).toEqual([]);
    // sem código o salvamento normal do dono segue valendo
    expect((await put("100", { rowIndex: 6 })).status).toBe(200);
    expect((await put("100", { rowIndex: 6, codigoUnico: "" })).status).toBe(200);
    expect(upsertsD1).toEqual([]);
    expect(escritas.some((e) => e.startsWith("Musicas H6"))).toBe(true);
  } finally { comD1 = false; }
});

test("CRÍTICO: admin continua podendo mandar o codigoUnico", async () => {
  comD1 = true; upsertsD1.length = 0;
  try {
    expect((await put(ADMIN_TG_ID, { rowIndex: 3, codigoUnico: "EMP002" })).status).toBe(200);
    expect(upsertsD1).toEqual(["EMP002"]);
  } finally { comD1 = false; }
});

test("créditos conjuntos: 'Ana & Bia - X' é editável pelo dono da Ana e da Bia; Ana nunca casa com Mariana", async () => {
  expect((await put("100", { rowIndex: 5 })).status).toBe(200);
  expect((await put("300", { rowIndex: 5 })).status).toBe(200);
  expect((await put("200", { rowIndex: 5 })).status).toBe(403);
  expect((await put("100", { rowIndex: 4 })).status).toBe(403); // "Mariana"
});

for (const credito of ["Ana feat. Bia", "Ana ft. Bia", "Ana, Bia", "Ana x Bia", "Ana feat Bia"]) {
  test(`créditos conjuntos: "${credito}" casa Ana e Bia, não Cai`, async () => {
    musicas[4] = mus(`${credito} - Duo`, credito, "EMP004");
    try {
      expect((await put("100", { rowIndex: 5 })).status).toBe(200);
      expect((await put("300", { rowIndex: 5 })).status).toBe(200);
      expect((await put("200", { rowIndex: 5 })).status).toBe(403);
    } finally { musicas[4] = mus("Ana & Bia - Duo", "Ana & Bia", "EMP004"); }
  });
}

test("álbum sem prefixo em G: o criador (E = id ou F = nome do jogador) edita; quem não é não", async () => {
  expect((await put("100", { tipo: "albuns", rowIndex: 3 })).status).toBe(200); // E = 100
  expect((await put("200", { tipo: "albuns", rowIndex: 3 })).status).toBe(403);
  expect((await put("100", { tipo: "albuns", rowIndex: 5 })).status).toBe(403); // E/F de outra pessoa
  expect((await put("100", { tipo: "albuns", rowIndex: 4 })).status).toBe(403); // "Mariana - Z"
});

test("vídeo (music-videos): dono pelo prefixo da coluna B, ou pelo ID do usuário se não houver prefixo", async () => {
  expect((await put("100", { tipo: "music-videos", rowIndex: 2 })).status).toBe(200);
  expect((await put("200", { tipo: "music-videos", rowIndex: 2 })).status).toBe(403);
  expect((await put("100", { tipo: "music-videos", rowIndex: 4 })).status).toBe(200); // A = 100
  expect((await put("200", { tipo: "music-videos", rowIndex: 4 })).status).toBe(403);
  expect((await put("100", { tipo: "videos", rowIndex: 3 })).status).toBe(403); // "Caio - Clipe2"
});

test("GET: o dono da Ana não recebe linhas da Mariana (só o que ele mesmo poderia editar)", async () => {
  const j = await (await get("100", "Ana")).json();
  const titulos = j.data.map((i: { titulo: string }) => i.titulo);
  expect(titulos).toContain("Ana - Vidro");
  expect(titulos).toContain("Ana & Bia - Duo");
  expect(titulos.some((t: string) => /Mariana/.test(t))).toBe(false);
  // admin segue como sempre (casamento por includes)
  const adm = await (await get(ADMIN_TG_ID, "Ana")).json();
  expect(adm.data.some((i: { titulo: string }) => /Mariana/.test(i.titulo))).toBe(true);
});

test("GET: ' Ana ' com espaços e outra caixa vale como a Ana", async () => {
  const r = await get("100", "  aNa ");
  expect(r.status).toBe(200);
  expect((await r.json()).data.length).toBeGreaterThan(0);
});

test("GET álbuns: o dono recebe o álbum sem prefixo que ele criou, e não o de outro", async () => {
  const j = await (await get("100", "Ana", "albuns")).json();
  const ids = j.data.map((i: { rowIndex: number }) => i.rowIndex);
  expect(ids).toContain(2);
  expect(ids).not.toContain(4);
});

test("álbum: E (ID do Criador) manda; F só vale com E vazio e nome real (nunca 'Jogador')", async () => {
  const antes = albuns.length;
  albuns.push(alb("Sem Prefixo A", "999", "Criador Cem"));          // linha 6: E de outro, F = nome do 100
  albuns.push(alb("Sem Prefixo B", "", "Jogador"));                  // linha 7: E vazio, F = "Jogador"
  albuns.push(alb("Sem Prefixo C", "", "Criador Cem"));              // linha 8: E vazio, F = nome real do 100
  albuns.push(alb("Sem Prefixo D", "100", "Outro Nome"));            // linha 9: E = 100
  nomes["400"] = "Jogador"; perfis["400"] = ["Zeca"];
  try {
    expect((await put("100", { tipo: "albuns", rowIndex: 6 })).status).toBe(403);
    expect((await put("400", { tipo: "albuns", rowIndex: 7 })).status).toBe(403);
    expect((await put("100", { tipo: "albuns", rowIndex: 8 })).status).toBe(200);
    expect((await put("100", { tipo: "albuns", rowIndex: 9 })).status).toBe(200);
  } finally { albuns.length = antes; delete nomes["400"]; delete perfis["400"]; }
});

test("créditos: separador sem espaço não separa; letra acentuada não quebra ('Lúx' não é 'Lú', 'AC/DC' não é 'AC')", async () => {
  musicas.push(mus("Lúx - X", "Lúx", "EMP010"), mus("AC/DC - X", "AC/DC", "EMP011"));
  perfis["500"] = ["Lú"]; perfis["600"] = ["AC"]; perfis["700"] = ["AC/DC"];
  try {
    expect((await put("500", { rowIndex: 7 })).status).toBe(403);
    expect((await put("600", { rowIndex: 8 })).status).toBe(403);
    expect((await put("700", { rowIndex: 8 })).status).toBe(200);
  } finally { musicas.length -= 2; delete perfis["500"]; delete perfis["600"]; delete perfis["700"]; }
});

test("GET: admin que também é dono do artista recebe a lista inteira de antes (com a Mariana)", async () => {
  perfis["900"] = ["Ana"];
  try {
    _zerarCacheAdmin();
    const j = await (await get("900", "Ana")).json();
    expect(j.data.some((i: { titulo: string }) => /Mariana/.test(i.titulo))).toBe(true);
  } finally { delete perfis["900"]; }
});

test("21b: codigoUnico só com espaços não vira chave '' no D1; 'emp001' usa o 'EMP001' da linha", async () => {
  escritas.length = 0; upsertsD1.length = 0; comD1 = true;
  try {
    expect((await put("100", { rowIndex: 2, codigoUnico: "   " })).status).toBe(200);
    expect(upsertsD1).toEqual([]);
    expect((await put("100", { rowIndex: 2, codigoUnico: "  emp001  " })).status).toBe(200);
    expect(upsertsD1).toEqual(["EMP001"]);
    expect(escritas.filter((e) => e.startsWith("edicaoCharts"))).toEqual(["edicaoCharts EDIÇÃO CHARTS B2"]);
    // admin: mesmo comportamento de antes, só com trim
    upsertsD1.length = 0;
    expect((await put(ADMIN_TG_ID, { rowIndex: 3, codigoUnico: " EMP002 " })).status).toBe(200);
    expect(upsertsD1).toEqual(["EMP002"]);
  } finally { comD1 = false; }
});
