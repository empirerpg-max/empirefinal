import { test, expect, mock, beforeEach } from "bun:test";
// Sino lido do D1 (fase D, Task 2) — COMPARADOR: com a MESMA aba falsa, o
// caminho antigo (planilha) e o novo (D1) têm de devolver o MESMO JSON, campo
// a campo e na mesma ordem. É o que prova que trocar a fonte de leitura não
// muda nada para o jogador (Global Constraint 2 do plano).
// Uso: bash scripts/rodar-testes-isolados.sh scripts/notificacoes-d1.test.ts
import { instalarFakeD1 } from "./helpers/fakeD1";
const R = new URL("../backend/src/", import.meta.url).pathname;

const SESSOES: Record<string, { id: string; usuario: string }> = {
  "tok-42": { id: "42", usuario: "Ana" },
  "tok-77": { id: "77", usuario: "Bia" },
  "tok-admin": { id: "7", usuario: "Hugo" },
};
mock.module(R + "services/sessionService.ts", () => ({
  verifySessionToken: async (t: string | null) => (t ? SESSOES[t] ?? null : null),
  extractBearerToken: (r: Request) => r.headers.get("authorization")?.replace(/^Bearer /, "") ?? null,
  requestProvesAdminOuFalha: async (r: Request) => r.headers.get("authorization") === "Bearer tok-admin",
  ADMIN_TG_ID: "999",
}));
let linhas: string[][] = [];
let leituras = 0;
let gravacoes: { faixa: string; valor: string[][] }[] = [];
mock.module(R + "services/googleSheetsService.ts", () => ({
  ensureSheetTab: async () => {},
  appendRows: async (_p: string, _aba: string, novas: string[][]) => void linhas.push(...novas),
  normalizeComparison: (s: unknown) =>
    String(s ?? "").trim().normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " "),
  normalizeText: (s: unknown) => String(s ?? "").trim(),
  googleSheetsService: {
    principal: {
      readValues: async (_aba: string, faixa?: string) => {
        leituras++;
        return faixa === "A:A" ? linhas.map((l) => [l[0]]) : linhas;
      },
      readValuesFresh: async (_aba: string, faixa?: string) => {
        leituras++;
        return faixa === "A:A" ? linhas.map((l) => [l[0]]) : linhas;
      },
      updateValues: async (_a: string, faixa: string, valor: string[][]) => void gravacoes.push({ faixa, valor }),
      appendRow: async (_aba: string, valores: string[]) => {
        linhas.push(valores);
        return linhas.length; // a planilha é quem diz a linha
      },
    },
  },
}));
mock.module(R + "controllers/artistasController.ts", () => ({ getOwnerIdForArtist: async () => null }));
mock.module(R + "services/webPushService.ts", () => ({
  enviarPushParaUsuario: async () => {},
  lerPreferencias: async () => ({}),
  gravarPreferencias: async () => ({}),
  adicionarInscricao: async () => {},
  removerInscricao: async () => {},
  temInscricao: async () => false,
  getVapidPublicKey: async () => "",
  pushConfigurado: async () => true,
}));

const C = await import(R + "controllers/notificacoesController.ts");
const DB = await import(R + "services/notificacoesDbService.ts");
const { _zerarCacheAdmin } = await import(R + "services/donoDaRequisicao.ts");

const CAB = ["ID", "Dono", "Autor", "Nome", "Tipo", "Título", "Tópico", "Trecho", "Data", "Lida", "Evento"];
/** Linha da aba como o app grava hoje. */
const lin = (id: string, dono: string, data: string, lida = "FALSE", evento = "comentario_forum") =>
  [id, dono, "9", "Bia Kalli", "musica", "Vidro Quebrado", "T" + id, "comentou: oi", data, lida, evento];

// Aba de propósito difícil: datas fora de ordem, nota retroativa do backfill no
// FIM da aba com data ANTIGA, empate de data (desempate pela posição na aba),
// data vazia (parseDataBR devolve 0), lida e não lida, e dono de outra pessoa.
const ABA_DIFICIL = () => [
  CAB,
  lin("n1", "42", "01/12/2026 10:00"),
  lin("n2", "77", "02/12/2026 10:00"),
  lin("n3", "42", "05/12/2026 09:00", "TRUE"),
  lin("n4", "42", "03/12/2026 08:00"),
  lin("n5", "42", "05/12/2026 09:00"), // empate com n3
  lin("n6", "42", ""), // data vazia
  lin("n7", "42", "05/12/2026 09:00"), // empate com n3 e n5, mais embaixo na aba (desempate: posição DESC)
  lin("n8", "42", "10/11/2026 07:00", "FALSE", "comentario_social"), // retroativa no fim
];

