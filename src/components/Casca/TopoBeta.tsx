import { Link } from "@tanstack/react-router";
import { Plus, User } from "lucide-react";
import type { TamanhoCasca } from "@/lib/casca/abas";
import { haptic } from "@/lib/telegram";
import { SeloBeta } from "@/components/Beta/SeloBeta";
import { BuscaRapida } from "@/components/BuscaRapida";
import { NotificationBell } from "@/components/NotificationBell";
import { BOTAO_ANEL } from "./aneis";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { FotoJogador } from "./FotoJogador";
import logoIcon from "@/assets/logo-icon.png";

/**
 * Topo do Beta: [logo][EMPIRE HUB][selo] · [lupa][＋][sino][foto].
 * No computador: logo/nome e ＋ saem (estão na barra lateral) e a busca vira um campo.
 * No tablet o ＋ também sai (o trilho tem o Criar).
 * Altura = --casca-topo do Beta. O próprio topo é o contêiner (`@container/topo`).
 */
export function TopoBeta({ tamanho, aoCriar }: { tamanho: TamanhoCasca; aoCriar: (gatilho?: HTMLElement) => void }) {
  const computador = tamanho === "computador";
  return (
    <header
      className="@container/topo fixed top-0 right-0 z-[60] flex items-center gap-2 border-b border-linha bg-background/80 px-1 backdrop-blur"
      style={{
        // Começa depois do trilho/barra lateral (tablet/computador); 0 no celular.
        left: "var(--casca-esquerda)",
        height: "calc(3.5rem + env(safe-area-inset-top))",
        paddingTop: "env(safe-area-inset-top)",
      }}
    >
      {!computador && (
        <div className="flex min-w-0 items-center gap-2 overflow-hidden">
        <Link
          to="/"
          aria-label="Início"
          onClick={() => haptic.selection()}
          className={`flex shrink-0 items-center gap-2 ${CLASSE_TOQUE}`}
        >
          <span className="grid size-11 shrink-0 place-items-center">
            <img src={logoIcon} alt="Empire" className="size-9 rounded-xl object-contain" />
          </span>
          <span className="hidden whitespace-nowrap text-base font-bold italic uppercase leading-none tracking-tighter @[420px]/topo:inline">
            Empire Hub
          </span>
        </Link>
        <SeloBeta variante="neutro" />
        </div>
      )}
      {computador ? (
        <>
          <div className="mx-auto flex min-w-0 w-full max-w-[420px] flex-1 items-center">
            <BuscaRapida variante="campo" />
          </div>
          <SeloBeta variante="neutro" />
        </>
      ) : null}
      <div className={`flex shrink-0 items-center gap-2 ${computador ? "" : "ml-auto"}`}>
        {!computador && <BuscaRapida variante="contorno" />}
        {tamanho === "celular" && (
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
        <Link to="/perfil" aria-label="Perfil" onClick={() => haptic.selection()} className={`${BOTAO_ANEL} [&>*]:relative`}>
          <span className="grid size-10 place-items-center overflow-hidden rounded-full bg-superficie-1">
            <FotoJogador
              tamanho={80}
              className="size-10 rounded-full object-cover"
              fallback={<User className="size-5 text-texto-secundario" aria-hidden="true" />}
            />
          </span>
        </Link>
      </div>
    </header>
  );
}
