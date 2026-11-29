import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Plus, User } from "lucide-react";
import logoIcon from "@/assets/logo-icon.png";
import { haptic } from "@/lib/telegram";
import { driveImg, driveRawImg } from "@/lib/api";
import { SeloBeta } from "@/components/Beta/SeloBeta";
import { BuscaRapida } from "@/components/BuscaRapida";
import { NotificationBell } from "@/components/NotificationBell";
import { getStoredLogin, isImpersonating, stopImpersonating } from "@/components/LoginScreen";
import {
  ALTURA_TOPO_BETA,
  ALTURA_VENDO_COMO,
  alturaTopoBeta,
  itensTopoBeta,
  mostrarVendoComo,
} from "@/lib/beta/casca-telas";

export { ALTURA_TOPO_BETA, ALTURA_VENDO_COMO, alturaTopoBeta };

const BOTAO_REDONDO =
  "relative shrink-0 size-10 sm:size-11 grid place-items-center rounded-full border border-white/10 bg-white/[0.04] text-foreground active:scale-95 transition-all hover:bg-white/[0.08] hover:border-primary/30";

function FotoPerfil() {
  const foto = getStoredLogin()?.fotoPerfil || "";
  // "sized" → "raw" (proxy autenticado) → "falhou", como no BottomNav.
  const [estagio, setEstagio] = useState<"sized" | "raw" | "falhou">("sized");
  useEffect(() => {
    setEstagio("sized");
  }, [foto]);
  return (
    <Link
      to="/perfil"
      aria-label="Meu Império"
      onClick={() => haptic.selection()}
      className={`${BOTAO_REDONDO} overflow-hidden bg-neutral-500/30`}
    >
      {foto && estagio !== "falhou" ? (
        <img
          src={estagio === "raw" ? driveRawImg(foto) : driveImg(foto, 60)}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setEstagio((s) => (s === "sized" ? "raw" : "falhou"))}
          className="size-full rounded-full object-cover"
        />
      ) : (
        <User className="size-5 shrink-0" aria-hidden="true" />
      )}
    </Link>
  );
}

/** Topo da casca nova do Beta: logo, nome, selo, lupa, Criar, sino e foto. */
export function TopoBeta({
  aoCriar,
  mostrarCriar,
  mostrarLogo = true,
  esquerda = 0,
}: {
  aoCriar: () => void;
  mostrarCriar: boolean;
  /** Logo e nome (no computador ficam só na barra lateral). */
  mostrarLogo?: boolean;
  /** Px livres à esquerda (trilho/barra lateral no tablet e no computador). */
  esquerda?: number;
}) {
  const vendoComo = mostrarVendoComo(isImpersonating());
  const itens = itensTopoBeta({ mostrarCriar });
  const tem = (id: string) => itens.some((i) => i.id === id);
  // z-[60]: acima da fileira do Início (z-[59]), porque o painel do sino mora
  // dentro do topo e começa logo abaixo dele, por cima da fileira. Telas cheias
  // em z-[60] (zoom de foto da TV, confirmação do Fórum) vêm depois no DOM e
  // ficam por cima do topo.
  return (
    <header
      className="fixed top-0 inset-x-0 z-[60] border-b border-white/[0.06] bg-gradient-to-b from-background/85 via-background/70 to-background/40 pt-[env(safe-area-inset-top)]"
      style={{ backdropFilter: "blur(28px) saturate(180%)", left: esquerda }}
    >
      <div
        className="@container flex items-center gap-1 px-3 sm:px-6"
        style={{ height: ALTURA_TOPO_BETA }}
      >
        {mostrarLogo && (
          <Link
            to="/"
            onClick={() => haptic.selection()}
            aria-label="Início"
            className="relative shrink-0 flex items-center gap-2.5"
          >
            <img src={logoIcon} alt="Empire" className="size-9 rounded-xl object-contain" />
            <span className="font-black italic uppercase tracking-tighter text-base leading-none whitespace-nowrap @max-[369px]:hidden">
              <span className="bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">Empire</span>
              <span className="text-primary"> Hub</span>
            </span>
          </Link>
        )}
        <SeloBeta />
        <div className="flex-1 min-w-0" />
        {/* Lupa e sino são os mesmos da versão anterior (size-9 no celular); aqui
            sobem para 40 px sem mexer no markup deles. */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5 max-sm:[&>button]:size-10 max-sm:[&>div>button]:size-10">
          {tem("busca") && <BuscaRapida />}
          {tem("criar") && (
            <button
              type="button"
              aria-label="Criar"
              onClick={() => {
                haptic.light();
                aoCriar();
              }}
              className={`${BOTAO_REDONDO} text-primary`}
            >
              <Plus className="size-5 shrink-0" strokeWidth={2.5} aria-hidden="true" />
            </button>
          )}
          {tem("sino") && <NotificationBell />}
          {tem("perfil") && <FotoPerfil />}
        </div>
      </div>
      {vendoComo && (
        <div
          className="flex items-center justify-between gap-2 px-3 sm:px-6 bg-amber-400/15 border-t border-amber-400/30 text-xs"
          style={{ height: ALTURA_VENDO_COMO }}
        >
          <span className="min-w-0 truncate font-semibold text-amber-300">
            Vendo como @{getStoredLogin()?.usuario}
          </span>
          <button
            type="button"
            onClick={() => {
              if (stopImpersonating()) window.location.reload();
            }}
            className="shrink-0 min-h-10 -my-2 px-2 font-bold text-amber-300 underline underline-offset-2"
          >
            Voltar a ser admin
          </button>
        </div>
      )}
    </header>
  );
}
