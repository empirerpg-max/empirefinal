import { describe, expect, test } from "bun:test";
import { presaveIdsAtivos, tempoRelativo, artistasDaLista, filtrarLista, filtrosAvancadosAtivos, formatarLikes, montarLista, tiposDeVideo, FILTRO_VAZIO, abaDoTipo } from "./lista";

const musicas = [
  { id: "m1", telegramTopicId: "tm1", title: "Vidro Quebrado", artist: "Nova Valente", metacritic: "91", releaseDate: "10/11/2026", releaseDateIso: "2026-11-10" },
  { id: "m2", title: "Luz Néon", artist: "Kai Moreau", nota: "70", releaseDateIso: "2026-10-01" },
];
const videos = [
  { id: "v1", telegramTopicId: "tv1", title: "Coroa de Papel", artist: "Lumi Ray", tipo_video: "Performance", metacritic: "90", releaseDateIso: "2026-11-25" },
  { id: "v2", title: "Maré Alta", artist: "Nova Valente", tipo_video: "Visualizer", releaseDateIso: "2026-09-01" },
  { id: "v3", title: "Sem nota", artist: "Kai Moreau", tipo_video: "Performance", fields: { likes_medio: "0" } },
];
const albuns = [
  { id: "a1", telegramTopicId: "ta1", title: "Ruído Branco", artist: "Dante Cruz", displayArtists: "Dante Cruz & Bia", metacriticAvg: "80", releaseDateIso: "2026-11-18", cover: "http://x/c.png" },
];
const resumo = {
  "album:ta1": { total: 77, total7d: 30, ultimoEm: "2026-12-05T10:00:00Z", ultimoAutor: "Bia Kalli", ultimoTrecho: "A produção da faixa 3 é absurda." },
  "video:tv1": { total: 36, total7d: 10, ultimoEm: "2026-12-05T09:00:00Z", ultimoAutor: "Lumi", ultimoTrecho: "Histórica." },
};
const base = { musicas, videos, albuns, resumo, comentados: new Set(["tm1"]), premios: [] };

describe("montarLista", () => {
  test("junta os três tipos, com a chave do resumo e o resumo casado", () => {
    const l = montarLista(base);
    expect(l).toHaveLength(6);
    const a = l.find((t) => t.id === "a1")!;
    expect(a.chave).toBe("album:ta1");
    expect(a.resumo?.total).toBe(77);
    expect(a.artista).toBe("Dante Cruz & Bia");
    expect(a.artistaBase).toBe("Dante Cruz");
    expect(a.verificado).toBe(true);
  });
  test("ordem: último comentário mais recente primeiro; o resto na ordem de hoje", () => {
    const l = montarLista(base);
    expect(l.slice(0, 2).map((t) => t.id)).toEqual(["a1", "v1"]);
    expect(l.slice(2).map((t) => t.id)).toEqual(["m1", "m2", "v2", "v3"]);
  });
  test("a nota só aparece em vídeo (Likes); música e álbum com nota na fonte ficam sem", () => {
    const l = montarLista(base);
    expect(l.find((t) => t.id === "m1")!.notaLikes).toBeUndefined();
    expect(l.find((t) => t.id === "m2")!.notaLikes).toBeUndefined();
    expect(l.find((t) => t.id === "a1")!.notaLikes).toBeUndefined();
    expect(l.find((t) => t.id === "v1")!.notaLikes).toBe("90");
    expect(l.find((t) => t.id === "v3")!.notaLikes).toBeUndefined();
    expect(formatarLikes("90")).toBe("27.000 Likes");
    expect(formatarLikes("45000")).toBe("45.000 Likes");
    expect(formatarLikes("")).toBeNull();
  });
  test("resumo ausente (null, vazio ou sem a chave) = resumo undefined, nunca zero", () => {
    for (const r of [null, undefined, {}]) {
      const l = montarLista({ ...base, resumo: r });
      expect(l.every((t) => t.resumo === undefined)).toBe(true);
      expect(l.map((t) => t.id)).toEqual(["m1", "m2", "v1", "v2", "v3", "a1"]);
    }
  });
  test("comentei: true/false pelo conjunto; null quando meus-comentarios falhou; sem tópico = false", () => {
    const l = montarLista(base);
    expect(l.find((t) => t.id === "m1")!.comentei).toBe(true);
    expect(l.find((t) => t.id === "m2")!.comentei).toBe(false);
    expect(montarLista({ ...base, comentados: null }).every((t) => t.comentei === null)).toBe(true);
  });
  test("premiação casa por título e artista; vencedor antes de indicado", () => {
    const premios = [
      { award: "VMA", ano: "2025", status: "indicado" as const, titulo: "Vidro Quebrado", artista: "Nova Valente" },
      { award: "VMA", ano: "2026", status: "vencedor" as const, titulo: "Vidro Quebrado", artista: "Nova Valente" },
      { award: "X", ano: "2026", status: "vencedor" as const, artista: "Nova Valente" },
    ];
    const l = montarLista({ ...base, premios });
    const m = l.find((t) => t.id === "m1")!;
    expect(m.premiado).toBe(true);
    expect(m.premio).toEqual({ award: "VMA", ano: "2026", status: "vencedor" });
    expect(l.find((t) => t.id === "m2")!.premiado).toBe(false);
  });
  test("pre-save só em álbum com o id na lista", () => {
    const l = montarLista({ ...base, presaveIds: new Set(["ta1", "tm1"]) });
    expect(l.find((t) => t.id === "a1")!.presave).toBe(true);
    expect(l.find((t) => t.id === "m1")!.presave).toBe(false);
    expect(montarLista(base).some((t) => t.presave)).toBe(false);
  });
});

