import { useCallback, useEffect, useLayoutEffect, useRef, type MouseEvent, type ReactNode } from "react";
import { Link, useLocation, useRouter } from "@tanstack/react-router";
import {
  Bookmark,
  Clock,
  Disc3,
  Home,
  ListMusic,
  MessagesSquare,
  Music2,
  Plus,
  TrendingUp,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";
import { ABAS_CASCA, abaDaRota, type AbaId, type TamanhoCasca } from "@/lib/casca/abas";
import { destinoAoTocar, lembrar, type MemoriaAbas } from "@/lib/casca/memoriaAbas";
import { haptic } from "@/lib/telegram";
import { motion } from "motion/react";
import { useMovimento } from "@/hooks/useMovimento";
import { CLASSE_TOQUE } from "@/lib/movimento";
import logoIcon from "@/assets/logo-icon.png";

const ICONES: Record<AbaId, LucideIcon> = {
  inicio: Home,
  catalogo: Disc3,
  forum: MessagesSquare,
  charts: TrendingUp,
  social: Users,
};

function appScroll(): HTMLElement | null {
  return typeof document === "undefined" ? null : document.getElementById("app-scroll");
}

/** Clique "normal" (sem Ctrl/Cmd/Shift, botão principal): esse a casca trata; o resto fica com o navegador. */
function cliqueSimples(e: MouseEvent): boolean {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}

/**
 * Abas da casca com memória: ao SAIR de uma rota que tem aba, guarda a URL e a
 * rolagem do #app-scroll; tocar numa aba volta onde o jogador parou nela, e
 * tocar na aba ativa sobe ao topo.
 */
function useAbasCasca() {
  const router = useRouter();
  const { pathname, href } = useLocation();
  const abaAtual = abaDaRota(pathname);
  const memoria = useRef<MemoriaAbas>({});
  // Rota atual e a última rolagem vista nela (atualizada pelo evento de rolagem).
  const atual = useRef<{ aba: AbaId | null; href: string; rolagem: number }>({ aba: abaAtual, href, rolagem: 0 });
  // Restauração de rolagem em andamento (um toque novo ou o dedo do jogador cancela).
  const restauracao = useRef(0);

  useEffect(() => {
    const el = appScroll();
    if (!el) return;
    const aoRolar = () => {
      atual.current.rolagem = el.scrollTop;
    };
    const cancelarRestauracao = () => {
      restauracao.current++;
    };
    el.addEventListener("scroll", aoRolar, { passive: true });
    el.addEventListener("wheel", cancelarRestauracao, { passive: true });
    el.addEventListener("touchstart", cancelarRestauracao, { passive: true });
    return () => {
      el.removeEventListener("scroll", aoRolar);
      el.removeEventListener("wheel", cancelarRestauracao);
      el.removeEventListener("touchstart", cancelarRestauracao);
    };
  }, []);

  // Troca de rota: o que estava antes vai para a memória da aba dele. Efeito de
  // layout: roda antes de qualquer evento de rolagem da tela nova.
  useLayoutEffect(() => {
    const antes = atual.current;
    if (antes.href === href) return;
    if (antes.aba) memoria.current = lembrar(memoria.current, antes.aba, antes.href, antes.rolagem);
    atual.current = { aba: abaDaRota(pathname), href, rolagem: 0 };
  }, [href, pathname]);

  /** A raiz sobe o #app-scroll ao topo na troca de rota; aqui espera assentar e devolve a rolagem guardada. */
  const restaurar = useCallback((destino: string, rolagem: number) => {
    const id = ++restauracao.current;
    const inicio = Date.now();
    let certas = 0;
    const passo = () => {
      const el = appScroll();
      if (!el || id !== restauracao.current || atual.current.href !== destino) return;
      if (Math.abs(el.scrollTop - rolagem) < 2) certas++;
      else {
        certas = 0;
        el.scrollTo({ top: rolagem, behavior: "instant" as ScrollBehavior });
      }
      // Conteúdo que carrega depois (listas) pode ainda não ter altura: tenta por até 1,5 s.
      if (certas < 3 && Date.now() - inicio < 1500) window.setTimeout(passo, 100);
    };
    window.requestAnimationFrame(() => window.requestAnimationFrame(passo));
  }, []);

  const tocar = useCallback(
    (aba: AbaId) => {
      haptic.selection();
      const d = destinoAoTocar(memoria.current, aba, abaAtual);
      if (d.tipo === "topo") {
        restauracao.current++;
        appScroll()?.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      const ida = router.navigate({ href: d.href });
      if (d.rolagem > 0) void Promise.resolve(ida).then(() => restaurar(d.href, d.rolagem));
    },
    [abaAtual, router, restaurar],
  );

  return { abaAtual, tocar };
}

/** Link de aba: é um <a> de verdade (abre em nova guia com Ctrl/Cmd), mas o toque simples passa pela memória. */
function LinkAba({
  aba,
  ativa,
  aoTocar,
  className,
  children,
}: {
  aba: (typeof ABAS_CASCA)[number];
  ativa: boolean;
  aoTocar: (aba: AbaId) => void;
  className: string;
  children: ReactNode;
}) {
  return (
    <a
      href={aba.para}
      aria-current={ativa ? "page" : undefined}
      onClick={(e) => {
        if (!cliqueSimples(e)) return;
        e.preventDefault();
        aoTocar(aba.id);
      }}
      className={className}
    >
      {children}
    </a>
  );
}

/**
 * Indicador da aba ativa (spec 6.23): um só por navegação, desliza de uma aba
 * para a outra (`layoutId`) com a mola; com "reduzir movimento" troca na hora.
 * Fica DENTRO do item, em `z-0` no contexto da navegação (o item não isola),
 * e o ícone/rótulo de TODOS os itens ficam em `z-[1]`: deslizando, ele passa
 * por baixo do ícone e do rótulo da aba anterior, nunca por cima.
 */
function IndicadorAba({ id, className }: { id: string; className: string }) {
  const { layout } = useMovimento();
  return (
    <motion.span
      layoutId={id}
      aria-hidden="true"
      className={`pointer-events-none absolute z-0 ${className}`}
      transition={layout}
    />
  );
}

/** Celular: barra fixa embaixo com as 5 abas. */
function BarraAbas({ abaAtual, tocar }: { abaAtual: AbaId | null; tocar: (aba: AbaId) => void }) {
  return (
    <nav
      aria-label="Abas"
      className="fixed inset-x-0 bottom-0 z-50 flex flex-col border-t border-linha bg-background/85 backdrop-blur"
      style={{ height: "calc(3.5rem + env(safe-area-inset-bottom))", paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="flex min-h-0 flex-1 gap-2 px-1">
        {ABAS_CASCA.map((aba) => {
          const Icone = ICONES[aba.id];
          const ativa = aba.id === abaAtual;
          return (
            <li key={aba.id} className="flex min-w-0 flex-1">
              <LinkAba
                aba={aba}
                ativa={ativa}
                aoTocar={tocar}
                className={`relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 ${CLASSE_TOQUE} ${
                  ativa ? "text-foreground" : "text-texto-secundario"
                }`}
              >
                {ativa && (
                  <IndicadorAba
                    id="casca-aba-barra"
                    className="inset-x-0 top-[7px] mx-auto h-[30px] w-[min(3.5rem,100%)] rounded-full bg-superficie-1"
                  />
                )}
                <Icone className="relative z-[1] size-[22px] shrink-0" strokeWidth={ativa ? 2.4 : 2} aria-hidden="true" />
                <span
                  className={`relative z-[1] max-w-full truncate text-[clamp(10px,2.8vw,11.5px)] leading-tight ${ativa ? "font-semibold" : "font-medium"}`}
                >
                  {aba.rotulo}
                </span>
              </LinkAba>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Tablet: trilho fixo à esquerda (88 px) com ＋ Criar no topo e as 5 abas empilhadas. */
function TrilhoLateral({
  abaAtual,
  tocar,
  aoCriar,
}: {
  abaAtual: AbaId | null;
  tocar: (aba: AbaId) => void;
  aoCriar: (gatilho?: HTMLElement) => void;
}) {
  const item = `relative flex h-16 w-full min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-1 ${CLASSE_TOQUE}`;
  return (
    <nav
      aria-label="Abas"
      className="fixed bottom-0 left-0 top-0 z-50 flex w-[88px] flex-col gap-2 overflow-y-auto border-r border-linha bg-background px-1 pb-2"
      style={{ paddingTop: "calc(env(safe-area-inset-top) + 0.5rem)" }}
    >
      <button
        type="button"
        onClick={(e) => {
          haptic.light();
          aoCriar(e.currentTarget);
        }}
        className={`${item} shrink-0 text-foreground`}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-full border border-linha">
          <Plus className="size-[18px]" aria-hidden="true" />
        </span>
        <span className="max-w-full truncate text-[11.5px] font-medium leading-tight">Criar</span>
      </button>
      <ul className="flex flex-col gap-2">
        {ABAS_CASCA.map((aba) => {
          const Icone = ICONES[aba.id];
          const ativa = aba.id === abaAtual;
          return (
            <li key={aba.id} className="min-w-0">
              <LinkAba
                aba={aba}
                ativa={ativa}
                aoTocar={tocar}
                className={`${item} ${ativa ? "text-foreground" : "text-texto-secundario hover:bg-superficie-1"}`}
              >
                {ativa && <IndicadorAba id="casca-aba-trilho" className="inset-0 rounded-2xl bg-superficie-1" />}
                <Icone className="relative z-[1] size-[22px] shrink-0" strokeWidth={ativa ? 2.4 : 2} aria-hidden="true" />
                <span className={`relative z-[1] max-w-full truncate text-[11.5px] leading-tight ${ativa ? "font-semibold" : "font-medium"}`}>
                  {aba.rotulo}
                </span>
              </LinkAba>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

const ITEM_LATERAL = `relative flex h-11 w-full min-w-0 items-center gap-3 rounded-xl px-3 text-sm ${CLASSE_TOQUE}`;

/** Atalho da barra lateral do computador (URL fixa, com busca). */
function AtalhoLateral({ href, icone: Icone, rotulo }: { href: string; icone: LucideIcon; rotulo: string }) {
  const router = useRouter();
  const { href: atual } = useLocation();
  const ativo = atual === href;
  return (
    <li className="min-w-0">
      <a
        href={href}
        aria-current={ativo ? "page" : undefined}
        onClick={(e) => {
          if (!cliqueSimples(e)) return;
          e.preventDefault();
          haptic.selection();
          void router.navigate({ href });
        }}
        className={`${ITEM_LATERAL} ${ativo ? "bg-superficie-1 font-semibold text-foreground" : "font-medium text-texto-secundario hover:bg-superficie-1 hover:text-foreground"}`}
      >
        <Icone className="size-5 shrink-0" aria-hidden="true" />
        <span className="min-w-0 truncate">{rotulo}</span>
      </a>
    </li>
  );
}

function TituloLateral({ children }: { children: ReactNode }) {
  return <p className="mt-5 mb-1 truncate px-3 text-xs font-semibold uppercase tracking-wide text-texto-secundario">{children}</p>;
}

/** Computador: barra lateral completa (240 px). */
function BarraLateral({
  abaAtual,
  tocar,
  aoCriar,
}: {
  abaAtual: AbaId | null;
  tocar: (aba: AbaId) => void;
  aoCriar: (gatilho?: HTMLElement) => void;
}) {
  return (
    <aside
      aria-label="Navegação"
      className="fixed bottom-0 left-0 top-0 z-50 flex w-[240px] flex-col overflow-y-auto border-r border-linha bg-background px-3 pb-4"
    >
      <div className="flex shrink-0 items-center" style={{ height: "calc(3.5rem + env(safe-area-inset-top))", paddingTop: "env(safe-area-inset-top)" }}>
        <Link
          to="/"
          aria-label="Início"
          onClick={() => haptic.selection()}
          className="flex min-h-11 min-w-0 items-center gap-2 rounded-xl px-1"
        >
          <img src={logoIcon} alt="" className="size-9 shrink-0 rounded-xl object-contain" />
          <span className="truncate whitespace-nowrap text-base font-bold italic uppercase leading-none tracking-tighter">
            Empire Hub
          </span>
        </Link>
      </div>
      <button
        type="button"
        onClick={(e) => {
          haptic.light();
          aoCriar(e.currentTarget);
        }}
        className={`mt-2 flex h-11 w-full min-w-0 shrink-0 items-center justify-center gap-2 rounded-full bg-destaque px-4 text-sm font-semibold text-white ${CLASSE_TOQUE} hover:brightness-110`}
      >
        <Plus className="size-5 shrink-0" aria-hidden="true" />
        <span className="truncate">Criar</span>
      </button>
      <nav aria-label="Abas" className="mt-4">
        <ul className="flex flex-col gap-1">
          {ABAS_CASCA.map((aba) => {
            const Icone = ICONES[aba.id];
            const ativa = aba.id === abaAtual;
            return (
              <li key={aba.id} className="min-w-0">
                <LinkAba
                  aba={aba}
                  ativa={ativa}
                  aoTocar={tocar}
                  className={`${ITEM_LATERAL} ${ativa ? "font-semibold text-foreground" : "font-medium text-texto-secundario hover:bg-superficie-1 hover:text-foreground"}`}
                >
                  {ativa && <IndicadorAba id="casca-aba-lateral" className="inset-0 rounded-xl bg-superficie-1" />}
                  <Icone className="relative z-[1] size-5 shrink-0" strokeWidth={ativa ? 2.4 : 2} aria-hidden="true" />
                  <span className="relative z-[1] min-w-0 truncate">{aba.rotulo}</span>
                </LinkAba>
              </li>
            );
          })}
        </ul>
      </nav>
      <TituloLateral>Sua biblioteca</TituloLateral>
      <ul className="flex flex-col gap-1">
        <AtalhoLateral href="/perfil?biblioteca=playlists" icone={ListMusic} rotulo="Minhas playlists" />
        <AtalhoLateral href="/perfil?biblioteca=salvos" icone={Bookmark} rotulo="Salvos" />
      </ul>
      <TituloLateral>Meu Império</TituloLateral>
      <ul className="flex flex-col gap-1">
        <AtalhoLateral href="/perfil" icone={User} rotulo="Perfil e economia" />
        <AtalhoLateral href="/empire-play/gestao?acao=editar" icone={Music2} rotulo="Meus lançamentos" />
        <AtalhoLateral href="/ponto" icone={Clock} rotulo="Ponto" />
      </ul>
    </aside>
  );
}

/**
 * Navegação do Beta por tamanho: barra de 5 abas embaixo (celular), trilho
 * lateral de 88 px (tablet) ou barra lateral completa de 240 px (computador).
 * A memória por aba vive aqui e sobrevive à troca de tamanho.
 */
export function NavBeta({ tamanho, aoCriar }: { tamanho: TamanhoCasca; aoCriar: () => void }) {
  const { abaAtual, tocar } = useAbasCasca();
  if (tamanho === "celular") return <BarraAbas abaAtual={abaAtual} tocar={tocar} />;
  if (tamanho === "tablet") return <TrilhoLateral abaAtual={abaAtual} tocar={tocar} aoCriar={aoCriar} />;
  return <BarraLateral abaAtual={abaAtual} tocar={tocar} aoCriar={aoCriar} />;
}
