import { test, expect, mock, beforeEach, afterAll } from "bun:test";
// Parte B (comentários de NPC), Task 10: rotas de admin do elenco, da fila, das denúncias e da configuração.
// Uso: bash scripts/rodar-testes-isolados.sh scripts/social-npc-admin.test.ts
import { instalarFakeD1 } from "./helpers/fakeD1";
const R = new URL("../backend/src/", import.meta.url).pathname;
mock.module(R + "google/service-account.ts", () => ({
  getGoogleAccessToken: async () => "tok",
  getDriveOAuthAccessToken: async () => "tok",
  readRuntimeEnv: () => "",
}));
const { googleSheetsService } = await import(R + "services/googleSheetsService.ts");
const { issueSessionToken, ADMIN_TG_ID } = await import(R + "services/sessionService.ts");
const C = await import(R + "controllers/adminNpcController.ts");
const S = await import(R + "services/socialDbService.ts");
const N = await import(R + "services/socialNpcDb.ts");
const { handleEmpireApiRoutes } = await import(R + "routes/api.ts");

const g = globalThis as Record<string, unknown>;
const antes = { kv: g.__FLAGS_KV__, db: g.__CATALOGO_DB__, ai: g.__AI__ };
const origLer = googleSheetsService.usuarios.readValues;
afterAll(() => {
  g.__FLAGS_KV__ = antes.kv;
  g.__CATALOGO_DB__ = antes.db;
  g.__AI__ = antes.ai;
  googleSheetsService.usuarios.readValues = origLer;
});

let sqlite: ReturnType<typeof instalarFakeD1>;
let kv: Map<string, string>;
let admin: string;
let jogador: string;
let respostaIa: string;
let prompts: string[];

beforeEach(async () => {
  googleSheetsService.usuarios.readValues = (async () => []) as typeof origLer;
  sqlite = instalarFakeD1();
  S._zerarCacheSocialParaTeste();
  await S.garantirTabelasSocial();
  kv = new Map();
  g.__FLAGS_KV__ = {
    get: async (k: string) => kv.get(k) ?? null,
    put: async (k: string, v: string) => void kv.set(k, v),
    delete: async (k: string) => void kv.delete(k),
  };
  respostaIa = "";
  prompts = [];
  // a resposta preparada sai só no primeiro pedaço do lote; os outros voltam vazios ("x" não é linha)
  g.__AI__ = {
    run: async (_m: string, e: { messages: { content: string }[] }) => {
      prompts.push(e.messages[0]!.content);
      return { response: prompts.length === 1 ? respostaIa : "x" };
    },
  };
  admin = await issueSessionToken("Admin", ADMIN_TG_ID);
  jogador = await issueSessionToken("Jogador", "55555");
});

const req = (caminho: string, corpo?: unknown, token: string | null = admin) =>
  new Request(`http://x${caminho}`, {
    method: corpo === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }),
  });
const json = async (r: Response) => (await r.json()) as Record<string, any>;
const npcNovo = {
  nome: "Bia Taveira",
  handle: "@biataveira",
  foto_url: "",
  estilo: "caixa baixa, zoeira",
  escrita: 2,
  humor: "engraçado",
  verbosidade: 1,
  atividade: 0.8,
  gosto_generos: ["pop"],
  bio: "de Recife",
  ativo: true,
};
const salvar = async (npc: Record<string, unknown>) => json(await C.adminNpcElencoController(req("/api/admin/npc/elenco", { acao: "salvar", npc })));
const gerar = async () => C.adminNpcElencoController(req("/api/admin/npc/elenco", { acao: "gerar" }));
const nomes = () => (sqlite.query("SELECT nome FROM npc_perfil ORDER BY nome").all() as { nome: string }[]).map((r) => r.nome);

