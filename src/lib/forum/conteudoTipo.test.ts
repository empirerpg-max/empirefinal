import { describe, expect, test } from "bun:test";
import { acharAlbumDaFaixa, faixaEstaTocando, faixasDoAlbum, letraDaMusica, maisVideos, musicaEstaTocando, videoParaPlayer } from "./conteudoTipo";

describe("faixasDoAlbum", () => {
  test("um disco só: nenhum cabeçalho; número = trackOrder ou posição", () => {
    const f = faixasDoAlbum({ artist: "A", tracks: [{ id: "t1", title: "Um", trackOrder: 1 }, { id: "t2", title: "Dois" }] });
    expect(f.map((x) => x.cabecalhoDisco)).toEqual([null, null]);
    expect(f.map((x) => x.numero)).toEqual([1, 2]);
    expect(f[0].artista).toBe("A");
  });
  test("mais de um disco: cabeçalho na 1ª faixa e quando o disco muda", () => {
    const f = faixasDoAlbum({ tracks: [{ title: "a" }, { title: "b", disco: 1 }, { title: "c", disco: 2 }, { title: "d", disco: 2 }] });
    expect(f.map((x) => x.cabecalhoDisco)).toEqual([1, null, 2, null]);
  });
  test("sem áudio = audioUrl nulo; letra em branco = nula; sem tracks = lista vazia", () => {
    const f = faixasDoAlbum({ tracks: [{ id: "x", title: "Interlúdio", lyrics: "  " }] });
    expect(f[0].audioUrl).toBeNull();
    expect(f[0].letra).toBeNull();
    expect(faixasDoAlbum(null)).toEqual([]);
    expect(faixasDoAlbum({})).toEqual([]);
  });
  test("faixa sem id usa o índice como chave e não tem 'Ver tópico'", () => {
    const f = faixasDoAlbum({ tracks: [{ title: "a" }, { title: "b" }] });
    expect(f.map((x) => x.chave)).toEqual(["0", "1"]);
    expect(f[0].topicoId).toBeNull();
  });
});

describe("faixa e música tocando", () => {
  test("pelo id da faixa ou pelo id do tópico", () => {
    expect(faixaEstaTocando({ id: "t1" }, { chave: "t1", telegramTopicId: null })).toBe(true);
    expect(faixaEstaTocando({ id: "z", telegramTopicId: "9" }, { chave: "t1", telegramTopicId: "9" })).toBe(true);
    expect(faixaEstaTocando({ id: "z" }, { chave: "t1", telegramTopicId: null })).toBe(false);
    expect(faixaEstaTocando(null, { chave: "t1", telegramTopicId: null })).toBe(false);
  });
  test("música: id ou telegramTopicId do tópico; nunca casa por vazio", () => {
    expect(musicaEstaTocando({ id: "m1" }, { id: "m1" })).toBe(true);
    expect(musicaEstaTocando({ telegramTopicId: "5" }, { id: "m2", telegramTopicId: "5" })).toBe(true);
    expect(musicaEstaTocando({ id: undefined, telegramTopicId: undefined }, { id: "", telegramTopicId: "" })).toBe(false);
  });
});

describe("letraDaMusica", () => {
  test("fields.letra, depois lyrics; nada = nulo", () => {
    expect(letraDaMusica({ fields: { letra: " oi " } })).toBe("oi");
    expect(letraDaMusica({ lyrics: "tchau" })).toBe("tchau");
    expect(letraDaMusica({})).toBeNull();
    expect(letraDaMusica(null)).toBeNull();
  });
});

