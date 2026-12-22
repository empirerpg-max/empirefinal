// O álbum da LISTAGEM e o álbum da ROTA DO TÓPICO têm de sair da mesma montagem
// (bug 2026-12-09: no Beta o álbum abria sem faixas — "Sem áudio no catálogo" —
// e com o nome do JOGADOR que cadastrou no lugar do artista, porque a rota do
// tópico montava o álbum com `buildCleanItem`, que nunca cruzou a aba Musicas).
// Linha de álbum e faixas reais de produção (D1: abas_espelho/Albuns linha 105).
import { describe, expect, it } from "bun:test";
import {
  buildCleanItem,
  montarAlbumDoCatalogo,
  musicaD1RowToSheetRecord,
  type MusicaD1Row,
} from "./empirePlayController";

const NOME_ALBUM = "Samantha Cooper - WELL, IT’S OVER";

/** Linha da aba `Albuns` como ela é em produção (a aba não tem coluna de artista). */
function linhaDoAlbum(): Record<string, string> {
  return {
    data_de_lancamento: "11/11/2026",
    id_do_topico: "album_1794366038093_hexv9q",
    capa: "https://drive.google.com/file/d/1Qrc2/view",
    comentarios_para: "album_1794366038093_hexv9q",
    id_do_criador: "1594615219",
    nome_do_criador: "justino", // o JOGADOR que cadastrou, não o artista
    nome: NOME_ALBUM,
    metacritic_por_jogador: "Wesley: 84",
    media_metacritic: "84",
    encarte: "https://drive/encarte1.jpg, https://drive/encarte2.jpg",
    tipo: "Álbum",
    codigo_unico: "EMPALBM094",
  };
}

function faixa(titulo: string, ordem: number, audio: string | null = "https://drive/audio") {
  return musicaD1RowToSheetRecord({
    titulo: `Samantha Cooper - ${titulo}`,
    artista: "Samantha Cooper",
    album: NOME_ALBUM,
    audio_url: audio,
    ordem,
  } as MusicaD1Row);
}

function musicasDoCatalogo() {
  return [
    faixa("DENIED", 2),
    faixa("PRAY FOR ME", 1),
    musicaD1RowToSheetRecord({ titulo: "Outro Artista - OUTRA", artista: "Outro Artista", album: "Outro Artista - OUTRO ÁLBUM", ordem: 1 } as MusicaD1Row),
  ].map((rec, i) => buildCleanItem("Musicas", rec, i));
}

describe("montarAlbumDoCatalogo", () => {
  it("tira o artista do título do álbum, não do nome do criador", () => {
    const album = montarAlbumDoCatalogo(linhaDoAlbum(), 104, musicasDoCatalogo());
    expect(album.artist).toBe("Samantha Cooper");
    expect(album.title).toBe("WELL, IT’S OVER");
  });

  it("junta as faixas da aba Musicas desse álbum, na ordem, e ignora as de outro", () => {
    const album = montarAlbumDoCatalogo(linhaDoAlbum(), 104, musicasDoCatalogo());
    expect(album.tracks.map((t) => t.title)).toEqual(["PRAY FOR ME", "DENIED"]);
    expect(album.tracks[0].audioUrl).toBe("https://drive/audio");
  });

  it("lê o encarte e o código único da linha do álbum", () => {
    const album = montarAlbumDoCatalogo(linhaDoAlbum(), 104, musicasDoCatalogo());
    expect(album.encarte).toEqual(["https://drive/encarte1.jpg", "https://drive/encarte2.jpg"]);
    expect(album.codigoUnico).toBe("EMPALBM094");
  });

  it("usa a tracklist do álbum (Albuns!M) quando ela existe, com o disco de cada faixa", () => {
    const tracklist = JSON.stringify([
      { titulo: "Samantha Cooper - DENIED", disco: 2, ordem: 1 },
      { titulo: "Samantha Cooper - PRAY FOR ME", disco: 1, ordem: 1 },
    ]);
    const album = montarAlbumDoCatalogo(linhaDoAlbum(), 104, musicasDoCatalogo(), tracklist);
    expect(album.tracks.map((t) => t.title)).toEqual(["PRAY FOR ME", "DENIED"]);
    expect(album.tracks.map((t) => t.disco)).toEqual([1, 2]);
  });
});

