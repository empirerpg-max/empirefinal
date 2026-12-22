import { beforeEach, expect, mock, test } from "bun:test";
// Caso "Obsession" (12/2026): clipe em AVI, vinculado à música errada porque a certa era "Material
// Antigo" (pendente) e não aparecia para escolher, e sem jeito de corrigir pelo app. Aqui os
// controladores de verdade rodam com planilhas falsas que GUARDAM o que foi escrito.
// Uso: bun test scripts/video-clipe-editar.test.ts   (mock.module: rodar isolado)
const R = new URL("../backend/src/", import.meta.url).pathname;

type Aba = string[][];
let abas: Record<string, Aba>;
let escritas: { aba: string; intervalo: string }[];
const col = (l: string) => [...l].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
const linhaCom = (c: Record<string, string>, tam = 60) => { const l = Array(tam).fill(""); for (const k in c) l[col(k)] = c[k]; return l; };
const planilha = {
  readValues: async (aba: string, intervalo?: string) => {
    const umaLinha = /^A(\d+):[A-Z]+\1$/.exec(intervalo ?? "");
    if (umaLinha) return abas[aba].slice(+umaLinha[1] - 1, +umaLinha[1]).map((l) => [...l]);
    const m = /^([A-Z]+)(\d+):\1\2$/.exec(intervalo ?? "");
    return m ? [[abas[aba][+m[2] - 1]?.[col(m[1])] ?? ""]] : abas[aba].map((l) => l.slice(/^[A-Z]+1:/.test(intervalo ?? "") ? col(intervalo!.match(/^[A-Z]+/)![0]) : 0));
  },
  updateValues: async (aba: string, intervalo: string, valores: string[][]) => {
    const m = /^([A-Z]+)(\d+)/.exec(intervalo)!;
    valores[0].forEach((v, i) => { abas[aba][+m[2] - 1][col(m[1]) + i] = v; });
    escritas.push({ aba, intervalo });
    return true;
  },
  findRows: async (aba: string, f: (r: string[], i: number) => boolean) => abas[aba].map((row, i) => ({ row, rowIndex: i + 1 })).filter((x) => f(x.row, x.rowIndex - 1)),
};
const real = await import(R + "services/googleSheetsService.ts");
mock.module(R + "services/googleSheetsService.ts", () => ({ ...real, googleSheetsService: { principal: planilha, edicaoCharts: planilha, registrosCharts: planilha, usuarios: planilha } }));
mock.module(R + "google/service-account.ts", () => ({ getGoogleAccessToken: async () => "t", getDriveOAuthAccessToken: async () => "t", readRuntimeEnv: () => "" }));
mock.module(R + "services/sessionService.ts", () => ({
  extractBearerToken: (r: Request) => r.headers.get("Authorization")?.replace(/^Bearer /, "") ?? null,
  verifySessionToken: async (t: string | null) => (t ? { usuario: t, id: t } : null),
  requestProvesAdmin: async (r: Request) => r.headers.get("Authorization") === "Bearer admin",
}));
mock.module(R + "services/logSistemaService.ts", () => ({ registrarLogSistema: async () => {}, traduzirErroEscrita: () => ({ causaProvavel: "", comoResolver: "" }) }));
const artistas = await import(R + "controllers/artistasController.ts");
mock.module(R + "controllers/artistasController.ts", () => ({ ...artistas, getArtistNamesForOwner: async (id: string) => (id === "ash" ? ["Ashley Spring"] : ["Outra Pessoa"]), resolveIdByUsuario: async () => "" }));
let mimeNoDrive = "video/mp4";
(globalThis as any).fetch = async () => new Response(JSON.stringify({ name: "arquivo", mimeType: mimeNoDrive }), { status: 200 });

const { trocarMidiaDoVideoController, clipeEhDoJogador } = await import(R + "controllers/videoEditarController.ts");
const { getReleasesForEditController, updateReleaseController, tituloDeVideoComArtista } = await import(R + "controllers/editController.ts");
const { criarVideoNoCatalogo } = await import(R + "controllers/gestaoController.ts");

