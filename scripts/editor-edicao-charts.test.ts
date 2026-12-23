import { expect, mock, test } from "bun:test";
// O editor de lançamento do Beta (Task 19) manda o MESMO `PUT /api/editar` do EditModal de hoje. Aqui o controlador de verdade roda
// com planilhas falsas que anotam cada escrita, e a regra do CLAUDE.md vale: na EDIÇÃO CHARTS só se escreve de A até Q (a R em
// diante é fórmula, inclusive o Código único em BD) e nunca se apaga linha.
// Uso: bun test scripts/editor-edicao-charts.test.ts   (mock.module: roda isolado, ver scripts/rodar-testes-isolados.sh)

const R = new URL("../backend/src/", import.meta.url).pathname;
type Escrita = { planilha: "principal" | "edicaoCharts" | "registrosCharts"; metodo: string; aba: string; intervalo: string };
const escritas: Escrita[] = [];
// EDIÇÃO CHARTS: cabeçalho + uma linha da música (B = título com artista, BD = coluna 56 = Código único, fórmula).
const edicao: string[][] = [Array(60).fill(""), (() => { const l = Array(60).fill(""); l[1] = "Ana - Vidro"; l[55] = "EMP001"; return l; })()];
const musicas: string[][] = [Array(31).fill(""), (() => { const l = Array(31).fill(""); l[7] = "Ana - Vidro"; l[13] = "Ana"; l[25] = "EMP001"; /* a mesma linha falsa serve de clipe (B) e de álbum (G, L) */ l[1] = l[6] = "Ana - Vidro"; l[11] = "EMP001"; return l; })()];
const principal = (planilha: Escrita["planilha"], dados: string[][]) => ({
  // Intervalo que começa na linha 1 ("A1:BD20000", "H1:H20000") = a tabela inteira, com cabeçalho, como na API de verdade.
  readValues: async (_aba: string, intervalo?: string) => (intervalo && /^A2:/.test(intervalo) ? [dados[1]] : intervalo && !/^[A-Z]+1:/.test(intervalo) ? [[...dados[1]]] : dados),
  updateValues: async (aba: string, intervalo: string) => { escritas.push({ planilha, metodo: "updateValues", aba, intervalo }); },
  appendValues: async (aba: string) => { escritas.push({ planilha, metodo: "appendValues", aba, intervalo: "" }); },
  clearValues: async (aba: string, intervalo: string) => { escritas.push({ planilha, metodo: "clearValues", aba, intervalo }); },
  deleteRows: async (aba: string) => { escritas.push({ planilha, metodo: "deleteRows", aba, intervalo: "" }); },
});
const real = await import(R + "services/googleSheetsService.ts");
mock.module(R + "services/googleSheetsService.ts", () => ({
  ...real,
  googleSheetsService: { principal: principal("principal", musicas), edicaoCharts: principal("edicaoCharts", edicao), registrosCharts: principal("registrosCharts", [[], []]) },
}));
mock.module(R + "services/googleDriveService.ts", () => ({ DRIVE_FOLDERS: { musicas: "m", albuns: "a", musicVideos: "v" }, uploadFileToDrive: async () => "https://drive.exemplo.com/nova-capa" }));
const realMusicas = await import(R + "services/musicasDbService.ts");
mock.module(R + "services/musicasDbService.ts", () => ({ ...realMusicas, getCatalogoDb: () => null, buildMusicaUpsertStatement: () => ({ run: async () => {} }) }));
const { updateReleaseController } = await import(R + "controllers/editController.ts");
// O corpo vem da MESMA função que o editor novo usa para montar o que envia.
const { corpoSalvarEdicao } = await import("../src/lib/lancamento/editorLancamento.ts");

/** A:Q: uma coluna de A a Q, ou um intervalo todo dentro de A:Q. */
export const dentroDeAQ = (intervalo: string) => /^[A-Q]\d+(:[A-Q]\d+)?$/.test(intervalo);

