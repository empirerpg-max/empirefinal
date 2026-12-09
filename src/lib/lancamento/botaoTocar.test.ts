import { describe, expect, it } from "bun:test";
import { estadoBotaoTocar } from "./botaoTocar";

const musica = (over: Partial<Parameters<typeof estadoBotaoTocar>[0]> = {}) =>
  estadoBotaoTocar({ tipo: "musica", idsDaPagina: ["faixa-1"], idTocando: null, tocando: false, ...over });

describe("estadoBotaoTocar", () => {
  it("nada tocando: o botão começa a faixa", () => {
    expect(musica()).toEqual({ rotulo: "Tocar", acao: "tocar" });
  });

  it("tocando a faixa DESTA página: vira Pausar", () => {
    expect(musica({ idTocando: "faixa-1", tocando: true })).toEqual({ rotulo: "Pausar", acao: "alternar" });
  });

  it("pausado na faixa desta página: Continuar, não Tocar (não perde onde parou)", () => {
    expect(musica({ idTocando: "faixa-1", tocando: false })).toEqual({ rotulo: "Continuar", acao: "alternar" });
  });

  it("tocando faixa de OUTRA página: o botão daqui continua Tocar", () => {
    expect(musica({ idTocando: "faixa-de-outro-topico", tocando: true })).toEqual({ rotulo: "Tocar", acao: "tocar" });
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

  it("vídeo nunca vira pause (player próprio no topo da página)", () => {
    const v = estadoBotaoTocar({ tipo: "video", idsDaPagina: ["v1"], idTocando: "v1", tocando: true });
    expect(v).toEqual({ rotulo: "Assistir", acao: "tocar" });
  });
});
