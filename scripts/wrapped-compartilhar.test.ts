// A imagem de cada cena do Wrapped: nada sai da folha, nenhum texto é cortado.
//
// Uso: bun test scripts/wrapped-compartilhar.test.ts
import { describe, expect, test } from "bun:test";
import { pintarCena, type CoresWrapped } from "../src/lib/compartilhar/cenaWrapped";
import { MEDIDAS, type FormatoCartao } from "../src/lib/compartilhar/cartao";
import type { Cena } from "../src/lib/wrappedIndividual";
import { perfilSugerido } from "../src/lib/social/interagirComo";

/** Canvas de mentira que guarda onde cada texto caiu, já com a escala. */
function papel() {
  const textos: Array<{ t: string; x0: number; x1: number; y: number; tam: number }> = [];
  let m = { k: 1, x: 0, y: 0, giro: 0 };
  const pilha: (typeof m)[] = [];
  const alvo: Record<string, unknown> = {
    font: "10px x", textAlign: "left",
    save: () => pilha.push({ ...m }),
    restore: () => (m = pilha.pop()!),
    translate: (x: number, y: number) => { m.x += x * m.k; m.y += y * m.k; },
    scale: (k: number) => { m.k *= k; },
    rotate: (a: number) => { m.giro += a; },
    measureText: (s: string) => ({ width: s.length * 0.58 * Number(/([\d.]+)px/.exec(String(alvo.font))![1]) }),
    fillText: (t: string, x: number, y: number) => {
      const tam = Number(/([\d.]+)px/.exec(String(alvo.font))![1]);
      const larg = t.length * 0.58 * tam;
      const x0 = alvo.textAlign === "center" ? x - larg / 2 : alvo.textAlign === "right" ? x - larg : x;
      if (Math.abs(m.giro) < 1) textos.push({ t, x0: m.x + x0 * m.k, x1: m.x + (x0 + larg) * m.k, y: m.y + y * m.k, tam: tam * m.k });
    },
    createLinearGradient: () => ({ addColorStop() {} }),
  };
  const c = new Proxy(alvo, { get: (o, k) => (k in o ? o[k as string] : () => {}), set: (o, k, v) => ((o[k as string] = v), true) });
  return { c: c as unknown as CanvasRenderingContext2D, textos };
}

const cores = Object.fromEntries(
  ["palco", "coral", "violeta", "ambar", "verde", "texto", "texto-fraco", "linha", "texto-aba", "brilho", "aro"].map((t) => [t, "#a8a7fb"]),
) as CoresWrapped;
const longo = "Uma música de nome comprido (feat. Samantha Cooper & Jessica Rose Thompson)";
const linhas = [1, 2, 3, 4, 5].map((n) => ({ titulo: `${longo} ${n}`, nota: "47 semanas, melhor posição nº 1", capa: "c" }));
const cenas: Cena[] = [
  { id: "carta", acento: "violeta", tipo: "carta", aba: "12º artista do ano", metricas: [{ rotulo: "Músicas", valor: "128" }, { rotulo: "Melhor posição", valor: "nº 100" }] },
  { id: "streams", acento: "verde", tipo: "numero", titulo: "Meus streams no Spotify", numero: "12,57 bi", frase: "Fiquei em 4º lugar entre os artistas do Spotify no ano." },
  { id: "clipe", acento: "coral", tipo: "obra", titulo: "Meu maior clipe", nome: longo, credito: "Rayna & Paul Carter", capa: "c", metricas: [{ rotulo: "Views", valor: "1,35 bi" }, { rotulo: "Semanas", valor: "47" }, { rotulo: "No geral", valor: "121º" }] },
  { id: "top", acento: "ambar", tipo: "lista", titulo: "Minhas maiores músicas", numerada: true, linhas },
  { id: "recordes", acento: "verde", tipo: "lista", titulo: "Meus recordes por plataforma", numerada: false, linhas: linhas.slice(0, 3) },
  { id: "colocacoes", acento: "violeta", tipo: "colocacoes", titulo: "Minhas colocações", linhas: [1, 2, 3, 4, 5, 6].map((pos) => ({ pos: pos * 20, rotulo: `Artista do Apple Music no Ano ${pos}`, recorte: "2º em Masculino" })) },
  { id: "parcerias", acento: "coral", tipo: "lista", titulo: "Com quem eu dividi música", numerada: false, redonda: true, linhas },
  { id: "vizinho", acento: "verde", tipo: "obra", titulo: "Meu vizinho de chart", nome: longo, credito: "Só 1.640 pontos separam a gente no Artista do Ano", capa: "", redonda: true, metricas: [] },
  { id: "status", acento: "violeta", tipo: "numero", titulo: "Meu status em 2026", numero: "Revelação", frase: "Foi o meu primeiro ano nos charts do Empire." },
  { id: "resumo", acento: "ambar", tipo: "resumo", titulo: "Meu ano em uma tela", capa: "c", colunas: [{ titulo: "Maiores músicas", linhas: linhas.map((l) => l.titulo) }, { titulo: "Maiores álbuns", linhas: linhas.map((l) => l.titulo) }], metricas: [{ rotulo: "Streams no Spotify", valor: "12,57 bi" }, { rotulo: "Semanas no Hot 100", valor: "1.294" }, { rotulo: "Melhor posição", valor: "nº 100" }] },
];

describe("a imagem da cena", () => {
  for (const formato of ["feed", "stories"] as FormatoCartao[])
    for (const cena of cenas)
      test(`${cena.id} cabe no ${formato}, com o texto inteiro e legível`, () => {
        const { c, textos } = papel();
        pintarCena(c, cores, { cena, ano: 2026, artista: "Perpétua Puerto de la Cruz", foto: null }, new Map(), formato);
        const { w, h } = MEDIDAS[formato];
        for (const t of textos) {
          expect(t.x0).toBeGreaterThanOrEqual(0);
          expect(t.x1).toBeLessThanOrEqual(w);
          expect(t.y).toBeGreaterThan(formato === "stories" ? 200 : 60);
          expect(t.y).toBeLessThan(h - (formato === "stories" ? 200 : 40));
          expect(t.tam).toBeGreaterThanOrEqual(20);
          expect(t.t).not.toContain("…");
        }
        const tudo = textos.map((t) => t.t).join(" ");
        if (cena.tipo === "obra") for (const p of longo.split(" ")) expect(tudo).toContain(p);
        expect(tudo).toContain("Wrapped Empire 2026");
      });
});

describe("Postar como", () => {
  const op = [{ nome: "SA5M" }, { nome: "Ted" }, { nome: "Rádio Empire" }];
  test("o artista do cartão já vem escolhido, mesmo com outra grafia", () => {
    expect(perfilSugerido(op, "TED", op[0]!)?.nome).toBe("Ted");
  });
  test("cartão de artista que não é da pessoa fica com o perfil que ela já usa", () => {
    expect(perfilSugerido(op, "EVA", op[2]!)?.nome).toBe("Rádio Empire");
    expect(perfilSugerido(op, undefined, null)?.nome).toBe("SA5M");
    expect(perfilSugerido([], "TED", null)).toBeNull();
  });
});
