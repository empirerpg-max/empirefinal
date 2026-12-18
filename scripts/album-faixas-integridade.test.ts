// Integridade das faixas de um álbum recém-lançado.
//
// Caso real que motivou isto (álbum "Clara Kant - pré-flourish", EMPALBM099,
// 25/11/2026): a faixa 4 ("Clara Kant - Huntress") ficou com linha em
// "Musicas" (linha 908) mas SEM linha em "EDIÇÃO CHARTS" e SEM Código único
// (Musicas!Z vazio) — e o lançamento mesmo assim contou a faixa como gravada
// e respondeu "sucesso", sem log nenhum. Sem código, a faixa não entra nos
// charts, não cruza comentários e nem espelha pro D1 direito (chave "c:|…").
//
// Uso: bun test scripts/album-faixas-integridade.test.ts
import { test, expect } from "bun:test";
const I = await import("../backend/src/controllers/faixasDoAlbumIntegridade.ts");

const completa = { num: 1, titulo: "Clara Kant - Superhuman", musicasOk: true, edicaoChartsOk: true, codigoUnico: "EMP1058" };

test("faixa com Musicas + EDIÇÃO CHARTS + código está completa", () => {
  expect(I.faixaEstaCompleta(completa)).toBe(true);
  expect(I.motivoIncompleta(completa)).toBeNull();
});

test("faixa sem linha em EDIÇÃO CHARTS é incompleta (caso Huntress)", () => {
  const f = { ...completa, num: 4, titulo: "Clara Kant - Huntress", edicaoChartsOk: false, codigoUnico: "" };
  expect(I.faixaEstaCompleta(f)).toBe(false);
  expect(I.motivoIncompleta(f)).toBe("não entrou em EDIÇÃO CHARTS e ficou sem Código único");
});

test("faixa que entrou nos charts mas ficou sem Código único é incompleta", () => {
  const f = { ...completa, codigoUnico: "" };
  expect(I.faixaEstaCompleta(f)).toBe(false);
  expect(I.motivoIncompleta(f)).toBe("ficou sem Código único");
});

test("faixa que nem chegou em Musicas é incompleta", () => {
  const f = { ...completa, musicasOk: false, edicaoChartsOk: false, codigoUnico: "" };
  expect(I.motivoIncompleta(f)).toBe("não foi gravada em Musicas");
});

test("resumo separa completas de incompletas e nunca conta incompleta como gravada", () => {
  const r = I.resumoDasFaixas([
    completa,
    { num: 2, titulo: "Clara Kant - affection", musicasOk: true, edicaoChartsOk: true, codigoUnico: "EMP1059" },
    { num: 3, titulo: "Clara Kant - hunger", musicasOk: true, edicaoChartsOk: true, codigoUnico: "EMP1060" },
    { num: 4, titulo: "Clara Kant - Huntress", musicasOk: true, edicaoChartsOk: false, codigoUnico: "" },
  ]);
  expect(r.completas).toBe(3);
  expect(r.incompletas.map((f) => f.num)).toEqual([4]);
  expect(r.mensagem).toBe(
    'Faixa 4 ("Clara Kant - Huntress") não entrou em EDIÇÃO CHARTS e ficou sem Código único.',
  );
});

test("álbum inteiro gravado não gera mensagem nenhuma", () => {
  const r = I.resumoDasFaixas([completa]);
  expect(r.incompletas).toEqual([]);
  expect(r.mensagem).toBeNull();
});

// A regra que o pré-flourish quebrou e ninguém viu: o álbum declara N faixas
// em "EDIÇÃO CHARTS ÁLBUMS"!E, mas só M entraram de verdade em Musicas.
test("declarado x real: acusa álbum que ficou com menos faixas do que diz ter", () => {
  const d = I.conferirContagem({ album: "Clara Kant - pré-flourish", declaradas: 13, reais: 4 });
  expect(d.ok).toBe(false);
  expect(d.faltando).toBe(9);
  expect(d.mensagem).toBe(
    'Álbum "Clara Kant - pré-flourish" diz ter 13 faixa(s) mas só 4 estão em Musicas (faltam 9).',
  );
});

