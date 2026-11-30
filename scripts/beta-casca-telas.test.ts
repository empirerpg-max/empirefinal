import { describe, test, expect } from "bun:test";
import {
  variaveisDaCasca,
  mostrarLogoNoTopo,
  itensTopoBeta,
  mostrarVendoComo,
  alturaTopoBeta,
  ALTURA_TOPO_BETA,
  ALTURA_VENDO_COMO,
  itensNavegacao,
  deveSubirAoTopo,
  LATERAL_BIBLIOTECA,
  LATERAL_MEU_IMPERIO,
  LARGURA_TRILHO,
  LARGURA_LATERAL,
  itensMaisVisiveis,
  itensMaisDeTodos,
  itensSoAdmin,
  rotuloMaisOpcoes,
  destinoDoItem,
  gruposMeuImperio,
  abaFileiraInicioAtiva,
  cascaDaVersao,
  mostrarCriarNoTopo,
  espacosDoConteudo,
  margemEsquerdaDaCasca,
  ALTURA_FILEIRA_INICIO,
  LARGURA_MAX_CONTEUDO,
  TEXTO_404,
} from "../src/lib/beta/casca-telas";

describe("TopoBeta (regras puras)", () => {
  test("topo do Beta tem lupa, Criar, sino e Meu Império, sem ☰", () => {
    const itens = itensTopoBeta({ mostrarCriar: true });
    expect(itens.map((i) => i.id)).toEqual(["busca", "criar", "sino", "perfil"]);
    const labels = itens.map((i) => i.ariaLabel);
    expect(labels).toContain("Criar");
    expect(labels).toContain("Meu Império");
    expect(labels).not.toContain("Abrir menu");
    expect(labels).not.toContain("Recarregar");
  });
  test("Criar some quando mostrarCriar=false", () => {
    const ids = itensTopoBeta({ mostrarCriar: false }).map((i) => i.id);
    expect(ids).not.toContain("criar");
    expect(ids).toEqual(["busca", "sino", "perfil"]);
  });
  test("faixa Vendo como só com isImpersonating", () => {
    expect(mostrarVendoComo(true)).toBe(true);
    expect(mostrarVendoComo(false)).toBe(false);
  });
  test("alturas do topo", () => {
    expect(ALTURA_TOPO_BETA).toBe(58);
    expect(ALTURA_VENDO_COMO).toBe(32);
    expect(alturaTopoBeta(false)).toBe("calc(58px + env(safe-area-inset-top))");
    expect(alturaTopoBeta(true)).toBe("calc(90px + env(safe-area-inset-top))");
  });
});

describe("NavegacaoBeta (regras puras)", () => {
  test("celular: 5 links na ordem e Fórum marcado em /empire-play/forum", () => {
    const itens = itensNavegacao("/empire-play/forum");
    expect(itens.map((i) => i.rotulo)).toEqual(["Início", "Catálogo", "Fórum", "Charts", "Social"]);
    expect(itens.filter((i) => i.ativa).map((i) => i.rotulo)).toEqual(["Fórum"]);
  });
  test("tocar na aba ativa sobe ao topo e não navega", () => {
    expect(deveSubirAoTopo(true)).toBe(true);
    expect(deveSubirAoTopo(false)).toBe(false);
  });
  test("computador tem Sua biblioteca e Meu Império", () => {
    expect(LATERAL_BIBLIOTECA.itens).toEqual([{ rotulo: "Minhas playlists", to: "/empire-play/playlists" }]);
    expect(LATERAL_MEU_IMPERIO.itens.map((i) => i.to)).toEqual(["/ponto", "/perfil", "/empire-play/gestao"]);
  });
  test("larguras", () => {
    expect(LARGURA_TRILHO).toBe(92);
    expect(LARGURA_LATERAL).toBe(240);
  });
});

