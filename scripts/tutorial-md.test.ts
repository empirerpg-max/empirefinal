import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { lerTutorialMd } from "../src/lib/tutorial/md";
import { ATALHOS_TUTORIAL, IMAGENS_TUTORIAL } from "../src/lib/tutorial/atalhos";
import { EVENTO_ABRIR_CRIAR } from "../src/lib/casca/criar";
import { EVENTO_ABRIR_FOLHA_BETA } from "../src/lib/beta/regras";
import { CHAVE_ESTADO_TUTORIAL, ESTADO_TUTORIAL_INICIAL, comEstadoTutorial, lerEstadoTutorial } from "../src/lib/tutorial/estado";

describe("tutorial: leitura dos .md", () => {
  test("lê os 13 temas do Beta e os 7 da versão anterior", () => {
    const beta = lerTutorialMd(readFileSync("docs/tutorial/tutorial-beta-test.md", "utf8"));
    expect(beta.map((t) => t.titulo)).toEqual(["1. Primeiros passos", "2. Seu perfil (Meu Império)", "3. Seus artistas",
      "4. A página do seu artista", "5. Lançar: o botão ＋ Criar", "6. Editar o que já foi lançado", "7. Ouvir: Catálogo",
      "8. Comentar: Fórum", "9. Acompanhar: Charts", "10. Social (Instagram, Twitter e TikTok)",
      "11. Empire TV, Turnês e Premiações (abas do Início)", "12. Economia (Meu Império)", "13. Ajuda"]);
    expect(lerTutorialMd(readFileSync("docs/tutorial/tutorial-versao-anterior.md", "utf8"))).toHaveLength(7);
  });

  test("negrito, lista, sub e importante", () => {
    const [t] = lerTutorialMd("cabeçalho\n## 1. A\n\n**Entrar:** use\na senha.\n\n### 5.1 Nova\n\n- item **um**\n  continua\n  > **Importante:** cuidado\n\n---\n");
    expect(t.blocos[0]).toEqual({ tipo: "p", trechos: [{ texto: "Entrar:", negrito: true }, { texto: " use a senha." }] });
    expect(t.blocos[1]).toEqual({ tipo: "sub", titulo: "5.1 Nova" });
    expect(t.blocos[2]).toMatchObject({ tipo: "lista" });
    expect(t.blocos.some((b) => b.tipo === "importante")).toBe(true);
  });

  test("item continua nas linhas recuadas; importante de várias linhas vira um bloco só", () => {
    const [t] = lerTutorialMd("## T\n- item **um**\n  continua\n  > **Importante:** cuida\n  > do resto\n- dois\n");
    expect(t.blocos).toEqual([
      { tipo: "lista", itens: [[{ texto: "item " }, { texto: "um", negrito: true }, { texto: " continua" }]] },
      { tipo: "importante", trechos: [{ texto: "Importante:", negrito: true }, { texto: " cuida do resto" }] },
      { tipo: "lista", itens: [[{ texto: "dois" }]] },
    ]);
  });

  test("lista numerada guarda o número de início; subitem recuado vira lista aninhada", () => {
    const [t] = lerTutorialMd("## T\n1. um\n2. dois:\n   - a;\n   - b.\n3. três\n");
    expect(t.blocos).toEqual([
      { tipo: "lista", ordenada: true, inicio: 1, itens: [[{ texto: "um" }], [{ texto: "dois:" }]] },
      { tipo: "lista", aninhada: true, itens: [[{ texto: "a;" }], [{ texto: "b." }]] },
      { tipo: "lista", ordenada: true, inicio: 3, itens: [[{ texto: "três" }]] },
    ]);
  });

  test("itálico com um asterisco; nada antes do primeiro ## entra", () => {
    const temas = lerTutorialMd("# Título\n> nota do arquivo\n## T\nex.: *Live @ VMA* e **b**\n");
    expect(temas).toHaveLength(1);
    expect(temas[0].blocos).toEqual([
      { tipo: "p", trechos: [{ texto: "ex.: " }, { texto: "Live @ VMA", italico: true }, { texto: " e " }, { texto: "b", negrito: true }] },
    ]);
  });
});