const ROTAS: [string, unknown?][] = [
  ["/api/admin/npc/elenco"],
  ["/api/admin/npc/elenco", { acao: "gerar" }],
  ["/api/admin/npc/elenco", { acao: "salvar", npc: npcNovo }],
  ["/api/admin/npc/fila"],
  ["/api/admin/npc/fila/reprocessar", { id: "post:p1" }],
  ["/api/admin/npc/denuncias"],
  ["/api/admin/npc/config"],
  ["/api/admin/npc/config", { ligado: true }],
];

test("rotas recusam quem não é admin", async () => {
  for (const [caminho, corpo] of ROTAS)
    for (const token of [null, jogador]) {
      const r = await handleEmpireApiRoutes(req(caminho, corpo, token));
      expect([caminho, r?.status]).toEqual([caminho, 403]);
    }
  expect(kv.size).toBe(0);
  expect(prompts).toEqual([]);
  expect(nomes()).toEqual([]);
  // e o admin passa por todas as de leitura
  for (const [caminho, corpo] of ROTAS.filter(([, c]) => c === undefined))
    expect((await handleEmpireApiRoutes(req(caminho, corpo)))?.status).toBe(200);
});

test("gerar lote rejeita nome igual a nome de jogador", async () => {
  sqlite.query("INSERT INTO social_comentario (id, post_id, autor, texto, data, linha) VALUES ('c1', 'p1', 'João Pedro', 'oi', '', 2)").run();
  sqlite.query("INSERT INTO social_perfil (artista, rede, handle, linha) VALUES ('Nova Valente', 'Twitter', '@novavalente', 2)").run();
  respostaIa = [
    "1|joao pedro|@jp.fa|gíria|pop|fã de pop",
    "2|Nova Valente|@outra|seca|pop|x",
    "3|Carla Nunes|@novavalente|seca|pop|x",
    "4|Marina Lopes|@joaopedro|seca|pop|x",
    "5|Duda Reis|@duda.reis|caixa alta|pop, funk|19 anos, Recife",
    "6|Duda Reis|@duda2|seca|pop|repetida",
    "linha quebrada",
    "99|Fora Da Faixa|@fora|seca|pop|x",
  ].join("\n");
  const r = await json(await gerar());
  expect(r.ok).toBe(true);
  expect(r.criados).toBe(1);
  expect(r.rejeitados).toBe(6); // a linha quebrada nem conta
  expect(nomes()).toEqual(["Duda Reis"]);
  const p = sqlite.query("SELECT handle, escrita, verbosidade, atividade, gosto_generos, ativo FROM npc_perfil").get() as any;
  expect(p.handle).toBe("@duda.reis");
  expect(p.escrita).toBeGreaterThanOrEqual(1);
  expect(p.escrita).toBeLessThanOrEqual(5);
  expect(p.atividade).toBeGreaterThanOrEqual(0.2);
  expect(JSON.parse(p.gosto_generos)).toEqual(["pop", "funk"]);
  expect(p.ativo).toBe(0); // nasce desativado, até o admin revisar
  // a distribuição vai explícita no pedido (5 níveis de escrita em 25 linhas), sem nome de jogador
  expect(prompts[0]).toContain("escrita 1");
  expect(prompts[0]).toContain("escrita 5");
  expect(prompts.map((p) => p.split("\n").filter((l) => /^\d+\) /.test(l)).length)).toEqual([10, 10, 5]);
  expect(prompts.join()).not.toContain("João Pedro");
  // cada pedaço conta no orçamento do dia
  expect(kv.get(`ia-social-chamadas:${new Date().toISOString().slice(0, 10)}`)).toBe("3");
});

test("sem orçamento o lote não chama a IA", async () => {
  kv.set("ia-social-config", JSON.stringify({ chamadasDiaMax: 0 }));
  expect((await gerar()).status).toBe(429);
  expect(prompts).toEqual([]);
});

