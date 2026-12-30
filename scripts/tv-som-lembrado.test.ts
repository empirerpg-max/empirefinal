// O som da transmissão era lembrado só na SESSÃO (sessionStorage): quem
// fechava e reabria o app tinha que liberar o som de novo. Passa a ser
// lembrado no APARELHO (localStorage), com queda para a sessão quando o
// localStorage não existe (modo privado).
import { describe, expect, test, beforeEach, afterEach } from "bun:test";

const CHAVE = "empire_tv_som_liberado";

function armazenamentoFake() {
  const mapa = new Map<string, string>();
  return {
    getItem: (k: string) => mapa.get(k) ?? null,
    setItem: (k: string, v: string) => void mapa.set(k, v),
    removeItem: (k: string) => void mapa.delete(k),
    clear: () => mapa.clear(),
    key: () => null,
    length: 0,
  } as unknown as Storage;
}

const quebrado = () =>
  ({
    get getItem() {
      throw new Error("sem armazenamento");
    },
    get setItem() {
      throw new Error("sem armazenamento");
    },
  }) as unknown as Storage;

beforeEach(() => {
  (globalThis as { localStorage?: Storage }).localStorage = armazenamentoFake();
  (globalThis as { sessionStorage?: Storage }).sessionStorage = armazenamentoFake();
});
afterEach(() => {
  delete (globalThis as { localStorage?: Storage }).localStorage;
  delete (globalThis as { sessionStorage?: Storage }).sessionStorage;
});

describe("lembrar o som liberado", () => {
  test("começa sem som liberado", async () => {
    const { jaLiberouSom } = await import("../src/lib/tvEmbed");
    expect(jaLiberouSom()).toBe(false);
  });

  test("lembra no aparelho, não só na sessão", async () => {
    const { marcarSomLiberado, jaLiberouSom } = await import("../src/lib/tvEmbed");

    marcarSomLiberado();

    expect(jaLiberouSom()).toBe(true);
    expect(globalThis.localStorage.getItem(CHAVE)).toBe("1");
  });

  test("som liberado numa sessão anterior continua valendo", async () => {
    const { jaLiberouSom } = await import("../src/lib/tvEmbed");
    globalThis.localStorage.setItem(CHAVE, "1");
    globalThis.sessionStorage.clear();

    expect(jaLiberouSom()).toBe(true);
  });

  test("sem localStorage não quebra: cai para a sessão", async () => {
    const { marcarSomLiberado, jaLiberouSom } = await import("../src/lib/tvEmbed");
    (globalThis as { localStorage?: Storage }).localStorage = quebrado();

    expect(() => marcarSomLiberado()).not.toThrow();
    expect(jaLiberouSom()).toBe(true); // guardou na sessão
  });

  test("sem armazenamento nenhum: só volta a pedir o toque", async () => {
    const { marcarSomLiberado, jaLiberouSom } = await import("../src/lib/tvEmbed");
    (globalThis as { localStorage?: Storage }).localStorage = quebrado();
    (globalThis as { sessionStorage?: Storage }).sessionStorage = quebrado();

    expect(() => marcarSomLiberado()).not.toThrow();
    expect(jaLiberouSom()).toBe(false);
  });
});