describe("tutorial: atalhos e imagens", () => {
  test("um atalho e uma imagem por tema", () => {
    expect(ATALHOS_TUTORIAL.beta).toHaveLength(13);
    expect(IMAGENS_TUTORIAL.beta).toHaveLength(13);
    expect(IMAGENS_TUTORIAL.anterior).toHaveLength(7);
  });

  test("atalhos do protótipo (TUTMAP), na ordem dos temas; versão anterior sem botões", () => {
    expect(ATALHOS_TUTORIAL.beta.map((a) => a?.rotulo)).toEqual([
      "Abrir o Início", "Abrir Meu Império", "Abrir Meus artistas", "Abrir um artista", "Abrir o Criar",
      "Abrir Meus lançamentos", "Abrir o Catálogo", "Abrir um lançamento", "Abrir os Charts", "Abrir o Social",
      "Abrir Premiações", "Abrir Meu Império", "Abrir o Beta test",
    ]);
    expect(ATALHOS_TUTORIAL.beta.map((a) => a?.destino)).toEqual([
      { to: "/" }, { to: "/perfil" }, { to: "/perfil" }, { to: "/artistas", search: { filter: "mine" } },
      { evento: EVENTO_ABRIR_CRIAR }, { to: "/empire-play/gestao", search: { acao: "editar" } }, { to: "/empire-play" },
      { to: "/empire-play/forum" }, { to: "/charts" }, { to: "/social" }, { to: "/", search: { aba: "premiacoes" } },
      { to: "/perfil" }, { evento: EVENTO_ABRIR_FOLHA_BETA },
    ]);
    expect(ATALHOS_TUTORIAL.anterior.every((a) => a === null)).toBe(true);
    expect(ATALHOS_TUTORIAL.anterior).toHaveLength(7);
  });

  test("imagens na ordem dos temas, cada uma em public/tutorial", () => {
    expect(IMAGENS_TUTORIAL.beta).toEqual(["inicio", "imperio", "imperio", "artista", "criar", "editar", "catalogo", "lanc-album", "charts", "social", "premiacoes", "imperio", "beta"].map((n) => `/tutorial/beta/${n}.webp`));
    expect(IMAGENS_TUTORIAL.anterior).toEqual(["org", "perfil", "perfil", "artistas", "gestao", "gestao", "forum"].map((n) => `/tutorial/anterior/${n}.webp`));
  });

  test("eventos com os nomes combinados", () => {
    expect(EVENTO_ABRIR_CRIAR).toBe("empire:abrir-criar");
    expect(EVENTO_ABRIR_FOLHA_BETA).toBe("empire:abrir-folha-beta");
  });
});

describe("tutorial: texto do Beta (P4)", () => {
  test("o texto do Beta não fala de telas que o Beta ainda não tem nem de Telegram", () => {
    const md = readFileSync("docs/tutorial/tutorial-beta-test.md", "utf8");
    expect(md).not.toMatch(/Telegram|Catálogo › Buscar|Repostar/);
  });
  test("a busca é a lupa do topo", () => {
    const md = readFileSync("docs/tutorial/tutorial-beta-test.md", "utf8");
    expect(md).toContain("a lupa no topo (no computador, o campo aberto no topo)");
  });
  test("a versão anterior também não fala de Telegram", () => {
    expect(readFileSync("docs/tutorial/tutorial-versao-anterior.md", "utf8")).not.toMatch(/Telegram/);
  });
});

describe("tutorial: estado na entrada do histórico", () => {
  test("guarda sem apagar as chaves do roteador e das camadas", () => {
    const antes = { __TSR_index: 4, __TSR_key: "k", key: "k", __overlays: ["x"] };
    const st = comEstadoTutorial(antes, { versao: "anterior", abertos: [2, 5], rolagem: 300 });
    expect(st).toMatchObject(antes);
    expect(lerEstadoTutorial(st)).toEqual({ versao: "anterior", abertos: [2, 5], rolagem: 300 });
  });
  test("sem estado ou fora do formato: null", () => {
    expect(lerEstadoTutorial(null)).toBeNull();
    expect(lerEstadoTutorial({ __TSR_index: 1 })).toBeNull();
    expect(lerEstadoTutorial({ [CHAVE_ESTADO_TUTORIAL]: { versao: "x", abertos: [] } })).toBeNull();
    expect(lerEstadoTutorial({ [CHAVE_ESTADO_TUTORIAL]: { versao: "beta", abertos: [-1] } })).toBeNull();
  });
  test("tudo fechado vale; rolagem inválida vira 0", () => {
    expect(lerEstadoTutorial({ [CHAVE_ESTADO_TUTORIAL]: { versao: "beta", abertos: [], rolagem: "x" } })).toEqual({ versao: "beta", abertos: [], rolagem: 0 });
    expect(ESTADO_TUTORIAL_INICIAL).toEqual({ versao: "beta", abertos: [0], rolagem: 0 });
  });
});
