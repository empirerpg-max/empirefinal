import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { chaveGestao, CRIAR_EDITAR, CRIAR_MAIS, CRIAR_PRINCIPAIS, CRIAR_SUB, itensMais, lerAcaoGestao, proximoCarimbo, stateCriar } from "../src/lib/casca/criar";

describe("casca: Criar", () => {
  test("lerAcaoGestao aceita só as conhecidas", () => {
    expect(lerAcaoGestao("editar")).toBe("editar");
    expect(lerAcaoGestao("retroativo")).toBe("retroativo");
    expect(lerAcaoGestao("apagar-tudo")).toBeUndefined();
    expect(lerAcaoGestao(undefined)).toBeUndefined();
    expect(lerAcaoGestao(42)).toBeUndefined();
  });
  test("chaveGestao: só acao e carimbo remontam a Gestão (o ?tab= não)", () => {
    expect(chaveGestao(undefined, 0)).toBe("|0");
    expect(chaveGestao("faixa-album", 7)).toBe("faixa-album|7");
    // A rota não passa o tab: a mesma chave com qualquer ?tab=.
    expect(chaveGestao.length).toBe(2);
    const rota = readFileSync("src/routes/empire-play.gestao.index.tsx", "utf8");
    expect(rota).toContain("key={chaveGestao(acao, carimbo)}");
    expect(rota).not.toMatch(/key=\{`\$\{tab/);
  });
  test("6 principais na ordem do spec", () => {
    expect(CRIAR_PRINCIPAIS.map((i) => i.rotulo)).toEqual(
      ["Nova música", "Novo vídeo", "Novo álbum", "Pre-save", "Post no Social", "Faixa de álbum"]);
  });
  test("rótulos e ícones do protótipo (openCreate)", () => {
    expect(CRIAR_PRINCIPAIS.map((i) => i.icone)).toEqual(["music", "video", "album", "rocket", "pen", "disc"]);
    expect(itensMais(true).map((i) => [i.icone, i.rotulo])).toEqual([
      ["archive", "Material antigo"], ["lyric", "Sincronizar letra"], ["mic", "Performance Award"],
      ["list", "Notícia (News)"], ["image", "Revista"], ["mic", "Entrevista"], ["ticket", "Nova turnê"],
      ["list", "Nova playlist"], ["users", "Novo artista"], ["tv", "Cinema (em breve)"],
      ["image", "Banners"], ["tv", "Grade da TV"], ["list", "Painel do catálogo"],
    ]);
    expect(CRIAR_EDITAR.icone).toBe("pen");
  });
  test("Mais opções: 10 para jogador, 13 para admin, Cinema em breve", () => {
    expect(itensMais(false)).toHaveLength(10);
    expect(itensMais(true)).toHaveLength(13);
    expect(itensMais(false).some((i) => i.soAdmin)).toBe(false);
    expect(itensMais(false).find((i) => i.id === "cinema")?.emBreve).toBe(true);
  });
  test("todo destino de rota existe no routeTree", () => {
    const arvore = readFileSync("src/routeTree.gen.ts", "utf8");
    const todos = [...CRIAR_PRINCIPAIS, CRIAR_EDITAR, ...CRIAR_MAIS, ...CRIAR_SUB.album, ...CRIAR_SUB.presave];
    for (const i of todos) {
      if (i.destino.tipo !== "rota") continue;
      const to = i.destino.to;
      const achou = arvore.includes(`'${to}':`) || arvore.includes(`'${to}/':`);
      expect({ id: i.id, to, achou }).toEqual({ id: i.id, to, achou: true });
    }
  });
  test("subfolhas", () => {
    expect(CRIAR_SUB.album.map((i) => i.rotulo)).toEqual(["Registrar novo", "Substituir nos Charts", "Retroativo"]);
    expect(CRIAR_SUB.presave.map((i) => i.rotulo)).toEqual(["Nova campanha", "Minhas campanhas"]);
  });
  test("Post Social: novo=1 como número (a URL fica ?novo=1)", () => {
    expect(CRIAR_PRINCIPAIS.find((i) => i.id === "post")?.destino).toEqual({ tipo: "rota", to: "/social", search: { novo: 1 } });
  });
  test("stateCriar: carimbo novo, sem marcas de camada", () => {
    expect(stateCriar({ x: 1, __overlays: ["a"], __overlay: "a", __backClose: true, criar: 5 }, 9)).toEqual({ x: 1, criar: 9 });
    expect(stateCriar(undefined, 3)).toEqual({ criar: 3 });
  });
  test("proximoCarimbo só cresce", () => {
    expect(proximoCarimbo(0, 10)).toBe(10);
    expect(proximoCarimbo(10, 5)).toBe(10);
    expect(proximoCarimbo(10, undefined)).toBe(10);
    expect(proximoCarimbo(10, "20")).toBe(10);
  });
  test("destinos do Pre-save: nova abre o formulário, minhas a lista", () => {
    expect(CRIAR_SUB.presave.map((i) => i.destino)).toEqual([
      { tipo: "rota", to: "/empire-play/gestao-presave", search: { aba: "nova" } },
      { tipo: "rota", to: "/empire-play/gestao-presave", search: { aba: "minhas" } },
    ]);
  });
});
