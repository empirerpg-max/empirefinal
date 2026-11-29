// Cliente do Beta que cruza títulos dos charts com o catálogo tocável.
// Uso: bash scripts/rodar-testes-isolados.sh scripts/beta-tocaveis.test.ts
import { test, expect, beforeEach, afterEach } from "bun:test";
import { ligarTitulosNoCatalogo, limparCacheTocaveis } from "../src/lib/beta/tocaveis";

const fetchOriginal = globalThis.fetch;
let chamadas: { titulos: string[] }[] = [];

function falso(impl: (titulos: string[]) => Response | Promise<Response>) {
  globalThis.fetch = (async (_url: any, init: any) => {
    const corpo = JSON.parse(init.body);
    chamadas.push(corpo);
    return impl(corpo.titulos);
  }) as any;
}
const titulosN = (n: number) => Array.from({ length: n }, (_, i) => `Art - Musica ${i}`);
const respostaTocavel = (titulos: string[]) =>
  new Response(
    JSON.stringify({
      faixas: titulos.map((t, i) =>
        i % 2 === 0
          ? { tocavel: true, musica: { id: `m${t}`, type: "musicas", title: t, artist: "Art", audioUrl: "a.mp3" }, capa_url: null }
          : { tocavel: false, musica: null, capa_url: null },
      ),
    }),
    { status: 200 },
  );

beforeEach(() => {
  limparCacheTocaveis();
  chamadas = [];
});
afterEach(() => {
  globalThis.fetch = fetchOriginal;
});

test("250 títulos viram 2 chamadas (200 + 50) e só os tocáveis viram faixa", async () => {
  falso(respostaTocavel);
  const r = await ligarTitulosNoCatalogo(titulosN(250));
  expect(chamadas.map((c) => c.titulos.length)).toEqual([200, 50]);
  expect(r.length).toBe(250);
  expect(r[0]?.titulo).toBe("Art - Musica 0");
  expect(r[0]?.audio_url ?? r[0]?.stream_url ?? r[0]?.drive_url ?? r[0]?.url).toBeTruthy();
  expect(r[1]).toBeNull();
});

test("rede falhando devolve 250 nulos sem lançar", async () => {
  globalThis.fetch = (async () => {
    throw new Error("rede");
  }) as any;
  const r = await ligarTitulosNoCatalogo(titulosN(250));
  expect(r.length).toBe(250);
  expect(r.every((x) => x === null)).toBe(true);
});

test("resposta 503 devolve nulos e não guarda no cache", async () => {
  falso(() => new Response("{}", { status: 503 }));
  const t = titulosN(3);
  expect((await ligarTitulosNoCatalogo(t)).every((x) => x === null)).toBe(true);
  falso(respostaTocavel);
  const r = await ligarTitulosNoCatalogo(t);
  expect(r[0]).not.toBeNull();
});

test("segunda chamada com os mesmos títulos não chama fetch", async () => {
  falso(respostaTocavel);
  const t = titulosN(10);
  const a = await ligarTitulosNoCatalogo(t);
  const n = chamadas.length;
  const b = await ligarTitulosNoCatalogo(t);
  expect(chamadas.length).toBe(n);
  expect(b).toEqual(a);
});

test("lista vazia não chama fetch", async () => {
  falso(respostaTocavel);
  expect(await ligarTitulosNoCatalogo([])).toEqual([]);
  expect(chamadas.length).toBe(0);
});

test("pedido em andamento é reaproveitado: A → B → A antes da resposta não refaz o POST de A", async () => {
  let soltar!: () => void;
  const portao = new Promise<void>((r) => (soltar = r));
  falso(async (titulos) => {
    await portao;
    return respostaTocavel(titulos);
  });
  const a = titulosN(4);
  const b = ["Outro - X", "Outro - Y"];
  const p1 = ligarTitulosNoCatalogo(a);
  const p2 = ligarTitulosNoCatalogo(b);
  const p3 = ligarTitulosNoCatalogo([...a, "Outro - X"]);
  soltar();
  const [r1, , r3] = await Promise.all([p1, p2, p3]);
  expect(chamadas.map((c) => c.titulos)).toEqual([a, b]);
  expect(r3.slice(0, 4)).toEqual(r1);
  expect(r3[4]).not.toBeNull();
});

test("falha em andamento não fica guardada: o próximo pedido tenta de novo", async () => {
  falso(() => new Response("{}", { status: 503 }));
  const t = titulosN(2);
  const [x, y] = await Promise.all([ligarTitulosNoCatalogo(t), ligarTitulosNoCatalogo(t)]);
  expect(x.every((v) => v === null) && y.every((v) => v === null)).toBe(true);
  expect(chamadas.length).toBe(1);
  falso(respostaTocavel);
  expect((await ligarTitulosNoCatalogo(t))[0]).not.toBeNull();
  expect(chamadas.length).toBe(2);
});