const hdr = (token: string) => ({ "Content-Type": "application/json", authorization: `Bearer ${token}` });
const pedirSino = (token: string, tgId: string) =>
  C.getNotificacoesController(new Request(`http://x/api/notificacoes?tgId=${tgId}`, { headers: hdr(token) }));

let sqlite: ReturnType<typeof instalarFakeD1>;
beforeEach(async () => {
  linhas = ABA_DIFICIL();
  leituras = 0;
  gravacoes = [];
  _zerarCacheAdmin();
  sqlite = instalarFakeD1();
  DB._zerarCacheEstadoParaTeste();
});

/** Carrega a aba falsa no D1 e liga a leitura pelo D1. */
async function migrarELigar() {
  const r = await DB.migrarDaAba(linhas);
  await DB.definirLeituraNoD1(true);
  DB._zerarCacheEstadoParaTeste();
  return r;
}

test("sem D1 ligado, o sino lê a planilha (caminho de hoje, intacto)", async () => {
  const j = await (await pedirSino("tok-42", "42")).json();
  expect(leituras).toBe(1);
  expect(j.data.items.map((i: { id: string }) => i.id)).toEqual(["n7", "n5", "n3", "n4", "n1", "n8", "n6"]);
});

test("COMPARADOR: planilha e D1 devolvem o MESMO JSON, na mesma ordem", async () => {
  const antigo = await (await pedirSino("tok-42", "42")).json();
  await migrarELigar();
  leituras = 0;
  const novo = await (await pedirSino("tok-42", "42")).json();
  expect(novo).toEqual(antigo);
  // E sem tocar na planilha: é esse o ganho.
  expect(leituras).toBe(0);
});

test("COMPARADOR: igual também para o outro dono e para quem não tem nada", async () => {
  const a42 = await (await pedirSino("tok-42", "42")).json();
  const a77 = await (await pedirSino("tok-77", "77")).json();
  const aVazio = await (await pedirSino("tok-admin", "999")).json();
  await migrarELigar();
  expect(await (await pedirSino("tok-42", "42")).json()).toEqual(a42);
  expect(await (await pedirSino("tok-77", "77")).json()).toEqual(a77);
  expect(await (await pedirSino("tok-admin", "999")).json()).toEqual(aVazio);
});

test("não lidas contam só dentro das 50 devolvidas, como hoje", async () => {
  // 60 notificações do mesmo dono, as 10 mais ANTIGAS não lidas e o resto lido.
  linhas = [CAB];
  for (let i = 0; i < 60; i++) {
    const dia = String(i + 1).padStart(2, "0");
    linhas.push(lin(`x${i}`, "42", `${dia}/01/2027 10:00`, i < 10 ? "FALSE" : "TRUE"));
  }
  const antigo = await (await pedirSino("tok-42", "42")).json();
  expect(antigo.data.items).toHaveLength(50);
  expect(antigo.data.unreadCount).toBe(0); // as não lidas são antigas e ficaram fora das 50
  await migrarELigar();
  expect(await (await pedirSino("tok-42", "42")).json()).toEqual(antigo);
});

test("a consulta do sino usa o índice (sem SCAN TABLE)", async () => {
  await migrarELigar();
  const plano = sqlite
    .query("EXPLAIN QUERY PLAN SELECT * FROM notificacao WHERE dono_norm = ? ORDER BY data_ms DESC, linha DESC LIMIT 50")
    .all("42") as { detail: string }[];
  const texto = plano.map((p) => p.detail).join(" | ");
  expect(texto).not.toMatch(/SCAN TABLE notificacao/);
  expect(texto).toMatch(/idx_notificacao_dono/);
});

test("migração confere contagem: total e não lidas iguais nos dois lados", async () => {
  const r = await migrarELigar();
  const naAba = linhas.slice(1).filter((l) => l[0]);
  expect(r.total).toBe(naAba.length);
  expect(r.naoLidas).toBe(naAba.filter((l) => (l[9] || "").trim().toUpperCase() !== "TRUE").length);
  expect(r.conferido).toBe(true);
});

