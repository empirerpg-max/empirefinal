import { afterEach, expect, test } from "bun:test";
// "Performance em fotos" (23/12/2026): os tópicos de foto só aparecem para quem pede
// (`?incluirFotos=1`). Quem pede é o FÓRUM; o Catálogo não muda — ver o filtro em
// backend/src/controllers/empirePlayController.ts (Task 5).
// Trava aqui: a URL que a lista do Fórum chama e a chave de cache que ela usa (uma chave igual à do
// Catálogo faria uma tela servir a outra da lista errada, sem nenhum pedido novo).
// Uso: bun test scripts/forum-lista-fotos.test.ts
import { chaveDaLista, lerLista } from "../src/components/Forum/beta/useListasForum";

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});

function espiarFetch(resposta: unknown = { success: true, data: [] }) {
  const urls: string[] = [];
  globalThis.fetch = (async (u: any) => {
    urls.push(String(u));
    return { ok: true, json: async () => resposta } as any;
  }) as any;
  return urls;
}

test("a lista de vídeos do Fórum pede os tópicos de foto", async () => {
  const urls = espiarFetch();
  await lerLista("videos", true);
  expect(urls).toEqual(["/api/empire-play/videos?incluirFotos=1"]);
});

test("sem pedir, a URL é a de hoje (é o que o Catálogo continua chamando)", async () => {
  const urls = espiarFetch();
  await lerLista("videos");
  expect(urls).toEqual(["/api/empire-play/videos"]);
});

test("música e álbum nunca ganham o parâmetro (não existe performance em fotos ali)", async () => {
  const urls = espiarFetch();
  await lerLista("musicas", true);
  await lerLista("albuns", true);
  expect(urls).toEqual(["/api/empire-play/musicas", "/api/empire-play/albuns"]);
});

test("a chave de cache do Fórum (com fotos) é diferente da do Catálogo", () => {
  expect(chaveDaLista("videos", true)).not.toEqual(chaveDaLista("videos", false));
  expect(chaveDaLista("videos", true)).toEqual(["forum", "lista", "videos", { fotos: true }]);
  expect(chaveDaLista("musicas", true)).toEqual(["forum", "lista", "musicas"]);
});

test("resposta ruim continua sendo erro, não lista vazia", async () => {
  globalThis.fetch = (async () => ({ ok: false, json: async () => null })) as any;
  await expect(lerLista("videos", true)).rejects.toThrow();
});
