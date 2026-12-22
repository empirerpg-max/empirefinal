import { describe, expect, it } from "bun:test";
import { chaveTopico, opcoesTopico, respostaGuardavel, TEMPO_FRESCO_TOPICO_MS, valePreBuscarNoApertar } from "./cacheTopico";
import type { ResultadoComentarios } from "./topico";

const resposta = (o: Partial<ResultadoComentarios> = {}): ResultadoComentarios => ({
  comentarios: [],
  media: { title: "X" },
  topicIdReal: "t1",
  erro: false,
  falhaNoTopico: false,
  descartado: false,
  ...o,
});

describe("chaveTopico", () => {
  it("tópicos diferentes não compartilham cache", () => {
    const a = chaveTopico({ tipo: "musica", id: "abc", origem: "catalogo" });
    const b = chaveTopico({ tipo: "musica", id: "def", origem: "catalogo" });
    expect(a).not.toEqual(b);
  });

  it("o MESMO tópico dá a mesma chave (é o que faz reabrir ser instantâneo)", () => {
    expect(chaveTopico({ tipo: "album", id: "a1", origem: "catalogo" })).toEqual(
      chaveTopico({ tipo: "album", id: "a1", origem: "catalogo" }),
    );
  });

  it("mesmo id em tipos diferentes são tópicos diferentes", () => {
    expect(chaveTopico({ tipo: "musica", id: "x", origem: "catalogo" })).not.toEqual(
      chaveTopico({ tipo: "video", id: "x", origem: "catalogo" }),
    );
  });

  it("álbum antigo e álbum novo com o mesmo id não se misturam", () => {
    expect(chaveTopico({ tipo: "album", id: "a1", origem: "antigo" })).not.toEqual(
      chaveTopico({ tipo: "album", id: "a1", origem: "catalogo" }),
    );
  });
});

describe("respostaGuardavel", () => {
  it("resposta boa fica guardada", () => {
    expect(respostaGuardavel(resposta())).toBe(true);
  });

  it("tópico que não existe (404) é informação, não falha — fica guardado", () => {
    expect(respostaGuardavel(resposta({ media: null }))).toBe(true);
  });

  it("falha dura NÃO fica guardada (senão o erro reaparece na hora, sem nova tentativa)", () => {
    expect(respostaGuardavel(resposta({ erro: true, falhaNoTopico: true }))).toBe(false);
    expect(respostaGuardavel(resposta({ erro: true, media: null }))).toBe(false);
  });

  it("rota principal falhou mas os comentários vieram pela reserva: guarda (tem conteúdo)", () => {
    expect(respostaGuardavel(resposta({ falhaNoTopico: true, comentarios: [] as never[] }))).toBe(true);
  });
});

describe("TEMPO_FRESCO_TOPICO_MS", () => {
  it("curto o bastante pra comentário novo aparecer sozinho", () => {
    expect(TEMPO_FRESCO_TOPICO_MS).toBeLessThanOrEqual(60_000);
    expect(TEMPO_FRESCO_TOPICO_MS).toBeGreaterThan(0);
  });
});

describe("opcoesTopico", () => {
  const ref = { tipo: "musica", id: "abc", origem: "atual" } as const;

  it("usa a mesma chave que a página (senão o pré-carregado não serve pra nada)", () => {
    expect(opcoesTopico(ref).queryKey).toEqual(chaveTopico(ref));
  });

  it("mesmo frescor e sem repetir tentativa", () => {
    const o = opcoesTopico(ref);
    expect(o.staleTime).toBe(TEMPO_FRESCO_TOPICO_MS);
    expect(o.retry).toBe(false);
    expect(o.refetchOnWindowFocus).toBe(false);
  });

  it("a prévia não muda a chave: tocar na lista e abrir pelo link caem no mesmo lugar", () => {
    const comPrevia = { ...ref, previa: { titulo: "T", artista: "A", displayArtists: "A", capa: null, data: null } };
    expect(opcoesTopico(comPrevia).queryKey).toEqual(opcoesTopico(ref).queryKey);
  });
});

describe("valePreBuscarNoApertar", () => {
  it("mouse e caneta: vale (apertar não é rolar)", () => {
    expect(valePreBuscarNoApertar("mouse")).toBe(true);
    expect(valePreBuscarNoApertar("pen")).toBe(true);
  });
  it("dedo: vale — no celular é o que faz a tela abrir em vez de carregar", () => {
    // Era `false` até 10/12, por medo de gastar leitura ao rolar a lista. Abrir um tópico virou UMA consulta ao D1
    // guardada na borda, então uma pré-busca à toa custa quase nada e ainda aquece a borda pro próximo.
    expect(valePreBuscarNoApertar("touch")).toBe(true);
  });
  it("sem saber o tipo: não vale", () => {
    expect(valePreBuscarNoApertar(undefined)).toBe(false);
    expect(valePreBuscarNoApertar(null)).toBe(false);
    expect(valePreBuscarNoApertar("")).toBe(false);
  });
});
