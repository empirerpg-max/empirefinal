import { test, expect, beforeEach, mock } from "bun:test";
// Uso: bash scripts/rodar-testes-isolados.sh scripts/tv-chat-admins.test.ts
// GET /api/tv/chat/admins: ids de admin (id histórico + tipo_de_perfil = Admin), cache de 5 min.
const R = new URL("../backend/src/", import.meta.url).pathname;
mock.module(R + "services/sessionService.ts", () => ({ ADMIN_TG_ID: "ADM" }));
const real = await import(R + "services/googleSheetsService.ts");
let leituras = 0;
let falhar = false;
let linhas: string[][] = [];
mock.module(R + "services/googleSheetsService.ts", () => ({
  ...real,
  googleSheetsService: {
    usuarios: {
      readValues: async () => {
        leituras++;
        if (falhar) throw new Error("cota");
        return linhas;
      },
    },
  },
}));
const { adminsDoChatController, idsDeAdmin, _zerarCacheAdminsChat } = await import(R + "controllers/tvChatAdminsController.ts");

const ABA = [
  ["ID", "Usuário", "Tipo de Perfil"],
  ["11", "hugo", "Admin"],
  ["22", "ana", "Usuário"],
  ["33", "bia", " admin "],
  ["", "sem-id", "Admin"],
];
beforeEach(() => {
  _zerarCacheAdminsChat();
  leituras = 0;
  falhar = false;
  linhas = ABA;
});

test("idsDeAdmin: id histórico + Admin (sem diferenciar caixa/espaço), ignora linha sem id", () => {
  expect(idsDeAdmin(ABA).sort()).toEqual(["11", "33", "ADM"]);
  expect(idsDeAdmin([])).toEqual(["ADM"]);
  expect(idsDeAdmin([["Nome"], ["x"]])).toEqual(["ADM"]);
});

test("endpoint devolve os ids e lê a planilha só uma vez em 5 min", async () => {
  const a = await (await adminsDoChatController()).json();
  const b = await (await adminsDoChatController()).json();
  expect(a.ok).toBe(true);
  expect(a.ids.sort()).toEqual(["11", "33", "ADM"]);
  expect(b.ids.sort()).toEqual(["11", "33", "ADM"]);
  expect(leituras).toBe(1);
  expect(a.parcial).toBe(false);
});

test("falha de leitura: só o id histórico, sem erro", async () => {
  falhar = true;
  const r = await adminsDoChatController();
  expect(r.status).toBe(200);
  expect(r.headers.get("Cache-Control")).toBe("no-store");
  const j = await r.json();
  expect(j.ids).toEqual(["ADM"]);
  expect(j.parcial).toBe(true);
});
