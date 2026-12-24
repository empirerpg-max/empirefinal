import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Flame,
  Music,
  Tv,
  Disc3,
  MessageSquare,
  Upload,
  ListMusic,
  Mic2,
  Rocket,
  Sparkles,
} from "lucide-react";
import { useIsAdmin } from "@/hooks/useJogador";
import { haptic } from "@/lib/telegram";
import { ANO_DO_WRAPPED, abaWrappedVisivel, wrappedLiberado } from "@/lib/wrapped";
import { useDragScroll } from "@/hooks/useDragScroll";
import { StickyScrollArrowLeft, StickyScrollArrowRight } from "@/components/StickyScrollArrows";

const TABS = [
  { to: "/empire-play", label: "Início", icon: Flame, exact: true },
  { to: "/artistas", label: "Artistas", icon: Mic2 },
  { to: "/empire-play/musicas", label: "Músicas", icon: Music },
  { to: "/empire-play/videos", label: "Vídeos", icon: Tv },
  { to: "/empire-play/albuns", label: "Álbuns", icon: Disc3 },
  { to: "/empire-play/playlists", label: "Playlists", icon: ListMusic },
  { to: "/empire-play/wrapped", label: "Wrapped", icon: Sparkles },
  { to: "/empire-play/forum", label: "Fórum", icon: MessageSquare },
  { to: "/empire-play/gestao", label: "Gestão", icon: Upload },
  { to: "/empire-play/gestao-presave", label: "Gestão Pre save", icon: Rocket },
] as const;

export function EmpirePlayTabNav() {
  const tabsScroll = useDragScroll<HTMLElement>();
  const ehAdmin = useIsAdmin();
  const [liberado, setLiberado] = useState(false);
  useEffect(() => {
    let vivo = true;
    void wrappedLiberado(ANO_DO_WRAPPED).then((l) => vivo && setLiberado(l));
    return () => {
      vivo = false;
    };
  }, []);
  // Antes da liberação a aba nem aparece para o jogador: "em breve" já é aviso.
  const tabs = TABS.filter((t) => t.to !== "/empire-play/wrapped" || abaWrappedVisivel(ehAdmin, liberado));
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
      <nav
        ref={tabsScroll.ref}
        className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-2 scrollbar-hide border-b border-linha touch-pan-x flex-nowrap flex-1 cursor-grab active:cursor-grabbing select-none"
      >
        <StickyScrollArrowLeft
          show={tabsScroll.canScrollLeft}
          onClick={() => tabsScroll.scrollByAmount(-1)}
        />
        <StickyScrollArrowRight
          show={tabsScroll.canScrollRight}
          onClick={() => tabsScroll.scrollByAmount(1)}
        />
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <Link
              key={tab.to}
              to={tab.to}
              onClick={() => haptic.selection()}
              activeOptions={{ exact: "exact" in tab ? tab.exact : false }}
              className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl text-[11px] sm:text-xs font-black uppercase tracking-wider whitespace-nowrap transition-all shrink-0 bg-superficie-1 hover:bg-superficie-2 text-texto-secundario-4 hover:text-texto-principal"
              activeProps={{
                className: "!bg-fundo-esmeralda-500 !text-black shadow-lg shadow-fundo-esmeralda-500-20 scale-102",
              }}
            >
              <Icon className="size-3.5 sm:size-4" />
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
