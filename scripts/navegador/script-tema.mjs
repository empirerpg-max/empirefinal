// EXCEÇÃO NOMEADA `script-tema` — APROVADA PELO DONO em 14/12 ("Pode"), fase 5 (restrição 12: exceção de auditoria só com OK do dono).
//
// Por quê: o Modo claro precisa trocar as classes do `<html>` e do `<body>` ANTES da primeira pintura, senão quem
// escolheu o claro vê a tela nascer escura e clarear. Isso só é possível com um `<script>` síncrono no `<head>`
// (o app é `ssr:false`, mas o shell é renderizado no servidor, então a classe do documento não pode sair do React).
// Esse script vai no HTML de TODO MUNDO, inclusive de quem está na versão anterior — onde ele não faz nada, porque
// sai na primeira linha se a chave `empire_tema_ativo` não for "claro", e a versão anterior nunca a tem.
//
// O que a exceção faz: tira do HTML dos DOIS lados APENAS o bloco `<script>` cujo conteúdo menciona
// `empire_tema_ativo`. Mais nada: qualquer outra tag, atributo, classe ou texto diferente continua reprovando, e os
// PIXELS são comparados inteiros, sem exceção nenhuma (medido em 14/12: 8 de 8 combinações com 0 pixel diferente).
//
// Por que nos dois lados (mesma lição da `ganchos-r24`): tirar só do DEPOIS funciona enquanto a base servida for
// anterior à fase 5. Assim que a base passar a ser um main que já tem o script, o ANTES ficaria com ele e o DEPOIS
// sem, e a etapa reprovaria por causa da própria exceção. Tirar dos dois lados ignora exatamente o mesmo bloco,
// qualquer que seja a base.
//
// Para remover a exceção: apagar este arquivo e as chamadas em anterior-igual.mjs (vale no dia em que a versão
// anterior sair do app, fase 6).
const MARCA = 'empire_tema_ativo';

export function tirarScriptTema(html) {
  let n = 0;
  const s = html.replace(/<script\b[^>]*>([\s\S]*?)<\/script>/g, (tudo, corpo) => {
    if (!corpo.includes(MARCA)) return tudo;
    n++;
    return '';
  });
  return { html: s, n };
}
