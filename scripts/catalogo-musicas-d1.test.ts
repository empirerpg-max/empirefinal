import { test, expect, beforeEach, mock } from "bun:test";
// Catálogo: a aba `Musicas` sai do caminho quando o espelho do D1 serve
// (fase D, D-II, grupo 3). Três rotas liam a aba INTEIRA mesmo com o espelho
// pronto: /api/empire-play/musicas, /albuns e /playlists.
//
// O risco desta troca não é o espelho estar diferente (ele já serve
// /api/empire-play/musicas desde antes) — é o espelho estar VAZIO: sem guarda,
// a tela mostraria catálogo vazio em vez de cair na planilha. É isso que estes
// testes travam.
//
// Uso: scripts/rodar-testes-isolados.sh scripts/catalogo-musicas-d1.test.ts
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

const SS = await import(R + "services/sheetsService.ts");
const EP = await import(R + "controllers/empirePlayController.ts");
const SC = await import(R + "services/shortCache.ts");

const MUSICAS = [
  ["Código único", "ID do tópico", "Nome", "Artista", "ALBUM"],
  ["EMP001", "t1", "Faixa da planilha", "Ana", "Álbum 1"],
  ["EMP002", "t2", "Outra da planilha", "Bia", "Álbum 1"],
];

let lidas: string[] = [];
function instalarPlanilha() {
  lidas = [];
  (SS.sheetsService as any).readSheetObjects = async (aba: string) => {
    lidas.push(aba);
    if (aba === "Musicas") return MUSICAS.slice(1).map((r) => ({
      codigo_unico: r[0], id_do_topico: r[1], nome: r[2], artista: r[3], album: r[4],
    }));
    return [];
  };
}

/** D1 que devolve o que o teste mandar (ou explode). */
function instalarD1(linhas: unknown[] | null, explode = false) {
  if (linhas === null && !explode) {
    delete (globalThis as Record<string, unknown>).__CATALOGO_DB__;
    return;
  }
  (globalThis as Record<string, unknown>).__CATALOGO_DB__ = {
    prepare: () => ({
      bind: () => ({ all: async () => ({ results: linhas ?? [] }) }),
      all: async () => {
        if (explode) throw new Error("D1 fora do ar");
        return { results: linhas ?? [] };
      },
      first: async () => null,
      run: async () => ({ results: [] }),
    }),
    batch: async () => [],
  };
}

const UMA_DO_D1 = {
  codigo_unico: "EMP009",
  id_topico: "t9",
  titulo: "Faixa do espelho",
  artista: "Zé",
  album: "Álbum 9",
};

beforeEach(() => {
  instalarPlanilha();
  // O catálogo tem cache de 60 s por isolate (Global Constraint 4: não trocar
  // lento por caro no D1). Cada caso aqui precisa começar com o isolate frio,
  // senão o caso anterior responde por ele.
  SC.__zerarCacheCurtoParaTeste();
});

test("espelho com linha: usa o espelho e NÃO lê a aba Musicas", async () => {
  instalarD1([UMA_DO_D1]);
  const r = await EP.musicasDoD1OuPlanilha();
  expect(lidas).toEqual([]);
  expect(r.length).toBe(1);
  // veio do espelho, não da planilha (a planilha tem 2 linhas, com outro código)
  expect((r[0] as any).codigo_unico).toBe("EMP009");
});

test("espelho VAZIO: cai na planilha (tabela vazia não prova 'não tem música')", async () => {
  instalarD1([]);
  const r = await EP.musicasDoD1OuPlanilha();
  expect(lidas).toEqual(["Musicas"]);
  expect(r.length).toBe(2);
  expect((r[0] as any).nome).toBe("Faixa da planilha");
});

test("sem D1 nenhum (ambiente antigo): cai na planilha", async () => {
  instalarD1(null);
  const r = await EP.musicasDoD1OuPlanilha();
  expect(lidas).toEqual(["Musicas"]);
  expect(r.length).toBe(2);
});

test("D1 com erro: cai na planilha, sem derrubar a tela", async () => {
  instalarD1([], true);
  const r = await EP.musicasDoD1OuPlanilha();
  expect(lidas).toEqual(["Musicas"]);
  expect(r.length).toBe(2);
});

// Nota: a resposta inteira de `/api/empire-play/albuns` não é comparada aqui de
// propósito — a aba `Albuns` é lida por outro caminho (`linhasDaAbaDeAlbum`), que
// exigiria um dublê de rede só para repetir o que estes quatro testes já provam:
// o que mudou é de onde vêm as MÚSICAS, e o caminho de reserva é idêntico ao de
// antes. O ganho medido está no cenário "álbuns com o espelho `musicas` povoado"
// do medidor (2 -> 1 leitura).

test("duas chamadas seguidas no mesmo isolate: o espelho é consultado UMA vez", async () => {
  let consultas = 0;
  (globalThis as Record<string, unknown>).__CATALOGO_DB__ = {
    prepare: () => ({
      bind: () => ({ all: async () => ({ results: [UMA_DO_D1] }) }),
      all: async () => {
        consultas++;
        return { results: [UMA_DO_D1] };
      },
      first: async () => null,
      run: async () => ({ results: [] }),
    }),
    batch: async () => [],
  };
  await EP.musicasDoD1OuPlanilha();
  await EP.musicasDoD1OuPlanilha();
  expect(consultas).toBe(1);
  expect(lidas).toEqual([]);
});

test("música pendente (Material Antigo) só aparece com ?pendentes=1, e sem áudio nem letra", async () => {
  const pendente = { ...UMA_DO_D1, codigo_unico: "EMP010", id_topico: "t10", titulo: "Zé - Obsession", pendente: 1, audio_url: "https://segredo", letra: "segredo" };
  instalarD1([UMA_DO_D1, pendente]);
  const pedir = async (q: string) => ((await (await EP.getEmpirePlayMusicasController(new Request("http://x/api/empire-play/musicas" + q))).json()) as any).data;
  expect((await pedir("")).map((m: any) => m.title)).toEqual(["Faixa do espelho"]);
  const todas = await pedir("?pendentes=1");
  expect(todas.map((m: any) => m.title)).toEqual(["Faixa do espelho", "Obsession"]);
  expect(todas[1]).toEqual({ id: "pendente_musicas_t10", title: "Obsession", artist: "Zé", pendente: true });
  expect((await pedir("?pendentes=1&q=obses")).length).toBe(1);
});
