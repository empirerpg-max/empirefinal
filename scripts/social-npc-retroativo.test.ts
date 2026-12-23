import { test, expect, beforeEach } from "bun:test";
// Task 4 do elenco de NPCs: curtidas retroativas nos posts antigos ao ligar as curtidas automáticas.
// Uso: bash scripts/rodar-testes-isolados.sh scripts/social-npc-retroativo.test.ts
import { instalarFakeD1 } from "./helpers/fakeD1";
import { curtidasNpcVisiveis } from "../src/lib/social/npc/engajamento";
const R = new URL("../backend/src/", import.meta.url).pathname;
const S = await import(R + "services/socialDbService.ts");
const N = await import(R + "services/socialNpcDb.ts");
const A = await import(R + "services/socialNpcAdmin.ts");

const AGORA = Date.parse("2026-12-22T12:00:00Z");
const DOIS_DIAS = 2 * 86_400_000;
let sqlite: ReturnType<typeof instalarFakeD1>;
let kv: Map<string, string>;
let consultas: number;

/** Conta idas ao D1: cada run/all/first e cada batch valem 1. */
function contarConsultas() {
  const d = (globalThis as any).__CATALOGO_DB__;
  const { prepare, batch } = d;
  const contar = (st: any): any => ({
    bind: (...v: unknown[]) => contar(st.bind(...v)),
    run: () => (consultas++, st.run()),
    all: () => (consultas++, st.all()),
    first: () => (consultas++, st.first()),
    cru: st,
  });
  d.prepare = (s: string) => contar(prepare(s));
  d.batch = (st: any[]) => (consultas++, batch(st.map((x) => x.cru ?? x)));
}

let linha = 1;
const perfil = (artista: string, rede: string, tg = "77", seguidores = 0) =>
  sqlite
    .query(
      "INSERT INTO social_perfil (artista, rede, artista_norm, rede_norm, telegram_id, seguidores_fixo, linha) VALUES (?, ?, ?, ?, ?, ?, ?)",
    )
    .run(artista, rede, artista.toLowerCase(), rede.toLowerCase(), tg, seguidores, ++linha);
const post = (id: string, autor: string, tipo = "Instagram", subtipo = "") =>
  sqlite
    .query(
      "INSERT INTO social_post (id, tipo, subtipo, autor, autor_norm, linha) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .run(id, tipo, subtipo, autor, autor.toLowerCase(), ++linha);
const metas = () =>
  sqlite.query("SELECT * FROM social_npc_post ORDER BY post_id").all() as Record<string, any>[];

beforeEach(async () => {
  sqlite = instalarFakeD1();
  S._zerarCacheSocialParaTeste();
  kv = new Map();
  (globalThis as Record<string, unknown>).__FLAGS_KV__ = {
    get: async (k: string) => kv.get(k) ?? null,
    put: async (k: string, v: string) => void kv.set(k, v),
    delete: async (k: string) => void kv.delete(k),
  };
  await S.garantirTabelasSocial();
  perfil("Nova Valente", "Instagram");
  perfil("Pitchfork", "Instagram", "Todos", 10_000);
  // 100 curtidas reais => 1.500 seguidores (peso C = 15)
  sqlite
    .query(
      "INSERT INTO social_contador (artista, rede, posts, curtidas, comentarios, reposts) VALUES ('nova valente', 'instagram', 0, 100, 0, 0)",
    )
    .run();
  post("a-1", "Nova Valente");
  post("a-2", "Nova Valente");
  post("a-3", "Nova Valente");
  post("m-1", "Pitchfork");
  post("s-1", "Nova Valente", "Instagram", "Story");
  post("b-1", "Pseudônimo Blackout");
  post("r-1", "Nova Valente", "Twitter"); // sem perfil nessa rede
  post("j-1", "Nova Valente");
  sqlite
    .query(
      "INSERT INTO social_npc_post (post_id, modo, artista, rede, curtidas_total, gerado_em_ms) VALUES ('j-1', 'fa', 'Nova Valente', 'Instagram', 7, 123)",
    )
    .run();
  contarConsultas();
  consultas = 0;
});

test("só os posts de artista sem meta ganham curtidas, já inteiras", async () => {
  expect(await N.aplicarCurtidasRetroativas(AGORA, () => 0.5)).toEqual({ posts: 3 });
  expect(consultas).toBeLessThanOrEqual(5);
  const linhas = metas();
  expect(linhas.map((l) => l.post_id)).toEqual(["a-1", "a-2", "a-3", "j-1"]);
  expect(linhas[3]).toMatchObject({ modo: "fa", curtidas_total: 7, gerado_em_ms: 123 });
  for (const l of linhas.slice(0, 3)) {
    expect(l).toMatchObject({
      modo: "nenhum",
      artista: "Nova Valente",
      rede: "Instagram",
      impacto: 5,
      comentarios_total: 0,
    });
    expect(l.curtidas_total).toBeGreaterThan(0);
    expect(l.gerado_em_ms).toBeLessThanOrEqual(AGORA - DOIS_DIAS);
    expect(curtidasNpcVisiveis(l.curtidas_total, l.gerado_em_ms, AGORA)).toBe(l.curtidas_total);
  }
});

test("rodar de novo não duplica nem muda totais", async () => {
  await N.aplicarCurtidasRetroativas(AGORA, () => 0.5);
  const antes = metas();
  expect(await N.aplicarCurtidasRetroativas(AGORA, () => 0.9)).toEqual({ posts: 0 });
  expect(metas()).toEqual(antes);
});

test("ligar curtidasLigado aplica o retroativo; salvar de novo ligado não", async () => {
  await A.gravarConfigNpc({ curtidasLigado: true });
  expect(metas().length).toBe(4);
  post("a-4", "Nova Valente");
  await A.gravarConfigNpc({ curtidasLigado: true, postsPorRodada: 3 });
  expect(metas().length).toBe(4);
  await A.gravarConfigNpc({ curtidasLigado: false });
  expect(metas().length).toBe(4);
});

test("falha no retroativo não impede salvar a configuração", async () => {
  sqlite.query("DROP TABLE social_npc_post").run();
  const avisos: unknown[] = [];
  const warn = console.warn;
  console.warn = (...a: unknown[]) => void avisos.push(a);
  try {
    expect((await A.gravarConfigNpc({ curtidasLigado: true })).curtidasLigado).toBe(true);
  } finally {
    console.warn = warn;
  }
  expect(avisos.length).toBe(1);
  expect(JSON.parse(kv.get("ia-social-config")!).curtidasLigado).toBe(true);
});
