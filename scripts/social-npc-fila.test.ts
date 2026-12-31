import { test, expect, beforeEach, afterAll } from "bun:test";
// Parte B (comentários de NPC), Task 7: elenco, relações, fila no D1 e o job do cron.
// A IA é injetada (sem mock.module). Uso: bun test scripts/social-npc-fila.test.ts
import { instalarFakeD1 } from "./helpers/fakeD1";
import * as S from "../backend/src/services/socialDbService";
import * as N from "../backend/src/services/socialNpcDb";
import { processarFilaNpc } from "../backend/src/services/socialNpcJob";
import { garantirTabelas } from "../backend/src/services/porteiroD1";
import { PALAVRAS_PROIBIDAS } from "../src/lib/social/npc/geracao";
import { comentariosExibidos } from "../src/lib/social/cartao";
import {
  metaEngajamento,
  alvoComentarios,
  sorteDoPost,
  taxaDeCurtidas,
  CONFIG_NPC_PADRAO,
} from "../src/lib/social/npc/engajamento";
import { garantirSchemaCharts } from "../backend/src/services/chartsD1/repo";
import { SEMENTE_TORCIDAS, torcidaParaNovoArtista } from "../src/lib/social/npc/torcidas";

const g = globalThis as Record<string, unknown>;
const antes = { kv: g.__FLAGS_KV__, db: g.__CATALOGO_DB__ };
afterAll(() => {
  g.__FLAGS_KV__ = antes.kv;
  g.__CATALOGO_DB__ = antes.db;
});

const H = 3_600_000;
const AGORA = Date.UTC(2026, 11, 22, 15, 0, 0);
let sqlite: ReturnType<typeof instalarFakeD1>;
let kv: Map<string, string>;
let prompts: string[];
let reservas: number;
let estado: "ok" | "folga-baixa" | "esgotado";
let resposta: (prompt: string, chamada: number) => string;

/** Uma linha válida e diferente para cada NPC numerado no prompt. */
const respostaBoa = (prompt: string, nota = 9) => {
  const ns = [...prompt.matchAll(/^(\d+)\|[FNH]\d\|/gm)].map((m) => Number(m[1]));
  return [
    `NOTA ${nota} POLEMICO n`,
    ...ns.map(
      (n) =>
        `${n}|-|comentário ${"abcdefghij"[n % 10]}${"klmnopqrst"[Math.floor(n / 10) % 10]} legal`,
    ),
  ].join("\n");
};

const deps = {
  gerarTexto: async (prompt: string) => {
    prompts.push(prompt);
    return { texto: resposta(prompt, prompts.length), fonte: "gemini" as const };
  },
  reservarChamada: async () => {
    if (estado !== "esgotado") reservas++;
    return estado;
  },
  estadoDoOrcamento: async () => estado,
  rnd: () => 0.5,
};
/**
 * Limite de consultas por invocação do D1: um `db.batch()` conta como UMA consulta, por maior que seja
 * (docs da Cloudflare, D1 > Limits > Batch limits). O que roda dentro do batch não conta de novo.
 */
let noBatch = false;
function contarBatchComoUma(db: any, contar: () => void) {
  const batch = db.batch.bind(db);
  db.batch = async (sts: unknown[]) => {
    contar();
    noBatch = true;
    try {
      return await batch(sts);
    } finally {
      noBatch = false;
    }
  };
}
const CURVA_16: [number, number][] = [[1, 16], [1e10, 16]];
/** Roda até o post sair da fila (os lotes de um post grande voltam para a fila sozinhos). */
async function rodarAteFeito(postId: string, max = 8) {
  for (let i = 0; i < max && fila(postId)?.status === "pendente"; i++) await rodar(AGORA + i * 60_000);
}
const rodar = (agora = AGORA, outros: Partial<typeof deps> = {}) =>
  processarFilaNpc(agora, { ...deps, ...outros });

const um = <T = Record<string, unknown>>(sql: string, ...v: unknown[]) =>
  sqlite.query(sql).get(...(v as never[])) as T | null;
const todos = <T = Record<string, unknown>>(sql: string, ...v: unknown[]) =>
  sqlite.query(sql).all(...(v as never[])) as T[];
const fila = (postId: string) =>
  um<{ status: string; tentativas: number }>(
    "SELECT status, tentativas FROM ia_fila WHERE ref = ?",
    postId,
  );
const comentarios = (postId: string) =>
  todos<{
    id: string;
    npc_id: string;
    texto: string;
    resp_a: string | null;
    libera_em_ms: number;
    curtidas_npc_total: number;
  }>("SELECT * FROM social_comentario_npc WHERE post_id = ? ORDER BY libera_em_ms, id", postId);
const npcPost = (postId: string) => um("SELECT * FROM social_npc_post WHERE post_id = ?", postId);

/** `faDe`: o mapa de torcidas já põe todos como fãs desse artista (null = sem mapa). */
function criarNpcs(qtd: number, ativo = 1, faDe: string | null = "Nova Valente") {
  for (let i = 1; i <= qtd; i++) {
    sqlite
      .query(
        `INSERT INTO npc_perfil (id, nome, handle, foto_url, estilo, escrita, humor, verbosidade, atividade, gosto_generos, ativo, bio)
         VALUES (?, ?, ?, '', 'direto', 3, 'leve', 2, 1, '["POP"]', ?, '')`,
      )
      .run(`npc-${i}`, `Nome ${i}`, `@n${i}`, ativo);
    if (faDe)
      sqlite
        .query(
          "INSERT INTO npc_relacao (npc_id, artista, lado, intensidade, gancho, atualizado_em_ms) VALUES (?, ?, 'fa', 2, '', 0)",
        )
        .run(`npc-${i}`, faDe);
  }
}

async function criarPost(
  id: string,
  extra: {
    agoraMs?: number;
    artista?: string;
    autor?: string;
    modo?: "fa" | "fa_hater";
    texto?: string;
  } = {},
) {
  const artista = extra.artista ?? "Nova Valente";
  sqlite
    .query(
      "INSERT INTO social_post (id, tipo, autor, autor_norm, texto, data, linha) VALUES (?, 'Twitter', ?, ?, ?, '', ?)",
    )
    .run(
      id,
      extra.autor ?? artista,
      (extra.autor ?? artista).toLowerCase(),
      extra.texto ?? "single novo saiu",
      Math.floor(Math.random() * 1e9),
    );
  await N.registrarNpcDoPost(
    {
      postId: id,
      modo: extra.modo ?? "fa_hater",
      artista,
      rede: "Twitter",
      agoraMs: extra.agoraMs ?? AGORA - H,
    },
    () => 0.5,
  );
}