test("editar NPC invalida o cache do elenco", async () => {
  const criado = await salvar(npcNovo);
  expect(criado.ok).toBe(true);
  const primeiro = async () => (await N.elencoEmCache())[0]!;
  expect((await primeiro()).nome).toBe("Bia Taveira");
  expect(kv.has(N.CHAVE_ELENCO)).toBe(true);
  expect((await salvar({ ...npcNovo, id: criado.id, nome: "Bia T." })).ok).toBe(true);
  expect(kv.has(N.CHAVE_ELENCO)).toBe(false);
  expect((await primeiro()).nome).toBe("Bia T.");
  await json(await C.adminNpcElencoController(req("/api/admin/npc/elenco", { acao: "ativar", id: criado.id, ativo: false })));
  expect((await primeiro()).ativo).toBe(false);
  await salvar({ ...npcNovo, nome: "Outra Pessoa", handle: "@outra" });
  expect(await N.elencoEmCache()).toHaveLength(2);
});

test("salvar NPC valida campos, nomes e handle repetido", async () => {
  sqlite.query("INSERT INTO social_perfil (artista, rede, handle, linha) VALUES ('Nova Valente', 'Twitter', '@nova', 2)").run();
  const criado = await salvar(npcNovo);
  const erra = async (npc: Record<string, unknown>) => expect([npc, (await salvar(npc)).ok]).toEqual([npc, false]);
  await erra({ ...npcNovo, nome: "nova valente", handle: "@x1" });
  await erra({ ...npcNovo, nome: "Outro Nome" }); // handle repetido
  await erra({ ...npcNovo, nome: "Outro Nome", handle: "@x2", escrita: 9 });
  await erra({ ...npcNovo, nome: "Outro Nome", handle: "@x3", foto_url: "javascript:alert(1)" });
  await erra({ ...npcNovo, nome: "Outro Nome", handle: "@x4", admin: true });
  await erra({ ...npcNovo, id: "npc_nao_existe", nome: "Outro Nome", handle: "@x5" });
  expect((await salvar({ ...npcNovo, id: criado.id, bio: "nova bio" })).ok).toBe(true); // o próprio handle pode ficar
  expect(nomes()).toEqual(["Bia Taveira"]);
});

test("config grava e lerConfigNpc devolve mesclado", async () => {
  kv.set("ia-social-config", JSON.stringify({ chamadasDiaMax: 50, lixo: 1 }));
  const mudar = (corpo: unknown) => C.adminNpcConfigController(req("/api/admin/npc/config", corpo));
  const r = await json(await mudar({ ligado: true, probTreplica: 0.5 }));
  expect(r.ok).toBe(true);
  expect(r.config).toMatchObject({ ligado: true, chamadasDiaMax: 50, probTreplica: 0.5, postsPorRodada: 5 });
  expect(await N.lerConfigNpc()).toEqual(r.config);
  // só o que foi mexido fica gravado; chave desconhecida antiga sai
  expect(JSON.parse(kv.get("ia-social-config")!)).toEqual({ chamadasDiaMax: 50, ligado: true, probTreplica: 0.5 });
  const gravado = kv.get("ia-social-config");
  for (const ruim of [{ GEMINI_API_KEY: "x" }, { ligado: "sim" }, { probTreplica: 2 }, { chamadasDiaMax: -1 }, { postsPorRodada: 1.5 }, { modelo: "a/b" }, { curvaTaxaCurtidas: [[1, 2]] }, {}]) {
    expect([ruim, (await mudar(ruim)).status]).toEqual([ruim, 400]);
  }
  expect(kv.get("ia-social-config")).toBe(gravado!);
  expect(JSON.stringify(await json(await C.adminNpcConfigController(req("/api/admin/npc/config"))))).not.toContain("GEMINI");
});

