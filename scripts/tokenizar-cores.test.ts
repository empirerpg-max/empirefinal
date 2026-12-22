import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { normalizar, raiz, temaClaro } from "./tema-css";
import { inventario, inventarioDeTexto, MAPA, trocar } from "./tokenizar-cores";

const THEME = readFileSync(new URL("../node_modules/tailwindcss/theme.css", import.meta.url).pathname, "utf8");
const USOS = "text|bg|border|ring|from|to|via|fill|stroke|divide|outline|shadow";
/** A cor que a classe crua pinta hoje (tabela do Tailwind lida do pacote; opacidade como o Tailwind v4: color-mix). */
function corDaClasse(classe: string): string {
  const m = new RegExp(`^(?:${USOS})-(white|black|[a-z]+-\\d+)(?:/(\\d+))?$`).exec(classe);
  if (!m) throw new Error(`classe de cor desconhecida: ${classe}`);
  const base = m[1] === "white" || m[1] === "black" ? m[1] : new RegExp(`--color-${m[1]}:\\s*([^;]+);`).exec(THEME)?.[1];
  if (!base) throw new Error(`o Tailwind não tem ${m[1]}`);
  return normalizar(m[2] ? `color-mix(in oklab, ${base} ${m[2]}%, transparent)` : base);
}
/** O valor escuro do token (em :root) atrás de uma classe de token (`bg-superficie-1` -> `--superficie-1`). */
function corDoToken(classe: string): string {
  const nome = classe.replace(new RegExp(`^(?:${USOS})-`), "");
  const v = raiz()[`--${nome}`];
  if (!v) throw new Error(`token --${nome} não existe em :root`);
  return normalizar(v);
}


// ---- 14/12: branco cru sobre SUPERFÍCIE (fora do mapa de propósito; cada caso é uma decisão) ----
// `text-white` pode ser sobre foto (fica branco nos dois temas) ou sobre superfície (tem de
// escurecer no claro). Por isso não está no MAPA. Quando um caso é decidido como SUPERFÍCIE, o
// token escolhido tem de valer no ESCURO exatamente o branco que substituiu — senão o conserto
// do claro muda o app escuro de lado. Esta catraca prova os três que a tela da playlist usa.
test("CATRACA: token de branco sobre superfície vale o mesmo branco no ESCURO", () => {
  const pares: [string, string][] = [
    ["text-texto-principal", "text-white"],
    ["text-texto-principal-70", "text-white/70"],
    ["text-texto-principal-60", "text-white/60"],
    ["text-texto-principal-40", "text-white/40"],
  ];
  for (const [token, classe] of pares) expect(corDoToken(token), `${token} x ${classe}`).toBe(corDaClasse(classe));
});
test("CATRACA: no CLARO esses tokens não são brancos (senão o conserto não conserta nada)", () => {
  const claro = temaClaro();
  for (const t of ["--texto-principal", "--texto-principal-70", "--texto-principal-60", "--texto-principal-40"]) {
    const v = claro[t];
    expect(v, `${t} precisa de valor no .tema-claro`).toBeTruthy();
    expect(normalizar(v!), `${t} continua branco no claro`).not.toBe(normalizar("#ffffff"));
  }
});

test("troca em palavra inteira, não em pedaço de outra classe", () => {
  expect(trocar('className="border-white/10"', MAPA).saida).toBe('className="border-linha"');
  expect(trocar('className="border-white/100"', MAPA).trocas).toBe(0);
  expect(trocar('className="hover:border-white/10"', MAPA).saida).toBe('className="hover:border-linha"');
});
test("não mexe em comentário", () => {
  expect(trocar("// antes era border-white/10 aqui", MAPA).trocas).toBe(0);
});
test("as classes resolvidas tela a tela (Task 8) ficam fora do mapa", () => {
  for (const c of ["text-white", "bg-white", "text-black"]) expect(MAPA).not.toHaveProperty(c);
});
// Depois que a substituição foi APLICADA, o inventário de `src` não mede mais o tamanho do
// trabalho: mede o que SOBROU. Então ele vira catraca de rosca — o número só pode cair.
// (Antes de aplicar, o levantamento acusava 4.805 ocorrências em 325 classes.)
const SOBRAM_HOJE = 814;
test("CATRACA: a cor crua que sobrou em src só pode diminuir", () => {
  const total = inventario("src").reduce((s, x) => s + x.vezes, 0);
  expect(total).toBeLessThanOrEqual(SOBRAM_HOJE);
});
test("o que sobrou é só branco e preto, que a Task 8 resolve tela a tela", () => {
  const fora = inventario("src").filter((x) => !/^[a-z-]+-(white|black)(\/[0-9]+)?$/.test(x.classe));
  expect(fora.map((x) => x.classe)).toEqual([]);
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
  // Numa amostra, não em `src`: `src` já foi substituído e não tem mais classe crua mapeada.
  const amostra = 'a="border-linha bg-superficie-1 text-texto-secundario bg-white/5 text-white"';
  const classes = inventarioDeTexto(amostra).map((x) => x.classe);
  for (const t of ["border-linha", "bg-superficie-1", "text-texto-secundario"]) expect(classes).not.toContain(t);
  expect(classes).toContain("bg-white/5");
  expect(classes).toContain("text-white");
});
test("atributo JSX com string de várias linhas é trocado; apóstrofo em texto não engole o resto", () => {
  expect(trocar('<a className="x\n  bg-white/5 y" />', MAPA).saida).toBe('<a className="x\n  bg-superficie-1 y" />');
  expect(trocar('<p>don\'t</p>\n<b className="bg-white/5" />', MAPA).trocas).toBe(1);
});

// ---- Task 6: um token por valor escuro --------------------------------------------------------------
test("CATRACA: todo token do mapa tem valor escuro IGUAL à classe que ele substitui", () => {
  for (const [classe, destino] of Object.entries(MAPA)) expect(corDoToken(destino), `${classe} -> ${destino}`).toBe(corDaClasse(classe));
});
test("tokens de papel igual compartilham o valor no claro", () => {
  const cinzas = ["--texto-secundario", "--texto-secundario-2", "--texto-secundario-3"];
  expect(new Set(cinzas.map((t) => temaClaro()[t])).size).toBe(1);
});
test("o mapa cobre pelo menos 80% do que havia antes de aplicar", () => {
  // Medido no levantamento, antes da aplicação: 4.805 ocorrências, 3.991 cobertas pelo mapa.
  const ANTES_TOTAL = 4805;
  const sobrou = inventario("src").reduce((s, x) => s + x.vezes, 0);
  expect((ANTES_TOTAL - sobrou) / ANTES_TOTAL).toBeGreaterThanOrEqual(0.8);
});

test("classe colada em interpolação de template literal é trocada (TikTokViewer.tsx:122)", () => {
  const fonte = 'className={`toque-44 fixed inset-0 z-[130] bg-black${beta ? " peca" : ""}`}';
  const r = trocar(fonte, { "bg-black": "bg-veu-100" });
  expect(r.trocas).toBe(1);
  expect(r.saida).toContain("bg-veu-100${beta");
});
test("interpolação não engole a classe seguinte", () => {
  const r = trocar('className={`${x}bg-white/5 fim`}', { "bg-white/5": "bg-superficie-1" });
  expect(r.trocas).toBe(1);
});
