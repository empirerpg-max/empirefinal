// Fase D: o mapa id -> foto do perfil (aba `Usuários` INTEIRA) sai do cache de
// 10 min POR ISOLATE e vai para o KV (30 min, vale para todos os isolates).
// Era a leitura de aba inteira que sobrava em toda tela com comentário.
import { describe, expect, test, beforeEach, mock } from "bun:test";

const R = new URL("../backend/src/", import.meta.url).pathname;
mock.module(R + "google/service-account.ts", () => ({
  getGoogleAccessToken: async () => "tok",
  getDriveOAuthAccessToken: async () => "tok",
  readRuntimeEnv: () => "",
}));

const kvFalso = new Map<string, string>();
(globalThis as Record<string, unknown>).__FLAGS_KV__ = {
  get: async (k: string) => kvFalso.get(k) ?? null,
  put: async (k: string, v: string) => void kvFalso.set(k, v),
  delete: async (k: string) => void kvFalso.delete(k),
};

const G = await import(R + "services/googleSheetsService.ts");
const SC = await import(R + "services/shortCache.ts");
const F = await import(R + "services/fotoPerfilPorId.ts");

const LINHAS = [
  ["ID", "Usuário", "Foto do Perfil"],
  ["77", "Ana", "https://foto/77.jpg"],
  ["88", "Bia", ""],
  ["", "Sem id", "https://foto/x.jpg"],
];

let leituras = 0;
beforeEach(() => {
  kvFalso.clear();
  SC.__zerarCacheCurtoParaTeste();
  leituras = 0;
  (G.googleSheetsService.usuarios as Record<string, unknown>).readValues = async () => {
    leituras++;
    return LINHAS;
  };
});

describe("mapa de fotos no KV", () => {
  test("monta o mapa só com quem tem id e foto", async () => {
    const mapa = await F.fotosPorJogadorId();
    expect(mapa.get("77")).toBe("https://foto/77.jpg");
    expect(mapa.has("88")).toBe(false);
    expect(mapa.size).toBe(1);
  });

  test("isolate novo não relê a aba: o mapa vem do KV", async () => {
    await F.fotosPorJogadorId();
    expect(leituras).toBe(1);
    SC.__zerarCacheCurtoParaTeste(); // isolate novo
    const mapa = await F.fotosPorJogadorId();
    expect(leituras).toBe(1);
    expect(mapa.get("77")).toBe("https://foto/77.jpg");
  });

  test("trocar a foto invalida nos dois lugares e remonta", async () => {
    await F.fotosPorJogadorId();
    expect(kvFalso.has(F.CHAVE_CACHE_FOTOS)).toBe(true);
    await F.invalidarFotos();
    expect(kvFalso.has(F.CHAVE_CACHE_FOTOS)).toBe(false);
    await F.fotosPorJogadorId();
    expect(leituras).toBe(2);
  });

  test("aba falhando devolve mapa vazio, não erro", async () => {
    (G.googleSheetsService.usuarios as Record<string, unknown>).readValues = async () => {
      throw new Error("Sheets fora do ar");
    };
    const mapa = await F.fotosPorJogadorId();
    expect(mapa.size).toBe(0);
  });

  test("o mapa volta como Map de verdade (KV guarda JSON)", async () => {
    SC.__zerarCacheCurtoParaTeste();
    await F.fotosPorJogadorId();
    SC.__zerarCacheCurtoParaTeste();
    const doKv = await F.fotosPorJogadorId();
    expect(doKv instanceof Map).toBe(true);
    expect([...doKv.entries()]).toEqual([["77", "https://foto/77.jpg"]]);
  });
});