test("config grava o interruptor de curtidas; padrão desligado", async () => {
  expect((await N.lerConfigNpc()).curtidasLigado).toBe(false);
  const mudar = (corpo: unknown) => C.adminNpcConfigController(req("/api/admin/npc/config", corpo));
  expect((await json(await mudar({ curtidasLigado: true }))).config).toMatchObject({ curtidasLigado: true, ligado: false });
  expect((await N.lerConfigNpc()).curtidasLigado).toBe(true);
  expect((await mudar({ curtidasLigado: "sim" })).status).toBe(400);
});

test("fila mostra pendentes, falhas e o contador do dia; reprocessar devolve à fila", async () => {
  const hoje = new Date().toISOString().slice(0, 10);
  kv.set(`ia-social-chamadas:${hoje}`, "7");
  const por = sqlite.query("INSERT INTO ia_fila (id, tipo, ref, status, tentativas, criado_em_ms) VALUES (?, 'post', ?, ?, ?, 1000)");
  por.run("post:a", "a", "falhou", 3);
  por.run("post:b", "b", "pendente", 0);
  por.run("post:c", "c", "feito", 0);
  const r = await json(await C.adminNpcFilaController(req("/api/admin/npc/fila")));
  expect(r.chamadasHoje).toBe(7);
  expect(r.chamadasDiaMax).toBe(200);
  expect(r.contagem).toEqual({ falhou: 1, pendente: 1, feito: 1 });
  expect(r.itens.map((i: any) => i.id).sort()).toEqual(["post:a", "post:b"]);
  const de = (id: string) => C.adminNpcReprocessarController(req("/api/admin/npc/fila/reprocessar", { id }));
  expect((await de("post:c")).status).toBe(404); // feito não volta
  expect((await de("post:a")).status).toBe(200);
  const a = sqlite.query("SELECT status, tentativas, criado_em_ms FROM ia_fila WHERE id = 'post:a'").get() as any;
  expect(a.status).toBe("pendente");
  expect(a.tentativas).toBe(0);
  expect(a.criado_em_ms).toBeGreaterThan(Date.now() - 60_000); // senão expiraria na hora
});

test("denúncias listam só comentários denunciados, os mais denunciados primeiro", async () => {
  await salvar(npcNovo);
  const id = (sqlite.query("SELECT id FROM npc_perfil").get() as { id: string }).id;
  const por = sqlite.query("INSERT INTO social_comentario_npc (id, post_id, npc_id, texto, libera_em_ms, denuncias) VALUES (?, 'p', ?, ?, 0, ?)");
  por.run("p:npc:1", id, "um", 1);
  por.run("p:npc:2", id, "dois", 3);
  por.run("p:npc:3", id, "nada", 0);
  const r = await json(await C.adminNpcDenunciasController(req("/api/admin/npc/denuncias")));
  expect(r.denuncias.map((d: any) => [d.texto, d.denuncias, d.nome, d.npcId])).toEqual([
    ["dois", 3, "Bia Taveira", id],
    ["um", 1, "Bia Taveira", id],
  ]);
});

const gerarAgenda = () => {
  sqlite.query("INSERT INTO social_npc_post (post_id, modo, artista, rede) VALUES ('p', 'fa', 'Nova Valente', 'Twitter')").run();
  sqlite.query("INSERT INTO social_comentario_npc (id, post_id, npc_id, texto, libera_em_ms) SELECT 'p:npc:1', 'p', id, 'um', 5 FROM npc_perfil LIMIT 1").run();
};
const agenda = () => JSON.parse((sqlite.query("SELECT liberacoes FROM social_npc_agenda WHERE post_id = 'p'").get() as { liberacoes: string }).liberacoes);
const elenco = (corpo: unknown) => C.adminNpcElencoController(req("/api/admin/npc/elenco", corpo));
const listaNpc = async () => (await S.lerComentariosDoD1("p", 10)).map((c: any) => c.id);

