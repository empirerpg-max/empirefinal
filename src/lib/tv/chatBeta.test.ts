import { describe, expect, test } from "bun:test";
import {
  citacaoDe,
  contarNovas,
  montarItensChat,
  papelDaMensagem,
  rotuloSeparador,
  type MensagemChat,
} from "./chatBeta";

const agora = new Date(2026, 11, 3, 21, 0); // 03/12/2026 21:00 (hora local)
const em = (d: number, h: number, min: number) => new Date(2026, 11, d, h, min).getTime();
let n = 0;
const msg = (ts: number, extra: Partial<MensagemChat> = {}): MensagemChat => ({
  id: `m${++n}`,
  user: "Fã",
  userId: "u1",
  text: "oi",
  ts,
  ...extra,
});

describe("papelDaMensagem (cor do nome no chat)", () => {
  const ctx = { admins: new Set(["adm"]), artistas: new Set(["art"]) };
  test("admin → equipe", () => expect(papelDaMensagem({ user_id: "adm" }, ctx)).toBe("equipe"));
  test("artista → artista", () => expect(papelDaMensagem({ user_id: "art" }, ctx)).toBe("artista"));
  test("empire-tv → sistema", () =>
    expect(papelDaMensagem({ user_id: "empire-tv" }, ctx)).toBe("sistema"));
  test("resto (e sem id) → fã", () => {
    expect(papelDaMensagem({ user_id: "u9" }, ctx)).toBe("fa");
    expect(papelDaMensagem({ user_id: null }, ctx)).toBe("fa");
  });
  test("admin que também é artista conta como equipe", () => {
    expect(
      papelDaMensagem({ user_id: "x" }, { admins: new Set(["x"]), artistas: new Set(["x"]) }),
    ).toBe("equipe");
  });
});

describe("rotuloSeparador", () => {
  test("hoje, ontem e outro dia", () => {
    expect(rotuloSeparador(em(3, 20, 2), agora)).toBe("Hoje · 20:02");
    expect(rotuloSeparador(em(2, 23, 10), agora)).toBe("Ontem · 23:10");
    expect(rotuloSeparador(em(1, 9, 5), agora)).toBe("01/12 · 09:05");
  });
});

describe("montarItensChat", () => {
  const seps = (itens: ReturnType<typeof montarItensChat>) =>
    itens
      .filter((i) => i.tipo === "separador")
      .map((i) => (i.tipo === "separador" ? i.rotulo : ""));

  test("separador no começo e só com intervalo ≥ 15 min", () => {
    const itens = montarItensChat(
      [
        msg(em(3, 20, 0)),
        msg(em(3, 20, 14)),
        msg(em(3, 20, 28)),
        msg(em(3, 20, 43)),
        msg(em(3, 20, 44)),
      ],
      agora,
    );
    // 20:00 (começo); 20:14 (−14 min) não; 20:28 (−14) não; 20:43 (−15) sim; 20:44 não.
    expect(seps(itens)).toEqual(["Hoje · 20:00", "Hoje · 20:43"]);
    expect(itens.map((i) => i.tipo)).toEqual([
      "separador",
      "msg",
      "msg",
      "msg",
      "separador",
      "msg",
      "msg",
    ]);
  });

  test("troca de dia põe separador mesmo com intervalo curto", () => {
    const itens = montarItensChat([msg(em(2, 23, 58)), msg(em(3, 0, 2))], agora);
    expect(seps(itens)).toEqual(["Ontem · 23:58", "Hoje · 00:02"]);
  });

  test("lista vazia → nada", () => {
    expect(montarItensChat([], agora)).toEqual([]);
  });

  test("chegada ao Red Carpet vira pílula com nome, post e programa", () => {
    const m = msg(em(3, 20, 0), {
      user: "Íris Sol",
      userId: undefined,
      text: "RC_ARRIVAL::post9::Íris Sol::Red Carpet do VMA",
    });
    const itens = montarItensChat([m], agora);
    expect(itens[1]).toMatchObject({
      tipo: "redcarpet",
      nome: "Íris Sol",
      id: "post9",
      programa: "Red Carpet do VMA",
      chave: m.id,
    });
  });

  test("citação montada de reply_to (objeto, JSON em texto, GIF)", () => {
    const a = msg(em(3, 20, 0), {
      reply_to: { id: "m0", user: "Lumi Ray", text: "alguém sabe a ordem?" },
    });
    const b = msg(em(3, 20, 1), {
      reply_to: JSON.stringify({ id: "m0", user: "Oruã", text: "GIF::https://x/y.gif" }) as never,
    });
    const c = msg(em(3, 20, 2));
    const [, ia, ib, ic] = montarItensChat([a, b, c], agora);
    expect(ia).toMatchObject({
      tipo: "msg",
      citacao: { nome: "Lumi Ray", texto: "alguém sabe a ordem?", id: "m0" },
    });
    expect(ib).toMatchObject({ tipo: "msg", citacao: { nome: "Oruã", texto: "GIF/figurinha" } });
    expect(ic).toMatchObject({ tipo: "msg", citacao: null });
  });

  test("aviso de enquete de outra pessoa (não do empire-tv) some; filtro opcional esconde", () => {
    const falso = msg(em(3, 20, 0), { text: "ENQ::e1", userId: "u5" });
    const certo = msg(em(3, 20, 1), { text: "ENQ::e1", userId: "empire-tv" });
    const oculto = msg(em(3, 20, 2), { text: "ENQRES::e9", userId: "empire-tv" });
    const itens = montarItensChat([falso, certo, oculto], agora, (m) => m.id !== oculto.id);
    expect(
      itens.filter((i) => i.tipo === "msg").map((i) => (i.tipo === "msg" ? i.msg.id : "")),
    ).toEqual([certo.id]);
  });
});

describe("citacaoDe", () => {
  test("inválida ou vazia → null", () => {
    expect(citacaoDe(null)).toBeNull();
    expect(citacaoDe(undefined)).toBeNull();
    expect(citacaoDe("{quebrado" as never)).toBeNull();
    expect(citacaoDe({ id: "1", user: "", text: "" })).toBeNull();
  });
});

describe("contarNovas", () => {
  test("no fim → 0", () => expect(contarNovas(10, 13, true)).toBe(0));
  test("longe do fim → as que chegaram", () => expect(contarNovas(10, 13, false)).toBe(3));
  test("nunca negativo", () => expect(contarNovas(13, 10, false)).toBe(0));
});
