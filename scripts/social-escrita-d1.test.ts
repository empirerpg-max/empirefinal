import { test, expect, mock, beforeEach } from "bun:test";
// Escritas do Social no D1 com cópia pela fila de backup (fase 4, Task 5).
// Com o estado `on`: cada ação é UM d.batch (a mudança no D1 + o item da fila); a planilha não é
// lida nem escrita. Com `off` o caminho de hoje (planilha) continua intacto. Em `carregando` e
// `pausado` toda escrita é recusada com 503, sem gravar nada em lugar nenhum.
// Uso: bash scripts/rodar-testes-isolados.sh scripts/social-escrita-d1.test.ts
import { instalarFakeD1 } from "./helpers/fakeD1";
const R = new URL("../backend/src/", import.meta.url).pathname;
mock.module(R + "google/service-account.ts", () => ({
  getGoogleAccessToken: async () => "tok",
  getDriveOAuthAccessToken: async () => "tok",
  readRuntimeEnv: () => "",
}));
// Prestígio e notificação são efeitos: o teste só conta quantas vezes e com quê.
const prestigios: { quem: unknown; chave: string }[] = [];
const notificacoes: { evento: string; ownerId: string; autorId: string }[] = [];
const origPrestigio = await import(R + "services/prestigioService.ts");
mock.module(R + "services/prestigioService.ts", () => ({
  ...origPrestigio,
  somarPrestigio: async (quem: unknown, chave: string) => {
    prestigios.push({ quem, chave });
  },
}));
const origNotif = await import(R + "controllers/notificacoesController.ts");
mock.module(R + "controllers/notificacoesController.ts", () => ({
  ...origNotif,
  registrarNotificacao: async (p: { evento: string; ownerId: string; autorId: string }) => {
    notificacoes.push(p);
    return true;
  },
}));
const { googleSheetsService } = await import(R + "services/googleSheetsService.ts");
const { ADMIN_TG_ID, issueSessionToken } = await import(R + "services/sessionService.ts");
const C = await import(R + "controllers/socialController.ts");
const S = await import(R + "services/socialDbService.ts");

// ---------------------------------------------------------------- planilha falsa

type Aba = string[][];
let abas: Record<string, Aba>;
let leiturasDaPlanilha: string[];
let escritasNaPlanilha: string[];
const colParaIndice = (l: string) => l.split("").reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
/** Escreve `valores` na faixa A1 de uma aba (o que o Sheets faria). */
function escreverNaAba(aba: Aba, faixa: string, valores: unknown[][]) {
  const m = faixa.match(/^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/)!;
  const c0 = colParaIndice(m[1]);
  const r0 = Number(m[2]);
  valores.forEach((linha, i) => {
    while (aba.length < r0 + i) aba.push([]);
    const alvo = aba[r0 - 1 + i];
    linha.forEach((v, j) => {
      while (alvo.length < c0 + j) alvo.push("");
      alvo[c0 + j] = String(v ?? "");
    });
  });
}
function limparNaAba(aba: Aba, faixa: string) {
  const m = faixa.match(/^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/)!;
  const c0 = colParaIndice(m[1]);
  const c1 = m[3] ? colParaIndice(m[3]) : c0;
  const r0 = Number(m[2]);
  const r1 = m[4] ? Number(m[4]) : r0;
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (aba[r - 1]) aba[r - 1][c] = "";
}

const ANALYTICS = (likes: number, comments = 0, likedBy: string[] = []) => JSON.stringify({ likes, comments, shares: 0, likedBy });
const post = (id: string, tipo: string, autor: string, data: string, extra: Partial<Record<number, string>> = {}): string[] => {
  const r = [id, tipo, "", autor, "texto " + id, "", ANALYTICS(3, 1, ["77", "88"]), data, "77", "", "", "", ""];
  for (const [i, v] of Object.entries(extra)) r[+i] = v as string;
  return r;
};
const AGORA = Date.now();
const iso = (msAtras: number) => new Date(AGORA - msAtras).toISOString();
const H = 3_600_000;
const abasIniciais = (): Record<string, Aba> => ({
  SOCIAL_POSTS: [
    ["1. ID", "tipo", "subtipo", "autor", "texto", "media", "analytics", "data", "tg", "mt", "mat", "extra", "audio"],
    post("p-1", "Instagram", "Nova Valente", iso(2 * H), { 2: "Feed" }), // linha 2, dono 77
    post("p-2", "Twitter", "Pitchfork", iso(5 * H)), // linha 3
    post("story-velho", "Instagram", "Nova Valente", iso(30 * H), { 2: "Story", 6: ANALYTICS(0) }), // linha 4, vencido
    post("story-novo", "Instagram", "Nova Valente", iso(1 * H), { 2: "Story", 6: ANALYTICS(0) }), // linha 5, vale
  ],
  SOCIAL_COMMENTS: [
    ["postId", "autor", "texto", "data", "tg"],
    ["p-1", "Kai", "legal", iso(1 * H), "99"], // linha 2
  ],
  SOCIAL_PERFIS: [
    ["artista", "rede", "handle", "bio", "avatar", "tg", "seguidores", "seguindo"],
    ["Nova Valente", "Instagram", "@nova", "bio", "n.jpg", "77", "0", "10"], // linha 2
    ["Pitchfork", "Twitter", "@pf", "música", "pf.jpg", "Todos", "10.000.000", "1.234"], // linha 3
    // Linha 4, acrescentada em 31/12/2026: postar numa rede passou a exigir
    // perfil NELA (socialController, "Postar numa rede exige ter perfil"), e
    // estes testes postam a Nova Valente no Twitter. Entra no FIM de propósito:
    // inserir no meio deslocaria as linhas 2 e 3, que outros testes conferem.
    ["Nova Valente", "Twitter", "@nova_tt", "bio", "n.jpg", "55555", "0", "10"], // linha 4
  ],
  SOCIAL_NEWS: [
    ["id", "titulo", "conteudo", "imagem", "autor", "data", "tg", "ot", "oi", "os"],
    ["n-1", "Velha", "texto", "i1.jpg", "Pitchfork", iso(40 * H), "9", "", "", ""], // linha 2
  ],
});

