import { test, expect } from "bun:test";
// Task 5 do elenco de NPCs: rivalidades e mapa fixo de torcidas. Tudo puro, elenco sintético.
// Uso: bun test scripts/social-npc-torcidas.test.ts
import { RIVALIDADES, AMIZADES } from "../src/lib/social/npc/rivalidades";
import {
  montarMapaTorcidas,
  torcidaParaNovoArtista,
  type NpcElenco,
  type TomNpc,
} from "../src/lib/social/npc/torcidas";
import type { Relacao } from "../src/lib/social/npc/geracao";

const GENEROS = ["POP", "R&B", "LATIN", "RAP/HIP-HOP", "DANCE/ELECTRONIC", "ALTERNATIVE/ROCK"];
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

const elenco: NpcElenco[] = Array.from({ length: 500 }, (_, i) => ({
  id: `npc-${String(i).padStart(3, "0")}`,
  nome: `NPC ${i}`,
  handle: `npc${i}`,
  bio: "",
  estilo: "",
  escrita: ((i % 5) + 1) as NpcElenco["escrita"],
  tom: TONS[i % TONS.length]!,
  tendencia: (((i * 3) % 5) + 1) as NpcElenco["tendencia"],
  verbosidade: ((i % 3) + 1) as NpcElenco["verbosidade"],
  atividade: 0.2 + ((i * 7) % 9) / 10,
  gosto_generos: i % 4 === 0 ? [GENEROS[i % 6]!, GENEROS[(i + 2) % 6]!] : [GENEROS[i % 6]!],
  foto: "",
}));

const nomes = [...new Set([...RIVALIDADES, ...AMIZADES].flatMap((p) => [p.a, p.b]))];
while (nomes.length < 40) nomes.push(`Novato ${nomes.length}`);
const GENEROS_ARTISTA = ["Pop", "Hip-Hop", "R&B", "Latin", "Rock", "Electronic", "Country"];
const artistas = nomes.map((nome, i) => ({
  nome,
  genero: GENEROS_ARTISTA[i % GENEROS_ARTISTA.length]!,
  seguidores:
    nome === "TED"
      ? 40_000_000
      : nome.startsWith("Novato")
        ? 5_000 + i
        : 200_000 * (1 + ((i * 11) % 30)),
}));

const SEMENTES = [1, 7, 2026, 99999];
const mapas = SEMENTES.map((semente) => montarMapaTorcidas({ elenco, artistas, semente }));

const quem = (r: Relacao[], artista: string, lado: "fa" | "hater") =>
  new Set(r.filter((x) => x.artista === artista && x.lado === lado).map((x) => x.npc_id));
const fracao = (parte: Set<string>, todo: Set<string>) =>
  [...parte].filter((id) => todo.has(id)).length / parte.size;

test("valores do spec", () => {
  expect(RIVALIDADES.length).toBe(20);
  expect(AMIZADES.length).toBe(11);
  expect(RIVALIDADES).toContainEqual({ a: "Samantha Cooper", b: "SA5M", peso: 100 });
  expect(RIVALIDADES).toContainEqual({ a: "TED", b: "EVA", peso: 70 });
  expect(AMIZADES).toContainEqual({ a: "Matthew", b: "Alexxa Hills", peso: 6 });
});

test("determinístico: mesma semente, mesmo resultado (mesmo com a entrada em outra ordem)", () => {
  const outra = montarMapaTorcidas({
    elenco: [...elenco].reverse(),
    artistas: [...artistas].reverse(),
    semente: 7,
  });
  expect(outra).toEqual(mapas[1]!);
  expect(mapas[0]).not.toEqual(mapas[1]);
});