describe("FolhaCriar (regras puras)", () => {
  test("Criar mostra 6 principais e esconde Mais opções", async () => {
    const { ITENS_CRIAR } = await import("../src/lib/beta/casca");
    expect(ITENS_CRIAR.principais).toHaveLength(6);
    expect(rotuloMaisOpcoes()).toEqual({ texto: "Mais opções", contagem: "(10)" });
    expect(rotuloMaisOpcoes(true)).toEqual({ texto: "Menos opções", contagem: "(10)" });
    expect(itensMaisVisiveis(false).map((i) => i.rotulo)).toContain("Material antigo");
    expect(itensMaisVisiveis(false).some((i) => i.soAdmin)).toBe(false);
    expect(itensSoAdmin(false)).toEqual([]);
  });
  test("admin vê Banners, Grade da TV e Painel do catálogo sob Só admin", () => {
    expect(itensSoAdmin(true).map((i) => i.rotulo)).toEqual(["Banners", "Grade da TV", "Painel do catálogo"]);
    expect(itensMaisDeTodos()).toHaveLength(10);
    const painel = itensSoAdmin(true).find((i) => i.id === "painel")!;
    expect(destinoDoItem(painel)).toEqual({ to: "/empire-play/gestao", search: { tab: "empiretv" } });
  });
  test("rótulos e ícones do protótipo; Novo álbum e Pre-save abrem subfolha", async () => {
    const { ITENS_CRIAR, SUBFOLHAS_CRIAR } = await import("../src/lib/beta/casca");
    expect(ITENS_CRIAR.principais.map((i) => i.rotulo)).toEqual(["Nova música", "Novo vídeo", "Novo álbum", "Pre-save", "Post no Social", "Faixa de álbum"]);
    expect([...ITENS_CRIAR.principais, ...ITENS_CRIAR.mais].every((i) => !!i.icone)).toBe(true);
    expect(ITENS_CRIAR.principais.filter((i) => i.sub).map((i) => i.sub)).toEqual(["album", "presave"]);
    expect(SUBFOLHAS_CRIAR.album.itens.map((i) => i.rotulo)).toEqual(["Registrar novo", "Substituir nos Charts", "Retroativo"]);
    expect(SUBFOLHAS_CRIAR.album.itens.every((i) => i.to === "/empire-play/gestao" && i.search?.tab === "album")).toBe(true);
    expect(SUBFOLHAS_CRIAR.presave.itens.map((i) => [i.rotulo, i.to])).toEqual([["Nova campanha", "/empire-play/gestao-presave"], ["Minhas campanhas", "/empire-play/gestao-presave"]]);
  });
  test("item navega para a URL do mapa", async () => {
    const { ITENS_CRIAR } = await import("../src/lib/beta/casca");
    const nova = ITENS_CRIAR.principais.find((i) => i.rotulo === "Nova música")!;
    expect(destinoDoItem(nova)).toEqual({ to: "/empire-play/gestao", search: { tab: "musica" } });
    expect(destinoDoItem(ITENS_CRIAR.editar)).toEqual({ to: "/empire-play/gestao" });
  });
});

