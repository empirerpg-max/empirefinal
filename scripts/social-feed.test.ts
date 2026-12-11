// Fase 4, Task 10: lógica pura do Feed do Beta.
import { describe, expect, test } from "bun:test";
import { estadoDaAbaVideos, paginasEmLista, linhaDeRepost, tempoRelativo, linkDoPost, textoCurtidas, gruposDeStory, ehStory } from "../src/lib/social/feed";

const p = (id: string, extra: Record<string, unknown> = {}) => ({ id, tipo: "Instagram", autor: "A", handle: "a", texto: id, analytics: { likes: 0, comments: 0, shares: 0 }, data: "2026-12-01T10:00:00Z", ...extra }) as any;

describe("páginas do feed", () => {
  test("páginas viram uma lista só, sem id repetido (3 páginas com sobreposição, ordem mantida)", () => {
    const lista = paginasEmLista([
      { itens: [p("a"), p("b"), p("c")] },
      { itens: [p("c"), p("d"), p("e")] }, // c repete: o post subiu por repost entre uma página e outra
      { itens: [p("e"), p("f"), p("a")] },
    ]);
    expect(lista.map((x) => x.id)).toEqual(["a", "b", "c", "d", "e", "f"]);
  });
  test("sem páginas, lista vazia", () => expect(paginasEmLista([])).toEqual([]));
  test("Story nunca é post do feed", () => {
    expect(ehStory({ tipo: "Instagram", subtipo: "Story" })).toBe(true);
    expect(ehStory({ tipo: "Instagram", subtipo: "Feed" })).toBe(false);
    expect(ehStory({ tipo: "TikTok", subtipo: "Story" })).toBe(false);
  });
});

describe("linha de repost", () => {
  test("mostra o mais recente e +N", () => {
    expect(linhaDeRepost([{ artista: "Kai", data_ms: 3 }, { artista: "Íris", data_ms: 1 }])).toMatchObject({ texto: "Kai repostou", mais: 1 });
  });
  test("o mais recente vale mesmo fora de ordem", () => {
    expect(linhaDeRepost([{ artista: "Íris", data_ms: 1 }, { artista: "Kai", data_ms: 9 }, { artista: "Bia", data_ms: 5 }])).toMatchObject({ texto: "Kai repostou", mais: 2, data_ms: 9 });
  });
  test("um só: sem +N", () => expect(linhaDeRepost([{ artista: "Kai", data_ms: 3 }])?.mais).toBe(0));
  test("sem repost, sem linha", () => {
    expect(linhaDeRepost([])).toBeNull();
    expect(linhaDeRepost(undefined)).toBeNull();
  });
});

describe("tempo relativo, link e curtidas", () => {
  const t0 = Date.parse("2026-12-01T15:00:00Z");
  test("faixas de tempo", () => {
    expect(tempoRelativo(t0 - 20_000, t0)).toBe("agora");
    expect(tempoRelativo(t0 - 3 * 60_000, t0)).toBe("há 3 min");
    expect(tempoRelativo(t0 - 2 * 3600_000, t0)).toBe("há 2 h");
    expect(tempoRelativo(t0 - 4 * 86400_000, t0)).toBe("há 4 d");
    expect(tempoRelativo(t0 + 5000, t0)).toBe("agora"); // relógio adiantado não vira "há -1 min"
  });
  test("o link copiado abre o post por ?postId=", () => {
    expect(linkDoPost("https://app.exemplo/", "p-1")).toBe("https://app.exemplo/social?postId=p-1");
    expect(linkDoPost("https://app.exemplo", "a b")).toBe("https://app.exemplo/social?postId=a%20b");
  });
  test("texto de curtidas", () => {
    expect(textoCurtidas(0, false)).toBe("");
    expect(textoCurtidas(1, true)).toBe("Curtido por você");
    expect(textoCurtidas(3, true)).toBe("Curtido por você e mais 2 pessoas");
    expect(textoCurtidas(2, true)).toBe("Curtido por você e mais 1 pessoa");
    expect(textoCurtidas(1, false)).toBe("Curtido por 1 pessoa");
  });
});

// Comparador: o agrupamento de Stories da tela antiga (copiado literalmente de src/routes/social.tsx, commit ca183fe) × o novo.
function gruposAntes(todosPosts: any[], agora: number) {
  const STORY_TTL_MS = 24 * 60 * 60 * 1000;
  const cutoff = agora - STORY_TTL_MS;
  const byAuthor = new Map<string, any[]>();
  for (const p of todosPosts) {
    if (p.tipo !== "Instagram" || p.subtipo !== "Story") continue;
    if (new Date(p.data).getTime() <= cutoff) continue;
    if (!byAuthor.has(p.autor)) byAuthor.set(p.autor, []);
    byAuthor.get(p.autor)!.push(p);
  }
  const groups = Array.from(byAuthor.entries()).map(([autor, items]) => ({
    autor,
    items: items.sort((a, b) => new Date(a.data).getTime() - new Date(b.data).getTime()),
  }));
  groups.sort(
    (a, b) =>
      new Date(b.items[b.items.length - 1].data).getTime() -
      new Date(a.items[a.items.length - 1].data).getTime(),
  );
  return groups;
}
describe("Stories: o agrupamento novo é idêntico ao da tela antiga", () => {
  const agora = Date.parse("2026-12-01T15:00:00Z");
  const h = (horas: number) => new Date(agora - horas * 3600_000).toISOString();
  const posts = [
    p("s1", { subtipo: "Story", autor: "Kai", data: h(1) }),
    p("s2", { subtipo: "Story", autor: "Kai", data: h(5) }),
    p("s3", { subtipo: "Story", autor: "Íris", data: h(3) }),
    p("s4", { subtipo: "Story", autor: "Velho", data: h(30) }), // passou de 24 h
    p("s5", { subtipo: "Story", autor: "Bia", data: h(24) }), // exatamente 24 h: "<=" corta
    p("f1", { subtipo: "Feed", autor: "Kai", data: h(1) }),
    p("t1", { tipo: "TikTok", subtipo: "Story", autor: "Kai", data: h(1) }),
  ];
  test("mesmas entradas, JSON idêntico", () => {
    expect(JSON.stringify(gruposDeStory(posts, agora))).toBe(JSON.stringify(gruposAntes(posts, agora)));
    expect(gruposDeStory(posts, agora).map((g) => g.autor)).toEqual(["Kai", "Íris"]);
    expect(gruposDeStory(posts, agora)[0].items.map((x) => x.id)).toEqual(["s2", "s1"]); // mais antigo primeiro
  });
});

describe("estadoDaAbaVideos (aba Vídeos nunca diz 'Nenhum vídeo' com mais página por vir)", () => {
  test("com vídeo: lista", () => {
    expect(estadoDaAbaVideos({ qtdVideos: 2, hasNextPage: true, isFetchingNextPage: false })).toBe("lista");
  });
  test("primeira página sem vídeo mas com próxima: carregando (e pede mais), não vazio", () => {
    expect(estadoDaAbaVideos({ qtdVideos: 0, hasNextPage: true, isFetchingNextPage: false })).toBe("carregando");
    expect(estadoDaAbaVideos({ qtdVideos: 0, hasNextPage: false, isFetchingNextPage: true })).toBe("carregando");
  });
  test("sem vídeo e sem próxima página: vazio de verdade", () => {
    expect(estadoDaAbaVideos({ qtdVideos: 0, hasNextPage: false, isFetchingNextPage: false })).toBe("vazio");
  });
});
