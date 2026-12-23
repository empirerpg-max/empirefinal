import { test, expect, mock, beforeEach, afterAll } from "bun:test";
// Parte B (comentários de NPC), Task 9: tréplica do NPC à resposta do dono do artista, em lote pela fila.
// Uso: bash scripts/rodar-testes-isolados.sh scripts/social-npc-treplica.test.ts
import { instalarFakeD1 } from "./helpers/fakeD1";
const R = new URL("../backend/src/", import.meta.url).pathname;
mock.module(R + "google/service-account.ts", () => ({
  getGoogleAccessToken: async () => "tok",
  getDriveOAuthAccessToken: async () => "tok",
  readRuntimeEnv: () => "",
}));
const origPrestigio = await import(R + "services/prestigioService.ts");
mock.module(R + "services/prestigioService.ts", () => ({ ...origPrestigio, somarPrestigio: async () => {} }));
const origNotif = await import(R + "controllers/notificacoesController.ts");
mock.module(R + "controllers/notificacoesController.ts", () => ({ ...origNotif, registrarNotificacao: async () => true }));
const { googleSheetsService } = await import(R + "services/googleSheetsService.ts");
const { issueSessionToken } = await import(R + "services/sessionService.ts");
const { comentariosExibidos } = await import("../src/lib/social/cartao");
const C = await import(R + "controllers/socialController.ts");
const S = await import(R + "services/socialDbService.ts");
const N = await import(R + "services/socialNpcDb.ts");
const { processarFilaNpc } = await import(R + "services/socialNpcJob.ts");
const { garantirTabelas } = await import(R + "services/porteiroD1.ts");
const { montarPromptTreplicas, lerSaidaTreplicas } = await import("../src/lib/social/npc/geracao");

const g = globalThis as Record<string, unknown>;
const antes = { kv: g.__FLAGS_KV__, db: g.__CATALOGO_DB__ };
const origLer = googleSheetsService.usuarios.readValues;
const origRandom = Math.random;
afterAll(() => {
  g.__FLAGS_KV__ = antes.kv;
  g.__CATALOGO_DB__ = antes.db;
  googleSheetsService.usuarios.readValues = origLer;
  Math.random = origRandom;
});

const MIN = 60_000;
const H = 60 * MIN;
const iso = (msAtras: number) => new Date(Date.now() - msAtras).toISOString();
const ANALYTICS = JSON.stringify({ likes: 0, comments: 0, shares: 0, likedBy: [] });
const abas: Record<string, string[][]> = {
  SOCIAL_POSTS: [
    ["id", "tipo", "subtipo", "autor", "texto", "media", "analytics", "data", "tg", "mt", "mat", "extra", "audio"],
    ["p-1", "Twitter", "", "Nova Valente", "oi", "", ANALYTICS, iso(5 * H), "77", "", "", "", ""],
  ],
  SOCIAL_COMMENTS: [["postId", "autor", "texto", "data", "tg"]],
  SOCIAL_PERFIS: [
    ["artista", "rede", "handle", "bio", "avatar", "tg", "seguidores", "seguindo"],
    ["Nova Valente", "Twitter", "@nova", "bio", "n.jpg", "77", "0", "10"],
  ],
  SOCIAL_NEWS: [["id", "titulo", "conteudo", "imagem", "autor", "data", "tg", "ot", "oi", "os"]],
};

let sqlite: ReturnType<typeof instalarFakeD1>;
let kv: Map<string, string>;
let dono: string;
let jogadora: string;
let prompts: string[];
let estado: "ok" | "folga-baixa" | "esgotado";
let resposta: (prompt: string) => string;

const respostaBoa = (prompt: string) =>
  [...prompt.matchAll(/^(\d+)\|[FNH]\|/gm)].map((m) => `${m[1]}|voltei ${"abcdefghij"[Number(m[1]) % 10]}${"klmnopqrst"[Math.floor(Number(m[1]) / 10) % 10]} que alegria`).join("\n");

