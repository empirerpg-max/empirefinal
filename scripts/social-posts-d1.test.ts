import { test, expect, beforeEach } from "bun:test";
// Leitura do Social pelo D1 (fase 4, Task 3) — COMPARADOR: com as MESMAS abas falsas,
// o caminho antigo (planilha, copiado literalmente do socialController de antes da
// troca) e o novo (D1) têm de devolver o MESMO JSON, campo a campo E na mesma ordem
// das chaves (JSON.stringify igual). Prova de que trocar a fonte não muda a resposta.
// Uso: bash scripts/rodar-testes-isolados.sh scripts/social-posts-d1.test.ts
import { instalarFakeD1 } from "./helpers/fakeD1";
const R = new URL("../backend/src/", import.meta.url).pathname;
const { googleSheetsService, normalizeText, normalizeComparison } = await import(R + "services/googleSheetsService.ts");
const C = await import(R + "controllers/socialController.ts");
const S = await import(R + "services/socialDbService.ts");

// ---------- dados falsos das 4 abas (cabeçalho na linha 1, linhas de verdade abaixo) ----------
const MAT = JSON.stringify({ tipo: "album", titulo: "Vidro", artista: "Nova", capaUrl: "c.jpg", topicId: "T1" });
const AUD = JSON.stringify({ titulo: "Faixa", artista: "Nova", url: "a.mp3", topicId: "T2", startSec: 12, durationSec: 30 });
const EXTRA = JSON.stringify(["x1.jpg", "x2.jpg"]);
const P = (id: string, tipo: string, autor: string, data: string, extra: Partial<Record<number, string>> = {}) => {
  const r = [id, tipo, "", autor, "texto " + id, "", JSON.stringify({ likes: 1, comments: 2, shares: 0, likedBy: ["1"] }), data, "77", "", "", "", ""];
  for (const [i, v] of Object.entries(extra)) r[+i] = v as string;
  return r;
};
const POSTS = (): string[][] => [
  ["1. ID", "tipo", "subtipo", "autor", "texto", "media", "analytics", "data", "tg", "mt", "mat", "extra", "audio"],
  P("p-1", "Instagram", "Nova Valente", "2026-12-01T10:00:00.000Z", { 2: "Feed", 5: "u.jpg", 9: "video", 10: MAT, 11: EXTRA, 12: AUD }),
  P("p-2", "Twitter", "Pitchfork", "2026-12-05T10:00:00.000Z"), // com perfil
  P("p-3", "Instagram", "Autor Sem Perfil", "2026-12-03T10:00:00.000Z", { 6: "{lixo" }), // sem perfil + analytics ruim
  ["", "", "", "p-x", "Instagram", "Feed", "Nova", "oi", "u.jpg", "{}", "2026-12-09T10:00:00.000Z", "77", ""], // deslocada: o leitor descarta
  P("p-4", "Instagram", "  nova   valente ", "2026-12-04T10:00:00.000Z", { 4: "acentuação" }), // perfil casa por normalização
  [], // linha em branco
  ["", "", "", "", "lixo órfão"],
  P("p-5", "Instagram", "Nova Valente", "2026-11-20T10:00:00.000Z", { 10: "{}", 11: "[]", 12: '{"titulo":"sem url"}' }),
  P("p-6", "Instagram", "Nova Valente", ""), // data vazia vai para o fim
];
const COMENTARIOS = (): string[][] => [
  ["postId", "autor", "texto", "data", "tg"],
  ["p-1", "Kai", "legal", "2026-12-02T10:00:00.000Z", "77"],
  ["p-2", "Bia", "outro", "2026-12-02T11:00:00.000Z", ""],
  ["p-1", "Ana", "tb achei", "2026-12-01T12:00:00.000Z", "88"], // data MAIS ANTIGA depois na aba: ordem é a da aba
  ["p-1", "Zé", "sem tg", "2026-12-03T10:00:00.000Z"],
];
const PERFIS = (): string[][] => [
  ["artista", "rede", "handle", "bio", "avatar", "tg", "seguidores", "seguindo"],
  ["Nova Valente", "Instagram", "@nova", "bio", "n.jpg", "77", "1.234", "10"],
  ["Pitchfork", "Twitter", "@pf", "música", "pf.jpg", "Todos", "10.000.000", "1.234"],
  ["Nova Valente", "Twitter", "@nova_tw", "", "", "77", "", ""],
];
const NEWS = (): string[][] => [
  ["id", "titulo", "conteudo", "imagem", "autor", "data", "tg", "ot", "oi", "os"],
  ["n-1", "Velha", "texto", "i1.jpg", "Pitchfork", "2026-11-01T00:00:00.000Z", "9", "", "", ""],
  ["n-2", "Nova", "texto", "i2.jpg", "TMZ", "2026-12-03T00:00:00.000Z", "9", "tour", "t-1", "2"],
  ["", "sem id", "x"],
  ["n-3", "Do meio", "texto", "", "MTV", "2026-11-15T00:00:00.000Z", ""],
];