test("NPC desativado some da lista e da agenda do card; reativado volta", async () => {
  const { id } = await salvar(npcNovo);
  gerarAgenda();
  await json(await elenco({ acao: "ativar", id, ativo: false }));
  expect(await listaNpc()).toEqual([]);
  expect(agenda()).toEqual([]);
  await json(await elenco({ acao: "ativar", id, ativo: true }));
  expect(await listaNpc()).toEqual(["p:npc:1"]);
  expect(agenda()).toEqual([5]);
  // pela edição também
  await salvar({ ...npcNovo, id, ativo: false });
  expect(await listaNpc()).toEqual([]);
  expect(agenda()).toEqual([]);
});

test("lote nasce desativado e 'ativar todos' liga o elenco inteiro", async () => {
  respostaIa = "1|Duda Reis|@duda.reis|caixa alta|pop|x\n2|Lia Moura|@lia.m|seca|pop|y";
  expect((await json(await gerar())).criados).toBe(2);
  expect(sqlite.query("SELECT DISTINCT ativo FROM npc_perfil").all()).toEqual([{ ativo: 0 }]);
  expect((await N.elencoEmCache()).some((p: any) => p.ativo)).toBe(false);
  gerarAgenda();
  expect((await elenco({ acao: "ativar-todos" })).status).toBe(200);
  expect(sqlite.query("SELECT DISTINCT ativo FROM npc_perfil").all()).toEqual([{ ativo: 1 }]);
  expect(kv.has(N.CHAVE_ELENCO)).toBe(false);
  expect(agenda()).toEqual([5]);
  expect((await C.adminNpcElencoController(req("/api/admin/npc/elenco", { acao: "ativar-todos" }, jogador))).status).toBe(403);
});

const fatia = (n: number) => `1|Pessoa ${n}|@pessoa.${n}|seca|pop|x`;

test("lote em pedaços: numeração por pedaço, e o que já veio fica quando o orçamento ou a IA acaba", async () => {
  g.__AI__ = { run: async (_m: string, e: { messages: { content: string }[] }) => ({ response: fatia(prompts.push(e.messages[0]!.content)) }) };
  expect((await json(await gerar())).criados).toBe(3);
  kv.set("ia-social-config", JSON.stringify({ chamadasDiaMax: 5 })); // já foram 3: cabem 2 pedaços
  expect((await json(await gerar())).criados).toBe(2);
  expect(prompts).toHaveLength(5);
  kv.delete("ia-social-config");
  g.__AI__ = { run: async () => { if (prompts.push("x") > 6) throw new Error("fora do ar"); return { response: fatia(100) }; } };
  expect(await json(await gerar())).toMatchObject({ ok: true, criados: 1 });
});

test("nomes dos jogadores ficam 1 h no KV", async () => {
  sqlite.query("INSERT INTO social_comentario (id, post_id, autor, texto, data, linha) VALUES ('c1', 'p1', 'João Pedro', 'oi', '', 2)").run();
  const validade: unknown[] = [];
  (g.__FLAGS_KV__ as any).put = async (k: string, v: string, o?: unknown) => {
    if (k === "npc-nomes-jogadores") validade.push(o);
    kv.set(k, v);
  };
  expect((await salvar({ ...npcNovo, nome: "João Pedro" })).ok).toBe(false);
  expect(validade).toEqual([{ expirationTtl: 3600 }]);
  sqlite.query("DELETE FROM social_comentario").run();
  expect((await salvar({ ...npcNovo, nome: "João Pedro" })).ok).toBe(false); // ainda vem do cache
  kv.delete("npc-nomes-jogadores");
  expect((await salvar({ ...npcNovo, nome: "João Pedro" })).ok).toBe(true);
});

// ------------------------------------------------------------ carga do elenco do projeto (22/12)

const { ELENCO } = await import("../src/lib/social/npc/elenco/index.ts");

