import { describe, expect, test } from "bun:test";
import {
  contarNovas,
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
  const ctx = { admins: new Set(["adm"]), artistas: new Set(["art"]) };
  test("admin → equipe", () => expect(papelDaMensagem({ user_id: "adm" }, ctx)).toBe("equipe"));
  test("artista → artista", () => expect(papelDaMensagem({ user_id: "art" }, ctx)).toBe("artista"));
  test("empire-tv → sistema", () =>
    expect(papelDaMensagem({ user_id: "empire-tv" }, ctx)).toBe("sistema"));
  test("resto → fã (inclusive sem user_id)", () => {
    expect(papelDaMensagem({ user_id: "u1" }, ctx)).toBe("fa");
    expect(papelDaMensagem({ user_id: null }, ctx)).toBe("fa");
  });
  test("admin que também é artista fica equipe", () => {
    expect(
      papelDaMensagem({ user_id: "x" }, { admins: new Set(["x"]), artistas: new Set(["x"]) }),
    ).toBe("equipe");
  });
});

describe("contarNovas", () => {
  test("no fim é sempre 0", () => expect(contarNovas(10, 13, true)).toBe(0));
  test("longe do fim conta as que chegaram", () => expect(contarNovas(10, 13, false)).toBe(3));
  test("nunca negativo", () => expect(contarNovas(13, 10, false)).toBe(0));
});
