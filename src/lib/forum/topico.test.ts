import { afterEach, describe, expect, test } from "bun:test";
import {
  parseIdLancamento,
  comentarioVisivel,
  ordemComentarios,
  respostasAninhadas,
  carregarComentarios,
  contaComoComentado,
  montarCorpoComentario,
  type ComentarioTopico,
} from "./topico";

const c = (id: string, replyTo = ""): ComentarioTopico => ({
  id, data: "", titulo: "t", jogador: "J" + id, jogadorId: "", comentario: "x", nota: "",
  rowIndex: null, sheetComments: null, reactions: {}, reactedBy: {}, replyTo, foto: "",
});

describe("parseIdLancamento", () => {
  test("antigo-12 e id simples", () => {
    expect(parseIdLancamento("antigo-12")).toEqual({ origem: "antigo", id: "12", tipo: undefined });
    expect(parseIdLancamento("34")).toEqual({ origem: "atual", id: "34", tipo: undefined });
  });
  test("tipo pelo prefixo do id do tópico", () => {
    expect(parseIdLancamento("musica_1793_ab").tipo).toBe("musica");
    expect(parseIdLancamento("video_1793_ab").tipo).toBe("video");
    expect(parseIdLancamento("album_1793_ab").tipo).toBe("album");
    expect(parseIdLancamento("antigo-album_9").tipo).toBe("album");
  });
});

describe("comentarioVisivel", () => {
  test("nota só em vídeo", () => {
    expect(comentarioVisivel(c("1"), "video").mostrarNota).toBe(true);
    expect(comentarioVisivel(c("1"), "musica").mostrarNota).toBe(false);
    expect(comentarioVisivel(c("1"), "album").mostrarNota).toBe(false);
  });
});

// Fixture do comportamento de hoje (Forum.tsx:2026-2053 e 2214-2236): a lista NÃO é reordenada (ordem da API);
// raiz = sem replyTo ou com pai que não está na lista; resposta de resposta sobe para a raiz (1 nível);
// raízes e respostas mantêm a ordem em que chegaram; ciclo não trava.
describe("ordem e aninhamento (como Forum.tsx hoje)", () => {
  const lista = [c("a"), c("b"), c("r1", "a"), c("orf", "sumiu"), c("r2", "r1"), c("r3", "b"), c("r4", "a")];
  test("ordemComentarios mantém a ordem da API", () => {
    expect(ordemComentarios(lista).map((x) => x.id)).toEqual(["a", "b", "r1", "orf", "r2", "r3", "r4"]);
  });
  test("respostasAninhadas", () => {
    const r = respostasAninhadas(lista);
    expect(r.map((x) => x.raiz.id)).toEqual(["a", "b", "orf"]);
    expect(r[0].respostas.map((x) => x.id)).toEqual(["r1", "r2", "r4"]);
    expect(r[1].respostas.map((x) => x.id)).toEqual(["r3"]);
    expect(r[2].respostas).toEqual([]);
  });
  test("ciclo não trava (como hoje: sem raiz, nada aparece)", () => {
    expect(respostasAninhadas([c("x", "y"), c("y", "x")])).toEqual([]);
  });
});

describe("contaComoComentado / corpo", () => {
  test("resposta e sem avaliação não contam", () => {
    expect(contaComoComentado({ texto: "a" })).toBe(true);
    expect(contaComoComentado({ texto: "a", semAvaliacao: true })).toBe(false);
    expect(contaComoComentado({ texto: "a", replyTo: "r" })).toBe(false);
  });
  test("semAvaliacao é repassado; em resposta não", () => {
    const base = { tipo: "musica" as const, titulo: "T", topicId: "id", jogadorId: "1", nomeJogador: "N" };
    expect(montarCorpoComentario(base, { texto: " oi ", intervalo: "76-90", semAvaliacao: true }).semAvaliacao).toBe(true);
    const r = montarCorpoComentario(base, { texto: "oi", replyTo: "x", semAvaliacao: true });
    expect(r.semAvaliacao).toBeUndefined();
    expect(r.replyTo).toBe("x");
    expect(r.comentario).toBe("oi");
  });
});

const orig = globalThis.fetch;
afterEach(() => { globalThis.fetch = orig; });
const resp = (body: unknown, ok = true) => Promise.resolve({ ok, json: () => Promise.resolve(body) } as Response);

