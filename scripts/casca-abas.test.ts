import { describe, expect, test } from "bun:test";
import { ABAS_CASCA, abaDaRota, destinoSemAnterior, abaMarcadaDaRota, fileiraDaRota, lembrarTela, mostrarVendoComo, paginaEmpilhada, rotuloVoltar, tamanhoCasca, telaAntes, varsDaCasca } from "../src/lib/casca/abas";

describe("casca: abas", () => {
  test("abaDaRota", () => {
    expect(abaDaRota("/")).toBe("inicio");
    expect(abaDaRota("/tv")).toBe("inicio");
    expect(abaDaRota("/tours/minha-tour")).toBe("inicio");
    expect(abaDaRota("/awards/vma")).toBe("inicio");
    expect(abaDaRota("/empire-play")).toBe("catalogo");
    expect(abaDaRota("/empire-play/playlists/abc")).toBe("catalogo");
    expect(abaDaRota("/artistas/Nova Valente")).toBe("catalogo");
    expect(abaDaRota("/empire-play/forum")).toBe("forum");
    expect(abaDaRota("/charts")).toBe("charts");
    expect(abaDaRota("/social")).toBe("social");
    expect(abaDaRota("/acervo")).toBe("social");
    for (const r of ["/perfil", "/empire-play/gestao", "/empire-play/gestao-presave", "/ponto", "/market/leilao",
                     "/premiacoes/votacao", "/beta-admin", "/tutorial", "/notificacoes", "/acoes/tour",
                     "/empire-play/presave/abc", "/festivais/inscricao", "/acesso-rapido", "/premiacoes"])
      expect(abaDaRota(r)).toBeNull();
  });
  test("rotas novas do Catálogo (fase 2+3)", () => {
    expect(abaDaRota("/empire-play/buscar")).toBe("catalogo");
    expect(abaDaRota("/empire-play/biblioteca")).toBe("catalogo");
    expect(abaDaRota("/empire-play/genero/pop")).toBe("catalogo");
    expect(abaDaRota("/empire-play/album/7")).toBe("catalogo");
    expect(abaDaRota("/meus-lancamentos")).toBeNull();
  });
  test("prefixo respeita limite de segmento", () => {
    expect(abaDaRota("/tv-teste-som")).toBeNull();
    expect(abaDaRota("/charts-x")).toBeNull();
  });
  test("fileiraDaRota", () => {
    expect(fileiraDaRota("/", {})).toBe("inicio");
    expect(fileiraDaRota("/tv", {})).toBe("inicio");
    expect(fileiraDaRota("/tv", { sala: "x" })).toBeNull();
    expect(fileiraDaRota("/tours", {})).toBe("inicio");
    expect(fileiraDaRota("/tours/x", {})).toBeNull();
    expect(fileiraDaRota("/acervo", {})).toBe("social");
    expect(fileiraDaRota("/social", {})).toBeNull();
    expect(fileiraDaRota("/charts", {})).toBeNull();
  });
  test("Awards são telas empilhadas desde a Task 13: sem fileira (nem a vitrine nem o detalhe)", () => {
    expect(fileiraDaRota("/awards", {})).toBeNull();
    expect(fileiraDaRota("/awards/VMA", {})).toBeNull();
  });
  test("tamanhoCasca", () => {
    expect(tamanhoCasca(320)).toBe("celular");
    expect(tamanhoCasca(699)).toBe("celular");
    expect(tamanhoCasca(700)).toBe("tablet");
    expect(tamanhoCasca(999)).toBe("tablet");
    expect(tamanhoCasca(1000)).toBe("computador");
  });
  test("mostrarVendoComo", () => {
    expect(mostrarVendoComo({ versao: "beta", impersonando: true })).toBe(true);
    expect(mostrarVendoComo({ versao: "beta", impersonando: false })).toBe(false);
    expect(mostrarVendoComo({ versao: "anterior", impersonando: true })).toBe(false);
  });
  test("ABAS_CASCA tem 5 abas na ordem do spec", () => {
    expect(ABAS_CASCA.map((a) => a.rotulo)).toEqual(["Início", "Catálogo", "Fórum", "Charts", "Social"]);
  });
});

