import { describe, expect, test } from "bun:test";
import {
  contarNovas,
  envolverSelecao,
  estabilizarReacoes,
  layoutSala,
  tecladoAbertoSala,
  FOLGA_TECLADO_SALA,
  LARGURA_COLUNA_SALA,
  LARGURA_COLUNA_SEMPRE_SALA,
  ALTURA_MIN_COLUNA_SALA,
  montarItensChat,
  papelDaMensagem,
  rotuloSeparador,
  type MensagemChat,
} from "./chatBeta";

// Horários locais (o rótulo usa a hora do aparelho).
const em = (dia: number, h: number, min: number) => new Date(2026, 11, dia, h, min).getTime();
const AGORA = new Date(2026, 11, 3, 22, 0);
let n = 0;
const msg = (ts: number, extra: Partial<MensagemChat> = {}): MensagemChat => ({
  id: `m${++n}`,
  user: "Bia",
  user_id: "u1",
  text: "oi",
  ts,
  color: "text-rose-400",
  ...extra,
});
const separadores = (itens: ReturnType<typeof montarItensChat>) =>
  itens.filter((i) => i.tipo === "separador").map((i) => (i.tipo === "separador" ? i.rotulo : ""));

describe("montarItensChat — separador de horário", () => {
  test("abre a lista com o horário da primeira mensagem", () => {
    const itens = montarItensChat([msg(em(3, 20, 0))], AGORA);
    expect(itens[0]).toMatchObject({ tipo: "separador", rotulo: "Hoje · 20:00" });
    expect(itens[1].tipo).toBe("msg");
  });

  test("intervalo menor que 15 min não separa", () => {
    const itens = montarItensChat(
      [msg(em(3, 20, 0)), msg(em(3, 20, 14)), msg(em(3, 20, 28))],
      AGORA,
    );
    expect(separadores(itens)).toEqual(["Hoje · 20:00"]);
  });

  test("intervalo de 15 min ou mais separa (exatamente 15 conta)", () => {
    const itens = montarItensChat(
      [msg(em(3, 20, 0)), msg(em(3, 20, 15)), msg(em(3, 21, 2))],
      AGORA,
    );
    expect(separadores(itens)).toEqual(["Hoje · 20:00", "Hoje · 20:15", "Hoje · 21:02"]);
  });

  test("troca de dia separa mesmo com intervalo curto", () => {
    const itens = montarItensChat([msg(em(2, 23, 58)), msg(em(3, 0, 3))], AGORA);
    expect(separadores(itens)).toEqual(["Ontem · 23:58", "Hoje · 00:03"]);
  });

  test("dia mais antigo leva a data", () => {
    expect(rotuloSeparador(new Date(2026, 10, 28, 9, 5).getTime(), AGORA)).toBe("28/11 · 09:05");
  });
});