test("declarado x real: álbum coerente passa", () => {
  const d = I.conferirContagem({ album: "TED - end of route", declaradas: 16, reais: 16 });
  expect(d.ok).toBe(true);
  expect(d.mensagem).toBeNull();
});

// ---- Varredura das abas (auditarAlbuns) ----
// Linhas reduzidas às colunas que importam, com os VALORES REAIS de produção
// do caso pré-flourish (Albuns 110, Musicas 905-908, EC 1059-1061, ECA 100).
function col(pares: Record<number, string>, tamanho = 26): string[] {
  const l = new Array(tamanho).fill("");
  for (const [i, v] of Object.entries(pares)) l[Number(i)] = v;
  return l;
}

const ABAS = {
  albuns: [
    col({ 6: "Nome" }),
    col({ 6: "Clara Kant - pré-flourish", 11: "EMPALBM099" }),
    col({ 6: "TED - end of route", 11: "EMPALBM100" }),
  ],
  musicas: [
    col({ 7: "Nome da música" }),
    col({ 7: "Clara Kant - Superhuman", 10: "Clara Kant - pré-flourish", 23: "Sim", 25: "EMP1058" }),
    col({ 7: "Clara Kant - affection", 10: "Clara Kant - pré-flourish", 23: "Sim", 25: "EMP1059" }),
    col({ 7: "Clara Kant - hunger", 10: "Clara Kant - pré-flourish", 23: "Sim", 25: "EMP1060" }),
    col({ 7: "Clara Kant - Huntress", 10: "Clara Kant - pré-flourish", 23: "Sim" }),
    col({ 7: "TED - speakers", 10: "TED - end of route", 23: "Não", 25: "EMP1090" }),
  ],
  edicaoChartsAlbuns: [
    col({ 3: "NOME DO ALBUM" }),
    col({ 3: "Clara Kant - pré-flourish", 4: "13", 17: "EMPALBM099" }),
    col({ 3: "TED - end of route", 4: "1", 17: "EMPALBM100" }),
  ],
  edicaoCharts: [
    col({ 1: "MÚSICA" }),
    // Repare: a linha 1059 de verdade diz "shame", não "Superhuman".
    col({ 1: "Clara Kant - shame", 4: "Clara Kant - pré-flourish" }),
    col({ 1: "Clara Kant - affection", 4: "Clara Kant - pré-flourish" }),
    col({ 1: "Clara Kant - hunger", 4: "Clara Kant - pré-flourish" }),
    col({ 1: "TED - speakers", 4: "TED - end of route" }),
  ],
};

test("a varredura acha o pré-flourish e descreve os três defeitos", () => {
  const achados = I.auditarAlbuns(ABAS);
  const pre = achados.find((a) => a.album === "Clara Kant - pré-flourish");
  expect(pre).toBeDefined();
  expect(pre!.codigoUnico).toBe("EMPALBM099");
  expect(pre!.declaradas).toBe(13);
  expect(pre!.reais).toBe(4);
  expect(pre!.faltando).toBe(9);
  expect(pre!.semCodigo).toEqual(["Clara Kant - Huntress"]);
  // "Superhuman" está em Musicas mas EDIÇÃO CHARTS tem "shame" naquela linha.
  expect(pre!.foraDosCharts).toEqual(["Clara Kant - Superhuman", "Clara Kant - Huntress"]);
  expect(pre!.problemas.length).toBe(3);
});

test("álbum coerente não vira problema", () => {
  const achados = I.auditarAlbuns(ABAS);
  expect(achados.some((a) => a.album === "TED - end of route")).toBe(false);
});

test("álbum sem linha em EDIÇÃO CHARTS ÁLBUMS não acusa falta de faixa", () => {
  const achados = I.auditarAlbuns({
    ...ABAS,
    edicaoChartsAlbuns: [col({ 3: "NOME DO ALBUM" })],
  });
  const pre = achados.find((a) => a.album === "Clara Kant - pré-flourish");
  expect(pre!.problemas.some((p) => p.includes("diz ter"))).toBe(false);
});

