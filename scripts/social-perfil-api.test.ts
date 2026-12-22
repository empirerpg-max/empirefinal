import { test, expect, mock, beforeEach } from "bun:test";
// Página de perfil: GET /api/social/perfil e /atividade no D1 (fase 4, Task 13).
// Uso: bash scripts/rodar-testes-isolados.sh scripts/social-perfil-api.test.ts
import { instalarFakeD1 } from "./helpers/fakeD1";
const R = new URL("../backend/src/", import.meta.url).pathname;
mock.module(R + "google/service-account.ts", () => ({
  getGoogleAccessToken: async () => "tok",
  getDriveOAuthAccessToken: async () => "tok",
  readRuntimeEnv: () => "",
}));
const notificacoes: { evento: string; ownerId: string; autorId: string; autorNome: string }[] = [];
const origNotif = await import(R + "controllers/notificacoesController.ts");
mock.module(R + "controllers/notificacoesController.ts", () => ({
  ...origNotif,
  registrarNotificacao: async (p: { evento: string; ownerId: string; autorId: string; autorNome: string }) => {
    notificacoes.push(p);
    return true;
  },
}));
const { googleSheetsService } = await import(R + "services/googleSheetsService.ts");
const { issueSessionToken } = await import(R + "services/sessionService.ts");
const C = await import(R + "controllers/socialController.ts");
const S = await import(R + "services/socialDbService.ts");

type Aba = string[][];
let abas: Record<string, Aba>;
let escritasNaPlanilha: string[];
const ANALYTICS = JSON.stringify({ likes: 0, comments: 0, shares: 0, likedBy: [] });
const post = (id: string, tipo: string, autor: string, data: string, dono: string): string[] => [id, tipo, "Feed", autor, "texto " + id, "", ANALYTICS, data, dono, "", "", "", ""];
const AGORA = Date.now();
const iso = (msAtras: number) => new Date(AGORA - msAtras).toISOString();
const H = 3_600_000;
const abasIniciais = (): Record<string, Aba> => ({
  SOCIAL_POSTS: [
    ["1. ID", "tipo", "subtipo", "autor", "texto", "media", "analytics", "data", "tg", "mt", "mat", "extra", "audio"],
    post("p-novo", "Instagram", "Dona Valente", iso(1 * H), "77"), // linha 2, o mais novo
    post("p-meio", "Instagram", "Dona Valente", iso(5 * H), "77"), // linha 3
    post("p-velho", "Twitter", "Dona Valente", iso(9 * H), "77"), // linha 4, o mais antigo
  ],
  SOCIAL_COMMENTS: [["postId", "autor", "texto", "data", "tg"]],
  SOCIAL_PERFIS: [
    ["artista", "rede", "handle", "bio", "avatar", "tg", "seguidores", "seguindo"],
    ["Dona Valente", "Instagram", "@dona", "bio", "d.jpg", "77", "0", "10"], // 77 é a dona dos posts
    ["Artista A", "Instagram", "@a", "", "", "55555", "0", "0"],
    ["Artista B", "Instagram", "@b", "", "", "55555", "0", "0"],
    ["Artista C", "Twitter", "@c", "", "", "55555", "0", "0"],
    ["Pitchfork", "Twitter", "@pf", "música", "pf.jpg", "Todos", "10.000.000", "1.234"],
    ["TMZ", "Instagram", "@tmz", "", "", "Todos", "1.000", "0"],
  ],
  SOCIAL_NEWS: [["id", "titulo", "conteudo", "imagem", "autor", "data", "tg", "ot", "oi", "os"]],
  // prestígio de verdade (sem mock): a regra `repost` entra/sai de acordo com o teste
  "Prestígio": [
    ["Chave", "Ação", "Valor", "Ativo?"],
    ["curtida", "Curtir", "1", "sim"],
  ],
  "Usuários": [
    ["ID", "Usuario", "Prestigio"],
    ["55555", "jogadora", "10"],
    ["77", "dona", "0"],
  ],
});

const originais = {
  readValues: googleSheetsService.usuarios.readValues,
  updateValues: googleSheetsService.usuarios.updateValues,
  appendRow: googleSheetsService.usuarios.appendRow,
};
let sqlite: ReturnType<typeof instalarFakeD1>;
let tokenJogador: string;
let tokenDono: string;

