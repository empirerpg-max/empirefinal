// Regras da "Performance em fotos" (Fórum › Vídeos) — as MESMAS na tela e no servidor.
//
// Por que um módulo só: a tela de criar (src/lib/gestao/novoVideo.ts) e o servidor
// (backend/src/controllers/gestaoController.ts) precisam das mesmas travas e das mesmas
// mensagens. Escritas duas vezes, divergem — e uma tela que aceita o que o servidor recusa é
// exatamente o tipo de bug que esse projeto já pagou caro. O servidor não pode importar
// `novoVideo.ts` direto (ele arrasta `@/lib/api` e `@/lib/envioComProgresso`, que mexem com
// XHR/DOM, pro pacote do Worker), então as regras moram aqui, SEM nenhum import —
// mesmo padrão de `src/lib/formatoVideo.ts`, que o `videoUploadSessaoController` já usa.
//
// Desenho: docs/superpowers/specs/2026-12-23-performance-em-fotos-design.md

/** Vai na coluna H ("Tipo de vídeo") de "Music Videos". Não é uma das 13 categorias do seletor. */
export const CATEGORIA_PERFORMANCE_FOTOS = "Performance em fotos";

export const MIN_FOTOS = 3;
export const MAX_FOTOS = 10;
export const MIN_PARAGRAFOS = 5;

/** Essa linha/lançamento é uma performance em fotos? (compara sem caixa nem espaço de sobra) */
export function ehPerformanceEmFotos(categoria: string | null | undefined): boolean {
  return String(categoria ?? "").trim().toLowerCase() === CATEGORIA_PERFORMANCE_FOTOS.toLowerCase();
}

/**
 * Parágrafos do texto: linhas COM conteúdo depois do `trim`. Linha vazia e linha só de espaço
 * não contam — senão cinco Enters seguidos passariam na trava de 5 parágrafos.
 * "Linha de tela" não serve de medida: depende da largura do aparelho.
 */
export function contarParagrafos(texto: string | null | undefined): number {
  return String(texto ?? "")
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0).length;
}

/** `null` = pode publicar. O texto do erro é o mesmo que a tela mostra e que o servidor devolve. */
export function erroDaPerformanceEmFotos(p: {
  fotos: readonly string[];
  texto: string | null | undefined;
}): string | null {
  if (p.fotos.length < MIN_FOTOS) return `Envie pelo menos ${MIN_FOTOS} fotos da performance.`;
  if (p.fotos.length > MAX_FOTOS) return `No máximo ${MAX_FOTOS} fotos por performance.`;
  if (contarParagrafos(p.texto) < MIN_PARAGRAFOS) {
    return `O texto da performance precisa de pelo menos ${MIN_PARAGRAFOS} parágrafos.`;
  }
  return null;
}

/** Lista de fotos guardada na coluna V (JSON). Qualquer coisa ilegível vira `[]`, nunca erro. */
export function lerFotosDaCelula(valor: string | null | undefined): string[] {
  const cru = String(valor ?? "").trim();
  if (!cru) return [];
  try {
    const lido: unknown = JSON.parse(cru);
    if (!Array.isArray(lido)) return [];
    return lido.map((u) => String(u ?? "").trim()).filter(Boolean);
  } catch {
    return [];
  }
}
