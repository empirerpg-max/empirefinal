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
//
// TERCEIRA FONTE: a coluna U ("Código único") é o código da música vinculada, copiado
// de EDIÇÃO CHARTS na publicação. Existe linha com U preenchido e P vazio (clipe antigo
// da Rayna: "Girls Night Out (Acoustic at BBC Radio 2)" = EMP544, "Who Would I Be
// Without You" = EMP650) — o código sozinho já diz o artista, basta olhar o catálogo.
// Como isso exige consulta (D1/planilha), quem chama resolve o código ANTES e passa o
// nome pronto: este módulo continua puro.

/** "Artista - Título" (hífen, en dash ou em dash, sempre com espaço dos dois lados). */
export const PREFIXO_ARTISTA = /^(.+?)\s[-–—]\s(.+)$/;

/** O artista que o prefixo de um texto declara, ou "" se não houver prefixo. */
export function artistaDoPrefixo(texto: string | null | undefined): string {
  return (texto || "").match(PREFIXO_ARTISTA)?.[1]?.trim() || "";
}

/**
 * O artista de um clipe, pelas três fontes da própria linha, nesta ordem: o prefixo do
 * título (B), o da música vinculada (P) e o artista do Código único (U) já resolvido no
 * catálogo por quem chamou. "" quando nenhuma das três sabe — só aí o app pode cair em
 * "Artista Independente".
 */
export function artistaDoClipe(
  tituloDoTopico: string | null | undefined,
  nomeOriginalNosCharts: string | null | undefined,
  artistaDoCodigoUnico: string | null | undefined = "",
): string {
  return (
    artistaDoPrefixo(tituloDoTopico) ||
    artistaDoPrefixo(nomeOriginalNosCharts) ||
    (artistaDoCodigoUnico || "").trim()
  );
}

/**
 * O valor que a coluna B deveria ter: o título de hoje com o prefixo do artista de
 * volta. `null` quando não há o que reparar (já tem prefixo) ou não dá pra reparar
 * (nenhuma fonte sabe o artista). Mantém o texto de B — P só empresta o nome.
 */
export function tituloDoClipeReparado(
  tituloDoTopico: string | null | undefined,
  nomeOriginalNosCharts: string | null | undefined,
  artistaDoCodigoUnico: string | null | undefined = "",
): string | null {
  const titulo = (tituloDoTopico || "").trim();
  if (!titulo || artistaDoPrefixo(titulo)) return null;
  const artista = artistaDoClipe("", nomeOriginalNosCharts, artistaDoCodigoUnico);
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
  codigoUnico: string;
  /** De onde veio o artista do reparo: "musica-vinculada" (P), "codigo-unico" (U) ou "" (nenhuma). */
  fonteDoArtista: "musica-vinculada" | "codigo-unico" | "";
  /** Título que o reparo gravaria em B; "" quando nenhuma fonte sabe o artista. */
  tituloReparado: string;
}

const IDX_TITULO = 1; // B
const IDX_NOME_CHARTS = 15; // P
const IDX_CODIGO_UNICO = 20; // U

/**
 * Varre a aba "Music Videos" (linhas cruas, com cabeçalho na primeira) e devolve toda
 * linha cujo artista o app NÃO consegue resolver pelo título, na ordem da planilha.
 *
 * `artistaPorCodigo` é o catálogo já consultado por quem chamou (Código único → artista);
 * sem ele, só a coluna P conta. `tituloReparado` vazio = nenhuma fonte da linha sabe
 * (clipe legado sem música vinculada e sem código): só alguém de fora pode dizer o
 * artista, então vira aviso, nunca conserto automático.
 */
export function clipesSemArtista(
  linhas: string[][],
  artistaPorCodigo?: Map<string, string>,
): ClipeSemArtista[] {
  const achados: ClipeSemArtista[] = [];
  for (let i = 1; i < linhas.length; i++) {
    const linha = linhas[i] || [];
    const titulo = (linha[IDX_TITULO] || "").trim();
    if (!titulo) continue; // linha livre da aba, não é clipe
    if (artistaDoPrefixo(titulo)) continue;
    const nomeOriginalNosCharts = (linha[IDX_NOME_CHARTS] || "").trim();
    const codigoUnico = (linha[IDX_CODIGO_UNICO] || "").trim();
    const artistaDoCodigo = codigoUnico ? artistaPorCodigo?.get(codigoUnico) || "" : "";
    achados.push({
      linha: i + 1,
      titulo,
      nomeOriginalNosCharts,
      codigoUnico,
      fonteDoArtista: artistaDoPrefixo(nomeOriginalNosCharts)
        ? "musica-vinculada"
        : artistaDoCodigo
          ? "codigo-unico"
          : "",
      tituloReparado: tituloDoClipeReparado(titulo, nomeOriginalNosCharts, artistaDoCodigo) || "",
    });
  }
  return achados;
}

/** Os Códigos únicos que a varredura precisa resolver no catálogo (só linhas sem artista no título). */
export function codigosUnicosParaResolver(linhas: string[][]): string[] {
  const codigos = new Set<string>();
  for (let i = 1; i < linhas.length; i++) {
    const linha = linhas[i] || [];
    const titulo = (linha[IDX_TITULO] || "").trim();
    if (!titulo || artistaDoPrefixo(titulo)) continue;
    if (artistaDoPrefixo(linha[IDX_NOME_CHARTS])) continue; // a coluna P já basta
    const codigo = (linha[IDX_CODIGO_UNICO] || "").trim();
    if (codigo) codigos.add(codigo);
  }
  return [...codigos];
}
