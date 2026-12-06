import { expect, test } from "bun:test";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
// @ts-expect-error módulo .mjs sem tipos
import { celulas, classificar, lerInventario, passo, RE_ID, ROTEIROS_DO_INVENTARIO } from "./navegador/inventario-lib.mjs";

const MD = readFileSync("docs/superpowers/specs/2026-12-05-inventario-o-que-aparece-hoje.md", "utf8");
const itens: any[] = lerInventario(MD);

test("celulas: \\| dentro da célula não separa coluna", () => {
  expect(celulas("| A | b\\|c | d |")).toEqual(["A", "b|c", "d"]);
});

test("passo: formas de referência", () => {
  expect(passo("clicar #AV-9")).toEqual({ verbo: "clicar", tipo: "inv", valor: "AV-9" });
  expect(passo('"Ouvir playlist"')).toEqual({ verbo: "ver", tipo: "texto", valor: "Ouvir playlist" });
  expect(passo('ver {[aria-label="Fechar"]}')).toEqual({ verbo: "ver", tipo: "css", valor: '[aria-label="Fechar"]' });
});

test("classificar: separa por task entregue e decisão do dono", () => {
  const l = [
    { id: "A-1", task: 0, decisao: false },
    { id: "A-2", task: 3, decisao: false },
    { id: "A-3", task: 5, decisao: false },
    { id: "A-4", task: null, decisao: true },
  ];
  const r = classificar(l, 3);
  expect(r.conferir.map((i: any) => i.id)).toEqual(["A-1", "A-2"]);
  expect(r.pendentes.map((i: any) => i.id)).toEqual(["A-3"]);
  expect(r.decisao.map((i: any) => i.id)).toEqual(["A-4"]);
});

test("o inventário real: toda linha bem formada, ids únicos", () => {
  expect(itens.length).toBeGreaterThan(100);
  const ruins = itens.filter((i) => i.erros.length).map((i) => `${i.id}: ${i.erros.join("; ")}`);
  expect(ruins).toEqual([]);
  const ids = itens.map((i) => i.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const id of ids) expect(RE_ID.test(id)).toBe(true);
});

test("o inventário real: referências `#ID` apontam para ids que existem; nada de passo inválido", () => {
  const ids = new Set(itens.map((i) => i.id));
  const ruins: string[] = [];
  for (const i of itens) for (const p of i.passos ?? []) {
    if (p.tipo === "invalido") ruins.push(`${i.id}: passo inválido "${p.valor}"`);
    if (p.tipo === "inv" && !ids.has(p.valor)) ruins.push(`${i.id}: #${p.valor} não existe`);
    if (p.tipo === "texto" || p.tipo === "css") { try { if (p.tipo === "texto") new RegExp(p.valor); } catch { ruins.push(`${i.id}: regex ruim ${p.valor}`); } }
  }
  expect(ruins).toEqual([]);
});

test("o inventário real: roteiro:<nome> só com nome de roteiro previsto", () => {
  const ruins = itens.filter((i) => i.roteiro && !ROTEIROS_DO_INVENTARIO.includes(i.roteiro)).map((i) => `${i.id}: ${i.roteiro}`);
  expect(ruins).toEqual([]);
  expect(itens.filter((i) => i.roteiro).length).toBeGreaterThan(10);
});

test("o inventário real: a última etapa conferida de cada id é a verificação (não só cliques)", () => {
  const ruins = itens.filter((i) => i.passos && i.passos[i.passos.length - 1].verbo === "clicar").map((i) => i.id);
  expect(ruins).toEqual([]);
});

/** Acha `nome` (basename) em src/ (único) e devolve o número de linhas. */
function linhasDe(nome: string): number | null {
  const achados: string[] = [];
  const varrer = (dir: string) => {
    for (const e of readdirSync(dir)) {
      const p = join(dir, e);
      if (statSync(p).isDirectory()) varrer(p);
      else if (e === nome) achados.push(p);
    }
  };
  varrer("src");
  if (achados.length !== 1) return null;
  return readFileSync(achados[0], "utf8").split("\n").length;
}

test("o inventário real: 'hoje' aponta para arquivo que existe, com a linha dentro do arquivo", () => {
  const ruins: string[] = [];
  for (const i of itens) {
    for (const m of i.hoje.matchAll(/([\w.$-]+\.tsx?):([\d, -]+)/g)) {
      const n = linhasDe(m[1]);
      if (n === null) { ruins.push(`${i.id}: ${m[1]} não achado (ou ambíguo) em src/`); continue; }
      for (const x of m[2].match(/\d+/g) ?? []) if (Number(x) > n) ruins.push(`${i.id}: ${m[1]}:${x} passa do fim (${n} linhas)`);
    }
    if (!/\.tsx?:\d/.test(i.hoje)) ruins.push(`${i.id}: 'hoje' sem arquivo:linha`);
  }
  expect(ruins).toEqual([]);
});

test("o inventário real: rotas do Beta citadas existem ou são as rotas novas do plano", () => {
  const novas = ["/empire-play/buscar", "/empire-play/biblioteca", "/empire-play/genero", "/empire-play/album", "/meus-lancamentos"];
  const conhecidas = ["/charts", "/empire-play", "/empire-play/forum", "/perfil", "/"];
  for (const i of itens) for (const t of i.telas) {
    const base = t.split("?")[0];
    expect([...novas, ...conhecidas]).toContain(base);
  }
  expect(existsSync("scripts/navegador/progresso-2-3.json")).toBe(true);
});

test("lerInventario: `T18b` é a task 18,5 (pendente até depois da 18)", () => {
  const md = "| FO-99 | x | Forum.tsx:1 | `/empire-play/forum` · T18b | #FO-99 |";
  const [i] = lerInventario(md);
  expect(i.task).toBe(18.5);
  expect(classificar([i], 18).pendentes.length).toBe(1);
  expect(classificar([i], 19).conferir.length).toBe(1);
});

test("o inventário real: ids novos da Entrega 2 (TP, ED, PS) existem e ficam pendentes até a task certa", () => {
  const por = (pre: string) => itens.filter((i) => i.id.startsWith(pre));
  expect(por("TP-").length).toBeGreaterThan(30);
  expect(por("ED-").length).toBeGreaterThan(15);
  expect(por("PS-").length).toBeGreaterThan(10);
  expect(itens.find((i) => i.id === "FO-18")?.task).toBe(18.5);
  for (const i of [...por("TP-"), ...por("ED-"), ...por("PS-")]) expect(i.task).toBeGreaterThanOrEqual(15);
});
