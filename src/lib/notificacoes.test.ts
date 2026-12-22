import { describe, expect, test } from "bun:test";
import {
  TIPOS_NOTIFICACAO,
  destinoDaNotificacao,
  desmarcarUma,
  buscarNotificacoes,
  iconeETextoDaNotificacao,
  marcarNotificacaoLida,
  marcarUmaComoLida,
  tipoDaNotificacao,
  type ListaNotificacoes,
  type NotificacaoItem,
  type TipoNotificacao,
} from "./notificacoes";

const base: NotificacaoItem = {
  id: "n1",
  autorNome: "Bia Kalli",
  tipoMedia: "musica",
  tituloMedia: "Ruído Branco",
  topicId: "T9",
  comentario: "Que faixa!",
  data: "há 5 min",
  lida: false,
};

const com = (evento?: TipoNotificacao): NotificacaoItem => ({ ...base, evento });

describe("iconeETextoDaNotificacao", () => {
  test("Fórum (sem evento = comentário no Fórum): ícone do fórum, título e origem", () => {
    const r = iconeETextoDaNotificacao(com(undefined));
    expect(r).toEqual({
      icone: "forum",
      titulo: "Bia Kalli comentou em Ruído Branco",
      origem: "Fórum",
      detalhe: "“Que faixa!”",
    });
    expect(iconeETextoDaNotificacao(com("comentario_forum"))).toEqual(r);
  });

  test("curtida no Social: coração, sem comentário", () => {
    const r = iconeETextoDaNotificacao({ ...com("curtida_social"), comentario: "", tituloMedia: "Meu post" });
    expect(r.icone).toBe("heart");
    expect(r.titulo).toBe("Bia Kalli curtiu sua publicação");
    expect(r.origem).toBe("Social");
    expect(r.detalhe).toBe("Meu post");
  });

  test("comentário no Social: balão, mostra a publicação e o comentário", () => {
    const r = iconeETextoDaNotificacao(com("comentario_social"));
    expect(r.icone).toBe("reply");
    expect(r.titulo).toBe("Bia Kalli comentou sua publicação");
    expect(r.origem).toBe("Social");
    expect(r.detalhe).toBe("Ruído Branco · “Que faixa!”");
  });

  test("reporte do Beta (admin): inseto, usa o nome da tela", () => {
    const r = iconeETextoDaNotificacao({ ...com("reporte_beta"), tituloMedia: "/", comentario: "quebrou" });
    expect(r.icone).toBe("bug");
    expect(r.titulo).toBe("Bia Kalli enviou um reporte do Beta");
    expect(r.origem).toBe("Beta");
    expect(r.detalhe).toBe("Início · “quebrou”");
  });

  test("denúncia na Empire TV (admin): bandeira", () => {
    const r = iconeETextoDaNotificacao({ ...com("denuncia_tv"), tituloMedia: "Mensagem X", comentario: "" });
    expect(r.icone).toBe("flag");
    expect(r.titulo).toBe("Bia Kalli denunciou uma mensagem na Empire TV");
    expect(r.origem).toBe("Empire TV");
    expect(r.detalhe).toBe("Mensagem X");
  });

  test("lembrete da Empire TV: sino, título do programa + texto do aviso (sem aspas)", () => {
    const r = iconeETextoDaNotificacao({ ...com("lembrete_tv"), tituloMedia: "VMA 2026", comentario: "começa em 30 minutos", autorNome: "" });
    expect(r.icone).toBe("bell");
    expect(r.titulo).toBe("VMA 2026 começa em 30 minutos");
    expect(r.origem).toBe("Empire TV");
    expect(r.detalhe).toBe("");
  });

  test("todo tipo existente tem ícone, título e origem; tipo desconhecido cai no Fórum", () => {
    expect(TIPOS_NOTIFICACAO).toEqual(["comentario_forum", "curtida_social", "comentario_social", "repost_social", "reporte_beta", "denuncia_tv", "lembrete_tv"]);
    for (const t of TIPOS_NOTIFICACAO) {
      const r = iconeETextoDaNotificacao(com(t));
      expect(r.icone).toBeTruthy();
      expect(r.titulo.length).toBeGreaterThan(0);
      expect(r.origem.length).toBeGreaterThan(0);
    }
    expect(tipoDaNotificacao({ ...base, evento: "algo_novo" as TipoNotificacao })).toBe("comentario_forum");
  });

  test("ícones diferentes por tipo (nenhum repetido)", () => {
    const icones = TIPOS_NOTIFICACAO.map((t) => iconeETextoDaNotificacao(com(t)).icone);
    expect(new Set(icones).size).toBe(icones.length);
  });
});