test("limites por NPC (até 8 fã, até 3 hater), sem fã e hater do mesmo artista, 4 a 6% neutros", () => {
  for (const r of mapas) {
    const chaves = r.map((x) => `${x.npc_id}|${x.artista}`);
    expect(new Set(chaves).size).toBe(chaves.length);
    for (const x of r) {
      expect(["fa", "hater"]).toContain(x.lado);
      expect([1, 2, 3]).toContain(x.intensidade);
    }
    for (const p of elenco) {
      const minhas = r.filter((x) => x.npc_id === p.id);
      const fa = minhas.filter((x) => x.lado === "fa").length;
      expect(fa).toBeLessThanOrEqual(8);
      expect(minhas.length - fa).toBeLessThanOrEqual(3);
      if (minhas.length) expect(fa).toBeGreaterThanOrEqual(1);
    }
    const neutros = 1 - new Set(r.map((x) => x.npc_id)).size / elenco.length;
    expect(neutros).toBeGreaterThanOrEqual(0.04);
    expect(neutros).toBeLessThanOrEqual(0.06);
  }
});

test("todo artista tem torcida mínima e o mais seguido tem mais fãs", () => {
  const ordenados = [...artistas].sort((a, b) => a.seguidores - b.seguidores);
  for (const r of mapas) {
    for (const a of artistas) {
      expect(quem(r, a.nome, "fa").size).toBeGreaterThanOrEqual(25);
      expect(quem(r, a.nome, "hater").size).toBeGreaterThanOrEqual(8);
    }
    expect(quem(r, ordenados.at(-1)!.nome, "fa").size).toBeGreaterThan(
      quem(r, ordenados[0]!.nome, "fa").size,
    );
  }
});

test("briga de fã-clube: haters vêm do fã-clube rival", () => {
  for (const r of mapas) {
    expect(
      fracao(quem(r, "Samantha Cooper", "hater"), quem(r, "SA5M", "fa")),
    ).toBeGreaterThanOrEqual(0.7);
    expect(
      fracao(quem(r, "SA5M", "hater"), quem(r, "Samantha Cooper", "fa")),
    ).toBeGreaterThanOrEqual(0.7);
    for (const a of artistas) {
      const rivais = RIVALIDADES.flatMap((p) =>
        p.a === a.nome ? [p.b] : p.b === a.nome ? [p.a] : [],
      );
      if (!rivais.length) continue;
      const fasRivais = new Set(rivais.flatMap((n) => [...quem(r, n, "fa")]));
      if (fracao(quem(r, a.nome, "hater"), fasRivais) >= 0.6) continue;
      // Abaixo disso só quando o fã-clube rival acabou: ninguém de lá ficou livre para ser hater.
      const amigos = AMIZADES.flatMap((p) =>
        p.a === a.nome ? [p.b] : p.b === a.nome ? [p.a] : [],
      );
      const fora = new Set([a.nome, ...amigos].flatMap((n) => [...quem(r, n, "fa")]));
      const jaHater = quem(r, a.nome, "hater");
      const livres = [...fasRivais].filter(
        (id) =>
          !fora.has(id) &&
          !jaHater.has(id) &&
          r.filter((x) => x.npc_id === id && x.lado === "hater").length < 2,
      );
      expect(livres).toEqual([]);
    }
  }
});

test("amigos não viram briga", () => {
  for (const r of mapas) {
    for (const { a, b } of AMIZADES) {
      for (const [x, y] of [
        [a, b],
        [b, a],
      ] as const) {
        expect(fracao(quem(r, x, "fa"), quem(r, y, "hater"))).toBeLessThanOrEqual(0.1);
      }
    }
  }
});