beforeEach(async () => {
  abas = abasIniciais();
  escritasNaPlanilha = [];
  notificacoes.length = 0;
  googleSheetsService.usuarios.readValues = (async (aba: string) => (abas[aba] ?? []).map((l) => [...l])) as typeof originais.readValues;
  googleSheetsService.usuarios.updateValues = (async (aba: string, faixa: string, valores: unknown[][]) => {
    escritasNaPlanilha.push(`update ${aba}!${faixa}`);
    if (aba === "Usuários") {
      const m = faixa.match(/^([A-Z]+)(\d+)$/)!;
      abas[aba][Number(m[2]) - 1][2] = String(valores[0][0]);
    }
    return true;
  }) as typeof originais.updateValues;
  googleSheetsService.usuarios.appendRow = (async () => 1) as typeof originais.appendRow;
  sqlite = instalarFakeD1();
  S._zerarCacheSocialParaTeste();
  tokenJogador = await issueSessionToken("jogadora", "55555");
  tokenDono = await issueSessionToken("dona", "77");
  const r = await S.migrarSocialDasAbas({ posts: abas.SOCIAL_POSTS, comentarios: abas.SOCIAL_COMMENTS, perfis: abas.SOCIAL_PERFIS, news: abas.SOCIAL_NEWS });
  expect(r.conferido).toBe(true);
  await S.definirLeituraSocialNoD1(true);
  S._zerarCacheSocialParaTeste();
});

