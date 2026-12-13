// A escolha do tema (fase 5, Task 2): lógica pura, a prova de storage quebrado.
import { beforeEach, describe, expect, test } from "bun:test";
import { CHAVE_TEMA, CHAVE_TEMA_ATIVO, classesDoTema, salvarTema, sincronizarTemaAtivo, temaEfetivo, temaSalvo } from "../src/lib/tema";
import { bloco, contraste, efetivoClaro, efetivoEscuro, normalizar, sobre } from "./tema-css";

function storageFalso() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
  };
}
const g = globalThis as any;
beforeEach(() => {
  g.localStorage = storageFalso();
});

describe("tema", () => {
  test("sem nada salvo: escuro", () => expect(temaSalvo()).toBe("escuro"));
  test("valor torto cai em escuro", () => {
    localStorage.setItem(CHAVE_TEMA, "roxo");
    expect(temaSalvo()).toBe("escuro");
  });
  test("salva e sobrevive", () => {
    salvarTema("claro");
    expect(temaSalvo()).toBe("claro");
  });
  test("REVIEW FOCUS 3: storage que explode não derruba a tela", () => {
    const boom = () => {
      throw new Error("negado");
    };
    g.localStorage = { getItem: boom, setItem: boom, removeItem: boom };
    expect(temaSalvo()).toBe("escuro");
    expect(() => salvarTema("claro")).not.toThrow();
    expect(() => sincronizarTemaAtivo("claro")).not.toThrow();
    expect(() => sincronizarTemaAtivo("escuro")).not.toThrow();
  });
  test("sem localStorage nenhum (modo privado/SSR): escuro e sem erro", () => {
    delete g.localStorage;
    expect(temaSalvo()).toBe("escuro");
    expect(() => salvarTema("claro")).not.toThrow();
    expect(() => sincronizarTemaAtivo("claro")).not.toThrow();
  });
  test("fora do Beta o claro não vale, mesmo escolhido", () => {
    expect(temaEfetivo("claro", false)).toBe("escuro");
    expect(temaEfetivo("claro", true)).toBe("claro");
    expect(temaEfetivo("escuro", true)).toBe("escuro");
  });
  test("a chave que o script lê só existe quando o claro vale agora", () => {
    sincronizarTemaAtivo("claro");
    expect(localStorage.getItem(CHAVE_TEMA_ATIVO)).toBe("claro");
    sincronizarTemaAtivo("escuro");
    expect(localStorage.getItem(CHAVE_TEMA_ATIVO)).toBeNull();
  });
  test("a escolha e a chave ativa são chaves diferentes (trocar de versão não perde a escolha)", () => {
    expect(CHAVE_TEMA).toBe("empire_tema");
    expect(CHAVE_TEMA_ATIVO).toBe("empire_tema_ativo");
    salvarTema("claro");
    sincronizarTemaAtivo("escuro");
    expect(temaSalvo()).toBe("claro");
  });
  test("classesDoTema troca dark por tema-claro e volta", () => {
    expect(classesDoTema("claro")).toEqual({ poe: ["tema-claro"], tira: ["dark"] });
    expect(classesDoTema("escuro")).toEqual({ poe: ["dark"], tira: ["tema-claro"] });
  });
});

// CATRACAS achadas à mão em 13/12 e viradas em teste (regra 2 do CLAUDE.md).
//
// O defeito: o tema que o app mostra é :root sobrescrito por .dark (32 tokens do shadcn).
// No claro a classe `dark` sai, então quem não estiver no .tema-claro cai no valor LEGADO
// do :root — um valor que ninguém desenhou para fundo claro. Foi assim que --primary,
// com 393 usos de text-primary, ficava no verde do :root a 1,71:1 sobre o fundo claro.
describe("o claro cobre tudo o que o escuro sobrescreve", () => {
  // Tokens que o .dark sobrescreve e o .tema-claro NÃO precisa sobrescrever, com o motivo.
  // Só vale o motivo "o :root já é o valor claro": é o padrão do shadcn, que guarda a paleta
  // clara no :root e escurece no .dark.
  const ROOT_JA_E_CLARO: Record<string, string> = {
    "--chart-1": "paleta clara de gráfico do shadcn mora no :root",
    "--chart-2": "paleta clara de gráfico do shadcn mora no :root",
    "--chart-3": "paleta clara de gráfico do shadcn mora no :root",
    "--chart-4": "paleta clara de gráfico do shadcn mora no :root",
    "--chart-5": "paleta clara de gráfico do shadcn mora no :root",
    "--sidebar": "paleta clara da barra lateral do shadcn mora no :root",
    "--sidebar-foreground": "paleta clara da barra lateral do shadcn mora no :root",
    "--sidebar-primary": "paleta clara da barra lateral do shadcn mora no :root",
    "--sidebar-primary-foreground": "paleta clara da barra lateral do shadcn mora no :root",
    "--sidebar-accent": "paleta clara da barra lateral do shadcn mora no :root",
    "--sidebar-accent-foreground": "paleta clara da barra lateral do shadcn mora no :root",
    "--sidebar-border": "paleta clara da barra lateral do shadcn mora no :root",
    "--sidebar-ring": "paleta clara da barra lateral do shadcn mora no :root",
  };

  test("todo token que o .dark sobrescreve tem valor no claro, ou motivo escrito", () => {
    const naDark = Object.keys(bloco(".dark"));
    const noClaro = bloco(".tema-claro");
    const semResposta = naDark.filter((k) => !(k in noClaro) && !(k in ROOT_JA_E_CLARO));
    expect(semResposta).toEqual([]);
  });

  test("a lista de motivos não guarda token que o .dark deixou de sobrescrever", () => {
    const naDark = bloco(".dark");
    expect(Object.keys(ROOT_JA_E_CLARO).filter((k) => !(k in naDark))).toEqual([]);
  });
});

