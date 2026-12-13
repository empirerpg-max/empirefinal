import { test, expect, beforeEach } from "bun:test";
// Uso: bash scripts/rodar-testes-isolados.sh scripts/social-explorar-d1.test.ts
import { instalarFakeD1 } from "./helpers/fakeD1";
const R = new URL("../backend/src/", import.meta.url).pathname;
const { googleSheetsService } = await import(R + "services/googleSheetsService.ts");
const S = await import(R + "services/socialDbService.ts");

const EXPLORAR = { redes: ["Instagram", "TikTok"], semSubtipo: "Story", comMidia: true, semPerfis: true, ordem: "data" as const };

// ---------- dados falsos (cabeçalho na linha 1) ----------
const CAB_POSTS = ["1. ID", "tipo", "subtipo", "autor", "texto", "media", "analytics", "data", "tg", "mt", "mat", "extra", "audio"];
const P = (id: string, tipo: string, autor: string, data: string, extra: Partial<Record<number, string>> = {}) => {
  const r = [id, tipo, "", autor, "texto " + id, "", JSON.stringify({ likes: 1, comments: 0, shares: 0, likedBy: [] }), data, "77", "", "", "", ""];
  for (const [i, v] of Object.entries(extra)) r[+i] = v as string;
  return r;
};
const FOTO = { 5: "foto.jpg" };
// Elegíveis: e1, e2, e6. Fora: e3 (Story), e4 (sem mídia), e5 (Twitter).
const POSTS_MISTOS = (): string[][] => [
  CAB_POSTS,
  P("e1", "Instagram", "Nova Valente", "2026-12-10T10:00:00.000Z", { ...FOTO, 2: "Feed" }),
  P("e2", "TikTok", "Nova Valente", "2026-12-09T10:00:00.000Z", { 5: "video.mp4", 9: "video" }),
  P("e3", "Instagram", "Nova Valente", "2026-12-11T10:00:00.000Z", { ...FOTO, 2: "Story" }),
  P("e4", "Instagram", "Nova Valente", "2026-12-08T10:00:00.000Z", { 2: "Feed" }),
  P("e5", "Twitter", "Nova Valente", "2026-12-12T10:00:00.000Z", FOTO),
  P("e6", "instagram", "Nova Valente", "2026-12-07T10:00:00.000Z", FOTO), // caixa trocada: ainda é Instagram
];
const IDS_ELEGIVEIS = ["e1", "e2", "e6"];
const PERFIS = (): string[][] => [
  ["artista", "rede", "handle", "bio", "avatar", "tg", "seguidores", "seguindo"],
  ["Nova Valente", "Instagram", "@nova", "bio", "n.jpg", "77", "1", "1"],
  ["Nova Valente", "TikTok", "@nova_tt", "", "t.jpg", "77", "", ""],
];

let abas: Record<string, string[][]>;
const original = googleSheetsService.usuarios.readValues;
beforeEach(() => {
  abas = { SOCIAL_POSTS: POSTS_MISTOS(), SOCIAL_COMMENTS: [["postId", "autor", "texto", "data", "tg"]], SOCIAL_PERFIS: PERFIS(), SOCIAL_NEWS: [["id"]] };
  googleSheetsService.usuarios.readValues = (async (aba: string) => abas[aba] ?? []) as typeof original;
  instalarFakeD1();
  S._zerarCacheSocialParaTeste();
});

async function migrarELigar() {
  const r = await S.migrarSocialDasAbas({
    posts: abas.SOCIAL_POSTS, comentarios: abas.SOCIAL_COMMENTS, perfis: abas.SOCIAL_PERFIS, news: abas.SOCIAL_NEWS,
  });
  expect(r.conferido).toBe(true);
  await S.definirLeituraSocialNoD1(true);
  S._zerarCacheSocialParaTeste();
}

