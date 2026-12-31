import { beforeEach, expect, mock, test } from "bun:test";
// Leitura da galeria: a coluna V ("Fotos") vira `item.fotos`, e a lista de vídeos só devolve os
// tópicos de performance em fotos pra quem pede (`?incluirFotos=1`) — a versão anterior do app não
// pede, então nem vê (ela abriria um player vazio).
// Uso: bun test scripts/performance-fotos-leitura.test.ts   (mock.module: rodar isolado)
const R = new URL("../backend/src/", import.meta.url).pathname;

let abas: Record<string, string[][]>;
const planilha = {
  readValues: async (aba: string) => abas[aba] ?? [],
  updateValues: async () => true,
  findRows: async () => [],
};
const real = await import(R + "services/googleSheetsService.ts");
mock.module(R + "services/googleSheetsService.ts", () => ({ ...real, googleSheetsService: { principal: planilha, edicaoCharts: planilha, registrosCharts: planilha, usuarios: planilha } }));
mock.module(R + "google/service-account.ts", () => ({ getGoogleAccessToken: async () => "t", getDriveOAuthAccessToken: async () => "t", readRuntimeEnv: () => "" }));
mock.module(R + "services/logSistemaService.ts", () => ({ registrarLogSistema: async () => {}, traduzirErroEscrita: () => ({ causaProvavel: "", comoResolver: "" }) }));

const { buildCleanItem, getEmpirePlayVideosController } = await import(R + "controllers/empirePlayController.ts");

const item = (record: Record<string, string>) => buildCleanItem("Videos", record, 0);

// Cabeçalho real da aba "Music Videos" (A..U) + a coluna V da galeria.
const CABECALHO = [
  "ID do usuário", "Título do tópico", "ID da mensagem", "chat_id", "chat_id_interno",
  "message_thread_id", "Link direto", "Tipo de vídeo", "Descrição", "Data do envio", "fonte",
  "ID da mensagem", "Link do vídeo", "Likes por jogador", "Média Likes", "Nome original nos charts",
  "ID da mensagem", "Status da reconversão", "Reportado em", "Thumb", "Código único", "Fotos",
];
const linha = (c: Record<string, string>) => {
  const l = Array(22).fill("");
  for (const k in c) l[CABECALHO.indexOf(k)] = c[k];
  return l;
};
/** `title` vem sem o prefixo do artista: `buildCleanItem` separa "Artista - Título". */
const listar = async (busca: string) => {
  const res = await getEmpirePlayVideosController(new Request(`http://x/api/empire-play/videos${busca}`));
  return ((await res.json()) as any).data as { title: string; fotos?: string[] }[];
};

beforeEach(() => {
  abas = {
    "Music Videos": [
      CABECALHO,
      linha({ "Título do tópico": "Ana - Clipe", "Tipo de vídeo": "Music Video", "message_thread_id": "video_1", "Link do vídeo": "https://youtu.be/x" }),
      linha({
        "Título do tópico": "Ana - Noite no Teatro", "Tipo de vídeo": "Performance em fotos",
        "message_thread_id": "video_2", Descrição: "Um.\nDois.", Fotos: '["u1","u2","u3"]',
      }),
    ],
  };
});

test("coluna Fotos vira lista no item", () => {
  const i = item({ titulo_do_topico: "Ana - X", fotos: '["u1","u2"]', tipo_de_video: "Performance em fotos" });
  expect(i.fotos).toEqual(["u1", "u2"]);
});

test("cabeçalho vazio na V (coluna_22) também é lido", () => {
  // Enquanto ninguém escreve "Fotos" na V1 da planilha, o leitor chama a coluna de "coluna_22".
  expect(item({ titulo_do_topico: "Ana - X", coluna_22: '["u1","u2","u3"]' }).fotos).toEqual(["u1", "u2", "u3"]);
});

test("coluna Fotos com lixo não quebra: nenhum campo fotos", () => {
  expect(item({ titulo_do_topico: "Ana - X", fotos: "foto1, foto2" }).fotos).toBeUndefined();
  expect(item({ titulo_do_topico: "Ana - X", fotos: "{}" }).fotos).toBeUndefined();
  expect(item({ titulo_do_topico: "Ana - X", fotos: "[]" }).fotos).toBeUndefined();
  expect(item({ titulo_do_topico: "Ana - X", fotos: '["", "  "]' }).fotos).toBeUndefined();
});

test("vídeo sem coluna Fotos não ganha o campo", () => {
  expect(item({ titulo_do_topico: "Ana - X" }).fotos).toBeUndefined();
});

test("a lista esconde performance em fotos por padrão e mostra com incluirFotos=1", async () => {
  expect((await listar("")).map((v) => v.title)).toEqual(["Clipe"]);
  const comFotos = await listar("?incluirFotos=1");
  expect(comFotos.map((v) => v.title)).toEqual(["Clipe", "Noite no Teatro"]);
  expect(comFotos[1].fotos).toEqual(["u1", "u2", "u3"]);
});

test("filtrar pela categoria nova continua funcionando com incluirFotos=1", async () => {
  const r = await listar("?incluirFotos=1&category=Performance%20em%20fotos");
  expect(r.map((v) => v.title)).toEqual(["Noite no Teatro"]);
});
