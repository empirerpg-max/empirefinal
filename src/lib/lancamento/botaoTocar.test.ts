import { describe, expect, it } from "bun:test";
import { estadoBotaoTocar, rotuloDoBotaoTocar } from "./botaoTocar";

const musica = (over: Partial<Parameters<typeof estadoBotaoTocar>[0]> = {}) =>
  estadoBotaoTocar({ tipo: "musica", idsDaPagina: ["faixa-1"], idTocando: null, tocando: false, ...over });

describe("estadoBotaoTocar", () => {
  it("nada tocando: o botão começa a faixa", () => {
    expect(musica()).toEqual({ rotulo: "Tocar", acao: "tocar", icone: "tocar" });
  });

  it("tocando a faixa DESTA página: vira Pausar", () => {
    expect(musica({ idTocando: "faixa-1", tocando: true })).toEqual({ rotulo: "Pausar", acao: "alternar", icone: "pausar" });
  });

  it("pausado na faixa desta página: Continuar, não Tocar (não perde onde parou)", () => {
    expect(musica({ idTocando: "faixa-1", tocando: false })).toEqual({ rotulo: "Continuar", acao: "alternar", icone: "tocar" });
  });

  it("tocando faixa de OUTRA página: o botão daqui continua Tocar", () => {
    expect(musica({ idTocando: "faixa-de-outro-topico", tocando: true })).toEqual({ rotulo: "Tocar", acao: "tocar", icone: "tocar" });
  });

  it("álbum: qualquer faixa da fila conta como 'desta página'", () => {
    const album = (idTocando: string | null) =>
      estadoBotaoTocar({ tipo: "album", idsDaPagina: ["a", "b", "c"], idTocando, tocando: true });
    expect(album("b").acao).toBe("alternar");
    expect(album("b").rotulo).toBe("Pausar");
    expect(album("z").acao).toBe("tocar");
  });

  it("álbum sem faixa nenhuma não vira pause por engano", () => {
    expect(estadoBotaoTocar({ tipo: "album", idsDaPagina: [], idTocando: null, tocando: true }).acao).toBe("tocar");
  });

  it("o desenho acompanha o rótulo (nada de ícone de play num botão 'Pausar')", () => {
    // O primeiro desenho da correção mandou "Pausar" pra tela com o ícone de play — só
    // apareceu na captura. O ícone sai da mesma função que o texto pra não desencontrar.
    expect(musica({ idTocando: "faixa-1", tocando: true }).icone).toBe("pausar");
    expect(musica({ idTocando: "faixa-1", tocando: false }).icone).toBe("tocar");
    expect(musica().icone).toBe("tocar");
  });

  it("vídeo nunca vira pause (player próprio no topo da página)", () => {
    const v = estadoBotaoTocar({ tipo: "video", idsDaPagina: ["v1"], idTocando: "v1", tocando: true });
    expect(v).toEqual({ rotulo: "Assistir", acao: "tocar", icone: "tocar" });
  });
});

describe("rotuloDoBotaoTocar", () => {
  it("pode tocar: o rótulo normal", () => {
    expect(rotuloDoBotaoTocar({ rotulo: "Tocar", podeTocar: true, carregando: false })).toBe("Tocar");
  });
  it("tópico chegou e não tem áudio: avisa", () => {
    expect(rotuloDoBotaoTocar({ rotulo: "Tocar", podeTocar: false, carregando: false })).toBe("Sem áudio no catálogo");
  });
  it("ainda carregando: não acusa falta de áudio (só a prévia chegou)", () => {
    expect(rotuloDoBotaoTocar({ rotulo: "Assistir", podeTocar: false, carregando: true })).toBe("Assistir");
  });
});