describe("destinoDaNotificacao (os mesmos destinos do painel do sino)", () => {
  test("Fórum: aba pelo tipo de mídia + id do tópico", () => {
    expect(destinoDaNotificacao(com(undefined))).toEqual({ to: "/empire-play/forum", search: { tab: "musicas", id: "T9" } });
    expect(destinoDaNotificacao({ ...com("comentario_forum"), tipoMedia: "album" }).search).toEqual({ tab: "albuns", id: "T9" });
    expect(destinoDaNotificacao({ ...com("comentario_forum"), tipoMedia: "music-video" }).search).toEqual({ tab: "videos", id: "T9" });
    expect(destinoDaNotificacao({ ...com("comentario_forum"), tipoMedia: "outro" }).search).toEqual({ tab: "musicas", id: "T9" });
  });
  test("Social: o post", () => {
    expect(destinoDaNotificacao(com("curtida_social"))).toEqual({ to: "/social", search: { postId: "T9" } });
    expect(destinoDaNotificacao(com("comentario_social"))).toEqual({ to: "/social", search: { postId: "T9" } });
  });
  test("reporte do Beta: painel do admin; TV (denúncia e lembrete): sala ao vivo", () => {
    expect(destinoDaNotificacao(com("reporte_beta"))).toEqual({ to: "/beta-admin" });
    expect(destinoDaNotificacao(com("denuncia_tv"))).toEqual({ to: "/tv", search: { sala: "ao-vivo" } });
    expect(destinoDaNotificacao(com("lembrete_tv"))).toEqual({ to: "/tv", search: { sala: "ao-vivo" } });
  });
});

describe("marcarUmaComoLida / desmarcarUma (atualização otimista do que o sino mostra)", () => {
  const lista = (): ListaNotificacoes => ({
    items: [
      { ...base, id: "a", lida: false },
      { ...base, id: "b", lida: false },
      { ...base, id: "c", lida: true },
    ],
    unreadCount: 2,
  });
  test("marca só a tocada e o número cai 1", () => {
    const r = marcarUmaComoLida(lista(), "a");
    expect(r.items.map((n) => n.lida)).toEqual([true, false, true]);
    expect(r.unreadCount).toBe(1);
  });
  test("já lida ou id desconhecido: nada muda", () => {
    expect(marcarUmaComoLida(lista(), "c")).toEqual(lista());
    expect(marcarUmaComoLida(lista(), "zzz")).toEqual(lista());
  });
  test("o número nunca fica negativo", () => {
    const l = lista();
    l.unreadCount = 0;
    expect(marcarUmaComoLida(l, "a").unreadCount).toBe(0);
  });
  test("desfazer (o servidor recusou): volta a não lida e o número sobe 1", () => {
    const r = desmarcarUma(marcarUmaComoLida(lista(), "a"), "a");
    expect(r.items.map((n) => n.lida)).toEqual([false, false, true]);
    expect(r.unreadCount).toBe(2);
  });
});

describe("leitura que chega enquanto o servidor ainda grava a marcação", () => {
  test("não desfaz a notificação marcada na tela; depois de gravar, vale o que o servidor diz", async () => {
    const real = globalThis.fetch;
    let liberar: () => void = () => {};
    const portao = new Promise<void>((r) => (liberar = r));
    const itens = [{ ...base, id: "a", lida: false }, { ...base, id: "b", lida: false }];
    globalThis.fetch = (async (url: any) => {
      if (String(url).includes("marcar-lida")) {
        await portao;
        return new Response(JSON.stringify({ success: true }), { status: 200 });
      }
      return new Response(JSON.stringify({ success: true, data: { items: itens, unreadCount: 2 } }), { status: 200 });
    }) as any;
    try {
      const gravando = marcarNotificacaoLida("42", "a");
      const durante = await buscarNotificacoes("42");
      expect(durante?.items.map((n) => n.lida)).toEqual([true, false]);
      expect(durante?.unreadCount).toBe(1);
      liberar();
      await gravando;
      const depois = await buscarNotificacoes("42");
      expect(depois?.items.map((n) => n.lida)).toEqual([false, false]);
    } finally {
      globalThis.fetch = real;
    }
  });
});
