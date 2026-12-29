// Fila do Wrapped 2026 no servidor (pedido do dono, 23/12/2026). O que estes
// testes travam, além do caminho feliz:
//  - o prazo (29/12, 10:00 de Brasília) recusa o ENVIO e não grava nada;
//  - NADA é cadastrado enquanto o vídeo está guardado — nem catálogo, nem
//    prestígio, nem ponto, nem bônus. Só o clique do Admin cadastra;
//  - publicar/descartar duas vezes o mesmo id não cadastra duas vezes;
//  - o título sempre sai com o prefixo do artista (caso "thorns"/"Troublemaker").
//
// Uso: scripts/rodar-testes-isolados.sh scripts/wrapped-2026-servidor.test.ts
import { test, expect, beforeEach, mock } from "bun:test";
import { readFileSync } from "node:fs";

const R = new URL("../backend/src/", import.meta.url).pathname;

mock.module(R + "google/service-account.ts", () => ({
  getGoogleAccessToken: async () => "tok",
  getDriveOAuthAccessToken: async () => "tok",
  readRuntimeEnv: () => "",
}));
mock.module(R + "services/logSistemaService.ts", () => ({
  registrarLogSistema: async () => {},
  traduzirErroEscrita: () => ({ causaProvavel: "", comoResolver: "" }),
}));

const Greal = await import(R + "services/googleSheetsService.ts");

const ABA = "VIDEOS_PENDENTES_WRAPPED_2026";
let planilha: string[][] = [];
let admin = true;
let agora = Date.parse("2026-12-24T10:00:00-03:00");
let chamadas: any[] = [];
let escritaFalha: RegExp | null = null;
let demoraDoCatalogo = 0;

function faixaParaIndices(faixa: string): number | null {
  const m = /^A(\d+):H\d+$/.exec(faixa);
  return m ? Number(m[1]) - 1 : null;
}

mock.module(R + "services/googleSheetsService.ts", () => ({
  ...Greal,
  googleSheetsService: {
    ...Greal.googleSheetsService,
    principal: {
      ...Greal.googleSheetsService.principal,
      readValues: async (aba: string, faixa: string) => {
        if (aba !== ABA) return [];
        if (/^A2:A/.test(faixa)) return planilha.slice(1).map((l) => [l[0]]);
        if (/^A1:H1$/.test(faixa)) return planilha[0] ? [planilha[0]] : [];
        return planilha.slice(1);
      },
      readValuesFresh: async (aba: string, faixa: string) => {
        if (aba !== ABA) return [];
        if (/^A2:A/.test(faixa)) return planilha.slice(1).map((l) => [l[0]]);
        if (/^A1:H1$/.test(faixa)) return planilha[0] ? [planilha[0]] : [];
        return planilha.slice(1);
      },
      updateValues: async (aba: string, faixa: string, valores: string[][]) => {
        if (aba !== ABA) return true;
        // `updateValues` do projeto tenta 3x e devolve `false` SEM lançar (causa
        // raiz do DERBY). `escritaFalha` liga esse caso pra uma faixa.
        if (escritaFalha && escritaFalha.test(faixa)) return false;
        if (faixa === "A1:H1") {
          planilha[0] = valores[0];
          return true;
        }
        const i = faixaParaIndices(faixa);
        if (i !== null) {
          while (planilha.length <= i) planilha.push(["", "", "", "", "", "", "", ""]);
          planilha[i] = valores[0];
        }
        return true;
      },
    },
  },
  ensureSheetTab: async () => {},
}));
// A trava fingida SERIALIZA por chave, como a de verdade (que é um lock no D1).
// Uma que só chama a função não prova nada sobre clique duplo.
const filaDaTrava = new Map<string, Promise<unknown>>();
let lancados = new Set<string>();
mock.module(R + "services/writeLockService.ts", () => ({
  withWriteLock: async (chave: string, fn: () => Promise<unknown>) => {
    const anterior = filaDaTrava.get(chave) ?? Promise.resolve();
    const minha = anterior.catch(() => {}).then(fn);
    filaDaTrava.set(chave, minha.catch(() => {}));
    return minha;
  },
  jaFoiLancadaDeVerdade: async (id: string) => lancados.has(id),
  marcarLancadaDeVerdade: async (id: string) => {
    lancados.add(id);
  },
}));
mock.module(R + "services/sessionService.ts", () => ({
  requestProvesAdmin: async () => admin,
  ADMIN_TG_ID: "1",
  extractBearerToken: () => "tok",
  verifySessionToken: async () => ({ id: "1" }),
}));
mock.module(R + "controllers/gestaoController.ts", () => ({
  criarVideoNoCatalogo: async (payload: any) => {
    chamadas.push(payload);
    if (demoraDoCatalogo) await new Promise((r) => setTimeout(r, demoraDoCatalogo));
    return {
      success: true,
      data: { titulo: payload.tituloVideo, artistaResponsavel: payload.artistaResponsavel, mensagem: "ok" },
    };
  },
}));

