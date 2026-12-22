import { test, expect, describe } from "bun:test";
// Task 6 do elenco de NPCs: checagem dos lotes escritos à mão (spec de 22/12, "O elenco (~500)").
// Uso: bun test scripts/social-npc-elenco.test.ts
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ELENCO } from "../src/lib/social/npc/elenco";
import type { NpcElenco, TomNpc } from "../src/lib/social/npc/torcidas";

const PASTA = join(import.meta.dir, "../src/lib/social/npc/elenco");
const RESERVADOS: string[] = JSON.parse(
  readFileSync(join(import.meta.dir, "dados/npc-nomes-reservados.json"), "utf8"),
);
const LOTES = readdirSync(PASTA)
  .filter((f) => /^lote-\d{2}\.json$/.test(f))
  .sort()
  .map((arquivo) => ({
    arquivo,
    numero: Number(arquivo.slice(5, 7)),
    npcs: JSON.parse(readFileSync(join(PASTA, arquivo), "utf8")) as NpcElenco[],
  }));

const TONS: TomNpc[] = [
  "elogia-tudo",
  "fa-exigente",
  "ironico",
  "debochado",
  "desanimado",
  "analitico",
  "fofoqueiro",
  "nostalgico",
  "fofo",
  "polemico",
];
const GENEROS = ["POP", "LATIN", "ALTERNATIVE/ROCK", "RAP/HIP-HOP", "R&B", "DANCE/ELECTRONIC"];
const FOTO = /^https:\/\/picsum\.photos\/id\/\d+\/200\/200$/;

const norm = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
const repetidos = (valores: string[]) => valores.filter((v, i) => valores.indexOf(v) !== i);
const contar = <T>(lista: T[], cond: (x: T) => boolean) => lista.filter(cond).length;

test("o índice junta todos os lotes, na ordem", () => {
  expect(LOTES.length).toBeGreaterThan(0);
  expect(ELENCO.map((p) => p.id)).toEqual(LOTES.flatMap((l) => l.npcs.map((p) => p.id)));
});

test("id, @ e nome não se repetem", () => {
  expect(repetidos(ELENCO.map((p) => p.id))).toEqual([]);
  expect(repetidos(ELENCO.map((p) => norm(p.handle)))).toEqual([]);
  expect(repetidos(ELENCO.map((p) => norm(p.nome)))).toEqual([]);
});

test("nenhum NPC usa nome de artista do jogo", () => {
  const reservados = new Set(RESERVADOS.map(norm));
  expect(ELENCO.filter((p) => reservados.has(norm(p.nome))).map((p) => p.nome)).toEqual([]);
});

test("campos no formato certo", () => {
  const ruins = ELENCO.flatMap((p) => {
    const erros: string[] = [];
    if (!/^npc-\d{3}$/.test(p.id)) erros.push("id");
    if (!p.nome?.trim()) erros.push("nome");
    if (!/^[A-Za-z0-9._]{3,30}$/.test(p.handle)) erros.push("handle");
    if (!p.bio?.trim() || p.bio.length > 160) erros.push("bio");
    if (!p.estilo || p.estilo.trim().length < 20) erros.push("estilo");
    if (![1, 2, 3, 4, 5].includes(p.escrita)) erros.push("escrita");
    if (!TONS.includes(p.tom)) erros.push("tom");
    if (![1, 2, 3, 4, 5].includes(p.tendencia)) erros.push("tendencia");
    if (![1, 2, 3].includes(p.verbosidade)) erros.push("verbosidade");
    if (!(p.atividade >= 0.1 && p.atividade <= 1)) erros.push("atividade");
    const g = p.gosto_generos ?? [];
    if (g.length < 1 || g.length > 3 || repetidos(g).length || g.some((x) => !GENEROS.includes(x)))
      erros.push("gosto_generos");
    if (p.foto !== "" && !FOTO.test(p.foto)) erros.push("foto");
    return erros.length ? [`${p.id}: ${erros.join(", ")}`] : [];
  });
  expect(ruins).toEqual([]);
});

test("estilo, bio e foto são de um NPC só", () => {
  expect(repetidos(ELENCO.map((p) => norm(p.estilo)))).toEqual([]);
  expect(repetidos(ELENCO.map((p) => norm(p.bio)))).toEqual([]);
  expect(repetidos(ELENCO.map((p) => p.foto).filter(Boolean))).toEqual([]);
});

describe.each(LOTES)("$arquivo", ({ numero, npcs }) => {
  test("50 NPCs com os ids do lote", () => {
    const base = (numero - 1) * 50;
    expect(npcs.map((p) => p.id)).toEqual(
      Array.from({ length: 50 }, (_, i) => `npc-${String(base + i + 1).padStart(3, "0")}`),
    );
  });

  test("cotas de escrita e foto", () => {
    expect([1, 2, 3, 4, 5].map((e) => contar(npcs, (p) => p.escrita === e))).toEqual([
      6, 12, 18, 9, 5,
    ]);
    expect(contar(npcs, (p) => p.foto === "")).toBe(15);
  });

  test("tons, gêneros e tendências espalhados", () => {
    for (const tom of TONS) {
      const n = contar(npcs, (p) => p.tom === tom);
      expect(n, tom).toBeGreaterThan(0);
      // Lotes 09 e 10 podem ir a 9 para equilibrar o elenco inteiro.
      expect(n, tom).toBeLessThanOrEqual(numero >= 9 ? 9 : 7);
    }
    for (const g of GENEROS) {
      expect(
        contar(npcs, (p) => p.gosto_generos.includes(g)),
        g,
      ).toBeGreaterThanOrEqual(5);
    }
    for (const t of [1, 2, 3, 4, 5]) {
      expect(contar(npcs, (p) => p.tendencia === t)).toBeGreaterThan(0);
    }
  });
});

// Só vale com o elenco inteiro: enquanto faltam lotes, as cotas por lote acima seguram a mistura.
describe.skipIf(ELENCO.length < 480)("elenco completo", () => {
  const fracao = (cond: (p: NpcElenco) => boolean) => contar(ELENCO, cond) / ELENCO.length;

  test("entre 480 e 520 NPCs", () => {
    expect(ELENCO.length).toBeGreaterThanOrEqual(480);
    expect(ELENCO.length).toBeLessThanOrEqual(520);
  });

  test("distribuição de escrita (±4 pontos)", () => {
    for (const [escrita, alvo] of [
      [1, 0.12],
      [2, 0.25],
      [3, 0.35],
      [4, 0.18],
      [5, 0.1],
    ] as const) {
      expect(Math.abs(fracao((p) => p.escrita === escrita) - alvo)).toBeLessThanOrEqual(0.04);
    }
  });

  test("nenhum tom acima de 15% e todos os gêneros presentes", () => {
    for (const tom of TONS) expect(fracao((p) => p.tom === tom)).toBeLessThanOrEqual(0.15);
    for (const g of GENEROS) expect(ELENCO.some((p) => p.gosto_generos.includes(g))).toBe(true);
  });

  test("25% a 35% sem foto", () => {
    const semFoto = fracao((p) => p.foto === "");
    expect(semFoto).toBeGreaterThanOrEqual(0.25);
    expect(semFoto).toBeLessThanOrEqual(0.35);
  });
});
