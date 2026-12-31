// A "foto" do catálogo no KV — etapa 2 do orçamento de D1, desenhada em
// 27/11/2026 e feita em 30/12, depois do terceiro estouro do teto de linhas
// lidas.
//
// O problema que ela resolve: `SELECT * FROM musicas` lê ~1.000 linhas e a
// única proteção era um cache de 60 s POR ISOLATE. No Cloudflare cada pedido
// pode cair num isolate novo e frio, então esse cache não é teto, é sorte — e
// 7.000 leituras de catálogo por dia × 1.000 linhas dão 7 M, acima do teto
// diário de 5 M. O KV é compartilhado por todos os isolates: uma leitura de KV
// no lugar de 1.000 linhas do D1.
import { test, expect, describe } from "bun:test";
import {
  CHAVE_FOTO_MUSICAS,
  IDADE_MAXIMA_MS,
  gravarFotoMusicas,
  invalidarFotoMusicas,
  lerFotoMusicas,
} from "../backend/src/services/fotoCatalogoKv";

function kvFalso(inicial: Record<string, string> = {}) {
  const loja = { ...inicial };
  const chamadas = { get: 0, put: 0 };
  return {
    loja,
    chamadas,
    get: async (k: string) => {
      chamadas.get++;
      return loja[k] ?? null;
    },
    put: async (k: string, v: string) => {
      chamadas.put++;
      loja[k] = v;
    },
  };
}

const musicas = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ "Código único": `EMP${i}`, Titulo: `Música ${i}` }));

describe("foto do catálogo no KV", () => {
  test("grava e lê de volta os mesmos registros", async () => {
    const kv = kvFalso();
    const r = await gravarFotoMusicas(kv, musicas(3), 1_000);
    expect(r.gravou).toBe(true);
    expect(await lerFotoMusicas(kv, 1_000)).toEqual(musicas(3));
  });

  test("ler a foto custa UMA ida ao KV (é o ponto da etapa 2)", async () => {
    const kv = kvFalso();
    await gravarFotoMusicas(kv, musicas(2), 1_000);
    kv.chamadas.get = 0;
    await lerFotoMusicas(kv, 1_000);
    expect(kv.chamadas.get).toBe(1);
  });

  test("sem foto: devolve null, para o chamador cair no D1 como sempre", async () => {
    expect(await lerFotoMusicas(kvFalso(), 1_000)).toBeNull();
  });

  test("foto velha demais é ignorada (se o cron parar, ninguém serve dado de ontem)", async () => {
    const kv = kvFalso();
    await gravarFotoMusicas(kv, musicas(3), 1_000);
    expect(await lerFotoMusicas(kv, 1_000 + IDADE_MAXIMA_MS + 1)).toBeNull();
    expect(await lerFotoMusicas(kv, 1_000 + IDADE_MAXIMA_MS - 1)).not.toBeNull();
  });

  test("gravar música invalida a foto na hora (edição aparece sem esperar o cron)", async () => {
    const kv = kvFalso();
    await gravarFotoMusicas(kv, musicas(3), 1_000);
    await invalidarFotoMusicas(kv);
    expect(await lerFotoMusicas(kv, 1_100)).toBeNull();
  });

  test("foto vazia nunca é servida (0 linhas não prova catálogo vazio)", async () => {
    // Mesma regra que o resto do app já segue: tabela/foto vazia pode ser
    // espelho não migrado, e servir vazio apagaria o catálogo da tela.
    const kv = kvFalso();
    const r = await gravarFotoMusicas(kv, [], 1_000);
    expect(r.gravou).toBe(false);
    expect(await lerFotoMusicas(kv, 1_000)).toBeNull();
  });

  test("JSON quebrado no KV não derruba nada: devolve null", async () => {
    const kv = kvFalso({ [CHAVE_FOTO_MUSICAS]: "{isso não é json" });
    expect(await lerFotoMusicas(kv, 1_000)).toBeNull();
  });

  test("KV fora do ar não derruba a leitura nem a gravação", async () => {
    const quebrado = {
      get: async () => {
        throw new Error("KV fora");
      },
      put: async () => {
        throw new Error("KV fora");
      },
    };
    expect(await lerFotoMusicas(quebrado, 1_000)).toBeNull();
    expect((await gravarFotoMusicas(quebrado, musicas(2), 1_000)).gravou).toBe(false);
    await invalidarFotoMusicas(quebrado); // não lança
  });

  test("foto grande demais não é gravada (o KV aceita 25 MB por valor)", async () => {
    const kv = kvFalso();
    const gigante = [{ Titulo: "x".repeat(21 * 1024 * 1024) }];
    const r = await gravarFotoMusicas(kv, gigante, 1_000);
    expect(r.gravou).toBe(false);
    expect(r.motivo).toContain("grande");
    expect(kv.chamadas.put).toBe(0);
  });

  test("sem KV no ambiente: tudo vira não-operação, sem lançar", async () => {
    expect(await lerFotoMusicas(undefined, 1_000)).toBeNull();
    expect((await gravarFotoMusicas(undefined, musicas(2), 1_000)).gravou).toBe(false);
    await invalidarFotoMusicas(undefined);
  });
});
