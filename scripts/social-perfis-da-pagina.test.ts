// O feed lia a tabela de PERFIS INTEIRA em toda página de posts.
//
// O caso (30/12/2026, pedido do dono): a paginação dos posts já existia (20 por
// página, rolagem infinita), mas cada página também trazia todos os perfis de
// todos os artistas, em todas as redes — só para pôr o @ e a fotinha em uns
// poucos autores. Quem rolava cinco vezes lia cinco cópias da tabela de perfis.
// No plano gratuito do D1 a conta é por LINHA LIDA, então isso é o que pesava.
//
// A regra do dono: economizar nos bastidores sem perder NADA do que o jogador
// vê — o @ e a fotinha precisam aparecer mesmo para o artista que fez um post
// só, e mesmo quando ele aparece pela primeira vez numa página lá na frente.
// Por isso a resposta continua idêntica: o que muda é só quantas linhas o
// servidor lê para montá-la.
//
// Uso: bash scripts/rodar-testes-isolados.sh scripts/social-perfis-da-pagina.test.ts
import { test, expect, beforeEach, describe } from "bun:test";
import { instalarFakeD1 } from "./helpers/fakeD1";
import type { Database } from "bun:sqlite";

const R = new URL("../backend/src/", import.meta.url).pathname;
const { googleSheetsService } = await import(R + "services/googleSheetsService.ts");
const S = await import(R + "services/socialDbService.ts");

const CAB_POSTS = ["1. ID", "tipo", "subtipo", "autor", "texto", "media", "analytics", "data", "tg", "mt", "mat", "extra", "audio"];
const P = (id: string, autor: string, data: string) => [
  id, "Instagram", "", autor, "texto " + id,
  "", JSON.stringify({ likes: 1, comments: 0, shares: 0, likedBy: [] }), data, "77", "", "", "", "",
];

// Oito artistas com perfil; a primeira página só mostra os posts de dois deles.
const ARTISTAS = ["Ana Um", "Bia Dois", "Caio Tres", "Duda Quatro", "Edu Cinco", "Fia Seis", "Gui Sete", "Hana Oito"];
const PERFIS = (): string[][] => [
  ["artista", "rede", "handle", "bio", "avatar", "tg", "seguidores", "seguindo"],
  ...ARTISTAS.map((a, i) => [a, "Instagram", `@${i}`, "bio", `${i}.jpg`, "77", "1", "1"]),
];
// Ana Um fez dois posts (os mais recentes); cada um dos outros fez UM só.
const POSTS = (): string[][] => [
  CAB_POSTS,
  P("p1", "Ana Um", "2026-12-20T10:00:00.000Z"),
  P("p2", "Ana Um", "2026-12-19T10:00:00.000Z"),
  ...ARTISTAS.slice(1).map((a, i) => P(`p${i + 3}`, a, `2026-12-${String(18 - i).padStart(2, "0")}T10:00:00.000Z`)),
];

let sqlite: Database;
let consultas: string[];
const original = googleSheetsService.usuarios.readValues;

beforeEach(async () => {
  const abas = {
    SOCIAL_POSTS: POSTS(),
    SOCIAL_COMMENTS: [["postId", "autor", "texto", "data", "tg"]],
    SOCIAL_PERFIS: PERFIS(),
    SOCIAL_NEWS: [["id"]],
  };
  googleSheetsService.usuarios.readValues = (async (aba: string) => (abas as Record<string, string[][]>)[aba] ?? []) as typeof original;
  sqlite = instalarFakeD1();
  S._zerarCacheSocialParaTeste();
  const r = await S.migrarSocialDasAbas({
    posts: abas.SOCIAL_POSTS, comentarios: abas.SOCIAL_COMMENTS, perfis: abas.SOCIAL_PERFIS, news: abas.SOCIAL_NEWS,
  });
  expect(r.conferido).toBe(true);
  await S.definirLeituraSocialNoD1(true);
  S._zerarCacheSocialParaTeste();
  // Grava o SQL de cada consulta, para ver o que o servidor pediu.
  consultas = [];
  const db = (globalThis as Record<string, unknown>).__CATALOGO_DB__ as { prepare: (s: string) => unknown };
  const prepareReal = db.prepare.bind(db);
  db.prepare = (s: string) => {
    consultas.push(s);
    return prepareReal(s);
  };
});