test("marcar-lida com o D1 ligado: grava no D1 e enfileira a célula da aba", async () => {
  await migrarELigar();
  const res = await C.marcarNotificacaoLidaController(
    new Request("http://x/api/notificacoes/marcar-lida", { method: "POST", headers: hdr("tok-42"), body: JSON.stringify({ tgId: "42", id: "n1" }) }),
  );
  expect(res.status).toBe(200);
  expect(leituras).toBe(0);
  // No D1 já está lida...
  const j = await (await pedirSino("tok-42", "42")).json();
  expect(j.data.items.find((i: { id: string }) => i.id === "n1").lida).toBe(true);
  // ...e a planilha recebe a cópia pela fila (linha 2 da aba = J2).
  const fila = sqlite.query("SELECT aba, operacao, intervalo, valores_json FROM fila_backup_planilha").all() as {
    aba: string; operacao: string; intervalo: string; valores_json: string;
  }[];
  expect(fila).toHaveLength(1);
  expect(fila[0].aba).toBe("Notificacoes");
  expect(fila[0].operacao).toBe("update");
  expect(fila[0].intervalo).toBe("J2");
  expect(JSON.parse(fila[0].valores_json)).toEqual([["TRUE"]]);
});

test("marcar-lida de outra pessoa continua 404 com o D1 ligado", async () => {
  await migrarELigar();
  const res = await C.marcarNotificacaoLidaController(
    new Request("http://x/api/notificacoes/marcar-lida", { method: "POST", headers: hdr("tok-42"), body: JSON.stringify({ tgId: "42", id: "n2" }) }),
  );
  expect(res.status).toBe(404);
  expect(sqlite.query("SELECT COUNT(*) c FROM fila_backup_planilha").get()).toEqual({ c: 0 });
});

test("marcar-lidas com o D1 ligado: uma célula na fila por não lida DO DONO", async () => {
  await migrarELigar();
  const res = await C.marcarNotificacoesLidasController(
    new Request("http://x/api/notificacoes/marcar-lidas", { method: "POST", headers: hdr("tok-42"), body: JSON.stringify({ tgId: "42" }) }),
  );
  expect(res.status).toBe(200);
  const fila = sqlite.query("SELECT intervalo FROM fila_backup_planilha ORDER BY id").all() as { intervalo: string }[];
  // Não lidas do 42 na aba: n1 (linha 2), n4 (5), n5 (6), n6 (7), n7 (8), n8 (9). n3 já era lida; n2 é do 77.
  expect(fila.map((f) => f.intervalo)).toEqual(["J2", "J5", "J6", "J7", "J8", "J9"]);
  const j = await (await pedirSino("tok-42", "42")).json();
  expect(j.data.unreadCount).toBe(0);
});

test("jogador comum pedindo o sino de outro: 403, e nada é lido do D1 nem da planilha", async () => {
  await migrarELigar();
  const res = await pedirSino("tok-42", "77");
  expect(res.status).toBe(403);
  expect(leituras).toBe(0);
});

test("D1 ligado mas vazio (ninguém migrou): cai na planilha em vez de mostrar sino vazio", async () => {
  await DB.definirLeituraNoD1(true);
  DB._zerarCacheEstadoParaTeste();
  const j = await (await pedirSino("tok-42", "42")).json();
  expect(leituras).toBe(1);
  expect(j.data.items).toHaveLength(7);
});


// A virada só vale se a notificação NOVA também aparecer no sino. Sem espelhar a
// gravação, tudo o que acontecesse depois da migração sumiria do sino do jogador
// (o pior erro possível aqui: "Nada some", Global Constraint 5).
test("notificação nova aparece no sino lido do D1, com a linha certa da aba", async () => {
  await migrarELigar();
  const ok = await C.registrarNotificacao({
    evento: "comentario_forum", ownerId: "42", autorId: "9", autorNome: "Oruã",
    tipoMedia: "musica", tituloMedia: "Faixa Nova", topicId: "Tnova", comentario: "comentou: top",
  });
  expect(ok).toBe(true);
  leituras = 0;
  const j = await (await pedirSino("tok-42", "42")).json();
  expect(leituras).toBe(0);
  const nova = j.data.items[0];
  expect(nova.tituloMedia).toBe("Faixa Nova");
  // A linha gravada no D1 tem de ser a linha REAL da aba (9 linhas antes + 1 = 10),
  // senão o "marcar como lida" escreveria TRUE na linha errada da planilha.
  const noD1 = sqlite.query("SELECT linha FROM notificacao WHERE topico_id = 'Tnova'").get() as { linha: number };
  expect(noD1.linha).toBe(linhas.length);
});

