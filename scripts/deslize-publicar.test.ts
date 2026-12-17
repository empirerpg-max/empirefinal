// Catraca do deslize "Publicar faixa" (17/12).
//
// Por que existe: em 15/12 a fase 7 trocou o BOTÃO "Publicar faixa" da folha pelo
// `GlassSlideToConfirm` e não atualizou roteiro nenhum. Os dois roteiros que publicam faixa
// (`meus-lancamentos-2-3` e `editor-2-3`) ficaram procurando um botão que não existe mais — e
// ninguém viu por 2 dias, porque as esteiras daqueles dias foram cortadas pelo limite de tempo
// antes dessas etapas. Esta catraca custa 0 s e não precisa de navegador: ela amarra o rótulo que
// o app pinta ao rótulo que os roteiros procuram, e proíbe o caçado antigo de voltar.
//
// Quando a folha mudar de propósito, mude o rótulo nos DOIS lugares que este teste aponta.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const RAIZ = join(import.meta.dir, "..");
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");

const FOLHA = "src/components/Lancamento/beta/FolhaPublicarFaixa.tsx";
const COMUM = "scripts/navegador/comum.mjs";
const ROTEIROS = ["scripts/navegador/meus-lancamentos-2-3.mjs", "scripts/navegador/editor-2-3.mjs"];

/** O texto que o app pinta dentro do controle de confirmar da folha. */
function rotuloDoApp(src: string): string {
  const i = src.indexOf("<GlassSlideToConfirm");
  if (i < 0) return "";
  const fim = src.indexOf("</GlassSlideToConfirm>", i);
  if (fim < 0) return "";
  const corpo = src.slice(src.indexOf(">", src.lastIndexOf("\n", fim)) >= 0 ? i : i, fim);
  const linhas = corpo.split("\n").map((l) => l.trim()).filter(Boolean);
  // O rótulo é a última linha de texto puro antes do fechamento (não é atributo nem JSX).
  const texto = [...linhas].reverse().find((l) => !l.includes("=") && !l.startsWith("<") && !l.startsWith("/") && l !== ">");
  return texto ?? "";
}

/** O valor de `DESLIZE_PUBLICAR` em comum.mjs, que os roteiros usam. */
function rotuloDoRoteiro(src: string): string {
  return src.match(/export const DESLIZE_PUBLICAR = '([^']+)'/)?.[1] ?? "";
}

describe("deslize de publicar faixa", () => {
  test("a folha confirma com deslize, não com botão", () => {
    const src = ler(FOLHA);
    expect(src).toContain("<GlassSlideToConfirm");
  });

  test("o rótulo do app é o mesmo que os roteiros procuram", () => {
    const app = rotuloDoApp(ler(FOLHA));
    expect(app).not.toBe("");
    expect(app).toBe(rotuloDoRoteiro(ler(COMUM)));
  });

  test("nenhum roteiro caça mais o botão 'Publicar faixa', que não existe", () => {
    for (const r of ROTEIROS) {
      expect({ [r]: ler(r).includes("name: /^Publicar faixa$/") }).toEqual({ [r]: false });
    }
  });

  test("os dois roteiros confirmam pelo ajudante compartilhado", () => {
    for (const r of ROTEIROS) {
      expect({ [r]: ler(r).includes("confirmarDeslize(") }).toEqual({ [r]: true });
    }
  });
});
