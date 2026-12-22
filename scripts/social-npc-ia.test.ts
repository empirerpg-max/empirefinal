import { test, expect, beforeEach, afterEach } from "bun:test";
// Parte B (comentários de NPC), Task 6: Gemini com reserva no Workers AI e orçamento diário (tudo falso).
// Uso: bun test scripts/social-npc-ia.test.ts
import { gerarTexto, reservarChamada, SemCota } from "../backend/src/services/iaTexto";

const g = globalThis as Record<string, unknown>;
const CHAVE = "chave-super-secreta-123";
const nomes = ["__AI__", "__FLAGS_KV__", "__GEMINI_API_KEY__"];
let antes: Record<string, unknown>;
let fetchOriginal: typeof fetch;
let envOriginal: string | undefined;
let pedidos: { url: string; init: RequestInit }[];
let daReserva: { modelo: string; entrada: unknown }[];
let kv: Map<string, string>;
let puts: { chave: string; valor: string; opcoes: unknown }[];

const comFetch = (f: () => Response | Promise<Response>) => {
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    pedidos.push({ url: String(url), init });
    return f();
  }) as unknown as typeof fetch;
};
const ok = (texto: string[]) => () => Response.json({ candidates: [{ content: { parts: texto.map((t) => ({ text: t })) } }] });

beforeEach(() => {
  antes = Object.fromEntries(nomes.map((n) => [n, g[n]]));
  fetchOriginal = globalThis.fetch;
  envOriginal = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  pedidos = [];
  daReserva = [];
  puts = [];
  kv = new Map();
  g.__GEMINI_API_KEY__ = CHAVE;
  g.__AI__ = {
    run: async (modelo: string, entrada: unknown) => {
      daReserva.push({ modelo, entrada });
      return { response: "da reserva" };
    },
  };
  g.__FLAGS_KV__ = {
    get: async (k: string) => kv.get(k) ?? null,
    put: async (chave: string, valor: string, opcoes?: unknown) => {
      puts.push({ chave, valor, opcoes });
      kv.set(chave, valor);
    },
  };
  comFetch(ok(["NOTA 8 ", "POLEMICO n"]));
});

