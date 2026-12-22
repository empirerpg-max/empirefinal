// Estado do botão principal da página de lançamento ("Tocar" / "Pausar" / "Continuar").
//
// POR QUE EXISTE (relato do dono, 09/12): dentro do tópico não havia como pausar. O mini
// player, que tem o pause, fica em z-100 e a página do tópico em z-140 com fundo opaco — ou
// seja, o player sempre esteve lá, coberto. Além de destapar o player, o botão da própria
// página passa a alternar, que é o gesto que a pessoa procura primeiro.
//
// A regra mora aqui, separada da tela, porque "a faixa que está tocando é desta página?" é a
// parte que erra fácil: álbum tem uma FILA (qualquer faixa dela conta), música tem uma faixa
// só, e vídeo usa outro player (o botão dele nunca vira pause).
export type AcaoBotaoTocar = "tocar" | "alternar";

export interface EstadoBotaoTocar {
  /** Texto do botão. */
  rotulo: string;
  /** `tocar` = começar do zero; `alternar` = pausar/continuar o que já está tocando. */
  acao: AcaoBotaoTocar;
  /** Qual desenho usar. Vem daqui junto com o rótulo porque ícone de play num botão
   *  escrito "Pausar" é exatamente o tipo de desencontro que passa despercebido. */
  icone: "tocar" | "pausar";
}

export function estadoBotaoTocar(entrada: {
  tipo: "musica" | "album" | "video";
  /** Ids das faixas que ESTA página toca (uma, pra música; a tracklist, pro álbum). */
  idsDaPagina: readonly string[];
  /** Id da faixa no player agora, ou null. */
  idTocando: string | null | undefined;
  /** O player está rodando (não pausado). */
  tocando: boolean;
}): EstadoBotaoTocar {
  // Vídeo tem player próprio no topo da página; "Assistir" nunca vira pause.
  if (entrada.tipo === "video") return { rotulo: "Assistir", acao: "tocar", icone: "tocar" };
  const daqui = !!entrada.idTocando && entrada.idsDaPagina.includes(entrada.idTocando);
  if (!daqui) return { rotulo: "Tocar", acao: "tocar", icone: "tocar" };
  // "Continuar" e não "Tocar": tocar do começo de novo seria perder onde a pessoa parou.
  return entrada.tocando
    ? { rotulo: "Pausar", acao: "alternar", icone: "pausar" }
    : { rotulo: "Continuar", acao: "alternar", icone: "tocar" };
}

/**
 * Texto do botão quando ele está desligado. "Sem áudio no catálogo" é uma AFIRMAÇÃO: só pode aparecer depois de o tópico
 * chegar. Com a prévia da lista (lib/forum/previaLancamento) o cabeçalho aparece antes do tópico, e aí o botão espera
 * calado — mostra o rótulo normal, desligado, em vez de acusar falta de áudio que ninguém conferiu ainda.
 */
export function rotuloDoBotaoTocar(e: { rotulo: string; podeTocar: boolean; carregando: boolean }): string {
  return e.podeTocar || e.carregando ? e.rotulo : "Sem áudio no catálogo";
}
