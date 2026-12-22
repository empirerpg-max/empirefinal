import { describe, expect, test } from "bun:test";
import {
  acharItemParaEditar,
  audioParaGravar,
  cabecalhoDeDisco,
  corpoAdicionarFaixa,
  corpoFaixaLetra,
  corpoReordenar,
  corpoSalvarEdicao,
  definirPosicao,
  encarteDoCampo,
  erroNovaFaixa,
  moverEncarte,
  moverFaixa,
  podeSincronizar,
  type FaixaDoAlbum,
  type ItemParaEditar,
} from "./editorLancamento";

const f = (musicaRowIndex: number, ordem: number, extra: Partial<FaixaDoAlbum> = {}): FaixaDoAlbum => ({ musicaRowIndex, titulo: `F${musicaRowIndex}`, ordem, audioUrl: "", ...extra });
const trio = [f(10, 1), f(11, 2), f(12, 3)];

describe("tracklist", () => {
  test("▲▼ troca com a vizinha e reindexa 1,2,3", () => {
    expect(moverFaixa(trio, 1, -1)!.map((x) => [x.musicaRowIndex, x.ordem])).toEqual([[11, 1], [10, 2], [12, 3]]);
    expect(moverFaixa(trio, 1, 1)!.map((x) => x.musicaRowIndex)).toEqual([10, 12, 11]);
  });
  test("fora do limite não grava", () => {
    expect(moverFaixa(trio, 0, -1)).toBeNull();
    expect(moverFaixa(trio, 2, 1)).toBeNull();
  });
  test("posição digitada leva num pulo só; inválida ou igual não grava", () => {
    expect(definirPosicao(trio, 2, "1")!.map((x) => x.musicaRowIndex)).toEqual([12, 10, 11]);
    expect(definirPosicao(trio, 0, "99")!.map((x) => x.musicaRowIndex)).toEqual([11, 12, 10]);
    expect(definirPosicao(trio, 1, "2")).toBeNull();
    expect(definirPosicao(trio, 1, "0")).toBeNull();
    expect(definirPosicao(trio, 1, "abc")).toBeNull();
  });
  test("corpo do reordenar é o do EditModal (topicId + ordens)", () => {
    expect(JSON.stringify(corpoReordenar("T1", moverFaixa(trio, 1, -1)!))).toBe(
      '{"topicId":"T1","ordens":[{"musicaRowIndex":11,"ordem":1,"titulo":"F11"},{"musicaRowIndex":10,"ordem":2,"titulo":"F10"},{"musicaRowIndex":12,"ordem":3,"titulo":"F12"}]}',
    );
  });
  test("letra da faixa vai com a identidade dela", () => {
    expect(corpoFaixaLetra(f(10, 1, { codigoUnico: "EMP009" }), "la")).toEqual({ musicaRowIndex: 10, titulo: "F10", codigoUnico: "EMP009", letra: "la" });
  });
  test("cabeçalho Disco N só com mais de um disco", () => {
    expect(cabecalhoDeDisco(trio, 0)).toBeNull();
    const dois = [f(1, 1, { disco: 1 }), f(2, 2, { disco: 1 }), f(3, 3, { disco: 2 })];
    expect([0, 1, 2].map((i) => cabecalhoDeDisco(dois, i))).toEqual([1, null, 2]);
  });
});

describe("encarte", () => {
  test("campo da planilha vira lista sem vazios", () => {
    expect(encarteDoCampo("a, b,, c ")).toEqual(["a", "b", "c"]);
    expect(encarteDoCampo(undefined)).toEqual([]);
  });
  test("◀ ▶ trocam com a vizinha; nas pontas não mexem", () => {
    expect(moverEncarte(["a", "b", "c"], 1, -1)).toEqual(["b", "a", "c"]);
    expect(moverEncarte(["a", "b", "c"], 1, 1)).toEqual(["a", "c", "b"]);
    expect(moverEncarte(["a", "b"], 0, -1)).toEqual(["a", "b"]);
    expect(moverEncarte(["a", "b"], 1, 1)).toEqual(["a", "b"]);
  });
});