/** Conta cada consulta que chega ao D1 (dentro de batch também). */
function contarConsultas() {
  const db = g.__CATALOGO_DB__ as { prepare(s: string): any };
  const original = db.prepare.bind(db);
  const conta = { n: 0 };
  const embrulhar = (st: any): any => ({
    bind: (...v: unknown[]) => embrulhar(st.bind(...v)),
    run: () => (conta.n++, st.run()),
    all: () => (conta.n++, st.all()),
    first: () => (conta.n++, st.first()),
  });
  db.prepare = (sql: string) => embrulhar(original(sql));
  return conta;
}

function cenarioDaCarga() {
  const perfil = sqlite.query("INSERT INTO social_perfil (artista, rede, artista_norm, rede_norm, telegram_id, linha) VALUES (?, ?, ?, ?, ?, ?)");
  perfil.run("Nova Valente", "Instagram", "nova valente", "instagram", "77", 2);
  perfil.run("Nova Valente", "Twitter", "nova valente", "twitter", "77", 3);
  perfil.run("TED", "Instagram", "ted", "instagram", "78", 4);
  perfil.run("Pitchfork", "Instagram", "pitchfork", "instagram", "Todos", 5); // mídia: fora do mapa
  const base = sqlite.query("INSERT INTO social_seguidores_base (artista_norm, rede_norm, base) VALUES (?, ?, ?)");
  base.run("ted", "instagram", 9_000_000);
  base.run("ted", "twitter", 1); // outra rede não conta
  base.run("nova valente", "instagram", 20_000);
  sqlite.exec("CREATE TABLE artista_info (nome_upper TEXT PRIMARY KEY, nome TEXT, nacionalidade TEXT, foto TEXT, genero TEXT)");
  sqlite.query("INSERT INTO artista_info (nome_upper, nome, genero) VALUES ('TED', 'TED', 'POP'), ('NOVA VALENTE', 'Nova Valente', NULL)").run();
}

const carregar = async () => json(await elenco({ acao: "carregar-elenco" }));
const relacoes = () => sqlite.query("SELECT npc_id, artista, lado, intensidade, gancho FROM npc_relacao ORDER BY npc_id, artista").all();

test("carregar elenco: 500 NPCs inativos, campos do arquivo e o mapa inteiro, em poucas consultas", async () => {
  cenarioDaCarga();
  const conta = contarConsultas();
  const r = await carregar();
  expect(conta.n).toBeLessThanOrEqual(15);
  expect(r.ok).toBe(true);
  expect(r.npcs).toBe(500);
  const linhas = sqlite.query("SELECT * FROM npc_perfil ORDER BY id").all() as any[];
  expect(linhas).toHaveLength(500);
  expect(new Set(linhas.map((l) => l.ativo))).toEqual(new Set([0]));
  const p = ELENCO[0]!;
  expect(linhas[0]).toMatchObject({
    id: p.id,
    nome: p.nome,
    handle: `@${p.handle}`,
    foto_url: p.foto,
    estilo: p.estilo,
    escrita: p.escrita,
    humor: `${p.tom}; crítica ${p.tendencia}/5`,
    verbosidade: p.verbosidade,
    atividade: p.atividade,
    bio: p.bio,
  });
  expect(JSON.parse(linhas[0].gosto_generos)).toEqual(p.gosto_generos);
  expect(linhas.every((l, i) => l.foto_url === ELENCO[i]!.foto)).toBe(true);

  // o mapa vem pronto do arquivo gerado fora do Worker (scripts/npc-mapa-torcidas.ts)
  const { MAPA_TORCIDAS: esperado } = await import("../src/lib/social/npc/elenco/mapa.ts");
  expect(r.relacoes).toBe(esperado.length);
  const chave = (x: any) => `${x.npc_id}|${x.artista}|${x.lado}|${x.intensidade}`;
  expect(relacoes().map(chave).sort()).toEqual(esperado.map(chave).sort());
  const artistas = new Set((relacoes() as any[]).map((x) => x.artista));
  expect(artistas.has("Raven")).toBe(true); // sem perfil, mas na lista de rivalidades
  expect(artistas.has("Nova Valente")).toBe(false); // perfil novo: ganha torcida no job
  // o job lê o elenco novo
  expect(kv.has(N.CHAVE_ELENCO)).toBe(false);
  expect(await N.elencoEmCache()).toHaveLength(500);
});

