import { describe, expect, test } from "bun:test";
import { enviarMensagemChat, ErroEnviarChat, ERRO_SESSAO_CHAT } from "./enviarChat";

const resp = (status: number, corpo: unknown) => (async () => new Response(JSON.stringify(corpo), { status })) as unknown as typeof fetch;

describe("enviarMensagemChat", () => {
  test("manda POST com a sessão e devolve id e hora", async () => {
    let visto: { url: string; init: RequestInit } | null = null;
    const f = (async (url: string, init: RequestInit) => {
      visto = { url, init };
      return new Response(JSON.stringify({ ok: true, id: "m1", created_at: "2026-12-04T20:00:00Z" }), { status: 200 });
    }) as unknown as typeof fetch;
    const r = await enviarMensagemChat({ text: "oi", user_name: "Ana" }, { fetchImpl: f, cabecalhos: () => ({ Authorization: "Bearer t" }) });
    expect(r).toEqual({ id: "m1", created_at: "2026-12-04T20:00:00Z" });
    expect(visto!.url).toBe("/api/tv/chat/enviar");
    expect((visto!.init.headers as Record<string, string>).Authorization).toBe("Bearer t");
    expect(JSON.parse(String(visto!.init.body))).toEqual({ text: "oi", user_name: "Ana" });
  });
  test("401: avisa 'Entre de novo para comentar' e rejeita", async () => {
    const avisos: string[] = [];
    await expect(
      enviarMensagemChat({ text: "oi", user_name: "Ana" }, { fetchImpl: resp(401, { ok: false }), cabecalhos: () => ({}), avisar: (m) => avisos.push(m) }),
    ).rejects.toMatchObject({ status: 401, message: ERRO_SESSAO_CHAT });
    expect(avisos).toEqual(["Entre de novo para comentar"]);
  });
  test("outros erros rejeitam com a mensagem do servidor, sem avisar", async () => {
    const avisos: string[] = [];
    const p = enviarMensagemChat({ text: "oi", user_name: "Ana" }, { fetchImpl: resp(400, { ok: false, erro: "Escreva uma mensagem." }), cabecalhos: () => ({}), avisar: (m) => avisos.push(m) });
    await expect(p).rejects.toBeInstanceOf(ErroEnviarChat);
    await expect(p).rejects.toThrow("Escreva uma mensagem.");
    expect(avisos).toEqual([]);
  });
  test("resposta sem id rejeita", async () => {
    await expect(enviarMensagemChat({ text: "oi", user_name: "Ana" }, { fetchImpl: resp(200, { ok: true }), cabecalhos: () => ({}) })).rejects.toThrow();
  });
});
