import { test, expect } from "bun:test";
// O medidor de custo por rota (fase D, Task 1) tem de continuar MEDINDO.
// Um medidor que para de contar e devolve 0 em tudo passaria a aprovar
// qualquer piora, calado — é a pior falha possível numa fase de desempenho.
// Uso: bash scripts/rodar-testes-isolados.sh scripts/medir-custo-servidor.test.ts
const { ROTAS, medirTudo } = await import("./medir-custo-servidor.ts");

test("mede o achado A1 (sino): /api/notificacoes lê a aba Notificacoes INTEIRA", async () => {
  const [m] = await medirTudo("/api/notificacoes");
  expect(m.rota).toBe("/api/notificacoes");
  expect(m.status).toBe(200);
  expect(m.sheets).toBeGreaterThanOrEqual(1);
  expect(m.inteiras).toContain("Notificacoes");
});

test("mede o achado A2 (tópico do Fórum): 4 abas INTEIRAS numa chamada", async () => {
  const medidas = await medirTudo("/api/forum/comments");
  const frio = medidas[0];
  expect(frio.status).toBe(200);
  expect(frio.sheets).toBe(4);
  expect(frio.inteiras.sort()).toEqual(["Comentarios_Albuns", "Comentarios_MV", "Comentarios_Musicas", "Usuários"]);
  // A 2ª chamada sai de graça: é o cache de 15 s do isolate, não uma correção.
  expect(medidas[1].sheets).toBe(0);
});

test("toda rota da lista é de caminho de jogador e nenhuma é de admin", () => {
  expect(ROTAS.length).toBeGreaterThan(30);
  for (const { rota } of ROTAS) {
    expect(rota.startsWith("/api/")).toBe(true);
    expect(rota).not.toContain("/admin");
  }
});

test("rota que o roteador não atende aparece como -1, nunca como 0", async () => {
  const [m] = await medirTudo("/api/rota-que-nao-existe");
  expect(m).toBeUndefined(); // nem está na lista
  const todas = await medirTudo();
  for (const x of todas) {
    if (x.status === null) expect(x.sheets).toBe(-1);
    else expect(x.sheets).toBeGreaterThanOrEqual(0);
  }
});

test("nenhuma rota repetida na lista (a 2ª mediria 0 por cache de módulo)", () => {
  const rotas = ROTAS.map((r) => r.rota);
  expect(rotas.length).toBe(new Set(rotas).size);
});
