import { test, expect, beforeEach } from "bun:test";
// Carga da história inteira do Social para o D1 e virada por estado (fase 4, Task 2).
// D1 falso em memória (mesmo molde de scripts/notificacoes-d1.test.ts).
// Uso: bash scripts/rodar-testes-isolados.sh scripts/social-d1-migracao.test.ts
import { instalarFakeD1 } from "./helpers/fakeD1";
const R = new URL("../backend/src/", import.meta.url).pathname;
const S = await import(R + "services/socialDbService.ts");
const { estadoAbaSemCache } = await import(R + "services/porteiroD1.ts");

const CAB_POSTS = ["id", "tipo", "subtipo", "autor", "texto", "media", "analytics", "data", "tg", "mt", "mat", "extra", "audio"];
const post = (id: string, autor = "Nova", likes = 2, likedBy: string[] = ["1", "2"]) => [
  id, "Instagram", "Feed", autor, "oi", "u.jpg", JSON.stringify({ likes, comments: 0, shares: 0, likedBy }),
  "2026-12-01T10:00:00.000Z", "77", "", "", "", "",
];
const com = (postId: string) => [postId, "Kai", "legal", "2026-12-02T10:00:00.000Z", "77"];
const perfil = (a: string, r: string, tg = "77") => [a, r, "@" + a, "bio", "a.jpg", tg, "10.000", "5"];
const news = (id: string) => [id, "Título", "Texto", "i.jpg", "Pitchfork", "2026-12-03T00:00:00.000Z", "9", "", "", ""];

let sqlite: ReturnType<typeof instalarFakeD1>;
let abas: { posts: string[][]; comentarios: string[][]; perfis: string[][]; news: string[][] };
beforeEach(() => {
  sqlite = instalarFakeD1();
  S._zerarCacheSocialParaTeste();
  abas = {
    posts: [CAB_POSTS, post("p-1"), post("p-2", "Kai", 3, ["1", "2", "3"])],
    comentarios: [["postId", "autor", "texto", "data", "tg"], com("p-1"), com("p-1"), com("p-2")],
    perfis: [["a", "r"], perfil("Nova", "Instagram"), perfil("Pitchfork", "Twitter", "Todos")],
    news: [["id"], news("n-1"), news("n-2")],
  };
});

test("migra posts, comentários, perfis e news e confere as contagens", async () => {
  const r = await S.migrarSocialDasAbas(abas);
  expect(r).toMatchObject({ posts: 2, comentarios: 3, perfis: 2, news: 2, banners: 0, curtidas: 5, totalLikes: 5 });
  expect(r.noD1).toEqual({ posts: 2, comentarios: 3, perfis: 2, news: 2, banners: 0, curtidas: 5, totalLikes: 5 });
  expect(r.ignoradas).toEqual([]);
  expect(r.conferido).toBe(true);
  // a linha 1-based da aba vai para o D1 (a versão anterior edita por ela)
  expect(sqlite.query("SELECT linha FROM social_post ORDER BY linha").all()).toEqual([{ linha: 2 }, { linha: 3 }]);
});

test("linha órfã e linha deslocada não entram e aparecem em ignoradas", async () => {
  abas.posts = [
    CAB_POSTS,
    post("p-1"),
    post("p-2"),
    post("p-3"),
    ["", "", "", "p-x", "Instagram", "Feed", "Nova", "oi", "u.jpg", "{}", "2026-12-01T10:00:00.000Z", "77", ""], // linha 5: deslocada
    post("p-4"),
    post("p-5"),
    [], // linha 8: linha em branco não é "ignorada" (o leitor de hoje também a descarta sem ruído)
    ["", "", "", "", "lixo", "", "", "", "", "", "", "", ""], // linha 9: órfã
  ];
  const r = await S.migrarSocialDasAbas(abas);
  expect(r.ignoradas).toEqual([5, 9]);
  expect(r.posts).toBe(5);
  expect(r.noD1.posts).toBe(5);
  expect(r.conferido).toBe(true);
});

test("soma de analytics.likes é conferida (R13)", async () => {
  const r = await S.migrarSocialDasAbas(abas);
  expect(r.totalLikes).toBe(5);
  expect(r.noD1.totalLikes).toBe(5);
  // adulterar o D1 depois da carga muda o lado do D1 e reprova a conferência
  sqlite.query("UPDATE social_post SET analytics_json = '{\"likes\":1}' WHERE id = 'p-1'").run();
  const c = await S.contagensSocialNoD1();
  expect(c.totalLikes).toBe(4);
});

test("contagem que não bate devolve conferido: false", async () => {
  // dois posts com o mesmo id: o D1 (chave primária) guarda 1, a aba tem 2
  abas.posts.push(post("p-1"));
  const r = await S.migrarSocialDasAbas(abas);
  expect(r.posts).toBe(3);
  expect(r.noD1.posts).toBe(2);
  expect(r.conferido).toBe(false);
});

