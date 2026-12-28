// As cinco categorias que entraram depois das 49 (pedidos do dono): Artista Revelação, Parceria do Ano,
// Maior Salto e Melhor Semana de um Álbum em 26/12, Os Cinco nº 1 em 28/12.
// Uso: bun test scripts/wrapped-extras.test.ts
import { expect, test } from "bun:test";
import type { ChartWrapped, LinhaAno } from "../backend/src/services/wrapped/apuracao";
import { CATEGORIAS, recortesDe } from "../backend/src/services/wrapped/categorias";
import { apurarTudo } from "../backend/src/services/wrapped/edicao";
import { veteranos, type LinhaAnterior } from "../backend/src/services/wrapped/historia";
import { anosDosArtistas } from "../backend/src/services/wrapped/individual";
import { valorDaFaixa } from "../backend/src/services/wrapped/playlists";
import { numeroDoPremio } from "../src/lib/wrapped";

const HOT = "BILLBOARD HOT 100";
const l = (chart: ChartWrapped, titulo: string, data: string, pos: number, valor = 1): LinhaAno => ({ chart, titulo, data, pos, valor, genero: null });
const antes = (titulo: string, chart = HOT): LinhaAnterior => ({ ano: "2025", chart, titulo, melhor: 1, soma: 1 });
const podio = (linhas: LinhaAno[], id: string, velhos?: ReadonlySet<string>, cad = new Set<string>()) =>
  apurarTudo(linhas, cad, new Map(), velhos).filter((r) => r.categoria === id && r.recorte === "geral").map((r) => [r.rotulo, r.valor, JSON.parse(r.detalhe ?? "{}").nota]);

test("Revelação: só quem nunca tinha aparecido nos charts, com os pontos do Artista do Ano", () => {
  const linhas = [
    l(HOT, "TED - Prize of the Year", "20/01/2026", 1),
    l(HOT, "Hyun - BackstreetBoy", "20/01/2026", 2),
    l(HOT, "Cowboy Fresh - Pero Tú", "20/01/2026", 5),
  ];
  const velhos = veteranos([antes("TED - Solivagant", "SPOTIFY")], new Set());
  expect(podio(linhas, "artista-revelacao", velhos)).toEqual([["Hyun", 80, "1 obra"], ["Cowboy Fresh", 60, "1 obra"]]);
  const doAno = podio(linhas, "artista-do-ano", velhos);
  for (const [nome, pontos] of podio(linhas, "artista-revelacao", velhos)) expect(doAno.find(([n]) => n === nome)![1]).toBe(pontos);
});

test("Revelação: quem já estava numa dupla não é estreante, e o 60º lugar geral ainda concorre", () => {
  const cad = new Set(["SA5M & MOON GIRLS", "SA5M", "MOON GIRLS"]);
  expect([...veteranos([antes("SA5M & Moon Girls - Rover")], cad)].sort()).toEqual(["MOON GIRLS", "SA5M", "SA5M & MOON GIRLS"]);
  // 60 veteranos na frente: o corte dos 50 não pode apagar o estreante.
  const nomes = Array.from({ length: 60 }, (_, i) => `Veterano ${String.fromCharCode(65 + (i % 26))}${i}`);
  const linhas = [...nomes.map((n, i) => l(HOT, `${n} - Hit`, "20/01/2026", i + 1)), l(HOT, "Hyun - BackstreetBoy", "20/01/2026", 90)];
  expect(podio(linhas, "artista-revelacao", veteranos(nomes.map((n) => antes(`${n} - Hit`)), new Set())).map(([n]) => n)).toEqual(["Hyun"]);
});

test("sem o histórico, a Revelação sai vazia em vez de premiar veterano", () => {
  expect(podio([l(HOT, "TED - Prize of the Year", "20/01/2026", 1)], "artista-revelacao")).toEqual([]);
});

test("Parceria: a mesma régua da Música do Ano, só com mais de um artista", () => {
  const linhas = [
    l(HOT, "TED - Prize of the Year", "20/01/2026", 1),
    l(HOT, "TED x BREMM - Only Option", "20/01/2026", 2),
    l(HOT, "Angela - Jukebox Lover (feat. Tyler)", "20/01/2026", 5),
    l(HOT, "Louise - Storm (with BREMM)", "20/01/2026", 15),
    l(HOT, "Mark - Home (Remix)", "20/01/2026", 3),
    l("SPOTIFY", "Rayna & Paul Carter - Kids", "20/01/2026", 1),
  ];
  expect(podio(linhas, "parceria-do-ano").map(([t, v]) => [t, v])).toEqual([
    ["TED x BREMM - Only Option", 80],
    ["Angela - Jukebox Lover (feat. Tyler)", 60],
    ["Louise - Storm (with BREMM)", 40],
  ]);
});