describe("montarItensChat — tipos de item", () => {
  test("citação montada de reply_to (GIF vira 'GIF/figurinha')", () => {
    const [, a, b] = montarItensChat(
      [
        msg(em(3, 20, 0), {
          reply_to: { id: "x1", user: "Lumi Ray", text: "alguém sabe a ordem?" },
        }),
        msg(em(3, 20, 1), { reply_to: { id: "x2", user: "Kai", text: "VIDGIF::/gif/1.mp4" } }),
      ],
      AGORA,
    );
    expect(a).toMatchObject({
      tipo: "msg",
      citacao: { id: "x1", nome: "Lumi Ray", texto: "alguém sabe a ordem?" },
    });
    expect(b).toMatchObject({
      tipo: "msg",
      citacao: { id: "x2", nome: "Kai", texto: "GIF/figurinha" },
    });
  });

  test("sem reply_to a citação é null", () => {
    const [, a] = montarItensChat([msg(em(3, 20, 0))], AGORA);
    expect(a).toMatchObject({ tipo: "msg", citacao: null });
  });

  test("chegada ao Red Carpet vira pílula com post e programa", () => {
    const m = msg(em(3, 20, 0), {
      user_id: null,
      text: "RC_ARRIVAL::post9::Íris Sol::Red Carpet do VMA",
    });
    const [, rc] = montarItensChat([m], AGORA);
    expect(rc).toEqual({
      tipo: "redcarpet",
      nome: "Íris Sol",
      id: "post9",
      programa: "Red Carpet do VMA",
      chave: m.id,
    });
  });

  test("aviso de enquete só do bot empire-tv; de outra pessoa some", () => {
    const itens = montarItensChat(
      [
        msg(em(3, 20, 0), { user_id: "empire-tv", text: "ENQ::e1" }),
        msg(em(3, 20, 1), { user_id: "empire-tv", text: "ENQRES::e1" }),
        msg(em(3, 20, 2), { user_id: "u7", text: "ENQ::e1" }),
      ],
      AGORA,
    );
    expect(itens.slice(1)).toEqual([
      { tipo: "enquete", enqueteId: "e1", fechou: false, chave: itens[1].chave },
      { tipo: "enquete", enqueteId: "e1", fechou: true, chave: itens[2].chave },
    ]);
  });

  test("chaves estáveis: a mesma mensagem tem a mesma chave depois de chegar outra", () => {
    const a = msg(em(3, 20, 0));
    const b = msg(em(3, 20, 40));
    const antes = montarItensChat([a], AGORA).map((i) => i.chave);
    const depois = montarItensChat([a, b], AGORA).map((i) => i.chave);
    expect(depois.slice(0, antes.length)).toEqual(antes);
    expect(new Set(depois).size).toBe(depois.length);
  });
});

describe("papelDaMensagem", () => {
  const ctx = { admins: new Set(["adm"]) };
  test("admin → equipe", () => expect(papelDaMensagem({ user_id: "adm" }, ctx)).toBe("equipe"));
  test("empire-tv → sistema", () =>
    expect(papelDaMensagem({ user_id: "empire-tv" }, ctx)).toBe("sistema"));
  test("resto → fã (inclusive sem user_id)", () => {
    expect(papelDaMensagem({ user_id: "u1" }, ctx)).toBe("fa");
    expect(papelDaMensagem({ user_id: null }, ctx)).toBe("fa");
  });
  test("sem papel de artista (decisão do dono): quem não é admin nem o bot é fã", () => {
    expect(papelDaMensagem({ user_id: "art" }, ctx)).toBe("fa");
  });
});

describe("contarNovas", () => {
  test("no fim é sempre 0", () => expect(contarNovas(10, 13, true)).toBe(0));
  test("longe do fim conta as que chegaram", () => expect(contarNovas(10, 13, false)).toBe(3));
  test("nunca negativo", () => expect(contarNovas(13, 10, false)).toBe(0));
});

describe("envolverSelecao (Aa › Negrito / Itálico)", () => {
  test("seleção vazia insere **** com o cursor no meio", () => {
    expect(envolverSelecao("oi ", 3, 3, "**")).toEqual({ texto: "oi ****", ini: 5, fim: 5 });
  });
  test("seleção vazia com a marca do chat de hoje (*) insere ** com o cursor no meio", () => {
    expect(envolverSelecao("ab", 1, 1, "*")).toEqual({ texto: "a**b", ini: 2, fim: 2 });
  });
  test("envolve a seleção e continua selecionando o mesmo texto", () => {
    expect(envolverSelecao("que look lindo", 4, 8, "*")).toEqual({
      texto: "que *look* lindo",
      ini: 5,
      fim: 9,
    });
    expect(envolverSelecao("que look", 4, 8, "_")).toEqual({ texto: "que _look_", ini: 5, fim: 9 });
  });
  test("seleção que já está marcada (marcas por fora) desmarca", () => {
    expect(envolverSelecao("que *look* lindo", 5, 9, "*")).toEqual({
      texto: "que look lindo",
      ini: 4,
      fim: 8,
    });
  });
  test("seleção que inclui as marcas desmarca", () => {
    expect(envolverSelecao("que **look**", 4, 12, "**")).toEqual({
      texto: "que look",
      ini: 4,
      fim: 8,
    });
  });
  test("cursor entre um par vazio desfaz o par", () => {
    expect(envolverSelecao("oi ****", 5, 5, "**")).toEqual({ texto: "oi ", ini: 3, fim: 3 });
  });
  test("início e fim fora de ordem ou fora do texto são ajustados", () => {
    expect(envolverSelecao("look", 4, 0, "_")).toEqual({ texto: "_look_", ini: 1, fim: 5 });
    expect(envolverSelecao("ab", 9, 9, "*")).toEqual({ texto: "ab**", ini: 3, fim: 3 });
  });
});