// ---------- caminho ANTIGO, copiado literalmente do controller (frozen) ----------
function parseAnalytics(raw: string) {
  try {
    const parsed = JSON.parse(raw || "{}");
    return {
      likes: Number(parsed.likes) || 0,
      comments: Number(parsed.comments) || 0,
      shares: Number(parsed.shares) || 0,
      likedBy: Array.isArray(parsed.likedBy) ? parsed.likedBy.map((x: unknown) => String(x)) : undefined,
    };
  } catch {
    return { likes: 0, comments: 0, shares: 0 };
  }
}
function parseMaterial(raw: string) {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.titulo || !parsed.topicId) return undefined;
    return {
      tipo: parsed.tipo === "album" ? "album" : "musica",
      titulo: String(parsed.titulo),
      artista: String(parsed.artista || ""),
      capaUrl: parsed.capaUrl ? String(parsed.capaUrl) : undefined,
      topicId: String(parsed.topicId),
    };
  } catch {
    return undefined;
  }
}
function parseExtraMedia(raw: string) {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return undefined;
    const urls = parsed.map((x) => String(x)).filter(Boolean);
    return urls.length ? urls : undefined;
  } catch {
    return undefined;
  }
}
function parseAudio(raw: string) {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.url) return undefined;
    return {
      titulo: String(parsed.titulo || ""),
      artista: String(parsed.artista || ""),
      url: String(parsed.url),
      topicId: String(parsed.topicId || ""),
      startSec: Number(parsed.startSec) || 0,
      durationSec: Math.min(10, Number(parsed.durationSec) || 10),
    };
  } catch {
    return undefined;
  }
}
const parseNumeroBR = (v: string) => parseFloat(normalizeText(v).replace(/\./g, "").replace(",", ".")) || 0;
const readRows = (rows: string[][]) => rows.slice(1).filter((row) => row.some((cell) => normalizeText(cell)));

