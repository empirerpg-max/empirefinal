// A reserva (/api/forum/comments) só pode ser pedida quando ela pode trazer algo novo.
//
// POR QUE EXISTE (09/12): a rota do tópico passou a dizer `fonte: "d1"` quando responde do espelho em dia — aí a lista
// está COMPLETA, inclusive quando está vazia. Sem esta regra, todo lançamento novo (sem comentário) pediria a reserva,
// que lê aba inteira da planilha, pra receber a mesma lista vazia. Era a abertura mais cara do app.
import { afterEach, describe, expect, it } from "bun:test";
import { carregarComentarios } from "./topico";

const ref = { tipo: "musica", id: "m1", origem: "atual" } as const;
const original = globalThis.fetch;
afterEach(() => { globalThis.fetch = original; });

/** Troca o `fetch` por um que anota as URLs pedidas e responde o que o cenário mandar. */
function fetchFalso(resposta: (url: string) => unknown) {
  const urls: string[] = [];
  globalThis.fetch = (async (entrada: unknown) => {
    const url = typeof entrada === "string" ? entrada : String((entrada as Request)?.url ?? entrada);
    urls.push(url);
    return new Response(JSON.stringify(resposta(url)), { status: 200, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;
  return urls;
}

describe("carregarComentarios", () => {
  it("resposta completa e vazia (fonte d1): NÃO pede a reserva", async () => {
    const urls = fetchFalso(() => ({ success: true, data: { media: { title: "T" }, comments: [], fonte: "d1" } }));
    const r = await carregarComentarios(ref, () => true);
    expect(r.comentarios).toEqual([]);
    expect(r.erro).toBe(false);
    expect(urls.filter((u) => u.includes("/api/forum/comments"))).toEqual([]);
  });

  it("resposta vazia SEM a marca: pede a reserva (pode haver comentário na planilha)", async () => {
    const urls = fetchFalso((u) =>
      u.includes("/api/forum/comments")
        ? { success: true, data: [{ id: "c1", comentario: "oi", jogador: "Ana" }] }
        : { success: true, data: { media: { title: "T" }, comments: [] } },
    );
    const r = await carregarComentarios(ref, () => true);
    expect(urls.filter((u) => u.includes("/api/forum/comments")).length).toBe(1);
    expect(r.comentarios.map((c) => c.comentario)).toEqual(["oi"]);
  });

  it("com comentário na resposta, nunca pede a reserva", async () => {
    const urls = fetchFalso(() => ({
      success: true,
      data: { media: { title: "T" }, comments: [{ id: "c1", comentario: "oi", jogador: "Ana" }], fonte: "d1" },
    }));
    await carregarComentarios(ref, () => true);
    expect(urls.filter((u) => u.includes("/api/forum/comments"))).toEqual([]);
  });
});
