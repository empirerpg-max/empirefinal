// Paleta clara (fase 5, Task 1): os tokens de base existem e todo par texto/fundo passa AA.
// Lê src/styles.css como texto; nada de navegador.
import { describe, expect, test } from "bun:test";

import { alfaDe, contraste, CSS, raiz, sobre, temaClaro } from "./tema-css";
import { MAPA } from "./tokenizar-cores";

const FUNDOS = ["--background", "--card", "--superficie-1", "--superficie-2"];
export const PARES_DE_CONTRASTE: Array<[string, string]> = [
  ...FUNDOS.map((f): [string, string] => ["--foreground", f]),
  ...FUNDOS.map((f): [string, string] => ["--texto-secundario", f]),
  ...["--background", "--card", "--superficie-1"].map((f): [string, string] => ["--destaque", f]),
  ...["--alta", "--queda", "--ouro", "--ao-vivo"].map((t): [string, string] => [t, "--background"]),
];

describe("paleta clara", () => {
  test("a paleta clara tem todos os tokens de base", () => {
    for (const t of ["--background", "--foreground", "--card", "--card-foreground", "--popover", "--popover-foreground", "--muted", "--muted-foreground", "--secondary", "--secondary-foreground", "--border", "--input", "--ring", "--surface", "--surface-2"])
      expect(temaClaro()).toHaveProperty(t);
  });
  test("os valores são os decididos pelo dono (violeta frio)", () => {
    const c = temaClaro();
    expect(c["--background"]).toBe("#f6f5fc");
    for (const t of ["--card", "--popover", "--folha"]) expect(c[t]).toBe("#ffffff");
    for (const t of ["--superficie-1", "--surface"]) expect(c[t]).toBe("#f1eff9");
    for (const t of ["--superficie-2", "--muted", "--secondary"]) expect(c[t]).toBe("#e7e3f3");
    expect(c["--foreground"]).toBe("#16131f");
    for (const t of ["--texto-secundario", "--muted-foreground"]) expect(c[t]).toBe("#565068");
    for (const t of ["--linha", "--border", "--input"]) expect(c[t]).toBe("rgba(36, 22, 78, 0.13)");
    for (const t of ["--destaque", "--ring"]) expect(c[t]).toBe("#6c4ce8");
    expect([c["--alta"], c["--queda"], c["--ouro"], c["--ao-vivo"]]).toEqual(["#087a54", "#d1323a", "#92400e", "#d61f35"]);
  });
  test("todo par de texto sobre fundo passa AA (4,5:1)", () => {
    const c = temaClaro();
    for (const [texto, fundo] of PARES_DE_CONTRASTE) {
      expect(c[texto], texto).toBeDefined();
      expect(c[fundo], fundo).toBeDefined();
      expect(contraste(c[texto]!, c[fundo]!), `${texto} sobre ${fundo}`).toBeGreaterThanOrEqual(4.5);
    }
  });
  test("o que fica sobre foto NÃO muda entre escuro e claro", () => {
    for (const t of ["--texto-sobre-midia", "--texto-sobre-midia-suave", "--veu-midia", "--vidro-acoes", "--vidro-acoes-linha", "--vidro-selo"]) {
      expect(raiz()[t], t).toBeDefined();
      expect(temaClaro()[t], t).toBe(raiz()[t]);
    }
  });
  test("o contraste mede de verdade (cinza claro sobre branco reprova)", () => {
    expect(contraste("#ffffff", "#000000")).toBeCloseTo(21, 1);
    expect(contraste("#cccccc", "#ffffff")).toBeLessThan(4.5);
  });
});

describe("tokens do mapa de cores (Task 6)", () => {
  const FUNDOS_CLAROS = ["--background", "--card", "--superficie-1", "--superficie-2"];
  const nomeDoToken = (classe: string) => classe.replace(/^(?:text|bg|border|ring|from|to|via|fill|stroke|divide|outline|shadow)-/, "");
  const entradas = Object.entries(MAPA).map(([crua, destino]) => ({ crua, destino, nome: nomeDoToken(destino), uso: destino.split("-")[0]! }));

  test("todo token do mapa tem valor escuro, valor claro e registro em @theme inline", () => {
    for (const { nome } of entradas) {
      expect(raiz(), nome).toHaveProperty(`--${nome}`);
      expect(temaClaro(), nome).toHaveProperty(`--${nome}`);
      expect(CSS, nome).toContain(`--color-${nome}: var(--${nome});`);
    }
  });
  test("token de TEXTO passa AA (4,5:1) no claro, sobre os quatro fundos", () => {
    for (const { nome } of entradas.filter((e) => e.uso === "text")) {
      const cor = temaClaro()[`--${nome}`]!;
      for (const f of FUNDOS_CLAROS) expect(contraste(sobre(cor, temaClaro()[f]!), temaClaro()[f]!), `${nome} sobre ${f}`).toBeGreaterThanOrEqual(4.5);
    }
  });
  test("token OPACO de borda/ícone passa 3:1 no claro (as translúcidas são filetes decorativos, como --linha)", () => {
    const uso = new Set(["border", "ring", "divide", "outline", "fill", "stroke"]);
    for (const { nome } of entradas.filter((e) => uso.has(e.uso))) {
      const cor = temaClaro()[`--${nome}`]!;
      if (!cor.startsWith("#")) continue;
      for (const f of FUNDOS_CLAROS) expect(contraste(cor, temaClaro()[f]!), `${nome} sobre ${f}`).toBeGreaterThanOrEqual(3);
    }
  });
  // Fundo de MARCA: cor cheia que carrega texto de sobre-mídia (branco), nunca texto
  // secundário. Pedir tinta cinza legível em cima de vermelho de "Ao vivo" não faz sentido —
  // o que vale cobrar é o branco. Cada entrada precisa de motivo escrito.
  const MARCA_SOBRE_MIDIA: Record<string, string> = {
    "fundo-vermelho-500-90": 'pílula "Ao vivo" (3 usos), sempre com texto branco por cima',
  };

  test("o texto secundário continua legível sobre toda superfície clara opaca do mapa", () => {
    for (const { nome } of entradas.filter((e) => ["bg", "from", "via", "to"].includes(e.uso))) {
      if (MARCA_SOBRE_MIDIA[nome]) continue;
      const cor = temaClaro()[`--${nome}`]!;
      if (!cor.startsWith("#")) continue;
      expect(contraste(temaClaro()["--texto-secundario"]!, cor), nome).toBeGreaterThanOrEqual(4.5);
    }
  });
  test("fundo de marca: o BRANCO de sobre-mídia passa AA em cima dele, no claro", () => {
    const nomes = Object.keys(MARCA_SOBRE_MIDIA);
    expect(nomes.length).toBeGreaterThan(0);
    for (const nome of nomes) {
      expect(MARCA_SOBRE_MIDIA[nome]!.length, `${nome} precisa de motivo escrito`).toBeGreaterThan(20);
      const cor = temaClaro()[`--${nome}`]!;
      expect(cor.startsWith("#"), `${nome} precisa ser opaco no claro (senão compõe com a página)`).toBe(true);
      expect(contraste(temaClaro()["--texto-sobre-midia"]!, cor), nome).toBeGreaterThanOrEqual(4.5);
    }
  });
  test("os helpers de alfa funcionam", () => {
    expect(alfaDe("rgba(1, 2, 3, 0.5)")).toBe(0.5);
    expect(alfaDe("#ffffff")).toBe(1);
  });
});
