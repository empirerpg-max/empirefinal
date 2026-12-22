/**
 * Movimento do Beta (spec 6.23): tokens únicos de duração, curva, mola e as
 * variantes de entrada/saída usadas pela casca nova. Puro (sem React), para
 * os testes. A versão anterior NÃO usa nada daqui.
 *
 * Regras: desfoque + opacidade + escala pequena; rápido; mola sem quique;
 * nasce de onde foi tocado; saída ~30% mais rápida; com "reduzir movimento"
 * só opacidade, ≤ 150 ms.
 */

/** Durações em segundos. */
export const DURACAO = { micro: 0.12, rapido: 0.18, folha: 0.26, tela: 0.3, fundo: 0.6 } as const;

/** Desaceleração suave, sem quique (cubic-bezier). */
export const CURVA_SAIDA = [0.22, 1, 0.36, 1] as [number, number, number, number];

/** Mola quase crítica (ζ ≈ 0,98): assenta em ~0,2 s sem passar do alvo. */
export const MOLA = { type: "spring", stiffness: 420, damping: 38, mass: 0.9 } as const;

/** Atraso entre itens de uma lista que aparece, e quantos itens animam no máximo. */
export const CASCATA = 0.03;
export const CASCATA_MAX = 8;

/** Escala do botão pressionado. */
export const ESCALA_TOQUE = 0.97;

/** Desfoque e escala de partida de quem entra. */
export const DESFOQUE = "blur(8px)";
export const SEM_DESFOQUE = "blur(0px)";
export const ESCALA_ENTRADA = 0.96;
/** Saída = entrada × 0,7 (~30% mais rápida). */
export const FATOR_SAIDA = 0.7;
/** Com "reduzir movimento": só opacidade, nesta duração (≤ 150 ms). */
export const DURACAO_REDUZIDA = 0.15;

/**
 * Toque em CSS (sem remontar nada): encolhe para 0,97 em ~120 ms e volta
 * com a curva sem quique; com "reduzir movimento" não escala. Inclui cor e
 * fundo na transição (substitui `transition-colors`/`transition-transform`).
 * Transiciona a propriedade `scale` (a do Tailwind 4), nunca `transform` nem
 * `opacity`: essas o motion escreve a cada quadro e uma transição CSS por
 * cima atrasaria a animação.
 */
export const CLASSE_TOQUE =
  "transition-[scale,color,background-color] duration-[120ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] motion-reduce:active:scale-100";

type Alvo = Record<string, unknown> & { transition?: Record<string, unknown> };

/** Entrada: desfoque 8 px → 0, opacidade 0 → 1, escala 0,96 → 1 (escala na mola). */
export function entradaDesfoque(reduzir: boolean): { initial: Alvo; animate: Alvo } {
  if (reduzir) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: { duration: DURACAO_REDUZIDA, ease: "linear" } },
    };
  }
  const tween = { duration: DURACAO.folha, ease: CURVA_SAIDA };
  return {
    initial: { opacity: 0, filter: DESFOQUE, scale: ESCALA_ENTRADA },
    animate: {
      opacity: 1,
      filter: SEM_DESFOQUE,
      scale: 1,
      transition: { default: MOLA, opacity: tween, filter: tween, scale: MOLA },
      // Sem `filter` no fim: não sobra bloco de contenção nem camada extra.
      transitionEnd: { filter: "none" },
    },
  };
}

/** Saída: o inverso da entrada, ~30% mais rápida (alvo do `exit`). */
export function saidaDesfoque(reduzir: boolean): Alvo {
  if (reduzir) {
    return { opacity: 0, transition: { duration: DURACAO_REDUZIDA * FATOR_SAIDA, ease: "linear" } };
  }
  return {
    opacity: 0,
    filter: DESFOQUE,
    scale: ESCALA_ENTRADA,
    transition: { duration: DURACAO.folha * FATOR_SAIDA, ease: CURVA_SAIDA },
  };
}

/**
 * Troca de tela (wrapper do <Outlet/>, Web Animations): SÓ opacidade, curta.
 * Nunca `filter` nem `transform` no wrapper — os dois fazem dele o bloco de
 * contenção de `position: fixed` (Charts e TV têm raiz `fixed inset-0`).
 */
