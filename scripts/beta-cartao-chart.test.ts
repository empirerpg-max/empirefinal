import { test, expect } from "bun:test";
import {
  COR_APP,
  RECORTE_FEED,
  desenharCartao,
  TAMANHO_CARTAO,
  formatarSemana,
  layoutCartao,
  linkDoChart,
  montarDadosCartao,
  type DadosCartao,
} from "../src/lib/beta/cartaoChart";
import type { LinhaChart } from "../src/lib/beta/charts";

const dados = (o: Partial<DadosCartao> = {}): DadosCartao => ({
  selo: "♛ EMPIRE CHARTS",
  nomeChart: "GLOBAL 100",
  pos: 5,
  etiqueta: { tipo: "subiu", texto: "Subiu 3" },
  titulo: "Luz do Dia",
  artista: "Louise",
  album: "Primeiro Ato",
  capaUrl: "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz012345/view",
  semana: "22/11/2026",
  ...o,
});

const linha = (o: Partial<LinhaChart> = {}): LinhaChart => ({
  pos: 5,
  posTexto: "5",
  titulo: "Luz do Dia",
  artista: "Louise",
  valor: "10",
  valTotal: "",
  st: "↑",
  ...o,
});

const textos = (d: DadosCartao, f: "feed" | "stories" = "feed") => layoutCartao(d, f).textos.map((t) => t.texto);

test("feed tem selo, Nº 5, título em caixa alta e rodapé da semana", () => {
  const t = textos(dados());
  expect(t).toContain("♛ EMPIRE CHARTS");
  expect(t).toContain("GLOBAL 100");
  expect(t).toContain("Nº 5");
  expect(t).toContain("LUZ DO DIA");
  expect(t).toContain("LOUISE");
  expect(t).toContain("Primeiro Ato");
  expect(t).toContain("Subiu 3");
  expect(t).toContain("Semana de 22/11/2026");
});

test("Nº vem na cor do app e grande", () => {
  const n = layoutCartao(dados(), "feed").textos.find((t) => t.texto === "Nº 5")!;
  expect(n.cor).toBe(COR_APP);
  const titulo = layoutCartao(dados(), "feed").textos.find((t) => t.texto === "LUZ DO DIA")!;
  expect(n.tamanho).toBeGreaterThan(titulo.tamanho);
});

test("tudo cabe no tamanho do formato (feed 1080×1350, stories 1080×1920)", () => {
  expect(TAMANHO_CARTAO.feed).toEqual([1080, 1350]);
  expect(TAMANHO_CARTAO.stories).toEqual([1080, 1920]);
  for (const f of ["feed", "stories"] as const) {
    const [w, h] = TAMANHO_CARTAO[f];
    const l = layoutCartao(dados(), f);
    expect(l.capa.x).toBeGreaterThanOrEqual(0);
    expect(l.capa.x + l.capa.w).toBeLessThanOrEqual(w);
    expect(l.capa.y).toBeGreaterThanOrEqual(0);
    for (const t of l.textos) {
      expect(t.y).toBeGreaterThan(0);
      expect(t.y).toBeLessThanOrEqual(h);
      expect(t.x).toBeGreaterThanOrEqual(0);
      expect(t.x).toBeLessThan(w);
    }
    // Textos abaixo da capa não invadem a capa nem o rodapé.
    const rodape = l.textos.find((t) => t.texto.startsWith("Semana de"))!;
    const abaixo = l.textos.filter((t) => t.y > l.capa.y + l.capa.h);
    for (const t of abaixo) if (t !== rodape) expect(t.y).toBeLessThan(rodape.y - rodape.tamanho);
  }
});

test("stories usa a altura toda e a capa ocupa a largura útil", () => {
  const feed = layoutCartao(dados(), "feed");
  const st = layoutCartao(dados(), "stories");
  expect(st.capa.w).toBeGreaterThan(feed.capa.w);
  expect(st.capa.w).toBe(st.capa.h);
  const rodape = st.textos.find((t) => t.texto.startsWith("Semana de"))!;
  expect(rodape.y).toBeGreaterThan(1800);
});

test("sem pos (fora dos Charts) não há Nº nem etiqueta", () => {
  const t = textos(dados({ selo: "♛ EMPIRE HUB", pos: undefined, etiqueta: undefined, nomeChart: undefined }));
  expect(t).toContain("♛ EMPIRE HUB");
  expect(t.some((x) => x.startsWith("Nº"))).toBe(false);
  expect(t).toContain("LUZ DO DIA");
});

test("cores das etiquetas", () => {
  const cor = (tipo: NonNullable<DadosCartao["etiqueta"]>["tipo"], texto: string) =>
    layoutCartao(dados({ etiqueta: { tipo, texto } }), "feed").textos.find((t) => t.texto === texto)!.cor;
  expect(cor("n1", "Nº 1")).toBe("#F5C542");
  expect(cor("estreia", "Estreia")).toBe("#34D399");
  expect(cor("subiu", "Subiu 3")).toBe("#60A5FA");
  expect(cor("mantem", "Mantém a posição")).toBe("#A1A1AA");
  expect(cor("caiu", "Caiu 2")).toBe("#A1A1AA");
});

test("sem semana nem álbum, os textos somem", () => {
  const t = textos(dados({ semana: undefined, album: undefined }));
  expect(t.some((x) => x.startsWith("Semana de"))).toBe(false);
  expect(t).not.toContain("Primeiro Ato");
});

