// Soundtracks: lista de sugestões no KV + regra do feat. obrigatório.
import { test, expect, beforeEach } from "bun:test";

const R = new URL("../backend/src/", import.meta.url).pathname;

const kvStore = new Map<string, string>();
let puts = 0;
(globalThis as Record<string, unknown>).__FLAGS_KV__ = {
  get: async (k: string) => kvStore.get(k) ?? null,
  put: async (k: string, v: string) => {
    puts++;
    kvStore.set(k, v);
  },
};

const svc = await import(R + "services/soundtracksService.ts");

beforeEach(() => {
  kvStore.clear();
  puts = 0;
});

test("soundtrack nova entra na lista; repetida (outra grafia) não duplica", async () => {
  await svc.registrarSoundtrack("  Arcane   League of Legends ", "1");
  await svc.registrarSoundtrack("arcane league of legends", "2");
  expect(await svc.listarSoundtracks()).toEqual(["Arcane League of Legends"]);
  expect(puts).toBe(1);
});

test("nome canônico: usa a grafia que já existe", async () => {
  await svc.registrarSoundtrack("Barbie The Album", "1");
  expect(await svc.nomeCanonicoSoundtrack("BARBIE the album")).toBe("Barbie The Album");
  expect(await svc.nomeCanonicoSoundtrack("Wicked")).toBe("Wicked");
  // só ler não guarda nada
  expect(await svc.listarSoundtracks()).toEqual(["Barbie The Album"]);
});

test("lista em ordem alfabética", async () => {
  await svc.registrarSoundtrack("Wicked", "1");
  await svc.registrarSoundtrack("Arcane", "1");
  expect(await svc.listarSoundtracks()).toEqual(["Arcane", "Wicked"]);
});

test("feat. obrigatório só nas faixas novas", () => {
  expect(
    svc.erroFeatSoundtrack([
      { inedita: true, titulo: "Enemy", participantes: ["Imagine Dragons"] },
      { inedita: false, titulo: "Música já lançada", participantes: [] },
    ]),
  ).toBeNull();
  expect(
    svc.erroFeatSoundtrack([
      { inedita: true, titulo: "Enemy", participantes: ["Imagine Dragons"] },
      { inedita: true, titulo: "Playground", participantes: ["  "] },
    ]),
  ).toBe('Soundtrack: "Playground" precisa de pelo menos um artista em feat.');
});

test("existeSoundtrack: reconhece o nome com outra grafia (barra criar artista com esse nome)", async () => {
  await svc.registrarSoundtrack("Arcane League of Legends", "1");
  expect(await svc.existeSoundtrack("arcane league of legends")).toBe(true);
  expect(await svc.existeSoundtrack("Imagine Dragons")).toBe(false);
});
