import { test, expect } from "bun:test";
// Catraca ESTÁTICA contra a volta da "saída muda" que deixou o álbum
// "Clara Kant - pré-flourish" com 13 faixas declaradas e 4 reais por três
// semanas (ver backend/src/controllers/faixasDoAlbumIntegridade.ts).
//
// Teste de comportamento não pega isso: o defeito é um `if` SEM `else` em
// cima de uma função que devolve `null`/`false` em vez de lançar. Então aqui
// se confere o próprio código-fonte, do jeito mais burro e estável possível:
// os nomes que PRECISAM aparecer em cada caminho de lançamento.
//
// Uso: bun test scripts/album-saida-muda.test.ts
const fonte = await Bun.file("backend/src/controllers/gestaoController.ts").text();

/** Corpo de uma função/trecho que começa em `inicio` e vai até `fim`. */
function trecho(inicio: string, fim: string): string {
  const i = fonte.indexOf(inicio);
  expect(i).toBeGreaterThan(-1);
  const j = fonte.indexOf(fim, i + inicio.length);
  expect(j).toBeGreaterThan(i);
  return fonte.slice(i, j);
}

test("processarFaixasDoAlbum nunca volta a usar lerCodigoUnicoGerado", () => {
  // lerCodigoUnicoGerado devolve "" quando a ARRAYFORMULA de BD não calculou
  // a linha (caso Sparks) — garantirCodigoUnicoNaEdicaoCharts cai pro código
  // que a fórmula daria em vez de desistir calado.
  const corpo = trecho("export async function processarFaixasDoAlbum(", "\nexport async function getMeusAlbunsController");
  expect(corpo).toContain("garantirCodigoUnicoNaEdicaoCharts(edicaoChartsRowIndex)");
  expect(corpo).not.toContain("lerCodigoUnicoGerado(");
});

test("processarFaixasDoAlbum anota o estado das três gravações de cada faixa", () => {
  const corpo = trecho("export async function processarFaixasDoAlbum(", "\nexport async function getMeusAlbunsController");
  // Musicas + EDIÇÃO CHARTS + Código único: faixa incompleta não conta como
  // gravada e vira log.
  expect(corpo).toContain("estadoFaixa.musicasOk = true");
  expect(corpo).toContain("estadoFaixa.edicaoChartsOk = true");
  expect(corpo).toContain("faixaEstaCompleta(estadoFaixa)");
  expect(corpo).toContain("resumoDasFaixas(estadoFaixas)");
  expect(corpo).toContain("faixasIneditasGravadas: resumo.completas");
  // Falha de faixa EXISTENTE (o caminho das 9 faixas que sumiram) também loga.
  expect(corpo).toContain("if (!resultado.musicasOk)");
});

test("os dois caminhos que lançam álbum leem o aviso das faixas", () => {
  // publicarAlbum (álbum novo) e completarAlbumExistente (adicionar faixa a
  // álbum já lançado) — os dois jogavam fora o estado das faixas.
  for (const fn of ["publicarAlbum", "completarAlbumExistente"]) {
    const i = fonte.indexOf(`async function ${fn}(`);
    expect(i).toBeGreaterThan(-1);
    const corpo = fonte.slice(i, i + 30000);
    expect(corpo).toContain("avisoFaixas");
  }
});

test("álbum nunca declara mais faixas do que gravou", () => {
  // publicarAlbum: a mensagem compara gravadas x pedidas.
  const novo = trecho("async function publicarAlbum(", "\nexport async function createAlbumController");
  expect(novo).toContain("faixasGravadas < faixasFinal.length");
  // completarAlbumExistente: soma em EDIÇÃO CHARTS ÁLBUMS!E o que FICOU
  // gravado, não novasFaixas.length (era isso que inflava o total).
  const completar = trecho("async function completarAlbumExistente(", "\nexport async function substituirAlbumController");
  expect(completar).toContain("totalAtual + faixasGravadas");
  expect(completar).not.toContain("totalAtual + novasFaixas.length");
});

test("publicar faixa pendente avisa quando ela fica sem Código único", () => {
  const corpo = trecho("export async function publicarFaixaPendenteController(", "\nexport async function");
  expect(corpo).toContain("garantirCodigoUnicoNaEdicaoCharts(edicaoChartsRowIndex)");
  expect(corpo).toContain("if (!codigoUnicoFinal)");
});
