import { useEffect, useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import logoIcon from "@/assets/logo-icon.png";
import { haptic } from "@/lib/telegram";
import { tamanhoDaCasca } from "@/lib/beta/casca";
import type { AbaBeta } from "@/lib/beta/casca";
import {
  ALTURA_PLAYER_COMPUTADOR,
  LARGURA_LATERAL,
  LARGURA_TRILHO,
  LATERAL_BIBLIOTECA,
  LATERAL_MEU_IMPERIO,
  deveSubirAoTopo,
  itensNavegacao,
} from "@/lib/beta/casca-telas";
import {
  IconeAlvo,
  IconeCaneta,
  IconeChart,
  IconeDisco,
  IconeForum,
  IconeInicio,
  IconeLista,
  IconePessoa,
  IconeSocial,
} from "./IconesPrototipo";

export { LARGURA_LATERAL, LARGURA_TRILHO };

export type TamanhoCasca = "celular" | "tablet" | "computador";

// Ícones das abas no protótipo: casa, disco, balão com linhas, eixo + linha, "Instagram".
const ICONES = {
  inicio: IconeInicio,
  catalogo: IconeDisco,
  forum: IconeForum,
  charts: IconeChart,
  social: IconeSocial,
} as const satisfies Record<AbaBeta, unknown>;

// Ícones dos atalhos da barra lateral (como no protótipo).
const ICONES_LATERAL: Record<string, (p: { className?: string }) => React.ReactNode> = {
  "/empire-play/playlists": IconeLista,
  "/ponto": IconeAlvo,
  "/perfil": IconePessoa,
  "/empire-play/gestao": IconeCaneta,
};

/** Fundo das barras do protótipo (topo, barra de baixo, trilho, barra lateral). */
const FUNDO_BARRA = { background: "var(--p-bar)", backdropFilter: "blur(20px) saturate(1.7)" } as const;
/** Brilho roxo do ícone da aba ativa. */
const BRILHO_ATIVA = { filter: "drop-shadow(0 0 8px rgba(149,122,248,.55))" } as const;
/** Rótulo da aba: clamp(10px, 2.9cqi, 11.5px), relativo à largura da tela (container). */
const ROTULO_ABA = { fontSize: "clamp(10px, 2.9cqi, 11.5px)" } as const;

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

/** Aba em coluna (barra de baixo e trilho): ícone 22, rótulo 10,73 px / 700, pontinho roxo na ativa. */
function ConteudoAbaColuna({ id, rotulo, ativa }: { id: AbaBeta; rotulo: string; ativa: boolean }) {
  const Icon = ICONES[id];
  return (
    <>
      <Icon className="size-[22px] shrink-0" style={ativa ? BRILHO_ATIVA : undefined} />
      <span className="max-w-full truncate whitespace-nowrap font-bold" style={ROTULO_ABA}>
        {rotulo}
      </span>
      <i
        aria-hidden="true"
        className={`size-1 shrink-0 rounded-full bg-[var(--p-accent)] ${ativa ? "opacity-100" : "opacity-0"}`}
      />
    </>
  );
}

const CLASSE_ABA_COLUNA = (ativa: boolean) =>
  `flex min-w-0 flex-col items-center justify-center gap-[3px] px-1 transition-colors ${
    ativa ? "text-[var(--p-fg)]" : "text-[var(--p-muted)] hover:text-[var(--p-fg)]"
  }`;

export function NavegacaoBeta({
  tamanho,
  tocando = false,
  aoCriar,
}: {
  tamanho: TamanhoCasca;
  /** Música no mini player: no computador a barra lateral termina acima do player fixo. */
  tocando?: boolean;
  aoCriar: () => void;
}) {
  const { pathname } = useLocation();
  const itens = itensNavegacao(pathname);

  if (tamanho === "celular") {
    // Barra encostada embaixo (protótipo): 74 px (6 + 51 + 16), largura total, borda de cima.
    // Sem @container: o cqi do rótulo vale a largura da tela, como no protótipo.
    return (
      <nav
        aria-label="Navegação principal"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-[var(--p-line)] px-1.5 pt-1.5"
        style={{ ...FUNDO_BARRA, paddingBottom: "max(16px, env(safe-area-inset-bottom))" }}
      >
        {itens.map((it) => (
          <LinkAba key={it.id} item={it} className={`h-[51px] ${CLASSE_ABA_COLUNA(it.ativa)}`}>
            <ConteudoAbaColuna id={it.id} rotulo={it.rotulo} ativa={it.ativa} />
          </LinkAba>
        ))}
      </nav>
    );
  }

  if (tamanho === "tablet") {
    // Trilho lateral (protótipo, tablet): 92 px, abas de 68 px a partir de 76 px do alto.
    return (
      <nav
        aria-label="Navegação principal"
        className="fixed inset-y-0 left-0 z-40 grid auto-rows-[68px] content-start border-r border-[var(--p-line)] px-1.5 pb-24"
        style={{
          ...FUNDO_BARRA,
          width: LARGURA_TRILHO,
          // Sem container acima, o cqi do rótulo vale a largura da tela (como no protótipo).
          paddingTop: "calc(76px + env(safe-area-inset-top))",
        }}
      >
        {itens.map((it) => (
          <LinkAba key={it.id} item={it} className={CLASSE_ABA_COLUNA(it.ativa)}>
            <ConteudoAbaColuna id={it.id} rotulo={it.rotulo} ativa={it.ativa} />
          </LinkAba>
        ))}
      </nav>
    );
  }

  const secoes = [LATERAL_BIBLIOTECA, LATERAL_MEU_IMPERIO];
  // Barra lateral (protótipo, computador): 240 px; termina acima do player fixo quando há música.
  return (
    <nav
      aria-label="Navegação principal"
      className="fixed top-0 left-0 z-40 flex flex-col gap-0.5 overflow-y-auto border-r border-[var(--p-line)] px-3 pb-[100px]"
      style={{
        ...FUNDO_BARRA,
        width: LARGURA_LATERAL,
        bottom: tocando ? ALTURA_PLAYER_COMPUTADOR : 0,
        paddingTop: "calc(18px + env(safe-area-inset-top))",
      }}
    >
      <Link
        to="/"
        preload="intent"
        aria-label="Início"
        className="flex min-h-10 min-w-0 shrink-0 items-center gap-2 px-2.5 pb-3"
      >
        <img src={logoIcon} alt="" className="h-8 w-[22px] shrink-0 object-contain" />
        <span
          className="truncate uppercase"
          style={{ fontWeight: 900, fontStyle: "italic", letterSpacing: "-0.03em", fontSize: 16 }}
        >
          Empire <span className="text-[var(--p-accent)]">Hub</span>
        </span>
      </Link>
      <button
        type="button"
        onClick={() => {
          haptic.selection();
          aoCriar();
        }}
        className="mb-1.5 flex min-h-10 w-full min-w-0 shrink-0 items-center justify-center gap-3 rounded-[10px] bg-[var(--p-fg)] px-3.5 py-2 text-[13.5px] font-bold text-[var(--p-bg)] hover:opacity-90"
      >
        <IconeCaneta className="size-[18px] shrink-0" />
        <span className="truncate">Criar</span>
      </button>
      {itens.map((it) => {
        const Icon = ICONES[it.id];
        return (
          <LinkAba
            key={it.id}
            item={it}
            className={`flex h-[46px] min-w-0 shrink-0 items-center gap-3.5 rounded-[10px] px-3.5 text-sm font-bold transition-colors ${
              it.ativa
                ? "bg-[var(--p-surface)] text-[var(--p-fg)]"
                : "text-[var(--p-muted)] hover:text-[var(--p-fg)]"
            }`}
          >
            <Icon className="size-[22px] shrink-0" style={it.ativa ? BRILHO_ATIVA : undefined} />
            <span className="truncate">{it.rotulo}</span>
          </LinkAba>
        );
      })}
      <div className="mt-3.5 grid gap-1 border-t border-[var(--p-line)] pt-3.5">
        {secoes.map((s) => (
          <div key={s.titulo} className="contents">
            <p className="truncate px-3.5 pt-2.5 pb-0.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-[var(--p-muted)]">
              {s.titulo}
            </p>
            {s.itens.map((l) => {
              const Icon = ICONES_LATERAL[l.to];
              return (
                <Link
                  key={l.to}
                  to={l.to}
                  preload="intent"
                  activeOptions={{ exact: true }}
                  onClick={() => haptic.selection()}
                  className="flex min-h-10 min-w-0 items-center gap-3 rounded-[10px] px-3.5 py-2 text-[13.5px] font-bold text-[var(--p-muted)] transition-colors hover:bg-[var(--p-surface)] hover:text-[var(--p-fg)]"
                >
                  {Icon && <Icon className="size-[18px] shrink-0" />}
                  <span className="truncate">{l.rotulo}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </div>
    </nav>
  );
}