test("carregar elenco de novo: só entra o que falta; edições, ativo e mapa gravado ficam", async () => {
  cenarioDaCarga();
  await carregar();
  const mapa = relacoes() as any[];
  sqlite.query("UPDATE npc_perfil SET ativo = 1 WHERE id IN ('npc-001', 'npc-250')").run();
  sqlite
    .query("UPDATE npc_perfil SET nome = 'Nome Mexido', foto_url = 'https://exemplo.com/f.jpg', bio = 'mexida', estilo = 'outro' WHERE id = 'npc-002'")
    .run();
  sqlite.query("INSERT INTO npc_relacao (npc_id, artista, lado, intensidade, gancho, atualizado_em_ms) VALUES ('npc-003', 'Artista Velho', 'fa', 1, '', 0)").run();
  const [mexida, apagada] = mapa as any[];
  sqlite.query("UPDATE npc_relacao SET lado = 'hater', intensidade = 3 WHERE npc_id = ? AND artista = ?").run(mexida.npc_id, mexida.artista);
  sqlite.query("DELETE FROM npc_relacao WHERE npc_id = ? AND artista = ?").run(apagada.npc_id, apagada.artista);
  sqlite.query("DELETE FROM npc_perfil WHERE id = 'npc-499'").run(); // um NPC que ainda não está no banco
  // a lista de artistas muda entre as cargas: perfil novo e seguidores novos não mexem no mapa gravado
  sqlite.query("INSERT INTO social_perfil (artista, rede, artista_norm, rede_norm, telegram_id, linha) VALUES ('Outra Nova', 'Instagram', 'outra nova', 'instagram', '79', 6)").run();
  sqlite.query("UPDATE social_seguidores_base SET base = 99000000 WHERE artista_norm = 'nova valente'").run();
  const r = await carregar();
  expect(r.npcs).toBe(500);
  expect(sqlite.query("SELECT COUNT(*) AS n FROM npc_perfil").get()).toEqual({ n: 500 });
  expect(sqlite.query("SELECT id FROM npc_perfil WHERE ativo = 1 ORDER BY id").all()).toEqual([{ id: "npc-001" }, { id: "npc-250" }]);
  expect(sqlite.query("SELECT nome, foto_url, bio, estilo FROM npc_perfil WHERE id = 'npc-002'").get()).toEqual({
    nome: "Nome Mexido",
    foto_url: "https://exemplo.com/f.jpg",
    bio: "mexida",
    estilo: "outro",
  });
  expect((sqlite.query("SELECT nome, ativo FROM npc_perfil WHERE id = 'npc-499'").get() as any)).toEqual({ nome: ELENCO[498]!.nome, ativo: 0 });
  const depois = relacoes() as any[];
  const chave = (x: any) => `${x.npc_id}|${x.artista}`;
  const porChave = new Map(depois.map((x) => [chave(x), x]));
  expect(porChave.get(chave(mexida))).toMatchObject({ lado: "hater", intensidade: 3 }); // linha gravada não muda
  expect(porChave.get(chave(apagada))).toMatchObject({ lado: apagada.lado }); // a que faltava volta
  expect(porChave.has("npc-003|Artista Velho")).toBe(true); // linha fora do mapa não é apagada
  expect(depois).toHaveLength(mapa.length + 1);
});

test("carregar elenco é só do admin", async () => {
  expect((await C.adminNpcElencoController(req("/api/admin/npc/elenco", { acao: "carregar-elenco" }, jogador))).status).toBe(403);
  expect(nomes()).toEqual([]);
});