const pedido = (caminho: string, corpo: unknown, token: string | null) =>
  new Request(`http://x${caminho}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(corpo),
  });
const get = (caminho: string, token: string | null = tokenJogador) =>
  new Request(`http://x${caminho}`, { headers: token ? { authorization: `Bearer ${token}` } : {} });
const perfilDe = (q: string, token: string | null = tokenJogador) => C.getSocialPerfilController(get(`/api/social/perfil?${q}`, token));
const atividadeDe = (q: string, token: string | null = tokenJogador) => C.getSocialPerfilAtividadeController(get(`/api/social/perfil/atividade?${q}`, token));
const definirEstado = (estado: string) => {
  sqlite.query("INSERT OR REPLACE INTO catalogo_estado_aba (aba, estado, atualizado_em_ms) VALUES ('Social', ?, ?)").run(estado, Date.now());
  S._zerarCacheSocialParaTeste();
};
const curtidaDe = (postId: string, jogador: string, artista: string, rede: string, ms: number) =>
  sqlite.query("INSERT INTO social_curtida (post_id, jogador_id, artista, rede, data_ms) VALUES (?, ?, ?, ?, ?)").run(postId, jogador, artista, rede, ms);
const comentarioDe = (id: string, postId: string, autor: string, texto: string, ms: number, linha: number) =>
  sqlite.query("INSERT INTO social_comentario (id, post_id, autor, texto, data, data_ms, telegram_id, linha) VALUES (?, ?, ?, ?, ?, ?, '55555', ?)").run(id, postId, autor, texto, new Date(ms).toISOString(), ms, linha);

test("GET perfil: perfil, contagens (posts reais, sem Story) e segue pelo artista do Interagindo como", async () => {
  sqlite.query("INSERT INTO social_post (id, tipo, subtipo, autor, autor_norm, texto, data_ms, ultima_atividade_ms, linha) VALUES ('st', 'Instagram', 'Story', 'Dona Valente', 'dona valente', 'story', 1, 1, 90)").run();
  const r = await perfilDe("artista=Dona%20Valente&rede=Instagram&como=Artista%20A");
  expect(r.status).toBe(200);
  const j = (await r.json()) as { ok: boolean; perfil: { artista: string; handle: string; seguindo: number }; seguindoDigitado: number; contagens: { posts: number; seguidores: number; seguindo: number }; segue: boolean };
  expect(j.ok).toBe(true);
  expect(j.perfil).toMatchObject({ artista: "Dona Valente", handle: "@dona" });
  expect(j.contagens.posts).toBe(2); // p-novo e p-meio no Instagram; o Story e o Twitter não contam
  expect(j.seguindoDigitado).toBe(10);
  expect(j.contagens.seguindo).toBe(10);
  expect(j.segue).toBe(false);
  // mesmo número que a lista de perfis mostra
  const lista = (await (await C.getSocialPerfisController()).json()) as { artista: string; rede: string; seguidores: number; seguindo: number }[];
  const igual = lista.find((p) => p.artista === "Dona Valente" && p.rede === "Instagram")!;
  expect([j.contagens.seguidores, j.contagens.seguindo]).toEqual([igual.seguidores, igual.seguindo]);
  // depois de seguir, `segue` vira true; sem `como` é sempre false; seguir a si mesmo não existe
  await C.seguirSocialController(pedido("/api/social/seguir", { artista: "Artista A", rede: "Instagram", artistaSeguido: "Dona Valente", tgId: "55555" }, tokenJogador));
  S._zerarCacheSocialParaTeste();
  expect(((await (await perfilDe("artista=Dona%20Valente&rede=Instagram&como=artista%20a")).json()) as { segue: boolean }).segue).toBe(true);
  expect(((await (await perfilDe("artista=Dona%20Valente&rede=Instagram")).json()) as { segue: boolean }).segue).toBe(false);
  expect(((await (await perfilDe("artista=Dona%20Valente&rede=Instagram&como=Dona%20Valente")).json()) as { segue: boolean }).segue).toBe(false);
  // o seguidor também sobe o "seguindo" de quem segue (digitado + real)
  const seguidor = (await (await perfilDe("artista=Artista%20A&rede=Instagram")).json()) as { contagens: { seguindo: number }; seguindoDigitado: number };
  expect(seguidor.seguindoDigitado).toBe(0);
  expect(seguidor.contagens.seguindo).toBe(1);
});

test("GET perfil: sessão obrigatória, parâmetros obrigatórios, perfil que não existe é 404; perfil de mídia traz o número da planilha", async () => {
  expect((await perfilDe("artista=Dona%20Valente&rede=Instagram", null)).status).toBe(401);
  expect((await perfilDe("artista=Dona%20Valente")).status).toBe(400);
  expect((await perfilDe("rede=Instagram")).status).toBe(400);
  expect((await perfilDe("artista=Ninguem&rede=Instagram")).status).toBe(404);
  const m = (await (await perfilDe("artista=Pitchfork&rede=Twitter")).json()) as { perfil: { seguidores: number; telegramId: string }; contagens: { seguidores: number } };
  expect(m.perfil).toMatchObject({ seguidores: 10_000_000, telegramId: "Todos" });
  expect(m.contagens.seguidores).toBe(10_000_000);
});

test("GET perfil com a leitura desligada (off): sai da aba de perfis, com a faixa A:H, sem inventar contagem de posts", async () => {
  definirEstado("off");
  const r = await perfilDe("artista=Dona%20Valente&rede=Instagram&como=Artista%20A");
  expect(r.status).toBe(200);
  const j = (await r.json()) as { perfil: { handle: string }; contagens: { posts: number; seguindo: number }; segue: boolean };
  expect(j.perfil.handle).toBe("@dona");
  expect(j.contagens).toMatchObject({ posts: 0, seguindo: 10 });
  expect(j.segue).toBe(false);
  expect((await perfilDe("artista=Ninguem&rede=Instagram")).status).toBe(404);
});

test("Curtidas: só curtidas com artista+rede; as antigas (sem artista) ficam de fora, na ordem da mais nova (R13)", async () => {
  curtidaDe("p-velho", "g1", "Artista A", "Twitter", 1000);
  curtidaDe("p-novo", "g2", "Artista A", "Twitter", 3000);
  curtidaDe("p-meio", "g3", "Artista A", "Instagram", 2000); // outra rede do mesmo artista
  curtidaDe("p-meio", "g4", "", "", 4000); // curtida antiga: sem artista nem rede
  curtidaDe("p-velho", "g5", "Artista B", "Twitter", 5000); // outro artista
  const r = await atividadeDe("artista=Artista%20C&rede=Twitter&aba=Curtidas"); // Artista C só tem Twitter na planilha
  expect(r.status).toBe(200);
  expect(((await r.json()) as { posts: unknown[] }).posts).toEqual([]);
  // o perfil "Artista A" no Twitter ainda não existe na aba falsa: cria o perfil e confere
  sqlite.query("INSERT INTO social_perfil (artista, rede, artista_norm, rede_norm, handle, bio, avatar_url, telegram_id, seguidores_fixo, seguindo_digitado, linha) VALUES ('Artista A', 'Twitter', 'artista a', 'twitter', '@a_tw', '', '', '55555', 0, 0, 90)").run();
  const tw = (await (await atividadeDe("artista=Artista%20A&rede=Twitter&aba=Curtidas")).json()) as { ok: boolean; posts: { id: string }[] };
  expect(tw.posts.map((p) => p.id)).toEqual(["p-novo", "p-velho"]);
  // a aba do TikTok pede "Curtidos" e usa a mesma conta
  const tt = (await (await atividadeDe("artista=Artista%20A&rede=Twitter&aba=Curtidos")).json()) as { posts: unknown[] };
  expect(tt.posts.length).toBe(2);
});

test("Respostas: comentários do artista em posts do Twitter, do mais novo para o mais antigo", async () => {
  // Como o app grava hoje: com perfil no Twitter o autor do comentário é o @handle (com ou sem "@"); sem perfil, o nome.
  comentarioDe("c-a", "p-velho", "@a_tw", "primeira resposta", 1000, 80);
  comentarioDe("c-b", "p-velho", "A_TW", "segunda resposta (handle sem @, outra caixa)", 3000, 81);
  comentarioDe("c-e", "p-velho", "Artista A", "terceira resposta (gravada pelo nome)", 2000, 84);
  comentarioDe("c-c", "p-novo", "Artista A", "isto é em post de Instagram", 4000, 82); // fora: não é Twitter
  comentarioDe("c-d", "p-velho", "Artista B", "de outro artista", 5000, 83);
  comentarioDe("c-f", "p-velho", "@outro_tw", "de outro handle", 6000, 85);
  sqlite.query("INSERT INTO social_perfil (artista, rede, artista_norm, rede_norm, handle, bio, avatar_url, telegram_id, seguidores_fixo, seguindo_digitado, linha) VALUES ('Artista A', 'Twitter', 'artista a', 'twitter', '@a_tw', '', '', '55555', 0, 0, 90)").run();
  const j = (await (await atividadeDe("artista=Artista%20A&rede=Twitter&aba=Respostas")).json()) as { ok: boolean; respostas: { postId: string; postAutor: string; texto: string }[] };
  expect(j.respostas.map((x) => [x.postId, x.postAutor, x.texto])).toEqual([
    ["p-velho", "Dona Valente", "segunda resposta (handle sem @, outra caixa)"],
    ["p-velho", "Dona Valente", "terceira resposta (gravada pelo nome)"],
    ["p-velho", "Dona Valente", "primeira resposta"],
  ]);
});

test("atividade: sessão, parâmetros e aba obrigatórios; antes da virada devolve lista vazia", async () => {
  expect((await atividadeDe("artista=Artista%20A&rede=Twitter&aba=Curtidas", null)).status).toBe(401);
  expect((await atividadeDe("artista=Artista%20A&rede=Twitter&aba=Posts")).status).toBe(400);
  expect((await atividadeDe("rede=Twitter&aba=Curtidas")).status).toBe(400);
  expect((await atividadeDe("artista=Ninguem&rede=Twitter&aba=Curtidas")).status).toBe(404);
  definirEstado("off");
  expect(await (await atividadeDe("artista=Artista%20A&rede=Twitter&aba=Respostas")).json()).toEqual({ ok: true, respostas: [] });
  expect(await (await atividadeDe("artista=Artista%20A&rede=Twitter&aba=Curtidas")).json()).toEqual({ ok: true, posts: [] });
});

test("índices: as consultas novas usam índice no WHERE e no ORDER BY (nada de varredura)", () => {
  const plano = (sql: string, ...args: unknown[]) =>
    (sqlite.query("EXPLAIN QUERY PLAN " + sql).all(...(args as never[])) as { detail: string }[]).map((p) => p.detail).join(" | ");
  const curtidas = plano("SELECT post_id FROM social_curtida WHERE artista = ? AND rede = ? ORDER BY data_ms DESC LIMIT ?", "a", "b", 40);
  expect(curtidas).toMatch(/idx_social_curtida_artista/);
  expect(curtidas).not.toMatch(/TEMP B-TREE/);
  const respostas = plano("SELECT c.post_id FROM social_comentario c JOIN social_post p ON p.id = c.post_id WHERE c.autor = ? AND p.tipo = 'Twitter' ORDER BY c.data_ms DESC LIMIT ?", "a", 40);
  expect(respostas).toMatch(/idx_social_comentario_autor/);
  expect(respostas).not.toMatch(/TEMP B-TREE/);
  expect(plano("SELECT * FROM social_perfil p WHERE p.artista_norm = ? AND p.rede_norm = ? LIMIT 1", "a", "b")).toMatch(/idx_social_perfil_norm/);
  expect(plano("SELECT COUNT(*) FROM social_post WHERE autor_norm = ? AND tipo = ? COLLATE NOCASE AND subtipo <> 'Story'", "a", "b")).toMatch(/idx_social_post_autor/);
});
