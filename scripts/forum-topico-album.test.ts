// A rota do TÓPICO de álbum tem de devolver o MESMO álbum que a listagem:
// com faixas, com encarte e com o artista do título — não o nome do jogador que cadastrou.
//
// Bug de 2026-12-09 (relato do dono, página do lançamento do Beta): o álbum abria com
// "Sem áudio no catálogo" e "Nenhuma faixa vinculada a este álbum ainda", e com "justino"
// (o jogador) no lugar de "Samantha Cooper". Causa: a rota montava o álbum com
// `buildCleanItem`, que nunca cruzou a aba Musicas. O Fórum de hoje não mostrava isso porque
// usava o item da LISTAGEM; o Beta usa só o que esta rota devolve.
//
// Roda em processo, com o Google e o D1 falsos (mesmo jeito de scripts/medir-custo-servidor.ts).
// Fica em scripts/ porque usa `mock.module`: esses arquivos se atropelam quando rodam junto
// com os outros (ver "Aprendizados de processo" em docs/superpowers/proximos-passos.md).
import { describe, expect, it, mock } from "bun:test";

const R = new URL("../backend/src/", import.meta.url).pathname;

const ID_TOPICO = "album_1794366038093_hexv9q";
const NOME_ALBUM = "Samantha Cooper - WELL, IT’S OVER";

// Cabeçalhos e linha de álbum iguais aos de produção (D1: abas_espelho/Albuns, linha 105).
const ABAS: Record<string, string[][]> = {
  Albuns: [
    ["Data de lançamento","ID do tópico","Capa","Comentários para","ID do Criador","Nome do criador","Nome","Metacritic por jogador","Média Metacritic","Encarte","Tipo","Código único"],
    ["11/11/2026", ID_TOPICO, "https://drive/capa.jpg", ID_TOPICO, "1594615219", "justino", NOME_ALBUM, "Wesley: 84", "84", "https://drive/encarte1.jpg", "Álbum", "EMPALBM094"],
  ],
  Musicas: [
    ["Nome da música", "ACT Principal", "Album", "ID do arquivo", "Ordem", "ID do tópico"],
    ["Samantha Cooper - PRAY FOR ME", "Samantha Cooper", NOME_ALBUM, "https://drive/pray.mp3", "1", "musica_1"],
    ["Samantha Cooper - DENIED", "Samantha Cooper", NOME_ALBUM, "https://drive/denied.mp3", "2", "musica_2"],
    ["Outro Artista - OUTRA", "Outro Artista", "Outro Artista - OUTRO ÁLBUM", "https://drive/outra.mp3", "1", "musica_3"],
  ],
};

function abaDaUrl(url: string): string {
  const m = /spreadsheets\/[^/]+\/values\/([^?:]+)/.exec(url);
  if (m) return decodeURIComponent(m[1]).split("!")[0].replace(/^'|'$/g, "");
  try {
    return new URL(url).searchParams.get("sheet") ?? "";
  } catch {
    return "";
  }
}

/** Aba conhecida = linhas de verdade; qualquer outra = só cabeçalho (vazia, nunca derruba a rota). */
const linhasDa = (aba: string): string[][] => ABAS[aba] ?? [["col1", "col2", "col3"]];

mock.module(R + "google/service-account.ts", () => ({
  getGoogleAccessToken: async () => "tok-falso",
  getDriveOAuthAccessToken: async () => "tok-falso",
  readRuntimeEnv: () => "",
}));

const json = (corpo: unknown) =>
  new Response(JSON.stringify(corpo), { status: 200, headers: { "Content-Type": "application/json" } });

(globalThis as Record<string, unknown>).fetch = async (entrada: unknown, init?: RequestInit) => {
  const url = typeof entrada === "string" ? entrada : String((entrada as Request)?.url ?? entrada);
  if (!/googleapis\.com|docs\.google\.com/.test(url)) return json({});
  const aba = abaDaUrl(url);
  if (url.includes("/gviz/tq")) {
    const csv = linhasDa(aba).map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
    return new Response(csv, { status: 200, headers: { "Content-Type": "text/csv" } });
  }
  if (url.includes(":batchGet")) return json({ valueRanges: [{ values: linhasDa(aba) }] });
  if ((init?.method ?? "GET").toUpperCase() === "GET") return json({ values: linhasDa(aba) });
  return json({ updates: { updatedRows: 1 }, replies: [] });
};

/** D1 vazio: a rota cai pra planilha, que é o caminho mais pobre (se passa aqui, passa com D1). */
function d1Vazio() {
  const stmt = (): unknown => ({
    bind: () => stmt(),
    run: async () => ({ results: [], success: true, meta: { changes: 0 } }),
    all: async () => ({ results: [], success: true, meta: { rows_read: 0 } }),
    first: async () => null,
    raw: async () => [],
  });
  return { prepare: () => stmt(), batch: async (s: unknown[]) => s.map(() => ({ results: [], success: true })), exec: async () => ({ count: 0, duration: 0 }) };
}
(globalThis as Record<string, unknown>).__CATALOGO_DB__ = d1Vazio();
(globalThis as Record<string, unknown>).__FLAGS_KV__ = {
  get: async () => null,
  put: async () => {},
  delete: async () => {},
};

const { getEmpirePlayForumTopicController } = await import(R + "controllers/empirePlayController.ts");

async function midiaDoTopico(): Promise<Record<string, any>> {
  const res = await getEmpirePlayForumTopicController(
    new Request(`https://x/api/empire-play/forum/albuns/${ID_TOPICO}`),
    { tipo: "albuns", topicId: ID_TOPICO },
  );
  const corpo = (await res.json()) as any;
  expect(res.status).toBe(200);
  expect(corpo.success).toBe(true);
  return corpo.data.media;
}

describe("GET /api/empire-play/forum/albuns/:id", () => {
  it("devolve as faixas do álbum, na ordem, com o áudio de cada uma", async () => {
    const media = await midiaDoTopico();
    expect((media.tracks ?? []).map((t: any) => t.title)).toEqual(["PRAY FOR ME", "DENIED"]);
    expect(media.tracks[0].audioUrl).toBe("https://drive/pray.mp3");
  });

  it("devolve o artista do título do álbum, não o nome do jogador que cadastrou", async () => {
    const media = await midiaDoTopico();
    expect(media.artist).toBe("Samantha Cooper");
    expect(media.title).toBe("WELL, IT’S OVER");
  });

  it("devolve o encarte do álbum", async () => {
    const media = await midiaDoTopico();
    expect(media.encarte).toEqual(["https://drive/encarte1.jpg"]);
  });

  it("continua devolvendo o ID real do tópico (ações de admin dependem dele)", async () => {
    const media = await midiaDoTopico();
    expect(media.topicId).toBe(ID_TOPICO);
  });

  it("não troca o id nem o código único do álbum (link, ⋯ de admin e Material extra)", async () => {
    const media = await midiaDoTopico();
    expect(media.id).toBe(ID_TOPICO); // o id do álbum já vem com o prefixo "album_"
    expect(media.codigoUnico).toBe("EMPALBM094");
  });
});
