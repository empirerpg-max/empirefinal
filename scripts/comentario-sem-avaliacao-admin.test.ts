import { test, expect, mock, beforeEach } from "bun:test";
// Conversão de comentário "Sem avaliação" → "Com avaliação" (caso Junior / FOLLIA, 22/12/2026).
// Uso: bun test scripts/comentario-sem-avaliacao-admin.test.ts
const R = new URL("../backend/src/", import.meta.url).pathname;
const real = await import(R + "services/googleSheetsService.ts");

const sessao = await import(R + "services/sessionService.ts");
const prest = await import(R + "services/prestigioService.ts");

const TOPICO = "album_1792551638543_utb9mi";
let abas: Record<string, string[][]>;
let falhar: (aba: string, range: string) => boolean;
let cotaEstourada = false;
let admin = true;
let prestigio: unknown[] = [];
const col = (l: string) => [...l].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
const ler = async (aba: string, range = "A:ZZ") => {
  if (cotaEstourada && aba === "REGISTRO" && /^B\d/.test(range)) throw new Error("Quota exceeded");
  const m = range.match(/^([A-Z]+)(\d*):([A-Z]+)(\d*)$/)!;
  return (abas[aba] || [])
    .slice(m[2] ? +m[2] - 1 : 0, m[4] ? +m[4] : undefined)
    .map((l) => l.slice(col(m[1]), col(m[3]) + 1));
};
const gravar = async (aba: string, range: string, valores: unknown[][]) => {
  if (falhar(aba, range)) return false;
  const m = range.match(/^([A-Z]+)(\d+)/)!;
  const linhas = (abas[aba] ||= []);
  while (linhas.length < +m[2]) linhas.push([]);
  const l = linhas[+m[2] - 1];
  valores[0].forEach((v, i) => {
    while (l.length < col(m[1]) + i) l.push("");
    l[col(m[1]) + i] = String(v);
  });
  return true;
};
const planilha = { readValues: ler, readValuesFresh: ler, updateValues: gravar };
mock.module(R + "services/googleSheetsService.ts", () => ({
  ...real,
  googleSheetsService: { ...real.googleSheetsService, principal: planilha, registrosCharts: planilha, edicaoCharts: planilha },
}));
mock.module(R + "services/sessionService.ts", () => ({ ...sessao, requestProvesAdmin: async () => admin }));
mock.module(R + "services/prestigioService.ts", () => ({ ...prest, somarPrestigio: async (...a: unknown[]) => void prestigio.push(a) }));
mock.module(R + "services/logSistemaService.ts", () => ({
  registrarLogSistema: async () => {},
  traduzirErroEscrita: () => ({ causaProvavel: "", comoResolver: "" }),
}));
const { comentarioSemAvaliacaoAdminController: rota, jaTemNota } = await import(
  R + "controllers/comentarioSemAvaliacaoAdminController.ts"
);
const URL_ROTA = "https://x/api/admin/comentario-sem-avaliacao";
const pedido = { aba: "Comentarios_Albuns", linha: 2, topicId: TOPICO, jogadorId: "268326609", nota: 90 };
const postar = (b: unknown = pedido) => rota(new Request(URL_ROTA, { method: "POST", body: JSON.stringify(b) }));
const registro = () => abas.REGISTRO.slice(1).map((l) => l.slice(1));

beforeEach(() => {
  admin = true;
  cotaEstourada = false;
  prestigio = [];
  falhar = () => false;
  const chart = Array(18).fill("");
  chart[3] = "Max Gorghan - FOLLIA";
  chart[4] = "15";
  chart[17] = "EMPALBM090";
  abas = {
    Comentarios_Albuns: [
      ["ID"],
      [TOPICO, "268326609", "Junior", "Oi Max", "22/12/2026, 16:59:59", "", "", "Sim"],
      [TOPICO, "411136069", "Vicky", "Oieee", "13/12/2026, 13:17:10", "", ""],
    ],
    Albuns: [
      ["Data"],
      ["21/10/2026", TOPICO, "", "", "", "wes", "Max Gorghan - FOLLIA", "Justino: 80, Chris: 95, Daniel: 92, Lucas B.: 99, Vicky: 87", "91", "", "Álbum", "EMPALBM090"],
    ],
    "EDIÇÃO CHARTS ÁLBUMS": [Array(18).fill("cab"), chart],
    REGISTRO: [["", "NOME DO OFF", "CONTEÚDO", "TIPO"]],
  };
});

