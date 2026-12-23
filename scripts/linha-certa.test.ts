import { beforeEach, expect, mock, test } from "bun:test";
// Caso "Troublemaker" (22/12/2026): a edição de uma música da Amanda Brokne foi gravada na linha de cima
// (Cowboy Fresh - Pero Tú), porque o servidor confiava só no NÚMERO da linha que a tela mandava.
// Regra travada aqui: quem grava por número de linha confere ANTES de quem é a linha; na dúvida, não grava nada.
// Uso: bun test scripts/linha-certa.test.ts   (mock.module: roda isolado)
const R = new URL("../backend/src/", import.meta.url).pathname;
const escritas: string[] = [];
let uploads = 0;
let falharLeitura = false;
const L = (n: number, cols: Record<number, string>) => { const l = Array(n).fill(""); for (const [i, v] of Object.entries(cols)) l[Number(i)] = v; return l; };
const abas: Record<string, string[][]> = {
  Musicas: [
    L(31, { 7: "Nome da música", 25: "Código único" }),
    L(31, { 4: "letra do Cowboy", 7: "Cowboy Fresh - Pero Tú", 13: "Cowboy Fresh", 14: "Marco", 23: "Sim", 25: "EMP995" }),
    L(31, { 1: "musica_1", 4: "letra da Amanda", 7: "Amanda Brokne - Troublemaker", 13: "Amanda Brokne", 25: "EMP996" }),
  ],
  Albuns: [L(13, { 6: "Nome" }), L(13, { 1: "alb_1", 6: "Cowboy Fresh - DERBY", 11: "ALB1" }), L(13, { 1: "alb_2", 6: "Amanda Brokne - TRAINWRECK", 11: "ALB2" })],
  "Music Videos": [L(21, { 1: "Título" }), L(21, { 1: "Cowboy Fresh - Clipe A", 5: "v1" }), L(21, { 1: "Amanda Brokne - Clipe B", 5: "v2" })],
};
const ler = async (aba: string, intervalo?: string) => {
  if (falharLeitura) throw new Error("fora do ar");
  const dados = abas[aba] ?? [];
  const m = /^([A-Z]+)(\d+):[A-Z]+(\d+)$/.exec(intervalo ?? "");
  if (!m) return dados;
  const col = [...m[1]].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
  return dados.slice(Number(m[2]) - 1, Number(m[3])).map((r) => r.slice(col));
};
const planilha = (nome: string) => ({
  readValues: ler, readValuesFresh: ler,
  updateValues: async (aba: string, i: string) => { escritas.push(`${nome}/${aba}!${i}`); return true; },
  updateValuesBatch: async (es: any[]) => { for (const e of es) escritas.push(`${nome}/${e.sheetName}!${e.range}`); },
  appendRow: async (aba: string) => { escritas.push(`${nome}/${aba}+`); },
  findRows: async () => [],
});
const real = await import(R + "services/googleSheetsService.ts");
mock.module(R + "services/googleSheetsService.ts", () => ({ ...real, googleSheetsService: { ...real.googleSheetsService, principal: planilha("principal"), edicaoCharts: planilha("edicaoCharts"), registrosCharts: planilha("registrosCharts") } }));
const drive = await import(R + "services/googleDriveService.ts");
mock.module(R + "services/googleDriveService.ts", () => ({ ...drive, uploadFileToDrive: async () => { uploads++; return "https://nova"; } }));
const { updateReleaseController } = await import(R + "controllers/editController.ts");
const g = await import(R + "controllers/gestaoController.ts");
const req = (b: unknown) => new Request("http://x/api", { method: "POST", body: JSON.stringify(b) });
const amanda = { tipo: "musicas", titulo: "Amanda Brokne - Troublemaker", oldTitulo: "Amanda Brokne - Troublemaker", artista: "Amanda Brokne", codigoUnico: "EMP996", letra: "letra da Amanda", capaBase64: "AAAA" };
beforeEach(() => { escritas.length = 0; uploads = 0; falharLeitura = false; });
const recusou = (res: Response) => { expect(res.status).toBe(409); expect(escritas).toEqual([]); expect(uploads).toBe(0); };