test("CATRACA: a consulta do Explorar usa UNION ALL por rede, nunca IN", () => {
  const { sql } = S.montarSqlPosts({ ...EXPLORAR, limite: 30 });
  expect(sql).toContain("UNION ALL");
  expect(sql).not.toMatch(/\bIN\s*\(/i); // `IN` cega idx_social_post_rede_data: 10x mais linhas lidas
  expect(sql.match(/lower\(tipo\) = lower\(\?\)/g)).toHaveLength(2);
  expect(sql).not.toContain("social_perfil"); // semPerfis: a 2a consulta não acontece
});

test("com semPerfis a resposta não traz handle nem avatar", async () => {
  await migrarELigar();
  const r = await S.lerPostsDoD1({ ...EXPLORAR, limite: 30 });
  expect(r.itens.length).toBeGreaterThan(0);
  for (const p of r.itens) {
    expect(p.handle).toBeUndefined();
    expect(p.avatar).toBeUndefined();
  }
  // e sem semPerfis o perfil que casaria vem preenchido (prova de que o teste acima enxerga a diferença)
  const comPerfis = await S.lerPostsDoD1({ ...EXPLORAR, semPerfis: false, limite: 30 });
  expect(comPerfis.itens.find((p: any) => p.id === "e1")?.handle).toBe("@nova");
});

test("Story e post sem mídia não saem, nem com rede certa", async () => {
  await migrarELigar();
  const ids = (await S.lerPostsDoD1({ ...EXPLORAR, limite: 30 })).itens.map((p: any) => p.id);
  expect(ids).not.toContain("e3");
  expect(ids).not.toContain("e4");
});

test("Twitter não sai", async () => {
  await migrarELigar();
  const r = await S.lerPostsDoD1({ ...EXPLORAR, limite: 30 });
  expect(r.itens.map((p: any) => p.id)).not.toContain("e5");
  expect(r.itens.every((p: any) => p.tipo.toLowerCase() !== "twitter")).toBe(true);
});

test("ordem é por data, mais recente primeiro, com as duas redes intercaladas", async () => {
  await migrarELigar();
  const r = await S.lerPostsDoD1({ ...EXPLORAR, limite: 30 });
  expect(r.itens.map((p: any) => p.id)).toEqual(["e1", "e2", "e6"]); // IG, TT, IG
  expect(r.proximoCursor).toBeNull();
});

test("REVIEW FOCUS 1: empate de data_ms entre redes na virada da página não repete nem perde id", async () => {
  // 7 posts, 3 com a MESMA data_ms (Instagram, TikTok, Instagram); páginas de 3.
  const T = "2026-12-05T10:00:00.000Z";
  abas.SOCIAL_POSTS = [
    CAB_POSTS,
    P("t1", "Instagram", "A", "2026-12-09T10:00:00.000Z", FOTO),
    P("t2", "TikTok", "A", "2026-12-08T10:00:00.000Z", FOTO),
    P("t3", "Instagram", "A", T, FOTO),
    P("t4", "TikTok", "A", T, FOTO),
    P("t5", "Instagram", "A", T, FOTO),
    P("t6", "TikTok", "A", "2026-12-02T10:00:00.000Z", FOTO),
    P("t7", "Instagram", "A", "2026-12-01T10:00:00.000Z", FOTO),
  ];
  await migrarELigar();
  const vistos: string[] = [];
  let cursor: string | null = null;
  for (let i = 0; i < 6; i++) {
    const r: { itens: any[]; proximoCursor: string | null } = await S.lerPostsDoD1({ ...EXPLORAR, limite: 3, cursor });
    vistos.push(...r.itens.map((p) => p.id));
    cursor = r.proximoCursor;
    if (!cursor) break;
  }
  expect(vistos).toEqual(["t1", "t2", "t3", "t4", "t5", "t6", "t7"]); // empate desfeito pela linha, sem repetir nem pular
});

// ---------- Task 4: a rota ----------
const C = await import(R + "controllers/socialController.ts");
const pedir = async (qs: string) =>
  (await (await C.getSocialPostsController(new Request("http://x/api/social/posts?" + qs))).json()) as { itens: any[]; proximoCursor: string | null };
const QS_EXPLORAR = "redes=Instagram,TikTok&semSubtipo=Story&comMidia=1&semPerfis=1&ordem=data&limite=30";

test("a rota aceita os parâmetros do Explorar e devolve só quem pode entrar", async () => {
  await migrarELigar();
  const r = await pedir(QS_EXPLORAR);
  expect(r.itens.map((p) => p.id).sort()).toEqual(IDS_ELEGIVEIS);
  expect(r.itens.every((p) => p.handle === undefined && p.avatar === undefined)).toBe(true);
});

test("REVIEW FOCUS 4: com a leitura na PLANILHA (sem migrarELigar) o filtro é o mesmo", async () => {
  const daPlanilha = await pedir(QS_EXPLORAR); // D1 desligado: cai em paginarPostsDaPlanilha
  expect(daPlanilha.itens.map((p) => p.id)).toEqual(["e1", "e2", "e6"]); // nenhum Story, sem mídia ou Twitter
  S._zerarCacheSocialParaTeste();
  await migrarELigar();
  const doD1 = await pedir(QS_EXPLORAR);
  expect(daPlanilha.itens.map((p) => p.id)).toEqual(doD1.itens.map((p) => p.id));
});

test("planilha: o cursor na virada com empate de data não repete nem perde id", async () => {
  const T = "2026-12-05T10:00:00.000Z";
  abas.SOCIAL_POSTS = [
    CAB_POSTS,
    P("t1", "Instagram", "A", "2026-12-09T10:00:00.000Z", FOTO),
    P("t2", "TikTok", "A", T, FOTO),
    P("t3", "Instagram", "A", T, FOTO),
    P("t4", "TikTok", "A", T, FOTO),
    P("t5", "Instagram", "A", "2026-12-01T10:00:00.000Z", FOTO),
  ];
  const vistos: string[] = [];
  let cursor = "";
  for (let i = 0; i < 6; i++) {
    const r = await pedir(QS_EXPLORAR.replace("limite=30", "limite=2") + (cursor ? `&cursor=${cursor}` : ""));
    vistos.push(...r.itens.map((p) => p.id));
    if (!r.proximoCursor) break;
    cursor = r.proximoCursor;
  }
  expect(vistos).toEqual(["t1", "t2", "t3", "t4", "t5"]);
});

test("parâmetro torto não derruba nem alarga: redes desconhecida devolve vazio", async () => {
  await migrarELigar();
  expect((await pedir("redes=Orkut&comMidia=1&limite=30")).itens).toEqual([]);
  S._zerarCacheSocialParaTeste();
  await S.definirLeituraSocialNoD1(false);
  S._zerarCacheSocialParaTeste();
  expect((await pedir("redes=Orkut&comMidia=1&limite=30")).itens).toEqual([]); // planilha também
  expect((await pedir("redes=,,&comMidia=1&limite=30")).itens.length).toBeGreaterThan(0); // lista só de vírgulas = sem filtro de rede
});

// ---------- achados da revisão de 14/12 ----------

test("redes repetida não multiplica a leitura: cada post sai uma vez só", async () => {
  await migrarELigar();
  // Sem dedupe, cada repetição vira um ramo de UNION ALL: o mesmo post sai 3x e o cursor
  // pula por cima de posts que o cliente nunca viu. Achado da revisão de 14/12.
  const r = await pedir("redes=Instagram,Instagram,Instagram&comMidia=1&semPerfis=1&limite=30");
  const ids = r.itens.map((p) => p.id);
  expect(ids).toEqual([...new Set(ids)]);
  const so1 = await pedir("redes=Instagram&comMidia=1&semPerfis=1&limite=30");
  expect(ids).toEqual(so1.itens.map((p) => p.id));
  // Maiúscula/minúscula diferente também é a mesma rede.
  const misto = await pedir("redes=Instagram,instagram,INSTAGRAM&comMidia=1&semPerfis=1&limite=30");
  expect(misto.itens.map((p) => p.id)).toEqual(ids);
});

test("redes tem teto: a rota é pública e cada rede é um ramo da consulta", () => {
  // 200 nomes não podem virar 200 ramos de UNION ALL na rota cujo projeto inteiro é orçamento de leitura.
  const muitas = Array.from({ length: 200 }, (_, i) => "Rede" + i).join(",");
  const { sql } = S.montarSqlPosts({ redes: muitas.split(","), ordem: "data" as const, limite: 30 });
  expect((sql.match(/UNION ALL/g) ?? []).length).toBeLessThanOrEqual(3);
});

test("montarSqlPosts com ids vazio não vira 'a tabela inteira'", () => {
  const { sql } = S.montarSqlPosts({ ids: [], ordem: "data" as const, limite: 10 });
  // Antes: nenhuma condição de id entrava e a consulta varria social_post inteira.
  expect(sql).toMatch(/WHERE/);
  expect(sql).toContain("1 = 0");
});
