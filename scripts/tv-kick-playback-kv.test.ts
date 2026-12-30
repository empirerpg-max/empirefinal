// A API não oficial da Kick bloqueia o nosso servidor por anti-bot (HTTP 403
// confirmado). Quando ela bloqueia, `statusKick` devolvia "não está ao vivo"
// E sem endereço do vídeo — e aí a sala inteira caía no iframe da Kick, onde
// o app não consegue ativar o som (outro domínio). Daí o ritual que o dono
// descreveu em 30/12: tela cheia > mexer no som > voltar > play de novo.
//
// O `playback_url` é fixo por canal, então guardá-lo no KV faz o player do
// app sobreviver ao bloqueio.
import { describe, expect, test, beforeEach, afterEach } from "bun:test";
import { statusKick } from "../backend/src/services/kickStatus";

function kvFake(inicial: Record<string, string> = {}) {
  const mapa = new Map(Object.entries(inicial));
  return {
    mapa,
    get: async (k: string) => mapa.get(k) ?? null,
    put: async (k: string, v: string) => void mapa.set(k, v),
  };
}

const fetchOriginal = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = fetchOriginal;
});

describe("statusKick com o KV", () => {
  test("Kick bloqueada (403): devolve o endereço guardado no KV", async () => {
    const kv = kvFake({ "tv_kick_playback:empiretv": "https://ex/live.m3u8" });
    globalThis.fetch = (async () => new Response("blocked", { status: 403 })) as typeof fetch;

    const st = await statusKick("empiretv", kv);

    expect(st.live).toBe(false);
    expect(st.playbackUrl).toBe("https://ex/live.m3u8");
    expect(st.playbackUrlDeCache).toBe(true);
  });

  test("Kick responde: guarda o endereço no KV", async () => {
    const kv = kvFake({});
    globalThis.fetch = (async () =>
      Response.json({ livestream: { viewer_count: 7 }, playback_url: "https://ex/novo.m3u8" })) as typeof fetch;

    const st = await statusKick("empiretv", kv);

    expect(st.live).toBe(true);
    expect(st.playbackUrl).toBe("https://ex/novo.m3u8");
    expect(st.playbackUrlDeCache).toBeUndefined();
    expect(await kv.get("tv_kick_playback:empiretv")).toBe("https://ex/novo.m3u8");
  });

  test("Kick bloqueada e KV vazio: segue sem endereço (cai para o iframe)", async () => {
    const kv = kvFake({});
    globalThis.fetch = (async () => new Response("blocked", { status: 403 })) as typeof fetch;

    const st = await statusKick("empiretv", kv);

    expect(st.playbackUrl).toBeUndefined();
    expect(st.live).toBe(false);
  });

  test("sem KV nenhum: funciona como antes", async () => {
    globalThis.fetch = (async () => new Response("blocked", { status: 403 })) as typeof fetch;

    const st = await statusKick("empiretv");

    expect(st).toEqual({ live: false, channel: "empiretv" });
  });

  test("KV quebrado não derruba a checagem", async () => {
    const kvQuebrado = {
      get: async () => {
        throw new Error("KV fora do ar");
      },
      put: async () => {
        throw new Error("KV fora do ar");
      },
    };
    globalThis.fetch = (async () =>
      Response.json({ livestream: { viewer_count: 1 }, playback_url: "https://ex/a.m3u8" })) as typeof fetch;

    const st = await statusKick("empiretv", kvQuebrado);

    expect(st.live).toBe(true);
    expect(st.playbackUrl).toBe("https://ex/a.m3u8");
  });

  test("endereço igual não grava de novo (teto de 1.000 gravações/dia no plano gratuito)", async () => {
    // /api/tv/programas?kick=1 é chamado a cada 12 s por aba aberta fora da sala
    // (src/routes/tv.tsx). Uma gravação por chamada estoura o teto do KV em horas
    // e derruba junto tudo que grava no mesmo namespace FLAGS -- inclusive os
    // eventos reais da TV, que são a base da conta de participação.
    const guardado: Record<string, string> = {};
    let gravacoes = 0;
    const kv = {
      get: async (k: string) => guardado[k] ?? null,
      put: async (k: string, v: string) => {
        gravacoes++;
        guardado[k] = v;
      },
    };
    globalThis.fetch = (async () =>
      Response.json({ livestream: { viewer_count: 1 }, playback_url: "https://ex/a.m3u8" })) as typeof fetch;

    await statusKick("empiretv", kv);
    await statusKick("empiretv", kv);
    await statusKick("empiretv", kv);

    expect(gravacoes).toBe(1);
    expect(guardado["tv_kick_playback:empiretv"]).toBe("https://ex/a.m3u8");
  });

  test("endereço que mudou grava de novo", async () => {
    const guardado: Record<string, string> = { "tv_kick_playback:empiretv": "https://ex/velho.m3u8" };
    let gravacoes = 0;
    const kv = {
      get: async (k: string) => guardado[k] ?? null,
      put: async (k: string, v: string) => {
        gravacoes++;
        guardado[k] = v;
      },
    };
    globalThis.fetch = (async () =>
      Response.json({ livestream: { viewer_count: 1 }, playback_url: "https://ex/novo.m3u8" })) as typeof fetch;

    await statusKick("empiretv", kv);

    expect(gravacoes).toBe(1);
    expect(guardado["tv_kick_playback:empiretv"]).toBe("https://ex/novo.m3u8");
  });
});
