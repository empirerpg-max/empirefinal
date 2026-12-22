// Onde mora o nome do artista de um clipe — e a catraca que faltava no caso
// "thorns" (Clara Kant, publicado pelo Junior em 17/12/2026).
//
// A aba "Music Videos" NÃO tem coluna de artista: o nome vem do prefixo do título
// (coluna B, "Artista - Título"). Até 21/12/2026, salvar uma edição de clipe regravava
// B com o título JÁ SEM esse prefixo (editController.ts tirava com `dedupeArtistPrefix`
// e nunca recolocava) — a linha virava só "thorns" e o catálogo inteiro passava a
// mostrar "Artista Independente". Ninguém percebeu por dias, e cada caso antigo da
// mesma família ("Fuori Rotta (Acustico)", "CURSED BLESSED", os 16 clipes legados da
// Jessica) virou um controller de conserto próprio, à mão.
//
// Regra do CLAUDE.md ("tudo o que uma revisão precisou achar à mão vira checagem
// automática"): a resolução do artista mora AQUI, numa função só, usada pelo leitor
// (buildCleanItem), pela conferência diária e pelo reparo. Módulo puro: sem rede, sem
// planilha, sem D1 — só texto.
//
// SEGUNDA FONTE: a coluna P ("Nome original nos charts") guarda a música vinculada
// como "Artista - Música". Ela não serve de título (o título em B pode ter sufixo que
// P não tem: "(Acustico)", "@VMAs", "[Short Film]"), mas serve de artista.

/** "Artista - Título" (hífen, en dash ou em dash, sempre com espaço dos dois lados). */
export const PREFIXO_ARTISTA = /^(.+?)\s[-–—]\s(.+)$/;

/** O artista que o prefixo de um texto declara, ou "" se não houver prefixo. */
export function artistaDoPrefixo(texto: string | null | undefined): string {
  return (texto || "").match(PREFIXO_ARTISTA)?.[1]?.trim() || "";
}

/**
 * O artista de um clipe, pelas duas fontes da própria linha, nesta ordem: o prefixo do
 * título (B) e o da música vinculada (P). "" quando nenhuma das duas sabe — só aí o app
 * pode cair em "Artista Independente".
 */
export function artistaDoClipe(
  tituloDoTopico: string | null | undefined,
  nomeOriginalNosCharts: string | null | undefined,
): string {
  return artistaDoPrefixo(tituloDoTopico) || artistaDoPrefixo(nomeOriginalNosCharts);
}

/**
 * O valor que a coluna B deveria ter: o título de hoje com o prefixo do artista de
 * volta. `null` quando não há o que reparar (já tem prefixo) ou não dá pra reparar
 * (nenhuma fonte sabe o artista). Mantém o texto de B — P só empresta o nome.
 */
export function tituloDoClipeReparado(
  tituloDoTopico: string | null | undefined,
  nomeOriginalNosCharts: string | null | undefined,
): string | null {
  const titulo = (tituloDoTopico || "").trim();
  if (!titulo || artistaDoPrefixo(titulo)) return null;
  const artista = artistaDoPrefixo(nomeOriginalNosCharts);
  if (!artista) return null;
  // "Clara Kant thorns" (artista colado sem separador) não pode virar
  // "Clara Kant - Clara Kant thorns".
  const semArtistaColado = titulo.toLowerCase().startsWith(`${artista.toLowerCase()} `)
    ? titulo.slice(artista.length).trim()
    : titulo;
  return `${artista} - ${semArtistaColado || titulo}`;
}

export interface ClipeSemArtista {
  /** Linha na aba "Music Videos" (1-based, igual à planilha). */
  linha: number;
  titulo: string;
  nomeOriginalNosCharts: string;
  /** Título que o reparo gravaria em B; "" quando nenhuma fonte sabe o artista. */
  tituloReparado: string;
}

const IDX_TITULO = 1; // B
const IDX_NOME_CHARTS = 15; // P

/**
 * Varre a aba "Music Videos" (linhas cruas, com cabeçalho na primeira) e devolve toda
 * linha cujo artista o app NÃO consegue resolver pelo título, na ordem da planilha.
 * `tituloReparado` vazio = nem a coluna P sabe (clipe legado sem música vinculada):
 * só alguém de fora pode dizer o artista, então vira aviso, nunca conserto automático.
 */
export function clipesSemArtista(linhas: string[][]): ClipeSemArtista[] {
  const achados: ClipeSemArtista[] = [];
  for (let i = 1; i < linhas.length; i++) {
    const linha = linhas[i] || [];
    const titulo = (linha[IDX_TITULO] || "").trim();
    if (!titulo) continue; // linha livre da aba, não é clipe
    if (artistaDoPrefixo(titulo)) continue;
    const nomeOriginalNosCharts = (linha[IDX_NOME_CHARTS] || "").trim();
    achados.push({
      linha: i + 1,
      titulo,
      nomeOriginalNosCharts,
      tituloReparado: tituloDoClipeReparado(titulo, nomeOriginalNosCharts) || "",
    });
  }
  return achados;
}
