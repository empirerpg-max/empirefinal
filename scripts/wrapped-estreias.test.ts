// Melhor estreia de single (pedido do dono, 25/12): quanto o single fez na
// primeira semana, contada da semana em que virou single. "Marilyn Monroe",
// "Hot Lens 70mm" e "Prize of the Year" já estavam no chart de 2025 como faixa
// de álbum: a primeira aparição delas não é a estreia do single.
// Uso: bun test scripts/wrapped-estreias.test.ts
import { expect, test } from "bun:test";
import type { ChartWrapped, LinhaAno } from "../backend/src/services/wrapped/apuracao";
import { CATEGORIAS, recortesDe } from "../backend/src/services/wrapped/categorias";
import { apurarTudo } from "../backend/src/services/wrapped/edicao";
import { valorDaFaixa } from "../backend/src/services/wrapped/playlists";
import { SINGLES_DO_ANO } from "../backend/src/services/wrapped/singles";
import { numeroDoPremio } from "../src/lib/wrapped";

const l = (chart: ChartWrapped, titulo: string, data: string, pos: number, valor: number): LinhaAno => ({ chart, titulo, data, pos, valor, genero: null });
const linhas = [
  // Faixa de álbum até 04/02; single em 11/02. A semana maior, 24/02, não é a estreia.
  l("SPOTIFY", "EVA - Hot Lens 70mm", "04/02/2026", 9, 51_000_000),
  l("SPOTIFY", "EVA - Hot Lens 70mm", "11/02/2026", 1, 484_944_933),
  l("SPOTIFY", "EVA - Hot Lens 70mm", "24/02/2026", 1, 499_700_000),
  l("APPLE MUSIC", "EVA - Hot Lens 70mm", "04/02/2026", 5, 8_200_000),
  l("APPLE MUSIC", "EVA - Hot Lens 70mm", "11/02/2026", 7, 7_472_475),
  // O clipe saiu uma semana depois do single.
  l("SPOTIFY", "TED - Prize of the Year", "20/01/2026", 1, 257_613_008),
  l("YOUTUBE", "TED - Prize of the Year", "27/01/2026", 1, 136_717_701),
  // Nunca foi single.
  l("SPOTIFY", "Rayna - Locomotive", "03/03/2026", 2, 900_000_000),
  // Single banido.
  l("APPLE MUSIC", "Jessica Johnson - Nobody's Wife", "04/11/2026", 2, 18_450_000),
];
const podio = (id: string, de = linhas) =>
  apurarTudo(de, new Set(), new Map()).filter((r) => r.categoria === id && r.recorte === "geral").map((r) => [r.rotulo, r.valor, JSON.parse(r.detalhe!).nota]);

test("vale a semana em que virou single, não a aparição como faixa nem o pico", () => {
  expect(podio("spotify-estreia")).toEqual([
    ["EVA - Hot Lens 70mm", 484_944_933, "nº 1, semana de 11/02"],
    ["TED - Prize of the Year", 257_613_008, "nº 1, semana de 20/01"],
  ]);
  expect(podio("apple-estreia")).toEqual([["EVA - Hot Lens 70mm", 7_472_475, "nº 7, semana de 11/02"]]);
});

test("no YouTube, a estreia é a do clipe", () => {
  expect(podio("youtube-estreia")).toEqual([["TED - Prize of the Year", 136_717_701, "nº 1, semana de 27/01"]]);
});

test("Spotify e Apple Music somam a mesma semana", () => {
  expect(podio("streaming-estreia")).toEqual([
    ["EVA - Hot Lens 70mm", 492_417_408, "484,9 mi no Spotify, 7,5 mi no Apple Music, semana de 11/02"],
    ["TED - Prize of the Year", 257_613_008, "257,6 mi no Spotify, semana de 20/01"],
  ]);
});

test("ano sem lista de singles não premia ninguém", () => {
  expect(podio("spotify-estreia", [l("SPOTIFY", "EVA - Hot Lens 70mm", "06/01/2027", 1, 9)])).toEqual([]);
});

test("as quatro vêm depois das do ano, que é a ordem dos vídeos", () => {
  const novas = CATEGORIAS.slice(22, 26);
  expect(novas.map((c) => c.id)).toEqual(["spotify-estreia", "apple-estreia", "youtube-estreia", "streaming-estreia"]);
  for (const c of novas) expect([c.medida, recortesDe(c).length]).toEqual(["estreia", 10]);
});

test("o número sai como volume, no app e na playlist", () => {
  expect(numeroDoPremio(484_944_933, "estreia")).toBe("484,9 mi");
  expect(valorDaFaixa(484_944_933, "estreia")).toBe("484,9 mi");
});

test("a lista tem data de semana do ano e não repete single", () => {
  for (const [ano, singles] of Object.entries(SINGLES_DO_ANO))
    for (const [titulo, semana] of Object.entries(singles)) expect([titulo, semana.slice(0, 4), /^\d{4}-\d\d-\d\d$/.test(semana)]).toEqual([titulo, ano, true]);
});