function antigoPosts(postsAba: string[][], perfisAba: string[][]) {
  const postsRows = readRows(postsAba);
  const perfisRows = readRows(perfisAba);
  const posts = postsRows
    .map((row) => {
      const id = normalizeText(row[0]);
      const tipo = normalizeText(row[1]);
      const autor = normalizeText(row[3]);
      const perfil = perfisRows.find(
        (p) => normalizeComparison(p[0]) === normalizeComparison(autor) && normalizeComparison(p[1]) === normalizeComparison(tipo),
      );
      return {
        id,
        tipo,
        subtipo: normalizeText(row[2]) || undefined,
        autor,
        handle: perfil ? normalizeText(perfil[2]) : undefined,
        avatar: perfil ? normalizeText(perfil[4]) : undefined,
        texto: normalizeText(row[4]),
        media_url: normalizeText(row[5]) || undefined,
        analytics: parseAnalytics(row[6]),
        data: normalizeText(row[7]),
        telegram_id: normalizeText(row[8]) || undefined,
        media_tipo: normalizeText(row[9]) || undefined,
        material: parseMaterial(row[10]),
        extra_media: parseExtraMedia(row[11]),
        audio: parseAudio(row[12]),
      };
    })
    .filter((p) => p.id);
  posts.sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());
  return posts;
}
function antigoComentarios(aba: string[][], postId: string) {
  return aba
    .map((row, i) => ({ row, rowIndex: i + 1 }))
    .filter(({ row, rowIndex }) => rowIndex > 1 && normalizeText(row[0]) === postId)
    .map(({ row, rowIndex }) => ({
      autor: normalizeText(row[1]),
      texto: normalizeText(row[2]),
      data: normalizeText(row[3]),
      telegram_id: normalizeText(row[4]) || undefined,
      rowIndex,
    }));
}
function antigoPerfis(aba: string[][]) {
  return readRows(aba).map((row) => {
    const avatarUrl = normalizeText(row[4]);
    return {
      artista: normalizeText(row[0]),
      rede: normalizeText(row[1]),
      handle: normalizeText(row[2]),
      bio: normalizeText(row[3]),
      avatar_url: avatarUrl,
      avatar: avatarUrl,
      foto: avatarUrl,
      telegramId: normalizeText(row[5]),
      seguidores: parseNumeroBR(row[6]),
      seguindo: parseNumeroBR(row[7]),
    };
  });
}
function antigoNews(aba: string[][]) {
  const news = readRows(aba)
    .map((row) => ({
      id: normalizeText(row[0]),
      titulo: normalizeText(row[1]),
      conteudo: normalizeText(row[2]),
      imagem: normalizeText(row[3]),
      autor: normalizeText(row[4]),
      data: normalizeText(row[5]),
      telegramId: normalizeText(row[6]),
      origemTipo: normalizeText(row[7]) || undefined,
      origemId: normalizeText(row[8]) || undefined,
      origemShow: normalizeText(row[9]) || undefined,
    }))
    .filter((n) => n.id);
  news.sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());
  return news;
}

// ---------- planilha falsa e ligação ----------
let abas: Record<string, string[][]>;
let leituras = 0;
const original = googleSheetsService.usuarios.readValues;
let sqlite: ReturnType<typeof instalarFakeD1>;
beforeEach(() => {
  abas = { SOCIAL_POSTS: POSTS(), SOCIAL_COMMENTS: COMENTARIOS(), SOCIAL_PERFIS: PERFIS(), SOCIAL_NEWS: NEWS() };
  leituras = 0;
  googleSheetsService.usuarios.readValues = (async (aba: string) => {
    leituras++;
    return abas[aba] ?? [];
  }) as typeof original;
  sqlite = instalarFakeD1();
  S._zerarCacheSocialParaTeste();
});

async function migrarELigar() {
  const r = await S.migrarSocialDasAbas({
    posts: abas.SOCIAL_POSTS, comentarios: abas.SOCIAL_COMMENTS, perfis: abas.SOCIAL_PERFIS, news: abas.SOCIAL_NEWS,
  });
  expect(r.conferido).toBe(true);
  await S.definirLeituraSocialNoD1(true);
  S._zerarCacheSocialParaTeste();
  leituras = 0;
}
const corpo = async (res: Response) => res.text();
const jPosts = () => C.getSocialPostsController().then(corpo);
const jComentarios = (id: string) => C.getSocialComentariosController(new Request(`http://x/api/social/comentarios?postId=${id}`)).then(corpo);
const jPerfis = () => C.getSocialPerfisController().then(corpo);
const jNews = () => C.getSocialNewsController().then(corpo);

test("sem o D1 ligado, o Social lê a planilha (caminho de hoje, intacto)", async () => {
  expect(await jPosts()).toBe(JSON.stringify(antigoPosts(abas.SOCIAL_POSTS, abas.SOCIAL_PERFIS)));
  expect(leituras).toBeGreaterThan(0);
});

test("o JSON dos posts é idêntico ao do caminho da planilha (mesma ordem de chaves)", async () => {
  const antigo = JSON.stringify(antigoPosts(abas.SOCIAL_POSTS, abas.SOCIAL_PERFIS));
  await migrarELigar();
  const novo = await jPosts();
  expect(leituras).toBe(0); // e sem tocar na planilha: é esse o ganho
  expect(novo).toBe(antigo);
  expect(JSON.parse(novo).map((p: { id: string }) => p.id)).toEqual(["p-2", "p-4", "p-3", "p-1", "p-5", "p-6"]);
});

