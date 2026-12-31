import { beforeEach, expect, mock, test } from "bun:test";
// Lançar vídeo passa a gravar o ponto em REGISTRO, uma linha por música vinculada — mesma lógica do
// registro de comentário (o dono: "vídeos deveriam registrar sim, acho que foi algo que eu
// esqueci"). Aqui o serviço e o controlador de verdade rodam com planilhas falsas.
// Uso: bun test scripts/registro-lancamento.test.ts   (mock.module: rodar isolado)
const R = new URL("../backend/src/", import.meta.url).pathname;

type Aba = string[][];
let abas: Record<string, Aba>;
let escritas: { aba: string; intervalo: string }[];
let leituras: { aba: string; intervalo?: string }[];
let logs: { categoria: string; oQueAconteceu: string }[];
const col = (l: string) => [...l].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
const linhaCom = (c: Record<string, string>, tam = 60) => { const l = Array(tam).fill(""); for (const k in c) l[col(k)] = c[k]; return l; };
const planilha = {
  readValues: async (aba: string, intervalo?: string) => {
    leituras.push({ aba, intervalo });
    if (!abas[aba]) throw new Error(`aba inexistente: ${aba}`);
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
    const coluna = /^([A-Z]+):\1$/.exec(intervalo ?? "");
    if (coluna) return abas[aba].map((l) => [l[col(coluna[1])] ?? ""]);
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
  findRows: async (aba: string, f: (r: string[], i: number) => boolean) => (abas[aba] ?? []).map((row, i) => ({ row, rowIndex: i + 1 })).filter((x) => f(x.row, x.rowIndex - 1)),
};
const real = await import(R + "services/googleSheetsService.ts");
mock.module(R + "services/googleSheetsService.ts", () => ({ ...real, googleSheetsService: { principal: planilha, edicaoCharts: planilha, registrosCharts: planilha, usuarios: planilha } }));
mock.module(R + "google/service-account.ts", () => ({ getGoogleAccessToken: async () => "t", getDriveOAuthAccessToken: async () => "t", readRuntimeEnv: () => "" }));
mock.module(R + "services/logSistemaService.ts", () => ({
  registrarLogSistema: async (l: { categoria: string; oQueAconteceu: string }) => { logs.push(l); },
  traduzirErroEscrita: () => ({ causaProvavel: "", comoResolver: "" }),
}));
(globalThis as any).fetch = async () => new Response(JSON.stringify({ name: "arquivo", mimeType: "video/mp4" }), { status: 200 });

const { TIPO_POR_CATEGORIA, registrarLancamentoNoRegistro, tipoDoRegistro } = await import(R + "services/registroDeLancamento.ts");
const { criarVideoNoCatalogo } = await import(R + "controllers/gestaoController.ts");
const { CATEGORIAS_VIDEO, CATEGORIA_PERFORMANCE_FOTOS } = await import("../src/lib/gestao/novoVideo.ts");

const UM = "Ana - Um";
const DOIS = "Ana - Dois";
const TRES = "Ana - Três";
const TIPO_FOTOS = "PERFORMANCE EM FOTOS (EVENTOS & DIVULGAÇÃO)";
/** Linhas de REGISTRO de verdade: B, C e D (A e E nunca são escritas). */
const linhasDeRegistro = () =>
  (abas["REGISTRO"] ?? []).slice(1).filter((l) => (l[1] || "").trim()).map((l) => [l[1], l[2], l[3]]);

beforeEach(() => {
  escritas = [];
  leituras = [];
  logs = [];
  abas = {
    REGISTRO: [linhaCom({ B: "NOME DO OFF", C: "CONTEÚDO PARA REGISTRO", D: "TIPO DO REGISTRO" })],
    DADOS: [
      linhaCom({ T: "CLASSE", U: "TIPO", V: "VALOR", W: "GRUPO" }),
      linhaCom({ U: "VÍDEOS (CLIPES, LYRICS E ALTERNATIVOS)", V: "180000" }),
      linhaCom({ U: "VÍDEOS (PRÉVIAS, COMERCIAIS & OUTROS ATÉ 1 MIN)", V: "150000" }),
      linhaCom({ U: "PERFORMANCE (EVENTOS & DIVULGAÇÃO)", V: "180000" }),
      linhaCom({ U: "TRANSMISSÕES (CURTAS, LONGAS, LISTENNING ALBUM)", V: "200000" }),
      linhaCom({ U: "COMERCIAIS (VÍDEOS, BANNERS)", V: "150000" }),
      linhaCom({ U: TIPO_FOTOS, V: "180000" }),
    ],
    "EDIÇÃO CHARTS": [
      linhaCom({ B: "TÍTULO" }),
      linhaCom({ B: UM, BD: "EMP001" }),
      linhaCom({ B: DOIS, BD: "EMP002" }),
      linhaCom({ B: TRES, BD: "EMP003" }),
    ],
    "Music Videos": [linhaCom({ B: "Título do tópico" }, 25), linhaCom({}, 25)],
    Musicas: [linhaCom({})],
    Pontos: [linhaCom({}), linhaCom({ D: UM, N: "FALSE" })],
    "INFOS MÚSICAS": [linhaCom({})],
  };
});

test("toda categoria do formulário tem tipo de registro", () => {
  for (const c of [...CATEGORIAS_VIDEO, CATEGORIA_PERFORMANCE_FOTOS]) expect(tipoDoRegistro(c)).toBeTruthy();
  expect(Object.keys(TIPO_POR_CATEGORIA)).toHaveLength(CATEGORIAS_VIDEO.length + 1);
});

test("os tipos são os aprovados pelo dono", () => {
  expect(tipoDoRegistro("Music Video")).toBe("VÍDEOS (CLIPES, LYRICS E ALTERNATIVOS)");
  expect(tipoDoRegistro("Visualizer")).toBe("VÍDEOS (CLIPES, LYRICS E ALTERNATIVOS)");
  expect(tipoDoRegistro("Performance")).toBe("PERFORMANCE (EVENTOS & DIVULGAÇÃO)");
  expect(tipoDoRegistro("Live")).toBe("TRANSMISSÕES (CURTAS, LONGAS, LISTENNING ALBUM)");
  expect(tipoDoRegistro("Comercial")).toBe("COMERCIAIS (VÍDEOS, BANNERS)");
  expect(tipoDoRegistro("Behind the Scenes")).toBe("VÍDEOS (PRÉVIAS, COMERCIAIS & OUTROS ATÉ 1 MIN)");
  expect(tipoDoRegistro("Performance em fotos")).toBe(TIPO_FOTOS);
  expect(tipoDoRegistro("Coisa Nova")).toBeNull();
});

test("uma linha por música vinculada", async () => {
  const r = await registrarLancamentoNoRegistro({ nomeJogador: "Jogadora", categoria: "Behind the Scenes", musicas: [UM, DOIS, TRES] });
  expect(r.gravadas).toBe(3);
  expect(r.faltaram).toEqual([]);
  expect(linhasDeRegistro()).toEqual([
    ["Jogadora", UM, "VÍDEOS (PRÉVIAS, COMERCIAIS & OUTROS ATÉ 1 MIN)"],
    ["Jogadora", DOIS, "VÍDEOS (PRÉVIAS, COMERCIAIS & OUTROS ATÉ 1 MIN)"],
    ["Jogadora", TRES, "VÍDEOS (PRÉVIAS, COMERCIAIS & OUTROS ATÉ 1 MIN)"],
  ]);
});

test("música que não resolve em EDIÇÃO CHARTS entra em faltaram e não grava linha errada", async () => {
  const r = await registrarLancamentoNoRegistro({ nomeJogador: "Jogadora", categoria: "Performance", musicas: [UM, "Ana - Não existe"] });
  expect(r.gravadas).toBe(1);
  expect(r.faltaram).toEqual(["Ana - Não existe"]);
  expect(linhasDeRegistro()).toEqual([["Jogadora", UM, "PERFORMANCE (EVENTOS & DIVULGAÇÃO)"]]);
});

test("categoria fora do mapa: nenhuma linha e um aviso em LOGS", async () => {
  const r = await registrarLancamentoNoRegistro({ nomeJogador: "Jogadora", categoria: "Coisa Nova", musicas: [UM] });
  expect(r).toEqual({ tipo: null, gravadas: 0, faltaram: [UM] });
  expect(linhasDeRegistro()).toEqual([]);
  expect(logs[0].categoria).toBe("Falha de escrita");
});

test("tipo que não está em DADOS!U avisa em LOGS e grava assim mesmo", async () => {
  abas["DADOS"] = abas["DADOS"].filter((l) => l[col("U")] !== TIPO_FOTOS);
  const r = await registrarLancamentoNoRegistro({ nomeJogador: "Jogadora", categoria: "Performance em fotos", musicas: [UM] });
  expect(r.gravadas).toBe(1);
  expect(logs[0].oQueAconteceu).toContain("não está na tabela de valores");
});

test("três músicas custam uma leitura só de EDIÇÃO CHARTS", async () => {
  await registrarLancamentoNoRegistro({ nomeJogador: "Jogadora", categoria: "Performance", musicas: [UM, DOIS, TRES] });
  expect(leituras.filter((l) => l.aba === "EDIÇÃO CHARTS")).toHaveLength(1);
});

const videoBase = {
  tituloVideo: "Noite no Teatro",
  artistaResponsavel: "Ana",
  nomeJogador: "Jogadora",
  capaUrl: "",
  musicasVinculadas: [UM],
};
const fotos = ["https://drive.google.com/u1", "https://drive.google.com/u2", "https://drive.google.com/u3"];
const TEXTO = "Um.\nDois.\nTrês.\nQuatro.\nCinco.";

test("publicar performance em fotos grava a linha de REGISTRO", async () => {
  const r = await criarVideoNoCatalogo({ ...videoBase, categoriaVideo: "Performance em fotos", descricao: TEXTO, fotos } as any);
  expect(r.success).toBe(true);
  expect(linhasDeRegistro()).toEqual([["Jogadora", UM, TIPO_FOTOS]]);
});

test("publicar vídeo comum também registra, com o tipo da categoria", async () => {
  const r = await criarVideoNoCatalogo({ ...videoBase, tipoVideo: "Live", mediaUrl: "" } as any);
  expect(r.success).toBe(true);
  expect(linhasDeRegistro()).toEqual([["Jogadora", UM, "TRANSMISSÕES (CURTAS, LONGAS, LISTENNING ALBUM)"]]);
});

test("material antigo registra igual", async () => {
  const r = await criarVideoNoCatalogo({ ...videoBase, tipoVideo: "Performance", mediaUrl: "", dataLancamento: "2024-03-10" } as any);
  expect(r.success).toBe(true);
  expect(linhasDeRegistro()).toHaveLength(1);
});

test("ponto que não entrou vira warning pro jogador, sem desfazer a publicação", async () => {
  abas["EDIÇÃO CHARTS"] = [linhaCom({ B: "TÍTULO" })]; // nenhuma música resolve
  const r = await criarVideoNoCatalogo({ ...videoBase, tipoVideo: "Performance", mediaUrl: "" } as any);
  expect(r.success).toBe(true);
  expect(r.success && r.data.warning).toContain(UM);
  expect(linhasDeRegistro()).toEqual([]);
});

test("erro ao gravar em REGISTRO não derruba a publicação (o vídeo já está na planilha)", async () => {
  delete abas["REGISTRO"]; // leitura de REGISTRO estoura, como numa batida de cota
  const r = await criarVideoNoCatalogo({ ...videoBase, tipoVideo: "Performance", mediaUrl: "" } as any);
  expect(r.success).toBe(true);
  expect(r.success && r.data.warning).toContain("REGISTRO");
  expect(abas["Music Videos"][1][1]).toBe("Ana - Noite no Teatro"); // gravado e mantido
});