test("artista novo ganha torcida dos neutros e de quem gosta do gênero", () => {
  const relacoes = mapas[0]!;
  const artista = { nome: "Estreante", genero: "Latin", seguidores: 1_000 };
  const novas = torcidaParaNovoArtista({ elenco, relacoes, artista, semente: 7 });
  expect(novas).toEqual(torcidaParaNovoArtista({ elenco, relacoes, artista, semente: 7 }));
  const fas = quem(novas, "Estreante", "fa");
  const haters = quem(novas, "Estreante", "hater");
  expect(fas.size).toBeGreaterThanOrEqual(8);
  expect(haters.size).toBeGreaterThanOrEqual(3);
  expect(novas.length).toBe(fas.size + haters.size);
  const comLinha = new Set(relacoes.map((x) => x.npc_id));
  for (const id of [...fas, ...haters]) {
    const p = elenco.find((n) => n.id === id)!;
    expect(!comLinha.has(id) || p.gosto_generos.includes("LATIN")).toBe(true);
  }
  // Limites por NPC continuam valendo com as linhas antigas.
  const todas = [...relacoes, ...novas];
  for (const p of elenco) {
    const minhas = todas.filter((x) => x.npc_id === p.id);
    expect(minhas.filter((x) => x.lado === "fa").length).toBeLessThanOrEqual(8);
    expect(minhas.filter((x) => x.lado === "hater").length).toBeLessThanOrEqual(3);
  }
  // Rodar de novo com a torcida já gravada não cria nada.
  expect(torcidaParaNovoArtista({ elenco, relacoes: todas, artista, semente: 7 })).toEqual([]);
});

test("mesmo com o elenco lotado o artista novo ganha a torcida mínima", () => {
  const lotado: Relacao[] = elenco.flatMap((p) =>
    ["X", "Y", "Z"].map((artista) => ({
      npc_id: p.id,
      artista,
      lado: "fa" as const,
      intensidade: 1 as const,
      gancho: "",
    })),
  );
  const novas = torcidaParaNovoArtista({
    elenco,
    relacoes: lotado,
    artista: { nome: "Tarde", genero: "Pop", seguidores: 10 },
    semente: 3,
  });
  expect(quem(novas, "Tarde", "fa").size).toBeGreaterThanOrEqual(8);
  expect(quem(novas, "Tarde", "hater").size).toBeGreaterThanOrEqual(3);
});

test("haters crescem com a fama, mesmo com o fã-clube rival pequeno", () => {
  // Mark só briga com EVA: com EVA pequena, o resto da oposição vem do elenco em geral.
  const desiguais = artistas.map((x) => ({
    ...x,
    seguidores: x.nome === "Mark" ? 17_000_000 : x.nome === "EVA" ? 1_000 : x.seguidores,
  }));
  for (const semente of SEMENTES) {
    const r = montarMapaTorcidas({ elenco, artistas: desiguais, semente });
    const grande = quem(r, "Mark", "hater").size;
    expect(grande).toBeGreaterThanOrEqual(3 * quem(r, "Novato 30", "hater").size);
    expect(grande).toBeGreaterThanOrEqual(Math.round(0.35 * quem(r, "Mark", "fa").size));
    // O que havia de fã da EVA livre continua vindo primeiro.
    expect([...quem(r, "Mark", "hater")].some((id) => quem(r, "EVA", "fa").has(id))).toBe(true);
  }
});

test("artista novo entra na mesma escala de quem já está no mapa", () => {
  for (const seguidores of [200_000, 2_000_000, 40_000_000]) {
    const igual = artistas.find((x) => x.seguidores === seguidores)!;
    for (const [i, semente] of SEMENTES.entries()) {
      const relacoes = mapas[i]!;
      const artista = { nome: "Estreante", genero: igual.genero, seguidores };
      const novas = torcidaParaNovoArtista({ elenco, relacoes, artista, artistas, semente });
      for (const lado of ["fa", "hater"] as const) {
        const novo = quem(novas, "Estreante", lado).size;
        const antigo = quem(relacoes, igual.nome, lado).size;
        expect(novo).toBeGreaterThanOrEqual(antigo * 0.5);
        expect(novo).toBeLessThanOrEqual(antigo * 1.5);
      }
    }
  }
});