test("post sem perfil na rede: handle e avatar continuam ausentes", async () => {
  await migrarELigar();
  const posts = JSON.parse(await jPosts());
  const p = posts.find((x: { id: string }) => x.id === "p-3");
  expect("handle" in p).toBe(false);
  expect("avatar" in p).toBe(false);
  const comPerfil = posts.find((x: { id: string }) => x.id === "p-2");
  expect(comPerfil.handle).toBe("@pf");
});

test("ordem: mais recente primeiro, igual ao sort de hoje", async () => {
  await migrarELigar();
  const ids = JSON.parse(await jPosts()).map((p: { id: string }) => p.id);
  const esperado = antigoPosts(abas.SOCIAL_POSTS, abas.SOCIAL_PERFIS).map((p) => p.id);
  expect(ids).toEqual(esperado);
});

test("comentários de um post: mesmo JSON, inclusive rowIndex", async () => {
  const antigo = [await jComentarios("p-1"), await jComentarios("p-2"), await jComentarios("nao-existe")];
  expect(antigo[0]).toBe(JSON.stringify(antigoComentarios(abas.SOCIAL_COMMENTS, "p-1")));
  await migrarELigar();
  expect([await jComentarios("p-1"), await jComentarios("p-2"), await jComentarios("nao-existe")]).toEqual(antigo);
  expect(leituras).toBe(0);
  expect(JSON.parse(await jComentarios("p-1")).map((c: { rowIndex: number }) => c.rowIndex)).toEqual([2, 4, 5]);
});

// Task 6: seguidores de artista agora é calculado (contadores), não o número da aba; só o de perfil de
// mídia ("Todos") segue igual à planilha. A comparação ignora o de artista (coberto em social-seguidores).
const semSeguidoresDeArtista = (json: string): string =>
  JSON.stringify((JSON.parse(json) as { telegramId: string; seguidores: number }[]).map((p) => (p.telegramId === "Todos" ? p : { ...p, seguidores: 0 })));

test("perfis e news: mesmo JSON (seguidores já convertidos)", async () => {
  const [aPerfis, aNews] = [await jPerfis(), await jNews()];
  expect(aPerfis).toBe(JSON.stringify(antigoPerfis(abas.SOCIAL_PERFIS)));
  expect(aNews).toBe(JSON.stringify(antigoNews(abas.SOCIAL_NEWS)));
  await migrarELigar();
  expect(semSeguidoresDeArtista(await jPerfis())).toBe(semSeguidoresDeArtista(aPerfis));
  expect(await jNews()).toBe(aNews);
  expect(leituras).toBe(0);
  expect(JSON.parse(aPerfis)[1].seguidores).toBe(10_000_000);
});

test("lerPostsDoD1 pagina por cursor, na ordem de data e na de atividade", async () => {
  await migrarELigar();
  const todos = (await S.lerPostsDoD1()).itens.map((p: { id: string }) => p.id);
  const a = await S.lerPostsDoD1({ limite: 2 });
  expect(a.itens.map((p: { id: string }) => p.id)).toEqual(todos.slice(0, 2));
  expect(a.proximoCursor).not.toBeNull();
  const b = await S.lerPostsDoD1({ limite: 2, cursor: a.proximoCursor });
  expect(b.itens.map((p: { id: string }) => p.id)).toEqual(todos.slice(2, 4));
  const ultima = await S.lerPostsDoD1({ limite: 10, cursor: b.proximoCursor });
  expect(ultima.itens.map((p: { id: string }) => p.id)).toEqual(todos.slice(4));
  expect(ultima.proximoCursor).toBeNull();
  const porAtividade = await S.lerPostsDoD1({ ordem: "atividade" });
  expect(porAtividade.itens.map((p: { id: string }) => p.id)).toEqual(todos);
  const doAutor = await S.lerPostsDoD1({ autor: "nova valente", rede: "instagram" });
  expect(doAutor.itens.map((p: { id: string }) => p.id)).toEqual(["p-4", "p-1", "p-5", "p-6"]);
});

