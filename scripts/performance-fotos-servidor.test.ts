import { beforeEach, expect, mock, test } from "bun:test";
// "Performance em fotos" (Fórum › Vídeos): o lançamento é uma linha comum de "Music Videos", com o
// texto na coluna I e as URLs das fotos na coluna V (JSON). O controlador de verdade roda aqui com
// planilhas falsas que GUARDAM o que foi escrito — molde de scripts/video-clipe-editar.test.ts.
// Uso: bun test scripts/performance-fotos-servidor.test.ts   (mock.module: rodar isolado)
const R = new URL("../backend/src/", import.meta.url).pathname;

type Aba = string[][];
let abas: Record<string, Aba>;
let escritas: { aba: string; intervalo: string }[];
const col = (l: string) => [...l].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
const linhaCom = (c: Record<string, string>, tam = 60) => { const l = Array(tam).fill(""); for (const k in c) l[col(k)] = c[k]; return l; };
const planilha = {
  readValues: async (aba: string, intervalo?: string) => {
    if (!abas[aba]) return [];
    const umaLinha = /^A(\d+):[A-Z]+\1$/.exec(intervalo ?? "");
    if (umaLinha) return abas[aba].slice(+umaLinha[1] - 1, +umaLinha[1]).map((l) => [...l]);
    const m = /^([A-Z]+)(\d+):\1\2$/.exec(intervalo ?? "");
    if (m) return [[abas[aba][+m[2] - 1]?.[col(m[1])] ?? ""]];
    const faixa = /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(intervalo ?? "");
    if (faixa) {
      const de = col(faixa[1]);
      const ate = col(faixa[3]);
      return abas[aba].slice(+faixa[2] - 1, +faixa[4]).map((l) => l.slice(de, ate + 1));
    }
    return abas[aba].map((l) => [...l]);
  },
  updateValues: async (aba: string, intervalo: string, valores: string[][]) => {
    const m = /^([A-Z]+)(\d+)/.exec(intervalo)!;
    abas[aba] ??= [];
    while (abas[aba].length < +m[2]) abas[aba].push(linhaCom({}));
    valores[0].forEach((v, i) => { abas[aba][+m[2] - 1][col(m[1]) + i] = v; });
    escritas.push({ aba, intervalo });
    return true;
  },
  findRows: async (aba: string, f: (r: string[], i: number) => boolean) => abas[aba].map((row, i) => ({ row, rowIndex: i + 1 })).filter((x) => f(x.row, x.rowIndex - 1)),
};
const real = await import(R + "services/googleSheetsService.ts");
mock.module(R + "services/googleSheetsService.ts", () => ({ ...real, googleSheetsService: { principal: planilha, edicaoCharts: planilha, registrosCharts: planilha, usuarios: planilha } }));
mock.module(R + "google/service-account.ts", () => ({ getGoogleAccessToken: async () => "t", getDriveOAuthAccessToken: async () => "t", readRuntimeEnv: () => "" }));
mock.module(R + "services/logSistemaService.ts", () => ({ registrarLogSistema: async () => {}, traduzirErroEscrita: () => ({ causaProvavel: "", comoResolver: "" }) }));
let mimeNoDrive = "video/mp4";
(globalThis as any).fetch = async () => new Response(JSON.stringify({ name: "arquivo", mimeType: mimeNoDrive }), { status: 200 });

const { criarVideoNoCatalogo } = await import(R + "controllers/gestaoController.ts");

const MUSICA = "Ana - Hino";
const VIDEO_MP4 = "https://drive.google.com/file/d/1NovoArquivoMp4xxxxxxxxxxxxxxxx/view";
const TEXTO = "Primeiro parágrafo.\nSegundo.\nTerceiro.\nQuarto.\nQuinto.";
const linhaNova = () => abas["Music Videos"][1];
const escritaDaLinha = () => escritas.find((e) => e.aba === "Music Videos")!;
/** Só o que foi escrito nas abas do catálogo (REGISTRO tem caminho e teste próprios). */
const escritasDoCatalogo = () => escritas.filter((e) => e.aba !== "REGISTRO");

