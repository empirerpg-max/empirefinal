import logoIcon from "@/assets/logo-icon.png";
import { CLASSE_TOQUE } from "@/lib/movimento";

// Estado de erro reaproveitável pra "a request falhou de verdade" (distinto
// de "está vazio mesmo") — logo do Empire balançando + copy descontraída,
// pedido explícito do usuário depois do bug de telas "sumindo" ao atualizar/
// voltar demais em pouco tempo (falha passageira de backend virando "vazio").
// `variante="beta"` (peças do Beta, spec 6.5 U9): a mesma frase e o mesmo
// logo, sem a moldura vermelha e sem caixa alta; o logo só balança sem
// "reduzir movimento". Sem a prop, sai exatamente como antes.
export function LoadErrorState({ onRetry, variante }: { onRetry: () => void; variante?: "beta" }) {
  if (variante === "beta") {
    return (
      <div role="alert" className="flex min-w-0 flex-col items-center gap-2 px-4 py-5 text-center">
        <img src={logoIcon} alt="" aria-hidden="true" className="h-10 w-7 object-contain motion-safe:animate-bounce" />
        <p className="max-w-[18rem] text-[13px] leading-snug text-texto-secundario">
          A fama engoliu os dados por alguns minutos. Toque abaixo pra fazê-la cuspir de volta.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className={`relative min-h-11 min-w-0 px-4 text-[13px] font-bold text-destaque ${CLASSE_TOQUE}`}
        >
          <span className="block truncate">Tentar de novo</span>
        </button>
      </div>
    );
  }
  return (
    <div className="p-6 rounded-[1.5rem] bg-destructive/10 border border-destructive/20 text-center flex flex-col items-center gap-3">
      <img
        src={logoIcon}
        alt=""
        aria-hidden="true"
        className="size-12 animate-bounce opacity-90"
      />
      <p className="text-xs font-bold text-destructive max-w-[18rem] leading-relaxed">
        A fama engoliu os dados por alguns minutos. Clique abaixo pra fazê-la cuspir de volta.
      </p>
      <button
        onClick={onRetry}
        className="text-[11px] font-black uppercase tracking-wider text-primary underline min-h-11"
      >
        Tentar novamente
      </button>
    </div>
  );
}