test("Maior Salto: a maior subida entre semanas seguidas; voltar ao chart não é salto", () => {
  const cheio = (data: string) => l(HOT, "TED - Fixo", data, 50);
  const linhas = [
    ...["21/04/2026", "28/04/2026", "05/05/2026", "12/05/2026"].map(cheio),
    l(HOT, "Rayna - Boys", "28/04/2026", 93),
    l(HOT, "Rayna - Boys", "05/05/2026", 2),
    l(HOT, "Rayna - Boys", "12/05/2026", 1),
    // Saiu uma semana e voltou: 99 → 1 não é subida de uma semana para a outra.
    l(HOT, "Marco - Volta", "21/04/2026", 99),
    l(HOT, "Marco - Volta", "05/05/2026", 1),
    // Empatam em 80: vence quem chegou mais alto.
    l(HOT, "SA5M - Bimbofication", "28/04/2026", 90),
    l(HOT, "SA5M - Bimbofication", "05/05/2026", 10),
    l(HOT, "SA5M - Supermodel", "28/04/2026", 84),
    l(HOT, "SA5M - Supermodel", "05/05/2026", 4),
  ];
  expect(podio(linhas, "maior-salto")).toEqual([
    ["Rayna - Boys", 91, "do 93º ao 2º lugar, semana de 05/05"],
    ["SA5M - Supermodel", 80, "do 84º ao 4º lugar, semana de 05/05"],
    ["SA5M - Bimbofication", 80, "do 90º ao 10º lugar, semana de 05/05"],
  ]);
  expect(numeroDoPremio(91, "salto")).toBe("91");
  expect(valorDaFaixa(91, "salto")).toBe("91 posições");
});

test("Melhor Semana de um Álbum: a maior semana de vendas, com a posição e a data", () => {
  const linhas = [
    l("BILLBOARD 200", "TED - end of route", "16/12/2026", 2, 900_000),
    l("BILLBOARD 200", "TED - end of route", "23/12/2026", 1, 1_350_000),
    l("BILLBOARD 200", "Emma - SANTISSIMA", "16/09/2026", 1, 868_000),
  ];
  expect(podio(linhas, "album-semana")).toEqual([
    ["TED - end of route", 1_350_000, "nº 1, semana de 23/12"],
    ["Emma - SANTISSIMA", 868_000, "nº 1, semana de 16/09"],
  ]);
});

test("Os Cinco nº 1: só a semana em que a música liderou os cinco charts, pelos streams dela", () => {
  const nas = (titulo: string, data: string, spotify: number, fora?: ChartWrapped) =>
    (["BILLBOARD HOT 100", "SPOTIFY", "APPLE MUSIC", "YOUTUBE", "DIGITAL SALES"] as const).map((c) =>
      l(c, titulo, data, c === fora ? 2 : 1, c === "SPOTIFY" ? spotify : c === "APPLE MUSIC" ? 10_000_000 : 5));
  const linhas = [
    ...nas("Hayley Wonderwall - Beautiful Distortion", "25/11/2026", 200_000_000),
    ...nas("Eduarda Papper - Theatrical", "09/12/2026", 280_000_000),
    ...nas("Eduarda Papper - Theatrical", "16/12/2026", 380_000_000),
    // A maior semana dela não conta: faltou o Apple Music.
    ...nas("Eduarda Papper - Theatrical", "23/12/2026", 900_000_000, "APPLE MUSIC"),
    ...nas("Rose Thompson - Marilyn Monroe", "14/04/2026", 999_000_000, "APPLE MUSIC"),
  ];
  expect(podio(linhas, "cinco-numero-1")).toEqual([
    ["Eduarda Papper - Theatrical", 390_000_000, "2 semanas nº 1 nos cinco, semana de 16/12"],
    ["Hayley Wonderwall - Beautiful Distortion", 210_000_000, "1 semana nº 1 nos cinco, semana de 25/11"],
  ]);
  expect(recortesDe(CATEGORIAS.find((c) => c.id === "cinco-numero-1")!)).toEqual(["geral"]);
});

test("entram no fim da lista: a numeração dos 49 vídeos não muda", () => {
  expect(CATEGORIAS.length).toBe(54);
  expect(CATEGORIAS.slice(-5).map((c) => c.rotulo)).toEqual(["Artista Revelação", "Parceria do Ano", "Maior Salto", "Melhor Semana de um Álbum", "Os Cinco nº 1"]);
  // Parceria tem mais de um artista: "a parceria feminina" seria só o primeiro nome.
  expect(recortesDe(CATEGORIAS.find((c) => c.id === "parceria-do-ano")!)).not.toContain("feminino");
});

test("no ano de cada artista, só a Revelação aparece: as de obra não viram \"minha maior\"", () => {
  const linhas = [l(HOT, "Hyun - BackstreetBoy", "20/01/2026", 90), l(HOT, "Hyun - BackstreetBoy", "27/01/2026", 2)];
  const hyun = anosDosArtistas(linhas, apurarTudo(linhas, new Set(), new Map(), new Set()), new Set(), () => "").find((a) => a.rotulo === "Hyun")!;
  expect(hyun.colocacoes.find((c) => c.categoria === "artista-revelacao")?.pos).toBe(1);
  expect(hyun.maiores.map((m) => m.categoria).filter((c) => ["parceria-do-ano", "maior-salto", "album-semana", "cinco-numero-1"].includes(c))).toEqual([]);
});