beforeEach(async () => {
  sqlite = instalarFakeD1();
  S._zerarCacheSocialParaTeste();
  // Curva fixa (16 por post, teto 23): o fixture tem 1.500 seguidores e os casos de resposta curta precisam
  // de um pedido de 10+ NPCs. A régua por porte em si é testada em social-npc-engajamento.test.ts.
  kv = new Map([["ia-social-config", JSON.stringify({ ligado: true, curvaComentarios: CURVA_16 })]]);
  g.__FLAGS_KV__ = {
    get: async (k: string) => kv.get(k) ?? null,
    put: async (k: string, v: string) => void kv.set(k, v),
    delete: async (k: string) => void kv.delete(k),
  };
  prompts = [];
  reservas = 0;
  estado = "ok";
  resposta = (p) => respostaBoa(p);
  await S.garantirTabelasSocial();
  await garantirTabelas(g.__CATALOGO_DB__ as never); // fila_backup_planilha (usada ao excluir o post)
  // Criada sob demanda pela Empire TV; é de onde saem os nomes de jogador.
  sqlite.exec(
    "CREATE TABLE IF NOT EXISTS tv_presenca (programa_id TEXT NOT NULL, jogador_id TEXT NOT NULL, nome TEXT, minutos TEXT NOT NULL, atualizado_em INTEGER NOT NULL, PRIMARY KEY (programa_id, jogador_id)) WITHOUT ROWID",
  );
  sqlite
    .query(
      "INSERT INTO social_perfil (artista, rede, artista_norm, rede_norm, telegram_id, linha) VALUES (?, 'Twitter', ?, 'twitter', ?, ?)",
    )
    .run("Nova Valente", "nova valente", "77", 2);
  sqlite
    .query(
      "INSERT INTO social_perfil (artista, rede, artista_norm, rede_norm, telegram_id, linha) VALUES (?, 'Twitter', ?, 'twitter', ?, ?)",
    )
    .run("Pitchfork", "pitchfork", "Todos", 3);
  sqlite
    .query(
      "INSERT INTO social_perfil (artista, rede, artista_norm, rede_norm, telegram_id, linha) VALUES (?, 'Twitter', ?, 'twitter', ?, ?)",
    )
    .run("Rival Zed", "rival zed", "88", 4);
  sqlite
    .query(
      "INSERT INTO social_contador (artista, rede, curtidas) VALUES ('nova valente', 'twitter', 100)",
    )
    .run();
});

test("registrar o post enfileira um item e excluir leva fila, meta e comentários; cron não recria", async () => {
  criarNpcs(40);
  await criarPost("p-1");
  expect(um("SELECT * FROM ia_fila")).toMatchObject({
    tipo: "post",
    ref: "p-1",
    status: "pendente",
    tentativas: 0,
    criado_em_ms: AGORA - H,
  });
  await N.registrarNpcDoPost(
    { postId: "p-1", modo: "fa", artista: "Nova Valente", rede: "Twitter", agoraMs: AGORA },
    () => 0.5,
  );
  expect(todos("SELECT * FROM ia_fila")).toHaveLength(1);
  await rodar();
  expect(comentarios("p-1").length).toBeGreaterThan(0);
  await S.excluirPostNoD1("p-1");
  expect(comentarios("p-1")).toEqual([]);
  expect(npcPost("p-1")).toBeNull();
  expect(fila("p-1")).toBeNull();
  expect(await rodar()).toEqual({ feitos: 0, falhas: 0, expirados: 0 });
  expect(comentarios("p-1")).toEqual([]);
});

test("post apagado durante a chamada da IA não grava nada", async () => {
  criarNpcs(40);
  await criarPost("p-1");
  await rodar(AGORA, {
    gerarTexto: async (p: string) => {
      await S.excluirPostNoD1("p-1", 1);
      return { texto: respostaBoa(p), fonte: "gemini" as const };
    },
  });
  expect(comentarios("p-1")).toEqual([]);
  expect(todos("SELECT * FROM npc_relacao")).toHaveLength(40); // só o mapa
  expect(npcPost("p-1")).toBeNull();
});

test("post que sumiu de social_post com a fila pendente: limpa tudo sem chamar a IA", async () => {
  criarNpcs(10);
  await criarPost("p-1");
  sqlite.query("DELETE FROM social_post").run();
  await rodar();
  expect(prompts).toEqual([]);
  expect(fila("p-1")).toBeNull();
  expect(npcPost("p-1")).toBeNull();
});

test("gera um post: grava no máximo a meta, recalcula curtidas com a nota, marca feito, contador e prestígio intactos", async () => {
  criarNpcs(60);
  await criarPost("p-1");
  const geradoEm = npcPost("p-1")!.gerado_em_ms;
  const contadores = JSON.stringify(todos("SELECT * FROM social_contador"));
  const seguidores = (await S.lerPerfilDoD1("Nova Valente", "Twitter"))!.contagens.seguidores;
  expect(await rodar()).toEqual({ feitos: 1, falhas: 0, expirados: 0 });
  const alvo = alvoComentarios({ seguidores, curva: CURVA_16, impacto: 9, sorte: sorteDoPost("p-1") });
  const meta = metaEngajamento({
    seguidores,
    taxa: taxaDeCurtidas(seguidores, CONFIG_NPC_PADRAO.curvaTaxaCurtidas),
    impacto: 9,
    sorte: 1,
    razaoComentarios: 16.5,
  });
  expect(npcPost("p-1")).toMatchObject({
    impacto: 9,
    curtidas_total: meta.curtidas,
    comentarios_total: comentarios("p-1").length,
    gerado_em_ms: geradoEm,
  });
  const c = comentarios("p-1");
  expect(c.length).toBeGreaterThan(0);
  expect(c.length).toBeLessThanOrEqual(alvo);
  for (const x of c) {
    // a liberação conta a partir da hora do post, não da hora em que o cron rodou
    expect(x.libera_em_ms).toBeGreaterThanOrEqual(Number(geradoEm) + 2 * 60_000);
    expect(x.curtidas_npc_total).toBeGreaterThanOrEqual(0);
  }
  expect(fila("p-1")).toMatchObject({ status: "feito" });
  expect(JSON.stringify(todos("SELECT * FROM social_contador"))).toBe(contadores);
  expect(todos("SELECT * FROM social_comentario")).toEqual([]);
  expect(todos("SELECT * FROM fila_backup_planilha")).toEqual([]);
  // o mapa de torcidas não muda: comentar não cria relação
  expect(todos("SELECT * FROM npc_relacao WHERE atualizado_em_ms <> 0")).toEqual([]);
  expect(todos("SELECT * FROM npc_relacao")).toHaveLength(60);
  // prompt: artista no texto, sem dado de jogador
  expect(prompts[0]).toContain("single novo saiu");
  expect(prompts[0]).not.toContain("77");
});