const C = await import(R + "controllers/gestaoWrapped2026Controller.ts");
const fonteCrua = readFileSync("backend/src/controllers/gestaoWrapped2026Controller.ts", "utf8");
/**
 * As duas catracas abaixo olham CÓDIGO, não prosa: os comentários deste
 * controller citam de propósito "criarVideoNoCatalogo" e "Drive" pra explicar a
 * regra, e um grep no arquivo inteiro acusaria o próprio comentário.
 */
const semComentarios = (s: string): string =>
  s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const fonte = semComentarios(fonteCrua);

const FIM = Date.parse("2026-12-29T10:00:00-03:00");

function pedido(corpo: unknown): Request {
  return new Request("https://x/api", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer tok" },
    body: JSON.stringify(corpo),
  });
}

async function criarPendente(o: {
  titulo?: string;
  artista?: string;
  categoria?: string;
  jogador?: string;
  musicasVinculadas?: string[];
} = {}) {
  return C.criarVideoPendenteWrapped2026Controller(
    pedido({
      tituloVideo: o.titulo ?? "Ao Vivo",
      artistaResponsavel: o.artista ?? "Clara Kant",
      categoriaVideo: o.categoria ?? "Performance",
      nomeJogador: o.jogador ?? "Junior",
      musicasVinculadas: o.musicasVinculadas ?? ["Clara Kant - thorns"],
      mediaUrl: "https://drive.google.com/file/d/1/view",
      capaUrl: "",
    }),
    agora,
  );
}

const listar = () => C.getWrapped2026PendentesController(new Request("https://x/api"));
const publicar = (id: string, musicas?: string[]) =>
  C.publicarVideoWrapped2026Controller(pedido({ id, musicasVinculadas: musicas ?? [] }));
const descartar = (id: string) => C.descartarVideoWrapped2026Controller(pedido({ id }));

beforeEach(() => {
  planilha = [["ID", "JogadorId", "JogadorNome", "Artista", "Categoria", "Titulo", "CriadoEmISO", "PayloadJson"]];
  admin = true;
  agora = Date.parse("2026-12-24T10:00:00-03:00");
  chamadas = [];
  escritaFalha = null;
  demoraDoCatalogo = 0;
  lancados = new Set<string>();
  filaDaTrava.clear();
});

test("fora da janela o envio é recusado e nada é gravado", async () => {
  agora = FIM;
  const r = await criarPendente();
  expect(r.status).toBe(403);
  expect((await r.json()).error).toContain("10:00");
  expect(planilha).toHaveLength(1);
});

test("dentro da janela grava uma linha, com o prefixo do artista no título", async () => {
  agora = FIM - 60_000;
  const r = await criarPendente({ titulo: "Ao Vivo", artista: "Clara Kant" });
  expect(r.status).toBe(200);
  expect(planilha[1][5]).toBe("Clara Kant - Ao Vivo");
  expect(planilha[1][0]).toMatch(/^WRAPPED26-[0-9a-f]{8}$/);
});

test('título com " - " que não é o artista ainda recebe o prefixo', async () => {
  await criarPendente({ titulo: "Song - Ao Vivo", artista: "Clara Kant" });
  expect(planilha[1][5]).toBe("Clara Kant - Song - Ao Vivo");
});

test("título que já começa com o artista não duplica o prefixo", async () => {
  await criarPendente({ titulo: "Clara Kant - Ao Vivo", artista: "Clara Kant" });
  expect(planilha[1][5]).toBe("Clara Kant - Ao Vivo");
});

test("categoria diferente de Performance é recusada", async () => {
  const r = await criarPendente({ categoria: "Music Video" });
  expect(r.status).toBe(400);
  expect(planilha).toHaveLength(1);
});

test("música vinculada é opcional na fila", async () => {
  const r = await criarPendente({ musicasVinculadas: [] });
  expect(r.status).toBe(200);
});