describe("salvar (PUT /api/editar) — o corpo do EditModal", () => {
  const item = { rowIndex: 7, titulo: "Vidro", capaUrl: "capa.jpg", codigoUnico: "EMP006" };
  const base = { categoria: "musicas" as const, item, titulo: "  Vidro 2 ", descricao: "", artista: "Ana", letra: "la la" };
  test("música: mesmas chaves e mesma ordem", () => {
    expect(JSON.stringify(corpoSalvarEdicao({ ...base, audioUrl: "https://a" }))).toBe(
      '{"tipo":"musicas","rowIndex":7,"titulo":"Vidro 2","oldTitulo":"Vidro","descricao":"","artista":"Ana","oldCapaUrl":"capa.jpg","codigoUnico":"EMP006","letra":"la la","audioUrl":"https://a"}',
    );
  });
  test("álbum leva o encarte (mesmo vazio) e não leva letra; vídeo não leva nenhum dos dois", () => {
    const alb = corpoSalvarEdicao({ ...base, categoria: "albuns", encarte: [] }) as Record<string, unknown>;
    expect(alb.encarte).toEqual([]);
    expect("letra" in alb).toBe(false);
    const vid = corpoSalvarEdicao({ ...base, categoria: "videos", descricao: " nova " }) as Record<string, unknown>;
    expect(vid.descricao).toBe("nova");
    expect("letra" in vid || "encarte" in vid).toBe(false);
  });
  test("leva o tópico quando o lançamento tem (o servidor confere de quem é a linha)", () => {
    expect(corpoSalvarEdicao({ ...base, item: { ...item, fields: { topicId: "T9" } } }).topicId).toBe("T9");
  });
  test("sem Código único não manda a chave", () => {
    expect("codigoUnico" in corpoSalvarEdicao({ ...base, item: { ...item, codigoUnico: "" } })).toBe(false);
  });
  test("nunca leva coluna, intervalo nem pedido de apagar (EDIÇÃO CHARTS só A:Q)", () => {
    const chaves = Object.keys(corpoSalvarEdicao({ ...base, encarte: ["x"], capaBase64: "b", capaMimeType: "image/png", audioUrl: "u" }));
    for (const c of chaves) expect(/^(range|coluna|col|apagar|delete|clear|sheet|aba|linha)$/i.test(c)).toBe(false);
    expect(chaves.sort()).toEqual(["artista", "audioUrl", "capaBase64", "capaMimeType", "codigoUnico", "descricao", "encarte", "letra", "oldCapaUrl", "oldTitulo", "rowIndex", "tipo", "titulo"]);
  });
  test("áudio: arquivo vence; link só se mudou; só em música", () => {
    expect(audioParaGravar("musicas", "https://up", "https://x", "https://x")).toBe("https://up");
    expect(audioParaGravar("musicas", null, " https://x ", "https://x")).toBeUndefined();
    expect(audioParaGravar("musicas", null, "https://novo", "https://x")).toBe("https://novo");
    expect(audioParaGravar("albuns", null, "https://novo", undefined)).toBeUndefined();
  });
});

describe("adicionar faixa (POST /api/gestao/album/substituir)", () => {
  const nova = { inedita: true, titulo: "Nova", tipoSingle: "TRACKLIST ALBUM", tipoMusica: "SOLO", participantes: "A, B", mediaUrl: "", letra: " letra " };
  test("validações do EditModal", () => {
    expect(erroNovaFaixa({ ...nova, titulo: " " }, true)).toBe("Informe o título da nova faixa.");
    expect(erroNovaFaixa(nova, false)).toBe("Envie o arquivo de áudio ou informe o link (Drive/YouTube) da nova faixa.");
    expect(erroNovaFaixa(nova, true)).toBeNull();
    expect(erroNovaFaixa({ ...nova, inedita: false, titulo: "" }, false)).toBe("Selecione a música existente pra adicionar.");
    expect(erroNovaFaixa({ ...nova, inedita: false, titulo: "Já publicada" }, false)).toBeNull();
  });
  test("corpo: SOLO não manda participantes; parceria manda a lista", () => {
    expect(JSON.stringify(corpoAdicionarFaixa("T1", 4, nova, "https://m", "Ana"))).toBe(
      '{"albumTopicId":"T1","novasFaixas":[{"num":4,"inedita":true,"titulo":"Nova","tipoSingle":"TRACKLIST ALBUM","tipoMusica":"SOLO","participantes":[],"mediaUrl":"https://m","letra":"letra","abrirTopico":false}],"nomeJogador":"Ana"}',
    );
    expect(corpoAdicionarFaixa("T1", 4, { ...nova, tipoMusica: "DUETO" }, "", "").novasFaixas[0].participantes).toEqual(["A", "B"]);
    expect(corpoAdicionarFaixa("T1", 4, nova, "", "").nomeJogador).toBe("Jogador");
  });
});

test("sincronizar só com áudio e letra completa", () => {
  expect(podeSincronizar("https://a", "x")).toBe(true);
  expect(podeSincronizar("", "x")).toBe(false);
  expect(podeSincronizar("https://a", "  ")).toBe(false);
});

describe("achar o lançamento da página do tópico na lista de /api/editar", () => {
  const it = (id: string, titulo: string, extra: Partial<ItemParaEditar> = {}): ItemParaEditar => ({ id, rowIndex: 2, tipo: "musicas", titulo, artista: "Ana", ...extra });
  const lista = [it("a", "Ana - Vidro Quebrado", { codigoUnico: "EMP001" }), it("b", "Ana - Neon", { fields: { topicId: "T9" } }), it("c", "Ana - Neon Catedral"), it("d", "Ana - Eco"), it("e", "Ana - Eco")];
  test("Código único primeiro; depois id do tópico; depois título (com ou sem o artista)", () => {
    expect(acharItemParaEditar(lista, { codigoUnico: "EMP001", titulo: "outro" })?.id).toBe("a");
    expect(acharItemParaEditar(lista, { topicId: "T9" })?.id).toBe("b");
    expect(acharItemParaEditar(lista, { titulo: "Neon Catedral" })?.id).toBe("c");
    expect(acharItemParaEditar(lista, { titulo: "ana - neon catedral" })?.id).toBe("c");
  });
  test("título ambíguo ou ausente não adivinha", () => {
    expect(acharItemParaEditar(lista, { titulo: "Eco" })).toBeNull();
    expect(acharItemParaEditar(lista, { titulo: "Não existe" })).toBeNull();
    expect(acharItemParaEditar(lista, {})).toBeNull();
  });
});
