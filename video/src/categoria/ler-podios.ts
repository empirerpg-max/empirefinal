// Lê os pódios apurados e devolve as categorias da premiação.
//
// A fonte é docs/wrapped/wrapped-2026-podios.md, gerado pelo próprio apurador
// do app a partir de 28.160 linhas de chart. Ninguém transcreve nada para
// dentro do vídeo: um erro de digitação aqui credita a obra errada a alguém
// numa cerimônia, e este projeto já teve um caso desses — a edição de
// "Amanda Brokne - Troublemaker" gravada na linha do "Cowboy Fresh - Pero Tú",
// com os charts creditando a música ao artista errado por quatro semanas.

export interface ItemDoPodio {
  pos: number;
  /** `Artista - Obra`, ou só o nome do artista nas categorias de artista. */
  rotulo: string;
  /** A pontuação, já em número: 1.240 é mil duzentos e quarenta. */
  valor: number;
  /** Os números que justificam, como vieram do apurador. */
  detalhe: string;
}

export interface RecorteDoPodio {
  /**
   * "Geral", "Feminino", "Masculino", "Banda" — e também os gêneros ("POP",
   * "LATIN", "R&B", "DANCE/ELECTRONIC", "ALTERNATIVE/ROCK", "RAP/HIP-HOP"),
   * que o apurador produz mas a premiação não exibe.
   *
   * São lidos assim mesmo. Descartá-los na leitura jogaria as linhas deles
   * dentro do recorte anterior — foi o que aconteceu na primeira versão, e a
   * Banda da Música do Ano apareceu com 35 colocados em vez de 2.
   */
  recorte: string;
  itens: ItemDoPodio[];
}

/** Os quatro que vão ao palco, na ordem em que a premiação os anuncia. */
export const RECORTES_DA_PREMIACAO = ["Geral", "Feminino", "Masculino", "Banda"] as const;

export interface CategoriaDaPremiacao {
  categoria: string;
  /** A frase que explica a conta. Vai no rodapé da peça, o tempo todo. */
  criterio: string;
  recortes: RecorteDoPodio[];
}

/**
 * "1.240" é mil duzentos e quarenta, não um vírgula vinte e quatro.
 *
 * O ponto aqui é separador de milhar, como se escreve em português. Lido como
 * número em inglês, o pódio inteiro empata perto de zero e a ordem se perde —
 * e isso passaria despercebido, porque a ordem no documento já está certa.
 *
 * As categorias de volume vêm com escala ("3,48 bi", "951,4 mi"). Sem ela, 951,4
 * milhões de views pareceriam mais que 2,12 bilhões.
 */
const ESCALAS: Record<string, number> = { bi: 1e9, mi: 1e6, mil: 1e3 };

function numero(texto: string): number {
  const limpo = texto.replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, "");
  const escala = ESCALAS[texto.trim().match(/\s(bi|mi|mil)$/)?.[1] ?? ""] ?? 1;
  return Math.round((Number(limpo) || 0) * escala);
}

/** O caminho de volta: 3479848247 → "3,48 bi", com casas para não empatar na tela com quem está ao lado. */
export function valorNoDocumento(n: number, ...vizinhos: number[]): string {
  let extra = 0;
  while (extra < 4 && vizinhos.some((v) => Math.round(v) !== Math.round(n) && valorComCasas(v, extra) === valorComCasas(n, extra))) extra++;
  return valorComCasas(n, extra);
}
function valorComCasas(n: number, extra: number): string {
  for (const [sigla, escala] of [["bi", 1e9], ["mi", 1e6]] as const)
    if (n >= escala) {
      const v = n / escala;
      return `${v.toLocaleString("pt-BR", { maximumFractionDigits: (v < 100 ? 2 : 1) + extra })} ${sigla}`;
    }
  return Math.round(n).toLocaleString("pt-BR");
}

export function lerPodios(markdown: string): CategoriaDaPremiacao[] {
  const linhas = markdown.split("\n");
  const saida: CategoriaDaPremiacao[] = [];
  let atual: CategoriaDaPremiacao | null = null;
  let recorte: RecorteDoPodio | null = null;

  for (const linha of linhas) {
    const titulo = linha.match(/^## (.+?)\s*$/);
    if (titulo) {
      atual = { categoria: titulo[1], criterio: "", recortes: [] };
      recorte = null;
      saida.push(atual);
      continue;
    }
    if (!atual) continue;

    // O critério vem em itálico, logo abaixo do título da categoria.
    const criterio = linha.match(/^\*([^*].+)\*\s*$/);
    if (criterio && !atual.criterio) {
      atual.criterio = criterio[1].trim();
      continue;
    }

    const nomeRecorte = linha.match(/^\*\*(.+?)\*\*\s*$/);
    if (nomeRecorte) {
      recorte = { recorte: nomeRecorte[1], itens: [] };
      atual.recortes.push(recorte);
      continue;
    }

    // Uma linha de pódio: | 1 | TED - Prize of the Year | 1.240 · 47 sem., … |
    const celulas = linha.match(/^\|(.+)\|\s*$/);
    if (!celulas || !recorte) continue;
    const partes = celulas[1].split("|").map((c) => c.trim());
    if (partes.length < 3) continue;
    const pos = Number(partes[0]);
    if (!Number.isInteger(pos) || pos < 1) continue;

    // O rótulo é TUDO entre a posição e a última célula, junto de novo.
    //
    // Não é zelo preventivo: existe um artista chamado "|808|", e as barras do
    // nome dele são o separador de célula do Markdown. A linha dele vira cinco
    // células em vez de três, e um split ingênuo devolve rótulo vazio e
    // pontuação errada — foi assim que ele apareceu no pódio de Banda do Apple
    // Music como um colocado sem nome.
    const rotulo = partes.slice(1, -1).join("|").trim();
    const [valor, ...resto] = partes[partes.length - 1].split("·");
    if (!rotulo) continue;
    recorte.itens.push({
      pos,
      rotulo,
      valor: numero(valor),
      detalhe: resto.join("·").trim(),
    });
  }

  // Só categorias de verdade: as seções de abertura do documento não têm pódio.
  return saida
    .map((c) => ({ ...c, recortes: c.recortes.filter((r) => r.itens.length > 0) }))
    .filter((c) => c.recortes.length > 0);
}