// Falsos positivos que a primeira versão da varredura dava (confirmados com
// dados de produção) — a contagem tem de seguir a MESMA regra do app.
test("conta faixa que pertence ao álbum por ALBUM 2-5, não só por K", () => {
  // "Rayna - AFTERPARTY": 5 faixas por K e 16 contando ALBUM 2-5 (prod).
  const musicas = [col({ 7: "Nome da música" })];
  for (let i = 1; i <= 5; i++)
    musicas.push(col({ 7: `Rayna - K${i}`, 10: "Rayna - AFTERPARTY", 25: `EMP90${i}` }, 30));
  for (let i = 1; i <= 11; i++)
    musicas.push(col({ 7: `Rayna - X${i}`, 10: "Rayna - Outro", 26: "Rayna - AFTERPARTY", 25: `EMP91${i}` }, 30));
  const achados = I.auditarAlbuns({
    albuns: [col({ 6: "Nome" }), col({ 6: "Rayna - AFTERPARTY", 11: "EMPALBM089" })],
    musicas,
    edicaoChartsAlbuns: [col({ 3: "NOME DO ALBUM" }), col({ 3: "Rayna - AFTERPARTY", 4: "16" })],
    edicaoCharts: [col({ 1: "MÚSICA" }), ...musicas.slice(1).map((m) => col({ 1: m[7] }))],
  });
  expect(achados.some((a) => a.album === "Rayna - AFTERPARTY")).toBe(false);
});

test("álbum com tracklist própria conta pela tracklist (deluxe que reusa faixas)", () => {
  // TRAINWRECK 13th Anniversary: 18 na tracklist, só 6 com ALBUM = ela.
  const titulos = Array.from({ length: 18 }, (_, i) => `Amanda Brokne - T${i + 1}`);
  const tracklist = JSON.stringify(titulos.map((t, i) => ({ titulo: t, disco: 1, ordem: i + 1 })));
  const musicas = [col({ 7: "Nome da música" })];
  titulos.forEach((t, i) =>
    musicas.push(col({ 7: t, 10: i < 6 ? "Amanda Brokne - TRAINWRECK (The 13th Anniversary Edition)" : "Amanda Brokne - TRAINWRECK", 25: `EMP80${i}` }, 30)),
  );
  const achados = I.auditarAlbuns({
    albuns: [
      col({ 6: "Nome" }),
      col({ 6: "Amanda Brokne - TRAINWRECK (The 13th Anniversary Edition)", 11: "EMPALBM095", 12: tracklist }, 30),
    ],
    musicas,
    edicaoChartsAlbuns: [
      col({ 3: "NOME DO ALBUM" }),
      col({ 3: "Amanda Brokne - TRAINWRECK (The 13th Anniversary Edition)", 4: "18" }),
    ],
    edicaoCharts: [col({ 1: "MÚSICA" }), ...titulos.map((t) => col({ 1: t }))],
  });
  expect(achados.length).toBe(0);
});

// ---- Gravidade: o que pode virar alerta automático e o que não pode ----
// Medido no catálogo real (16/12/2026): a regra de contagem acusaria 40 dos
// 61 álbuns que declaram um número — o nº em EDIÇÃO CHARTS ÁLBUMS!E é
// digitado à mão e no catálogo antigo quase nunca bate. Já "faixa sem Código
// único" acusa 4 linhas em 966 músicas. Por isso só "falha" alerta.
test("faixa quebrada é falha; contagem que não bate é só aviso", () => {
  const achados = I.auditarAlbuns(ABAS);
  const pre = achados.find((a) => a.album === "Clara Kant - pré-flourish");
  expect(pre!.gravidade).toBe("falha");

  // Mesmo álbum, mas com todas as faixas íntegras e o nº declarado alto.
  const soContagem = I.auditarAlbuns({
    albuns: [col({ 6: "Nome" }), col({ 6: "Legado - Deluxe", 11: "EMPALBM001" })],
    musicas: [
      col({ 7: "Nome da música" }),
      col({ 7: "Legado - faixa 1", 10: "Legado - Deluxe", 25: "EMP0001" }),
    ],
    edicaoChartsAlbuns: [col({ 3: "NOME DO ALBUM" }), col({ 3: "Legado - Deluxe", 4: "20" })],
    edicaoCharts: [col({ 1: "MÚSICA" }), col({ 1: "Legado - faixa 1" })],
  });
  expect(soContagem.length).toBe(1);
  expect(soContagem[0].gravidade).toBe("aviso");
  expect(I.problemasGraves(soContagem)).toEqual([]);
});