export function entradaTela(reduzir: boolean): {
  keyframes: { opacity: number[] };
  opcoes: { duration: number; ease: [number, number, number, number] | "linear" };
} {
  if (reduzir) return { keyframes: { opacity: [0, 1] }, opcoes: { duration: DURACAO_REDUZIDA, ease: "linear" } };
  return { keyframes: { opacity: [0, 1] }, opcoes: { duration: DURACAO.rapido, ease: CURVA_SAIDA } };
}

/**
 * Item `i` de uma lista que aparece: cascata de 30 ms; do 9º em diante entra
 * sem animação (`initial: false`).
 */
export function itemCascata(i: number, reduzir: boolean): { initial: Alvo | false; animate: Alvo } {
  if (i >= CASCATA_MAX) return { initial: false, animate: { opacity: 1 } };
  if (reduzir) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: { duration: DURACAO_REDUZIDA, ease: "linear" } },
    };
  }
  const delay = i * CASCATA;
  const tween = { duration: DURACAO.rapido, ease: CURVA_SAIDA, delay };
  return {
    initial: { opacity: 0, filter: DESFOQUE, scale: ESCALA_ENTRADA },
    animate: {
      opacity: 1,
      filter: SEM_DESFOQUE,
      scale: 1,
      transition: { delay, opacity: tween, filter: tween, scale: { ...MOLA, delay } },
      transitionEnd: { filter: "none" },
    },
  };
}

/** Transição de layout (indicador que desliza, altura que cresce). */
export function transicaoLayout(reduzir: boolean): typeof MOLA | { duration: 0 } {
  return reduzir ? { duration: 0 } : MOLA;
}

/** Fundo escurecido de folha/menu: só opacidade, no ritmo da folha. */
type Tween = { duration: number; ease: [number, number, number, number] | "linear" };
export function fundoFolha(reduzir: boolean): { entrada: Tween; saida: Tween } {
  const d = reduzir ? DURACAO_REDUZIDA : DURACAO.folha;
  const ease: Tween["ease"] = reduzir ? "linear" : CURVA_SAIDA;
  return { entrada: { duration: d, ease }, saida: { duration: d * FATOR_SAIDA, ease } };
}

/** Entrada de faixa de largura total (ex.: "Vendo como"): desfoque + opacidade, sem escala. */
export function entradaFaixa(reduzir: boolean): { initial: Alvo; animate: Alvo } {
  const e = entradaDesfoque(reduzir);
  if (reduzir) return e;
  const { scale: _i, ...initial } = e.initial;
  const { scale: _a, ...animate } = e.animate;
  return { initial, animate: { ...animate, transition: { duration: DURACAO.folha, ease: CURVA_SAIDA } } };
}

/** Troca de conteúdo no lugar (número, texto): cross-fade com desfoque curto. */
export function trocaNoLugar(reduzir: boolean): { initial: Alvo; animate: Alvo; exit: Alvo } {
  if (reduzir) {
    const t = { duration: DURACAO.micro, ease: "linear" };
    return { initial: { opacity: 0 }, animate: { opacity: 1, transition: t }, exit: { opacity: 0, transition: t } };
  }
  return {
    initial: { opacity: 0, filter: "blur(4px)" },
    animate: {
      opacity: 1,
      filter: SEM_DESFOQUE,
      transition: { duration: DURACAO.micro, ease: CURVA_SAIDA },
      transitionEnd: { filter: "none" },
    },
    exit: { opacity: 0, filter: "blur(4px)", transition: { duration: DURACAO.micro * FATOR_SAIDA, ease: CURVA_SAIDA } },
  };
}

/**
 * `transform-origin` da folha em px (relativo à própria folha) para ela
 * nascer do botão que a abriu. `gatilho` = centro do botão na tela.
 */
export function origemNoGatilho(
  gatilho: { x: number; y: number },
  caixa: { left: number; top: number },
): string {
  return `${Math.round(gatilho.x - caixa.left)}px ${Math.round(gatilho.y - caixa.top)}px`;
}