test("ampliação: parte do mapa que existe, ninguém troca de lado e só devolve linhas novas", () => {
  // Mapa "antigo" pequeno, como era antes de 23/12.
  const antigo = mapas[0]!.filter((_, i) => i % 3 === 0);
  const novas = montarMapaTorcidas({ elenco, artistas, semente: 11, existentes: antigo });
  const chave = (x: { npc_id: string; artista: string }) => `${x.npc_id}|${x.artista.toLowerCase()}`;
  const doAntigo = new Set(antigo.map(chave));
  expect(novas.some((x) => doAntigo.has(chave(x)))).toBe(false); // nada repetido nem trocado de lado
  const todas = [...antigo, ...novas];
  expect(new Set(todas.map(chave)).size).toBe(todas.length);
  for (const a of artistas) {
    expect(quem(todas, a.nome, "fa").size).toBeGreaterThanOrEqual(25);
    expect(quem(todas, a.nome, "hater").size).toBeGreaterThanOrEqual(8);
    for (const id of quem(todas, a.nome, "fa")) expect(quem(todas, a.nome, "hater").has(id)).toBe(false);
  }
  for (const p of elenco) {
    const minhas = todas.filter((x) => x.npc_id === p.id);
    expect(minhas.filter((x) => x.lado === "fa").length).toBeLessThanOrEqual(8);
    expect(minhas.filter((x) => x.lado === "hater").length).toBeLessThanOrEqual(3);
  }
});

// O mapa sai de arquivos gerados fora do Worker: o de 22/12 congelado e a ampliação por cima dele.
test("mapa gravado: o de 22/12 congelado e a ampliação de 23/12 é o montarMapaTorcidas por cima dele", async () => {
  const { ampliacaoDoArquivo, congelado } = await import("./npc-mapa-torcidas");
  const { MAPA_TORCIDAS } = await import("../src/lib/social/npc/elenco/mapa");
  const entrada = (await import("./dados/npc-artistas-mapa.json")).default;
  const gravado = await Bun.file(
    new URL("../src/lib/social/npc/elenco/mapa-torcidas-ampliacao.json", import.meta.url).pathname,
  ).text();
  expect(gravado).toBe(ampliacaoDoArquivo(entrada.artistas, congelado()));
  expect(congelado().length).toBe(1117);
  expect(MAPA_TORCIDAS.length).toBeGreaterThan(2500);
  expect(MAPA_TORCIDAS[0]).toMatchObject({ gancho: "" });
  const chaves = MAPA_TORCIDAS.map((r) => `${r.npc_id}|${r.artista}`);
  expect(new Set(chaves).size).toBe(chaves.length);
});

// Revisão final (22/12): o job do cron tem pouca CPU. Com o elenco real e o mapa inteiro, a torcida de
// um artista novo precisa sair barata (aquecido; medido em ~1,3 ms, antes ~6 ms).
test("torcidaParaNovoArtista com o elenco real e o mapa inteiro cabe no orçamento de CPU", async () => {
  const { ELENCO } = await import("../src/lib/social/npc/elenco");
  const { MAPA_TORCIDAS } = await import("../src/lib/social/npc/elenco/mapa");
  const { SEMENTE_TORCIDAS } = await import("../src/lib/social/npc/torcidas");
  const entrada = (await import("./dados/npc-artistas-mapa.json")).default;
  const tempos: number[] = [];
  for (let i = 0; i < 30; i++) {
    const t0 = performance.now();
    const novas = torcidaParaNovoArtista({
      elenco: ELENCO,
      relacoes: MAPA_TORCIDAS,
      artista: { nome: `Estreante ${i}`, genero: "POP", seguidores: 30_000_000 },
      artistas: entrada.artistas,
      semente: SEMENTE_TORCIDAS,
    });
    tempos.push(performance.now() - t0);
    expect(novas.length).toBeGreaterThan(0);
  }
  tempos.sort((x, y) => x - y);
  expect(tempos[15]!).toBeLessThan(4);
});
