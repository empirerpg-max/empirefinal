// Um lugar só decide "a sala está num celular?". Isso governa o buffer e a
// qualidade do vídeo e o teto de mensagens vivas do chat — a medição de
// 30/12 mostrou a sala parando perto de 500 MB no celular, que é onde o
// sistema mata a aba (tela cinza e o app recarregando).
import { describe, expect, test, afterEach } from "bun:test";

type Janela = { innerWidth?: number; matchMedia?: (q: string) => { matches: boolean } };

function comJanela(j: Janela | undefined, fn: () => boolean): boolean {
  const antes = (globalThis as { window?: unknown }).window;
  if (j === undefined) delete (globalThis as { window?: unknown }).window;
  else (globalThis as { window?: unknown }).window = j;
  try {
    return fn();
  } finally {
    if (antes === undefined) delete (globalThis as { window?: unknown }).window;
    else (globalThis as { window?: unknown }).window = antes;
  }
}

const celular = { innerWidth: 390, matchMedia: (q: string) => ({ matches: q.includes("coarse") }) };
const desktop = { innerWidth: 1440, matchMedia: () => ({ matches: false }) };
const tabletToque = { innerWidth: 1024, matchMedia: (q: string) => ({ matches: q.includes("coarse") }) };

afterEach(() => {
  delete (globalThis as { window?: unknown }).window;
});

describe("ehCelular", () => {
  test("tela estreita com toque é celular", async () => {
    const { ehCelular } = await import("../src/lib/tvAparelho");
    expect(comJanela(celular, ehCelular)).toBe(true);
  });

  test("computador não é celular", async () => {
    const { ehCelular } = await import("../src/lib/tvAparelho");
    expect(comJanela(desktop, ehCelular)).toBe(false);
  });

  test("tela larga com toque (tablet) conta como celular", async () => {
    const { ehCelular } = await import("../src/lib/tvAparelho");
    expect(comJanela(tabletToque, ehCelular)).toBe(true);
  });

  test("sem matchMedia, decide pela largura", async () => {
    const { ehCelular } = await import("../src/lib/tvAparelho");
    expect(comJanela({ innerWidth: 390 }, ehCelular)).toBe(true);
    expect(comJanela({ innerWidth: 1440 }, ehCelular)).toBe(false);
  });

  test("sem window nenhum (servidor) não quebra: não é celular", async () => {
    const { ehCelular } = await import("../src/lib/tvAparelho");
    expect(comJanela(undefined, ehCelular)).toBe(false);
  });

  test("matchMedia que explode não derruba a sala", async () => {
    const { ehCelular } = await import("../src/lib/tvAparelho");
    const quebrado = {
      innerWidth: 1440,
      matchMedia: () => {
        throw new Error("sem matchMedia");
      },
    };
    expect(comJanela(quebrado, ehCelular)).toBe(false);
  });
});