test("resp_a vira o id do comentário respondido e o mesmo NPC não passa de 2 comentários", async () => {
  criarNpcs(60);
  await criarPost("p-1");
  resposta = () =>
    "NOTA 8 POLEMICO n\n1|-|primeiro aqui\n2|1|respondendo você\n1|-|outra coisa\n1|-|terceira do mesmo";
  await rodar();
  const c = comentarios("p-1");
  expect(c.map((x) => x.texto).sort()).toEqual([
    "outra coisa",
    "primeiro aqui",
    "respondendo você",
  ]);
  const primeiro = c.find((x) => x.texto === "primeiro aqui")!;
  const resp = c.find((x) => x.texto === "respondendo você")!;
  expect(resp.resp_a).toBe(primeiro.id);
  expect(resp.libera_em_ms).toBeGreaterThanOrEqual(primeiro.libera_em_ms);
});

test("filtra palavra proibida e nome de jogador real; nome de qualquer perfil pode ser citado", async () => {
  criarNpcs(60);
  await criarPost("p-1");
  // autores reais de comentário e presença na TV; quem também é perfil fica liberado
  const comentario = sqlite.query(
    "INSERT INTO social_comentario (id, post_id, autor, texto, linha) VALUES (?, 'x', ?, 'oi', ?)",
  );
  comentario.run("c-1", "Joana Souza", 2);
  comentario.run("c-2", "Rival Zed", 3);
  comentario.run("c-3", "", 4);
  const presenca = sqlite.query(
    "INSERT INTO tv_presenca (programa_id, jogador_id, nome, minutos, atualizado_em) VALUES ('t', ?, ?, '', 0)",
  );
  presenca.run("1", "Marcos Lima");
  presenca.run("2", null);
  presenca.run("3", "Pitchfork");
  resposta = () =>
    `NOTA 8 POLEMICO n\n1|-|Nova Valente arrasou\n2|-|melhor que Rival Zed\n3|-|que ${PALAVRAS_PROIBIDAS[0]}\n4|-|amei demais\n5|-|Pitchfork falou bem\n6|-|concordo com joana souza\n7|-|chama o Marcos Lima`;
  await rodar();
  expect(
    comentarios("p-1")
      .map((x) => x.texto)
      .sort(),
  ).toEqual(["Nova Valente arrasou", "Pitchfork falou bem", "amei demais", "melhor que Rival Zed"]);
});

test("comentarios_total é o número de comentários gravados, não a meta", async () => {
  criarNpcs(60);
  await criarPost("p-1");
  resposta = () => "NOTA 8 POLEMICO n\n1|-|um só aqui";
  await rodar();
  expect(npcPost("p-1")).toMatchObject({ comentarios_total: 1 });
});

/** Metade fã, metade hater, e seguidores o bastante para sobrar comentário. */
function elencoDividido() {
  criarNpcs(200, 1, null);
  const rel = sqlite.query(
    "INSERT INTO npc_relacao (npc_id, artista, lado, intensidade, gancho, atualizado_em_ms) VALUES (?, 'Nova Valente', ?, 2, '', 0)",
  );
  for (let i = 1; i <= 200; i++) rel.run(`npc-${i}`, i <= 100 ? "fa" : "hater");
  // alvo de ~80: passa por vários lotes de 25
  kv.set("ia-social-config", JSON.stringify({ ligado: true, curvaComentarios: [[1, 80], [1e10, 80]] }));
  sqlite
    .query("UPDATE social_contador SET curtidas = 10000000 WHERE artista = 'nova valente'")
    .run();
}
const fracaoHater = (postId: string) =>
  um<{ f: number }>(
    "SELECT avg(r.lado = 'hater') AS f FROM social_comentario_npc c JOIN npc_relacao r ON r.npc_id = c.npc_id WHERE c.post_id = ?",
    postId,
  )!.f;

test("fãs e haters: post polêmico mantém até 40% de haters", async () => {
  elencoDividido();
  await criarPost("p-1");
  resposta = (p) => respostaBoa(p).replace("POLEMICO n", "POLEMICO s");
  await rodarAteFeito("p-1");
  expect(comentarios("p-1").length).toBeGreaterThan(20);
  expect(fracaoHater("p-1")).toBeGreaterThan(0.25);
  expect(fracaoHater("p-1")).toBeLessThanOrEqual(0.45);
});

test("fãs e haters: post não polêmico corta os haters para no máximo 20%", async () => {
  elencoDividido();
  await criarPost("p-1");
  await rodarAteFeito("p-1");
  expect(comentarios("p-1").length).toBeGreaterThan(20);
  expect(fracaoHater("p-1")).toBeGreaterThan(0);
  expect(fracaoHater("p-1")).toBeLessThanOrEqual(0.2);
  expect(npcPost("p-1")!.comentarios_total).toBe(comentarios("p-1").length);
});

const MIN = 60_000;
const travar = (postId: string, haMs: number) =>
  sqlite
    .query("UPDATE ia_fila SET status = 'processando', processando_em_ms = ? WHERE ref = ?")
    .run(AGORA - haMs, postId);

test("item preso em processando há mais de 30 min é retomado; antes disso, não", async () => {
  criarNpcs(40);
  await criarPost("p-1");
  travar("p-1", 29 * MIN);
  expect((await rodar()).feitos).toBe(0);
  expect(prompts).toEqual([]);
  travar("p-1", 31 * MIN);
  expect((await rodar()).feitos).toBe(1);
  expect(fila("p-1")).toMatchObject({ status: "feito" });
});

test("rodada velha não grava nem conta tentativa depois que outra retomou o item", async () => {
  criarNpcs(60);
  await criarPost("p-1");
  const depois = AGORA + 31 * MIN;
  // A primeira fica parada na IA; a segunda retoma e também para na IA; a velha volta primeiro.
  let soltarNova!: () => void;
  const novaPode = new Promise<void>((r) => (soltarNova = r));
  let iniciou = false;
  let nova: Promise<unknown> = Promise.resolve();
  await rodar(AGORA, {
    gerarTexto: async () => {
      // Com poucas linhas a velha pede de novo na mesma rodada: a nova só começa na primeira chamada.
      if (!iniciou) nova = rodar(depois, {
        gerarTexto: async () => {
          await novaPode;
          return { texto: "NOTA 8 POLEMICO n\n1|-|da rodada nova", fonte: "gemini" as const };
        },
      });
      iniciou = true;
      await new Promise((r) => setTimeout(r, 20));
      return {
        texto: "NOTA 8 POLEMICO n\n1|-|da rodada velha\n2|-|outra velha",
        fonte: "gemini" as const,
      };
    },
  });
  expect(comentarios("p-1")).toEqual([]);
  expect(todos("SELECT * FROM npc_relacao")).toHaveLength(60); // só o mapa
  expect(npcPost("p-1")).toMatchObject({ impacto: 5 });
  expect(fila("p-1")).toEqual({ status: "processando", tentativas: 0 });
  soltarNova();
  await nova;
  expect(comentarios("p-1").map((x) => x.texto)).toEqual(["da rodada nova"]);
  // a nova veio com pouco (1 de 13): gravou e deixou o complemento na fila
  expect(fila("p-1")).toMatchObject({ status: "pendente", tentativas: 1 });

  // o mesmo quando a velha termina em erro
  await criarPost("p-2");
  const erro = console.error;
  console.error = () => {};
  try {
    await rodar(AGORA, {
      gerarTexto: async () => {
        sqlite.query("UPDATE ia_fila SET processando_em_ms = ? WHERE ref = 'p-2'").run(depois);
        throw new Error("caiu");
      },
    });
  } finally {
    console.error = erro;
  }
  expect(fila("p-2")).toEqual({ status: "processando", tentativas: 0 });
});

