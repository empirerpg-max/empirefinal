// Leitura e checagem estática do inventário "o que aparece hoje" (fase 2+3, Task 1).
// Usado por inventario-2-3.mjs (navegador) e por scripts/inventario-2-3.test.ts (sem navegador).

/** Id válido: `AV-3`, `CH-ge-1`, `CA-painel-10`, `FO-7`. */
export const RE_ID = /^[A-Z]{2}-(?:[a-z]+-)?\d+$/;

/** Divide uma linha de tabela markdown em células (`\|` dentro da célula vira `|`). */
export function celulas(linha) {
  return linha.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
}

/**
 * Lê as tabelas do `.md` e devolve uma lista de itens
 * `{ id, texto, hoje, telas[], task, decisao, passos[] | null, roteiro | null, erros[] }`.
 * `task`: número da task que entrega (0 = já existe no Beta); `decisao`: espera o dono.
 */
export function lerInventario(md) {
  const itens = [];
  for (const linha of md.split('\n')) {
    if (!/^\| [A-Z]{2}-/.test(linha)) continue;
    const c = celulas(linha);
    const erros = [];
    const [id = '', texto = '', hoje = '', beta = '', confere = ''] = c;
    if (c.length !== 5) erros.push(`${c.length} colunas (esperado 5)`);
    if (!RE_ID.test(id)) erros.push('id fora do formato');
    const telas = [...beta.matchAll(/`([^`]+)`/g)].map((m) => m[1]).filter((t) => t.startsWith('/'));
    const decisao = beta.startsWith('DECISÃO');
    const m = /\bT(\d+)(b?)\b/.exec(beta);
    // `T18b` = logo depois da task 18 (18,5).
    const task = decisao ? null : m ? Number(m[1]) + (m[2] ? 0.5 : 0) : null;
    if (!decisao && task === null) erros.push('Beta sem Tn');
    if (!decisao && telas.length === 0) erros.push('Beta sem tela entre crases');
    if (!texto) erros.push('sem descrição');
    let passos = null;
    let roteiro = null;
    if (!decisao) {
      if (!confere || confere === '—') erros.push('sem como conferir');
      else if (/^roteiro:/.test(confere)) roteiro = confere.slice(8).trim();
      else passos = confere.split(' → ').map(passo);
    }
    itens.push({ id, texto, hoje, telas, task, decisao, passos, roteiro, erros });
  }
  return itens;
}

/** Um passo: `clicar <ref>` | `ver <ref>` | `<ref>`; ref = `#ID` | `"regex"` | `{css}`. */
export function passo(s) {
  const m = /^(clicar|ver)\s+(.*)$/.exec(s.trim());
  const verbo = m ? m[1] : 'ver';
  const ref = (m ? m[2] : s).trim();
  if (ref.startsWith('#')) return { verbo, tipo: 'inv', valor: ref.slice(1).split(/\s/)[0] };
  if (ref.startsWith('"') && ref.endsWith('"') && ref.length > 2) return { verbo, tipo: 'texto', valor: ref.slice(1, -1) };
  if (ref.startsWith('{') && ref.endsWith('}')) return { verbo, tipo: 'css', valor: ref.slice(1, -1) };
  return { verbo, tipo: 'invalido', valor: ref };
}

/** Separa os itens pela task entregue: conferir agora, pendentes (task futura) e decisão do dono. */
export function classificar(itens, taskEntregue) {
  return {
    conferir: itens.filter((i) => !i.decisao && i.task !== null && i.task <= taskEntregue),
    pendentes: itens.filter((i) => !i.decisao && i.task !== null && i.task > taskEntregue),
    decisao: itens.filter((i) => i.decisao),
  };
}

/** Roteiros que podem registrar `INV <id>` (nome do arquivo em scripts/navegador/, sem .mjs). */
export const ROTEIROS_DO_INVENTARIO = ['charts-2-3', 'catalogo-2-3', 'forum-2-3', 'lancamento-2-3', 'meus-lancamentos-2-3', 'editor-2-3', 'links-2-3'];
