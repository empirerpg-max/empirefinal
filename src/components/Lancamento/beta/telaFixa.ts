import type { CSSProperties } from "react";

/**
 * Telas empilhadas `fixed` do lançamento (página e editor): ao lado da lateral da casca no tablet/computador
 * (`--casca-esquerda`) e em cima da barra do player (`--casca-tela-baixo`). No celular as duas valem 0 — igual a `inset-0`.
 * O topo continua 0 (a tela tem o próprio cabeçalho, sem o topo da casca). O conteúdo vai num `data-conteudo-beta`
 * com `mx-auto max-w-[1100px]` (docs/beta-fundacoes.md, "Layout largo").
 */
export const ESTILO_TELA_FIXA: CSSProperties = { left: "var(--casca-esquerda, 0px)", bottom: "var(--casca-tela-baixo, 0px)" };