afterEach(() => {
  for (const n of nomes) g[n] = antes[n];
  globalThis.fetch = fetchOriginal;
  if (envOriginal === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = envOriginal;
});

test("Gemini: modelo da config, chave só no cabeçalho, temperatura 1 e partes juntas", async () => {
  kv.set("ia-social-config", JSON.stringify({ modelo: "gemini-x" }));
  expect(await gerarTexto("oi", { maxTokens: 123 })).toEqual({ texto: "NOTA 8 POLEMICO n", fonte: "gemini" });
  expect(pedidos[0]!.url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-x:generateContent");
  expect((pedidos[0]!.init.headers as Record<string, string>)["x-goog-api-key"]).toBe(CHAVE);
  expect(JSON.parse(pedidos[0]!.init.body as string)).toEqual({
    contents: [{ parts: [{ text: "oi" }] }],
    generationConfig: { temperature: 1, maxOutputTokens: 123 },
  });
  expect(daReserva).toEqual([]);
});

test("429 do Gemini cai no Workers AI", async () => {
  comFetch(() => new Response("quota", { status: 429 }));
  expect(await gerarTexto("oi", { maxTokens: 50 })).toEqual({ texto: "da reserva", fonte: "workers-ai" });
  expect(daReserva).toEqual([
    {
      modelo: "@cf/google/gemma-4-26b-a4b-it",
      entrada: { messages: [{ role: "user", content: "oi" }], max_tokens: 50, chat_template_kwargs: { enable_thinking: false } },
    },
  ]);
});

test("reserva no formato de chat (choices[0].message.content) também vale", async () => {
  comFetch(() => new Response("quota", { status: 429 }));
  g.__AI__ = { run: async () => ({ choices: [{ message: { content: "do chat" } }] }) };
  expect(await gerarTexto("oi", { maxTokens: 50 })).toEqual({ texto: "do chat", fonte: "workers-ai" });
});

test("outro erro HTTP, erro de rede e resposta vazia também caem na reserva", async () => {
  for (const f of [
    () => new Response("x", { status: 500 }),
    () => Promise.reject(new Error("rede fora")),
    () => Response.json({ candidates: [] }),
    () => new Response("não é json"),
  ]) {
    comFetch(f as () => Response);
    expect((await gerarTexto("oi", { maxTokens: 50 })).fonte).toBe("workers-ai");
  }
});

test("chave ausente vai direto ao Workers AI", async () => {
  delete g.__GEMINI_API_KEY__;
  expect((await gerarTexto("oi", { maxTokens: 50 })).fonte).toBe("workers-ai");
  expect(pedidos).toEqual([]);
});

test("a chave nunca aparece no erro lançado", async () => {
  comFetch(() => Promise.reject(new Error(`cabeçalho inválido: ${CHAVE}`)));
  g.__AI__ = { run: async () => Promise.reject(new Error(`falhou ${CHAVE}`)) };
  const erro = await gerarTexto("oi", { maxTokens: 50 }).catch((e) => e);
  expect(erro).toBeInstanceOf(SemCota);
  expect(`${erro.message} ${erro.stack} ${String(erro.cause)} ${JSON.stringify(erro)}`).not.toContain(CHAVE);
  delete g.__AI__;
  comFetch(() => new Response(CHAVE, { status: 429 }));
  const semReserva = await gerarTexto("oi", { maxTokens: 50 }).catch((e) => e);
  expect(semReserva).toBeInstanceOf(SemCota);
  expect(semReserva.message).toContain("429");
  expect(semReserva.message).not.toContain(CHAVE);
});

test("reservarChamada passa a folga-baixa em 180 de 200 e a esgotado em 200", async () => {
  const chave = "ia-social-chamadas:2026-12-22";
  expect(await reservarChamada("2026-12-22")).toBe("ok");
  expect(puts).toEqual([{ chave, valor: "1", opcoes: { expirationTtl: 172800 } }]);
  kv.set(chave, "179");
  expect(await reservarChamada("2026-12-22")).toBe("ok");
  expect(await reservarChamada("2026-12-22")).toBe("folga-baixa");
  expect(kv.get(chave)).toBe("181");
  kv.set(chave, "200");
  puts = [];
  expect(await reservarChamada("2026-12-22")).toBe("esgotado");
  expect(puts).toEqual([]);
  expect(await reservarChamada("2026-12-23")).toBe("ok");
});

test("reservarChamada usa chamadasDiaMax da config e fecha quando não dá para contar", async () => {
  kv.set("ia-social-config", JSON.stringify({ chamadasDiaMax: 1 }));
  expect(await reservarChamada("2026-12-22")).toBe("ok");
  expect(await reservarChamada("2026-12-22")).toBe("esgotado");
  g.__FLAGS_KV__ = { get: async () => null, put: async () => Promise.reject(new Error("kv")) };
  expect(await reservarChamada("2026-12-22")).toBe("esgotado");
  delete g.__FLAGS_KV__;
  expect(await reservarChamada("2026-12-22")).toBe("esgotado");
});

test("Workers AI que não responde vence em 30 s", async () => {
  comFetch(() => new Response("quota", { status: 429 }));
  g.__AI__ = { run: () => new Promise(() => {}) };
  const original = globalThis.setTimeout;
  const prazos: number[] = [];
  // o relógio anda na hora: só registra de quanto era a espera
  globalThis.setTimeout = ((f: () => void, ms: number) => {
    prazos.push(ms);
    return original(f, 0);
  }) as unknown as typeof setTimeout;
  try {
    const erro = await gerarTexto("oi", { maxTokens: 10 }).catch((e) => e);
    expect(erro).toBeInstanceOf(SemCota);
    expect(erro.message).toContain("workers-ai: sem resposta no prazo");
    expect(prazos).toContain(30_000);
  } finally {
    globalThis.setTimeout = original;
  }
}, 2000);