beforeEach(() => {
  escritas = [];
  mimeNoDrive = "video/mp4";
  abas = {
    "Music Videos": [linhaCom({ B: "Título do tópico" }, 25), linhaCom({}, 25)],
    "EDIÇÃO CHARTS": [linhaCom({}), linhaCom({ B: MUSICA, BD: "EMP001" })],
    // Publicar vídeo grava o ponto em REGISTRO desde 23/12 (registroDeLancamento.ts).
    REGISTRO: [linhaCom({ B: "NOME DO OFF", C: "CONTEÚDO PARA REGISTRO", D: "TIPO DO REGISTRO" })],
    DADOS: [linhaCom({ U: "TIPO" }), linhaCom({ U: "PERFORMANCE EM FOTOS (EVENTOS & DIVULGAÇÃO)", V: "180000" })],
    Musicas: [linhaCom({})],
    Pontos: [linhaCom({}), linhaCom({ D: MUSICA, N: "FALSE" })],
    "INFOS MÚSICAS": [linhaCom({})],
  };
});

const fotos = ["https://drive.google.com/u1", "https://drive.google.com/u2", "https://drive.google.com/u3"];
const base = {
  tituloVideo: "Noite no Teatro",
  artistaResponsavel: "Ana",
  categoriaVideo: "Performance em fotos",
  musicasVinculadas: [MUSICA],
  descricao: TEXTO,
  fotos,
  capaUrl: "",
  nomeJogador: "Jogadora",
};
const criar = (o: Record<string, unknown> = {}) => criarVideoNoCatalogo({ ...base, ...o } as any);

test("grava tipo, texto, capa e fotos nas colunas certas", async () => {
  const r = await criar();
  expect(r.success).toBe(true);
  const l = linhaNova();
  expect(l[col("B")]).toBe("Ana - Noite no Teatro");
  expect(l[col("H")]).toBe("Performance em fotos");
  expect(l[col("I")]).toBe(TEXTO);
  expect(l[col("M")]).toBe("");
  expect(l[col("T")]).toBe(fotos[0]); // sem capa própria, a 1ª foto
  expect(JSON.parse(l[col("V")])).toEqual(fotos);
  expect(escritaDaLinha().intervalo).toMatch(/^A\d+:V\d+$/);
});

test("capa própria vence a primeira foto", async () => {
  await criar({ capaUrl: "https://drive.google.com/capa" });
  expect(linhaNova()[col("T")]).toBe("https://drive.google.com/capa");
});

test("sem link de vídeo nenhum, publica mesmo assim", async () => {
  const r = await criar({ mediaUrl: "" });
  expect(r.success).toBe(true);
  expect(linhaNova()[col("M")]).toBe("");
});

test("menos de 3 fotos é recusado no servidor, sem gravar nada", async () => {
  const r = await criar({ fotos: [fotos[0]] });
  expect(r).toEqual({ success: false, error: "Envie pelo menos 3 fotos da performance." });
  expect(escritasDoCatalogo()).toEqual([]);
});

test("mais de 10 fotos é recusado no servidor", async () => {
  const r = await criar({ fotos: Array(11).fill(fotos[0]) });
  expect(r).toEqual({ success: false, error: "No máximo 10 fotos por performance." });
  expect(escritasDoCatalogo()).toEqual([]);
});

test("texto com menos de 5 parágrafos é recusado no servidor", async () => {
  const r = await criar({ descricao: "um\n\n \n\n" });
  expect(r).toEqual({ success: false, error: "O texto da performance precisa de pelo menos 5 parágrafos." });
  expect(escritasDoCatalogo()).toEqual([]);
});

test("vídeo comum continua exigindo formato válido e não escreve na V", async () => {
  mimeNoDrive = "video/x-msvideo";
  const avi = await criarVideoNoCatalogo({
    tituloVideo: "Clipe", artistaResponsavel: "Ana", nomeJogador: "J", tipoVideo: "Music Video",
    musicasVinculadas: [MUSICA], mediaUrl: VIDEO_MP4, capaUrl: "",
  } as any);
  expect(avi.success).toBe(false);
  expect(escritasDoCatalogo()).toEqual([]);

  mimeNoDrive = "video/mp4";
  const ok = await criarVideoNoCatalogo({
    tituloVideo: "Clipe", artistaResponsavel: "Ana", nomeJogador: "J", tipoVideo: "Music Video",
    musicasVinculadas: [MUSICA], mediaUrl: VIDEO_MP4, capaUrl: "",
  } as any);
  expect(ok.success).toBe(true);
  expect(linhaNova()[col("V")]).toBe("");
  expect(linhaNova()[col("I")]).toBe("");
});

test("performance em fotos não aceita link de pasta do Drive na capa", async () => {
  const r = await criar({ capaUrl: "https://drive.google.com/drive/folders/1AbC" });
  expect(r.success).toBe(false);
  expect(escritasDoCatalogo()).toEqual([]);
});
