import { CLASSE_TOQUE } from "@/lib/movimento";

/** Botão redondo do topo do Beta: 40 px visíveis (contorno fino), alvo de 44 px; toque 0,97 (spec 6.23). */
export const BOTAO_ANEL =
  `relative size-11 shrink-0 grid place-items-center text-foreground ${CLASSE_TOQUE} before:content-[''] before:absolute before:inset-0.5 before:rounded-full before:border before:border-linha [&>svg]:relative`;