test("teto de 2 posts por rodada, mesmo com a config pedindo mais", async () => {
  criarNpcs(20);
  kv.set("ia-social-config", JSON.stringify({ ligado: true, postsPorRodada: 10 }));
  for (const id of ["a", "b", "c"]) await criarPost(id);
  expect((await rodar()).feitos).toBe(2);
});

test("erro fora da geração (a própria trava) num item não aborta os outros", async () => {
  criarNpcs(20);
  await criarPost("a", { agoraMs: AGORA - 2 * H });
  await criarPost("b", { agoraMs: AGORA - H });
  const db = g.__CATALOGO_DB__ as { prepare(s: string): any };
  const original = db.prepare.bind(db);
  let quebrou = false;
  db.prepare = (sql: string) => {
    if (!quebrou && sql.startsWith("UPDATE ia_fila SET status = 'processando'")) {
      quebrou = true;
      throw new Error("D1 caiu");
    }
    return original(sql);
  };
  const erro = console.error;
  console.error = () => {};
  try {
    expect(await rodar()).toEqual({ feitos: 1, falhas: 1, expirados: 0 });
  } finally {
    console.error = erro;
  }
  expect(fila("b")).toMatchObject({ status: "feito" });
  expect(fila("a")).toEqual({ status: "pendente", tentativas: 0 });
});

test("modo fã não sorteia hater já existente", async () => {
  criarNpcs(6, 1, null);
  for (let i = 1; i <= 5; i++)
    sqlite
      .query(
        "INSERT INTO npc_relacao (npc_id, artista, lado, intensidade, gancho, atualizado_em_ms) VALUES (?, 'Nova Valente', 'hater', 2, '', 0)",
      )
      .run(`npc-${i}`);
  await criarPost("p-1", { modo: "fa" });
  await rodar();
  expect(new Set(comentarios("p-1").map((x) => x.npc_id))).toEqual(new Set(["npc-6"]));
});

test("dois processamentos simultâneos do mesmo item gravam uma vez só", async () => {
  criarNpcs(40);
  await criarPost("p-1");
  const [a, b] = await Promise.all([rodar(), rodar()]);
  expect(a.feitos + b.feitos).toBe(1);
  expect(prompts).toHaveLength(1);
  const c = comentarios("p-1");
  expect(c.length).toBeLessThanOrEqual(Number(npcPost("p-1")!.comentarios_total));
  expect(new Set(c.map((x) => x.id)).size).toBe(c.length);
});

test("erro da IA: tentativas+1; na 3ª, falhou", async () => {
  criarNpcs(10);
  await criarPost("p-1");
  const quebrada = { gerarTexto: async () => Promise.reject(new Error("IA indisponível")) };
  const erro = console.error;
  console.error = () => {};
  try {
    for (const [tentativas, status] of [
      [1, "pendente"],
      [2, "pendente"],
      [3, "falhou"],
    ] as const) {
      expect(await rodar(AGORA, quebrada)).toEqual({ feitos: 0, falhas: 1, expirados: 0 });
      expect(fila("p-1")).toEqual({ status, tentativas });
    }
    expect(await rodar(AGORA, quebrada)).toEqual({ feitos: 0, falhas: 0, expirados: 0 });
  } finally {
    console.error = erro;
  }
  expect(comentarios("p-1")).toEqual([]);
});

test("item com mais de 24 h vira expirado sem chamar a IA", async () => {
  criarNpcs(10);
  await criarPost("p-1", { agoraMs: AGORA - 25 * H });
  expect(await rodar()).toEqual({ feitos: 0, falhas: 0, expirados: 1 });
  expect(fila("p-1")).toMatchObject({ status: "expirado" });
  expect(prompts).toEqual([]);
});

test("sem NPC ativo: fica pendente, sem chamar nem contar", async () => {
  criarNpcs(3, 0);
  await criarPost("p-1");
  await rodar();
  expect(fila("p-1")).toEqual({ status: "pendente", tentativas: 0 });
  expect(prompts).toEqual([]);
  expect(reservas).toBe(0);
});

test("esgotado: nada é chamado; folga-baixa: só posts das últimas 6 h, o mais novo primeiro", async () => {
  criarNpcs(60);
  await criarPost("velho", { agoraMs: AGORA - 7 * H, texto: "texto velho" });
  await criarPost("meio", { agoraMs: AGORA - 5 * H, texto: "texto meio" });
  await criarPost("novo", { agoraMs: AGORA - H, texto: "texto novo" });
  estado = "esgotado";
  expect(await rodar()).toEqual({ feitos: 0, falhas: 0, expirados: 0 });
  expect(prompts).toEqual([]);
  expect(fila("novo")).toEqual({ status: "pendente", tentativas: 0 });
  estado = "folga-baixa";
  expect((await rodar()).feitos).toBe(2);
  expect(prompts.map((p) => /texto (velho|meio|novo)/.exec(p)![1])).toEqual(["novo", "meio"]);
  expect(fila("velho")).toEqual({ status: "pendente", tentativas: 0 });
});

test("orçamento que acaba entre a olhada e a reserva: item volta a pendente sem tentativa", async () => {
  criarNpcs(10);
  await criarPost("p-1");
  await rodar(AGORA, { reservarChamada: async () => "esgotado" as const });
  expect(fila("p-1")).toEqual({ status: "pendente", tentativas: 0 });
  expect(prompts).toEqual([]);
});

test("respeita postsPorRodada, do mais antigo para o mais novo", async () => {
  criarNpcs(20);
  kv.set("ia-social-config", JSON.stringify({ ligado: true, postsPorRodada: 1 }));
  await criarPost("b", { agoraMs: AGORA - H });
  await criarPost("a", { agoraMs: AGORA - 2 * H });
  expect((await rodar()).feitos).toBe(1);
  expect(fila("a")).toMatchObject({ status: "feito" });
  expect(fila("b")).toMatchObject({ status: "pendente" });
});

