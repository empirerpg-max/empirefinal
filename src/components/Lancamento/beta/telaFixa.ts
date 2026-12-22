import type { CSSProperties } from "react";

/**
 * Telas empilhadas `fixed` do lançamento (página e editor): ao lado da lateral da casca no tablet/computador
 * (`--casca-esquerda`) e em cima da barra do player (`--casca-fixa-baixo`, definida na raiz). No celular (< 700 px) as duas valem 0:
 * igual a `inset-0`, cobrindo barra de abas e mini player (`--casca-tela-baixo` NÃO vale 0 no celular, por isso a variável própria).
 * O topo continua 0 (a tela tem o próprio cabeçalho, sem o topo da casca). O conteúdo vai num `data-conteudo-beta`
 * com `mx-auto max-w-[1100px]` (docs/beta-fundacoes.md, "Layout largo").
 */
export const ESTILO_TELA_FIXA: CSSProperties = { left: "var(--casca-esquerda, 0px)", bottom: "var(--casca-fixa-baixo, 0px)" };

/**
 * Cabeçalho de tela cheia (`fixed` a partir do topo): no iPhone/app instalado a barra de status (hora, bateria)
 * fica por cima do app; o cabeçalho desce o conteúdo com `safe-area-inset-top`, como o topo da casca (CascaBeta).
 * Altura total 3.5rem + a área segura; o miolo (h-full) continua com 3.5rem. Fora do iPhone a área vale 0 (igual a h-14).
 */
export const CABECALHO_SEGURO: CSSProperties = { height: "calc(3.5rem + env(safe-area-inset-top))", paddingTop: "env(safe-area-inset-top)" };