test("problemasGraves separa o que vai pro LOGS do que é só conferência", () => {
  const achados = I.auditarAlbuns(ABAS);
  const graves = I.problemasGraves(achados);
  expect(graves.map((g) => g.album)).toEqual(["Clara Kant - pré-flourish"]);
});

// ---- Rede de segurança final: toda música tem Código único ----
test("acha música sem Código único mesmo sem álbum e mesmo pendente", () => {
  const achados = I.faixasSemCodigoUnico([
    col({ 7: "Nome da música" }),
    col({ 7: "Emma - MY JUGULAR", 23: "Não" }), // avulsa publicada, sem Z
    col({ 7: "Clara Kant - Huntress", 10: "Clara Kant - pré-flourish", 23: "Sim" }),
    col({ 7: "Clara Kant - hunger", 10: "Clara Kant - pré-flourish", 23: "Sim", 25: "EMP1060" }),
    col({}), // linha vazia no meio da aba não conta
  ]);
  expect(achados.map((a) => a.titulo)).toEqual(["Emma - MY JUGULAR", "Clara Kant - Huntress"]);
  expect(achados[0]).toEqual({ linha: 2, titulo: "Emma - MY JUGULAR", album: "", pendente: false });
  expect(achados[1].pendente).toBe(true);
  expect(achados[1].album).toBe("Clara Kant - pré-flourish");
});

test("catálogo íntegro não acusa nenhuma música sem código", () => {
  expect(I.faixasSemCodigoUnico(ABAS.musicas).map((a) => a.titulo)).toEqual([
    "Clara Kant - Huntress",
  ]);
  expect(
    I.faixasSemCodigoUnico(ABAS.musicas.filter((m) => m[7] !== "Clara Kant - Huntress")),
  ).toEqual([]);
});

test("acusa faixa cadastrada duas vezes no mesmo álbum", () => {
  // O que aconteceu no pré-flourish: "Huntress" já existia (GEN0103, linha
  // 279) e o álbum criou outra linha pra ela (908).
  const achados = I.auditarAlbuns({
    albuns: [col({ 6: "Nome" }), col({ 6: "Clara Kant - pré-flourish", 11: "EMPALBM099" })],
    musicas: [
      col({ 7: "Nome da música" }),
      col({ 7: "Clara Kant - Huntress", 10: "Clara Kant - Greatest Hits: Yesterday", 26: "Clara Kant - pré-flourish", 23: "Sim", 25: "GEN0103" }, 30),
      col({ 7: "Clara Kant - Huntress", 10: "Clara Kant - pré-flourish", 23: "Sim", 25: "EMP1106" }, 30),
    ],
    edicaoChartsAlbuns: [col({ 3: "NOME DO ALBUM" }), col({ 3: "Clara Kant - pré-flourish", 4: "2" })],
    edicaoCharts: [col({ 1: "MÚSICA" }), col({ 1: "Clara Kant - Huntress" })],
  });
  expect(achados.length).toBe(1);
  expect(achados[0].duplicadas).toEqual(["Clara Kant - Huntress"]);
  expect(achados[0].gravidade).toBe("falha");
});

test("faixa em vários álbuns pela MESMA linha não conta como duplicata", () => {
  // Linha única com o álbum em K e também num slot ALBUM 2-5 (acontece de
  // verdade: Musicas 828, "Amanda Brokne - Troublemaker").
  const achados = I.auditarAlbuns({
    albuns: [col({ 6: "Nome" }), col({ 6: "Amanda Brokne - TRAINWRECK", 11: "EMPALBM090" })],
    musicas: [
      col({ 7: "Nome da música" }),
      col({ 7: "Amanda Brokne - Troublemaker", 10: "Amanda Brokne - TRAINWRECK", 26: "Amanda Brokne - TRAINWRECK", 25: "EMP800" }, 30),
    ],
    edicaoChartsAlbuns: [col({ 3: "NOME DO ALBUM" }), col({ 3: "Amanda Brokne - TRAINWRECK", 4: "1" })],
    edicaoCharts: [col({ 1: "MÚSICA" }), col({ 1: "Amanda Brokne - Troublemaker" })],
  });
  expect(achados.length).toBe(0);
});