describe("estabilizarReacoes (chips sem rodar todas as linhas)", () => {
  const r = (emoji: string, total: number, minha = false) => ({ emoji, total, minha });
  test("mensagem sem mudança mantém o MESMO array", () => {
    const a1 = [r("❤️", 3)];
    const ant = { a: a1, b: [r("🔥", 1, true)] };
    const novo = { a: [r("❤️", 3)], b: [r("🔥", 2, true)] };
    const out = estabilizarReacoes(ant, novo);
    expect(out.a).toBe(a1);
    expect(out.b).toEqual([r("🔥", 2, true)]);
    expect(out.b).not.toBe(ant.b);
  });
  test("tirar a última reação some com a mensagem; nada mudou devolve o mesmo objeto", () => {
    const ant = { a: [r("❤️", 1, true)] };
    expect(estabilizarReacoes(ant, {})).toEqual({});
    const igual = { a: [r("❤️", 1, true)] };
    expect(estabilizarReacoes(ant, igual)).toBe(ant);
  });
  test("muda o meu destaque (minha) = array novo", () => {
    const ant = { a: [r("❤️", 1, false)] };
    const out = estabilizarReacoes(ant, { a: [r("❤️", 1, true)] });
    expect(out.a).not.toBe(ant.a);
  });
});

describe("layoutSala (Task 12)", () => {
  test("celular em pé (390×844) → retrato", () => {
    expect(layoutSala({ largura: 390, altura: 844, tecladoPx: 0 })).toBe("retrato");
  });
  test("celular deitado (844×390) → deitado", () => {
    expect(layoutSala({ largura: 844, altura: 390, tecladoPx: 0 })).toBe("deitado");
  });
  test("tablet em pé (768×1024, 820×1180) → retrato, igual ao celular (decisão do dono 04/12)", () => {
    expect(layoutSala({ largura: 768, altura: 1024, tecladoPx: 0 })).toBe("retrato");
    expect(layoutSala({ largura: 820, altura: 1180, tecladoPx: 0 })).toBe("retrato");
  });
  test("tablet deitado (1024×768), tablet grande em pé (1024×1366) e computador (1300×800) → coluna", () => {
    expect(layoutSala({ largura: 1024, altura: 768, tecladoPx: 0 })).toBe("coluna");
    expect(layoutSala({ largura: 1024, altura: 1366, tecladoPx: 0 })).toBe("coluna");
    expect(layoutSala({ largura: 1300, altura: 800, tecladoPx: 0 })).toBe("coluna");
  });
  test("tablet em pé com o teclado aberto continua retrato (768×600 + teclado 424)", () => {
    expect(layoutSala({ largura: 768, altura: 600, tecladoPx: 424 })).toBe("retrato");
    expect(layoutSala({ largura: 820, altura: 700, tecladoPx: 480 })).toBe("retrato");
  });
  test("girar o tablet (768↔1024) troca a forma nos dois sentidos", () => {
    const f = (largura: number, altura: number) => layoutSala({ largura, altura, tecladoPx: 0 });
    expect([f(768, 1024), f(1024, 768), f(768, 1024)]).toEqual(["retrato", "coluna", "retrato"]);
  });
  test("teclado aberto em 390×844 → retrato (a janela encolhida ou não)", () => {
    // iOS: a janela não encolhe; Android: encolhe e o teclado devolve a diferença.
    expect(layoutSala({ largura: 390, altura: 844, tecladoPx: 0 })).toBe("retrato");
    expect(layoutSala({ largura: 390, altura: 508, tecladoPx: 336 })).toBe("retrato");
    // Mesmo sem saber do teclado, 390 de largura nunca é deitado com a janela mais alta que larga.
    expect(layoutSala({ largura: 390, altura: 380, tecladoPx: 464 })).toBe("retrato");
  });
  test("o teclado nunca troca a forma: tablet deitado digitando continua coluna", () => {
    expect(layoutSala({ largura: 1024, altura: 418, tecladoPx: 350 })).toBe("coluna");
    expect(layoutSala({ largura: 844, altura: 150, tecladoPx: 240 })).toBe("deitado");
  });
  test("limites: coluna com 1024 px ou mais, ou 760 px ou mais e mais larga que alta; 500 px de altura (sem o teclado)", () => {
    expect(LARGURA_COLUNA_SALA).toBe(760);
    expect(LARGURA_COLUNA_SEMPRE_SALA).toBe(1024);
    expect(ALTURA_MIN_COLUNA_SALA).toBe(500);
    expect(layoutSala({ largura: 759, altura: 600, tecladoPx: 0 })).toBe("deitado");
    expect(layoutSala({ largura: 760, altura: 759, tecladoPx: 0 })).toBe("coluna");
    expect(layoutSala({ largura: 760, altura: 760, tecladoPx: 0 })).toBe("retrato");
    expect(layoutSala({ largura: 760, altura: 1024, tecladoPx: 0 })).toBe("retrato");
    expect(layoutSala({ largura: 1023, altura: 1366, tecladoPx: 0 })).toBe("retrato");
    expect(layoutSala({ largura: 1024, altura: 1366, tecladoPx: 0 })).toBe("coluna");
    expect(layoutSala({ largura: 932, altura: 430, tecladoPx: 0 })).toBe("deitado");
    expect(layoutSala({ largura: 1300, altura: 499, tecladoPx: 0 })).toBe("deitado");
    expect(layoutSala({ largura: 1300, altura: 500, tecladoPx: 0 })).toBe("coluna");
    expect(layoutSala({ largura: 600, altura: 600, tecladoPx: 0 })).toBe("retrato");
  });
  test("medidas inválidas (0 ou NaN, antes de medir) → retrato", () => {
    expect(layoutSala({ largura: 0, altura: 0, tecladoPx: 0 })).toBe("retrato");
    expect(layoutSala({ largura: Number.NaN, altura: 800, tecladoPx: Number.NaN })).toBe("retrato");
  });
});