test("as consultas de posts usam índice (sem SCAN do corpo da tabela)", async () => {
  await migrarELigar();
  const plano = (sql: string) =>
    (sqlite.query("EXPLAIN QUERY PLAN " + sql).all() as { detail: string }[]).map((p) => p.detail).join(" | ");
  expect(plano("SELECT * FROM social_post ORDER BY data_ms DESC, id DESC LIMIT 20")).toMatch(/idx_social_post_data/);
  expect(plano("SELECT * FROM social_post ORDER BY ultima_atividade_ms DESC, id DESC LIMIT 20")).toMatch(/idx_social_post_atividade/);
  expect(plano("SELECT * FROM social_comentario WHERE post_id = 'p-1' ORDER BY linha")).toMatch(/idx_social_comentario_post/);
});

test("filtro por rede/subtipo usa índice que cobre WHERE e ORDER BY (SQL de produção, sem SCAN de tabela nem B-tree de ordenação)", async () => {
  await migrarELigar();
  // pega o SQL e os argumentos que `lerPostsDoD1` MANDA ao banco (não uma cópia escrita à mão: foi o ORDER BY copiado
  // errado, `id DESC` em vez de `linha ASC`, que deixou esse furo passar)
  const g = globalThis as unknown as { __CATALOGO_DB__: { prepare: (s: string) => { bind: (...a: unknown[]) => unknown } } };
  const prepOriginal = g.__CATALOGO_DB__.prepare;
  const capturados: { sql: string; args: unknown[] }[] = [];
  g.__CATALOGO_DB__.prepare = (sql: string) => {
    const st = prepOriginal(sql);
    return { ...st, bind: (...args: unknown[]) => { capturados.push({ sql, args }); return st.bind(...args); } } as never;
  };
  const planoDe = async (opts: Parameters<typeof S.lerPostsDoD1>[0]) => {
    capturados.length = 0;
    await S.lerPostsDoD1(opts);
    const c = capturados.find((x) => /FROM social_post/.test(x.sql) && /ORDER BY/.test(x.sql) && !/FROM social_perfil/.test(x.sql))!;
    expect(c.sql).toMatch(/ORDER BY (data_ms|ultima_atividade_ms) DESC, linha ASC/); // o ORDER BY é o de produção
    return (sqlite.query("EXPLAIN QUERY PLAN " + c.sql).all(...(c.args as never[])) as { detail: string }[]).map((p) => p.detail).join(" | ");
  };
  const cursor = "1780000000000:3";
  const casos: [string, Parameters<typeof S.lerPostsDoD1>[0], RegExp][] = [
    ["rede + data", { rede: "TikTok", ordem: "data", limite: 20 }, /idx_social_post_rede_data/],
    ["rede + atividade", { rede: "TikTok", ordem: "atividade", limite: 20 }, /idx_social_post_rede_atividade/],
    ["rede + data + cursor", { rede: "TikTok", ordem: "data", limite: 20, cursor }, /idx_social_post_rede_data/],
    ["rede + atividade + cursor", { rede: "Twitter", ordem: "atividade", limite: 20, cursor }, /idx_social_post_rede_atividade/],
    ["rede + subtipo + desde (fileira de Stories)", { rede: "Instagram", subtipo: "Story", desde: 1, ordem: "data" }, /idx_social_post_rede_data/],
  ];
  for (const [nome, opts, indice] of casos) {
    const plano = await planoDe(opts);
    expect({ nome, plano }).toEqual({ nome, plano: expect.stringMatching(indice) });
    expect({ nome, plano }).toEqual({ nome, plano: expect.not.stringMatching(/SCAN social_post(?! USING)|USE TEMP B-TREE/) });
  }
  g.__CATALOGO_DB__.prepare = prepOriginal;
});

