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

describe("rótulo do som no player da KICK", () => {
  // O iframe da Kick é outro domínio: SEMPRE começa mudo, o app não consegue
  // levar escolha nenhuma pra lá. Então o rótulo "Ativar som" só pode sumir
  // quando a pessoa liberou o som NESTA sessão de iframe -- se ele sumir por
  // causa do que ela fez no player do app dias atrás, ela encara um ícone de
  // 18 px sem texto e não sabe que dá pra ativar o som. (Achado na revisão.)
  test("liberou o som no player do app, dias atrás: o rótulo da Kick CONTINUA aparecendo", async () => {
    const loja: Record<string, string> = { empire_tv_som_liberado: "1" };
    (globalThis as any).localStorage = {
      getItem: (k: string) => loja[k] ?? null,
      setItem: (k: string, v: string) => { loja[k] = v; },
    };
    (globalThis as any).sessionStorage = { getItem: () => null, setItem: () => {} };

    const { jaLiberouSomNestaSessao } = await import("../src/lib/tvEmbed");
    expect(jaLiberouSomNestaSessao()).toBe(false);
  });

  test("liberou o som na Kick nesta sessão: o rótulo some", async () => {
    (globalThis as any).localStorage = { getItem: () => null, setItem: () => {} };
    const sessao: Record<string, string> = { empire_tv_som_liberado: "1" };
    (globalThis as any).sessionStorage = {
      getItem: (k: string) => sessao[k] ?? null,
      setItem: (k: string, v: string) => { sessao[k] = v; },
    };

    const { jaLiberouSomNestaSessao } = await import("../src/lib/tvEmbed");
    expect(jaLiberouSomNestaSessao()).toBe(true);
  });

  test("sem armazenamento nenhum (modo privado trancado): o rótulo aparece, não quebra", async () => {
    (globalThis as any).localStorage = undefined;
    (globalThis as any).sessionStorage = undefined;

    const { jaLiberouSomNestaSessao } = await import("../src/lib/tvEmbed");
    expect(jaLiberouSomNestaSessao()).toBe(false);
  });
});