describe("tecladoAbertoSala (teclado do iPhone em pé)", () => {
  const base = { layout: "retrato" as const, campoChatComFoco: true, alturaCheia: 844 };
  test("iPhone: janela inteira (844) e área visível 464 com o campo do chat em foco → aberto", () => {
    expect(tecladoAbertoSala({ ...base, alturaVisivel: 464 })).toBe(true);
  });
  test("Android: a janela encolheu (área visível = janela, 508) e a altura cheia é a de antes → aberto", () => {
    expect(tecladoAbertoSala({ ...base, alturaVisivel: 508 })).toBe(true);
  });
  test("sem foco no campo do chat → fechado (ex.: teclado de outra folha, ou depois do OK)", () => {
    expect(tecladoAbertoSala({ ...base, campoChatComFoco: false, alturaVisivel: 464 })).toBe(false);
  });
  test("foco no campo, mas a área visível quase igual à janela (teclado físico, barra do Safari) → fechado", () => {
    expect(tecladoAbertoSala({ ...base, alturaVisivel: 844 - FOLGA_TECLADO_SALA })).toBe(false);
    expect(tecladoAbertoSala({ ...base, alturaVisivel: 800 })).toBe(false);
  });
  test("só no retrato: deitado e coluna nunca escondem nada", () => {
    expect(tecladoAbertoSala({ ...base, layout: "deitado", alturaVisivel: 150 })).toBe(false);
    expect(tecladoAbertoSala({ ...base, layout: "coluna", alturaVisivel: 400 })).toBe(false);
  });
  test("valores inválidos → fechado", () => {
    expect(tecladoAbertoSala({ ...base, alturaVisivel: Number.NaN })).toBe(false);
    expect(tecladoAbertoSala({ ...base, alturaCheia: 0, alturaVisivel: 0 })).toBe(false);
  });
});
