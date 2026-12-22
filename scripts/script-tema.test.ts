// Exceção nomeada `script-tema` (fase 5, aprovada pelo dono em 14/12): tira do HTML o <script> do tema antes de
// comparar as duas versões — e NADA MAIS.
//
// Por que este teste existe: uma exceção de auditoria é um buraco na prova. Se ela tirar um byte a mais do que
// devia, o `anterior-igual` passa a mentir. Aqui fica travado o que ela tira e, sobretudo, o que ela NÃO tira.
import { describe, expect, test } from "bun:test";
// @ts-expect-error roteiro .mjs sem tipos
import { tirarScriptTema } from "./navegador/script-tema.mjs";

const tirar = tirarScriptTema as (html: string) => { html: string; n: number };
const SCRIPT = '<script>(function(){try{if(localStorage.getItem("empire_tema_ativo")!=="claro")return;}catch(e){}})();</script>';

describe("exceção script-tema", () => {
  test("tira o script do tema e conta", () => {
    const r = tirar(`<head><title>x</title>${SCRIPT}</head>`);
    expect(r.html).toBe("<head><title>x</title></head>");
    expect(r.n).toBe(1);
  });

  test("CATRACA: não tira NENHUM outro script, nem o de erros que já existia", () => {
    const erros = '<script>window.addEventListener("error", function (e) { report(e); });</script>';
    const r = tirar(`<head>${erros}</head>`);
    expect(r.html).toBe(`<head>${erros}</head>`);
    expect(r.n).toBe(0);
  });

  test("CATRACA: diferença FORA do script continua aparecendo", () => {
    const a = tirar(`<head><meta name="x" content="1">${SCRIPT}</head>`).html;
    const b = tirar(`<head><meta name="x" content="2">${SCRIPT}</head>`).html;
    expect(a).not.toBe(b);
  });

  test("CATRACA: script do tema com outro conteúdo também sai (a marca é a chave, não o texto exato)", () => {
    const outro = '<script>var t=localStorage.getItem("empire_tema_ativo");if(t)document.documentElement.className="tema-claro";</script>';
    expect(tirar(`<head>${outro}</head>`).n).toBe(1);
  });

  test("HTML sem o script passa inteiro (é o lado ANTES de uma base velha)", () => {
    const antes = "<head><title>x</title></head>";
    const r = tirar(antes);
    expect(r.html).toBe(antes);
    expect(r.n).toBe(0);
  });

  test("tirar dos dois lados deixa os dois iguais quando a única diferença é o script", () => {
    const comum = '<head><title>Empire</title><script>outro()</script></head>';
    const depois = comum.replace("</head>", `${SCRIPT}</head>`);
    expect(tirar(depois).html).toBe(tirar(comum).html);
  });
});