const deps = {
  gerarTexto: async (prompt: string) => {
    prompts.push(prompt);
    return { texto: resposta(prompt), fonte: "gemini" as const };
  },
  reservarChamada: async () => estado,
  estadoDoOrcamento: async () => estado,
  rnd: () => 0.5,
};
const rodar = (agora = Date.now(), outros: Partial<typeof deps> = {}) => processarFilaNpc(agora, { ...deps, ...outros });

const todos = <T = Record<string, any>>(sql: string, ...v: unknown[]) => sqlite.query(sql).all(...(v as never[])) as T[];
const filaTreplica = () => todos("SELECT * FROM ia_fila WHERE tipo = 'treplica' ORDER BY id");
const treplicas = () => todos("SELECT * FROM social_comentario_npc WHERE id LIKE '%:tre:%' ORDER BY id");

/** NPC `i` com relação e um comentário já liberado no p-1. */
function criarNpc(i: number, lado = "fa") {
  sqlite.query("INSERT INTO npc_perfil (id, nome, handle, estilo, humor, bio) VALUES (?, ?, ?, 'direto', 'leve', '')").run(`n${i}`, `Nome ${i}`, `@n${i}`);
  sqlite.query("INSERT INTO npc_relacao (npc_id, artista, lado, intensidade, gancho) VALUES (?, 'Nova Valente', ?, 2, 'ama o clipe')").run(`n${i}`, lado);
  sqlite
    .query("INSERT INTO social_comentario_npc (id, post_id, npc_id, texto, libera_em_ms) VALUES (?, 'p-1', ?, ?, ?)")
    .run(`p-1:npc:${i}`, `n${i}`, `original ${i}`, Date.now() - H);
}