const originais = {
  readValues: googleSheetsService.usuarios.readValues,
  updateValues: googleSheetsService.usuarios.updateValues,
  appendRow: googleSheetsService.usuarios.appendRow,
};
let sqlite: ReturnType<typeof instalarFakeD1>;
let tokenJogador: string; // 55555
let tokenDono: string; // 77, dono dos posts
let tokenAdmin: string;
let tokenKai: string; // 99, autor do comentário da linha 2

beforeEach(async () => {
  abas = abasIniciais();
  leiturasDaPlanilha = [];
  escritasNaPlanilha = [];
  prestigios.length = 0;
  notificacoes.length = 0;
  googleSheetsService.usuarios.readValues = (async (aba: string, faixa?: string) => {
    leiturasDaPlanilha.push(`${aba}!${faixa ?? ""}`);
    return (abas[aba] ?? []).map((l) => [...l]);
  }) as typeof originais.readValues;
  googleSheetsService.usuarios.updateValues = (async (aba: string, faixa: string, valores: unknown[][]) => {
    escritasNaPlanilha.push(`update ${aba}!${faixa}`);
    abas[aba] ??= [];
    escreverNaAba(abas[aba], faixa, valores);
    return true;
  }) as typeof originais.updateValues;
  googleSheetsService.usuarios.appendRow = (async (aba: string, valores: unknown[]) => {
    escritasNaPlanilha.push(`append ${aba}`);
    abas[aba] ??= [];
    abas[aba].push(valores.map((v) => String(v ?? "")));
    return abas[aba].length;
  }) as typeof originais.appendRow;
  sqlite = instalarFakeD1();
  S._zerarCacheSocialParaTeste();
  tokenJogador = await issueSessionToken("Jogadora", "55555");
  tokenDono = await issueSessionToken("Dono", "77");
  tokenAdmin = await issueSessionToken("Admin", ADMIN_TG_ID);
  tokenKai = await issueSessionToken("Kai", "99");
});

async function ligarD1() {
  const r = await S.migrarSocialDasAbas({
    posts: abas.SOCIAL_POSTS, comentarios: abas.SOCIAL_COMMENTS, perfis: abas.SOCIAL_PERFIS, news: abas.SOCIAL_NEWS,
  });
  expect(r.conferido).toBe(true);
  await S.definirLeituraSocialNoD1(true);
  S._zerarCacheSocialParaTeste();
  leiturasDaPlanilha = [];
}
const definirEstado = (estado: string) => {
  sqlite.query("INSERT OR REPLACE INTO catalogo_estado_aba (aba, estado, atualizado_em_ms) VALUES ('Social', ?, ?)").run(estado, Date.now());
  S._zerarCacheSocialParaTeste();
};

