// CATRACA: nenhuma fixture de teste pode inventar coluna que a Agenda_TV real
// não tem.
//
// Por que isso existe: o caso "Wrapped 2026" (29/12/2026) passou despercebido
// porque as fixtures dos testes da TV tinham uma coluna "Duracao_Seg" com
// "1200" (20 minutos) que a planilha de produção NUNCA teve. Nos testes toda
// transmissão tinha duração; na vida real nenhuma tem — e a transmissão de uma
// linha só virava uma live de 5 minutos, paga 10 min depois do horário
// agendado, antes de alguém assistir. Teste que roda num mundo que não existe
// não protege nada.
//
// Cabeçalho real da Agenda_TV, conferido na planilha em 30/12/2026:
//   Programa | Tipo | Material | Buff | Data | Horario | Capa_URL | Status |
//   Topico_ID | Topico_URL | TIPO_EVENTO
//
// Se um dia a coluna de duração for mesmo criada na planilha, é só acrescentar
// o nome em COLUNAS_REAIS aqui — de propósito, não por engano.
//
// Uso: bun test scripts/tv-agenda-fixture-honesta.test.ts
import { test, expect } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";

const PASTA = new URL(".", import.meta.url).pathname;

const COLUNAS_REAIS = [
  "Programa",
  "Tipo",
  "Material",
  "Buff",
  "Data",
  "Horario",
  "Capa_URL",
  "Status",
  "Topico_ID",
  "Topico_URL",
  "TIPO_EVENTO",
];

/** Toda linha de fixture que monta o cabeçalho da Agenda_TV. */
function cabecalhosDeFixture(): { arquivo: string; linha: number; colunas: string[] }[] {
  const achados: { arquivo: string; linha: number; colunas: string[] }[] = [];
  for (const arquivo of readdirSync(PASTA).filter((f) => f.startsWith("tv-") && f.endsWith(".test.ts"))) {
    const linhas = readFileSync(PASTA + arquivo, "utf-8").split("\n");
    linhas.forEach((texto, i) => {
      if (!texto.includes('"Topico_ID"') || !texto.includes('"Programa"')) return;
      const colunas = [...texto.matchAll(/"([A-Za-z_]+)"/g)].map((m) => m[1]);
      achados.push({ arquivo, linha: i + 1, colunas });
    });
  }
  return achados;
}

test("toda fixture da Agenda_TV usa só as colunas que a planilha real tem", () => {
  const achados = cabecalhosDeFixture();
  // Se isto der 0, alguém mudou o jeito de montar a fixture e a catraca ficou
  // cega — é falha, não "nada a conferir".
  expect(achados.length).toBeGreaterThan(0);
  const inventadas = achados.flatMap((a) =>
    a.colunas.filter((c) => !COLUNAS_REAIS.includes(c)).map((c) => `${a.arquivo}:${a.linha} inventou "${c}"`),
  );
  expect(inventadas).toEqual([]);
});

test('nenhum teste da TV fala em "Duracao_Seg" como se a planilha tivesse', () => {
  const comDuracao: string[] = [];
  const esteArquivo = "tv-agenda-fixture-honesta.test.ts";
  for (const arquivo of readdirSync(PASTA).filter((f) => f.startsWith("tv-") && f.endsWith(".test.ts"))) {
    if (arquivo === esteArquivo) continue;
    const linhas = readFileSync(PASTA + arquivo, "utf-8").split("\n");
    linhas.forEach((texto, i) => {
      // Só a coluna de verdade (nome entre aspas, como numa linha de fixture).
      // Falar dela em comentário ou em nome de teste é o contrário do problema.
      if (!texto.includes('"Duracao_Seg"')) return;
      if (texto.trim().startsWith("//")) return;
      comDuracao.push(`${arquivo}:${i + 1}`);
    });
  }
  expect(comDuracao).toEqual([]);
});