describe("carregarComentarios", () => {
  const ref = { tipo: "musica" as const, id: "musica_1_ab", origem: "atual" as const };
  test("rota primária", async () => {
    const urls: string[] = [];
    globalThis.fetch = ((u: string) => { urls.push(u); return resp({ success: true, data: { media: { topicId: "musica_1_ab", title: "T", semanasNoChart: 3 }, comments: [{ id: "k", comentario: "oi", jogador: "Ana", likes: "80" }] } }); }) as any;
    const r = await carregarComentarios(ref, () => true);
    expect(urls).toEqual(["/api/empire-play/forum/musicas/musica_1_ab"]);
    expect(r.comentarios[0]).toMatchObject({ id: "k", jogador: "Ana", nota: "80", replyTo: "" });
    expect(r.topicIdReal).toBe("musica_1_ab");
    expect(r.erro).toBe(false);
  });
  test("reserva quando a primária vem vazia", async () => {
    const urls: string[] = [];
    globalThis.fetch = ((u: string) => {
      urls.push(u);
      return u.startsWith("/api/forum/comments") ? resp({ success: true, data: [{ comentario: "r" }] }) : resp({ success: true, data: { media: { title: "Tit" }, comments: [] } });
    }) as any;
    const r = await carregarComentarios(ref, () => true);
    expect(urls[1]).toBe("/api/forum/comments?titulo=Tit&idTopico=musica_1_ab&tipoMedia=musica");
    expect(r.comentarios[0]).toMatchObject({ id: "c_fallback_0", comentario: "r", jogador: "Anônimo", rowIndex: null });
  });
  test("falha de rede sem comentários = erro, não vazio", async () => {
    globalThis.fetch = (() => Promise.reject(new Error("net"))) as any;
    const r = await carregarComentarios(ref, () => true);
    expect(r.erro).toBe(true);
    expect(r.comentarios).toEqual([]);
  });
  test("falha passageira na primária (500): tenta de novo uma vez e usa o tópico", async () => {
    const urls: string[] = [];
    let n = 0;
    globalThis.fetch = ((u: string) => {
      urls.push(u);
      if (u.startsWith("/api/empire-play/forum/") && n++ === 0) return Promise.resolve(new Response("{}", { status: 500 }));
      return resp({ success: true, data: { media: { topicId: "musica_1_ab", title: "Theatrical" }, comments: [{ id: "k" }] } });
    }) as any;
    const r = await carregarComentarios(ref, () => true);
    expect(urls.filter((u) => u.startsWith("/api/empire-play/forum/")).length).toBe(2);
    expect(r.media?.title).toBe("Theatrical");
    expect(r.falhaNoTopico).toBe(false);
  });
  test("primária falha duas vezes (não 404) mas a reserva traz comentários: falha no tópico, não 'não encontrado'", async () => {
    globalThis.fetch = ((u: string) =>
      u.startsWith("/api/forum/comments") ? resp({ success: true, data: [{ comentario: "r" }] }) : Promise.resolve(new Response("{}", { status: 503 }))) as any;
    const r = await carregarComentarios(ref, () => true);
    expect(r.media).toBe(null);
    expect(r.falhaNoTopico).toBe(true);
    expect(r.comentarios.length).toBe(1);
  });
  test("404 da primária = tópico não existe (sem tentar de novo, sem falha)", async () => {
    const urls: string[] = [];
    globalThis.fetch = ((u: string) => {
      urls.push(u);
      return u.startsWith("/api/forum/comments") ? resp({ success: true, data: [] }) : Promise.resolve(new Response(JSON.stringify({ success: false, error: "Tópico não encontrado." }), { status: 404 }));
    }) as any;
    const r = await carregarComentarios(ref, () => true);
    expect(urls.filter((u) => u.startsWith("/api/empire-play/forum/")).length).toBe(1);
    expect(r.falhaNoTopico).toBe(false);
    expect(r.erro).toBe(false);
  });
  test("token de corrida: resposta velha é descartada", async () => {
    globalThis.fetch = (() => resp({ success: true, data: { comments: [{ id: "z" }] } })) as any;
    const r = await carregarComentarios(ref, () => false);
    expect(r.descartado).toBe(true);
  });
  test("álbum usa 'albuns' e id antigo vai sem o prefixo", async () => {
    const urls: string[] = [];
    globalThis.fetch = ((u: string) => { urls.push(u); return resp({ success: true, data: { comments: [{ id: "q" }] } }); }) as any;
    await carregarComentarios({ tipo: "album", id: "12", origem: "antigo" }, () => true);
    expect(urls[0]).toBe("/api/empire-play/forum/albuns/12");
  });
});
