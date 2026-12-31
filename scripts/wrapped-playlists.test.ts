/**
 * Playlist do Wrapped: só existe depois que o dono libera, e só de categoria que toca.
 *
 * O que isto trava:
 *
 * 1. **Nada vaza antes da cerimônia.** Enquanto `wrapped_edicao.estado` não for
 *    `liberado`, o índice não mostra cartão nenhum e `montarPlaylist` devolve
 *    `null` — mesmo com `wrapped_resultado` cheio. A edição pode ser reapurada à
 *    vontade sem que ninguém veja o resultado antes da hora.
 * 2. **Artista e álbum não viram playlist.** Artista não é faixa e álbum não tem
 *    áudio no catálogo; pedir uma dessas devolve `null` mesmo liberada.
 * 3. **A faixa carrega a posição do pódio**, não a da semana, e o valor sai
 *    formatado pela medida da categoria: pontos nas famílias "do Ano", número
 *    abreviado nas de volume.
 *
 * Uso: bun test scripts/wrapped-playlists.test.ts
 */
import { describe, expect, test } from "bun:test";
import { criarD1Sqlite } from "./charts-d1-sqlite";
import { CHARTS_D1_SCHEMA } from "../backend/src/services/chartsD1/repo";
import {
  carregarFaixasWrapped,
  carregarIndiceWrapped,
  ehCategoriaTocavel,
  valorDaFaixa,
  CATEGORIAS_TOCAVEIS,
} from "../backend/src/services/wrapped/playlists";
import { CATEGORIAS, categoriaPorId } from "../backend/src/services/wrapped/categorias";
import {
  formatarIdPlaylist,
  montarCatalogoTocavel,
  montarIndice,
  montarPlaylist,
  parseIdPlaylist,
  type FontesPlaylists,
} from "../backend/src/services/playlistsEmpirePlay";

const ANO = 2026;