const CERTA = "Ashley Spring - Obsession";
const ERRADA = "Ashley Spring - I'll Be Home for Christmas";
const NOVO = "https://drive.google.com/file/d/1NovoArquivoMp4xxxxxxxxxxxxxxxx/view";
const clipe = () => abas["Music Videos"][1];
const pontos = (musica: string) => { const l = abas["Pontos"].find((r) => r[3] === musica)!; return [l[13], l[14]]; };

beforeEach(() => {
  escritas = [];
  mimeNoDrive = "video/mp4";
  abas = {
    "Music Videos": [
      linhaCom({ B: "Título do tópico" }, 21),
      linhaCom({ B: `${CERTA} (Official Video)`, F: "video_1", H: "Music Video", I: "desc", J: "16/10/2018", K: "drive", M: "https://drive.google.com/file/d/1AviAviAviAviAviAviAviAviAvi/view", P: ERRADA, U: "EMP002" }, 21),
    ],
    "EDIÇÃO CHARTS": [linhaCom({}), linhaCom({ B: CERTA, BD: "EMP001" }), linhaCom({ B: ERRADA, BD: "EMP002" }), linhaCom({ B: "Ashley Spring - Sem Código" })],
    Musicas: [linhaCom({})],
    Pontos: [linhaCom({}), linhaCom({ D: CERTA, N: "FALSE" }), linhaCom({ D: ERRADA, N: "TRUE", O: "16/10/2018" })],
    "INFOS MÚSICAS": [linhaCom({})],
  };
});
const put = async (body: unknown, quem = "ash") => {
  const res = await trocarMidiaDoVideoController(new Request("http://x/api/editar/video", { method: "PUT", headers: quem ? { Authorization: `Bearer ${quem}` } : {}, body: JSON.stringify(body) }));
  return { status: res.status, ...(await res.json()) } as any;
};
const base = { rowIndex: 2, topicId: "video_1" };

test("trocar a música: nome, Código único e Pontos andam juntos (sai da errada, entra na certa)", async () => {
  expect(await put({ ...base, musicasVinculadas: [CERTA] })).toMatchObject({ status: 200, success: true });
  expect([clipe()[col("P")], clipe()[col("U")]]).toEqual([CERTA, "EMP001"]);
  expect(pontos(CERTA)).toEqual(["TRUE", "16/10/2018"]);
  expect(pontos(ERRADA)).toEqual(["FALSE", ""]);
  expect(escritas.some((e) => e.aba === "EDIÇÃO CHARTS")).toBe(false);
});
test("trocar o arquivo muda só a mídia", async () => {
  const antes = [...clipe()];
  expect((await put({ ...base, videoUrl: NOVO })).success).toBe(true);
  expect(clipe()[col("M")]).toBe(NOVO);
  antes[col("M")] = NOVO;
  expect(clipe()).toEqual(antes);
  expect(pontos(ERRADA)).toEqual(["TRUE", "16/10/2018"]);
});
test("a música antiga continua marcada se outro clipe usa, ou se a marca é de outra data", async () => {
  abas["Music Videos"].push(linhaCom({ B: "x", F: "video_2", H: "Music Video", P: ERRADA }, 21));
  await put({ ...base, musicasVinculadas: [CERTA] });
  expect(pontos(ERRADA)).toEqual(["TRUE", "16/10/2018"]);
  abas["Music Videos"].pop();
  clipe()[col("P")] = ERRADA;
  abas.Pontos[2][14] = "01/01/2020";
  expect((await put({ ...base, musicasVinculadas: [CERTA] })).warning).toContain("não foi mexida");
  expect(pontos(ERRADA)).toEqual(["TRUE", "01/01/2020"]);
});
test("nada é gravado quando o pedido não pode ser atendido", async () => {
  expect((await put({ ...base, videoUrl: NOVO }, "")).status).toBe(401);
  expect((await put({ ...base, videoUrl: NOVO }, "alheio")).status).toBe(403);
  expect((await put({ ...base, topicId: "video_9", videoUrl: NOVO })).status).toBe(409);
  expect((await put({ ...base, videoUrl: "" })).status).toBe(400);
  expect((await put({ ...base, videoUrl: NOVO, musicasVinculadas: ["Ashley Spring - Não Existe"] })).status).toBe(400);
  expect((await put({ ...base, musicasVinculadas: [CERTA, ERRADA] })).status).toBe(400);
  mimeNoDrive = "video/avi";
  expect((await put({ ...base, videoUrl: NOVO })).error).toContain("MP4");
  expect(escritas).toEqual([]);
});
test("administração troca o vídeo de qualquer artista; participante também é dono", async () => {
  expect((await put({ ...base, videoUrl: NOVO }, "admin")).success).toBe(true);
  expect(clipeEhDoJogador("Ana & Ashley Spring - X", [], ["ashley spring"])).toBe(true);
  expect(clipeEhDoJogador("Ashley Springer - X", [], ["Ashley Spring"])).toBe(false);
});
test("Código único que a fórmula não calculou: usa o da linha", async () => {
  await put({ ...base, musicasVinculadas: ["Ashley Spring - Sem Código"] });
  expect(clipe()[col("U")]).toBe("EMP003");
});
test("publicar um clipe por link do Drive em AVI é recusado antes de gravar", async () => {
  mimeNoDrive = "video/x-msvideo";
  const r = await criarVideoNoCatalogo({ tituloVideo: "Clipe", artistaResponsavel: "Ashley Spring", nomeJogador: "J", tipoVideo: "Music Video", musicasVinculadas: [CERTA], mediaUrl: NOVO } as any);
  expect(r.success).toBe(false);
  expect(escritas).toEqual([]);
});