// A catraca que PEGA o defeito, não só a contabilidade: mede o contraste com o valor
// EFETIVO do claro (:root sobrescrito por .tema-claro), que é o que o olho vê.
describe("contraste dos tokens do shadcn no claro, pelo valor efetivo", () => {
  const FUNDOS = ["--background", "--card", "--surface", "--surface-2"] as const;

  // token de texto -> mínimo exigido (AA de texto)
  const TEXTO: Array<[string, number]> = [
    ["--foreground", 4.5],
    ["--card-foreground", 4.5],
    ["--popover-foreground", 4.5],
    ["--muted-foreground", 4.5],
    ["--secondary-foreground", 4.5],
    ["--primary", 4.5],
    ["--accent-foreground", 4.5],
    ["--destructive", 4.5],
    ["--texto-secundario", 4.5],
  ];

  for (const [token, minimo] of TEXTO) {
    test(`${token} passa ${minimo}:1 em todo fundo claro`, () => {
      const cl = efetivoClaro();
      const cor = cl[token];
      expect(cor, `${token} não existe no claro`).toBeDefined();
      for (const f of FUNDOS) {
        const fundo = cl[f];
        if (!fundo) continue;
        const c = contraste(sobre(cor!, fundo), fundo);
        expect(c, `${token} sobre ${f}: ${c.toFixed(2)}:1`).toBeGreaterThanOrEqual(minimo);
      }
    });
  }

  test("par de fundo sólido: o texto por cima lê sobre ele", () => {
    const cl = efetivoClaro();
    for (const [fundo, texto] of [
      ["--primary", "--primary-foreground"],
      ["--secondary", "--secondary-foreground"],
      ["--accent", "--accent-foreground"],
      ["--destructive", "--destructive-foreground"],
      ["--card", "--card-foreground"],
      ["--popover", "--popover-foreground"],
    ] as const) {
      if (!cl[fundo] || !cl[texto]) continue;
      const c = contraste(sobre(cl[texto]!, cl[fundo]!), cl[fundo]!);
      expect(c, `${texto} sobre ${fundo}: ${c.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
    }
  });

  test("o escuro de hoje não é o :root puro (é o que escondeu o defeito)", () => {
    expect(efetivoEscuro()["--primary"]).not.toBe(bloco(":root")["--primary"]);
  });

  test("todo token do .dark tem valor efetivo no claro que dá para medir", () => {
    const cl = efetivoClaro();
    for (const k of Object.keys(bloco(".dark"))) {
      if (!cl[k] || /gradient|shadow/.test(k)) continue;
      expect(() => normalizar(cl[k]!), `${k} = ${cl[k]}`).not.toThrow();
    }
  });
});

// Mesmo defeito, outro bloco: .peca-visual-beta fixa uma paleta escura em hex e não é por
// tema, então no claro a peça do Beta ficava escura dentro de um app claro.
describe("as peças do Beta também viram claras", () => {
  // Tokens da peça que ficam IGUAIS nos dois temas, com o motivo.
  const IGUAIS_NOS_DOIS: Record<string, string> = {
    "--peca-beta-escuro-60": "véu por cima de foto/vídeo: a foto não muda de cor com o tema",
    "--peca-beta-escuro-70": "véu por cima de foto/vídeo: a foto não muda de cor com o tema",
    "--peca-beta-escuro-90": "véu por cima de foto/vídeo: a foto não muda de cor com o tema",
    "--peca-beta-preto": "véu por cima de foto/vídeo: a foto não muda de cor com o tema",
    "--peca-beta-selo-verde": "selo de estado: fundo sólido com texto próprio",
    "--peca-beta-selo-ambar": "selo de estado: fundo sólido com texto próprio",
    "--peca-beta-selo-rosa": "selo de estado: fundo sólido com texto próprio",
  };

  const naPeca = () => bloco(".peca-visual-beta");
  const naPecaClara = () => bloco(".tema-claro .peca-visual-beta,\n.tema-claro.peca-visual-beta");

  test("todo token que a peça redefine tem valor claro, ou motivo escrito", () => {
    const claro = naPecaClara();
    const semResposta = Object.keys(naPeca()).filter((k) => !(k in claro) && !(k in IGUAIS_NOS_DOIS));
    expect(semResposta).toEqual([]);
  });

  test("a lista de iguais não guarda token que a peça deixou de redefinir", () => {
    const peca = naPeca();
    expect(Object.keys(IGUAIS_NOS_DOIS).filter((k) => !(k in peca))).toEqual([]);
  });

  test("o texto da peça lê sobre o fundo da peça, nos dois temas", () => {
    for (const [nome, vals] of [
      ["escuro", naPeca()],
      ["claro", { ...naPeca(), ...naPecaClara() }],
    ] as const) {
      for (const [fundo, texto] of [
        ["--background", "--peca-beta-texto"],
        ["--card", "--peca-beta-texto"],
        ["--card", "--peca-beta-texto-suave"],
        ["--card", "--card-foreground"],
        ["--primary", "--primary-foreground"],
      ] as const) {
        const c = contraste(sobre(vals[texto]!, vals[fundo]!), vals[fundo]!);
        expect(c, `${nome}: ${texto} sobre ${fundo} = ${c.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

// --- Borda de controle (WCAG 1.4.11) -----------------------------------------------------------
// `--linha` é a hairline decorativa: no claro mede 1,3:1 de propósito e a norma a isenta (filete que
// só separa não identifica componente). O contorno que mostra ONDE TOCAR (botão, campo, aba, item de
// folha, cartão clicável) usa `--linha-controle`, que precisa de 3:1 contra as superfícies do claro —
// e, no escuro, do MESMO valor de `--linha`, para o pixel do escuro não mudar.
describe("borda de controle no claro chega a 3:1 e não mexe no escuro", () => {
  const claro = efetivoClaro();
  const escuro = efetivoEscuro();

  test("no escuro --linha-controle vale exatamente o mesmo que --linha", () => {
    expect(normalizar(escuro["--linha-controle"]!)).toEqual(normalizar(escuro["--linha"]!));
  });

  for (const fundo of ["--folha", "--superficie-1", "--superficie-2"] as const) {
    test(`no claro --linha-controle tem 3:1 sobre ${fundo}`, () => {
      const base = claro[fundo]!;
      const cr = contraste(sobre(claro["--linha-controle"]!, base), base);
      expect(cr).toBeGreaterThanOrEqual(3);
    });
  }

  test("a hairline --linha segue sendo mais leve que a de controle (não são a mesma cor no claro)", () => {
    const base = claro["--folha"]!;
    const leve = contraste(sobre(claro["--linha"]!, base), base);
    const forte = contraste(sobre(claro["--linha-controle"]!, base), base);
    expect(forte).toBeGreaterThan(leve);
  });

  test("--linha-controle está registrada em @theme inline", () => {
    expect(bloco("@theme inline")["--color-linha-controle"]).toBe("var(--linha-controle)");
  });
});

// --- Catracas genéricas: valem para QUALQUER token novo, sem lista para manter ----------------
// Fase 5: cada lote da varredura do claro minta tokens novos. Em vez de listar um por um (lista
// que ninguém atualiza), a regra vira conta: quem se chama "sobre-midia" tem de valer o MESMO nos
// dois temas (a foto não muda de cor quando o tema muda) e quem se chama "*-controle" tem de
// chegar aos 3:1 que a WCAG 1.4.11 pede do contorno que mostra onde tocar.
describe("catracas genéricas dos tokens de tema", () => {
  const claro = efetivoClaro();
  const escuro = efetivoEscuro();

  const sobreMidia = Object.keys(escuro).filter((k) => k.includes("sobre-midia"));
  test("existe token de sobre-mídia para conferir", () => {
    expect(sobreMidia.length).toBeGreaterThan(0);
  });
  for (const k of sobreMidia) {
    test(`${k} vale o mesmo nos dois temas (a foto não muda de cor com o tema)`, () => {
      expect(claro[k]).toBeDefined();
      expect(normalizar(claro[k]!)).toEqual(normalizar(escuro[k]!));
    });
  }

  const controles = Object.keys(claro).filter((k) => /-controle(-\d+)?$/.test(k));
  test("existe token de borda de controle para conferir", () => {
    expect(controles.length).toBeGreaterThan(0);
  });
  for (const k of controles) {
    test(`${k} tem 3:1 no claro sobre --folha e sobre --superficie-1`, () => {
      for (const fundo of ["--folha", "--superficie-1"] as const) {
        const base = claro[fundo]!;
        expect(contraste(sobre(claro[k]!, base), base)).toBeGreaterThanOrEqual(3);
      }
    });
  }

  test("todo token do escuro tem valor no claro (nenhum cai no legado sem querer)", () => {
    const faltando = Object.keys(escuro).filter((k) => claro[k] === undefined);
    expect(faltando).toEqual([]);
  });
});
