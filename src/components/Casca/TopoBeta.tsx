import { Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import type { TamanhoCasca } from "@/lib/casca/abas";
import { haptic } from "@/lib/telegram";
import { SeloBeta } from "@/components/Beta/SeloBeta";
import { BuscaRapida } from "@/components/BuscaRapida";
import { NotificationBell } from "@/components/NotificationBell";
import { FotoJogador } from "./FotoJogador";
import logoIcon from "@/assets/logo-icon.png";

const BOTAO =
  "relative size-11 shrink-0 grid place-items-center text-foreground active:scale-95 transition-transform before:content-[''] before:absolute before:inset-0.5 before:rounded-full before:border before:border-linha [&>*]:relative";

/**
 * Topo do Beta: [logo][EMPIRE HUB][selo] · [lupa][＋][sino][foto].
 * No computador: logo/nome e ＋ saem (estão na barra lateral) e a busca vira um campo.
 * Altura = --casca-topo do Beta. O próprio topo é o contêiner (`@container/topo`).
 */
export function TopoBeta({ tamanho, aoCriar }: { tamanho: TamanhoCasca; aoCriar: () => void }) {
  const computador = tamanho === "computador";
  return (
    <header
      className="@container/topo fixed top-0 inset-x-0 z-[60] flex items-center gap-2 border-b border-linha bg-background/80 px-1 backdrop-blur"
      style={{ height: "var(--casca-topo)", paddingTop: "env(safe-area-inset-top)" }}
    >
      {!computador && (
        <Link
          to="/"
          aria-label="Início"
          onClick={() => haptic.selection()}
          className="flex shrink-0 items-center gap-2"
        >
          <span className="grid size-11 shrink-0 place-items-center">
            <img src={logoIcon} alt="Empire" className="size-9 rounded-xl object-contain" />
          </span>
          <span className="hidden whitespace-nowrap text-base font-bold italic uppercase leading-none tracking-tighter @[370px]/topo:inline">
            Empire Hub
          </span>
        </Link>
      )}
      {computador ? (
        <>
          <div className="mx-auto flex min-w-0 w-full max-w-[420px] flex-1 items-center">
            <BuscaRapida variante="campo" />
          </div>
          <SeloBeta variante="neutro" />
        </>
      ) : (
        <SeloBeta variante="neutro" />
      )}
      <div className={`flex shrink-0 items-center gap-2 ${computador ? "" : "ml-auto"}`}>
        {!computador && <BuscaRapida variante="contorno" />}
        {!computador && (
          <button
            type="button"
            aria-label="Criar"
            onClick={() => {
              haptic.light();
              aoCriar();
            }}
            className={BOTAO}
          >
            <Plus className="size-[18px]" aria-hidden="true" />
          </button>
        )}
        <NotificationBell variante="contorno" />
        <Link to="/perfil" aria-label="Perfil" onClick={() => haptic.selection()} className={BOTAO}>
          <span className="grid size-10 place-items-center overflow-hidden rounded-full">
            <FotoJogador tamanho={80} className="size-10 rounded-full object-cover" />
          </span>
        </Link>
      </div>
    </header>
  );
}