describe("casca: varsDaCasca", () => {
  test("versão anterior = valores de hoje", () => {
    const base = {
      "--casca-topo": "calc(4rem + env(safe-area-inset-top))",
      "--casca-rodape": "6rem",
      "--casca-baixo": "5rem",
      "--casca-esquerda": "0px",
      "--casca-tela-topo": "calc(4rem + env(safe-area-inset-top))",
      "--casca-tela-baixo": "calc(4rem + env(safe-area-inset-bottom))",
    };
    for (const t of ["celular", "tablet", "computador"] as const) {
      expect(varsDaCasca(false, t, false, false)).toEqual(base);
      expect(varsDaCasca(false, t, false, true)).toEqual(base);
    }
    expect(varsDaCasca(false, "celular", true, false)).toEqual({
      ...base,
      "--casca-topo": "calc(4rem + env(safe-area-inset-top) + 32px)",
    });
  });
  test("Beta por tamanho", () => {
    expect(varsDaCasca(true, "celular", false, false)).toEqual({
      "--casca-topo": "calc(3.5rem + env(safe-area-inset-top))",
      "--casca-rodape": "calc(var(--casca-baixo) + 1rem)",
      "--casca-baixo": "calc(3.5rem + env(safe-area-inset-bottom))",
      "--casca-esquerda": "0px",
      "--casca-tela-topo": "calc(3.5rem + env(safe-area-inset-top))",
      "--casca-tela-baixo": "var(--casca-baixo)",
      "--casca-acima-player": "var(--casca-baixo)",
    });
    expect(varsDaCasca(true, "tablet", false, false)).toEqual({
      "--casca-topo": "calc(3.5rem + env(safe-area-inset-top))",
      "--casca-rodape": "calc(var(--casca-baixo) + 1rem)",
      "--casca-baixo": "calc(0.75rem + env(safe-area-inset-bottom))",
      "--casca-esquerda": "92px",
      "--casca-tela-topo": "calc(3.5rem + env(safe-area-inset-top))",
      "--casca-tela-baixo": "0px",
      "--casca-acima-player": "var(--casca-baixo)",
    });
    expect(varsDaCasca(true, "computador", false, false)["--casca-esquerda"]).toBe("240px");
    expect(varsDaCasca(true, "computador", false, false)["--casca-baixo"]).toBe("calc(0.75rem + env(safe-area-inset-bottom))");
  });
  test("Beta: faixa no mini player reserva a altura dele embaixo (anterior não muda)", () => {
    // Celular com a barra de abas: mini flutuante de 54 px + 6 px de folga acima dela.
    const cel = varsDaCasca(true, "celular", false, false, true);
    expect(cel["--casca-rodape"]).toBe("calc(var(--casca-baixo) + 60px + 1rem)");
    expect(cel["--casca-tela-baixo"]).toBe("calc(var(--casca-baixo) + 60px)");
    expect(cel["--casca-acima-player"]).toBe("calc(var(--casca-baixo) + 60px + 12px)");
    // Tablet e tela empilhada do celular (sem a barra): o mini fica em --casca-baixo, sem folga.
    for (const v of [varsDaCasca(true, "tablet", false, false, true), varsDaCasca(true, "celular", false, false, true, true)]) {
      expect(v["--casca-rodape"]).toBe("calc(var(--casca-baixo) + 54px + 1rem)");
      expect(v["--casca-tela-baixo"]).toBe("calc(var(--casca-baixo) + 54px)");
      expect(v["--casca-acima-player"]).toBe("calc(var(--casca-baixo) + 54px + 12px)");
    }
    // Computador: barra de ponta a ponta de 84 px colada na borda de baixo.
    const pc = varsDaCasca(true, "computador", false, false, true);
    expect(pc["--casca-rodape"]).toBe("calc(84px + 1rem)");
    expect(pc["--casca-tela-baixo"]).toBe("84px");
    expect(pc["--casca-acima-player"]).toBe("calc(84px + 12px)");
    for (const t of ["celular", "tablet", "computador"] as const) {
      expect(varsDaCasca(false, t, false, false, true)).toEqual(varsDaCasca(false, t, false, false));
    }
  });
  test("tela empilhada (Meu Império): celular sem a barra de baixo; tablet/computador iguais", () => {
    const v = varsDaCasca(true, "celular", false, false, false, true);
    expect(v["--casca-baixo"]).toBe("calc(0.75rem + env(safe-area-inset-bottom))");
    expect(v["--casca-tela-baixo"]).toBe("0px");
    expect(varsDaCasca(true, "tablet", false, false, false, true)).toEqual(varsDaCasca(true, "tablet", false, false));
    expect(varsDaCasca(false, "celular", false, false, false, true)).toEqual(varsDaCasca(false, "celular", false, false));
  });
  test("tela por entrada: o ‹ nomeia a entrada para onde o voltar leva", () => {
    // Início (0) → Meu Império (1) → Gestão (2) → voltar (1): o ‹ é o Início, não a Gestão.
    let t = lembrarTela({}, 0, "/");
    t = lembrarTela(t, 1, "/perfil");
    t = lembrarTela(t, 2, "/empire-play/gestao");
    expect(telaAntes(t, 1)).toBe("/");
    expect(rotuloVoltar(telaAntes(t, 1))).toBe("Início");
    // Nova navegação a partir da entrada 1 sobrescreve a 2.
    t = lembrarTela(t, 2, "/empire-play/forum");
    expect(telaAntes(t, 3)).toBe("/empire-play/forum");
    expect(telaAntes(t, 0)).toBeNull();
    expect(telaAntes({}, 5)).toBeNull();
    const igual = lembrarTela(t, 2, "/empire-play/forum");
    expect(igual).toBe(t);
  });
  test("aba marcada: a da rota; tela empilhada marca o Início", () => {
    expect(abaMarcadaDaRota("/empire-play/forum")).toBe("forum");
    expect(abaMarcadaDaRota("/tutorial")).toBe("inicio");
    expect(abaMarcadaDaRota("/perfil")).toBe("inicio");
    expect(abaMarcadaDaRota("/ponto")).toBe("inicio"); // empilhada desde a 10b
    expect(abaMarcadaDaRota("/ponto/distribuir")).toBeNull();
    expect(abaDaRota("/tutorial")).toBeNull();
  });
  test("paginaEmpilhada e rótulo do ‹", () => {
    expect(paginaEmpilhada("/perfil")).toBe("Meu Império");
    expect(paginaEmpilhada("/")).toBeNull();
    expect(paginaEmpilhada("/perfil/x")).toBeNull();
    expect(paginaEmpilhada("/tutorial")).toBe("Como usar");
    expect(paginaEmpilhada("/ponto")).toBe("Ponto");
    expect(paginaEmpilhada("/notificacoes")).toBe("Notificações");
    expect(abaMarcadaDaRota("/notificacoes")).toBe("inicio");
    expect(destinoSemAnterior("/notificacoes")).toEqual({ to: "/" });
    // As subtelas do Ponto continuam as de hoje (não são empilhadas).
    expect(paginaEmpilhada("/ponto/distribuir")).toBeNull();
    expect(paginaEmpilhada("/ponto/valores")).toBeNull();
    expect(abaMarcadaDaRota("/ponto")).toBe("inicio");
    expect(rotuloVoltar(null)).toBe("Início");
    expect(rotuloVoltar("/")).toBe("Início");
    expect(rotuloVoltar("/empire-play/forum")).toBe("Fórum");
    expect(rotuloVoltar("/tv")).toBe("Início");
    expect(rotuloVoltar("/ponto")).toBe("Voltar");
  });
  test("página de gênero empilhada (Task 10): título é o gênero, a aba continua Catálogo, o ‹ sem tela antes vai ao Buscar", () => {
    expect(paginaEmpilhada("/empire-play/genero/Pop")).toBe("Pop");
    expect(paginaEmpilhada("/empire-play/genero/Hip%20Hop")).toBe("Hip Hop");
    expect(paginaEmpilhada("/empire-play/genero")).toBeNull();
    expect(paginaEmpilhada("/empire-play/genero/Pop/x")).toBeNull();
    expect(abaMarcadaDaRota("/empire-play/genero/Pop")).toBe("catalogo");
    expect(destinoSemAnterior("/empire-play/genero/Pop")).toEqual({ to: "/empire-play/buscar", search: { tipo: "tudo" } });
  });
  test("Awards empilhados (Task 13): a vitrine e o detalhe com o nome da premiação", () => {
    expect(paginaEmpilhada("/awards")).toBe("Awards");
    expect(paginaEmpilhada("/awards/")).toBe("Awards");
    expect(paginaEmpilhada("/awards/VMA")).toBe("VMA");
    // O nome vem da aba mestre "Awards" (texto livre): a URL pode chegar codificada ou não.
    expect(paginaEmpilhada("/awards/Empire%20Music%20Awards")).toBe("Empire Music Awards");
    expect(paginaEmpilhada("/awards/Empire Music Awards")).toBe("Empire Music Awards");
    expect(paginaEmpilhada("/awards/Pr%C3%AAmio%20R%26B")).toBe("Prêmio R&B");
    // "%" solto (já decodificado): fica como veio, sem quebrar.
    expect(paginaEmpilhada("/awards/100% Hits")).toBe("100% Hits");
    expect(paginaEmpilhada("/awards/VMA/2026")).toBeNull();
    expect(paginaEmpilhada("/awardsx")).toBeNull();
    expect(abaMarcadaDaRota("/awards")).toBe("inicio");
    expect(abaMarcadaDaRota("/awards/VMA")).toBe("inicio");
    // Saindo de uma tela empilhada para outra (Awards › pôster), o "‹" diz "Voltar", como o protótipo
    // (`stack.length ? 'Voltar' : aba`); da aba (Início › Premiações), "Início".
    expect(rotuloVoltar("/awards")).toBe("Voltar");
    expect(rotuloVoltar("/awards/VMA")).toBe("Voltar");
    expect(rotuloVoltar("/")).toBe("Início");
  });
  test("‹ de tela empilhada aberta direto (sem tela antes): Awards vão à aba Premiações; as outras ao Início", () => {
    expect(destinoSemAnterior("/awards")).toEqual({ to: "/", search: { aba: "premiacoes" } });
    expect(destinoSemAnterior("/awards/VMA")).toEqual({ to: "/", search: { aba: "premiacoes" } });
    for (const r of ["/perfil", "/tutorial", "/ponto"]) expect(destinoSemAnterior(r)).toEqual({ to: "/" });
  });
  test("Beta: vendo como soma 32px no topo; faixa não conta", () => {
    expect(varsDaCasca(true, "celular", false, true)["--casca-topo"]).toBe(
      "calc(3.5rem + env(safe-area-inset-top) + 32px)",
    );
    expect(varsDaCasca(true, "celular", true, false)["--casca-topo"]).toBe(
      "calc(3.5rem + env(safe-area-inset-top))",
    );
    expect(varsDaCasca(true, "computador", false, true)["--casca-tela-topo"]).toBe(
      "calc(3.5rem + env(safe-area-inset-top) + 32px)",
    );
    expect(varsDaCasca(true, "celular", true, false)["--casca-tela-topo"]).toBe(
      "calc(3.5rem + env(safe-area-inset-top))",
    );
  });
});

describe("casca: voltar da subtela (Task 10b, rodada 1)", () => {
  test("anteriorE: só volta pelo histórico se a entrada de antes for o alvo", async () => {
    const { anteriorE } = await import("../src/lib/casca/abas");
    const telas = { 0: "/", 1: "/ponto", 2: "/ponto/distribuir" };
    expect(anteriorE(telas, 2, "/ponto")).toBe(true);
    expect(anteriorE(telas, 1, "/ponto")).toBe(false);
    expect(anteriorE(telas, 0, "/ponto")).toBe(false);
    expect(anteriorE({ 5: "/ponto/valores" }, 5, "/ponto")).toBe(false); // chegou direto pela URL
  });
});