// Faixa renomeada NUNCA pode sumir do álbum (dono, 18/12/2026).
//
// BUG REAL: a jogadora publicou e renomeou faixas do "Clara Kant -
// pré-flourish" — "Kryptonite" virou "Kryptonite (feat. Paul Carter)" e
// "Last Days of Our Lives" virou "Last Day of Our Lives (feat. Sophie
// Williams)". Editar o título atualiza Musicas!H, EDIÇÃO CHARTS e INFOS
// MÚSICAS, mas NÃO a tracklist do álbum (Albuns!M), que guarda o título
// antigo como texto. Como a tracklist decidia SOZINHA quem pertence ao
// álbum (casando por título), as duas faixas sumiram do tópico do álbum —
// mesmo com Musicas!K ainda dizendo "Clara Kant - pré-flourish".
// ("Eros & Psique" -> "Eros & Psiquê" sobreviveu só porque
// normalizeComparison tira acento.)
//
// A tracklist manda na ORDEM; quem manda em PERTENCER é tracklist OU as
// colunas de álbum da faixa (K + ALBUM 2-5).
describe("álbum com tracklist + faixa renomeada", () => {
  const ALBUM = "Clara Kant - pré-flourish";
  const tracklistAntiga = JSON.stringify([
    { titulo: "Clara Kant - Kryptonite", disco: 1, ordem: 9 },
    { titulo: "Clara Kant - Last Days of Our Lives", disco: 1, ordem: 10 },
    { titulo: "Clara Kant - Precious Illusions", disco: 1, ordem: 11 },
  ]);
  const linhaAlbum = () => ({
    data_de_lancamento: "25/11/2026",
    id_do_topico: "album_1795581836729_ckpbu6",
    nome: ALBUM,
    tipo: "Edição Especial",
    codigo_unico: "EMPALBM099",
  });
  const faixasRenomeadas = () =>
    [
      // títulos COMO FICARAM depois da edição da jogadora
      { titulo: "Clara Kant - Kryptonite (feat. Paul Carter)", ordem: 9 },
      { titulo: "Clara Kant - Last Day of Our Lives (feat. Sophie Williams)", ordem: 10 },
      { titulo: "Clara Kant - Precious Illusions", ordem: 11 },
    ]
      .map((f) =>
        musicaD1RowToSheetRecord({
          titulo: f.titulo,
          artista: "Clara Kant",
          album: ALBUM,
          audio_url: "https://drive/audio",
          ordem: f.ordem,
        } as MusicaD1Row),
      )
      .map((rec, i) => buildCleanItem("Musicas", rec, i));

  it("mantém no álbum a faixa que foi renomeada depois da tracklist", () => {
    const album = montarAlbumDoCatalogo(linhaAlbum(), 109, faixasRenomeadas(), tracklistAntiga);
    expect(album.tracks.map((t) => t.title)).toEqual([
      "Kryptonite (feat. Paul Carter)",
      "Last Day of Our Lives (feat. Sophie Williams)",
      "Precious Illusions",
    ]);
  });

  it("não traz faixa de outro álbum só porque a tracklist deste ficou velha", () => {
    const deOutroAlbum = buildCleanItem(
      "Musicas",
      musicaD1RowToSheetRecord({
        titulo: "Clara Kant - thorns",
        artista: "Clara Kant",
        album: "Clara Kant - Greatest Hits: Yesterday",
        ordem: 1,
      } as MusicaD1Row),
      9,
    );
    const album = montarAlbumDoCatalogo(
      linhaAlbum(),
      109,
      [...faixasRenomeadas(), deOutroAlbum],
      tracklistAntiga,
    );
    expect(album.tracks.some((t) => t.title === "thorns")).toBe(false);
  });
});
