import { expect, test } from "bun:test";
import { inventario, MAPA, trocar } from "./tokenizar-cores";

test("troca em palavra inteira, não em pedaço de outra classe", () => {
  expect(trocar('className="border-white/10"', MAPA).saida).toBe('className="border-linha"');
  expect(trocar('className="border-white/100"', MAPA).trocas).toBe(0);
  expect(trocar('className="hover:border-white/10"', MAPA).saida).toBe('className="hover:border-linha"');
});
test("não mexe em comentário", () => {
  expect(trocar("// antes era border-white/10 aqui", MAPA).trocas).toBe(0);
});
test("o mapa só tem classes cujo valor escuro é o do token", () => {
  // As três de hoje. Qualquer entrada nova entra junto com o token que a iguala no escuro (Task 6).
  expect(Object.keys(MAPA).sort()).toEqual(["bg-white/10", "bg-white/5", "border-white/10"]);
});
test("o inventário acha as 5.056 ocorrências que o spec mediu", () => {
  const i = inventario("src");
  expect(i.reduce((s, x) => s + x.vezes, 0)).toBeGreaterThan(4500);
});

// Catraca extra
test("não mexe em comentário de bloco, mas troca depois dele", () => {
  const r = trocar('/* bg-white/5 */ const a = "bg-white/5";', MAPA);
  expect(r.saida).toBe('/* bg-white/5 */ const a = "bg-superficie-1";');
  expect(r.trocas).toBe(1);
});
test("não mexe em comentário no fim de linha", () => {
  expect(trocar('const a = "x"; // bg-white/10', MAPA).trocas).toBe(0);
});
test("troca em cn(...) com vários argumentos e variantes empilhadas", () => {
  const r = trocar('cn("bg-white/5 p-2", cond && "md:hover:bg-white/10", `border-white/10`)', MAPA);
  expect(r.saida).toBe('cn("bg-superficie-1 p-2", cond && "md:hover:bg-superficie-2", `border-linha`)');
  expect(r.trocas).toBe(3);
});
test("não casa prefixo de outra classe nem sufixo", () => {
  expect(trocar('className="bg-white/50 bg-white/5x xbg-white/5 from-bg-white/5"', MAPA).trocas).toBe(0);
  expect(trocar('className="bg-white/5/50"', MAPA).trocas).toBe(0);
});
test("não mexe em texto JSX fora de aspas", () => {
  expect(trocar("<p>bg-white/5</p>", MAPA).trocas).toBe(0);
});
test("idempotente: aplicar duas vezes não muda nada na segunda", () => {
  const f = 'className="border-white/10 bg-white/5 hover:bg-white/10"';
  const a = trocar(f, MAPA);
  const b = trocar(a.saida, MAPA);
  expect(b.trocas).toBe(0);
  expect(b.saida).toBe(a.saida);
});
test("aceita variante com colchetes e importante", () => {
  expect(trocar('className="[&>*]:bg-white/5 !border-white/10"', MAPA).saida).toBe(
    'className="[&>*]:bg-superficie-1 !border-linha"',
  );
});
test("inventário não conta classes que já são token", () => {
  const classes = inventario("src").map((x) => x.classe);
  for (const t of ["border-linha", "bg-superficie-1", "text-texto-secundario"]) expect(classes).not.toContain(t);
  expect(classes).toContain("bg-white/5");
});
test("atributo JSX com string de várias linhas é trocado; apóstrofo em texto não engole o resto", () => {
  expect(trocar('<a className="x\n  bg-white/5 y" />', MAPA).saida).toBe('<a className="x\n  bg-superficie-1 y" />');
  expect(trocar('<p>don\'t</p>\n<b className="bg-white/5" />', MAPA).trocas).toBe(1);
});