const pedido = (caminho: string, corpo: unknown, token: string | null) =>
  new Request(`http://x${caminho}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(corpo),
  });
const curtir = (postId: string, tgId: string, token: string | null, extra: Record<string, unknown> = {}) =>
  C.curtirSocialPostController(pedido("/api/social/curtir", { postId, tgId, autor: "Alguém", ...extra }, token));
const comentar = (postId: string, texto: string, tgId: string, token: string | null) =>
  C.comentarSocialPostController(
    pedido("/api/social/comentar", { tgId, payload: JSON.stringify({ postId, autor: "Alguém", texto }) }, token),
  );
const criarPost = (campos: Record<string, unknown>, tgId: string, token: string | null) =>
  C.createSocialPostController(
    pedido("/api/social/posts", { tgId, payload: JSON.stringify({ tipo: "Twitter", autor: "Nova Valente", texto: "oi", ...campos }) }, token),
  );
const fila = () =>
  sqlite.query("SELECT aba, operacao, intervalo, valores_json FROM fila_backup_planilha ORDER BY id").all() as {
    aba: string; operacao: string; intervalo: string; valores_json: string;
  }[];
const linhaPost = (id: string) =>
  sqlite.query("SELECT * FROM social_post WHERE id = ?").get(id) as { linha: number; analytics_json: string; texto: string; autor: string } | null;
const analyticsDe = (id: string) => JSON.parse(linhaPost(id)!.analytics_json);
const nCurtidas = (postId: string, jogador?: string) =>
  (sqlite.query(`SELECT COUNT(*) AS n FROM social_curtida WHERE post_id = ?${jogador ? " AND jogador_id = ?" : ""}`).get(...(jogador ? [postId, jogador] : [postId])) as { n: number }).n;
const idsDoFeed = async () => ((await (await C.getSocialPostsController()).json()) as { id: string }[]).map((p) => p.id);

// ---------------------------------------------------------------- curtir

test("curtir não lê nenhuma aba e grava 1 insert + 1 item na fila", async () => {
  await ligarD1();
  const r = await curtir("p-1", "55555", tokenJogador);
  expect(await r.json()).toEqual({ ok: true, likes: 4 });
  expect(leiturasDaPlanilha).toEqual([]); // nenhuma readValues
  expect(escritasNaPlanilha).toEqual([]);
  expect(fila()).toHaveLength(1);
  expect(fila()[0]).toMatchObject({ aba: "SOCIAL_POSTS", operacao: "update", intervalo: "G2" });
  // a célula que a fila leva é o analytics novo (likes 4 e o jogador em likedBy), como a planilha ficaria hoje
  const celula = JSON.parse(fila()[0].valores_json)[0][0];
  expect(JSON.parse(celula)).toMatchObject({ likes: 4, comments: 1, likedBy: ["77", "88", "55555"] });
  expect(nCurtidas("p-1", "55555")).toBe(1);
  expect(analyticsDe("p-1").likes).toBe(4);
});

test("o mesmo jogador curtindo 2x não soma curtida, nem prestígio, nem aviso", async () => {
  await ligarD1();
  expect(((await (await curtir("p-1", "55555", tokenJogador)).json()) as { likes: number }).likes).toBe(4);
  expect(((await (await curtir("p-1", "55555", tokenJogador)).json()) as { likes: number }).likes).toBe(4);
  expect(prestigios.filter((p) => p.chave === "curtida")).toHaveLength(1);
  expect(notificacoes).toEqual([{ evento: "curtida_social", ownerId: "77", autorId: "55555", autorNome: "Alguém", tipoMedia: "social", tituloMedia: "texto p-1", topicId: "p-1", comentario: "" }]);
  expect(fila()).toHaveLength(1); // a 2ª não escreveu nada em lugar nenhum
});

test("jogador com 3 artistas curte 1x só (Review Focus 5)", async () => {
  for (const [n, h] of [["Artista A", "@a"], ["Artista B", "@b"], ["Artista C", "@c"]]) abas.SOCIAL_PERFIS.push([n, "Instagram", h, "", "", "55555", "0", "0"]);
  await ligarD1();
  // corpo do cliente real: só {postId, tgId, autor = @ do artista ativo}, sem `rede`
  for (const handle of ["@a", "@b", "@c"]) await curtirComoOCliente("p-1", "55555", handle, tokenJogador);
  expect(analyticsDe("p-1").likes).toBe(4);
  expect(nCurtidas("p-1")).toBe(1 + 2); // os 2 antigos (77 e 88) + 1 do jogador, não 3
  expect(nCurtidas("p-1", "55555")).toBe(1);
  expect(prestigios.filter((p) => p.chave === "curtida")).toHaveLength(1);
  // a linha nova guarda o artista e a rede da PRIMEIRA curtida (a que valeu)
  const c = sqlite.query("SELECT artista, rede FROM social_curtida WHERE post_id = 'p-1' AND jogador_id = '55555'").get() as { artista: string; rede: string };
  expect(c).toEqual({ artista: "Artista A", rede: "Instagram" });
});

test("curtidas de jogadores diferentes ao mesmo tempo somam todas (contagem no banco, sem perder atualização)", async () => {
  await ligarD1();
  const tokens = await Promise.all(["1001", "1002", "1003", "1004", "1005"].map((id) => issueSessionToken("J" + id, id)));
  await Promise.all(tokens.map((t, i) => curtir("p-1", `100${i + 1}`, t)));
  expect(analyticsDe("p-1").likes).toBe(3 + 5);
  expect(analyticsDe("p-1").likedBy).toHaveLength(2 + 5);
  expect(fila()).toHaveLength(5);
  // o item MAIS NOVO da fila tem o total certo: a planilha termina igual ao D1
  expect(JSON.parse(JSON.parse(fila()[4].valores_json)[0][0]).likes).toBe(8);
});

test("duplo clique: o MESMO jogador curtindo duas vezes ao mesmo tempo conta uma só", async () => {
  await ligarD1();
  const [a, b] = await Promise.all([curtir("p-1", "55555", tokenJogador), curtir("p-1", "55555", tokenJogador)]);
  expect([a.status, b.status]).toEqual([200, 200]);
  expect(analyticsDe("p-1").likes).toBe(4);
  expect(analyticsDe("p-1").likedBy.filter((x: string) => x === "55555")).toHaveLength(1);
  expect(nCurtidas("p-1", "55555")).toBe(1);
  expect(fila()).toHaveLength(1);
  expect(prestigios.filter((p) => p.chave === "curtida")).toHaveLength(1);
});

test("curtir post que não existe: 404 e nada gravado", async () => {
  await ligarD1();
  const r = await curtir("nao-existe", "55555", tokenJogador);
  expect(r.status).toBe(404);
  expect(fila()).toEqual([]);
});

test("sem sessão (ou com tgId de outra pessoa) a curtida é recusada: o corpo não prova quem é", async () => {
  await ligarD1();
  expect((await curtir("p-1", "55555", null)).status).toBe(401);
  expect((await curtir("p-1", "77", tokenJogador)).status).toBe(403); // jogador comum curtindo "como" outro
  expect(nCurtidas("p-1", "77")).toBe(1); // a de 77 que já existia, nenhuma nova
  expect(fila()).toEqual([]);
  // admin pode agir como outro jogador ("Ver como")
  expect((await curtir("p-2", "12345", tokenAdmin)).status).toBe(200);
  expect(nCurtidas("p-2", "12345")).toBe(1);
});

// A aba Curtidas do perfil lê por nome canônico + rede. O cliente real (curtirPostSocial) manda SÓ {postId, tgId, autor},
// com `autor` = o @ do artista ativo na rede do post (ou o nome dele, sem perfil) e SEM `rede`: o servidor é quem resolve.
const curtirComoOCliente = (postId: string, tgId: string, autor: string, token: string | null) =>
  C.curtirSocialPostController(pedido("/api/social/curtir", { postId, tgId, autor }, token));
const linhaDaCurtida = (postId: string, jogador: string) =>
  sqlite.query("SELECT artista, rede FROM social_curtida WHERE post_id = ? AND jogador_id = ?").get(postId, jogador) as { artista: string; rede: string };
const curtidasDoPerfil = async (artista: string, rede: string) =>
  ((await (await C.getSocialPerfilAtividadeController(new Request(`http://x/api/social/perfil/atividade?artista=${encodeURIComponent(artista)}&rede=${rede}&aba=Curtidas`, { headers: { authorization: `Bearer ${tokenJogador}` } }))).json()) as { posts: { id: string }[] }).posts.map((p) => p.id);

test("curtir com o corpo do cliente (só postId, tgId, @): a curtida aparece na aba Curtidas do perfil", async () => {
  abas.SOCIAL_PERFIS.push(["Artista A", "Instagram", "@a_ig", "", "", "55555", "0", "0"], ["Artista A", "Twitter", "@a_tw", "", "", "55555", "0", "0"]);
  await ligarD1();
  expect((await curtirComoOCliente("p-1", "55555", "@a_ig", tokenJogador)).status).toBe(200); // post do Instagram
  expect((await curtirComoOCliente("p-2", "55555", "@a_tw", tokenJogador)).status).toBe(200); // post do Twitter
  expect(linhaDaCurtida("p-1", "55555")).toEqual({ artista: "Artista A", rede: "Instagram" });
  expect(linhaDaCurtida("p-2", "55555")).toEqual({ artista: "Artista A", rede: "Twitter" });
  expect(await curtidasDoPerfil("Artista A", "Instagram")).toEqual(["p-1"]);
  expect(await curtidasDoPerfil("Artista A", "Twitter")).toEqual(["p-2"]);
});

test("curtir sem perfil na rede do post, com @ de outro jogador ou de outra rede: não vira curtida de perfil nenhum", async () => {
  abas.SOCIAL_PERFIS.push(["Artista A", "Instagram", "@a_ig", "", "", "55555", "0", "0"]);
  await ligarD1();
  // o @ da Artista A existe, mas na rede Instagram; o post p-2 é do Twitter e ela não tem perfil lá
  await curtirComoOCliente("p-2", "55555", "@a_ig", tokenJogador);
  expect(linhaDaCurtida("p-2", "55555")).toEqual({ artista: "", rede: "" });
  // o corpo não empresta o perfil dos outros: @nova é do jogador 77, quem manda é 55555
  await curtirComoOCliente("p-1", "55555", "@nova", tokenJogador);
  expect(linhaDaCurtida("p-1", "55555")).toEqual({ artista: "", rede: "" });
  expect(await curtidasDoPerfil("Nova Valente", "Instagram")).toEqual([]);
  // sem perfil nenhum configurado, o `autor` é o nome do artista: casa pelo nome (caixa e acento não importam)
  expect((await curtirComoOCliente("p-1", "99", "ARTISTA a", tokenKai)).status).toBe(200);
  expect(linhaDaCurtida("p-1", "99")).toEqual({ artista: "", rede: "" }); // 99 não tem perfil dele
});

// ---------------------------------------------------------------- comentar

test("comentar grava o comentário, soma 1 em analytics.comments e enfileira as duas cópias", async () => {
  await ligarD1();
  const r = await comentar("p-1", "muito bom", "55555", tokenJogador);
  expect(r.status).toBe(200);
  expect(leiturasDaPlanilha).toEqual([]);
  expect(escritasNaPlanilha).toEqual([]);
  const itens = fila();
  expect(itens.map((i) => `${i.aba} ${i.operacao} ${i.intervalo}`)).toEqual(["SOCIAL_COMMENTS append A3:E3", "SOCIAL_POSTS update G2"]);
  expect(JSON.parse(itens[0].valores_json)[0].slice(0, 3)).toEqual(["p-1", "Alguém", "muito bom"]);
  expect(JSON.parse(itens[0].valores_json)[0][4]).toBe("55555");
  expect(JSON.parse(JSON.parse(itens[1].valores_json)[0][0]).comments).toBe(2);
  expect(analyticsDe("p-1").comments).toBe(2);
  // o comentário aparece na leitura, com a linha da aba como rowIndex (a versão anterior edita por ela)
  const lidos = (await (await C.getSocialComentariosController(new Request("http://x/api/social/comentarios?postId=p-1"))).json()) as { texto: string; rowIndex: number }[];
  expect(lidos.map((c) => [c.texto, c.rowIndex])).toEqual([["legal", 2], ["muito bom", 3]]);
  expect(prestigios.map((p) => p.chave)).toContain("comentario");
  expect(notificacoes.map((n) => n.evento)).toEqual(["comentario_social"]);
});

test("dois comentários ao mesmo tempo ficam em linhas diferentes e os dois contam", async () => {
  await ligarD1();
  const t2 = await issueSessionToken("Outra", "55556");
  await Promise.all([comentar("p-1", "um", "55555", tokenJogador), comentar("p-1", "dois", "55556", t2)]);
  const linhas = sqlite.query("SELECT linha FROM social_comentario WHERE post_id = 'p-1' ORDER BY linha").all() as { linha: number }[];
  expect(linhas.map((l) => l.linha)).toEqual([2, 3, 4]);
  expect(analyticsDe("p-1").comments).toBe(3);
});

test("comentário vazio ou sem sessão não grava", async () => {
  await ligarD1();
  expect((await comentar("p-1", "   ", "55555", tokenJogador)).status).toBe(400);
  expect((await comentar("p-1", "oi", "55555", null)).status).toBe(401);
  expect(fila()).toEqual([]);
});

// ---------------------------------------------------------------- criar, editar, excluir post

test("criar post: D1 + item `update A{linha}:M{linha}` com as 13 células, sem tocar na planilha", async () => {
  await ligarD1();
  const r = await criarPost({ texto: "novo post", subtipo: "Feed" }, "55555", tokenJogador);
  const corpo = (await r.json()) as { ok: boolean; id: string };
  expect(corpo.ok).toBe(true);
  const p = linhaPost(corpo.id)!;
  expect(p.linha).toBe(6); // as linhas 2..5 existem; a próxima é a 6
  expect(leiturasDaPlanilha).toEqual([]);
  expect(escritasNaPlanilha).toEqual([]);
  const [item] = fila();
  expect(item).toMatchObject({ aba: "SOCIAL_POSTS", operacao: "update", intervalo: "A6:M6" });
  const celulas = JSON.parse(item.valores_json)[0] as string[];
  expect(celulas).toHaveLength(13);
  expect(celulas[0]).toBe(corpo.id);
  expect(celulas[3]).toBe("Nova Valente");
  expect(celulas[8]).toBe("55555");
  expect((await idsDoFeed())[0]).toBe(corpo.id); // a ação própria aparece na hora
  expect(prestigios.map((x) => x.chave)).toContain("post_social");
});

/** Registra, de cada `d.batch`, o SQL das declarações (para provar "a ação e a cópia na fila saem no MESMO batch"). */
function espiarBatches(): string[][] {
  const g = globalThis as unknown as { __CATALOGO_DB__: { prepare: (s: string) => any; batch: (st: any[]) => Promise<unknown> } };
  const batches: string[][] = [];
  const prepOriginal = g.__CATALOGO_DB__.prepare;
  const batchOriginal = g.__CATALOGO_DB__.batch;
  const marcar = (st: any, sql: string): any => ({ ...st, __sql: sql, bind: (...v: unknown[]) => marcar(st.bind(...v), sql) });
  g.__CATALOGO_DB__.prepare = (sql: string) => marcar(prepOriginal(sql), sql);
  g.__CATALOGO_DB__.batch = (st: any[]) => {
    batches.push(st.map((x) => String(x.__sql ?? "")));
    return batchOriginal(st);
  };
  return batches;
}

test("Task 5 (P6): criar post grava o post E a cópia na fila no MESMO batch (um só, transacional)", async () => {
  await ligarD1();
  const batches = espiarBatches();
  const r = await criarPost({ texto: "um batch só", subtipo: "Feed" }, "55555", tokenJogador);
  expect(((await r.json()) as { ok: boolean }).ok).toBe(true);
  const dosPosts = batches.filter((b) => b.some((q) => /INSERT\b.*\bsocial_post\b/is.test(q)));
  expect(dosPosts).toHaveLength(1);
  expect(dosPosts[0].some((q) => /INSERT\b.*\bfila_backup_planilha\b/is.test(q))).toBe(true);
  // e a fila não ganhou nenhum batch só dela
  expect(batches.filter((b) => b.every((q) => /fila_backup_planilha/.test(q)))).toEqual([]);
});

/**
 * Faz as `n` primeiras leituras de "próxima linha" esperarem umas pelas outras: todas veem o MESMO
 * MAX(linha), como duas pessoas postando no mesmo instante. Sem isso a corrida depende da sorte.
 */
function forcarLeiturasSimultaneasDeLinha(n: number) {
  const g = globalThis as unknown as { __CATALOGO_DB__: { prepare: (s: string) => any } };
  const prepOriginal = g.__CATALOGO_DB__.prepare;
  let chegaram = 0;
  let liberar!: () => void;
  const porta = new Promise<void>((r) => (liberar = r));
  let preparadas = 0;
  g.__CATALOGO_DB__.prepare = (sql: string) => {
    const st = prepOriginal(sql);
    if (!/^SELECT MAX\(linha\)/.test(sql) || preparadas++ >= n) return st;
    return {
      ...st,
      all: async () => {
        const r = await st.all(); // lê o MAX AGORA...
        if (++chegaram >= n) liberar();
        await porta; // ...e só segue quando todos leram
        return r;
      },
    };
  };
}

test("dois posts que leram a MESMA linha ao mesmo tempo: o segundo escolhe a seguinte (guarda de linha)", async () => {
  await ligarD1();
  forcarLeiturasSimultaneasDeLinha(2);
  const t2 = await issueSessionToken("Outra", "55556");
  const [a, b] = await Promise.all([criarPost({ texto: "a" }, "55555", tokenJogador), criarPost({ texto: "b" }, "55556", t2)]);
  expect([a.status, b.status]).toEqual([200, 200]);
  const linhas = (sqlite.query("SELECT linha FROM social_post WHERE linha >= 6 ORDER BY linha").all() as { linha: number }[]).map((l) => l.linha);
  expect(linhas).toEqual([6, 7]);
  expect(fila().map((i) => i.intervalo).sort()).toEqual(["A6:M6", "A7:M7"]);
});

test("dois comentários que leram a MESMA linha ao mesmo tempo: o segundo escolhe a seguinte", async () => {
  await ligarD1();
  forcarLeiturasSimultaneasDeLinha(2);
  const t2 = await issueSessionToken("Outra", "55556");
  await Promise.all([comentar("p-1", "um", "55555", tokenJogador), comentar("p-1", "dois", "55556", t2)]);
  const linhas = (sqlite.query("SELECT linha FROM social_comentario ORDER BY linha").all() as { linha: number }[]).map((l) => l.linha);
  expect(linhas).toEqual([2, 3, 4]);
  expect(fila().filter((i) => i.aba === "SOCIAL_COMMENTS").map((i) => i.intervalo).sort()).toEqual(["A3:E3", "A4:E4"]);
});

test("dois posts ao mesmo tempo não dividem a mesma linha da planilha", async () => {
  await ligarD1();
  const t2 = await issueSessionToken("Outra", "55556");
  await Promise.all([criarPost({ texto: "a" }, "55555", tokenJogador), criarPost({ texto: "b" }, "55556", t2)]);
  const linhas = (sqlite.query("SELECT linha FROM social_post WHERE linha >= 6 ORDER BY linha").all() as { linha: number }[]).map((l) => l.linha);
  expect(linhas).toEqual([6, 7]);
  expect(fila().map((i) => i.intervalo).sort()).toEqual(["A6:M6", "A7:M7"]);
});

test("post sem conteúdo ou sem sessão não grava", async () => {
  await ligarD1();
  expect((await criarPost({ texto: "", media_url: "" }, "55555", tokenJogador)).status).toBe(400);
  expect((await criarPost({}, "55555", null)).status).toBe(401);
  expect(fila()).toEqual([]);
});

test("editar post: só o dono (ou admin); D1 e fila recebem as mesmas células de hoje", async () => {
  await ligarD1();
  const corpo = (texto: string, extra: Record<string, unknown> = {}) => ({ postId: "p-1", texto, media_url: "", tgId: "77", ...extra });
  expect((await C.editSocialPostController(pedido("/x", corpo("hack"), tokenJogador))).status).toBe(403);
  expect((await C.editSocialPostController(pedido("/x", { ...corpo("hack"), tgId: "55555" }, tokenJogador))).status).toBe(403);
  expect(linhaPost("p-1")!.texto).toBe("texto p-1");
  expect((await C.editSocialPostController(pedido("/x", corpo("editado", { autor: "Nome Novo" }), tokenDono))).status).toBe(200);
  expect(linhaPost("p-1")!.texto).toBe("editado");
  expect(linhaPost("p-1")!.autor).toBe("Nome Novo");
  expect(fila().map((i) => `${i.operacao} ${i.intervalo}`)).toEqual(["update D2:F2", "update J2"]);
  expect(JSON.parse(fila()[0].valores_json)).toEqual([["Nome Novo", "editado", ""]]);
  expect(escritasNaPlanilha).toEqual([]);
});

test("excluir post: limpa A:M na fila (nunca apaga linha) e some da leitura; só o dono, 24h", async () => {
  await ligarD1();
  const corpo = (postId: string, tgId: string) => ({ postId, tgId });
  expect((await C.deleteSocialPostController(pedido("/x", corpo("p-1", "55555"), tokenJogador))).status).toBe(403);
  expect((await C.deleteSocialPostController(pedido("/x", corpo("p-1", "77"), tokenDono))).status).toBe(200);
  expect(await idsDoFeed()).not.toContain("p-1");
  expect(fila()).toEqual([{ aba: "SOCIAL_POSTS", operacao: "clear", intervalo: "A2:M2", valores_json: null }]);
  // passou de 24h: o dono não apaga mais, o admin sim
  expect((await C.deleteSocialPostController(pedido("/x", corpo("story-velho", "77"), tokenDono))).status).toBe(403);
  expect((await C.deleteSocialPostController(pedido("/x", corpo("story-velho", ADMIN_TG_ID), tokenAdmin))).status).toBe(200);
  expect(fila().every((i) => i.operacao !== "delete")).toBe(true);
});

test("editar comentário: só quem escreveu; D1 e fila `update C{linha}`", async () => {
  await ligarD1();
  const corpo = (tgId: string) => ({ rowIndex: 2, texto: "corrigido", tgId });
  expect((await C.editSocialCommentController(pedido("/x", corpo("55555"), tokenJogador))).status).toBe(403);
  expect((await C.editSocialCommentController(pedido("/x", corpo("99"), tokenKai))).status).toBe(200);
  const lidos = (await (await C.getSocialComentariosController(new Request("http://x/api/social/comentarios?postId=p-1"))).json()) as { texto: string }[];
  expect(lidos[0].texto).toBe("corrigido");
  expect(fila()).toEqual([{ aba: "SOCIAL_COMMENTS", operacao: "update", intervalo: "C2", valores_json: '[["corrigido"]]' }]);
});

// ---------------------------------------------------------------- perfis e matérias

test("salvar perfil: existente atualiza C:E e H; novo entra no fim com os 8 campos", async () => {
  await ligarD1();
  const salvar = (payload: Record<string, unknown>, tgId = "55555") =>
    C.saveSocialPerfilController(pedido("/x", { tgId, payload: JSON.stringify(payload) }, tokenJogador));
  expect((await salvar({ artista: "nova valente", rede: "INSTAGRAM", handle: "@nv", bio: "nova bio", avatar_url: "a.jpg", seguindo: 12 })).status).toBe(200);
  expect(fila().map((i) => `${i.operacao} ${i.intervalo}`)).toEqual(["update C2:E2", "update H2"]);
  expect(JSON.parse(fila()[0].valores_json)).toEqual([["@nv", "nova bio", "a.jpg"]]);
  expect(JSON.parse(fila()[1].valores_json)).toEqual([["12"]]);
  expect((await salvar({ artista: "Kai", rede: "Twitter", handle: "@kai", bio: "", seguindo: 3 })).status).toBe(200);
  const nova = fila()[2];
  // A5:H5 (era A4:H4) desde 31/12/2026: a fixture ganhou o perfil de Twitter
  // da Nova Valente na linha 4, porque postar numa rede passou a exigir perfil
  // nela. O perfil novo entra depois dele, no fim da aba.
  expect(nova).toMatchObject({ aba: "SOCIAL_PERFIS", operacao: "append", intervalo: "A5:H5" });
  expect(JSON.parse(nova.valores_json)).toEqual([["Kai", "Twitter", "@kai", "", "", "55555", "0", "3"]]);
  const perfis = (await (await C.getSocialPerfisController()).json()) as { artista: string; handle: string; seguindo: number }[];
  expect(perfis.map((p) => [p.artista, p.handle, p.seguindo])).toEqual([
    ["Nova Valente", "@nv", 12], ["Pitchfork", "@pf", 1234],
    ["Nova Valente", "@nova_tt", 10], // o de Twitter da fixture (linha 4)
    ["Kai", "@kai", 3],
  ]);
  expect(escritasNaPlanilha).toEqual([]);
});

test("matérias: publicar, editar e excluir no D1, com cópia pela fila (nada some da leitura nova)", async () => {
  await ligarD1();
  const id = await C.publicarNewsSocial({ titulo: "T", conteudo: "C", autor: "Pitchfork", telegramId: "77", origemTipo: "tour", origemId: "t-1", origemShow: 2 });
  const lidas = async () => ((await (await C.getSocialNewsController()).json()) as { id: string; titulo: string }[]);
  expect((await lidas()).map((n) => n.id)).toContain(id);
  expect(fila()[0]).toMatchObject({ aba: "SOCIAL_NEWS", operacao: "update", intervalo: "A3:J3" });
  expect(JSON.parse(fila()[0].valores_json)[0].slice(7)).toEqual(["tour", "t-1", "2"]);
  const ed = await C.editSocialNewsController(pedido("/x", { id, titulo: "T2", conteudo: "C2", imagem: "i.jpg", tgId: "77" }, tokenDono));
  expect(ed.status).toBe(200);
  expect((await lidas()).find((n) => n.id === id)!.titulo).toBe("T2");
  expect(fila()[1]).toMatchObject({ aba: "SOCIAL_NEWS", operacao: "update", intervalo: "B3:D3" });
  expect((await C.deleteSocialNewsController(pedido("/x", { id, tgId: "55555" }, tokenJogador))).status).toBe(403);
  expect((await C.deleteSocialNewsController(pedido("/x", { id, tgId: "77" }, tokenDono))).status).toBe(200);
  expect((await lidas()).map((n) => n.id)).not.toContain(id);
  expect(fila()[2]).toMatchObject({ aba: "SOCIAL_NEWS", operacao: "clear", intervalo: "A3:J3" });
  expect(escritasNaPlanilha).toEqual([]);
});

// ---------------------------------------------------------------- story expirado (Review Focus 1)

test("story expirado apagado não volta na leitura seguinte (Review Focus 1)", async () => {
  await ligarD1();
  expect(await idsDoFeed()).toContain("story-velho");
  const r = await C.limparStoriesExpiradosScheduled();
  expect(r.apagados).toBe(1);
  expect(fila().find((i) => i.operacao === "delete")).toBeUndefined(); // nunca apagar linha
  expect(fila()).toEqual([{ aba: "SOCIAL_POSTS", operacao: "clear", intervalo: "A4:M4", valores_json: null }]);
  expect((await S.lerPostsDoD1({})).itens.map((p: { id: string }) => p.id)).not.toContain("story-velho");
  expect(await idsDoFeed()).toContain("story-novo"); // o de menos de 24h fica
  expect(leiturasDaPlanilha).toEqual([]); // e a limpeza não leu a aba inteira
  expect(escritasNaPlanilha).toEqual([]);
  // a segunda rodada não acha mais nada
  expect((await C.limparStoriesExpiradosScheduled()).apagados).toBe(0);
});

test("a busca de stories vencidos usa o índice parcial (nada de varrer a tabela de posts)", async () => {
  await ligarD1();
  const plano = (sqlite.query(`EXPLAIN QUERY PLAN ${S.SQL_STORIES_EXPIRADOS.replace("?", "1")}`).all() as { detail: string }[]).map((p) => p.detail).join(" | ");
  expect(plano).toMatch(/idx_social_post_story/);
  expect(plano).not.toMatch(/SCAN social_post(?! USING)/);
});

// ---------------------------------------------------------------- transição (Review Focus 4)

test("estado carregando/pausado recusa a escrita com 503 e não grava nada (Review Focus 4)", async () => {
  await ligarD1();
  for (const estado of ["carregando", "pausado"]) {
    definirEstado(estado);
    const chamadas: [string, () => Promise<Response>][] = [
      ["curtir", () => curtir("p-1", "55555", tokenJogador)],
      ["comentar", () => comentar("p-1", "oi", "55555", tokenJogador)],
      ["criar", () => criarPost({}, "55555", tokenJogador)],
      ["editar", () => C.editSocialPostController(pedido("/x", { postId: "p-1", texto: "x", tgId: "77" }, tokenDono))],
      ["excluir", () => C.deleteSocialPostController(pedido("/x", { postId: "p-1", tgId: "77" }, tokenDono))],
      ["editar comentário", () => C.editSocialCommentController(pedido("/x", { rowIndex: 2, texto: "x", tgId: "99" }, tokenKai))],
      ["perfil", () => C.saveSocialPerfilController(pedido("/x", { tgId: "55555", payload: JSON.stringify({ artista: "A", rede: "Twitter" }) }, tokenJogador))],
      ["matéria", () => C.saveSocialNewsController(pedido("/x", { tgId: "77", payload: JSON.stringify({ titulo: "t", conteudo: "c", autor: "a" }) }, tokenDono))],
      ["editar matéria", () => C.editSocialNewsController(pedido("/x", { id: "n-1", titulo: "t", conteudo: "c", tgId: "77" }, tokenDono))],
      ["excluir matéria", () => C.deleteSocialNewsController(pedido("/x", { id: "n-1", tgId: "77" }, tokenDono))],
    ];
    for (const [nome, chamar] of chamadas) {
      const r = await chamar();
      expect([nome, r.status]).toEqual([nome, 503]);
      expect(((await r.json()) as { ok: boolean; error: string }).ok).toBe(false);
    }
    expect((await C.limparStoriesExpiradosScheduled()).apagados).toBe(0);
    expect(nCurtidas("p-1", "55555")).toBe(0);
    expect(fila()).toEqual([]);
    expect(escritasNaPlanilha).toEqual([]); // nada gravado "por baixo" na planilha
    expect(prestigios).toEqual([]);
  }
  expect(await S.recusaSeEmTransicao()).not.toBeNull();
  definirEstado("on");
  expect(await S.recusaSeEmTransicao()).toBeNull();
});

// ---------------------------------------------------------------- off: o caminho de hoje

test("com a leitura desligada (off) a curtida continua indo para a planilha, como hoje, e o D1 fica quieto", async () => {
  await S.garantirTabelasSocial();
  const r = await curtir("p-1", "55555", tokenJogador);
  expect(await r.json()).toEqual({ ok: true, likes: 4 });
  expect(leiturasDaPlanilha.length).toBeGreaterThan(0);
  expect(escritasNaPlanilha).toEqual(["update SOCIAL_POSTS!G2"]);
  expect(JSON.parse(abas.SOCIAL_POSTS[1][6])).toMatchObject({ likes: 4, likedBy: ["77", "88", "55555"] });
  expect(fila()).toEqual([]);
  expect(nCurtidas("p-1")).toBe(0);
});

test("post interno do pre-save (sem sessão) só vale com `confiarNoCorpo`", async () => {
  await ligarD1();
  const corpo = { tgId: "55555", payload: JSON.stringify({ tipo: "Twitter", autor: "Nova Valente", texto: "x" }) };
  expect((await C.createSocialPostController(pedido("/x", corpo, null))).status).toBe(401);
  expect((await C.createSocialPostController(pedido("/x", corpo, null), { confiarNoCorpo: true })).status).toBe(200);
});

// ---------------------------------------------------------------- a cópia pela fila fica igual ao D1

// Task 6: seguidores de artista agora é calculado (contadores), não o número da aba; só o de perfil de
// mídia ("Todos") segue igual à planilha. A comparação ignora o de artista (coberto em social-seguidores).
const semSeguidoresDeArtista = (json: string): string =>
  JSON.stringify((JSON.parse(json) as { telegramId: string; seguidores: number }[]).map((p) => (p.telegramId === "Todos" ? p : { ...p, seguidores: 0 })));

test("repetir a fila na planilha deixa as 4 abas iguais ao D1 (cópia fiel)", async () => {
  await ligarD1();
  const copia = JSON.parse(JSON.stringify(abas)) as Record<string, Aba>; // a planilha no instante da virada
  const t2 = await issueSessionToken("Outra", "55556");
  await curtir("p-1", "55555", tokenJogador);
  await curtir("p-1", "55556", t2);
  await comentar("p-2", "um comentário", "55555", tokenJogador);
  const nova = (await (await criarPost({ texto: "post novo" }, "55555", tokenJogador)).json()) as { id: string };
  await C.editSocialPostController(pedido("/x", { postId: nova.id, texto: "post novo editado", media_url: "", tgId: "55555" }, tokenJogador));
  await C.deleteSocialPostController(pedido("/x", { postId: "p-2", tgId: ADMIN_TG_ID }, tokenAdmin));
  await C.limparStoriesExpiradosScheduled();
  await C.saveSocialPerfilController(pedido("/x", { tgId: "55555", payload: JSON.stringify({ artista: "Kai", rede: "Twitter", handle: "@kai", bio: "b", seguindo: 2 }) }, tokenJogador));
  await C.saveSocialPerfilController(pedido("/x", { tgId: "55555", payload: JSON.stringify({ artista: "Nova Valente", rede: "Instagram", handle: "@nv2", bio: "b2", seguindo: 5 }) }, tokenJogador));
  const idNews = await C.publicarNewsSocial({ titulo: "T", conteudo: "C", autor: "Pitchfork", telegramId: "77" });
  await C.editSocialNewsController(pedido("/x", { id: idNews, titulo: "T2", conteudo: "C2", tgId: "77" }, tokenDono));
  // despacha, na ordem, o que está na fila
  for (const i of fila()) {
    const aba = (copia[i.aba] ??= []);
    if (i.operacao === "clear") limparNaAba(aba, i.intervalo);
    else escreverNaAba(aba, i.intervalo, JSON.parse(i.valores_json));
  }
  // a planilha reconstruída, lida como o app lê (D1 de novo a partir da cópia), dá as mesmas respostas
  const doD1 = {
    posts: JSON.stringify(await (await C.getSocialPostsController()).json()),
    perfis: JSON.stringify(await (await C.getSocialPerfisController()).json()),
    news: JSON.stringify(await (await C.getSocialNewsController()).json()),
    comentarios: JSON.stringify(await (await C.getSocialComentariosController(new Request("http://x/api/social/comentarios?postId=p-2"))).json()),
  };
  sqlite = instalarFakeD1(); // um D1 novo, carregado só da cópia
  S._zerarCacheSocialParaTeste();
  const r = await S.migrarSocialDasAbas({ posts: copia.SOCIAL_POSTS, comentarios: copia.SOCIAL_COMMENTS, perfis: copia.SOCIAL_PERFIS, news: copia.SOCIAL_NEWS });
  expect(r.conferido).toBe(true);
  await S.definirLeituraSocialNoD1(true);
  S._zerarCacheSocialParaTeste();
  const daCopia = {
    posts: JSON.stringify(await (await C.getSocialPostsController()).json()),
    perfis: JSON.stringify(await (await C.getSocialPerfisController()).json()),
    news: JSON.stringify(await (await C.getSocialNewsController()).json()),
    comentarios: JSON.stringify(await (await C.getSocialComentariosController(new Request("http://x/api/social/comentarios?postId=p-2"))).json()),
  };
  expect(r.ignoradas).toEqual([]);
  expect(daCopia.posts).toBe(doD1.posts);
  expect(semSeguidoresDeArtista(daCopia.perfis)).toBe(semSeguidoresDeArtista(doD1.perfis));
  expect(daCopia.news).toBe(doD1.news);
  expect(daCopia.comentarios).toBe(doD1.comentarios);
});