describe("acharAlbumDaFaixa", () => {
  const albuns = [{ id: "1", title: "Neon Catedral", artist: "Dante Cruz" }, { id: "2", title: "Outro", artist: "X" }, { id: "3", title: "Outro", artist: "Y" }];
  test("nome único casa sem olhar o artista (acento e caixa não contam)", () => expect(acharAlbumDaFaixa(albuns, "neon CATEDRAL", "Nova")?.id).toBe("1"));
  test("nome repetido: desempata pelo artista; sem certeza = nulo", () => {
    expect(acharAlbumDaFaixa(albuns, "Outro", "Y")?.id).toBe("3");
    expect(acharAlbumDaFaixa(albuns, "Outro", "Z")).toBeNull();
  });
  test("sem nome, sem lista ou sem álbum igual = nulo", () => {
    expect(acharAlbumDaFaixa(albuns, "", "Y")).toBeNull();
    expect(acharAlbumDaFaixa(undefined, "Neon Catedral", "Y")).toBeNull();
    expect(acharAlbumDaFaixa(albuns, "Não existe", "Y")).toBeNull();
  });
});

describe("maisVideos", () => {
  const v = (id: string, artist: string, releaseDateIso?: string) => ({ id, title: `T${id}`, artist, releaseDateIso });
  const lista = [v("a", "K", "2026-01-01"), v("b", "K", "2026-03-01"), v("c", "Z", "2026-05-01"), v("atual", "K", "2026-06-01")];
  test("do artista, mais recente primeiro, sem o atual", () => {
    const r = maisVideos(lista, { id: "atual", artista: "K" })!;
    expect(r.titulo).toBe("Mais de K");
    expect(r.itens.map((x) => x.id)).toEqual(["b", "a"]);
  });
  test("artista sem outro vídeo: os mais recentes de todos, no máximo 5", () => {
    const muitos = Array.from({ length: 8 }, (_, i) => v(`v${i}`, "Z", `2026-0${i + 1}-01`));
    const r = maisVideos([...muitos, v("atual", "K")], { id: "atual", artista: "K" })!;
    expect(r.titulo).toBe("Explore mais vídeos");
    expect(r.itens.map((x) => x.id)).toEqual(["v7", "v6", "v5", "v4", "v3"]);
  });
  test("sem outro vídeo = nulo (a seção some); sem data vai para o fim", () => {
    expect(maisVideos([v("atual", "K")], { id: "atual", artista: "K" })).toBeNull();
    expect(maisVideos(null, { id: "x", artista: "K" })).toBeNull();
    expect(maisVideos([v("s", "K"), v("d", "K", "2026-01-01")], { id: "x", artista: "K" })!.itens.map((x) => x.id)).toEqual(["d", "s"]);
  });
  test("o atual também sai quando o id da URL é o telegramTopicId", () => {
    const r = maisVideos([{ id: "v1", telegramTopicId: "tt", title: "x", artist: "K" }, v("o", "K")], { id: "tt", artista: "K" })!;
    expect(r.itens.map((x) => x.id)).toEqual(["o"]);
  });
});

describe("videoParaPlayer", () => {
  test("link direto, YouTube e vídeo sem link caem no id", () => {
    expect(videoParaPlayer({ title: "C", artist: "A", videoUrl: "https://y.be/x" }, "v1").link).toBe("https://y.be/x");
    expect(videoParaPlayer({ title: "C" }, "v1").link).toBe("v1");
  });
  test("Telegram e Drive passam pelo proxy do Worker", () => {
    expect(videoParaPlayer({ videoUrl: "123", videoSource: "telegram" }, "v1").link).toBe("/api/telegram-video/123");
    const drive = "1AbCdEfGhIjKlMnOpQrStUvWxYz012345";
    expect(videoParaPlayer({ videoUrl: `https://drive.google.com/file/d/${drive}/view`, videoSource: "drive" }, "v1").link).toBe(`/api/media/video?id=${drive}`);
  });
  test("tipo 'Vídeo' quando vazio", () => {
    expect(videoParaPlayer({ title: "C" }, "v1").tipo_video).toBe("Vídeo");
    expect(videoParaPlayer({ tipo_video: "Clipe" }, "v1").tipo_video).toBe("Clipe");
  });
});