test("dois envios seguidos ocupam linhas diferentes", async () => {
  await criarPendente({ titulo: "Um" });
  await criarPendente({ titulo: "Dois" });
  expect(planilha).toHaveLength(3);
  expect(planilha[1][5]).toBe("Clara Kant - Um");
  expect(planilha[2][5]).toBe("Clara Kant - Dois");
});

test("o envio calcula a linha livre dentro da trava de escrita", () => {
  expect(fonte).toContain('withWriteLock(`linha-livre:${SHEET}`');
});

test("NADA é cadastrado antes da publicação", () => {
  const envio = fonte.slice(
    fonte.indexOf("export async function criarVideoPendenteWrapped2026Controller"),
    fonte.indexOf("export async function getWrapped2026PendentesController"),
  );
  expect(envio.length).toBeGreaterThan(200);
  for (const proibido of ["criarVideoNoCatalogo", "somarPrestigio", "marcarVideoclipeNaPontos", "upsertMidiaD1", '"Music Videos"']) {
    expect(envio).not.toContain(proibido);
  }
});

test("listar, publicar e descartar exigem admin", async () => {
  admin = false;
  expect((await listar()).status).toBe(403);
  expect((await publicar("x")).status).toBe(403);
  expect((await descartar("x")).status).toBe(403);
});

test("listar devolve o pendente com o arquivo e as músicas", async () => {
  await criarPendente();
  const dados = (await (await listar()).json()).data;
  expect(dados).toHaveLength(1);
  expect(dados[0].titulo).toBe("Clara Kant - Ao Vivo");
  expect(dados[0].jogadorNome).toBe("Junior");
  expect(dados[0].mediaUrl).toContain("drive.google.com");
  expect(dados[0].musicasVinculadas).toEqual(["Clara Kant - thorns"]);
});

test("publicar chama criarVideoNoCatalogo com o payload guardado e limpa a linha", async () => {
  await criarPendente({ jogador: "Junior", artista: "Clara Kant" });
  const r = await publicar(planilha[1][0]);
  expect(r.status).toBe(200);
  expect(chamadas[0].nomeJogador).toBe("Junior");
  expect(chamadas[0].tituloVideo).toBe("Clara Kant - Ao Vivo");
  expect(planilha[1].every((c) => c === "")).toBe(true);
});

test("publicar o mesmo id duas vezes não cadastra de novo", async () => {
  await criarPendente();
  const id = planilha[1][0];
  await publicar(id);
  // 404 ("não encontrado") ou 409 ("já foi publicado"): o que não pode é cadastrar de novo.
  expect([404, 409]).toContain((await publicar(id)).status);
  expect(chamadas).toHaveLength(1);
});

test("publicar fora da janela ainda funciona (o prazo fecha só a entrada)", async () => {
  await criarPendente();
  agora = FIM + 86_400_000;
  expect((await publicar(planilha[1][0])).status).toBe(200);
});

test("o Admin só preenche a música quando o jogador não escolheu nenhuma", async () => {
  await criarPendente({ musicasVinculadas: ["Clara Kant - thorns"] });
  await publicar(planilha[1][0], ["Outra - Música"]);
  expect(chamadas[0].musicasVinculadas).toEqual(["Clara Kant - thorns"]);
});

test("sem música do jogador, a escolha do Admin entra", async () => {
  await criarPendente({ musicasVinculadas: [] });
  await publicar(planilha[1][0], ["Outra - Música"]);
  expect(chamadas[0].musicasVinculadas).toEqual(["Outra - Música"]);
});

test("descartar limpa a linha sem cadastrar nada", async () => {
  await criarPendente();
  const id = planilha[1][0];
  const r = await descartar(id);
  expect(r.status).toBe(200);
  expect(chamadas).toHaveLength(0);
  expect(planilha[1].every((c) => c === "")).toBe(true);
  expect((await descartar(id)).status).toBe(404);
});

