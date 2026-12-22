import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { deveLimparAgora, limparChatAntigo } from "./tvLimpezaChat";

const AGORA = Date.parse("2026-12-03T06:05:00Z"); // 03:05 BRT
const salvo = { u: process.env.SUPABASE_URL, k: process.env.SUPABASE_SERVICE_ROLE_KEY };

beforeEach(() => {
  process.env.SUPABASE_URL = "https://x.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "chave";
});
afterEach(() => {
  if (salvo.u === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = salvo.u;
  if (salvo.k === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = salvo.k;
});

describe("limparChatAntigo", () => {
  test("DELETE com corte de exatos 7 dias e cabeçalhos", async () => {
    const chamadas: { url: string; init: RequestInit }[] = [];
    const f = (async (url: string, init: RequestInit) => {
      chamadas.push({ url, init });
      return new Response(null, { status: 204 });
    }) as unknown as typeof fetch;
    const r = await limparChatAntigo(AGORA, f);
    expect(r).toEqual({ ok: true, status: 204 });
    expect(chamadas[0].url).toBe(
      `https://x.supabase.co/rest/v1/tv_chat_messages?created_at=lt.${new Date(AGORA - 7 * 86400000).toISOString()}`,
    );
    expect(chamadas[0].init.method).toBe("DELETE");
    const h = chamadas[0].init.headers as Record<string, string>;
    expect(h.apikey).toBe("chave");
    expect(h.Authorization).toBe("Bearer chave");
    expect(h.Prefer).toBe("return=minimal");
  });

  test("sem credenciais não chama fetch", async () => {
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    let n = 0;
    const f = (async () => { n++; return new Response(null); }) as unknown as typeof fetch;
    expect(await limparChatAntigo(AGORA, f)).toEqual({ ok: false, status: 0 });
    expect(n).toBe(0);
  });
});

describe("deveLimparAgora", () => {
  const c = "*/10 * * * *";
  test("verdadeiro só às 03:0x BRT no cron */10", () => {
    expect(deveLimparAgora(c, Date.parse("2026-12-03T06:00:00Z"))).toBe(true);
    expect(deveLimparAgora(c, Date.parse("2026-12-03T06:09:59Z"))).toBe(true);
    expect(deveLimparAgora(c, Date.parse("2026-12-03T06:10:00Z"))).toBe(false);
    expect(deveLimparAgora(c, Date.parse("2026-12-03T05:55:00Z"))).toBe(false);
    expect(deveLimparAgora(c, Date.parse("2026-12-03T03:05:00Z"))).toBe(false);
    expect(deveLimparAgora("2-59/10 * * * *", AGORA)).toBe(false);
    expect(deveLimparAgora(undefined, AGORA)).toBe(false);
  });
});
