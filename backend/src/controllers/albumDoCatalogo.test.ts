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
