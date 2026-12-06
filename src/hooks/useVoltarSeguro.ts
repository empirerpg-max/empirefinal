import { useRouter } from "@tanstack/react-router";
import { useBeta } from "@/hooks/useBeta";

/**
 * "Voltar" que nunca prende o jogador: volta UMA entrada do histórico; no Beta, se a tela foi aberta direto
 * (link, notificação, nova guia: não há entrada do app antes dela), vai para `reserva` em vez de não fazer nada.
 * Na versão anterior fica como hoje (`history.back()`).
 */
export function useVoltarSeguro(reserva: string) {
  const router = useRouter();
  const beta = useBeta().estado.versao === "beta";
  return () => {
    const i = (router.state.location.state as unknown as Record<string, unknown> | undefined)?.__TSR_index;
    if (beta && !(typeof i === "number" && i > 0)) {
      void router.navigate({ href: reserva, replace: true });
      return;
    }
    window.history.back();
  };
}