describe("filtrarLista", () => {
  const l = montarLista(base);
  const ids = (x: ReturnType<typeof filtrarLista>) => x.map((t) => t.id);
  test("categoria", () => {
    expect(ids(filtrarLista(l, { ...FILTRO_VAZIO, categoria: "musicas" }))).toEqual(["m1", "m2"]);
    expect(ids(filtrarLista(l, { ...FILTRO_VAZIO, categoria: "videos" }))).toEqual(["v1", "v2", "v3"]);
    expect(ids(filtrarLista(l, { ...FILTRO_VAZIO, categoria: "albuns" }))).toEqual(["a1"]);
    expect(filtrarLista(l, FILTRO_VAZIO)).toHaveLength(6);
  });
  test("Não comentei tira só quem sabemos que comentou", () => {
    expect(ids(filtrarLista(l, { ...FILTRO_VAZIO, naoComentei: true }))).not.toContain("m1");
    expect(filtrarLista(l, { ...FILTRO_VAZIO, naoComentei: true })).toHaveLength(5);
    const nulos = montarLista({ ...base, comentados: null });
    expect(filtrarLista(nulos, { ...FILTRO_VAZIO, naoComentei: true })).toHaveLength(6);
  });
  test("tipo de vídeo só vale em Vídeos", () => {
    expect(ids(filtrarLista(l, { ...FILTRO_VAZIO, categoria: "videos", tipoVideo: "Performance" }))).toEqual(["v1", "v3"]);
    expect(ids(filtrarLista(l, { ...FILTRO_VAZIO, categoria: "videos", tipoVideo: "Todos" }))).toHaveLength(3);
    expect(filtrarLista(l, { ...FILTRO_VAZIO, tipoVideo: "Performance" })).toHaveLength(6);
    expect(filtrarLista(l, { ...FILTRO_VAZIO, categoria: "musicas", tipoVideo: "Performance" })).toHaveLength(2);
  });
  test("texto: título, artista e álbum, sem diferenciar maiúscula", () => {
    expect(ids(filtrarLista(l, { ...FILTRO_VAZIO, texto: "vidro" }))).toEqual(["m1"]);
    expect(ids(filtrarLista(l, { ...FILTRO_VAZIO, texto: "NOVA" })).sort()).toEqual(["m1", "v2"]);
    const comAlbum = montarLista({ ...base, musicas: [{ id: "x", title: "Faixa", artist: "A", album: "Disco Azul" }] });
    expect(filtrarLista(comAlbum, { ...FILTRO_VAZIO, texto: "azul" }).map((t) => t.id)).toEqual(["x"]);
  });
  test("artista exato e intervalo de datas (sem data fica de fora)", () => {
    expect(ids(filtrarLista(l, { ...FILTRO_VAZIO, artista: "Nova Valente" })).sort()).toEqual(["m1", "v2"]);
    expect(ids(filtrarLista(l, { ...FILTRO_VAZIO, de: "2026-11-01" })).sort()).toEqual(["a1", "m1", "v1"]);
    expect(ids(filtrarLista(l, { ...FILTRO_VAZIO, ate: "2026-10-01" })).sort()).toEqual(["m2", "v2"]);
    expect(ids(filtrarLista(l, { ...FILTRO_VAZIO, de: "2026-11-10", ate: "2026-11-18" })).sort()).toEqual(["a1", "m1"]);
  });
});

describe("apoios", () => {
  const l = montarLista(base);
  test("tiposDeVideo = Todos + os presentes em ordem", () => {
    expect(tiposDeVideo(l)).toEqual(["Todos", "Performance", "Visualizer"]);
    expect(tiposDeVideo([])).toEqual(["Todos"]);
  });
  test("artistas em ordem alfabética", () => {
    expect(artistasDaLista(l)).toEqual(["Dante Cruz", "Kai Moreau", "Lumi Ray", "Nova Valente"]);
  });
  test("filtros avançados ativos e aba de hoje", () => {
    expect(filtrosAvancadosAtivos(FILTRO_VAZIO)).toBe(false);
    expect(filtrosAvancadosAtivos({ ...FILTRO_VAZIO, de: "2026-01-01" })).toBe(true);
    expect(filtrosAvancadosAtivos({ ...FILTRO_VAZIO, naoComentei: true })).toBe(true);
    expect(abaDoTipo("musica")).toBe("musicas");
  });
});

