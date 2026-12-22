import { test, expect } from "bun:test";
// O medidor de custo por rota (fase D, Task 1) tem de continuar MEDINDO.
// Um medidor que para de contar e devolve 0 em tudo passaria a aprovar
// qualquer piora, calado — é a pior falha possível numa fase de desempenho.
// Uso: bash scripts/rodar-testes-isolados.sh scripts/medir-custo-servidor.test.ts
const { ROTAS, medirTudo, observacoesVivas } = await import("./medir-custo-servidor.ts");

test("mede o achado A1 (sino): /api/notificacoes lê a aba Notificacoes INTEIRA", async () => {
  const [m] = await medirTudo("/api/notificacoes");
  expect(m.rota).toBe("/api/notificacoes");
  expect(m.status).toBe(200);
  expect(m.sheets).toBeGreaterThanOrEqual(1);
  expect(m.inteiras).toContain("Notificacoes");
});

// Achado A2 da fase D: abrir um tópico lia 4 abas INTEIRAS numa chamada só (as três de
// comentários + Usuários), e as chamadas seguintes saíam de graça pelo cache de 15 s do
// isolate — era esse o par 4/0 que este teste fixava.
//
// O trabalho do Fórum no main (09-11/12) mudou o formato: cada chamada pede só a aba da
// mídia que o tópico é. Por chamada ficou mais barato (2 em vez de 4) e as faixas
// estreitaram (`A:G` em vez de `A:ZZ`), mas quem abre os três tipos paga 2+1+1 = 4 — o
// total não caiu, porque o que a primeira chamada adiantava para as outras ela já não lê.
// O teste fixa os três números de HOJE: é o custo medido, não a expectativa antiga.
test("mede o custo do tópico do Fórum: 2 abas na primeira chamada, 1 em cada outra mídia", async () => {
  const [musica, video, album] = await medirTudo("/api/forum/comments");
  expect(musica.status).toBe(200);
  expect(musica.sheets).toBe(2);
  expect(musica.inteiras.sort()).toEqual(["Comentarios_Musicas", "Usuários"]);
  // Vídeo e álbum já não vêm de graça: a chamada da música não lê mais as abas deles.
  expect(video.sheets).toBe(1);
  expect(video.inteiras).toEqual(["Comentarios_MV"]);
  expect(album.sheets).toBe(1);
  expect(album.inteiras).toEqual(["Comentarios_Albuns"]);
  // Soma do caminho inteiro: o mesmo 4 de antes, agora em faixas estreitas.
  expect(musica.sheets + video.sheets + album.sheets).toBe(4);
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

// Quando um número gravado SOBE por mudança de formato (e não por piora), o motivo fica
// no piso em `observacoes`. Ele tem de sobreviver à regravação enquanto a rota existir:
// número maior sem motivo escrito é indistinguível de catraca afrouxada.
test("observação do piso sobrevive à regravação e cai junto com a rota", () => {
  const obs = { "/a": "motivo a", "/b": "motivo b" };
  expect(observacoesVivas(obs, ["/a"])).toEqual({ "/a": "motivo a" });
  expect(observacoesVivas(obs, ["/a", "/b"])).toEqual(obs);
  expect(observacoesVivas(obs, [])).toEqual({});
  expect(observacoesVivas(undefined, ["/a"])).toEqual({});
});

test("as observações gravadas hoje apontam para rotas que existem e têm motivo de verdade", async () => {
  const piso = (await Bun.file(new URL("./navegador/custo-servidor.json", import.meta.url).pathname).json()) as {
    medidas: { rota: string }[];
    cenarios?: { rota: string }[];
    observacoes?: Record<string, string>;
  };
  const rotas = [...piso.medidas, ...(piso.cenarios ?? [])].map((m) => m.rota);
  expect(observacoesVivas(piso.observacoes, rotas)).toEqual(piso.observacoes ?? {});
  for (const motivo of Object.values(piso.observacoes ?? {})) expect(motivo.length).toBeGreaterThan(40);
});
