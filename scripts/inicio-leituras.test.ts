import { describe, expect, test } from "bun:test";
import { combinarAcervo, combinarPostagens, montarProximosEventos, textoEvento } from "../src/lib/inicio/leituras";

const AGORA = Date.parse("2026-12-01T15:00:00Z"); // 01/12 12:00 em Brasília

describe("leituras do Início", () => {
  test("posts + news: sem Story, mais recentes primeiro, sem o mesmo autor em sequência", () => {
    const posts = [
      { id: "a", tipo: "Instagram", subtipo: "Story", autor: "X", texto: "s", data: "2026-11-30T15:00:00Z" },
      { id: "b", tipo: "Twitter", autor: "Kai", texto: "1", data: "2026-11-30T12:00:00Z" },
      { id: "c", tipo: "Twitter", autor: "Kai", texto: "2", data: "2026-11-30T11:00:00Z" },
    ];
    const news = [{ id: "n", autor: "Empire News", titulo: "Matéria", imagem: "", data: "2026-11-30T13:00:00Z" }];
    expect(combinarPostagens(posts, news).map((p) => p.id)).toEqual(["n", "b"]);
    expect(combinarPostagens(null, news)[0]).toMatchObject({ tipo: "News", texto: "Matéria", media_url: undefined });
  });

  test("acervo: revistas e entrevistas juntas, mais recentes primeiro, até 8", () => {
    const r = Array.from({ length: 6 }, (_, i) => ({ id: `r${i}`, titulo: "R", artista: "A", data: `2026-11-0${i + 1}` }));
    const e = Array.from({ length: 4 }, (_, i) => ({ id: `e${i}`, titulo: "E", artista: "A", data: `2026-11-1${i}` }));
    const out = combinarAcervo(r, e);
    expect(out).toHaveLength(8);
    expect(out[0]).toMatchObject({ id: "e3", tipo: "entrevista" });
  });

  test("eventos: show com turnê/cidade e TV com 'hoje' no dia de Brasília", () => {
    const shows = { success: true, data: [{ idUnico: "t1", artista: "Nova", nomeTurne: "Neon Tour", showNumero: 12, local: "Arena", cidade: "São Paulo", data: "05/12/2026" }] };
    const tv = { success: true, data: [
      { id: "7", titulo: "Red Carpet", data: "01/12/2026", horario: "20:00" },
      { id: "8", titulo: "Cerimônia", data: "02/12/2026", horario: "21:30" },
      { id: "9", titulo: "Velho", data: "01/12/2026", horario: "10:00", finalizado: true },
    ] };
    const evs = montarProximosEventos(shows, tv);
    expect(evs.map((e) => e.id)).toEqual(["tv-7", "tv-8", "show-t1-12"]);
    expect(evs[2]).toMatchObject({ titulo: "Nova — Show #12", subtitulo: "Arena, São Paulo", linkTo: "/tours/$nome" });
    expect(evs.map((e) => textoEvento(e, AGORA))).toEqual([
      { titulo: "Red Carpet", apoio: "Empire TV · hoje 20:00" },
      { titulo: "Cerimônia", apoio: "Empire TV · 02/12 21:30" },
      { titulo: "Neon Tour · São Paulo", apoio: "Show 12 · 05/12" },
    ]);
  });

  test("eventos: falha de uma fonte (null) não derruba a outra", () => {
    expect(montarProximosEventos(null, { success: true, data: [{ id: "1", titulo: "T", data: "01/12/2026" }] })).toHaveLength(1);
    expect(montarProximosEventos(null, null)).toEqual([]);
  });
});
