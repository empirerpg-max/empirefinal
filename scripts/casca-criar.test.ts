import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { atalhoGestao, buscaSemAcao, CRIAR_EDITAR, CRIAR_MAIS, CRIAR_PRINCIPAIS, CRIAR_SUB, itensMais, lerAcaoGestao, proximoCarimbo, stateCriar } from "../src/lib/casca/criar";

describe("casca: Criar", () => {
  test("lerAcaoGestao aceita só as conhecidas", () => {
    expect(lerAcaoGestao("editar")).toBe("editar");
    expect(lerAcaoGestao("retroativo")).toBe("retroativo");
    expect(lerAcaoGestao("apagar-tudo")).toBeUndefined();
    expect(lerAcaoGestao(undefined)).toBeUndefined();
    expect(lerAcaoGestao(42)).toBeUndefined();
  });
  test("atalhoGestao (anterior): só acao e carimbo remontam a Gestão (o ?tab= não)", () => {
    let a = atalhoGestao(null, { acao: undefined, carimbo: 0, entrada: "k0", beta: false });
    expect(a.geracao).toBe(0);
    a = atalhoGestao(a, { acao: undefined, carimbo: 0, entrada: "k1", beta: false });
    expect(a.geracao).toBe(0); // só o ?tab= (entrada nova, mesmo acao/carimbo)
    a = atalhoGestao(a, { acao: "editar", carimbo: 0, entrada: "k2", beta: false });
    expect(a.geracao).toBe(1);
    a = atalhoGestao(a, { acao: undefined, carimbo: 0, entrada: "k3", beta: false });
    expect(a.geracao).toBe(2);
    a = atalhoGestao(a, { acao: undefined, carimbo: 5, entrada: "k3", beta: false });
    expect(a.geracao).toBe(3);
    // A rota não passa o tab: a geração não depende dele.
    const rota = readFileSync("src/routes/empire-play.gestao.index.tsx", "utf8");
    expect(rota).toContain("key={atalho.current.geracao}");
    expect(rota).not.toMatch(/key=\{`\$\{tab/);
  });
  test("atalhoGestao (Beta): tirar o ?acao= ou voltar à entrada dele não remonta; entrada nova com ?acao= remonta", () => {
    let a = atalhoGestao(null, { acao: "editar", carimbo: 3, entrada: "k1", beta: true });
    // entrada-fantasma do editor (sem key): não remonta
    a = atalhoGestao(a, { acao: "editar", carimbo: 3, entrada: undefined, beta: true });
    expect(a.geracao).toBe(0);
    // ?acao= tirado (replace): não remonta
    a = atalhoGestao(a, { acao: undefined, carimbo: 3, entrada: "k2", beta: true });
    expect(a.geracao).toBe(0);
    // voltar para a entrada onde o ?acao= chegou: não remonta
    a = atalhoGestao(a, { acao: "editar", carimbo: 3, entrada: "k1", beta: true });
    expect(a.geracao).toBe(0);
    a = atalhoGestao(a, { acao: undefined, carimbo: 3, entrada: "k3", beta: true });
    // "Meus lançamentos" de novo (entrada nova, sem carimbo novo): remonta
    a = atalhoGestao(a, { acao: "editar", carimbo: 3, entrada: "k4", beta: true });
    expect(a.geracao).toBe(1);
    // carimbo novo (Criar): remonta
    a = atalhoGestao(a, { acao: "editar", carimbo: 9, entrada: "k4", beta: true });
    expect(a.geracao).toBe(2);
  });
  test("atalhoGestao: trocar de versão não remonta", () => {
    let a = atalhoGestao(null, { acao: "editar", carimbo: 0, entrada: "k1", beta: false });
    a = atalhoGestao(a, { acao: "editar", carimbo: 0, entrada: "k1", beta: true });
    a = atalhoGestao(a, { acao: undefined, carimbo: 0, entrada: "k2", beta: true });
    a = atalhoGestao(a, { acao: undefined, carimbo: 0, entrada: "k2", beta: false });
    expect(a.geracao).toBe(0);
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
      // Wrapped 2026 (23/12/2026): fila das Performances guardadas, só admin.
      ["mic", "Wrapped 2026"],
    ]);
    expect(CRIAR_EDITAR.icone).toBe("pen");
  });
  test("Mais opções: 10 para jogador, 14 para admin, Cinema em breve", () => {
    expect(itensMais(false)).toHaveLength(10);
    expect(itensMais(true)).toHaveLength(14);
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
  // A Imprensa do Beta abre na aba News quando o link não diz qual é (a versão anterior abria em
  // Revistas, então "Criar › Revista" acertava por acidente e caiu em News quando o Beta chegou).
  // Todo item que leva ao /acervo precisa dizer a aba — senão o próximo a ser criado repete o erro.
  test("todo item do Criar que leva ao /acervo diz qual aba", () => {
    const todos = [...CRIAR_PRINCIPAIS, ...CRIAR_MAIS, ...CRIAR_SUB.album, ...CRIAR_SUB.presave, CRIAR_EDITAR];
    const acervo = todos.filter((i) => i.destino.tipo === "rota" && i.destino.to === "/acervo");
    expect(acervo.length).toBeGreaterThan(0);
    for (const i of acervo) expect([i.id, (i.destino as { search?: Record<string, unknown> }).search?.aba]).toEqual([i.id, expect.any(String)]);
    expect(acervo.find((i) => i.id === "revista")?.destino).toEqual({ tipo: "rota", to: "/acervo", search: { aba: "revistas" } });
  });
  test("Sincronizar letra abre a tela nova de lançamentos", () => {
    expect(CRIAR_MAIS.find((i) => i.id === "letra")?.destino).toEqual({ tipo: "rota", to: "/meus-lancamentos" });
  });
  test("buscaSemAcao", () => {
    expect(buscaSemAcao({ tab: "album", acao: "retroativo" })).toEqual({ tab: "album" });
    expect(buscaSemAcao({ acao: "editar" })).toEqual({});
    expect(buscaSemAcao({ tab: "musica" })).toEqual({ tab: "musica" });
  });
});
