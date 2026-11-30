import { CLASSE_TOQUE } from "@/lib/movimento";

/**
 * Botões do topo do Beta (protótipo: `.ic`). Alvo de toque de 44 px; o círculo
 * visível tem 36 px (`before:inset-1`), o ícone fica por cima. Toque 0,97 (6.23).
 */
const BASE_TOPO = `relative size-11 shrink-0 grid place-items-center text-foreground ${CLASSE_TOQUE} before:content-[''] before:absolute before:inset-1 before:rounded-full before:transition-colors [&>svg]:relative`;

/** Ícone solto (lupa, sino): sem contorno; o círculo só aparece no hover. */
export const BOTAO_TOPO = `${BASE_TOPO} hover:before:bg-superficie-1`;

/** ＋ Criar: o único com contorno fino (5.1). */
export const BOTAO_ANEL = `${BASE_TOPO} before:border before:border-linha hover:before:bg-superficie-1`;
