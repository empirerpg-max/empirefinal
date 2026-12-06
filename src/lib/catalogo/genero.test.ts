import { test, expect } from "bun:test";
import { generosDe, montarGenero, normalizarGenero, type MusicaCatalogo, type VideoCatalogo } from "./genero";
import type { IndicePlaylists } from "../playlistsEmpirePlay";
import type { AlbumUnico } from "./unico";

const m = (id: string, titulo: string, artista: string, genero: string | null, dataIso: string | null, album: string | null = null): MusicaCatalogo => ({
  id, titulo, artista, capa: null, genero, dataIso, album,
});
const v = (id: string, titulo: string, artista: string, genero: string | null, dataIso: string | null = null): VideoCatalogo => ({
  id, titulo, artista, capa: null, genero, dataIso,
});
const al = (id: string, titulo: string, genero: string | null = null): AlbumUnico => ({
  id, titulo, artista: "x", ano: 2026, capa: null, origem: "atual", rota: `/empire-play/album/${id}`, faixas: 1, lancadoMs: null, genero,
});
const indice = (generos: { id: string; titulo: string }[]): IndicePlaylists => ({
  destaque: null, globais: [], paises: { spotify: [], apple: [], youtube: [] }, paradas: [],
  generos: generos.map((g) => ({ ...g, subtitulo: "", capa_url: null, aoVivo: false })),
});

test("normalizarGenero: sem acento, caixa alta, espaços normalizados", () => {
  expect(normalizarGenero(" Hip  Hop ")).toBe("HIP HOP");
  expect(normalizarGenero("Sertanejo")).toBe("SERTANEJO");
  expect(normalizarGenero("Música Latina")).toBe("MUSICA LATINA");
  expect(normalizarGenero(null)).toBe("");
});

test("montarGenero: acento e caixa não importam; outro gênero fica de fora", () => {
  const ms = [m("1", "A", "Ana", "Pop", "2026-01-01"), m("2", "B", "Bia", "POP", "2026-02-01"), m("3", "C", "Caio", "Rock", "2026-03-01"), m("4", "D", "Dani", "pop ", "2025-01-01")];
  expect(montarGenero("pop", ms, [], null).lancamentos.map((x) => x.id)).toEqual(["2", "1", "4"]);
  const sert = [m("1", "A", "Ana", "Sertanejo", null)];
  expect(montarGenero("SERTANÉJO".replace("É", "E"), sert, [], null).lancamentos).toHaveLength(1);
  expect(montarGenero("Música Latina", [m("9", "L", "Lu", "musica latina", null)], [], null).lancamentos).toHaveLength(1);
});

test("montarGenero: lançamentos mais recentes primeiro, sem data no fim", () => {
  const ms = [m("1", "A", "Ana", "Pop", null), m("2", "B", "Bia", "Pop", "2026-02-01"), m("3", "C", "Caio", "Pop", "2026-05-01")];
  expect(montarGenero("Pop", ms, [], null).lancamentos.map((x) => x.id)).toEqual(["3", "2", "1"]);
});

test("montarGenero: artistas sem repetição (ignorando caixa), na ordem de aparição; músicas e vídeos contam", () => {
  const ms = [m("1", "A", "Ana", "Pop", "2026-03-01"), m("2", "B", "ana", "Pop", "2026-02-01"), m("3", "C", "Bia", "Pop", "2026-01-01")];
  const vs = [v("v1", "Clipe", "Caio", "Pop"), v("v2", "Outro", "Bia", "Pop")];
  expect(montarGenero("Pop", ms, vs, null).artistas).toEqual(["Ana", "Bia", "Caio"]);
});

test("montarGenero: clipes do gênero; vídeo de outro gênero não entra", () => {
  const vs = [v("v1", "Clipe", "Caio", "Pop", "2026-01-01"), v("v2", "Rock", "Zé", "Rock")];
  expect(montarGenero("Pop", [], vs, null).clipes.map((x) => x.id)).toEqual(["v1"]);
});

test("montarGenero: top = playlist semana:genero:{G} do índice; sem ela, null", () => {
  const i = indice([{ id: "semana:genero:POP", titulo: "Top Pop" }, { id: "semana:genero:ROCK", titulo: "Top Rock" }]);
  expect(montarGenero("Pop", [], [], i).top?.id).toBe("semana:genero:POP");
  expect(montarGenero("pop", [], [], i).top?.titulo).toBe("Top Pop");
  expect(montarGenero("Sertanejo", [], [], i).top).toBeNull();
  expect(montarGenero("Pop", [], [], null).top).toBeNull();
});

test("montarGenero: álbuns pelo gênero do álbum ou pelo álbum das músicas do gênero", () => {
  const ms = [m("1", "A", "Ana", "Pop", null, "Prisma")];
  const albuns = [al("1", "Prisma"), al("2", "Outro", "pop"), al("3", "Rock Total", "Rock"), al("4", "Sem Gênero")];
  expect(montarGenero("Pop", ms, [], null, albuns).albuns.map((a) => a.id).sort()).toEqual(["1", "2"]);
  expect(montarGenero("Pop", ms, [], null).albuns).toEqual([]);
});

test("generosDe: gêneros distintos das músicas pelo nome como aparece primeiro, ordem alfabética, sem vazios", () => {
  const ms = [m("1", "A", "x", "Pop", null), m("2", "B", "x", "POP", null), m("3", "C", "x", "Hip-Hop", null), m("4", "D", "x", "", null), m("5", "E", "x", null, null), m("6", "F", "x", "Rock", null)];
  expect(generosDe(ms)).toEqual(["Hip-Hop", "Pop", "Rock"]);
});

test("montarGenero: foto do artista = capa do single mais recente dele no gênero (sem capa → null; vídeo não conta)", () => {
  const ms = [
    { ...m("1", "A", "Ana", "Pop", "2026-03-01"), capa: "ana-nova.jpg" },
    { ...m("2", "B", "ana", "Pop", "2026-02-01"), capa: "ana-velha.jpg" },
    m("3", "C", "Bia", "Pop", "2026-01-01"),
    { ...m("4", "D", "Bia", "Pop", "2025-01-01"), capa: "bia.jpg" },
  ];
  const vs = [{ ...v("v1", "Clipe", "Caio", "Pop"), capa: "thumb.jpg" }];
  const g = montarGenero("Pop", ms, vs, null);
  expect(g.artistas).toEqual(["Ana", "Bia", "Caio"]);
  expect(g.fotosArtistas).toEqual({ Ana: "ana-nova.jpg", Bia: "bia.jpg", Caio: null });
});