describe("Meu Império e fileira do Início (regras puras)", () => {
  const hrefs = (admin: boolean) =>
    gruposMeuImperio(admin).flatMap((g) => g.itens.map((i) => ("to" in i ? i.to : null)));
  test("Meu Império cobre os itens do antigo ☰", () => {
    const h = hrefs(false);
    for (const to of ["/acesso-rapido", "/artistas", "/empire-play/albuns", "/empire-play/playlists", "/market", "/tutorial", "/ponto"]) {
      expect(h).toContain(to);
    }
    const todos = gruposMeuImperio(false).flatMap((g) => g.itens);
    expect(todos.some((i) => "acao" in i && i.acao === "sair" && i.rotulo === "Sair")).toBe(true);
  });
  test("grupo App reabre as boas-vindas (Onde ficou cada coisa)", () => {
    const app = gruposMeuImperio(false).find((g) => g.titulo === "App")!;
    expect(app.itens.some((i) => "acao" in i && i.acao === "boas-vindas" && i.rotulo === "Onde ficou cada coisa")).toBe(true);
  });
  test("ordem do protótipo, com ícone e cor em todo item", () => {
    expect(gruposMeuImperio(true).map((g) => g.titulo)).toEqual(["Economia", "Estúdio", "Biblioteca", "Premiações e festivais", "Admin", "App"]);
    expect(gruposMeuImperio(true).flatMap((g) => g.itens).every((i) => !!i.icone && /^#[0-9a-f]{6}$/.test(i.cor))).toBe(true);
  });
  test("nada da tela de hoje some: Salvos, playlists, Premiações, Festivais, admin", () => {
    const ids = gruposMeuImperio(true).flatMap((g) => g.itens.map((i) => i.id));
    for (const id of ["salvos", "playlists", "artistas", "discografia", "retroativo", "indicar", "votacao", "festival", "entrar-como", "usuarios", "uso", "beta-admin", "guia", "onde", "sair"]) {
      expect(ids).toContain(id);
    }
    expect(gruposMeuImperio(true).flatMap((g) => g.itens).find((i) => i.id === "artistas")?.search).toEqual({ filter: "all" });
  });
  test("vendo como outro usuário: Admin só com Voltar a ser admin", () => {
    const adm = gruposMeuImperio(false, { impersonando: true }).find((g) => g.titulo === "Admin")!;
    expect(adm.itens.map((i) => i.acao)).toEqual(["voltar-admin"]);
  });
  test("grupo Admin só para admin", () => {
    expect(hrefs(false)).not.toContain("/beta-admin");
    expect(gruposMeuImperio(false).map((g) => g.titulo)).not.toContain("Admin");
    expect(hrefs(true)).toContain("/beta-admin");
    expect(gruposMeuImperio(true).map((g) => g.titulo)).toContain("Admin");
  });
  test("fileira do Início marca Empire TV em /tv e some em /charts", () => {
    expect(abaFileiraInicioAtiva("/tv")?.rotulo).toBe("Empire TV");
    expect(abaFileiraInicioAtiva("/")?.rotulo).toBe("Para você");
    expect(abaFileiraInicioAtiva("/awards/x")?.rotulo).toBe("Premiações");
    expect(abaFileiraInicioAtiva("/charts")).toBeNull();
  });
});

describe("Casca ligada no __root (regras puras)", () => {
  // Uma só nav "Navegação principal" e a casca anterior idêntica à de hoje
  // são conferidas no navegador pelo script Playwright da Task 7.
  test("versão: casca escolhida e Criar no topo por tamanho", () => {
    expect(cascaDaVersao("beta")).toBe("beta");
    expect(cascaDaVersao("anterior")).toBe("anterior");
    expect(cascaDaVersao("qualquer")).toBe("anterior");
    expect(cascaDaVersao(null)).toBe("anterior");
    expect(mostrarCriarNoTopo("celular")).toBe(true);
    expect(mostrarCriarNoTopo("tablet")).toBe(true);
    // No computador o Criar fica na barra lateral.
    expect(mostrarCriarNoTopo("computador")).toBe(false);
  });

  test("versão anterior: espaços do conteúdo iguais aos de hoje", () => {
    expect(espacosDoConteudo({ casca: "anterior", tamanho: "computador", vendoComo: false, comFileira: true, comFaixa: false, alturaFaixa: 32 })).toEqual({
      paddingTop: "calc(4rem + env(safe-area-inset-top))",
      paddingBottom: "6rem",
    });
    expect(espacosDoConteudo({ casca: "anterior", tamanho: "celular", vendoComo: true, comFileira: false, comFaixa: true, alturaFaixa: 32 })).toEqual({
      paddingTop: "calc(4rem + env(safe-area-inset-top) + 32px)",
      paddingBottom: "6rem",
    });
  });

  test("versão beta: espaços do conteúdo por tamanho, faixa e fileira", () => {
    const base = { casca: "beta" as const, comFaixa: false, alturaFaixa: 32 };
    expect(espacosDoConteudo({ ...base, tamanho: "celular", vendoComo: false, comFileira: false })).toEqual({
      paddingTop: alturaTopoBeta(false),
      paddingBottom: "6rem",
    });
    // Fase V: a fileira do Início rola com a tela (fica dentro do conteúdo), então não soma no topo.
    expect(espacosDoConteudo({ ...base, tamanho: "celular", vendoComo: true, comFileira: true })).toEqual({
      paddingTop: alturaTopoBeta(true),
      paddingBottom: "6rem",
    });
    expect(ALTURA_FILEIRA_INICIO).toBe(73);
    expect(espacosDoConteudo({ ...base, tamanho: "tablet", vendoComo: false, comFileira: false })).toEqual({
      paddingTop: alturaTopoBeta(false),
      paddingBottom: "2rem",
      marginLeft: LARGURA_TRILHO,
    });
    const pc = espacosDoConteudo({ ...base, tamanho: "computador", vendoComo: false, comFileira: false });
    expect(pc.paddingBottom).toBe("2rem");
    expect(espacosDoConteudo({ ...base, tamanho: "computador", vendoComo: false, comFileira: false, tocando: true }).paddingBottom).toBe("calc(84px + 2rem)");
    // Celular e tablet: conteúdo termina acima do mini player (protótipo: 150 px no celular).
    expect(espacosDoConteudo({ ...base, tamanho: "celular", vendoComo: false, comFileira: false, tocando: true }).paddingBottom).toBe("calc(calc(118px + max(16px, env(safe-area-inset-bottom))) + 1rem)");
    expect(espacosDoConteudo({ ...base, tamanho: "tablet", vendoComo: false, comFileira: false, tocando: true }).paddingBottom).toBe("calc(calc(66px + env(safe-area-inset-bottom)) + 2rem)");
    expect(pc.marginLeft).toBe(LARGURA_LATERAL);
    expect(pc.paddingInline).toBe(`max(0px, calc((100% - ${LARGURA_LATERAL}px - ${LARGURA_MAX_CONTEUDO}px) / 2))`);
    expect(LARGURA_MAX_CONTEUDO).toBe(1100);
    expect(margemEsquerdaDaCasca("celular")).toBe(0);
    expect(margemEsquerdaDaCasca("tablet")).toBe(LARGURA_TRILHO);
  });

  test("variáveis da casca para telas fixas (Charts, sala da TV)", () => {
    expect(variaveisDaCasca({ tamanho: "celular", vendoComo: false, comFileira: true })).toEqual({
      "--casca-topo": `calc(${alturaTopoBeta(false)} + ${ALTURA_FILEIRA_INICIO}px)`,
      "--casca-topo-barra": alturaTopoBeta(false),
      "--casca-esquerda": "0px",
      "--casca-baixo": "calc(58px + max(16px, env(safe-area-inset-bottom)))",
    });
    expect(variaveisDaCasca({ tamanho: "tablet", vendoComo: true, comFileira: false })).toEqual({
      "--casca-topo": alturaTopoBeta(true),
      "--casca-topo-barra": alturaTopoBeta(true),
      "--casca-esquerda": `${LARGURA_TRILHO}px`,
      "--casca-baixo": "0px",
    });
    expect(variaveisDaCasca({ tamanho: "computador", vendoComo: false, comFileira: false })["--casca-esquerda"]).toBe(`${LARGURA_LATERAL}px`);
    expect(variaveisDaCasca({ tamanho: "computador", vendoComo: false, comFileira: false })["--casca-baixo"]).toBe("0px");
    expect(variaveisDaCasca({ tamanho: "computador", vendoComo: false, comFileira: false, tocando: true })["--casca-baixo"]).toBe("84px");
    // Com faixa aberta, o mini player também fica fora das telas fixas.
    expect(variaveisDaCasca({ tamanho: "tablet", vendoComo: false, comFileira: false, tocando: true })["--casca-baixo"]).toBe("calc(66px + env(safe-area-inset-bottom))");
    expect(variaveisDaCasca({ tamanho: "celular", vendoComo: false, comFileira: false, tocando: true })["--casca-baixo"]).toBe("calc(118px + max(16px, env(safe-area-inset-bottom)))");
  });

  test("logo e nome no topo só fora do computador", () => {
    expect(mostrarLogoNoTopo("celular")).toBe(true);
    expect(mostrarLogoNoTopo("tablet")).toBe(true);
    expect(mostrarLogoNoTopo("computador")).toBe(false);
  });

  test("404 em português", () => {
    expect(TEXTO_404.titulo).toBe("Página não encontrada");
    expect(TEXTO_404.voltar).toBe("Voltar ao Início");
  });
});