// ---- Tracklist desatualizada (bug "renomeou a faixa, ela sumiu do álbum") ----
// 18/12/2026: o jogador renomeou "Kryptonite" e "Last Days of Our Lives" no
// pré-flourish; Albuns!M ficou com o nome velho (editController nunca
// atualizava a tracklist) e as duas sumiram da lista do álbum. Medido no
// catálogo real: 3 entradas órfãs em 13 álbuns com tracklist — gate preciso.

test("acusa entrada de tracklist que não existe mais em Musicas", () => {
  const tracklist = JSON.stringify([
    { titulo: "Clara Kant - Kryptonite", disco: 1, ordem: 9 },
    { titulo: "Clara Kant - Precious Illusions", disco: 1, ordem: 10 },
  ]);
  const achados = I.auditarAlbuns({
    albuns: [col({ 6: "Nome" }), col({ 6: "Clara Kant - pré-flourish", 11: "EMPALBM099", 12: tracklist }, 30)],
    musicas: [
      col({ 7: "Nome da música" }),
      // Renomeada: a tracklist ficou com o nome velho.
      col({ 7: "Clara Kant - Kryptonite (feat. Paul Carter)", 10: "Clara Kant - pré-flourish", 25: "EMP1109" }, 30),
      col({ 7: "Clara Kant - Precious Illusions", 10: "Clara Kant - pré-flourish", 25: "EMP1111" }, 30),
    ],
    edicaoChartsAlbuns: [col({ 3: "NOME DO ALBUM" }), col({ 3: "Clara Kant - pré-flourish", 4: "2" })],
    edicaoCharts: [
      col({ 1: "MÚSICA" }),
      col({ 1: "Clara Kant - Kryptonite (feat. Paul Carter)" }),
      col({ 1: "Clara Kant - Precious Illusions" }),
    ],
  });
  expect(achados.length).toBe(1);
  expect(achados[0].tracklistDesatualizada).toEqual(["Clara Kant - Kryptonite"]);
  expect(achados[0].gravidade).toBe("falha");
  // A faixa renomeada continua contando como do álbum (vínculo por K) — a
  // contagem não pode acusar falta junto.
  expect(achados[0].reais).toBe(2);
  expect(achados[0].faltando).toBe(0);
});

test("conta a UNIÃO: tracklist mais as faixas vinculadas por coluna de álbum", () => {
  // Mesma regra nova do app (montarAlbumDoCatalogo/getAlbumFaixasController):
  // faixa renomeada sai da tracklist mas continua no álbum por K.
  const tracklist = JSON.stringify([{ titulo: "Clara Kant - shame", disco: 1, ordem: 1 }]);
  const achados = I.auditarAlbuns({
    albuns: [col({ 6: "Nome" }), col({ 6: "Clara Kant - pré-flourish", 11: "EMPALBM099", 12: tracklist }, 30)],
    musicas: [
      col({ 7: "Nome da música" }),
      col({ 7: "Clara Kant - shame", 10: "Clara Kant - pré-flourish", 25: "EMP1058" }, 30),
      col({ 7: "Clara Kant - thorns", 10: "Clara Kant - pré-flourish", 25: "EMP1061" }, 30),
    ],
    edicaoChartsAlbuns: [col({ 3: "NOME DO ALBUM" }), col({ 3: "Clara Kant - pré-flourish", 4: "2" })],
    edicaoCharts: [col({ 1: "MÚSICA" }), col({ 1: "Clara Kant - shame" }), col({ 1: "Clara Kant - thorns" })],
  });
  expect(achados.length).toBe(0);
});