test("formatarSemana", () => {
  expect(formatarSemana("22/11/2026")).toBe("22/11/2026");
  expect(formatarSemana("2026-11-22")).toBe("22/11/2026");
  expect(formatarSemana(" 22/11/2026 ")).toBe("22/11/2026");
  expect(formatarSemana("Semana 47")).toBe("Semana 47");
  expect(formatarSemana("")).toBeUndefined();
});

test("montarDadosCartao usa os campos do chart e a etiqueta do momento", () => {
  const d = montarDadosCartao(linha({ capa: "https://x/capa" }), "Global 100", "22/11/2026", 8);
  expect(d).toEqual({
    selo: "♛ EMPIRE CHARTS",
    nomeChart: "GLOBAL 100",
    pos: 5,
    etiqueta: { tipo: "subiu", texto: "Subiu 3" },
    titulo: "Luz do Dia",
    artista: "Louise",
    capaUrl: "https://x/capa",
    semana: "22/11/2026",
  });
  const n1 = montarDadosCartao(linha({ pos: 1, st: "=" }), "Global 100", "2026-11-22", null);
  expect(n1.etiqueta).toEqual({ tipo: "n1", texto: "Nº 1" });
  expect(n1.semana).toBe("22/11/2026");
});

test("montarDadosCartao sem posição válida não põe Nº nem etiqueta", () => {
  const d = montarDadosCartao(linha({ pos: 0, posTexto: "-" }), "Global 100", "22/11/2026", null);
  expect(d.pos).toBeUndefined();
  expect(d.etiqueta).toBeUndefined();
});

test("montarDadosCartao tira o artista repetido do começo do título (Spotify/Apple/YouTube)", () => {
  const d = montarDadosCartao(
    linha({ titulo: "Hayley Wonderwall - Beautiful Distortion", artista: "Hayley Wonderwall" }),
    "Spotify Global",
    "25/11/2026",
    null,
  );
  expect(d.titulo).toBe("Beautiful Distortion");
  expect(d.artista).toBe("Hayley Wonderwall");
  // Só o prefixo exato "Artista - "; título que só começa com o nome fica igual.
  expect(montarDadosCartao(linha({ titulo: "Louise Forever", artista: "Louise" }), "X", "", null).titulo).toBe(
    "Louise Forever",
  );
  // Nunca deixa o título vazio.
  expect(montarDadosCartao(linha({ titulo: "Louise - ", artista: "Louise" }), "X", "", null).titulo).toBe("Louise - ");
});

test("linkDoChart abre o chart com a busca da música", () => {
  expect(linkDoChart("hot100", "Luz & Dia")).toBe("/charts?tab=hot100&q=Luz%20%26%20Dia");
  expect(decodeURIComponent(linkDoChart("hot100", "x".repeat(300)).split("q=")[1])).toHaveLength(200);
});

test("feed: todo o bloco fica no quadrado que o Social mostra (y 135..1215)", () => {
  expect(RECORTE_FEED).toEqual({ topo: 135, base: 1215 });
  const { topo: RECORTE_TOPO, base: RECORTE_BASE } = RECORTE_FEED;
  for (const d of [dados(), dados({ album: undefined }), dados({ album: undefined, pos: undefined, etiqueta: undefined })]) {
    const l = layoutCartao(d, "feed");
    expect(l.capa.y).toBeGreaterThanOrEqual(RECORTE_TOPO);
    expect(l.capa.y + l.capa.h).toBeLessThanOrEqual(RECORTE_BASE);
    for (const t of l.textos) {
      expect(t.y - t.tamanho).toBeGreaterThanOrEqual(RECORTE_TOPO);
      expect(t.y).toBeLessThanOrEqual(RECORTE_BASE);
    }
    // Nada abaixo da capa encosta nela (o topo do texto fica abaixo da capa).
    for (const t of l.textos.filter((t) => t.y > l.capa.y + l.capa.h)) {
      expect(t.y - t.tamanho).toBeGreaterThanOrEqual(l.capa.y + l.capa.h);
    }
  }
  expect(TAMANHO_CARTAO.feed).toEqual([1080, 1350]);
});

test("stories continua com o mesmo desenho", () => {
  const l = layoutCartao(dados(), "stories");
  expect(l.capa).toEqual({ x: 72, y: 327, w: 936, h: 936 });
  expect(l.textos.map((t) => [t.texto, t.y, t.tamanho])).toEqual([
    ["♛ EMPIRE CHARTS", 110, 36],
    ["GLOBAL 100", 160, 32],
    ["Primeiro Ato", 1315, 30],
    ["Nº 5", 1465, 140],
    ["Subiu 3", 1525, 38],
    ["LUZ DO DIA", 1609, 64],
    ["LOUISE", 1665, 40],
    ["Semana de 22/11/2026", 1856, 28],
  ]);
});

test("desenharCartao funciona sem ctx.roundRect (Safari < 16, Firefox < 112)", () => {
  const chamadas: string[] = [];
  const gradiente = { addColorStop: () => {} };
  const ctx = new Proxy(
    {},
    {
      get: (_alvo, nome: string) => {
        if (nome === "roundRect") return undefined;
        if (nome === "createRadialGradient" || nome === "createLinearGradient") return () => gradiente;
        if (nome === "measureText") return () => ({ width: 10 });
        return (..._a: unknown[]) => chamadas.push(nome);
      },
      set: () => true,
    },
  ) as unknown as CanvasRenderingContext2D;
  expect(() => desenharCartao(ctx, dados(), "feed", null)).not.toThrow();
  expect(chamadas).toContain("rect");
  expect(chamadas).toContain("clip");
});
