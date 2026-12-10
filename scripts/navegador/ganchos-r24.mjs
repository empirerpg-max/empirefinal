// EXCEÇÃO NOMEADA `ganchos-r24` — APROVADA PELO DONO em 10/12 ("Pode"), ruling R24 (restrição 12: exceção de auditoria só com OK do dono).
//
// Por quê: a correção invisível do R14 (alvo de toque de 44 px e entrada própria no histórico, nas DUAS versões) põe
// dois ganchos no HTML das peças antigas do Social: o atributo `data-peca-social="…"` e a classe `toque-44`. O pixel não muda
// (provado: scripts/navegador/social-pecas-antigas.mjs e o próprio anterior-igual, que compara pixels sem exceção nenhuma),
// mas o HTML deixa de ser byte a byte igual ao da base.
//
// O que a exceção faz: no HTML do DEPOIS, e SÓ nele, tira esses dois ganchos antes de comparar. Mais nada: qualquer outra
// classe, atributo, tag ou texto diferente continua reprovando, e os pixels são comparados inteiros.
// A alternativa que o dono recusou (aplicar os ganchos só no Beta) deixaria o alvo de 44 px de fora da versão anterior, contra o R14. Para remover a exceção: apagar este arquivo e as chamadas em anterior-igual.mjs.
export function tirarGanchosR24(html) {
  let n = 0;
  let s = html.replace(/ data-peca-social="[^"]*"/g, () => { n++; return ''; });
  s = s.replace(/ class="([^"]*)"/g, (tudo, valor) => {
    const fichas = valor.split(/\s+/).filter(Boolean);
    if (!fichas.includes('toque-44')) return tudo;
    n++;
    const resto = fichas.filter((f) => f !== 'toque-44');
    return resto.length ? ` class="${resto.join(' ')}"` : '';
  });
  return { html: s, n };
}
