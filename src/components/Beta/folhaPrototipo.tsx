import type { CSSProperties } from "react";

// Visual das folhas de baixo do protótipo aprovado (`.sheet`, `.sheetScrim`,
// `.grab`, `.crX` em docs/superpowers/prototipos/2026-11-25-nova-navegacao.html),
// usado por Folha e ActionSheet só na versão Beta.

/** Fundo escurecido: preto 45 %, sem blur. */
export const CLASSE_FUNDO_PROTOTIPO = "absolute inset-0 bg-black/45";

/**
 * Folha: `--p-surface`, raio 24 em cima, padding 10/16/28. Celular: largura
 * toda. Tablet (≥ 700): 520 px centrada na área ao lado do trilho de 92;
 * computador (≥ 1000): 560 px ao lado da barra de 240 (como o protótipo).
 */
export const CLASSE_FOLHA_PROTOTIPO =
  "absolute bottom-0 left-0 right-0 rounded-t-[24px] bg-[var(--p-surface)] px-4 pt-2.5 text-[var(--p-fg)] outline-none min-[700px]:right-auto min-[700px]:left-[calc(50%-214px)] min-[700px]:w-[520px] min-[1000px]:left-[calc(50%-160px)] min-[1000px]:w-[560px]";

/** 28 px embaixo (ou a área segura + 16, se maior). */
export const ESTILO_FOLHA_PROTOTIPO: CSSProperties = {
  paddingBottom: "max(28px, calc(env(safe-area-inset-bottom) + 16px))",
};

/** Alça 38×5, `--p-line`, 12 px acima do conteúdo. */
export function Alca() {
  return <div className="mx-auto mb-3 h-[5px] w-[38px] rounded-[3px] bg-[var(--p-line)]" aria-hidden="true" />;
}

/** ✕ do protótipo: 40×40, `--p-surface2`, glifo 15/700. */
export function BotaoFecharPrototipo({ aoTocar }: { aoTocar: () => void }) {
  return (
    <button
      type="button"
      aria-label="Fechar"
      onClick={aoTocar}
      className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--p-surface2)] text-[15px] font-bold leading-none active:scale-95 transition-transform"
    >
      <span aria-hidden="true">✕</span>
    </button>
  );
}
