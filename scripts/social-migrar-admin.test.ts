import { test, expect, mock, beforeEach } from "bun:test";
// Rotas admin de carga do Social (fase 4, E1, rodada 1): I2 (erro na aba de banners não vira "vazia")
// e R16 (ligar recusa com a tabela de contadores vazia).
// Uso: bash scripts/rodar-testes-isolados.sh scripts/social-migrar-admin.test.ts
import { instalarFakeD1 } from "./helpers/fakeD1";
const R = new URL("../backend/src/", import.meta.url).pathname;
mock.module(R + "google/service-account.ts", () => ({
  getGoogleAccessToken: async () => "tok",
  getDriveOAuthAccessToken: async () => "tok",
  readRuntimeEnv: () => "",
}));
const { googleSheetsService } = await import(R + "services/googleSheetsService.ts");
const S = await import(R + "services/socialDbService.ts");
const { adminMigrarSocialD1Controller } = await import(R + "controllers/adminMigrarSocialD1Controller.ts");

const A = JSON.stringify({ likes: 1, comments: 0, shares: 0, likedBy: [] });
const planilha = (): Record<string, string[][]> => ({
  SOCIAL_POSTS: [
    ["id", "tipo", "subtipo", "autor", "texto", "media", "analytics", "data", "tg", "mt", "mat", "extra", "audio"],
    ["p-1", "Instagram", "Feed", "Nova", "a", "", A, "2026-12-01T10:00:00.000Z", "77", "", "", "", ""],
  ],
  SOCIAL_COMMENTS: [["postId"]],
  SOCIAL_PERFIS: [["artista", "rede", "handle", "bio", "avatar", "tg", "seguidores", "seguindo"], ["Nova", "Instagram", "@n", "", "", "77", "0", "1"]],
  SOCIAL_NEWS: [["id"]],
  SOCIAL_BANNERS: [["id", "imagem", "link", "legenda", "ativo", "ordem", "data", "linha"], ["b-1", "i.jpg", "", "", "1", "1", "2026-12-01T10:00:00.000Z", ""]],
});
let aba: Record<string, string[][]>;
let erroBanners: Error | null;
beforeEach(() => {
  instalarFakeD1();
  S._zerarCacheSocialParaTeste();
  aba = planilha();
  erroBanners = null;
  googleSheetsService.usuarios.readValuesFresh = (async (nome: string) => {
    if (nome === "SOCIAL_BANNERS" && erroBanners) throw erroBanners;
    return aba[nome] ?? [];
  }) as typeof googleSheetsService.usuarios.readValuesFresh;
});
const chamar = (acao: string) => adminMigrarSocialD1Controller(new Request(`http://x/api/admin/social-d1/${acao}`, { method: "POST" }), acao);

test("I2: erro de rede na aba de banners aborta a carga (nada é gravado)", async () => {
  erroBanners = new Error("fetch failed: ECONNRESET");
  const r = await chamar("migrar");
  expect(r.status).toBe(500);
  expect(((await r.json()) as { error: string }).error).toContain("ECONNRESET");
  expect((await S.contagensSocialNoD1()).posts).toBe(0);
});

test("I2: aba de banners inexistente é tratada como vazia e a carga confere", async () => {
  erroBanners = new Error("Google Sheets API 400: Unable to parse range: SOCIAL_BANNERS!A:H");
  const r = await chamar("migrar");
  expect(r.status).toBe(200);
  const j = (await r.json()) as { success: boolean; data: { banners: number; posts: number } };
  expect(j.success).toBe(true);
  expect(j.data).toMatchObject({ banners: 0, posts: 1 });
});

test("R16: ligar com a tabela de contadores vazia é recusado (409) e pede 'contadores'; depois de 'contadores' passa", async () => {
  expect((await chamar("migrar")).status).toBe(200);
  const recusado = await chamar("ligar");
  expect(recusado.status).toBe(409);
  expect(((await recusado.json()) as { error: string }).error).toContain("contadores");
  expect(await S.estadoSocial()).not.toBe("on");
  expect((await chamar("contadores")).status).toBe(200);
  const ok = await chamar("ligar");
  expect(ok.status).toBe(200);
  expect(await S.estadoSocial()).toBe("on");
});
