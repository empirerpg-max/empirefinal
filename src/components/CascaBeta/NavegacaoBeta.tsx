import { useEffect, useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { Home, MessagesSquare, Plus, PlayCircle, Share2, TrendingUp } from "lucide-react";
import logoIcon from "@/assets/logo-icon.png";
import { haptic } from "@/lib/telegram";
import { tamanhoDaCasca } from "@/lib/beta/casca";
import type { AbaBeta } from "@/lib/beta/casca";
import {
  LARGURA_LATERAL,
  LARGURA_TRILHO,
  LATERAL_BIBLIOTECA,
  LATERAL_MEU_IMPERIO,
  deveSubirAoTopo,
  itensNavegacao,
} from "@/lib/beta/casca-telas";

export { LARGURA_LATERAL, LARGURA_TRILHO };

export type TamanhoCasca = "celular" | "tablet" | "computador";

const ICONES = {
  inicio: Home,
  catalogo: PlayCircle,
  forum: MessagesSquare,
  charts: TrendingUp,
  social: Share2,
} as const satisfies Record<AbaBeta, unknown>;

/** Tamanho da casca pela largura da janela. "celular" no SSR. */
export function useTamanhoCasca(): TamanhoCasca {
  const [tamanho, setTamanho] = useState<TamanhoCasca>(() =>
    typeof window === "undefined" ? "celular" : tamanhoDaCasca(window.innerWidth),
  );
  useEffect(() => {
    const atualizar = () => setTamanho(tamanhoDaCasca(window.innerWidth));
    atualizar();
    window.addEventListener("resize", atualizar);
    return () => window.removeEventListener("resize", atualizar);
  }, []);
  return tamanho;
}

function subirAoTopo() {
  document.getElementById("app-scroll")?.scrollTo({ top: 0, behavior: "smooth" });
}

function LinkAba({
  item,
  className,
  children,
}: {
  item: { to: string; rotulo: string; ativa: boolean };
  className: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      to={item.to}
      preload="intent"
      // exact: senão o Link marca sozinho aria-current="page" em toda rota que
      // começa com o `to` (ex.: Catálogo aceso em /empire-play/forum).
      activeOptions={{ exact: true }}
      aria-current={item.ativa ? "page" : undefined}
      onClick={(e) => {
        haptic.selection();
        if (deveSubirAoTopo(item.ativa)) {
          e.preventDefault();
          subirAoTopo();
        }
      }}
      className={className}
    >
      {children}
    </Link>
  );
}

export function NavegacaoBeta({ tamanho, aoCriar }: { tamanho: TamanhoCasca; aoCriar: () => void }) {
  const { pathname } = useLocation();
  const itens = itensNavegacao(pathname);

  if (tamanho === "celular") {
    return (
      <nav
        aria-label="Navegação principal"
        className="fixed inset-x-0 z-40 pointer-events-none"
        style={{ bottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
      >
        <div className="mx-auto w-full max-w-full px-2 pointer-events-auto">
          <div
            className="relative grid grid-cols-5 gap-0.5 rounded-full border border-white/10 bg-white/[0.04] px-1.5 py-1 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.7)]"
            style={{ backdropFilter: "blur(28px) saturate(180%)" }}
          >
            <span className="pointer-events-none absolute inset-0 rounded-full bg-gradient-to-b from-white/[0.06] to-transparent" />
            {itens.map((it) => {
              const Icon = ICONES[it.id];
              return (
                <LinkAba
                  key={it.id}
                  item={it}
                  className={`relative flex min-w-0 flex-col items-center justify-center gap-0.5 min-h-12 px-1 rounded-full transition-all ${
                    it.ativa
                      ? "text-primary-foreground bg-primary shadow-[0_8px_24px_-6px_rgba(var(--primary-rgb),0.7)]"
                      : "text-muted-foreground hover:text-foreground hover:bg-white/5"
                  }`}
                >
                  <Icon className="size-[18px] shrink-0" strokeWidth={it.ativa ? 2.5 : 2} aria-hidden="true" />
                  <span className="max-w-full truncate text-[10px] font-bold leading-none">{it.rotulo}</span>
                </LinkAba>
              );
            })}
          </div>
        </div>
      </nav>
    );
  }

  if (tamanho === "tablet") {
    return (
      <nav
        aria-label="Navegação principal"
        className="fixed inset-y-0 left-0 z-40 flex flex-col items-center gap-1 border-r border-white/10 bg-background/80 px-1.5 py-3"
        style={{ width: LARGURA_TRILHO, backdropFilter: "blur(28px) saturate(180%)", paddingTop: "max(0.75rem, env(safe-area-inset-top))" }}
      >
        {itens.map((it) => {
          const Icon = ICONES[it.id];
          return (
            <LinkAba
              key={it.id}
              item={it}
              className={`flex w-full min-w-0 min-h-12 flex-col items-center justify-center gap-1 rounded-2xl px-1 transition-all ${
                it.ativa ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-white/5"
              }`}
            >
              <Icon className="size-5 shrink-0" strokeWidth={it.ativa ? 2.5 : 2} aria-hidden="true" />
              <span className="max-w-full truncate text-[11px] font-bold leading-none">{it.rotulo}</span>
            </LinkAba>
          );
        })}
      </nav>
    );
  }

  const secoes = [LATERAL_BIBLIOTECA, LATERAL_MEU_IMPERIO];
  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-y-0 left-0 z-40 flex flex-col gap-1 overflow-y-auto border-r border-white/10 bg-background/80 px-3 py-4"
      style={{ width: LARGURA_LATERAL, backdropFilter: "blur(28px) saturate(180%)", paddingTop: "max(1rem, env(safe-area-inset-top))" }}
    >
      <Link to="/" preload="intent" className="mb-2 flex min-w-0 items-center gap-2 px-2">
        <img src={logoIcon} alt="" className="size-8 shrink-0" />
        <span className="truncate text-sm font-black tracking-tight">EMPIRE HUB</span>
      </Link>
      <button
        type="button"
        onClick={() => {
          haptic.selection();
          aoCriar();
        }}
        className="mb-2 flex min-h-10 w-full min-w-0 items-center justify-center gap-2 rounded-full bg-primary px-3 text-sm font-bold text-primary-foreground"
      >
        <Plus className="size-4 shrink-0" strokeWidth={2.5} aria-hidden="true" />
        <span className="truncate">Criar</span>
      </button>
      {itens.map((it) => {
        const Icon = ICONES[it.id];
        return (
          <LinkAba
            key={it.id}
            item={it}
            className={`flex min-h-10 min-w-0 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-all ${
              it.ativa ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-white/5"
            }`}
          >
            <Icon className="size-5 shrink-0" strokeWidth={it.ativa ? 2.5 : 2} aria-hidden="true" />
            <span className="truncate">{it.rotulo}</span>
          </LinkAba>
        );
      })}
      {secoes.map((s) => (
        <div key={s.titulo} className="mt-4 flex flex-col gap-1">
          <p className="truncate px-3 text-[11px] font-bold uppercase tracking-wide text-muted-foreground/70">{s.titulo}</p>
          {s.itens.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              preload="intent"
              activeOptions={{ exact: true }}
              onClick={() => haptic.selection()}
              className="flex min-h-10 min-w-0 items-center rounded-xl px-3 text-sm font-medium text-muted-foreground transition-all hover:bg-white/5 hover:text-foreground"
            >
              <span className="truncate">{l.rotulo}</span>
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}