test("caso real: edição da Amanda mandada para a linha do Cowboy é recusada antes de gravar ou subir capa", async () => {
  recusou(await updateReleaseController(req({ ...amanda, rowIndex: 2 })));
});
test("mesmo sem oldTitulo o código denuncia; e o título igual não salva quando o código é outro", async () => {
  recusou(await updateReleaseController(req({ ...amanda, oldTitulo: undefined, rowIndex: 2 })));
  recusou(await updateReleaseController(req({ ...amanda, oldTitulo: "Cowboy Fresh - Pero Tú", rowIndex: 2 })));
});
test("sem conseguir ler a linha, ou sem nada que diga qual é a música, não grava", async () => {
  falharLeitura = true;
  recusou(await updateReleaseController(req({ ...amanda, rowIndex: 3 })));
  falharLeitura = false;
  recusou(await updateReleaseController(req({ ...amanda, oldTitulo: undefined, codigoUnico: undefined, rowIndex: 3 })));
  recusou(await updateReleaseController(req({ ...amanda, rowIndex: 99 })));
  recusou(await updateReleaseController(req({ ...amanda, rowIndex: 1 })));
});
test("na linha certa grava normal, com o título com ou sem o artista", async () => {
  for (const oldTitulo of ["Amanda Brokne - Troublemaker", "Troublemaker"]) {
    escritas.length = 0;
    const res = await updateReleaseController(req({ ...amanda, oldTitulo, capaBase64: undefined, rowIndex: 3 }));
    expect(res.status).toBe(200);
    expect(escritas).toContain("principal/Musicas!E3");
  }
});
test("álbum e clipe: linha de outro é recusada, a certa passa", async () => {
  const alb = { tipo: "albuns", titulo: "TRAINWRECK", oldTitulo: "Amanda Brokne - TRAINWRECK", artista: "Amanda Brokne", codigoUnico: "ALB2" };
  recusou(await updateReleaseController(req({ ...alb, rowIndex: 2, capaBase64: "AAAA" })));
  expect((await updateReleaseController(req({ ...alb, rowIndex: 3 }))).status).toBe(200);
  escritas.length = 0;
  const vid = { tipo: "videos", titulo: "Clipe B", oldTitulo: "Amanda Brokne - Clipe B", artista: "Amanda Brokne" };
  recusou(await updateReleaseController(req({ ...vid, rowIndex: 2, capaBase64: "AAAA" })));
  // Mesmo título em dois clipes: o tópico separa.
  recusou(await updateReleaseController(req({ ...vid, oldTitulo: "Cowboy Fresh - Clipe A", topicId: "v2", rowIndex: 2 })));
  expect((await updateReleaseController(req({ ...vid, topicId: "v2", rowIndex: 3 }))).status).toBe(200);
});
test("letra, publicar faixa e ordem do álbum também conferem de quem é a linha", async () => {
  recusou(await g.updateFaixaLetraController(req({ musicaRowIndex: 2, letra: "x", codigoUnico: "EMP996", titulo: "Amanda Brokne - Troublemaker" })));
  recusou(await g.updateFaixaLetraController(req({ musicaRowIndex: 2, letra: "x" })));
  recusou(await g.publicarFaixaPendenteController(req({ musicaRowIndex: 2, nomeJogador: "J", codigoUnico: "EMP996", titulo: "Amanda Brokne - Troublemaker" })));
  recusou(await g.updateFaixaLetraSincronizadaController(req({ musicaRowIndex: 2, telegramId: "1", lrc: "x", codigoUnico: "EMP996", titulo: "Amanda Brokne - Troublemaker" })));
  recusou(await g.reordenarAlbumFaixasController(req({ ordens: [{ musicaRowIndex: 2, ordem: 1, titulo: "Amanda Brokne - Troublemaker" }] })));
  expect((await g.updateFaixaLetraController(req({ musicaRowIndex: 2, letra: "x", codigoUnico: "EMP995", titulo: "Cowboy Fresh - Pero Tú" }))).status).toBe(200);
  expect(escritas).toEqual(["principal/Musicas!E2"]);
});