test("config desligada não processa (mas expira)", async () => {
  criarNpcs(10);
  await criarPost("p-1");
  kv.set("ia-social-config", JSON.stringify({ ligado: false }));
  await rodar();
  expect(prompts).toEqual([]);
  expect(fila("p-1")).toMatchObject({ status: "pendente" });
});

test("mais de 40% descartado refaz uma vez e fica com o melhor", async () => {
  criarNpcs(60);
  await criarPost("p-1");
  const p = PALAVRAS_PROIBIDAS[0];
  resposta = (_, n) =>
    n === 1
      ? `NOTA 8 POLEMICO n\n1|-|bom demais\n2|-|${p}\n3|-|${p} mesmo`
      : "NOTA 8 POLEMICO n\n1|-|segunda um\n2|-|outra ideia";
  await rodar();
  expect(prompts).toHaveLength(2);
  expect(reservas).toBe(2);
  expect(
    comentarios("p-1")
      .map((x) => x.texto)
      .sort(),
  ).toEqual(["outra ideia", "segunda um"]);
});

test("refação que falha não perde o que passou na primeira", async () => {
  criarNpcs(60);
  await criarPost("p-1");
  const p = PALAVRAS_PROIBIDAS[0];
  await rodar(AGORA, {
    gerarTexto: async (prompt: string) => {
      prompts.push(prompt);
      if (prompts.length > 1) throw new Error("caiu");
      return { texto: `NOTA 8 POLEMICO n\n1|-|bom demais\n2|-|${p}`, fonte: "gemini" as const };
    },
  });
  expect(comentarios("p-1").map((x) => x.texto)).toEqual(["bom demais"]);
  // pouco aproveitável: o que passou fica gravado e o item volta como complemento
  expect(fila("p-1")).toMatchObject({ status: "pendente", tentativas: 1 });
});

test("resposta sem nenhuma linha aproveitável conta como tentativa", async () => {
  criarNpcs(20);
  await criarPost("p-1");
  resposta = () => "desculpe, não posso";
  const erro = console.error;
  console.error = () => {};
  try {
    expect((await rodar()).falhas).toBe(1);
  } finally {
    console.error = erro;
  }
  expect(prompts).toHaveLength(2);
  expect(fila("p-1")).toEqual({ status: "pendente", tentativas: 1 });
  expect(npcPost("p-1")).toMatchObject({ impacto: 5 });
});

test("sem seguidores não há o que pedir: feito sem chamar a IA", async () => {
  criarNpcs(10);
  await criarPost("p-1", { artista: "Ninguém" });
  await rodar();
  expect(prompts).toEqual([]);
  expect(fila("p-1")).toMatchObject({ status: "feito" });
});

test("elencoEmCache guarda no KV; elenco vazio não é guardado", async () => {
  expect(await N.elencoEmCache()).toEqual([]);
  expect(kv.has("npc-elenco")).toBe(false);
  criarNpcs(2);
  const a = await N.elencoEmCache();
  expect(a).toHaveLength(2);
  expect(a[0]).toMatchObject({ gosto_generos: ["POP"], ativo: true, escrita: 3 });
  sqlite.query("DELETE FROM npc_perfil").run();
  expect(await N.elencoEmCache()).toEqual(a);
});

const agenda = (postId: string) => {
  const r = um<{ liberacoes: string }>(
    "SELECT liberacoes FROM social_npc_agenda WHERE post_id = ?",
    postId,
  );
  return r ? (JSON.parse(r.liberacoes) as number[]).sort((a, b) => a - b) : null;
};
const lerPost = async (id: string) =>
  (await S.lerPostsDoD1({ ids: [id], semPerfis: true })).itens[0]!;
/** Card e lista no instante `t`: os dois números têm de ser o mesmo. */
async function cardELista(id: string, t: number) {
  const card = comentariosExibidos(await lerPost(id), t);
  const lista = (await S.lerComentariosDoD1(id, t)).length;
  expect([t, card]).toEqual([t, lista]);
  return card;
}

test("a liberação parte da hora do post: o que já passou aparece na hora", async () => {
  criarNpcs(60);
  await criarPost("p-1", { agoraMs: AGORA - 20 * H });
  await rodar();
  const c = comentarios("p-1");
  expect(c.length).toBeGreaterThan(0);
  expect(c.some((x) => x.libera_em_ms <= AGORA)).toBe(true);
  expect(c.every((x) => x.libera_em_ms <= AGORA + 4 * H)).toBe(true);
});

test("card igual à lista em vários instantes; agenda nasce com os comentários; ocultar baixa 1", async () => {
  criarNpcs(60);
  await criarPost("p-1");
  await rodar();
  const c = comentarios("p-1");
  expect(c.length).toBeGreaterThan(1);
  expect(agenda("p-1")).toEqual(c.map((x) => x.libera_em_ms));
  const instantes = [
    AGORA - H,
    AGORA - 30 * 60_000,
    AGORA,
    c[0]!.libera_em_ms,
    c[c.length - 1]!.libera_em_ms - 1,
    AGORA + 30 * H,
  ];
  for (const t of instantes) await cardELista("p-1", t);
  const fim = AGORA + 30 * H;
  expect(await cardELista("p-1", fim)).toBe(c.length);
  await N.ocultarComentarioNpc(c[0]!.id);
  for (const t of instantes) await cardELista("p-1", t);
  expect(await cardELista("p-1", fim)).toBe(c.length - 1);
  expect(agenda("p-1")).toHaveLength(c.length - 1);
});

test("excluir o post apaga a agenda junto", async () => {
  criarNpcs(40);
  await criarPost("p-1");
  await rodar();
  expect(agenda("p-1")).not.toBeNull();
  await S.excluirPostNoD1("p-1");
  expect(agenda("p-1")).toBeNull();
});

test("card ignora o total gravado: sem agenda, só os reais", () => {
  const base = { analytics: { likes: 0, comments: 3, shares: 0 } };
  const npcDoPost = {
    modo: "fa" as const,
    curtidasTotal: 0,
    comentariosTotal: 20,
    geradoEmMs: 1_000,
  };
  expect(comentariosExibidos({ ...base, npc: npcDoPost }, 1_000 + 30 * H)).toBe(3);
  expect(
    comentariosExibidos({ ...base, npc: { ...npcDoPost, liberacoes: [10, 20, 30] } }, 20),
  ).toBe(5);
});

test("post de mídia: a geração dos comentários não troca as curtidas (seguidores do perfil de mídia)", async () => {
  criarNpcs(40);
  await criarPost("p-m", { autor: "Pitchfork", modo: "fa" });
  sqlite.query("UPDATE social_npc_post SET curtidas_total = 7 WHERE post_id = 'p-m'").run();
  await rodar();
  expect(comentarios("p-m").length).toBeGreaterThan(0);
  expect(npcPost("p-m")).toMatchObject({ curtidas_total: 7, impacto: 9 });
});