test("a regra pega o que quebra a fórmula (a prova de que o teste pode falhar)", () => {
  expect(dentroDeAQ("B2")).toBe(true);
  expect(dentroDeAQ("A2:Q2")).toBe(true);
  expect(dentroDeAQ("R2")).toBe(false);
  expect(dentroDeAQ("BD2")).toBe(false);
  expect(dentroDeAQ("A2:BD2")).toBe(false);
  expect(dentroDeAQ("")).toBe(false);
});

for (const [rotulo, categoria] of [["música", "musicas"], ["vídeo", "videos"], ["álbum", "albuns"]] as const) {
  test(`salvar ${rotulo} pelo editor novo: na EDIÇÃO CHARTS só A:Q e nada de apagar linha`, async () => {
    escritas.length = 0;
    const corpo = corpoSalvarEdicao({
      categoria,
      item: { rowIndex: 2, titulo: "Vidro", capaUrl: "capa-antiga", codigoUnico: "EMP001" },
      titulo: "Vidro 2", descricao: "d", artista: "Ana", letra: "l", audioUrl: "https://a", encarte: categoria === "albuns" ? ["x"] : undefined,
      capaBase64: "data:image/png;base64,AAAA", capaMimeType: "image/png",
    });
    const res = await updateReleaseController(new Request("http://x/api/editar", { method: "PUT", body: JSON.stringify(corpo) }));
    expect((await res.json()).success).toBe(true);
    const nasCharts = escritas.filter((e) => e.planilha === "edicaoCharts");
    for (const e of nasCharts) expect(`${e.metodo} ${e.aba} ${e.intervalo}`).toMatch(/^updateValues EDIÇÃO CHARTS [A-Q]\d+$/);
    expect(escritas.filter((e) => /^(clearValues|deleteRows|appendValues)$/.test(e.metodo) && e.planilha === "edicaoCharts")).toEqual([]);
    expect(escritas.filter((e) => e.planilha === "principal").length).toBeGreaterThan(0); // a planilha principal foi gravada (a prova não é vazia)
    // Só a música grava na EDIÇÃO CHARTS (editController.ts, ramo "musicas"; vídeo e álbum não): ali a prova não pode ser vazia.
    if (categoria === "musicas") {
      expect(nasCharts.length).toBeGreaterThan(0);
      expect(nasCharts.map((e) => e.intervalo)).toEqual(["B2"]); // o título é a coluna B
    }
  });
}

// Título só muda na primeira semana do lançamento (20/12/2026): fora do prazo o servidor recusa ANTES de gravar.
test("música lançada há mais de uma semana: trocar o título é recusado e nada é gravado", async () => {
  escritas.length = 0;
  const dataAntes = musicas[1][0];
  musicas[1][0] = "01/01/2020";
  try {
    const corpo = corpoSalvarEdicao({
      categoria: "musicas",
      item: { rowIndex: 2, titulo: "Vidro", capaUrl: "capa-antiga", codigoUnico: "EMP001" },
      titulo: "Vidro 2", descricao: "", artista: "Ana", letra: "l", audioUrl: "",
      capaBase64: undefined, capaMimeType: undefined,
    } as any);
    const res = await updateReleaseController(new Request("http://x/api/editar", { method: "PUT", body: JSON.stringify(corpo) }));
    expect(res.status).toBe(403);
    expect((await res.json()).error).toContain("primeira semana");
    expect(escritas).toEqual([]);
    // Sem trocar o título (só a letra), a mesma música salva normal.
    const soLetra = { ...corpo, titulo: "Vidro" };
    const ok = await updateReleaseController(new Request("http://x/api/editar", { method: "PUT", body: JSON.stringify(soLetra) }));
    expect((await ok.json()).success).toBe(true);
  } finally {
    musicas[1][0] = dataAntes;
  }
});
