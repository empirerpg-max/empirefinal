import { test, expect } from "bun:test";
// Catraca ESTÁTICA contra a volta do bug "renomeou a faixa, ela sumiu do
// álbum" (18/12/2026, álbum "Clara Kant - pré-flourish": "Kryptonite" e
// "Last Days of Our Lives" renomeadas pelo jogador saíram da lista do
// álbum, mesmo com a coluna ALBUM da faixa ainda apontando pra lá).
//
// Duas pontas precisam continuar no lugar e nenhuma delas aparece num
// teste de comportamento só do catálogo:
//   1. pertinência = UNIÃO (tracklist OU colunas de álbum da faixa), nos
//      DOIS leitores — página pública e tela de edição;
//   2. renomear propaga o título novo pra tracklist (Albuns!M).
//
// Uso: bun test scripts/album-faixa-renomeada.test.ts
const play = await Bun.file("backend/src/controllers/empirePlayController.ts").text();
const gestao = await Bun.file("backend/src/controllers/gestaoController.ts").text();
const edit = await Bun.file("backend/src/controllers/editController.ts").text();

function trecho(fonte: string, inicio: string, fim: string): string {
  const i = fonte.indexOf(inicio);
  expect(i).toBeGreaterThan(-1);
  const j = fonte.indexOf(fim, i + inicio.length);
  expect(j).toBeGreaterThan(i);
  return fonte.slice(i, j);
}

test("página pública do álbum: tracklist OU colunas de álbum, nunca só a tracklist", () => {
  const corpo = trecho(play, "export function montarAlbumDoCatalogo(", "\nexport interface");
  expect(corpo).toContain("pertencePelasColunasDeAlbum(s)");
  // O ternário "tem tracklist ? só tracklist : só colunas" é exatamente o
  // defeito — a tracklist voltaria a ser lista exclusiva de faixas.
  expect(corpo).not.toMatch(/tracklistPorTitulo\.size\s*>\s*0\s*\n?\s*\?/);
});

test("tela de edição do álbum: mesma união, e título casado sem depender de acento", () => {
  const corpo = trecho(gestao, "export async function getAlbumFaixasController(", "\nexport async function");
  expect(corpo).toContain("tracklistPorTitulo.has(tituloNorm)");
  expect(corpo).toContain("row[26], row[27], row[28], row[29]");
  // trim().toLowerCase() não tira acento: "Eros & Psique" -> "Eros & Psiquê"
  // deixava de casar e a faixa sumia da lista.
  expect(corpo).not.toContain('(row[7] || "").trim().toLowerCase()');
  expect(corpo).toContain("normalizeComparison(row[7])");
});

test("renomear faixa propaga o título novo pra tracklist do álbum", () => {
  expect(edit).toContain("propagarTituloParaTracklists(");
  const corpo = trecho(edit, "async function propagarTituloParaTracklists(", "\n}");
  expect(corpo).toContain("renomearNaTracklist(atual, antigo, novo)");
  expect(corpo).toContain("`M${i + 1}`");
  // A chamada tem que acontecer no caminho de música, com os títulos velhos
  // JÁ prefixados com o artista (é assim que eles estão em Albuns!M) e só
  // nos álbuns da própria faixa (20/12/2026: duas "Track 1" do mesmo
  // artista em álbuns diferentes não podem ser renomeadas juntas).
  expect(edit).toMatch(/propagarTituloParaTracklists\(\s*titulosAntigos,\s*tituloMusicaComArtista,\s*albunsDaFaixa\(/);
  expect(corpo).toContain("albumEhDaFaixa(");
});

test("nenhum fluxo apaga entrada de tracklist (a união não pode ressuscitar faixa removida)", async () => {
  // A união só é segura porque não existe jeito de tirar faixa de um álbum
  // pela tracklist: se um dia existir, a união precisa ser repensada junto.
  const tracklist = await Bun.file("backend/src/controllers/albumTracklist.ts").text();
  const reordenar = trecho(tracklist, "export function reordenarTracklist(", "\n// Junta faixas novas");
  expect(reordenar).toContain("if (!k || vistos.has(k)) continue;");
  expect(reordenar).toContain("sequencia.push({ titulo: entrada.titulo.trim()");
});

test("a conferência diária lê as colunas que a regra usa (tracklist e ALBUM 2-5)", async () => {
  // Achado à mão em 18/12/2026: a conferência lia Albuns só até L e Musicas
  // só até Z — ou seja, a tracklist (M) e os ALBUM 2-5 (AA-AD) NUNCA
  // chegavam em auditarAlbuns, e toda a regra de pertinência dela rodava
  // cega em produção (acusando falta em álbum sadio). Intervalo curto demais
  // não quebra teste nenhum de comportamento: fica aqui.
  const conferir = await Bun.file("backend/src/controllers/adminConferirAlbunsController.ts").text();
  expect(conferir).toContain('readValues("Albuns", "A1:M20000")');
  expect(conferir).toContain('readValues("Musicas", "A1:AD20000")');
});