test("lista só os marcados, com o título do lançamento", async () => {
  const j = await (await rota(new Request(URL_ROTA))).json();
  expect(j.comentarios).toHaveLength(1);
  expect(j.comentarios[0]).toMatchObject({ jogador: "Junior", linha: 2, titulo: "Max Gorghan - FOLLIA" });
});

test("converte: tira a marca, grava REGISTRO (com a linha extra da exceção), nota, média e prestígio", async () => {
  const j = await (await postar()).json();
  expect(j).toMatchObject({ success: true, nota: 90, media: 91, notaGravada: true });
  expect(abas.Comentarios_Albuns[1][7]).toBe("");
  expect(registro()).toEqual([
    ["Junior", "(ALBUM) - Max Gorghan - FOLLIA", "COMENTÁRIOS (TODOS OS TIPOS DE ÁLBUM)"],
    // FOLLIA vale até 21/01/2027 (EXCECOES_JANELA); depois disso o próprio relógio tira a linha.
    ...(Date.now() < Date.UTC(2027, 0, 22, 3) ? [["Junior", "", "ÁLBUNS - 11 E 15"]] : []),
  ]);
  expect(abas.Albuns[1][7]).toEndWith("Vicky: 87, Junior: 90");
  expect(prestigio).toHaveLength(1);
});

test("repetir o pedido não dá ponto em dobro", async () => {
  await postar();
  const antes = registro().length;
  expect((await postar()).status).toBe(409);
  expect(registro()).toHaveLength(antes);
});

test("REGISTRO falhou: a marca volta e nada mais é gravado", async () => {
  falhar = (aba) => aba === "REGISTRO";
  expect((await postar()).status).toBe(500);
  expect(abas.Comentarios_Albuns[1][7]).toBe("Sim");
  expect(abas.Albuns[1][7]).not.toContain("Junior");
  expect(prestigio).toHaveLength(0);
});

test("cota de leitura estourada na conferência: a linha gravada vale, sem desfazer", async () => {
  cotaEstourada = true;
  expect((await postar()).status).toBe(200);
  expect(registro().filter((l) => l[1])).toHaveLength(1);
  expect(abas.Comentarios_Albuns[1][7]).toBe("");
});

test("linha que sobrou em REGISTRO de uma tentativa interrompida é reaproveitada", async () => {
  abas.REGISTRO.push(["", "Junior", "(ALBUM) - Max Gorghan - FOLLIA", "COMENTÁRIOS (TODOS OS TIPOS DE ÁLBUM)"]);
  expect((await postar()).status).toBe(200);
  expect(registro().filter((l) => l[1])).toHaveLength(1);
  expect(abas.Albuns[1][7]).toEndWith("Junior: 90");
});

test("recusa sem admin, nota inválida, linha trocada e jogador que já tem nota", async () => {
  admin = false;
  expect((await postar()).status).toBe(403);
  admin = true;
  expect((await postar({ ...pedido, nota: 101 })).status).toBe(400);
  expect((await postar({ ...pedido, linha: 3 })).status).toBe(409);
  abas.Albuns[1][7] += ", Junior: 70";
  expect((await postar()).status).toBe(409);
  expect(abas.Comentarios_Albuns[1][7]).toBe("Sim");
  expect(registro()).toHaveLength(0);
  expect(jaTemNota("Lucas B.: 99", "Lucas")).toBe(false);
});
