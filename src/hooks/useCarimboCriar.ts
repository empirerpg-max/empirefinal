import { useRef } from "react";
import { useRouterState } from "@tanstack/react-router";
import { proximoCarimbo } from "@/lib/casca/criar";

/**
 * Carimbo dos atalhos do "Criar" (`state.criar`, ver `stateCriar`).
 * - `carimbo`: o maior já visto por esta tela; muda a cada toque num item do
 *   Criar, mesmo com a URL igual (use como dependência/`key` para reaplicar o atalho).
 * - `voltouAntes`: estamos numa entrada do histórico com carimbo MAIS ANTIGO
 *   (voltar depois de tocar o mesmo item de novo): não reaplicar o atalho.
 *   Entrada sem carimbo (ex.: a entrada-fantasma do `useBackClose`, que troca o
 *   state inteiro) não conta como "antes".
 */
export function useCarimboCriar(): { carimbo: number; voltouAntes: boolean } {
  const bruto = useRouterState({
    select: (s) => (s.location.state as unknown as Record<string, unknown> | undefined)?.criar,
  });
  const visto = useRef(0);
  visto.current = proximoCarimbo(visto.current, bruto);
  const atual = proximoCarimbo(0, bruto);
  return { carimbo: visto.current, voltouAntes: atual > 0 && atual < visto.current };
}