test("lote (lembretes da TV) também aparece no sino, cada um na sua linha", async () => {
  await migrarELigar();
  const base = { evento: "lembrete_tv" as const, autorId: "9", autorNome: "Empire TV", tipoMedia: "tv", tituloMedia: "Show", topicId: "p1", comentario: "começa agora" };
  expect(await C.registrarNotificacoesEmLote([{ ...base, ownerId: "42" }, { ...base, ownerId: "77" }])).toBe(true);
  leituras = 0;
  const j = await (await pedirSino("tok-42", "42")).json();
  expect(leituras).toBe(0);
  expect(j.data.items[0].tituloMedia).toBe("Show");
  const noD1 = sqlite.query("SELECT linha FROM notificacao WHERE topico_id = 'p1' ORDER BY linha").all() as { linha: number }[];
  expect(noD1.map((x) => x.linha)).toEqual([linhas.length - 1, linhas.length]);
});

test("marcar como lida depois de uma notificação nova acerta a célula da aba", async () => {
  await migrarELigar();
  await C.registrarNotificacao({
    evento: "comentario_forum", ownerId: "42", autorId: "9", autorNome: "Oruã",
    tipoMedia: "musica", tituloMedia: "Faixa Nova", topicId: "Tnova", comentario: "comentou: top",
  });
  const j = await (await pedirSino("tok-42", "42")).json();
  const id = j.data.items[0].id;
  sqlite.query("DELETE FROM fila_backup_planilha").run();
  const res = await C.marcarNotificacaoLidaController(
    new Request("http://x/api/notificacoes/marcar-lida", { method: "POST", headers: hdr("tok-42"), body: JSON.stringify({ tgId: "42", id }) }),
  );
  expect(res.status).toBe(200);
  const fila = sqlite.query("SELECT intervalo FROM fila_backup_planilha").all() as { intervalo: string }[];
  expect(fila.map((f) => f.intervalo)).toEqual([`J${linhas.length}`]);
});

// ---------------- a rota de admin que faz a virada (Step 3) ----------------
// Rota nova que mexe no sino de todo mundo: "quem pode chamar isto?" é pergunta
// obrigatória (Global Constraint 9 do plano).
const A = await import(R + "controllers/adminMigrarNotificacoesD1Controller.ts");
const chamarAdmin = (acao: string) =>
  A.adminMigrarNotificacoesD1Controller(new Request(`http://x/api/admin/notificacoes-d1/${acao}`, { method: "POST" }), acao);

test("admin: migrar carrega a aba e confere; ligar vira a leitura", async () => {
  const mig = await (await chamarAdmin("migrar")).json();
  expect(mig.success).toBe(true);
  expect(mig.data.total).toBe(8);
  expect(mig.data.conferido).toBe(true);
  const lig = await (await chamarAdmin("ligar")).json();
  expect(lig.success).toBe(true);
  DB._zerarCacheEstadoParaTeste();
  leituras = 0;
  await pedirSino("tok-42", "42");
  expect(leituras).toBe(0); // já lê do D1
});

test("admin: ligar RECUSA se a aba e o D1 tiverem contagens diferentes", async () => {
  await chamarAdmin("migrar");
  linhas.push(lin("n9", "42", "11/12/2026 10:00")); // linha nova só na aba
  const res = await chamarAdmin("ligar");
  expect(res.status).toBe(409);
  expect((await res.json()).success).toBe(false);
  DB._zerarCacheEstadoParaTeste();
  leituras = 0;
  await pedirSino("tok-42", "42");
  expect(leituras).toBe(1); // continuou na planilha
});

test("admin: desligar volta a leitura para a planilha, sem perder nada", async () => {
  await migrarELigar();
  await chamarAdmin("desligar");
  DB._zerarCacheEstadoParaTeste();
  const j = await (await pedirSino("tok-42", "42")).json();
  expect(leituras).toBe(1);
  expect(j.data.items).toHaveLength(7);
});

test("admin: migrar duas vezes não duplica (upsert por id)", async () => {
  await chamarAdmin("migrar");
  const segunda = await (await chamarAdmin("migrar")).json();
  expect(segunda.data.totalNoD1).toBe(8);
  expect(sqlite.query("SELECT COUNT(*) c FROM notificacao").get()).toEqual({ c: 8 });
});
