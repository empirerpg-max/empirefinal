import { test, expect, beforeEach, mock, spyOn } from "bun:test";
import { instalarFakeD1 } from "./helpers/fakeD1";
// Rotas do Beta test (D1 + KV beta-config).
// Uso: bash scripts/rodar-testes-isolados.sh scripts/beta-test-rotas.test.ts
const R = new URL("../backend/src/", import.meta.url).pathname;

let sessao: { id: string; usuario: string } | null = null;
let admin = false;
let provas = 0;
let falhaLeitura = false;
mock.module(R + "services/sessionService.ts", () => ({
  verifySessionToken: async () => sessao,
  extractBearerToken: (r: Request) => r.headers.get("authorization")?.replace(/^Bearer /, "") ?? "",
  requestProvesAdminOuFalha: async () => {
    provas++;
    if (falhaLeitura) throw new Error("Quota exceeded");
    return admin;
  },
  ADMIN_TG_ID: "999",
}));
const notificacoes: any[] = [];
mock.module(R + "controllers/notificacoesController.ts", () => ({
  registrarNotificacao: async (p: unknown) => {
    notificacoes.push(p);
  },
}));

const C = await import(R + "controllers/betaController.ts");

const req = (path: string, corpo?: unknown, dicaAdmin = false) =>
  new Request("http://x/api/beta/" + path, {
    method: corpo === undefined ? "GET" : "POST",
    headers: { authorization: "Bearer t", "Content-Type": "application/json", ...(dicaAdmin ? { "X-Empire-Admin": "1" } : {}) },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
const kv = (cfg: unknown) => {
  const guardado = { v: cfg === undefined ? null : JSON.stringify(cfg) };
  (globalThis as any).__FLAGS_KV__ = {
    get: async (k: string) => (k === "beta-config" ? guardado.v : null),
    put: async (k: string, v: string) => {
      if (k === "beta-config") guardado.v = v;
    },
  };
  return guardado;
};

let sqlite: any;
beforeEach(() => {
  sqlite = instalarFakeD1();
  sessao = { id: "j1", usuario: "Ana" };
  admin = false;
  provas = 0;
  falhaLeitura = false;
  notificacoes.length = 0;
  (globalThis as any).__FLAGS_KV__ = undefined;
  C._zerarCacheConfigBeta();
  C._zerarCacheAdminBeta();
});

test("estado sem tabela no D1 cria a tabela e responde", async () => {
  kv({ modo: "convidados" });
  const j = await (await C.betaEstadoController(req("estado"))).json();
  expect(j).toEqual({ ok: true, modo: "convidados", podeVer: false, podeVoltar: false, versao: "anterior", boasVindasVistas: false });
  expect(sqlite.query("SELECT name FROM sqlite_master WHERE name = 'beta_jogador'").all().length).toBe(1);
});

test("estado desligado e não admin: responde sem tocar no D1", async () => {
  let usos = 0;
  const real = (globalThis as any).__CATALOGO_DB__;
  (globalThis as any).__CATALOGO_DB__ = {
    prepare: (q: string) => (usos++, real.prepare(q)),
    batch: (st: any[]) => (usos++, real.batch(st)),
  };
  const j = await (await C.betaEstadoController(req("estado"))).json();
  expect(j).toEqual({ ok: true, modo: "desligado", podeVer: false, podeVoltar: false, versao: "anterior", boasVindasVistas: true });
  expect(usos).toBe(0);
  // nem precisa do banco
  (globalThis as any).__CATALOGO_DB__ = undefined;
  expect((await C.betaEstadoController(req("estado"))).status).toBe(200);
});

test("estado sem sessão", async () => {
  sessao = null;
  const j = await (await C.betaEstadoController(req("estado"))).json();
  expect(j).toEqual({ ok: true, modo: "desligado", podeVer: false, podeVoltar: false, versao: "anterior", boasVindasVistas: true });
});

test("estado com modo todos e sem escolha → beta", async () => {
  kv({ modo: "todos" });
  const j = await (await C.betaEstadoController(req("estado"))).json();
  expect(j.versao).toBe("beta");
  expect(j.podeVer).toBe(true);
});

test("estado: convidado por usuário, sem @ e sem diferença de caixa", async () => {
  kv({ modo: "convidados", convidados: ["@ANA"] });
  const j = await (await C.betaEstadoController(req("estado"))).json();
  expect(j.podeVer).toBe(true);
});

test("estado: admin pelo id vê o Beta mesmo desligado", async () => {
  sessao = { id: "999", usuario: "Chefe" };
  const j = await (await C.betaEstadoController(req("estado"))).json();
  expect(j.podeVer).toBe(true);
});

test("escolha beta e anterior gravam e voltam no estado", async () => {
  kv({ modo: "todos" });
  let r = await C.betaEscolhaController(req("escolha", { versao: "anterior" }));
  expect(await r.json()).toEqual({ ok: true, versao: "anterior" });
  expect((await (await C.betaEstadoController(req("estado"))).json()).versao).toBe("anterior");
  r = await C.betaEscolhaController(req("escolha", { versao: "beta" }));
  expect((await r.json()).versao).toBe("beta");
});

test("escolha anterior em obrigatorio → 409", async () => {
  kv({ modo: "obrigatorio" });
  const r = await C.betaEscolhaController(req("escolha", { versao: "anterior" }));
  expect(r.status).toBe(409);
});

test("escolha beta sem poder ver → 403; versão inválida → 400", async () => {
  expect((await C.betaEscolhaController(req("escolha", { versao: "beta" }))).status).toBe(403);
  kv({ modo: "todos" });
  expect((await C.betaEscolhaController(req("escolha", { versao: "xis" }))).status).toBe(400);
});

test("escolha: erro ao gravar o reporte não vira 500 (a escolha já foi gravada)", async () => {
  kv({ modo: "todos" });
  await C.betaEstadoController(req("estado")); // cria as tabelas
  sqlite.exec("DROP TABLE beta_reporte");
  const r = await C.betaEscolhaController(req("escolha", { versao: "anterior", motivo: "lento" }));
  expect(r.status).toBe(200);
  expect(await r.json()).toEqual({ ok: true, versao: "anterior" });
  expect(sqlite.query("SELECT versao FROM beta_jogador WHERE jogador_id = 'j1'").all()).toEqual([{ versao: "anterior" }]);
});

test("aviso ao admin vai para ctx.waitUntil (escolha com motivo e reporte)", async () => {
  kv({ modo: "todos" });
  const tarefas: Promise<unknown>[] = [];
  const ctx = { waitUntil: (t: Promise<unknown>) => void tarefas.push(t) };
  await C.betaReporteController(req("reporte", { texto: "a", tela: "t", rota: "/", versao: "beta" }), ctx);
  expect(tarefas.length).toBe(1);
  await C.betaEscolhaController(req("escolha", { versao: "anterior", motivo: "lento" }), ctx);
  expect(tarefas.length).toBe(2);
  await Promise.all(tarefas);
  expect(notificacoes.length).toBe(2);
});

test("escolha com motivo grava também um reporte (texto vazio vira o rótulo)", async () => {
  kv({ modo: "todos" });
  await C.betaEscolhaController(req("escolha", { versao: "anterior", motivo: "lento", tela: "Home", rota: "/home?x=1" }));
  const l = sqlite.query("SELECT texto, motivo, rota, versao FROM beta_reporte").all();
  expect(l).toEqual([{ texto: "Ficou lento", motivo: "lento", rota: "/home", versao: "beta" }]);
});

test("reporte grava, valida e notifica uma vez", async () => {
  kv({ modo: "todos" });
  const r = await C.betaReporteController(
    req("reporte", { texto: " bug ", tela: "Home", rota: "/home?a=1", versao: "beta", printUrl: "http://ruim", tecnico: "x" }),
  );
  const j = await r.json();
  expect(j.ok).toBe(true);
  expect(typeof j.id).toBe("string");
  const l = sqlite.query("SELECT texto, rota, print_url FROM beta_reporte").all();
  expect(l[0].rota).toBe("/home");
  expect(l[0].print_url).toBe("");
  expect(notificacoes.length).toBe(1);
  expect(notificacoes[0]).toMatchObject({ evento: "reporte_beta", ownerId: "999", autorId: "j1", autorNome: "Ana", tipoMedia: "beta", tituloMedia: "Home", topicId: j.id });
});

test("reporte: print só do Drive (drive.google.com ou lh3.googleusercontent.com)", async () => {
  kv({ modo: "todos" });
  const urls = [
    "https://drive.google.com/file/d/abc/view?usp=drivesdk",
    "https://lh3.googleusercontent.com/d/abc",
    "https://evil.com/x.png",
    "https://drive.google.com.evil.com/x",
    "data:image/png;base64,AAAA",
  ];
  for (const printUrl of urls) await C.betaReporteController(req("reporte", { texto: "a", tela: "t", rota: "/", versao: "beta", printUrl }));
  const l = sqlite.query("SELECT print_url FROM beta_reporte ORDER BY criado_em, id").all().map((x: any) => x.print_url);
  expect(l.sort()).toEqual(["", "", "", urls[0], urls[1]].sort());
});

test("reporte sem poder ver o Beta → 403; admin sempre pode", async () => {
  const r = await C.betaReporteController(req("reporte", { texto: "a", tela: "t", rota: "/", versao: "beta" }));
  expect(r.status).toBe(403);
  expect((await r.json()).erro).toBe("O Beta test não está aberto para você.");
  kv({ modo: "convidados", convidados: ["outra"] });
  C._zerarCacheConfigBeta();
  expect((await C.betaReporteController(req("reporte", { texto: "a", tela: "t", rota: "/", versao: "beta" }))).status).toBe(403);
  sessao = { id: "999", usuario: "Chefe" };
  expect((await C.betaReporteController(req("reporte", { texto: "a", tela: "t", rota: "/", versao: "beta" }))).status).toBe(200);
});

test("reporte com texto vazio → 400; limite → 429", async () => {
  kv({ modo: "todos" });
  const r = await C.betaReporteController(req("reporte", { texto: "  ", tela: "t", rota: "/", versao: "beta" }));
  expect(r.status).toBe(400);
  expect((await r.json()).erro).toBe("Conte o que aconteceu.");
  for (let i = 0; i < 10; i++) await C.betaReporteController(req("reporte", { texto: "a", tela: "t", rota: "/", versao: "beta" }));
  const l = await C.betaReporteController(req("reporte", { texto: "a", tela: "t", rota: "/", versao: "beta" }));
  expect(l.status).toBe(429);
  expect((await l.json()).erro).toBe("Você já enviou muitos reportes hoje. Tente amanhã.");
});

test("reportes exige admin (sessão comum → 403)", async () => {
  expect((await C.betaReportesController(req("reportes"))).status).toBe(403);
  expect((await C.betaReporteStatusController(req("reporte/status", { id: "a", status: "visto" }))).status).toBe(403);
  expect((await C.betaConfigGetController(req("config"))).status).toBe(403);
  expect((await C.betaConfigPostController(req("config", { modo: "todos" }))).status).toBe(403);
});

test("reportes lista, filtra por status e muda status", async () => {
  kv({ modo: "todos" });
  await C.betaReporteController(req("reporte", { texto: "a", tela: "t", rota: "/", versao: "beta" }));
  admin = true;
  let j = await (await C.betaReportesController(req("reportes"))).json();
  expect(j.ok).toBe(true);
  expect(j.reportes.length).toBe(1);
  const id = j.reportes[0].id;
  const s = await C.betaReporteStatusController(req("reporte/status", { id, status: "resolvido" }));
  expect(await s.json()).toEqual({ ok: true });
  j = await (await C.betaReportesController(req("reportes?status=novo"))).json();
  expect(j.reportes.length).toBe(0);
  j = await (await C.betaReportesController(req("reportes?status=resolvido&antesDe=abc"))).json();
  expect(j.reportes.length).toBe(1);
  const n = await C.betaReporteStatusController(req("reporte/status", { id: "nao-existe", status: "visto" }));
  expect(n.status).toBe(404);
});

test("config: GET devolve o padrão; POST grava e zera o cache", async () => {
  admin = true;
  kv(undefined);
  expect((await (await C.betaConfigGetController(req("config"))).json()).config).toEqual({ modo: "desligado", convidados: [] });
  const r = await C.betaConfigPostController(req("config", { modo: "todos", convidados: ["a"] }));
  expect((await r.json()).config).toEqual({ modo: "todos", convidados: ["a"] });
  admin = false;
  expect((await (await C.betaEstadoController(req("estado"))).json()).modo).toBe("todos");
});

test("config GET lê o KV direto, sem o cache de 60 s do estado", async () => {
  admin = true;
  const g = kv({ modo: "todos" });
  await C.betaEstadoController(req("estado")); // enche o cache
  g.v = JSON.stringify({ modo: "convidados", convidados: ["x"] });
  expect((await (await C.betaConfigGetController(req("config"))).json()).config).toEqual({ modo: "convidados", convidados: ["x"] });
});

test("config POST com modo inválido/ausente ou corpo não-objeto → 400 sem gravar; sem KV → 503", async () => {
  admin = true;
  const g = kv({ modo: "todos" });
  for (const corpo of [{ modo: "zzz" }, { convidados: ["a"] }, ["todos"], "todos", null]) {
    const r = await C.betaConfigPostController(req("config", corpo));
    expect(r.status).toBe(400);
    expect((await r.json()).erro).toBe("Configuração inválida.");
  }
  expect(JSON.parse(g.v!)).toEqual({ modo: "todos" });
  // convidados inválidos continuam limpos
  const ok = await C.betaConfigPostController(req("config", { modo: "convidados", convidados: [" a ", 3, "a", ""] }));
  expect((await ok.json()).config).toEqual({ modo: "convidados", convidados: ["a"] });
  (globalThis as any).__FLAGS_KV__ = undefined;
  expect((await C.betaConfigPostController(req("config", { modo: "todos" }))).status).toBe(503);
});

// Admin só por "Tipo de Perfil" (id diferente de ADMIN_TG_ID): o app manda a dica e o servidor confirma na planilha.
const SEM_BETA = { ok: true, modo: "desligado", podeVer: false, podeVoltar: false, versao: "anterior", boasVindasVistas: true };

test("admin por tipoPerfil com dica e planilha confirmando vê o Beta com a chave desligada", async () => {
  sessao = { id: "hugo", usuario: "Hugo" };
  admin = true;
  const j = await (await C.betaEstadoController(req("estado", undefined, true))).json();
  expect(j.podeVer).toBe(true);
  expect(j.modo).toBe("desligado");
});

test("sem a dica: sem Beta e a planilha não é lida", async () => {
  sessao = { id: "hugo", usuario: "Hugo" };
  admin = true;
  const j = await (await C.betaEstadoController(req("estado"))).json();
  expect(j).toEqual(SEM_BETA);
  expect(provas).toBe(0);
});

test("dica falsa (planilha diz que não é admin): sem Beta", async () => {
  sessao = { id: "j1", usuario: "Ana" };
  admin = false;
  const j = await (await C.betaEstadoController(req("estado", undefined, true))).json();
  expect(j).toEqual(SEM_BETA);
  expect(provas).toBe(1);
});

test("a confirmação do admin fica em cache por 10 min (2ª chamada não lê a planilha)", async () => {
  sessao = { id: "hugo", usuario: "Hugo" };
  admin = true;
  await C.betaEstadoController(req("estado", undefined, true));
  await C.betaEstadoController(req("estado", undefined, true));
  expect(provas).toBe(1);
  sessao = { id: "j1", usuario: "Ana" };
  admin = false;
  await C.betaEstadoController(req("estado", undefined, true));
  await C.betaEstadoController(req("estado", undefined, true));
  expect(provas).toBe(2);
});

test("leitura da planilha falhou: sem Beta agora, sem guardar por 10 min, nova tentativa só após 1 min", async () => {
  sessao = { id: "hugo", usuario: "Hugo" };
  admin = true;
  falhaLeitura = true;
  const t0 = Date.now();
  const relogio = spyOn(Date, "now").mockReturnValue(t0);
  try {
    expect(await (await C.betaEstadoController(req("estado", undefined, true))).json()).toEqual(SEM_BETA);
    relogio.mockReturnValue(t0 + 30_000);
    await C.betaEstadoController(req("estado", undefined, true));
    expect(provas).toBe(1); // dentro de 1 min não insiste na planilha
    falhaLeitura = false;
    relogio.mockReturnValue(t0 + 61_000);
    const j = await (await C.betaEstadoController(req("estado", undefined, true))).json();
    expect(provas).toBe(2);
    expect(j.podeVer).toBe(true); // a falha não virou "não é admin" por 10 min
  } finally {
    relogio.mockRestore();
  }
});

test("id do ADMIN_TG_ID é admin sem dica e sem ler a planilha", async () => {
  sessao = { id: "999", usuario: "Dono" };
  const j = await (await C.betaEstadoController(req("estado"))).json();
  expect(j.podeVer).toBe(true);
  expect(provas).toBe(0);
});

test("escolha beta e reporte funcionam para o admin por tipoPerfil", async () => {
  sessao = { id: "hugo", usuario: "Hugo" };
  admin = true;
  const e = await C.betaEscolhaController(req("escolha", { versao: "beta" }, true));
  expect(e.status).toBe(200);
  const r = await C.betaReporteController(req("reporte", { texto: "bug", tela: "Home", rota: "/", versao: "beta" }, true));
  expect(r.status).toBe(200);
  C._zerarCacheAdminBeta();
  const r2 = await C.betaReporteController(req("reporte", { texto: "bug", tela: "Home", rota: "/", versao: "beta" }));
  expect(r2.status).toBe(403);
});

test("boas-vindas: sem sessão → 401", async () => {
  sessao = null;
  const r = await C.betaBoasVindasController(req("boas-vindas", {}));
  expect(r.status).toBe(401);
  expect(await r.json()).toEqual({ ok: false, erro: "Entre na sua conta." });
});

test("boas-vindas: grava uma vez e o estado passa a dizer boasVindasVistas: true", async () => {
  kv({ modo: "todos" });
  expect((await (await C.betaEstadoController(req("estado"))).json()).boasVindasVistas).toBe(false);
  let escritas = 0;
  const real = (globalThis as any).__CATALOGO_DB__;
  (globalThis as any).__CATALOGO_DB__ = {
    prepare: (q: string) => {
      if (/^\s*(INSERT|UPDATE|DELETE)/i.test(q)) escritas++;
      return real.prepare(q);
    },
    batch: (st: any[]) => real.batch(st),
  };
  const r = await C.betaBoasVindasController(req("boas-vindas", {}));
  expect(r.status).toBe(200);
  expect(await r.json()).toEqual({ ok: true });
  expect(escritas).toBe(1);
  (globalThis as any).__CATALOGO_DB__ = real;
  expect((await (await C.betaEstadoController(req("estado"))).json()).boasVindasVistas).toBe(true);
});

test("boas-vindas: marcar não muda a versão escolhida", async () => {
  kv({ modo: "todos" });
  await C.betaEscolhaController(req("escolha", { versao: "anterior" }));
  await C.betaBoasVindasController(req("boas-vindas", {}));
  const j = await (await C.betaEstadoController(req("estado"))).json();
  expect(j.versao).toBe("anterior");
  expect(j.boasVindasVistas).toBe(true);
});

test("boas-vindas: impersonando grava no id da sessão (o jogador visto), nunca no do admin", async () => {
  kv({ modo: "todos" });
  // "Vendo como": o app troca o token pelo do jogador; a sessão é a dele.
  sessao = { id: "j2", usuario: "Bia" };
  await C.betaBoasVindasController(req("boas-vindas", {}));
  const linhas = sqlite.query("SELECT jogador_id FROM beta_jogador WHERE boas_vindas_em IS NOT NULL").all();
  expect(linhas.map((l: any) => l.jogador_id)).toEqual(["j2"]);
  sessao = { id: "999", usuario: "Chefe" };
  expect((await (await C.betaEstadoController(req("estado"))).json()).boasVindasVistas).toBe(false);
});

test("boas-vindas: sem banco → 503", async () => {
  (globalThis as any).__CATALOGO_DB__ = undefined;
  expect((await C.betaBoasVindasController(req("boas-vindas", {}))).status).toBe(503);
});