test("post só de curtidas não conta como post anterior no rodízio de quem comenta", async () => {
  criarNpcs(40);
  await criarPost("p-1", { agoraMs: AGORA - 3 * H });
  await rodar();
  const antes = new Set(comentarios("p-1").map((c) => c.npc_id));
  kv.set("ia-social-config", JSON.stringify({ ligado: true, curtidasLigado: true }));
  await N.registrarNpcDoPost(
    {
      postId: "p-likes",
      modo: "nenhum",
      artista: "Nova Valente",
      rede: "Twitter",
      agoraMs: AGORA - 2 * H,
    },
    () => 0.5,
  );
  await criarPost("p-2");
  await rodar();
  const depois = comentarios("p-2").map((c) => c.npc_id);
  expect(depois.length).toBeGreaterThan(0);
  expect(depois.filter((id) => antes.has(id))).toEqual([]);
});

// ------------------------------------------------------------ mapa fixo de torcidas (22/12)

/** Os NPCs de `criarNpcs` como o mapa os vê (sem tendência gravada no humor: 3). */
const comoTorcedores = (qtd: number) =>
  Array.from({ length: qtd }, (_, i) => ({
    id: `npc-${i + 1}`,
    nome: `Nome ${i + 1}`,
    handle: `@n${i + 1}`,
    bio: "",
    estilo: "direto",
    escrita: 3 as const,
    tom: "analitico" as const,
    tendencia: 3 as const,
    verbosidade: 2 as const,
    atividade: 1,
    gosto_generos: ["POP"],
    foto: "",
  }));
const relDe = (artista: string) =>
  todos<{ npc_id: string; lado: string; intensidade: number }>(
    "SELECT npc_id, lado, intensidade FROM npc_relacao WHERE artista = ? ORDER BY npc_id",
    artista,
  );

test("artista sem nenhum fã no mapa ganha a torcida antes do sorteio, na régua dos outros", async () => {
  criarNpcs(60, 1, null);
  // Rival Zed já está no mapa; os seguidores (Instagram) e o gênero entram na conta do novato
  const rel = sqlite.query(
    "INSERT INTO npc_relacao (npc_id, artista, lado, intensidade, gancho, atualizado_em_ms) VALUES (?, 'Rival Zed', ?, 2, '', 0)",
  );
  for (let i = 1; i <= 30; i++) rel.run(`npc-${i}`, i <= 25 ? "fa" : "hater");
  const base = sqlite.query(
    "INSERT INTO social_seguidores_base (artista_norm, rede_norm, base) VALUES (?, 'instagram', ?)",
  );
  base.run("rival zed", 1_000_000);
  base.run("nova valente", 500_000);
  sqlite.exec(
    "CREATE TABLE artista_info (nome_upper TEXT PRIMARY KEY, nome TEXT, nacionalidade TEXT, foto TEXT, genero TEXT)",
  );
  sqlite
    .query(
      "INSERT INTO artista_info (nome_upper, nome, genero) VALUES ('NOVA VALENTE', 'Nova Valente', 'POP')",
    )
    .run();
  const antes = todos<any>("SELECT npc_id, artista, lado, intensidade, gancho FROM npc_relacao");
  const esperado = torcidaParaNovoArtista({
    elenco: comoTorcedores(60),
    relacoes: antes,
    artista: { nome: "Nova Valente", genero: "POP", seguidores: 500_000 },
    artistas: [{ nome: "Rival Zed", genero: "", seguidores: 1_000_000 }],
    semente: SEMENTE_TORCIDAS,
  });
  expect(esperado.filter((r) => r.lado === "fa").length).toBeGreaterThanOrEqual(8);
  await criarPost("p-1");
  await rodar();
  const chave = (r: { npc_id: string; lado: string; intensidade: number }) =>
    `${r.npc_id}|${r.lado}|${r.intensidade}`;
  expect(relDe("Nova Valente").map(chave).sort()).toEqual(esperado.map(chave).sort());
  expect(relDe("Rival Zed")).toHaveLength(30); // o resto do mapa fica como estava
  // o sorteio já usou a torcida: fã do mapa vira linha F no prompt
  const fa = esperado.find((r) => r.lado === "fa")!;
  expect(prompts[0]).toMatch(new RegExp(`^\\d+\\|F${fa.intensidade}\\|`, "m"));

  // segundo post do mesmo artista: o mapa não muda
  const mapa = relDe("Nova Valente");
  await criarPost("p-2");
  await rodar();
  expect(relDe("Nova Valente")).toEqual(mapa);
});

test("NPC sem relação com o artista comenta como indiferente (N1) e não ganha linha no mapa", async () => {
  criarNpcs(40, 1, null);
  const rel = sqlite.query(
    "INSERT INTO npc_relacao (npc_id, artista, lado, intensidade, gancho, atualizado_em_ms) VALUES (?, 'Nova Valente', 'fa', 3, '', 0)",
  );
  for (let i = 1; i <= 3; i++) rel.run(`npc-${i}`);
  sqlite
    .query("UPDATE social_contador SET curtidas = 10000000 WHERE artista = 'nova valente'")
    .run();
  await criarPost("p-1", { modo: "fa" });
  await rodar();
  expect(prompts[0]).toMatch(/^\d+\|N1\|/m);
  expect(prompts[0]).not.toMatch(/^\d+\|H\d\|/m);
  expect(new Set(comentarios("p-1").map((x) => x.npc_id)).size).toBeGreaterThan(3);
  expect(relDe("Nova Valente").map((r) => r.npc_id)).toEqual(["npc-1", "npc-2", "npc-3"]);
  expect(todos("SELECT * FROM npc_relacao")).toHaveLength(3);
});

test("rodada com dois artistas novos (torcida dos dois) cabe nas 50 consultas do D1", async () => {
  criarNpcs(60, 1, null);
  await criarPost("a", { agoraMs: AGORA - 2 * H });
  await criarPost("b", { agoraMs: AGORA - H, artista: "Rival Zed" });
  const db = g.__CATALOGO_DB__ as { prepare(s: string): any };
  const original = db.prepare.bind(db);
  let n = 0;
  const conta = () => void (noBatch || n++);
  const embrulhar = (st: any): any => ({
    bind: (...v: unknown[]) => embrulhar(st.bind(...v)),
    run: () => (conta(), st.run()),
    all: () => (conta(), st.all()),
    first: () => (conta(), st.first()),
  });
  db.prepare = (sql: string) => embrulhar(original(sql));
  contarBatchComoUma(db, () => n++);
  expect((await rodar()).feitos).toBe(2);
  expect(relDe("Nova Valente").length).toBeGreaterThan(0);
  expect(relDe("Rival Zed").length).toBeGreaterThan(0);
  expect(n).toBeLessThanOrEqual(50);
});

