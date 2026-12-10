// Quanto custa abrir um tópico do Fórum, em leituras da planilha.
//
// POR QUE EXISTE (09/12, dono: "é urgente resolver essa leitura e lentidão"): o pior caso era o mais comum num
// lançamento novo — tópico SEM comentário. O caminho rápido do D1 exigia 1+ comentário lá, então um tópico vazio caía
// no caminho da planilha E ainda fazia o app pedir a reserva (/api/forum/comments), que lia as TRÊS abas de
// comentários inteiras pra devolver uma lista vazia. Quatro leituras de aba inteira pra mostrar "nenhum comentário".
//
// Roda em processo, com o Google e o D1 falsos (mesmo jeito de scripts/forum-topico-album.test.ts).
// Uso: scripts/rodar-testes-isolados.sh scripts/forum-topico-custo.test.ts
import { describe, expect, it, beforeEach, mock } from "bun:test";

const R = new URL("../backend/src/", import.meta.url).pathname;
const ID_TOPICO = "musica_1794000000000_abc";
const CODIGO = "EMP001";

mock.module(R + "google/service-account.ts", () => ({
  getGoogleAccessToken: async () => "tok",
  getDriveOAuthAccessToken: async () => "tok",
  readRuntimeEnv: () => "",
}));
mock.module(R + "services/logSistemaService.ts", () => ({
  registrarLogSistema: async () => {},
  traduzirErroEscrita: () => ({ causaProvavel: "", comoResolver: "" }),
}));

/** Abas lidas no Google neste cenário (o que se quer medir). */
let lidas: string[] = [];

