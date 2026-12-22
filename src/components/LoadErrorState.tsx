import logoIcon from "@/assets/logo-icon.png";

// Estado de erro reaproveitável pra "a request falhou de verdade" (distinto
// de "está vazio mesmo") — logo do Empire balançando + copy descontraída,
// pedido explícito do usuário depois do bug de telas "sumindo" ao atualizar/
// voltar demais em pouco tempo (falha passageira de backend virando "vazio").
//
// `compacto` (só o Beta, ex.: uma seção do Para você): uma linha só, com a
// frase curta e "Tentar novamente"; o resto da tela continua.
export function LoadErrorState({ onRetry, compacto = false }: { onRetry: () => void; compacto?: boolean }) {
  if (compacto) {
    return (
      <div role="alert" className="flex min-w-0 items-center gap-3 rounded-[18px] bg-superficie-1 py-1 pl-3.5 pr-1">
        <img src={logoIcon} alt="" aria-hidden="true" className="size-7 shrink-0 opacity-90" />
        <p className="min-w-0 flex-1 text-[12.5px] text-texto-secundario">Não deu para carregar agora.</p>
        <button
          type="button"
          onClick={onRetry}
          className="min-h-11 shrink-0 rounded-[10px] px-2.5 text-[13px] font-bold text-destaque"
        >
          Tentar novamente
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
