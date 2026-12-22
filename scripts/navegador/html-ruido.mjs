// Controle de HTML do `anterior-igual` (pendência 12, ruling R32). Há trechos do HTML que NÃO são deterministas nem no mesmo
// servidor (ex.: o framer-motion deixa ou não `opacity: 1` inline numa capa, de carga para carga). Em vez de uma regra escrita à
// mão ("ignora opacity"), o controle captura a MESMA rota do MESMO servidor mais de uma vez e aprende o que muda de uma captura
// para outra: por linha (uma tag por linha), o trecho que muda no meio (o que sobra tirando o começo e o fim em comum).
// Na comparação de verdade, uma linha só é aceita como "igual" se o trecho que difere entre ANTES e DEPOIS é, nos dois lados,
// um trecho que o controle viu mudar NAQUELA linha. Qualquer outra diferença (classe, texto, linha que o controle não viu mudar,
// número de linhas) reprova.

const linhas = (html) => html.replace(/></g, '>\n<').split('\n');

/** O trecho do meio que difere entre duas linhas (tirando o prefixo e o sufixo em comum). */
function trechos(a, b) {
  let p = 0;
  while (p < a.length && p < b.length && a[p] === b[p]) p++;
  let s = 0;
  while (s < a.length - p && s < b.length - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
  return [a.slice(p, a.length - s), b.slice(p, b.length - s)];
}

/** Ruído observado entre capturas do MESMO servidor: Map<índice da linha, Set<trecho>>. */
export function ruidoEntre(htmls) {
  const ruido = new Map();
  if (htmls.length < 2) return ruido;
  const base = linhas(htmls[0]);
  for (const outro of htmls.slice(1)) {
    const l = linhas(outro);
    if (l.length !== base.length) continue; // estrutura diferente não é "ruído de atributo": fica de fora (reprova)
    for (let i = 0; i < base.length; i++) {
      if (base[i] === l[i]) continue;
      const set = ruido.get(i) ?? new Set();
      for (const t of trechos(base[i], l[i])) set.add(t);
      ruido.set(i, set);
    }
  }
  return ruido;
}

/** Junta o ruído de vários controles (um por servidor). */
export function unirRuidos(...ruidos) {
  const out = new Map();
  for (const r of ruidos) for (const [i, set] of r) { const s = out.get(i) ?? new Set(); for (const t of set) s.add(t); out.set(i, s); }
  return out;
}

/** HTML de ANTES e DEPOIS iguais, tirando só as linhas em que o trecho que difere é ruído conhecido do controle. */
export function htmlIgualComControle(antes, depois, ruido) {
  const a = linhas(antes), d = linhas(depois);
  if (a.length !== d.length) return { igual: false, linhasRuido: 0 };
  let linhasRuido = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] === d[i]) continue;
    const set = ruido.get(i);
    const [ta, td] = trechos(a[i], d[i]);
    if (!set || !set.has(ta) || !set.has(td)) return { igual: false, linhasRuido };
    linhasRuido++;
  }
  return { igual: true, linhasRuido };
}