describe("tempoRelativo", () => {
  const agora = Date.parse("2026-12-05T12:00:00Z");
  test("faixas de tempo", () => {
    expect(tempoRelativo("2026-12-05T11:59:40Z", agora)).toBe("agora");
    expect(tempoRelativo("2026-12-05T11:55:00Z", agora)).toBe("há 5 min");
    expect(tempoRelativo("2026-12-05T10:00:00Z", agora)).toBe("há 2 h");
    expect(tempoRelativo("2026-12-04T10:00:00Z", agora)).toBe("há 1 dia");
    expect(tempoRelativo("2026-12-01T10:00:00Z", agora)).toBe("há 4 dias");
    expect(tempoRelativo("2026-11-20T10:00:00Z", agora)).toBe("há 2 sem");
    expect(tempoRelativo("2026-09-01T10:00:00Z", agora)).toBe("há 3 meses");
    expect(tempoRelativo("2026-12-05T13:00:00Z", agora)).toBe("agora");
  });
  test("ilegível ou vazio = null (a tela não escreve tempo nenhum)", () => {
    expect(tempoRelativo("", agora)).toBeNull();
    expect(tempoRelativo(undefined, agora)).toBeNull();
    expect(tempoRelativo("lixo", agora)).toBeNull();
  });
});

test("montarLista: música sem id do tópico casa o resumo pelo id da lista sem o prefixo", () => {
  const r = { total: 4, total7d: 1, ultimoEm: "", ultimoAutor: "Ana", ultimoTrecho: "oi" };
  const l = montarLista({ musicas: [{ id: "musicas_musica_12_ab", title: "X", artist: "Y" }], videos: [], albuns: [], resumo: { "musica:musica_12_ab": r }, comentados: null, premios: [] });
  expect(l[0].resumo?.total).toBe(4);
});

test("montarLista: 'comentei' também casa pelo id da lista sem o prefixo", () => {
  const l = montarLista({ musicas: [{ id: "musicas_musica_12_ab", title: "X", artist: "Y" }], videos: [], albuns: [], resumo: null, comentados: new Set(["musica_12_ab"]), premios: [] });
  expect(l[0].comentei).toBe(true);
});

describe("ordem da lista (padrão: tópico criado mais recente primeiro)", () => {
  const base = (id: string, extra: Record<string, unknown>) => ({ id, title: id, artist: "A", ...extra });
  const l = montarLista({
    musicas: [
      base("antiga", { telegramTopicId: "12345", releaseDateIso: "2025-01-10" }),
      base("nova", { telegramTopicId: "musica_1796258816696_6uzoiv", releaseDateIso: "2026-12-02" }),
      base("backfill", { telegramTopicId: "musica_1796258800000_aaaaaa", releaseDateIso: "2026-01-05" }),
      base("semdata", {}),
    ],
    videos: [base("video", { telegramTopicId: "video_1796574862524_bhhdch", releaseDateIso: "2026-12-06" })],
    albuns: [],
    comentados: null,
  });
  const ids = (x: { id: string }[]) => x.map((t) => t.id);
  test("padrão: mais recentes, pela hora do id; antigos e backfill pela data de lançamento; sem data no fim", () => {
    expect(ids(filtrarLista(l, FILTRO_VAZIO))).toEqual(["video", "nova", "backfill", "antiga", "semdata"]);
  });
  test("mais antigos inverte, sem data continua no fim", () => {
    expect(ids(filtrarLista(l, { ...FILTRO_VAZIO, ordem: "antigos" }))).toEqual(["antiga", "backfill", "nova", "video", "semdata"]);
  });
  test("A–Z e ordem fora do padrão acende o ponto dos Filtros", () => {
    expect(ids(filtrarLista(l, { ...FILTRO_VAZIO, ordem: "az" }))).toEqual(["antiga", "backfill", "nova", "semdata", "video"]);
    expect(filtrosAvancadosAtivos(FILTRO_VAZIO)).toBe(false);
    expect(filtrosAvancadosAtivos({ ...FILTRO_VAZIO, ordem: "comentados" })).toBe(true);
  });
});

describe("presaveIdsAtivos", () => {
  test("só campanha ativa com id de tópico entra", () => {
    const ids = presaveIdsAtivos([
      { status: "ativa", albumTopicId: "ta1" },
      { status: "lancada", albumTopicId: "ta2" },
      { status: "cancelada", albumTopicId: "ta3" },
      { status: "ativa", albumTopicId: "  " },
      { status: "ativa" },
      null,
      "x",
    ]);
    expect([...ids]).toEqual(["ta1"]);
  });
  test("resposta fora da forma vira conjunto vazio", () => {
    expect(presaveIdsAtivos(undefined).size).toBe(0);
    expect(presaveIdsAtivos({ data: [] }).size).toBe(0);
  });
  test("alimenta o 🚀 só do álbum dessa campanha", () => {
    const l = montarLista({ ...base, presaveIds: presaveIdsAtivos([{ status: "ativa", albumTopicId: "ta1" }]) });
    expect(l.filter((t) => t.presave).map((t) => t.id)).toEqual(["a1"]);
  });
});