const CAB_COMENTARIOS = ["ID do tópico", "ID do jogador", "Jogador", "Comentário", "E", "Data", "Pai"];
const ABAS: Record<string, string[][]> = {
  Comentarios_Musicas: [CAB_COMENTARIOS, ["outro_topico", "111", "Ana", "num tópico qualquer", "", "01/12/2026", ""]],
  Comentarios_MV: [CAB_COMENTARIOS],
  Comentarios_Albuns: [CAB_COMENTARIOS],
  Musicas: [["Nome da música", "ACT Principal", "ID do tópico", "Código único"], ["Teste - Faixa", "Teste", ID_TOPICO, CODIGO]],
};
const linhasDa = (aba: string): string[][] => ABAS[aba] ?? [["col1", "col2"]];
function alvoDaUrl(url: string): string {
  const m = /spreadsheets\/[^/]+\/values\/([^?:]+)/.exec(url);
  if (m) return decodeURIComponent(m[1]).replace(/'/g, "");
  try { return new URL(url).searchParams.get("sheet") ?? ""; } catch { return ""; }
}
const abaDaUrl = (url: string) => alvoDaUrl(url).split("!")[0];
const json = (corpo: unknown) => new Response(JSON.stringify(corpo), { status: 200, headers: { "Content-Type": "application/json" } });

/** Quando > 0, toda leitura do Google demora isto (simula a planilha lenta/instável). */
let travarGoogleMs = 0;
const esperar = (ms: number) =>
  new Promise<void>((ok) => {
    const t = setTimeout(ok, ms);
    (t as unknown as { unref?: () => void }).unref?.();
  });

(globalThis as Record<string, unknown>).fetch = async (entrada: unknown, init?: RequestInit) => {
  const url = typeof entrada === "string" ? entrada : String((entrada as Request)?.url ?? entrada);
  if (!/googleapis\.com|docs\.google\.com/.test(url)) return json({});
  const aba = abaDaUrl(url);
  if ((init?.method ?? "GET").toUpperCase() === "GET") {
    lidas.push(alvoDaUrl(url) || aba);
    if (travarGoogleMs > 0) await esperar(travarGoogleMs);
  }
  if (url.includes("/gviz/tq")) {
    const csv = linhasDa(aba).map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
    return new Response(csv, { status: 200, headers: { "Content-Type": "text/csv" } });
  }
  if (url.includes(":batchGet")) return json({ valueRanges: [{ values: linhasDa(aba) }] });
  if ((init?.method ?? "GET").toUpperCase() === "GET") return json({ values: linhasDa(aba) });
  return json({ updates: { updatedRows: 1 }, replies: [] });
};

/** Quantas idas e voltas ao D1 a abertura fez (cada `all()` e cada `batch()` é UMA ida). */
let idasAoD1 = 0;
/** Quando true, o D1 não acha a música: a abertura cai no caminho degradado (planilha). */
let semMusicaNoD1 = false;

/** Borda falsa (Cache API): guarda o que o controller mandar guardar. */
const bordaFalsa = new Map<string, unknown>();
(globalThis as Record<string, unknown>).caches = {
  default: {
    match: async () => undefined,
    put: async (req: Request) => void bordaFalsa.set(req.url, true),
    delete: async (req: Request) => bordaFalsa.delete(req.url),
  },
};

/** Quantos comentários o D1 diz ter na tabela de música (o cenário escolhe). */
let comentariosNoD1 = 1;
const LINHA_MUSICA = {
  chave: `${CODIGO}|1`, codigo_unico: CODIGO, id_topico: ID_TOPICO, titulo: "Faixa", artista: "Teste",
  capa_url: "https://drive/capa.jpg", audio_url: "https://drive/audio.mp3", data_lancamento: "10/11/2026",
};
/** Linhas do espelho da aba (abas_espelho) que o D1 falso devolve: cabeçalho + o comentário do tópico, na linha 5. */
let espelhoDaAba: { linha: number; celulas_json: string }[] = [];
function d1Falso() {
  const resposta = (sql: string) => {
    if (/FROM abas_espelho/i.test(sql)) return espelhoDaAba;
    if (/FROM musicas WHERE id_topico/i.test(sql)) return semMusicaNoD1 ? [] : [LINHA_MUSICA];
    if (/count\(\*\).*comentarios_musicas.*coalesce/is.test(sql)) return [{ n: 0 }];
    if (/count\(\*\).*FROM comentarios_musicas/is.test(sql)) return [{ n: comentariosNoD1 }];
    if (/FROM comentarios_musicas WHERE id_topico/i.test(sql)) return [];
    return [];
  };
  // `__sql` existe só aqui: o batch do D1 de verdade devolve UM resultado por consulta, na ordem — o duplo tem de
  // fazer o mesmo, senão o teste aprovaria um caminho que em produção volta vazio.
  const stmt = (sql: string): unknown => ({
    __sql: sql,
    bind: () => stmt(sql),
    run: async () => ({ results: [], success: true, meta: { changes: 0 } }),
    all: async () => {
      idasAoD1 += 1;
      return { results: resposta(sql), success: true, meta: { rows_read: 1 } };
    },
    first: async () => resposta(sql)[0] ?? null,
    raw: async () => [],
  });
  return {
    prepare: (sql: string) => stmt(sql),
    batch: async (consultas: unknown[]) => {
      idasAoD1 += 1; // o batch do D1 é UMA ida, por mais consultas que leve
      return consultas.map((c) => ({ results: resposta(String((c as { __sql?: string }).__sql ?? "")), success: true }));
    },
    exec: async () => ({ count: 0, duration: 0 }),
  };
}
(globalThis as Record<string, unknown>).__CATALOGO_DB__ = d1Falso();
/** KV em memória: a marca "o espelho desta aba está em dia" agora mora aqui (não é mais lida do Google). */
const kvFalso = new Map<string, string>();
(globalThis as Record<string, unknown>).__FLAGS_KV__ = {
  get: async (k: string) => kvFalso.get(k) ?? null,
  put: async (k: string, v: string) => void kvFalso.set(k, v),
  delete: async (k: string) => void kvFalso.delete(k),
};

const { getEmpirePlayForumTopicController } = await import(R + "controllers/empirePlayController.ts");
const { getCommentsController, invalidarCacheComentariosForum } = await import(R + "controllers/forumController.ts");
const { invalidarNoKv } = await import(R + "services/cacheKv.ts");
const { __zerarCacheDeLeituraParaTeste } = await import(R + "services/googleSheetsService.ts");
const { chaveEspelho } = await import(R + "services/espelhoComentariosCompleto.ts");

const abasDeComentarioLidas = () => lidas.filter((a) => a.startsWith("Comentarios_"));
const mostrar = () => JSON.stringify(lidas);

async function abrirTopico() {
  lidas = [];
  const res = await getEmpirePlayForumTopicController(
    new Request(`https://x/api/empire-play/forum/musicas/${ID_TOPICO}`),
    { tipo: "musicas", topicId: ID_TOPICO },
  );
  return { res, corpo: (await res.json()) as any };
}

beforeEach(async () => {
  lidas = [];
  travarGoogleMs = 0;
  idasAoD1 = 0;
  semMusicaNoD1 = false;
  bordaFalsa.clear();
  kvFalso.clear();
  invalidarCacheComentariosForum();
  __zerarCacheDeLeituraParaTeste();
  // O "espelho está em dia?" fica guardado 10 min (KV + isolate): cada cenário precisa decidir de novo.
  await invalidarNoKv(chaveEspelho("musica"));
});

/** A marca que a conferência de hora em hora deixa no KV quando o espelho da aba está em dia. */
const marcarEspelhoEmDia = () => kvFalso.set(chaveEspelho("musica"), "sim");

describe("tópico de música SEM comentário nenhum (lançamento novo)", () => {
  it("com o espelho em dia, responde do D1 SEM LER NADA da planilha", async () => {
    marcarEspelhoEmDia();
    const { res, corpo } = await abrirTopico();
    expect(res.status).toBe(200);
    expect(corpo.data.comments).toEqual([]);
    // Zero leitura do Google: até a contagem do espelho saiu do caminho do pedido (vira marca no KV, escrita pela
    // conferência de hora em hora em src/server.ts).
    expect(lidas).toEqual([]);
  });

  it("marca a resposta como completa (`fonte: d1`), pra o app não pedir a reserva", async () => {
    marcarEspelhoEmDia();
    const { corpo } = await abrirTopico();
    expect(corpo.data.fonte).toBe("d1");
  });

  it("sem a marca do espelho: a MÚSICA vem do mesmo jeito (do D1), só sem se dizer completa", async () => {
    const { corpo } = await abrirTopico();
    // Isto é o coração da correção de 09/12 (relato do dono: "tá faltando letra, áudio... comentários", num
    // lançamento do dia). ANTES, não passar na prova do espelho derrubava o tópico INTEIRO no caminho da planilha —
    // 5 abas INTEIRAS (Comentarios_Musicas A:H e, legadas, Comentarios, Comentarios_EmpirePlay, Topicos_EmpirePlay e
    // Usuários, todas A:ZZ) — que estourava o tempo limite e deixava a tela só com a prévia da lista.
    expect(corpo.data.media.title).toBeTruthy();
    expect(corpo.data.media.audioUrl).toBe("https://drive/audio.mp3");
    // Sem a marca: o app vai pedir a lista na reserva, que lê UMA aba (a do tipo), com cache de 15 s.
    expect(corpo?.data?.fonte).toBeUndefined();
    // E, mesmo sem a marca, abrir o tópico não lê UMA LINHA do Google: a música é toda D1.
    expect(lidas).toEqual([]);
  });
});

describe("tópico com comentário: UM pedido só, direto do espelho", () => {
  // Fase 3 (10/12). O caminho rápido lia os comentários da tabela antiga `comentarios_musicas`, que só recebeu
  // comentários NOVOS desde 10/2026 — nunca edição nem exclusão. Por isso ela jamais bate com a planilha e a
  // resposta nunca podia se dizer completa: todo tópico custava um SEGUNDO pedido (a reserva). Agora o espelho da
  // aba (abas_espelho) é cópia fiel, linha a linha, ressincronizada a cada escrita — então ele serve a lista
  // inteira de uma vez, com o id da linha da planilha (reagir e editar continuam funcionando).
  const COMENTARIO = ["ID do tópico", "111", "Ana", "que música", "", "01/12/2026 10:00", ""];

  it("devolve o comentário do espelho e se diz completa, sem tocar no Google", async () => {
    marcarEspelhoEmDia();
    espelhoDaAba = [
      { linha: 1, celulas_json: JSON.stringify(CAB_COMENTARIOS) },
      { linha: 5, celulas_json: JSON.stringify([ID_TOPICO, ...COMENTARIO.slice(1)]) },
    ];
    const { corpo } = await abrirTopico();
    expect(corpo.data.comments.map((c: any) => [c.id, c.comentario])).toEqual([["musica_4", "que música"]]);
    expect(corpo.data.fonte).toBe("d1");
    expect(lidas).toEqual([]);
    espelhoDaAba = [];
  });

  it("sem a marca do espelho, não usa o espelho (nem se diz completa)", async () => {
    espelhoDaAba = [
      { linha: 1, celulas_json: JSON.stringify(CAB_COMENTARIOS) },
      { linha: 5, celulas_json: JSON.stringify([ID_TOPICO, ...COMENTARIO.slice(1)]) },
    ];
    const { corpo } = await abrirTopico();
    expect(corpo?.data?.fonte).toBeUndefined();
    espelhoDaAba = [];
  });
});

describe("idas ao D1 e o que pode ficar guardado na borda", () => {
  // CAUSA DO "ÀS VEZES SIM, ÀS VEZES NÃO" (dono, 10/12: "a música TIED TO THE DEVIL retornou como sem áudio e
  // atualizei e retornou com"): a borda guardava QUALQUER resposta 200 — inclusive a do caminho degradado, que sai
  // sem áudio nem letra. Uma montagem ruim virava a resposta de todo mundo naquele datacenter pela janela inteira.
  const COM_COMENTARIO = [
    { linha: 1, celulas_json: JSON.stringify(CAB_COMENTARIOS) },
    { linha: 5, celulas_json: JSON.stringify([ID_TOPICO, "111", "Ana", "oi", "", "01/12/2026 10:00", ""]) },
  ];

  it("abrir o tópico é UMA ida e volta ao D1, não seis", async () => {
    marcarEspelhoEmDia();
    espelhoDaAba = COM_COMENTARIO;
    await abrirTopico();
    expect(idasAoD1).toBe(1);
    espelhoDaAba = [];
  });

  it("a resposta inteira (do D1) fica guardada na borda", async () => {
    marcarEspelhoEmDia();
    espelhoDaAba = COM_COMENTARIO;
    await abrirTopico();
    expect(bordaFalsa.size).toBe(1);
    espelhoDaAba = [];
  });

  it("sem a música no D1, a abertura não guarda nada na borda", async () => {
    // A regra em si (só resposta marcada como inteira entra) é provada em scripts/borda-topico.test.ts, com
    // mutação. Aqui só se confere que o caminho degradado não deixa rastro na borda.
    semMusicaNoD1 = true;
    await abrirTopico();
    expect(bordaFalsa.size).toBe(0);
  });
});

describe("planilha lenta não pode segurar a abertura do tópico", () => {
  // CAUSA RAIZ (dono, 09/12 19:31, lançamento do dia sem comentário: "continua sem audiooooo... e quando carregou,
  // demorou"). A MÚSICA mora toda no D1 (título, capa, áudio, letra) — nada nela depende do Google. Mas o caminho
  // rápido esperava, SEM PRAZO, uma leitura da planilha (a contagem do espelho, Comentarios_Musicas!A:A) só pra
  // decidir se podia marcar a lista de comentários como completa. Enfeite segurando o essencial: Google lento =
  // tópico inteiro estourava o tempo limite do app e a tela ficava só com a prévia ("Sem áudio no catálogo").
  //
  // A regra que este teste crava: a resposta do tópico NUNCA espera o Google. Ela sai com a música na mão; o que
  // não deu tempo de conferir simplesmente não é afirmado (sem `fonte`, e o app pede a lista na reserva).
  const LIMITE_MS = 2500;

  it("responde com a música mesmo com a planilha travada", async () => {
    comentariosNoD1 = 1;
    travarGoogleMs = 20000;
    const comecou = Date.now();
    const { res, corpo } = await abrirTopico();
    const levou = Date.now() - comecou;
    expect(res.status).toBe(200);
    expect(corpo.data.media.audioUrl).toBe("https://drive/audio.mp3");
    expect(corpo.data.media.title).toBeTruthy();
    expect(levou).toBeLessThan(LIMITE_MS);
  });

  it("não afirma que a lista está completa quando não deu pra conferir", async () => {
    comentariosNoD1 = 1;
    travarGoogleMs = 20000;
    const { corpo } = await abrirTopico();
    expect(corpo?.data?.fonte).toBeUndefined();
  });
});

describe("reserva /api/forum/comments", () => {
  it("sabendo o tipo, lê só a aba daquele tipo (antes lia as três)", async () => {
    lidas = [];
    const res = await getCommentsController(
      new Request(`https://x/api/forum/comments?idTopico=${ID_TOPICO}&tipoMedia=musica`),
    );
    expect(res.status).toBe(200);
    expect(abasDeComentarioLidas()).toEqual(["Comentarios_Musicas!A:G"]);
  });

  it("sem o tipo, continua lendo as três (quem chama antigo não quebra)", async () => {
    lidas = [];
    await getCommentsController(new Request(`https://x/api/forum/comments?idTopico=${ID_TOPICO}`));
    expect(abasDeComentarioLidas().sort()).toEqual(["Comentarios_Albuns!A:G", "Comentarios_MV!A:G", "Comentarios_Musicas!A:G"]);
  });
});

describe("reserva servida pelo espelho da aba no D1", () => {
  it("devolve os comentários do tópico sem tocar no Google, com o id da linha da planilha", async () => {
    // Cabeçalho na linha 1 e um comentário na linha 5 da aba: o id tem de ser "musica_4" (o mesmo que a leitura da
    // planilha daria), senão reagir e editar passam a mirar a linha errada.
    marcarEspelhoEmDia();
    espelhoDaAba = [
      { linha: 1, celulas_json: JSON.stringify(CAB_COMENTARIOS) },
      { linha: 5, celulas_json: JSON.stringify([ID_TOPICO, "111", "Ana", "comentário de verdade", "", "01/12/2026 10:00", ""]) },
    ];
    lidas = [];
    const res = await getCommentsController(
      new Request(`https://x/api/forum/comments?idTopico=${ID_TOPICO}&tipoMedia=musica`),
    );
    const corpo = (await res.json()) as any;
    expect(corpo.success).toBe(true);
    expect(corpo.data.map((c: any) => [c.id, c.comentario])).toEqual([["musica_4", "comentário de verdade"]]);
    expect(abasDeComentarioLidas()).toEqual([]);
    espelhoDaAba = [];
  });
});