test("perfil do jogador na rede (curtir resolve artista+rede) usa índice que cobre WHERE e ORDER BY", async () => {
  await migrarELigar();
  const g = globalThis as unknown as { __CATALOGO_DB__: { prepare: (s: string) => { bind: (...a: unknown[]) => unknown } } };
  const prepOriginal = g.__CATALOGO_DB__.prepare;
  const capturados: { sql: string; args: unknown[] }[] = [];
  g.__CATALOGO_DB__.prepare = (sql: string) => {
    const st = prepOriginal(sql);
    return { ...st, bind: (...args: unknown[]) => { capturados.push({ sql, args }); return st.bind(...args); } } as never;
  };
  try {
    expect((await S.perfilDoJogadorNaRede("77", "instagram", "@nova"))?.artista).toBe("Nova Valente");
  } finally {
    g.__CATALOGO_DB__.prepare = prepOriginal;
  }
  const c = capturados.find((x) => /FROM social_perfil WHERE telegram_id/.test(x.sql))!;
  expect(c.sql).toMatch(/ORDER BY linha/); // o ORDER BY é o de produção
  const plano = (sqlite.query("EXPLAIN QUERY PLAN " + c.sql).all(...(c.args as never[])) as { detail: string }[]).map((p) => p.detail).join(" | ");
  expect(plano).toMatch(/idx_social_perfil_jogador/);
  expect(plano).not.toMatch(/SCAN social_perfil(?! USING)|USE TEMP B-TREE/);
});

test("filtro por rede continua sem diferenciar caixa e traz o que trazia (aba Vídeos: TikTok)", async () => {
  await migrarELigar();
  sqlite.query("INSERT INTO social_post (id, tipo, subtipo, autor, autor_norm, texto, media_url, analytics_json, data, telegram_id, media_tipo, material_json, extra_media_json, audio_json, ultima_atividade_ms, data_ms, linha) VALUES ('p-tt', 'TikTok', '', 'Nova', 'nova', 't', '', '{}', '', '77', 'video', '', '', '', 5, 5, 99)").run();
  for (const rede of ["TikTok", "tiktok", "TIKTOK"]) {
    expect((await S.lerPostsDoD1({ rede, ordem: "data" })).itens.map((p: { id: string }) => p.id)).toEqual(["p-tt"]);
    expect((await S.lerPostsDoD1({ rede, ordem: "atividade" })).itens.map((p: { id: string }) => p.id)).toEqual(["p-tt"]);
  }
  expect((await S.lerPostsDoD1({ rede: "instagram", subtipo: "feed" })).itens.map((p: { id: string }) => p.id)).toEqual(["p-1"]);
});

// ---------- queda: D1 vazio ou com erro cai na planilha ----------
test("D1 ligado mas vazio (ninguém migrou): cai na planilha com o mesmo JSON", async () => {
  const antigo = [await jPosts(), await jPerfis(), await jNews(), await jComentarios("p-1")];
  await S.garantirTabelasSocial();
  sqlite.query("INSERT OR REPLACE INTO catalogo_estado_aba (aba, estado, atualizado_em_ms) VALUES ('Social', 'on', ?)").run(Date.now());
  S._zerarCacheSocialParaTeste();
  leituras = 0;
  expect([await jPosts(), await jPerfis(), await jNews(), await jComentarios("p-1")]).toEqual(antigo);
  expect(leituras).toBeGreaterThan(0);
});

test("D1 que lança erro na consulta: a resposta é a da planilha, com o mesmo JSON", async () => {
  const antigo = [await jPosts(), await jPerfis(), await jNews(), await jComentarios("p-1")];
  await migrarELigar();
  const g = globalThis as unknown as { __CATALOGO_DB__: { prepare: (s: string) => unknown } };
  const prepOriginal = g.__CATALOGO_DB__.prepare;
  g.__CATALOGO_DB__.prepare = (s: string) => {
    if (/FROM social_/.test(s)) throw new Error("D1 fora do ar");
    return prepOriginal(s);
  };
  const novo = [await jPosts(), await jPerfis(), await jNews(), await jComentarios("p-1")];
  g.__CATALOGO_DB__.prepare = prepOriginal;
  expect(novo).toEqual(antigo);
  expect(leituras).toBeGreaterThan(0);
});