test("descartar não encosta no arquivo do Drive", () => {
  // Descartar só tira da fila: nenhuma chamada de rede, nenhum serviço de Drive,
  // nenhum DELETE. O arquivo do jogador não é destruído por um clique de admin.
  expect(fonte).not.toMatch(/googleDriveService|descartarVideoEnviado|"DELETE"|fetch\(/);
});

test("as quatro rotas estão registradas na api", () => {
  const api = readFileSync("backend/src/routes/api.ts", "utf8");
  // Duas listas diferentes: `supportedPaths` (o que a api reconhece; rota fora
  // dela vira 404 antes de chegar ao ramo) e o ramo `else if` que a atende.
  const inicio = api.indexOf("const supportedPaths = new Set([");
  const reconhecidas = api.slice(inicio, api.indexOf("]);", inicio));
  const ramos = api.slice(api.indexOf("]);", inicio));
  for (const rota of [
    "/api/gestao/video-wrapped-2026-pendente",
    "/api/gestao/admin/wrapped-2026-pendentes",
    "/api/gestao/admin/wrapped-2026-publicar",
    "/api/gestao/admin/wrapped-2026-descartar",
  ]) {
    expect(reconhecidas, `${rota} fora de supportedPaths`).toContain(`"${rota}"`);
    expect(ramos, `${rota} sem ramo que a atenda`).toContain(`url.pathname === "${rota}"`);
  }
});

// --- Revisão de 23/12: os dois buracos que o revisor provou ---

test("dois cliques ao MESMO tempo no publicar cadastram uma vez só", async () => {
  // O caso real: o dono com duas abas abertas, ou um clique repetido porque o
  // primeiro pareceu travado. Sem trava, os dois passam pelo 404 e o vídeo entra
  // duas vezes no catálogo — com prestígio dobrado pro jogador.
  await criarPendente();
  const id = (await (await listar()).json()).data[0].id;
  demoraDoCatalogo = 50; // o de verdade leva segundos (várias chamadas ao Sheets)

  const [a, b] = await Promise.all([publicar(id), publicar(id)]);

  expect(chamadas).toHaveLength(1);
  // Um publica; o outro é recusado (não encontrado, ou já publicado).
  const [ok, recusado] = [a.status, b.status].sort();
  expect(ok).toBe(200);
  expect([404, 409]).toContain(recusado);
});

test("se a fila não limpar, o vídeo NÃO é cadastrado de novo numa segunda tentativa", async () => {
  // `updateValues` tenta 3x e devolve `false` sem lançar (causa raiz do DERBY:
  // 64 cópias do mesmo álbum). Se o resultado é ignorado, o card continua na
  // fila, o dono clica de novo e o vídeo nasce duas vezes.
  await criarPendente();
  const id = (await (await listar()).json()).data[0].id;
  escritaFalha = /^A2:H2$/;

  const primeira = await publicar(id);
  const corpo1 = await primeira.json();
  expect(chamadas).toHaveLength(1);
  // A primeira não pode dizer "publicado com sucesso" e calar que a fila não limpou.
  expect(JSON.stringify(corpo1)).toMatch(/fila|continua|limp/i);

  const segunda = await publicar(id);
  expect(chamadas).toHaveLength(1); // o ponto todo: nunca uma segunda vez
  expect(JSON.stringify(await segunda.json())).toMatch(/já foi publicado|ja foi publicado/i);
});

test("descartar que não limpou a linha não diz que saiu da fila", async () => {
  await criarPendente();
  const id = (await (await listar()).json()).data[0].id;
  escritaFalha = /^A2:H2$/;

  const r = await C.descartarVideoWrapped2026Controller(pedido({ id }));
  const corpo = await r.json();
  expect(corpo.success).toBe(false);
  expect(planilha[1][0]).toBe(id); // continua lá, e a resposta diz isso
});

test("a linha livre é lida sem cache (o cache de 15s manda dois envios pra mesma linha)", () => {
  // `readValues` responde do cache de 15s por isolate; um envio feito em OUTRO
  // isolate não aparece, e o segundo envio sobrescreve o primeiro — o "bug da
  // Rayna". A trava serializa, mas não limpa o cache alheio.
  const inicio = fonte.indexOf("withWriteLock(`linha-livre");
  const trecho = fonte.slice(inicio, fonte.indexOf("registrarLogSistema", inicio));
  expect(trecho).toContain("readValuesFresh");
});

test("o arquivo de um vídeo que está na fila do Wrapped nunca vai pro lixo do Drive", () => {
  // `descartarUploadVideoController` joga fora o arquivo recém-enviado quando
  // ele não aparece em nenhuma aba — e a fila do Wrapped precisa estar nessa
  // lista, senão a limpeza do envio interrompido apaga o arquivo de um vídeo
  // que está parado esperando o clique do dono.
  const f = readFileSync("backend/src/controllers/videoUploadSessaoController.ts", "utf8");
  const emUso = f.slice(f.indexOf('for (const aba of ['), f.indexOf('motivo: "em-uso"'));
  expect(emUso).toContain("VIDEOS_PENDENTES_WRAPPED_2026");
});
