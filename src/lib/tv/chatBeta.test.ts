import { describe, expect, test } from "bun:test";
import {
  citacaoDe,
  ehAvisoDoBot,
  idDoAviso,
  juntarHistorico,
  mensagemDoBanco,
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
  const ctx = { admins: new Set(["adm"]) };
  test("admin → equipe", () => expect(papelDaMensagem({ user_id: "adm" }, ctx)).toBe("equipe"));
  test("empire-tv → sistema", () =>
    expect(papelDaMensagem({ user_id: "empire-tv" }, ctx)).toBe("sistema"));
  test("resto (e sem id) → usuário; não existe papel artista", () => {
    expect(papelDaMensagem({ user_id: "u9" }, ctx)).toBe("usuario");
    expect(papelDaMensagem({ user_id: null }, ctx)).toBe("usuario");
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

describe("avisos do bot (ehAvisoDoBot / idDoAviso)", () => {
  // Linha como o servidor grava (tvController avisarNoChat: user_name "Empire TV", user_id
  // "empire-tv", sem foto nem resposta) e como o Supabase devolve (id/created_at do banco).
  const linhaReal = {
    id: "5f0c6c1e-1111-4222-8333-444455556666",
    programa_id: "sala-empire-tv",
    user_name: "Empire TV",
    user_id: "empire-tv",
    user_photo: null,
    text: "ENQ::enq_1764800000000_ab12",
    reply_to: null,
    created_at: "2026-12-03T23:10:00.000Z",
  };
  test("linha real do servidor vira aviso do bot com o id da enquete", () => {
    const m = mensagemDoBanco(linhaReal);
    expect(ehAvisoDoBot(m)).toBe(true);
    expect(idDoAviso(m)).toBe("enq_1764800000000_ab12");
    expect(m.user).toBe("Empire TV");
  });
  test("ENQRES:: também; espaço em volta do id sai", () => {
    expect(idDoAviso({ text: "ENQRES:: e9 " })).toBe("e9");
    expect(ehAvisoDoBot({ text: "ENQRES::e9", userId: "empire-tv" })).toBe(true);
  });
  test("mesmo texto de outra pessoa ou sem prefixo não é aviso do bot", () => {
    expect(ehAvisoDoBot({ text: "ENQ::e1", userId: "u5" })).toBe(false);
    expect(ehAvisoDoBot({ text: "oi", userId: "empire-tv" })).toBe(false);
  });
});

describe("juntarHistorico (volta do 2º plano)", () => {
  const m = (id: string, ts: number, extra: Partial<MensagemChat> = {}): MensagemChat => ({
    id,
    user: "Fã",
    userId: "u1",
    text: id,
    ts,
    ...extra,
  });
  const minha = (x: MensagemChat) => x.userId === "eu";
  const antiga = m("a0", 1); // de uma página antiga carregada
  const vista = m("a1", 10);
  const pendente = m("tmp-1", 30, { pending: true, userId: "eu" });

  test("longe do fim: junta por id, mantém antigas e pendentes e conta as novas de outros", () => {
    const recebidas = [vista, m("n1", 20), m("n2", 21, { userId: "eu" }), m("n3", 22)];
    const r = juntarHistorico([antiga, vista, pendente], recebidas, false, minha);
    expect(r.lista.map((x) => x.id)).toEqual(["a0", "a1", "n1", "n2", "n3", "tmp-1"]);
    expect(r.novasDeOutros).toBe(2);
  });
  test("longe do fim e nada novo: mesma lista (mesmo objeto)", () => {
    const atual = [antiga, vista];
    expect(juntarHistorico(atual, [vista], false, minha).lista).toBe(atual);
  });
  test("longe do fim e nada em comum (mais de 150 com a aba escondida): troca em vez de deixar buraco", () => {
    const recebidas = [m("z1", 100), m("z2", 101, { userId: "eu" }), m("z3", 102)];
    const r = juntarHistorico([antiga, vista, pendente], recebidas, false, minha);
    expect(r.trocou).toBe(true);
    expect(r.lista.map((x) => x.id)).toEqual(["z1", "z2", "z3", "tmp-1"]);
    expect(r.novasDeOutros).toBe(2);
  });
  test("no fim: troca pelas recebidas e mantém só as pendentes", () => {
    const r = juntarHistorico([antiga, vista, pendente], [vista, m("n1", 20)], true, minha);
    expect(r.lista.map((x) => x.id)).toEqual(["a1", "n1", "tmp-1"]);
    expect(r.novasDeOutros).toBe(0);
  });
});