test("carga é idempotente (rodar duas vezes não duplica)", async () => {
  await S.migrarSocialDasAbas(abas);
  const r = await S.migrarSocialDasAbas(abas);
  expect(r.conferido).toBe(true);
  expect(r.noD1).toMatchObject({ posts: 2, comentarios: 3, curtidas: 5 });
});

test("a carga não toca em social_contador", async () => {
  await S.migrarSocialDasAbas(abas);
  expect(sqlite.query("SELECT COUNT(*) c FROM social_contador").get()).toEqual({ c: 0 });
});

test("mais de 100 posts: grava em lotes e confere", async () => {
  abas.posts = [CAB_POSTS, ...Array.from({ length: 230 }, (_, i) => post("p" + i, "A", 0, []))];
  const r = await S.migrarSocialDasAbas(abas);
  expect(r.posts).toBe(230);
  expect(r.conferido).toBe(true);
});

test("ligar recusa quando a última migração não ficou conferida", async () => {
  expect(await S.leituraSocialNoD1()).toBe(false);
  abas.posts.push(post("p-1")); // duplicata => conferido false
  await S.migrarSocialDasAbas(abas);
  await expect(S.definirLeituraSocialNoD1(true)).rejects.toThrow();
  expect(await S.estadoSocial()).toBe("off");
  expect(await S.leituraSocialNoD1()).toBe(false);
});

test("ligar vale depois de migração conferida; desligar volta", async () => {
  await S.migrarSocialDasAbas(abas);
  await S.definirLeituraSocialNoD1(true);
  S._zerarCacheSocialParaTeste();
  expect(await S.estadoSocial()).toBe("on");
  expect(await S.leituraSocialNoD1()).toBe(true);
  await S.definirLeituraSocialNoD1(false);
  expect(await S.leituraSocialNoD1()).toBe(false);
  expect(await estadoAbaSemCache("Social")).toBe("off");
});

// ---------- a rota `migrar` não pode desfazer o que só existe no D1 ----------
const { googleSheetsService } = await import(R + "services/googleSheetsService.ts");
const A = await import(R + "controllers/adminMigrarSocialD1Controller.ts");
const chamar = (acao: string) =>
  A.adminMigrarSocialD1Controller(new Request(`http://x/api/admin/social-d1/${acao}`, { method: "POST" }), acao);
const ABA_DE = (a: string) =>
  a === "SOCIAL_POSTS" ? abas.posts : a === "SOCIAL_COMMENTS" ? abas.comentarios : a === "SOCIAL_PERFIS" ? abas.perfis : abas.news;
const lerFresco = async (aba: string, faixa?: string) => {
  expect(faixa).toBeTruthy(); // toda leitura com faixa explícita
  return ABA_DE(aba);
};

test("migrar com a leitura já ligada: 409 e nada é regravado (repost/curtida só do D1 sobrevivem)", async () => {
  (googleSheetsService.usuarios as { readValuesFresh: unknown }).readValuesFresh = lerFresco;
  expect((await chamar("migrar")).status).toBe(200);
  expect((await chamar("contadores")).status).toBe(200); // R16: ligar exige os contadores montados
  expect((await chamar("ligar")).status).toBe(200);
  S._zerarCacheSocialParaTeste();
  // algo que só existe no D1: um repost subiu o post e uma curtida nova entrou
  sqlite.query("UPDATE social_post SET ultima_atividade_ms = 99999999999999 WHERE id = 'p-1'").run();
  sqlite
    .query("INSERT INTO social_curtida (post_id, jogador_id, artista, rede, data_ms) VALUES ('p-1', '99', 'Nova', 'Instagram', 5)")
    .run();
  const r = await chamar("migrar");
  expect(r.status).toBe(409);
  expect((await r.json()).error).toContain("desligue a leitura no D1");
  expect(sqlite.query("SELECT ultima_atividade_ms u FROM social_post WHERE id = 'p-1'").get()).toEqual({ u: 99999999999999 });
  expect(sqlite.query("SELECT COUNT(*) c FROM social_curtida WHERE jogador_id = '99'").get()).toEqual({ c: 1 });
});

test("migrar com a leitura desligada continua funcionando", async () => {
  (googleSheetsService.usuarios as { readValuesFresh: unknown }).readValuesFresh = lerFresco;
  expect((await chamar("migrar")).status).toBe(200);
  await chamar("contadores");
  expect((await chamar("ligar")).status).toBe(200);
  await chamar("desligar");
  S._zerarCacheSocialParaTeste();
  expect((await chamar("migrar")).status).toBe(200);
});
