import { test, expect, beforeEach, mock } from "bun:test";
// Galeria do Red Carpet (aba Empire TV do Beta, fase 1d Task 13).
// Uso: bash scripts/rodar-testes-isolados.sh scripts/tv-red-carpet-galeria.test.ts
const R = new URL("../backend/src/", import.meta.url).pathname;

const realG = await import(R + "services/googleSheetsService.ts");
let posts: string[][] = [];
let agenda: string[][] = [];
let leituras = 0;
let falhar = false;
mock.module(R + "services/googleSheetsService.ts", () => ({
  ...realG,
  googleSheetsService: {
    ...realG.googleSheetsService,
    agendaTV: {
      readValues: async (aba: string) => {
        leituras++;
        if (falhar) throw new Error("Sheets fora do ar");
        if (aba === "RED_CARPET_POSTS") return posts;
        if (aba === "Agenda_TV") return agenda;
        return [];
      },
    },
  },
}));

const C = await import(R + "controllers/redCarpetController.ts");

const CAB_POSTS = ["ID", "Programa ID", "Artista", "Foto do Artista", "Fotos", "Legenda", "Telegram ID", "Data", "Curtidas"];
const post = (id: string, programaId: string, artista: string, data: string, fotos = ["https://f/" + id]) =>
  [id, programaId, artista, "", JSON.stringify(fotos), "leg " + id, "tg", data, "{}"];
// Agenda_TV: Programa, Tipo, Material, Buff, Data, Horario, Capa_URL, Status, Topico_ID, Topico_URL
const CAB_AGENDA = ["Programa", "Tipo", "Material", "Buff", "Data", "Horario", "Capa_URL", "Status", "Topico_ID", "Topico_URL"];
const prog = (titulo: string, data: string, salaId: string) => [titulo, "", "", "", data, "20:00", "", "", salaId, ""];

const get = () => C.listarGaleriaRedCarpetController(new Request("http://x/api/tv/red-carpet/galeria"));

beforeEach(() => {
  C.limparCacheGaleriaRedCarpet();
  leituras = 0;
  falhar = false;
  agenda = [CAB_AGENDA, prog("VMA 2026", "01/12/2026", "vma"), prog("Grammy", "20/11/2026", "grammy"), prog("Empire News", "02/12/2026", "news")];
  posts = [
    CAB_POSTS,
    post("RC-1", "grammy", "Íris Sol", "2026-11-20T23:00:00.000Z"),
    post("RC-2", "vma", "Nova Valente", "2026-12-01T23:10:00.000Z"),
    ["", "", "", "", "", "", "", "", ""], // apagado (soft-delete limpa a linha inteira)
    post("RC-3", "grammy", "Kai Monroe", "2026-11-20T23:30:00.000Z"),
    post("RC-4", "vma", "Bia Kalli", "2026-12-01T23:40:00.000Z"),
    post("RC-5", "vma", "Sem fotos", "2026-12-01T23:50:00.000Z", []),
  ];
});

test("agrupa por programaId, com o título e a data do programa", async () => {
  const r = await get();
  expect(r.status).toBe(200);
  const j: any = await r.json();
  expect(j.success).toBe(true);
  expect(j.grupos.map((g: any) => [g.programaId, g.titulo, g.data])).toEqual([
    ["vma", "VMA 2026", "01/12/2026"],
    ["grammy", "Grammy", "20/11/2026"],
  ]);
});

test("ordena do mais novo ao mais antigo (grupos e posts)", async () => {
  const j: any = await (await get()).json();
  expect(j.grupos[0].posts.map((p: any) => p.id)).toEqual(["RC-4", "RC-2"]);
  expect(j.grupos[1].posts.map((p: any) => p.id)).toEqual(["RC-3", "RC-1"]);
});

test("ignora posts apagados e posts sem foto", async () => {
  const j: any = await (await get()).json();
  const ids = j.grupos.flatMap((g: any) => g.posts.map((p: any) => p.id));
  expect(ids).not.toContain("RC-5");
  expect(ids.length).toBe(4);
});

test("programa que saiu da Agenda: título de reserva e a data do post", async () => {
  posts.push(post("RC-9", "row_99", "Lumi Ray", "2026-10-05T22:00:00.000Z"));
  const j: any = await (await get()).json();
  const g = j.grupos.at(-1);
  expect(g.programaId).toBe("row_99");
  expect(g.titulo).toBe("Red Carpet");
  expect(g.data).toBe("05/10/2026");
});

test("Cache-Control max-age=300 e memória do isolate (2º pedido não lê a planilha)", async () => {
  const r1 = await get();
  expect(r1.headers.get("Cache-Control")).toBe("public, max-age=300");
  const n = leituras;
  expect(n).toBeGreaterThan(0);
  const r2 = await get();
  expect(r2.status).toBe(200);
  expect(leituras).toBe(n);
});

test("sem a aba RED_CARPET_POSTS: galeria vazia; erro da planilha: 500 sem cache", async () => {
  posts = [];
  const j: any = await (await get()).json();
  expect(j).toEqual({ success: true, grupos: [] });
  C.limparCacheGaleriaRedCarpet();
  falhar = true;
  const r = await get();
  expect(r.status).toBe(500);
  expect(r.headers.get("Cache-Control")).toBe("no-store");
});
