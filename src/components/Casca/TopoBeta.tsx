import { Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import type { TamanhoCasca } from "@/lib/casca/abas";
import { haptic } from "@/lib/telegram";
import { SeloBeta } from "@/components/Beta/SeloBeta";
import { BuscaRapida } from "@/components/BuscaRapida";
import { NotificationBell } from "@/components/NotificationBell";
import { BOTAO_ANEL } from "./aneis";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { FotoJogador, IniciaisJogador } from "./FotoJogador";
import logoIcon from "@/assets/logo-icon.png";

/**
 * Topo do Beta (protótipo `.topbar`): [logo][EMPIRE HUB][BETA] · [lupa][＋][sino][foto].
 * Celular e tablet iguais (6.10). No computador: logo/nome e ＋ saem (estão na
 * barra lateral), a busca vira campo: [BETA] · [campo] · [sino][foto].
 * Botões com alvo de 44 px e o visual do protótipo dentro (36 px; foto 32 px);
 * 2 px entre os alvos = ~10 px entre os círculos.
 * Altura = --casca-topo do Beta. O próprio topo é o contêiner (`@container/topo`).
 */
export function TopoBeta({ tamanho, aoCriar }: { tamanho: TamanhoCasca; aoCriar: (gatilho?: HTMLElement) => void }) {
  const computador = tamanho === "computador";
  return (
    <header
      className={`@container/topo fixed top-0 right-0 z-[60] flex items-center gap-0.5 border-b border-linha bg-background/[0.82] backdrop-blur-[20px] backdrop-saturate-[1.7] ${
        computador ? "pl-6 pr-3.5" : "pl-[3px] pr-1.5"
      }`}
      style={{
        // Começa depois do trilho/barra lateral (tablet/computador); 0 no celular.
        left: "var(--casca-esquerda)",
        height: "calc(3.5rem + env(safe-area-inset-top))",
        paddingTop: "env(safe-area-inset-top)",
      }}
    >
      {!computador && (
        // overflow-hidden corta o anel de foco que fica por fora: dentro deste grupo ele é desenhado para dentro.
        <div className="flex min-w-0 items-center overflow-hidden [&_:focus-visible]:-outline-offset-2">
          <Link
            to="/"
            aria-label="Início"
            onClick={() => haptic.selection()}
            className={`flex shrink-0 items-center ${CLASSE_TOQUE}`}
          >
            <span className="grid size-[44px] shrink-0 place-items-center">
              <img src={logoIcon} alt="Empire" className="h-[32px] w-[22px] object-contain" />
            </span>
            {/* Nome a partir de 420 px do topo (regra aprovada; o protótipo mostra a partir de 370). */}
            <span className="-ml-1 mr-1.5 hidden whitespace-nowrap text-[15px] font-bold italic uppercase leading-none tracking-[-0.03em] @[420px]/topo:inline">
              Empire <span className="text-destaque">Hub</span>
            </span>
          </Link>
          <SeloBeta variante="neutro" />
        </div>
      )}
      {computador && (
        <>
          <SeloBeta variante="neutro" />
          <div className="mx-auto flex min-w-0 w-full max-w-[460px] flex-1 items-center px-2">
            <BuscaRapida variante="campo" />
          </div>
        </>
      )}
      <div className={`flex shrink-0 items-center gap-0.5 ${computador ? "" : "ml-auto"}`}>
        {!computador && <BuscaRapida variante="contorno" />}
        {!computador && (
          <button
            type="button"
            aria-label="Criar"
            onClick={(e) => {
              haptic.light();
              aoCriar(e.currentTarget);
            }}
            className={BOTAO_ANEL}
          >
            <Plus className="size-[18px]" aria-hidden="true" />
          </button>
        )}
        <NotificationBell variante="contorno" />
        <Link
          to="/perfil"
          aria-label="Perfil"
          onClick={() => haptic.selection()}
          className={`grid size-[44px] shrink-0 place-items-center rounded-full focus-visible:-outline-offset-2 ${CLASSE_TOQUE}`}
        >
          {/* Foto neutra (5.1): círculo de 32 px cinza com contorno fino; sem foto, as iniciais. */}
          <span className="grid size-[32px] place-items-center overflow-hidden rounded-full border border-linha bg-superficie-2 text-foreground">
            <FotoJogador
              tamanho={64}
              className="size-[32px] rounded-full object-cover"
              fallback={<IniciaisJogador className="text-[12px] font-bold leading-none" />}
            />
          </span>
        </Link>
      </div>
    </header>
  );
}