/** Título de verdade traz apóstrofo ("HollyWouldn't", "Judas's Last Words"). */
const aspas = (v: string): string => v.replace(/'/g, "''");

function banco(estado: "rascunho" | "pronto" | "liberado") {
  const db = criarD1Sqlite(":memory:");
  for (const s of CHARTS_D1_SCHEMA) db.exec(s);
  db.exec(
    `INSERT INTO wrapped_edicao (ano, estado, criterio, apurado_em) VALUES (${ANO}, '${estado}', 'v1', '2026-12-24')`,
  );
  const linhas: string[] = [];
  const por = (categoria: string, recorte: string, itens: Array<[number, string, number]>) => {
    for (const [pos, rotulo, valor] of itens) {
      linhas.push(
        `(${ANO}, '${categoria}', '${recorte}', ${pos}, 'musica', 'k${pos}${categoria}', '${aspas(rotulo)}', ${valor}, NULL)`,
      );
    }
  };
  por("musica-do-ano", "geral", [
    [1, "TED - Prize of the Year", 1240],
    [2, "Raven - RELIC", 1180],
  ]);
  por("spotify-volume", "geral", [[1, "EVA - Hot Lens 70mm", 3_479_848_247]]);
  por("artista-do-ano", "geral", [[1, "TED", 4090]]);
  por("album-do-ano", "geral", [[1, "EVA - HollyWouldn't", 2180]]);
  db.exec(
    `INSERT INTO wrapped_resultado (ano, categoria, recorte, pos, tipo, chave, rotulo, valor, detalhe) VALUES ${linhas.join(",")}`,
  );
  return db;
}

describe("o id da playlist", () => {
  test("ida e volta", () => {
    const id = { tipo: "wrapped", ano: ANO, categoria: "musica-do-ano", recorte: "geral" } as const;
    expect(formatarIdPlaylist(id)).toBe("wrapped:2026:musica-do-ano:geral");
    expect(parseIdPlaylist("wrapped:2026:musica-do-ano:geral")).toEqual(id);
  });

  test("normaliza caixa, como as outras playlists", () => {
    expect(parseIdPlaylist("wrapped:2026:MUSICA-DO-ANO:Geral")).toEqual({
      tipo: "wrapped",
      ano: ANO,
      categoria: "musica-do-ano",
      recorte: "geral",
    });
  });

  test("recusa id malformado", () => {
    for (const ruim of [
      "wrapped:2026:musica-do-ano", // falta o recorte
      "wrapped:2026:musica-do-ano:geral:extra",
      "wrapped:abc:musica-do-ano:geral",
      "wrapped:1999:musica-do-ano:geral", // fora da faixa de anos
      "wrapped::musica-do-ano:geral",
    ]) {
      expect(parseIdPlaylist(ruim)).toBeNull();
    }
  });
});

describe("só depois de liberar", () => {
  for (const estado of ["rascunho", "pronto"] as const) {
    test(`edição '${estado}' não mostra nada, mesmo com resultado gravado`, async () => {
      const db = banco(estado);
      expect(await carregarIndiceWrapped(db, ANO)).toEqual([]);
      expect(
        await carregarFaixasWrapped(db, { ano: ANO, categoria: "musica-do-ano", recorte: "geral" }),
      ).toBeNull();
    });
  }

  test("o índice traz só o recorte geral: nove categorias não viram noventa cartões", async () => {
    // Com um recorte por cartão, a prateleira repetiria "Música do Ano" dez vezes.
    const db = banco("liberado");
    db.exec(
      `INSERT INTO wrapped_resultado (ano, categoria, recorte, pos, tipo, chave, rotulo, valor, detalhe)
       VALUES (${ANO}, 'musica-do-ano', 'feminino', 1, 'musica', 'kf', 'Rose Thompson - Marilyn Monroe', 790, NULL),
              (${ANO}, 'musica-do-ano', 'genero:POP', 1, 'musica', 'kp', 'Raven - RELIC', 1180, NULL)`,
    );
    const ind = await carregarIndiceWrapped(db, ANO);
    expect(ind.map((w) => `${w.categoria}:${w.recorte}`)).toEqual([
      "musica-do-ano:geral",
      "spotify-volume:geral",
    ]);
    // Mas o recorte segue tocável por quem abre a categoria na aba Wrapped.
    const fem = await carregarFaixasWrapped(db, { ano: ANO, categoria: "musica-do-ano", recorte: "feminino" });
    expect(fem?.subtitulo).toBe("Wrapped 2026 · Feminino");
  });

  test("liberada, o índice traz uma linha por categoria tocável com a faixa de cima", async () => {
    const db = banco("liberado");
    const ind = await carregarIndiceWrapped(db, ANO);
    // artista-do-ano e album-do-ano estão no banco mas não viram playlist.
    expect(ind.map((w) => w.categoria)).toEqual(["musica-do-ano", "spotify-volume"]);
    expect(ind[0]).toEqual({
      ano: ANO,
      categoria: "musica-do-ano",
      recorte: "geral",
      titulo: "Música do Ano",
      subtitulo: "Wrapped 2026",
      faixas: [{ pos: 1, titulo: "TED - Prize of the Year", valor: "1.240 pts" }],
    });
  });

  test("ano sem edição nenhuma não mostra nada", async () => {
    const db = banco("liberado");
    expect(await carregarIndiceWrapped(db, 2025)).toEqual([]);
    expect(
      await carregarFaixasWrapped(db, { ano: 2025, categoria: "musica-do-ano", recorte: "geral" }),
    ).toBeNull();
  });

  test("sem banco, nada quebra", async () => {
    expect(await carregarIndiceWrapped(undefined, ANO)).toEqual([]);
    expect(
      await carregarFaixasWrapped(undefined, { ano: ANO, categoria: "musica-do-ano", recorte: "geral" }),
    ).toBeNull();
  });
});

describe("quem vira playlist", () => {
  test("artista e álbum não, música e vídeo sim", () => {
    expect(ehCategoriaTocavel(categoriaPorId("artista-do-ano")!)).toBe(false);
    expect(ehCategoriaTocavel(categoriaPorId("album-do-ano")!)).toBe(false);
    expect(ehCategoriaTocavel(categoriaPorId("album-volume")!)).toBe(false);
    expect(ehCategoriaTocavel(categoriaPorId("musica-do-ano")!)).toBe(true);
    expect(ehCategoriaTocavel(categoriaPorId("youtube-video")!)).toBe(true);
    // Nenhuma categoria de artista escapa.
    expect(CATEGORIAS_TOCAVEIS.every((c) => c.tipo === "musica")).toBe(true);
    expect(CATEGORIAS_TOCAVEIS).toHaveLength(CATEGORIAS.filter((c) => c.tipo === "musica").length);
  });

  test("pedir categoria que não toca devolve null, mesmo liberada", async () => {
    const db = banco("liberado");
    for (const categoria of ["artista-do-ano", "album-do-ano"]) {
      expect(await carregarFaixasWrapped(db, { ano: ANO, categoria, recorte: "geral" })).toBeNull();
    }
  });

  test("categoria inventada devolve null", async () => {
    const db = banco("liberado");
    expect(
      await carregarFaixasWrapped(db, { ano: ANO, categoria: "nao-existe", recorte: "geral" }),
    ).toBeNull();
  });
});

describe("as faixas", () => {
  test("saem na ordem do pódio, com o valor da medida da categoria", async () => {
    const db = banco("liberado");
    const p = await carregarFaixasWrapped(db, { ano: ANO, categoria: "musica-do-ano", recorte: "geral" });
    expect(p?.faixas).toEqual([
      { pos: 1, titulo: "TED - Prize of the Year", valor: "1.240 pts" },
      { pos: 2, titulo: "Raven - RELIC", valor: "1.180 pts" },
    ]);
  });

  test("a família de volume abrevia; a de posição conta pontos", async () => {
    const db = banco("liberado");
    const v = await carregarFaixasWrapped(db, { ano: ANO, categoria: "spotify-volume", recorte: "geral" });
    expect(v?.faixas[0]?.valor).toBe("3,48 bi");
    expect(v?.titulo).toBe("Música Mais Ouvida do Spotify");
  });

  test("recorte não-geral aparece no subtítulo", async () => {
    const db = criarD1Sqlite(":memory:");
    for (const s of CHARTS_D1_SCHEMA) db.exec(s);
    db.exec(`INSERT INTO wrapped_edicao (ano, estado, criterio) VALUES (${ANO}, 'liberado', 'v1')`);
    db.exec(
      `INSERT INTO wrapped_resultado (ano, categoria, recorte, pos, tipo, chave, rotulo, valor, detalhe)
       VALUES (${ANO}, 'musica-do-ano', 'feminino', 1, 'musica', 'k', 'Rose Thompson - Marilyn Monroe', 790, NULL)`,
    );
    const p = await carregarFaixasWrapped(db, { ano: ANO, categoria: "musica-do-ano", recorte: "feminino" });
    expect(p?.subtitulo).toBe("Wrapped 2026 · Feminino");
  });

  test("o número do jeito que a faixa mostra", () => {
    expect(valorDaFaixa(1240, "posicao")).toBe("1.240 pts");
    expect(valorDaFaixa(11, "presenca")).toBe("11 pts");
    expect(valorDaFaixa(999_999, "volume")).toBe("999.999");
    expect(valorDaFaixa(36_382_430, "volume")).toBe("36,4 mi");
    expect(valorDaFaixa(3_479_848_247, "volume")).toBe("3,48 bi");
  });
});

describe("de ponta a ponta, pelo montarPlaylist", () => {
  // Catálogo mínimo: a faixa do Wrapped tem de ligar na música e no clipe como
  // qualquer outra playlist — capa, tocável e vídeo vêm do catálogo, não do chart.
  const catalogo = montarCatalogoTocavel(
    [
      {
        id: "musicas_EMP1",
        type: "musicas",
        title: "Prize of the Year",
        artist: "TED",
        codigoUnico: "EMP1",
        audioUrl: "prize.mp3",
        coverUrl: "prize.jpg",
      },
      {
        id: "musicas_EMP2",
        type: "musicas",
        title: "RELIC",
        artist: "Raven",
        codigoUnico: "EMP2",
        coverUrl: "relic.jpg",
      },
    ],
    // Só "Music Video" vira o clipe da faixa (não live, não lyric) — regra do catálogo.
    [
      {
        id: "videos_EMP1",
        type: "videos",
        title: "Prize of the Year",
        artist: "TED",
        category: "Music Video",
        codigoUnico: "EMP1",
        videoUrl: "prize.mp4",
      },
    ],
  );

  const fontes = (liberado: boolean): FontesPlaylists => {
    const db = banco(liberado ? "liberado" : "rascunho");
    return {
      emAlta: async () => ({ spotify: [], apple: [], youtube: [] }),
      aoVivoPaises: async () => ({ spotify: [], apple: [], youtube: [] }),
      semana: async () => ({ global100: [], paradas: [], plataformas: { spotify: [], apple: [], youtube: [] }, paises: { spotify: [], apple: [], youtube: [] } }),
      hot: async () => [],
      catalogo: async () => catalogo,
      wrappedIndice: () => carregarIndiceWrapped(db, ANO),
      wrappedFaixas: (alvo) => carregarFaixasWrapped(db, alvo),
    };
  };

  test("liberada: a playlist sai com as faixas ligadas ao catálogo", async () => {
    const p = await montarPlaylist(
      { tipo: "wrapped", ano: ANO, categoria: "musica-do-ano", recorte: "geral" },
      fontes(true),
    );
    expect(p?.id).toBe("wrapped:2026:musica-do-ano:geral");
    expect(p?.titulo).toBe("Música do Ano");
    expect(p?.aoVivo).toBe(false);
    expect(p?.capa_url).toBe("prize.jpg");
    expect(p?.faixas.map((f) => [f.pos, f.titulo, f.artista, f.valor, f.tocavel])).toEqual([
      [1, "Prize of the Year", "TED", "1.240 pts", true],
      // Sem áudio no catálogo, a faixa aparece mas não toca.
      [2, "RELIC", "Raven", "1.180 pts", false],
    ]);
    expect(p?.faixas[0]?.clipe?.videoUrl).toBe("prize.mp4");
    expect(p?.faixas[1]?.clipe).toBeNull();
  });

  test("pendente: a playlist não existe e o índice não a mostra", async () => {
    const f = fontes(false);
    expect(
      await montarPlaylist({ tipo: "wrapped", ano: ANO, categoria: "musica-do-ano", recorte: "geral" }, f),
    ).toBeNull();
    expect((await montarIndice(f)).wrapped).toEqual([]);
  });

  test("liberada: o índice mostra o cartão com a capa da faixa de cima", async () => {
    const ind = await montarIndice(fontes(true));
    expect(ind.wrapped.map((c) => [c.id, c.titulo, c.capa_url, c.aoVivo])).toEqual([
      ["wrapped:2026:musica-do-ano:geral", "Música do Ano", "prize.jpg", false],
      ["wrapped:2026:spotify-volume:geral", "Música Mais Ouvida do Spotify", null, false],
    ]);
  });
});