// ---------- empate de data: o sort de hoje é ESTÁVEL (ordem da planilha, crescente) ----------
test("três posts na mesma data ao milissegundo: mesma ordem do caminho antigo (linha ASC, não id)", async () => {
  const D = "2026-12-07T10:00:00.000Z";
  abas.SOCIAL_POSTS = [
    POSTS()[0],
    P("p-1", "Instagram", "Nova Valente", "2026-12-01T10:00:00.000Z"), // linha 2
    P("p-2", "Instagram", "Nova Valente", "2026-12-09T10:00:00.000Z"), // linha 3
    P("p-z", "Instagram", "Nova Valente", D), // linha 4
    P("p-a", "Instagram", "Nova Valente", D), // linha 5
    P("p-m", "Instagram", "Nova Valente", D), // linha 6
  ];
  const antigo = JSON.stringify(antigoPosts(abas.SOCIAL_POSTS, abas.SOCIAL_PERFIS));
  expect(JSON.parse(antigo).map((p: { id: string }) => p.id)).toEqual(["p-2", "p-z", "p-a", "p-m", "p-1"]);
  await migrarELigar();
  expect(await jPosts()).toBe(antigo);
  // a paginação também respeita o desempate (cursor por linha)
  const a = await S.lerPostsDoD1({ limite: 2 });
  const b = await S.lerPostsDoD1({ limite: 2, cursor: a.proximoCursor });
  expect([...a.itens, ...b.itens].map((p: { id: string }) => p.id)).toEqual(["p-2", "p-z", "p-a", "p-m"]);
});

// ---------- P5 (rodada 1): a planilha paginada (Task 4) × o caminho antigo copiado literalmente ----------
// Com o estado `off` o servidor responde pela planilha. As páginas juntas (`montarPostsDaPlanilha` +
// `paginarPostsDaPlanilha`) têm de dar, byte a byte, a lista do `antigoPosts`: mesma ordem, mesmo JSON,
// com a aba bagunçada de sempre (linha deslocada, em branco, órfã, sem perfil, data vazia).
async function paginasJuntas(qs: string, limite: number): Promise<unknown[]> {
  const juntos: unknown[] = [];
  let cursor: string | null = null;
  for (let i = 0; i < 20; i++) {
    const r: { itens: unknown[]; proximoCursor: string | null } = await (
      await C.getSocialPostsController(new Request(`http://x/api/social/posts?limite=${limite}${qs}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`))
    ).json();
    juntos.push(...r.itens);
    cursor = r.proximoCursor;
    if (!cursor) return juntos;
  }
  throw new Error("paginação não terminou");
}

test("P5: planilha paginada (qualquer tamanho de página) = lista do caminho antigo, byte a byte", async () => {
  // três posts no MESMO milissegundo de p-2: a fronteira de página cai no empate (a ordem do antigo é a da linha)
  abas.SOCIAL_POSTS.push(P("p-e1", "Twitter", "Pitchfork", "2026-12-05T10:00:00.000Z"), P("p-e2", "Twitter", "Pitchfork", "2026-12-05T10:00:00.000Z"));
  const antigo = antigoPosts(abas.SOCIAL_POSTS, abas.SOCIAL_PERFIS);
  expect(antigo.length).toBeGreaterThan(3);
  for (const limite of [1, 2, 3, 100]) {
    expect(JSON.stringify(await paginasJuntas("", limite))).toBe(JSON.stringify(antigo));
  }
});

test("P5: filtros autor=, rede=, subtipo= e id= da planilha = o filtro do caminho antigo", async () => {
  const antigo = antigoPosts(abas.SOCIAL_POSTS, abas.SOCIAL_PERFIS);
  const so = (f: (p: (typeof antigo)[number]) => boolean) => JSON.stringify(antigo.filter(f));
  expect(JSON.stringify(await paginasJuntas("&autor=Nova%20Valente", 2))).toBe(so((p) => normalizeComparison(p.autor) === normalizeComparison("Nova Valente")));
  expect(JSON.stringify(await paginasJuntas("&rede=Twitter", 1))).toBe(so((p) => p.tipo === "Twitter"));
  expect(JSON.stringify(await paginasJuntas("&subtipo=Feed", 2))).toBe(so((p) => p.subtipo === "Feed"));
  expect(JSON.stringify(await paginasJuntas("&id=p-3", 5))).toBe(so((p) => p.id === "p-3"));
});