test("fatos dos charts e rivais entram no prompt, com no máximo 2 consultas a mais por rodada", async () => {
  criarNpcs(20, 1, "SA5M");
  sqlite
    .query(
      "INSERT INTO social_perfil (artista, rede, artista_norm, rede_norm, telegram_id, linha) VALUES ('SA5M', 'Twitter', 'sa5m', 'twitter', '99', 9)",
    )
    .run();
  sqlite
    .query("INSERT INTO social_contador (artista, rede, curtidas) VALUES ('sa5m', 'twitter', 100)")
    .run();
  sqlite.query("UPDATE npc_perfil SET humor = 'debochado; crítica 4/5', escrita = 1").run();
  await garantirSchemaCharts(g.__CATALOGO_DB__ as never);
  sqlite
    .query(
      "INSERT INTO chart_datas (chart, data) VALUES ('SPOTIFY', '2026-12-09'), ('SPOTIFY', '2026-12-16')",
    )
    .run();
  const semana = sqlite.query(
    "INSERT INTO chart_semana (chart, data, pos, titulo, artistas) VALUES ('SPOTIFY', ?, ?, ?, ?)",
  );
  semana.run("2026-12-09", 9, "SA5M - Velha", '["SA5M"]');
  semana.run("2026-12-16", 1, "Samantha Cooper - Topo", '["Samantha Cooper"]');
  semana.run("2026-12-16", 3, "SA5M - Nova", '["SA5M"]');
  await criarPost("a", { artista: "SA5M", agoraMs: AGORA - 2 * H });
  await criarPost("b", { artista: "SA5M", agoraMs: AGORA - H });
  const db = g.__CATALOGO_DB__ as { prepare(s: string): any };
  const original = db.prepare.bind(db);
  const sqls: string[] = [];
  const conta = (sql: string) => void (noBatch || sqls.push(sql));
  const embrulhar = (st: any, sql: string): any => ({
    bind: (...v: unknown[]) => embrulhar(st.bind(...v), sql),
    run: () => (conta(sql), st.run()),
    all: () => (conta(sql), st.all()),
    first: () => (conta(sql), st.first()),
  });
  db.prepare = (sql: string) => embrulhar(original(sql), sql);
  contarBatchComoUma(db, () => sqls.push("batch"));
  expect((await rodar()).feitos).toBe(2);
  expect(prompts).toHaveLength(2);
  for (const p of prompts) {
    expect(p).toContain("Rivais: Samantha Cooper, Nathan");
    expect(p).toContain("Amigos: TED, MOON GIRLS");
    expect(p).toContain("- SPOTIFY desta semana: SA5M em #3 e Samantha Cooper em #1.");
    expect(p).toMatch(/^1\|F2\|1\|debochado\|(médio, direto|curto)\|\|-\|-$/m);
  }
  // Um par de consultas para os dois posts juntos (lerPerfilDoD1 lê a base por JOIN, fora daqui).
  expect(sqls.filter((s) => /chart_semana|FROM social_seguidores_base/.test(s))).toHaveLength(2);
  expect(sqls.length).toBeLessThanOrEqual(50);
});

test("fato de chart do próprio artista: só nos posts sorteados, na mesma leitura dos charts e dentro das 50 consultas", async () => {
  criarNpcs(60, 1, null);
  await garantirSchemaCharts(g.__CATALOGO_DB__ as never);
  sqlite.query("INSERT INTO chart_datas (chart, data) VALUES ('SPOTIFY', '2026-12-09'), ('SPOTIFY', '2026-12-16')").run();
  const semana = sqlite.query("INSERT INTO chart_semana (chart, data, pos, titulo, artistas) VALUES ('SPOTIFY', ?, ?, ?, ?)");
  semana.run("2026-12-09", 30, "Nova Valente - Mar", '["Nova Valente"]');
  semana.run("2026-12-16", 74, "Nova Valente - Mar", '["Nova Valente"]');
  await criarPost("a", { agoraMs: AGORA - 2 * H });
  await criarPost("b", { agoraMs: AGORA - H, artista: "Rival Zed" });
  const db = g.__CATALOGO_DB__ as { prepare(s: string): any };
  const original = db.prepare.bind(db);
  const sqls: string[] = [];
  const conta = (sql: string) => void (noBatch || sqls.push(sql));
  const embrulhar = (st: any, sql: string): any => ({
    bind: (...v: unknown[]) => embrulhar(st.bind(...v), sql),
    run: () => (conta(sql), st.run()),
    all: () => (conta(sql), st.all()),
    first: () => (conta(sql), st.first()),
  });
  db.prepare = (sql: string) => embrulhar(original(sql), sql);
  contarBatchComoUma(db, () => sqls.push("batch"));
  expect((await rodar(AGORA, { rnd: () => 0.1 })).feitos).toBe(2);
  expect(prompts.some((p) => p.includes('- SPOTIFY desta semana: Nova Valente em #74 com "Mar" (caiu de #30).'))).toBe(true);
  expect(sqls.filter((s) => /chart_semana/.test(s))).toHaveLength(1);
  expect(sqls.length).toBeLessThanOrEqual(50);
});

test("post não sorteado não recebe fato do próprio artista", async () => {
  criarNpcs(20, 1, null);
  await criarPost("a", { agoraMs: AGORA - H });
  expect((await rodar()).feitos).toBe(1);
  expect(prompts.at(-1)).not.toMatch(/desta semana|não entrou em nenhum chart/);
});

test("repetição: a frase que o NPC já disse em outro post e a repetida no lote não entram (caso da Samantha, 22/12)", async () => {
  criarNpcs(20, 1);
  await criarPost("a", { agoraMs: AGORA - H });
  for (let i = 1; i <= 20; i++)
    sqlite
      .query("INSERT INTO social_comentario_npc (id, post_id, npc_id, texto, resp_a, libera_em_ms, curtidas_npc_total, oculto, denuncias) VALUES (?, 'p-velho', ?, ?, NULL, 1, 0, 0, 0)")
      .run(`p-velho:npc:${i}`, `npc-${i}`, "só porque você achou ruim eu vou gravar outro igual");
  resposta = (prompt) => {
    const ns = [...prompt.matchAll(/^(\d+)\|[FNH]\d\|/gm)].map((m) => Number(m[1]));
    return ["NOTA 7 POLEMICO n", ...ns.map((n) => (n === 1 ? `${n}|-|só porque você achou ruim eu vou gravar outro igual` : n <= 3 ? `${n}|-|que lindo demais esse post hoje` : `${n}|-|comentário ${"abcdefghij"[n % 10]}${"klmnopqrst"[Math.floor(n / 10) % 10]} legal`))].join("\n");
  };
  expect((await rodar()).feitos).toBe(1);
  const textos = todos<{ texto: string }>("SELECT texto FROM social_comentario_npc WHERE post_id = (SELECT post_id FROM social_npc_post LIMIT 1)").map((r) => r.texto);
  expect(textos.filter((t) => t.startsWith("só porque"))).toEqual([]);
  expect(textos.filter((t) => t === "que lindo demais esse post hoje")).toHaveLength(1);
});


