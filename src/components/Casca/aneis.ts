import { CLASSE_TOQUE } from "@/lib/movimento";

/**
 * Botões do topo do Beta (protótipo: `.ic`). Alvo de toque de 44 px; o círculo
 * visível tem 36 px (`before:inset-[4px]`); em px, não rem: com o texto do
 * sistema maior (130%) o topo continua cabendo em 320 px, o ícone fica por cima. Toque 0,97 (6.23).
 */
// rounded-full + anel 2 px para dentro: o anel de foco (styles.css) contorna o círculo, não o quadrado do alvo.
const BASE_TOPO = `relative size-[44px] shrink-0 grid place-items-center rounded-full focus-visible:-outline-offset-2 text-foreground ${CLASSE_TOQUE} before:content-[''] before:absolute before:inset-[4px] before:rounded-full before:transition-colors [&>svg]:relative`;

/** Ícone solto (lupa, sino): sem contorno; o círculo só aparece no hover. */
export const BOTAO_TOPO = `${BASE_TOPO} hover:before:bg-superficie-1`;

/** ＋ Criar: o único com contorno fino (5.1). */
export const BOTAO_ANEL = `${BASE_TOPO} before:border before:border-linha hover:before:bg-superficie-1`;