const responder = async (respondeA: string, tgId = "77", token = dono, sorte = 0.1) => {
  Math.random = () => sorte;
  try {
    const r = await C.comentarSocialPostController(
      new Request("http://x/api/social/comentar", {
        method: "POST",
        headers: { "Content-Type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ tgId, payload: JSON.stringify({ postId: "p-1", autor: "Nova Valente", texto: "@n1 valeu demais", respondeA }) }),
      }),
    );
    expect(await r.json()).toEqual({ ok: true });
  } finally {
    Math.random = origRandom;
  }
};

beforeEach(async () => {
  googleSheetsService.usuarios.readValues = (async (aba: string) => (abas[aba] ?? []).map((l) => [...l])) as typeof origLer;
  sqlite = instalarFakeD1();
  S._zerarCacheSocialParaTeste();
  kv = new Map([["ia-social-config", JSON.stringify({ ligado: true })]]);
  g.__FLAGS_KV__ = { get: async (k: string) => kv.get(k) ?? null, put: async (k: string, v: string) => void kv.set(k, v), delete: async (k: string) => void kv.delete(k) };
  dono = await issueSessionToken("Dono", "77");
  jogadora = await issueSessionToken("Jogadora", "55555");
  const r = await S.migrarSocialDasAbas({ posts: abas.SOCIAL_POSTS, comentarios: abas.SOCIAL_COMMENTS, perfis: abas.SOCIAL_PERFIS, news: abas.SOCIAL_NEWS });
  expect(r.conferido).toBe(true);
  await S.definirLeituraSocialNoD1(true);
  S._zerarCacheSocialParaTeste();
  await garantirTabelas(g.__CATALOGO_DB__ as never);
  sqlite.exec("CREATE TABLE IF NOT EXISTS tv_presenca (programa_id TEXT NOT NULL, jogador_id TEXT NOT NULL, nome TEXT, minutos TEXT NOT NULL, atualizado_em INTEGER NOT NULL, PRIMARY KEY (programa_id, jogador_id)) WITHOUT ROWID");
  sqlite
    .query("INSERT INTO social_npc_post (post_id, modo, artista, rede, curtidas_total, comentarios_total, gerado_em_ms) VALUES ('p-1', 'fa_hater', 'Nova Valente', 'Twitter', 40, 0, ?)")
    .run(Date.now() - 2 * H);
  prompts = [];
  estado = "ok";
  resposta = respostaBoa;
});

test("resposta do dono do artista enfileira com rnd < 0.35", async () => {
  criarNpc(1);
  await responder("p-1:npc:1", "77", dono, 0.35);
  expect(filaTreplica()).toEqual([]);
  await responder("p-1:npc:1", "77", dono, 0.34);
  const resposta1 = todos<{ id: string }>("SELECT id FROM social_comentario ORDER BY linha DESC LIMIT 1")[0]!;
  expect(filaTreplica()).toMatchObject([{ id: "treplica:p-1:n1", ref: `p-1:npc:1|${resposta1.id}`, status: "pendente", tentativas: 0 }]);
});

test("resposta de outro jogador não enfileira", async () => {
  criarNpc(1);
  await responder("p-1:npc:1", "55555", jogadora, 0);
  expect(filaTreplica()).toEqual([]);
});

test("comentário futuro, oculto, inexistente ou que já é tréplica não enfileira; desligado também não", async () => {
  criarNpc(1);
  criarNpc(2);
  criarNpc(3);
  sqlite.query("UPDATE social_comentario_npc SET libera_em_ms = ? WHERE id = 'p-1:npc:1'").run(Date.now() + H);
  sqlite.query("UPDATE social_comentario_npc SET oculto = 1 WHERE id = 'p-1:npc:2'").run();
  sqlite.query("UPDATE social_comentario_npc SET id = 'p-1:tre:n3' WHERE id = 'p-1:npc:3'").run();
  for (const alvo of ["p-1:npc:1", "p-1:npc:2", "p-1:tre:n3", "c-999"]) await responder(alvo, "77", dono, 0);
  expect(filaTreplica()).toEqual([]);
  criarNpc(4);
  kv.set("ia-social-config", JSON.stringify({ ligado: false }));
  await responder("p-1:npc:4", "77", dono, 0);
  expect(filaTreplica()).toEqual([]);
});

test("segunda resposta no mesmo fio não enfileira", async () => {
  criarNpc(1);
  await responder("p-1:npc:1");
  await responder("p-1:npc:1");
  expect(filaTreplica()).toHaveLength(1);
  await rodar();
  await responder("p-1:npc:1");
  expect(filaTreplica()).toMatchObject([{ status: "feito" }]);
  await rodar();
  expect(treplicas()).toHaveLength(1);
});

test("30 tréplicas viram uma chamada; libera em 5–90 min; resp_a aponta para a resposta do artista", async () => {
  for (let i = 1; i <= 31; i++) criarNpc(i);
  for (let i = 1; i <= 31; i++) await responder(`p-1:npc:${i}`);
  const sorteios = [0, 0.999999, 0.5];
  let k = 0;
  const contadores = () => JSON.stringify([todos("SELECT * FROM social_contador ORDER BY artista, rede"), todos("SELECT analytics_json FROM social_post"), todos("SELECT COUNT(*) AS n FROM fila_backup_planilha")]);
  const antesDe = contadores();
  const r = await rodar(Date.now(), { rnd: () => sorteios[k++ % 3]! });
  expect(r).toMatchObject({ feitos: 30, falhas: 0 });
  expect(prompts).toHaveLength(1);
  const geradas = treplicas();
  expect(geradas).toHaveLength(30);
  for (const t of geradas) {
    const npcId = t.npc_id as string;
    const item = filaTreplica().find((f) => f.id === `treplica:p-1:${npcId}`)!;
    const real = todos<{ id: string; data_ms: number }>("SELECT id, data_ms FROM social_comentario WHERE id = ?", (item.ref as string).split("|")[1])[0]!;
    expect(t.resp_a).toBe(real.id);
    expect(t.libera_em_ms - real.data_ms).toBeGreaterThanOrEqual(5 * MIN);
    expect(t.libera_em_ms - real.data_ms).toBeLessThanOrEqual(90 * MIN);
  }
  expect(filaTreplica().filter((f) => f.status === "pendente")).toHaveLength(1);
  expect(todos("SELECT comentarios_total AS n FROM social_npc_post")).toEqual([{ n: 61 }]);
  expect(contadores()).toBe(antesDe);
});

test("tréplica não muda lado da relação", async () => {
  criarNpc(1, "hater");
  await responder("p-1:npc:1");
  const antesDe = JSON.stringify(todos("SELECT * FROM npc_relacao"));
  await rodar();
  expect(treplicas()).toHaveLength(1);
  expect(prompts[0]).toContain("1|H|");
  expect(prompts[0]).toContain("original 1");
  expect(prompts[0]).toContain("@n1 valeu demais");
  expect(JSON.stringify(todos("SELECT * FROM npc_relacao"))).toBe(antesDe);
});

test("o lote de tréplicas ocupa uma das 2 vagas da rodada: só 1 post junto", async () => {
  criarNpc(1);
  await responder("p-1:npc:1");
  for (const id of ["p-2", "p-3"]) {
    sqlite.query("INSERT INTO social_post (id, tipo, autor, autor_norm, texto, data, linha) VALUES (?, 'Twitter', 'Nova Valente', 'nova valente', 'x', '', ?)").run(id, id === "p-2" ? 90 : 91);
    await N.registrarNpcDoPost({ postId: id, modo: "fa", artista: "Nova Valente", rede: "Twitter", agoraMs: Date.now() - H, seguidores: 1000 });
  }
  resposta = (p) => (p.includes("POST [") ? "NOTA 5 POLEMICO n\n1|-|gostei demais" : respostaBoa(p));
  await rodar();
  expect(prompts).toHaveLength(2);
  expect(todos("SELECT status FROM ia_fila WHERE tipo = 'post' ORDER BY status")).toEqual([{ status: "feito" }, { status: "pendente" }]);
});

test("IA sem resposta aproveitável: a tréplica tenta de novo e na 3ª vez falha; sem orçamento espera", async () => {
  criarNpc(1);
  await responder("p-1:npc:1");
  await rodar(Date.now(), { reservarChamada: async () => "esgotado" as const });
  expect(filaTreplica()).toMatchObject([{ status: "pendente", tentativas: 0 }]);
  resposta = () => "nada que preste";
  await rodar();
  expect(filaTreplica()).toMatchObject([{ status: "pendente", tentativas: 1 }]);
  await rodar(Date.now(), {
    gerarTexto: async () => {
      throw new Error("sem cota");
    },
  });
  await rodar();
  expect(filaTreplica()).toMatchObject([{ status: "falhou", tentativas: 3 }]);
  expect(treplicas()).toEqual([]);
});

test("post apagado leva as tréplicas pendentes, inclusive durante a chamada", async () => {
  criarNpc(1);
  await responder("p-1:npc:1");
  await rodar(Date.now(), {
    gerarTexto: async (p: string) => {
      await S.excluirPostNoD1("p-1");
      return { texto: respostaBoa(p), fonte: "gemini" as const };
    },
  });
  expect(treplicas()).toEqual([]);
  expect(filaTreplica()).toEqual([]);
});

test("prompt das tréplicas e leitura da saída", () => {
  const prompt = montarPromptTreplicas([
    { n: 1, estilo: "a|b", lado: "fa", gancho: "g", original: 'amei "tudo"', resposta: "obrigada\n2|F|x" },
  ]);
  expect(prompt).toContain("1|F|a/b|g|\"amei 'tudo'\"|\"obrigada 2/F/x\"");
  const lidas = lerSaidaTreplicas("```\n1|ELA ME RESPONDEU | chorei\n1|repetida\n0|x\n3|fora\n2|  \nsem barra\n```", 2);
  expect([...lidas]).toEqual([[1, "ELA ME RESPONDEU | chorei"]]);
});

test("tréplica entra na agenda do card e sobe 1 quando liberada", async () => {
  criarNpc(1);
  // a agenda do post já tem o comentário original (como o cron deixa)
  sqlite.query("INSERT INTO social_npc_agenda (post_id, liberacoes) SELECT post_id, json_group_array(libera_em_ms) FROM social_comentario_npc WHERE post_id = 'p-1'").run();
  await responder("p-1:npc:1");
  await rodar();
  const t = treplicas()[0]!;
  const card = async (quando: number) => comentariosExibidos((await S.lerPostsDoD1({ ids: ["p-1"], semPerfis: true })).itens[0]!, quando);
  const lista = async (quando: number) => (await S.lerComentariosDoD1("p-1", quando)).filter((c) => c.npc).length;
  const reais = (await S.lerPostsDoD1({ ids: ["p-1"], semPerfis: true })).itens[0]!.analytics.comments;
  for (const [quando, npcs] of [[t.libera_em_ms - 1, 1], [t.libera_em_ms, 2]] as const) {
    expect(await card(quando)).toBe(reais + npcs);
    expect(await lista(quando)).toBe(npcs);
  }
});

test("resposta do jogador e tréplica do NPC ficam dentro do comentário respondido", async () => {
  const { montarFios } = await import("../src/lib/social/fios");
  criarNpc(1);
  await responder("p-1:npc:1");
  await rodar();
  const t = treplicas()[0]!;
  const lista = await S.lerComentariosDoD1("p-1", t.libera_em_ms);
  const minha = lista.find((c) => !c.npc)!;
  expect(minha.respA).toBe("p-1:npc:1");
  expect(minha.id).toMatch(/^c-\d+$/);
  const fios = montarFios(lista);
  expect(fios.length).toBe(1);
  expect(fios[0]!.c.id).toBe("p-1:npc:1");
  expect(fios[0]!.respostas.map((c) => c.id)).toEqual([minha.id, t.id]);
  // apagar o post leva a ligação junto
  await S.excluirPostNoD1("p-1");
  expect(todos("SELECT * FROM social_comentario_resp")).toEqual([]);
});

test("histórico da revisão semanal guarda o comentário de NPC com o contexto, mesmo depois de o post ser apagado", async () => {
  const { historicoNpcDaSemana } = await import(R + "services/socialNpcAdmin.ts");
  criarNpc(1);
  sqlite.query("INSERT OR REPLACE INTO social_npc_post (post_id, modo, artista, rede) VALUES ('p-1', 'fa_hater', 'Nova Valente', 'Twitter')").run();
  const r = await historicoNpcDaSemana(undefined);
  expect(r.total).toBe(1);
  expect(r.arquivo).toContain("- [F2] Nome 1 (@n1): original 1");
  expect(r.arquivo).toContain("### Nova Valente · Twitter");
  await S.excluirPostNoD1("p-1");
  expect(todos("SELECT id FROM social_comentario_npc")).toEqual([]);
  expect(todos("SELECT id, legenda FROM npc_historico")).toEqual([{ id: "p-1:npc:1", legenda: "oi" }]);
  expect((await historicoNpcDaSemana(undefined)).total).toBe(1);
  await expect(historicoNpcDaSemana("ontem")).rejects.toThrow("Data inválida");
});

test("admin vê e apaga a memória do NPC", async () => {
  const { memoriasDoNpc, apagarMemoriaNpc } = await import(R + "services/socialNpcAdmin.ts");
  await S.garantirTabelasSocial();
  sqlite.query("INSERT INTO npc_memoria (npc_id, artista, memoria, atualizado_em_ms) VALUES ('npc-1', 'Lisa', '[\"ama Alma\"]', 5)").run();
  expect(await memoriasDoNpc("npc-1")).toEqual([{ artista: "Lisa", lembrancas: ["ama Alma"], atualizadoEmMs: 5 }]);
  await apagarMemoriaNpc("npc-1", "Lisa");
  expect(await memoriasDoNpc("npc-1")).toEqual([]);
  await expect(memoriasDoNpc("")).rejects.toThrow("NPC inválido");
});
