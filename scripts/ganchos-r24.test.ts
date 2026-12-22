// Exceção nomeada `ganchos-r24` (R24, aprovada pelo dono em 10/12): tira do HTML o atributo `data-peca-social` e a classe
// `toque-44` (ganchos invisíveis do R14) antes de comparar as duas versões — e NADA MAIS.
//
// Por que este teste existe (12/12, fase 4b): a exceção tirava os ganchos só do lado DEPOIS. Isso só funciona com uma base
// anterior ao R14/R24. Na 4b a base passou a ser o merge-base da própria fase, que já tem os ganchos, e a etapa
// `anterior-igual (Social, extração e peças)` reprovou em /social?novo=1 por causa da exceção, não do código. A conferência
// gastou uma rodada inteira para achar isso à mão; aqui vira checagem automática.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
// @ts-expect-error roteiro .mjs sem tipos
import { tirarGanchosR24 } from './navegador/ganchos-r24.mjs';

const tirar = tirarGanchosR24 as (html: string) => { html: string; n: number };

describe('exceção ganchos-r24', () => {
  test('tira o atributo data-peca-social e conta', () => {
    const r = tirar('<div data-peca-social="composer" class="fixed inset-0">x</div>');
    expect(r.html).toBe('<div class="fixed inset-0">x</div>');
    expect(r.n).toBe(1);
  });

  test('tira só a ficha toque-44 da classe, mantendo o resto', () => {
    const r = tirar('<div class="toque-44 fixed inset-0 z-[100]">x</div>');
    expect(r.html).toBe('<div class="fixed inset-0 z-[100]">x</div>');
    expect(r.n).toBe(1);
  });

  test('class que fica vazia sai inteira', () => {
    expect(tirar('<div class="toque-44">x</div>').html).toBe('<div>x</div>');
  });

  test('não mexe em HTML sem os ganchos', () => {
    const html = '<div class="fixed inset-0" data-peca="outra">x</div>';
    const r = tirar(html);
    expect(r.html).toBe(html);
    expect(r.n).toBe(0);
  });

  test('não confunde classe parecida (toque-44x, toque-4)', () => {
    const html = '<div class="toque-44x toque-4">x</div>';
    expect(tirar(html).html).toBe(html);
  });

  test('base que JÁ tem os ganchos fica igual ao branch (tirando dos dois lados)', () => {
    // 4b: :8798 serve o merge-base da fase, que já tem `data-peca-social` e `toque-44`.
    const base = '<div data-peca-social="composer" class="toque-44 fixed inset-0">x</div>';
    const branch = '<div data-peca-social="composer" class="toque-44 fixed inset-0">x</div>';
    expect(tirar(base).html).toBe(tirar(branch).html);
  });

  test('diferença de verdade continua reprovando depois da exceção', () => {
    const base = '<div data-peca-social="composer" class="toque-44 fixed inset-0">x</div>';
    const branch = '<div data-peca-social="composer" class="toque-44 fixed inset-0 bg-red-500">x</div>';
    expect(tirar(base).html).not.toBe(tirar(branch).html);
  });
});

// A catraca abaixo valia só para `ganchos-r24` e por nome de variável; na fase 5 o trecho ganhou mais duas exceções
// (`script-tema` e `tokens-de-cor`) e as variáveis foram renomeadas, então ela reprovou por causa do próprio rename.
// Agora confere o que importa: cada exceção é aplicada DUAS vezes no trecho (um lado cada) e o controle de HTML aplica
// a mesma pilha. Acrescentou exceção nova no anterior-igual? Acrescenta o nome em EXCECOES aqui também.
describe('catraca: o anterior-igual aplica a exceção nos DOIS lados', () => {
  const fonte = readFileSync(join(import.meta.dir, 'navegador', 'anterior-igual.mjs'), 'utf8');
  // Só o trecho que normaliza o par antes de comparar (das caixas da exceção até o veredito de HTML).
  const trecho = fonte.slice(fonte.indexOf('let caixas = caixasDaExcecao'), fonte.indexOf('let htmlIgual'));
  const EXCECOES = ['tirarGanchosR24', 'tirarScriptTema', 'tokenizarCores'];

  test.each(EXCECOES)('%s é aplicada nos dois lados antes de normalizar', (fn) => {
    expect(trecho.match(new RegExp(`\\b${fn}\\(`, 'g'))?.length ?? 0).toBe(2);
  });

  test('cada lado parte do seu próprio HTML e chega ao normalizarHtml', () => {
    expect(trecho).toContain('tirarGanchosR24(antes.html)');
    expect(trecho).toContain('tirarGanchosR24(depois.html)');
    expect(trecho.match(/normalizarHtml\(/g)?.length ?? 0).toBe(2);
  });

  test('o controle de HTML normaliza os dois lados do mesmo jeito', () => {
    const linha = fonte.split('\n').find((l) => l.includes('const norm = (h) =>')) ?? '';
    for (const fn of EXCECOES) expect(linha).toContain(`${fn}(`);
    expect(linha).toContain('normalizarHtml(');
  });
});