test("memória: o NPC guarda o que aprendeu do post (até 3) e ela volta no prompt do próximo post do artista", async () => {
  criarNpcs(20, 1);
  await criarPost("a", { agoraMs: AGORA - 2 * H });
  resposta = (prompt) => {
    const ns = [...prompt.matchAll(/^(\d+)\|[FNH]\d\|/gm)].map((m) => Number(m[1]));
    return ["NOTA 7 POLEMICO n", ...ns.map((n) => `${n}|-|comentário ${"abcdefghij"[n % 10]}${"klmnopqrst"[Math.floor(n / 10) % 10]} legal|L:lembrança número ${n} do post`)].join("\n");
  };
  expect((await rodar()).feitos).toBe(1);
  const mem = todos<{ npc_id: string; artista: string; memoria: string }>("SELECT npc_id, artista, memoria FROM npc_memoria");
  expect(mem.length).toBeGreaterThan(0);
  expect(mem.every((m) => m.artista === "Nova Valente" && JSON.parse(m.memoria).length === 1)).toBe(true);
  const algum = mem[0]!;
  await criarPost("b", { agoraMs: AGORA - H });
  prompts = [];
  expect((await rodar(AGORA + 60_000)).feitos).toBe(1);
  expect(prompts[0]).toContain(JSON.parse(algum.memoria)[0]);
});


test("resposta quebrada com pouco aproveitável grava o que veio e a próxima rodada completa com outros NPCs (caso Louise, 22/12)", async () => {
  criarNpcs(60);
  await criarPost("p-1");
  resposta = () => "NOTA 8 POLEMICO n\n1|-|-|L:-\n2|-|linda dms amiga\n3|-|mt gata";
  await rodar();
  expect(prompts).toHaveLength(2); // pediu de novo na mesma rodada
  const primeira = comentarios("p-1");
  expect(primeira.map((x) => x.texto).sort()).toEqual(["linda dms amiga", "mt gata"]);
  expect(fila("p-1")).toMatchObject({ status: "pendente", tentativas: 1 });
  const curtidas = npcPost("p-1").curtidas_total;

  // próxima rodada: resposta boa, só para quem ainda não comentou, numerando depois dos que já existem
  resposta = (p) => respostaBoa(p);
  await rodar(AGORA + 11 * MIN);
  const todosAgora = comentarios("p-1");
  expect(todosAgora.length).toBeGreaterThan(primeira.length);
  const novos = todosAgora.filter((c) => !primeira.some((x) => x.id === c.id));
  expect(novos.some((c) => primeira.some((x) => x.npc_id === c.npc_id))).toBe(false);
  expect(new Set(todosAgora.map((c) => c.id)).size).toBe(todosAgora.length);
  expect(fila("p-1")).toMatchObject({ status: "feito" });
  expect(npcPost("p-1")).toMatchObject({ comentarios_total: todosAgora.length, curtidas_total: curtidas });
});

test("complemento é limitado: na última tentativa grava o que tiver e termina", async () => {
  criarNpcs(60);
  await criarPost("p-1");
  sqlite.query("UPDATE ia_fila SET tentativas = 2 WHERE ref = 'p-1'").run();
  resposta = () => "NOTA 8 POLEMICO n\n1|-|linda dms amiga";
  await rodar();
  expect(comentarios("p-1")).toHaveLength(1);
  expect(fila("p-1")).toMatchObject({ status: "feito" });
});

test("post com imagem: a IA recebe a miniatura e o prompt da imagem; a reserva recebe o prompt sem imagem", async () => {
  criarNpcs(40);
  await criarPost("p-img");
  sqlite
    .query("UPDATE social_post SET media_url = ?, media_tipo = 'imagem' WHERE id = 'p-img'")
    .run("https://drive.google.com/file/d/1lfAqxXJ51UFBDFW0L9Cfb1YUUX11dJU8/view");
  const pedidos: { prompt: string; imagem?: unknown; promptSemImagem?: string }[] = [];
  const vistos: string[] = [];
  await rodar(AGORA, {
    imagem: async (url: string, tipo: string) => {
      vistos.push(`${tipo} ${url}`);
      return { mime: "image/jpeg", dados: "QUJD" };
    },
    gerarTexto: async (prompt: string, a: { imagem?: unknown; promptSemImagem?: string }) => {
      pedidos.push({ prompt, imagem: a.imagem, promptSemImagem: a.promptSemImagem });
      return { texto: respostaBoa(prompt), fonte: "gemini" as const };
    },
  } as never);
  expect(vistos).toEqual(["imagem https://drive.google.com/file/d/1lfAqxXJ51UFBDFW0L9Cfb1YUUX11dJU8/view"]);
  expect(pedidos[0]!.imagem).toEqual({ mime: "image/jpeg", dados: "QUJD" });
  expect(pedidos[0]!.prompt).toMatch(/A imagem do post vem anexa/);
  expect(pedidos[0]!.prompt).not.toMatch(/Você não vê a foto/);
  expect(pedidos[0]!.promptSemImagem).toMatch(/Você não vê a foto/);
  // mesmo sorteio: as linhas dos NPCs são idênticas nos dois prompts
  const npcs = (t: string) => t.slice(t.indexOf("NPCs ("));
  expect(npcs(pedidos[0]!.promptSemImagem!)).toBe(npcs(pedidos[0]!.prompt));
  expect(comentarios("p-img").length).toBeGreaterThan(0);
});

test("imagem indisponível: segue só pela legenda, como antes", async () => {
  criarNpcs(40);
  await criarPost("p-sem");
  sqlite.query("UPDATE social_post SET media_url = 'https://drive.google.com/file/d/xxxxxxxxxxxxxxxxxxxxxxxxxxxx/view', media_tipo = 'imagem' WHERE id = 'p-sem'").run();
  const pedidos: { prompt: string; imagem?: unknown }[] = [];
  await rodar(AGORA, {
    imagem: async () => null,
    gerarTexto: async (prompt: string, a: { imagem?: unknown }) => {
      pedidos.push({ prompt, imagem: a.imagem });
      return { texto: respostaBoa(prompt), fonte: "gemini" as const };
    },
  } as never);
  expect(pedidos[0]!.imagem).toBeUndefined();
  expect(pedidos[0]!.prompt).toMatch(/Você não vê a foto/);
  expect(comentarios("p-sem").length).toBeGreaterThan(0);
});