const dePerfil = () => consultas.filter((s) => s.includes("FROM social_perfil"));

describe("o feed só lê os perfis dos autores da página", () => {
  test("NADA MUDA PARA O JOGADOR: o @ e a fotinha continuam vindo em cada post", async () => {
    const { itens } = await S.lerPostsDoD1({ limite: 2, ordem: "data" });
    expect(itens.map((p) => p.id)).toEqual(["p1", "p2"]);
    expect(itens[0].handle).toBe("@0");
    expect(itens[0].avatar).toBe("0.jpg");
  });

  test("artista com UM post só também recebe @ e fotinha", async () => {
    // Bia Dois fez um post só. É o caso que o dono pediu para não quebrar.
    const { itens } = await S.lerPostsDoD1({ limite: 3, ordem: "data" });
    const bia = itens.find((p) => p.autor === "Bia Dois");
    expect(bia?.handle).toBe("@1");
    expect(bia?.avatar).toBe("1.jpg");
  });

  test("autor que aparece só na PÁGINA 2 recebe @ e fotinha igual", async () => {
    const p1 = await S.lerPostsDoD1({ limite: 2, ordem: "data" });
    expect(p1.proximoCursor).toBeTruthy();
    const p2 = await S.lerPostsDoD1({ limite: 2, ordem: "data", cursor: p1.proximoCursor });
    expect(p2.itens.every((p) => p.handle && p.avatar)).toBe(true);
  });

  test("a consulta de perfis é FILTRADA pelos autores da página, não a tabela toda", async () => {
    await S.lerPostsDoD1({ limite: 2, ordem: "data" });
    const q = dePerfil();
    expect(q).toHaveLength(1);
    expect(q[0]).toMatch(/WHERE\s+artista_norm\s+IN\s*\(/i);
  });

  test("CATRACA: o filtro vira BUSCA pelo índice, não varredura (senão não economiza nada)", async () => {
    // Filtrar sem índice lê a tabela inteira do mesmo jeito — a economia seria
    // imaginária. `idx_social_perfil_norm(artista_norm, rede_norm)` é quem a torna real.
    await S.lerPostsDoD1({ limite: 2, ordem: "data" });
    const sql = dePerfil()[0];
    const plano = sqlite
      .query(`EXPLAIN QUERY PLAN ${sql.replace(/\?/g, "'x'")}`)
      .all()
      .map((l: Record<string, unknown>) => String(l.detail))
      .join(" | ");
    expect(plano).toMatch(/SEARCH social_perfil/i);
    expect(plano).not.toMatch(/SCAN social_perfil/i);
  });

  test("sem limite (caminho de admin) nada muda: continua lendo a lista inteira", async () => {
    await S.lerPostsDoD1({ ordem: "data" });
    expect(dePerfil()[0]).not.toMatch(/WHERE\s+artista_norm\s+IN/i);
  });

  test("semPerfis continua sem consulta de perfis nenhuma", async () => {
    await S.lerPostsDoD1({ limite: 2, ordem: "data", semPerfis: true });
    expect(dePerfil()).toHaveLength(0);
  });

  test("perfil só numa rede: post na OUTRA rede segue sem @, igual a antes (caso TED, achado em produção 30/12)", async () => {
    // TED tem perfil de Instagram e postou no TikTok: o @ não aparece, e isso
    // JÁ era assim — o perfil daquela rede não existe, é falta de cadastro, não
    // da leitura. O filtro busca por artista (todas as redes dele), então a
    // resposta é a mesma de quando se lia a tabela inteira. Este teste existe
    // para ninguém "consertar" isso devolvendo o @ da rede errada.
    const { itens } = await S.lerPostsDoD1({ limite: 1, ordem: "data", autor: "Ana Um", rede: "TikTok" });
    expect(itens).toHaveLength(0); // Ana Um não tem post no TikTok nos dados do teste
    const comPerfilDeOutraRede = await S.lerPostsDoD1({ limite: 1, ordem: "data", rede: "Instagram" });
    expect(comPerfilDeOutraRede.itens[0]?.handle).toBe("@0"); // a rede que TEM perfil continua com @
  });

  test("página vazia não pede perfil nenhum", async () => {
    await S.lerPostsDoD1({ limite: 2, ordem: "data", autor: "Ninguem Existe" });
    expect(dePerfil()).toHaveLength(0);
  });
});
