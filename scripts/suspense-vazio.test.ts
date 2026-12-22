import { test, expect } from "bun:test";
// A catraca precisa MEDIR: uma que conta 0 em tudo (ou que conta o `fallback` de
// imagem e o exemplo citado num comentário) aprovaria qualquer tela branca, calada.
import { contar, pioras, fallbacksDeSuspense, semComentarios, ARQUIVO_CATRACA } from "./suspense-vazio.ts";

test("conta só a caixa VAZIA de Suspense, e só no código", () => {
  const falso: Record<string, string> = {
    // O padrão que deu miolo branco em 8 telas do Beta.
    "routes/A.tsx": `<Suspense fallback={<main className="min-h-[50vh]" />}><X /></Suspense>`,
    // Caixa fixa de várias linhas (era o /charts).
    "routes/B.tsx": `<Suspense\n  fallback={\n    <div\n      aria-hidden="true"\n      className="fixed inset-0 bg-background"\n      style={{ top: "var(--casca-tela-topo)" }}\n    />\n  }\n><X /></Suspense>`,
    // Dois num arquivo.
    "routes/C.tsx": `<Suspense fallback={<div />}><X /></Suspense>\n<Suspense fallback={<span className="h" />}><Y /></Suspense>`,
    // Esqueleto de verdade: componente em maiúscula desenha algo.
    "routes/D.tsx": `<Suspense fallback={<EsqueletoTela forma="lista" />}><X /></Suspense>`,
    // `null` é escolha legítima para o que não ocupa espaço (modal, portal).
    "routes/E.tsx": `<Suspense fallback={null}><X /></Suspense>`,
    // Caixa com ALGO dentro não é vazia.
    "routes/F.tsx": `<Suspense fallback={<div className="p-4"><EsqueletoTela /></div>}><X /></Suspense>`,
    // `fallback` de imagem que falhou não é Suspense.
    "routes/G.tsx": `<SmartImg src={u} alt="" fallback={<Disc3 className="size-8" />} />`,
    // Exemplo CITADO em comentário não é código (a própria catraca e o EsqueletoTela citam).
    "routes/H.tsx": `// antes: <Suspense fallback={<main className="min-h-[50vh]" />}>\n/* e também <Suspense fallback={<div />}> */\nconst x = 1;`,
  };
  const agora = contar((rel) => falso[rel] ?? "", Object.keys(falso));
  expect(agora["routes/A.tsx"]).toBe(1);
  expect(agora["routes/B.tsx"]).toBe(1);
  expect(agora["routes/C.tsx"]).toBe(2);
  for (const sem of ["routes/D.tsx", "routes/E.tsx", "routes/F.tsx", "routes/G.tsx", "routes/H.tsx"]) {
    expect(agora[sem]).toBeUndefined();
  }
});

test("acha a expressão do fallback mesmo com chaves aninhadas", () => {
  const f = fallbacksDeSuspense(`<Suspense fallback={<div style={{ top: "1px" }} />}><X /></Suspense>`);
  expect(f).toEqual([`<div style={{ top: "1px" }} />`]);
});

test("semComentarios tira linha e bloco, e deixa o código", () => {
  expect(semComentarios(`// a\nconst x = 1; // b\n/* c\n d */\nconst y = 2;`)).toContain("const x = 1;");
  expect(semComentarios(`// <Suspense fallback={<div />}>`)).not.toContain("Suspense");
  expect(semComentarios(`/* <Suspense fallback={<div />}> */`)).not.toContain("Suspense");
});

test("reprova caixa vazia nova e arquivo novo; aprova quando cai", () => {
  const antes = { "routes/A.tsx": 1 };
  expect(pioras({ "routes/A.tsx": 2 }, antes)).toEqual(["routes/A.tsx: 1 -> 2 fallback de caixa vazia"]);
  expect(pioras({ "routes/Z.tsx": 1 }, antes)).toEqual(["routes/Z.tsx: arquivo novo com 1 fallback de caixa vazia"]);
  expect(pioras({}, antes)).toEqual([]);
});

test("a catraca de verdade bate com o arquivo gravado", async () => {
  const antes = (await Bun.file(ARQUIVO_CATRACA).json()) as { porArquivo: Record<string, number> };
  expect(pioras(contar(), antes.porArquivo)).toEqual([]);
});