test("editar o título mantém o artista e o clipe continua na lista de edição", async () => {
  const lista = async () => ((await (await getReleasesForEditController(new Request("http://x/api/editar?artist=Ashley%20Spring&tipo=videos"))).json()) as any).data;
  const item = (await lista())[0];
  expect(item.fields).toMatchObject({ topicId: "video_1", tipoVideo: "Music Video", musicasVinculadas: ERRADA });
  await updateReleaseController(new Request("http://x/api/editar", { method: "PUT", body: JSON.stringify({ tipo: "videos", rowIndex: 2, oldTitulo: item.titulo, topicId: item.fields.topicId, titulo: "Obsession (Clipe)", artista: "Ashley Spring" }) }));
  expect(clipe()[1]).toBe("Ashley Spring - Obsession (Clipe)");
  expect((await lista()).length).toBe(1);
  // já estava sem prefixo: aparece pela música vinculada
  clipe()[1] = "thorns";
  expect((await lista()).length).toBe(1);
});
test("título de vídeo: não repete, não perde e não troca o artista digitado", () => {
  expect(tituloDeVideoComArtista("Ana - Vidro", "Ana - Velho", "Ana")).toBe("Ana - Vidro");
  expect(tituloDeVideoComArtista("Ana - Ana - Vidro", "Ana - Velho", "Ana")).toBe("Ana - Vidro");
  expect(tituloDeVideoComArtista("Vidro", "Ana - Velho", "An")).toBe("Ana - Vidro");
  expect(tituloDeVideoComArtista("Ana & Bia - Vidro", "Ana - Velho", "Ana")).toBe("Ana & Bia - Vidro");
  expect(tituloDeVideoComArtista("Vidro", "Velho", "Ana")).toBe("Ana - Vidro");
});
test("título que mudou nos charts: acha pela música em Musicas (H) e pelo Código único (Z)", async () => {
  abas.Musicas.push(linhaCom({ H: "Ashley Spring - Nome Antigo", Z: "EMP001" }));
  await put({ ...base, musicasVinculadas: ["Ashley Spring - Nome Antigo"] });
  expect(clipe()[col("U")]).toBe("EMP001");
  expect(pontos(CERTA)).toEqual(["TRUE", "16/10/2018"]);
});
