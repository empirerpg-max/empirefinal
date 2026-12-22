import { useCallback, useEffect, useLayoutEffect, useRef, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { Link, useLocation, useRouter } from "@tanstack/react-router";
import { Heart, ListMusic, PenLine, Target, User, type LucideIcon } from "lucide-react";
import { ABAS_CASCA, ATRIBUTO_ROLAGEM_TELA, abaDaRota, abaMarcadaDaRota, type AbaId, type TamanhoCasca } from "@/lib/casca/abas";
import { destinoAoTocar, lembrar, type MemoriaAbas } from "@/lib/casca/memoriaAbas";
import { haptic } from "@/lib/telegram";
import { motion } from "motion/react";
import { useMovimento } from "@/hooks/useMovimento";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { fecharCamadasEDepois, haCamadaAberta } from "@/hooks/useHistoryOverlay";
import logoIcon from "@/assets/logo-icon.png";

/**
 * Ícones das 5 abas: os traços do protótipo (casa, disco, balão do fórum,
 * gráfico, câmera do Social), em SVG de 24×24, traço 2.
 */
function iconeAba(caminhos: ReactNode) {
  return function IconeAba({ className, style }: { className?: string; style?: CSSProperties }) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={className}
        style={style}
      >
        {caminhos}
      </svg>
    );
  };
}
const ICONES: Record<AbaId, (p: { className?: string; style?: CSSProperties }) => ReactNode> = {
  inicio: iconeAba(<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />),
  catalogo: iconeAba(
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="2.5" />
    </>,
  ),
  forum: iconeAba(
    <>
      <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12z" />
      <path d="M8.5 11h7M8.5 14h4" />
    </>,
  ),
  charts: iconeAba(
    <>
      <path d="M3 3v18h18" />
      <path d="m7 15 4-4 3 3 5-6" />
    </>,
  ),
  social: iconeAba(
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.3" cy="6.7" r="1" fill="currentColor" />
    </>,
  ),
};

/** Brilho roxo do ícone da aba ativa no escuro (protótipo). */
const BRILHO_ATIVA = "drop-shadow(0 0 8px rgba(149,122,248,.55))";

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
 * tocar na aba ativa sobe ao topo (o #app-scroll e, em Charts/TV, o elemento
 * interno que rola, `ATRIBUTO_ROLAGEM_TELA`).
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
    // Clique/arrasto da barra de rolagem (mouse) e teclas (setas, Page Down,
    // espaço) também são o jogador rolando: a restauração não briga com ele.
    el.addEventListener("pointerdown", cancelarRestauracao, { passive: true });
    window.addEventListener("keydown", cancelarRestauracao);
    return () => {
      el.removeEventListener("scroll", aoRolar);
      el.removeEventListener("wheel", cancelarRestauracao);
      el.removeEventListener("touchstart", cancelarRestauracao);
      el.removeEventListener("pointerdown", cancelarRestauracao);
      window.removeEventListener("keydown", cancelarRestauracao);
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
      const d = destinoAoTocar(memoria.current, aba, abaAtual, atual.current.href);
      if (d.tipo === "topo") {
        restauracao.current++;
        appScroll()?.scrollTo({ top: 0, behavior: "smooth" });
        // Charts e TV rolam num elemento interno (a tela fixa inteira): ele sobe também.
        document.querySelector(`[${ATRIBUTO_ROLAGEM_TELA}]`)?.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      const ida = router.navigate({ href: d.href });
      if (d.rolagem > 0) void Promise.resolve(ida).then(() => restaurar(d.href, d.rolagem));
    },
    [abaAtual, router, restaurar],
  );

  // Só o visual: tela empilhada marca o Início (protótipo); o toque usa a aba real.
  return { abaMarcada: abaMarcadaDaRota(pathname), tocar };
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
        // Camada aberta ao lado (ex.: "Tocando agora" no tablet/computador): fecha antes de ir.
        fecharCamadasEDepois(() => aoTocar(aba.id));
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
 * Barra e trilho: o ponto roxo, dentro do lugar dele embaixo do rótulo.
 * Barra lateral: o fundo do item. Fica DENTRO do item, em `z-0` no contexto da navegação (o item não isola),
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

/**
 * Conteúdo de uma aba da barra/trilho (protótipo `.tab`): ícone de 22 px,
 * rótulo 700 e, embaixo, o ponto roxo de 4 px da aba ativa (o indicador que
 * desliza, `layoutId`). O lugar do ponto existe em todas as abas (o rótulo não
 * pula); o ponto mora dentro dele.
 */
function ConteudoAba({ aba, ativa, grupo, rotulo }: { aba: AbaId; ativa: boolean; grupo: string; rotulo: string }) {
  const Icone = ICONES[aba];
  return (
    <>
      <Icone
        className="relative z-[1] size-[22px] shrink-0"
        style={ativa ? { filter: BRILHO_ATIVA } : undefined}
      />
      <span className="relative z-[1] max-w-full truncate leading-tight">{rotulo}</span>
      <span className="relative z-[1] size-1 shrink-0" aria-hidden="true">
        {ativa && <IndicadorAba id={grupo} className="inset-0 rounded-full bg-destaque" />}
      </span>
    </>
  );
}

/** Celular: barra fixa embaixo com as 5 abas (protótipo `.tabbar`). */
function BarraAbas({ abaAtual, tocar }: { abaAtual: AbaId | null; tocar: (aba: AbaId) => void }) {
  return (
    <nav
      aria-label="Abas"
      className="fixed inset-x-0 bottom-0 z-50 flex flex-col border-t border-linha bg-background/[0.82] backdrop-blur-[20px] backdrop-saturate-[1.7]"
      style={{ height: "calc(3.5rem + env(safe-area-inset-bottom))", paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="grid min-h-0 flex-1 grid-cols-5 px-1.5">
        {ABAS_CASCA.map((aba) => {
          const ativa = aba.id === abaAtual;
          return (
            <li key={aba.id} className="flex min-w-0">
              <LinkAba
                aba={aba}
                ativa={ativa}
                aoTocar={tocar}
                className={`relative flex min-w-0 flex-1 flex-col items-center justify-center gap-[3px] px-1 text-[clamp(10px,2.9vw,11.5px)] font-bold ${CLASSE_TOQUE} ${
                  ativa ? "text-foreground" : "text-texto-secundario"
                }`}
              >
                <ConteudoAba aba={aba.id} ativa={ativa} grupo="casca-aba-barra" rotulo={aba.rotulo} />
              </LinkAba>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * Tablet: trilho fixo à esquerda (92 px, protótipo) com as 5 abas empilhadas
 * (68 px cada), começando abaixo do topo. O ＋ Criar fica no topo, como no
 * celular (6.10: "topo igual ao celular").
 */
function TrilhoLateral({ abaAtual, tocar }: { abaAtual: AbaId | null; tocar: (aba: AbaId) => void }) {
  return (
    <nav
      aria-label="Abas"
      className="fixed bottom-0 left-0 top-0 z-50 w-[92px] overflow-y-auto border-r border-linha bg-background/[0.82] px-1.5 pb-2 backdrop-blur-[20px] backdrop-saturate-[1.7]"
      style={{ paddingTop: "calc(env(safe-area-inset-top) + 3.5rem + 18px)" }}
    >
      <ul className="flex flex-col">
        {ABAS_CASCA.map((aba) => {
          const ativa = aba.id === abaAtual;
          return (
            <li key={aba.id} className="min-w-0">
              <LinkAba
                aba={aba}
                ativa={ativa}
                aoTocar={tocar}
                className={`relative flex h-[68px] w-full min-w-0 flex-col items-center justify-center gap-[3px] px-1 text-[11.5px] font-bold ${CLASSE_TOQUE} ${
                  ativa ? "text-foreground" : "text-texto-secundario hover:text-foreground"
                }`}
              >
                <ConteudoAba aba={aba.id} ativa={ativa} grupo="casca-aba-trilho" rotulo={aba.rotulo} />
              </LinkAba>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Item da barra lateral do computador (protótipo: `.tabbar .tab` 46 px, `.sideExtra button` 36 px → 44 px de alvo). */
const ITEM_LATERAL = `relative flex w-full min-w-0 items-center rounded-[10px] px-3.5 ${CLASSE_TOQUE}`;

/** Atalho da barra lateral do computador (URL fixa, com busca). */
function AtalhoLateral({ href, icone: Icone, rotulo }: { href: string; icone: LucideIcon; rotulo: string }) {
  const router = useRouter();
  const { href: atual } = useLocation();
  // "Meus lançamentos" (?acao=editar): o ?acao= sai da URL depois de aplicado; continua marcado.
  const ativo = atual === href || atual === href.replace(/[?&]acao=[^&]*$/, "");
  return (
    <li className="min-w-0">
      <a
        href={href}
        aria-current={ativo ? "page" : undefined}
        onClick={(e) => {
          if (!cliqueSimples(e)) return;
          e.preventDefault();
          haptic.selection();
          fecharCamadasEDepois(() => void router.navigate({ href }));
        }}
        // Fundo de 36 px (protótipo) no `::before`; alvo de 44 px.
        className={`${ITEM_LATERAL} h-11 gap-3 text-[13.5px] font-bold before:content-[''] before:absolute before:inset-x-0 before:inset-y-1 before:rounded-[10px] [&>*]:relative ${ativo ? "text-foreground before:bg-superficie-1" : "text-texto-secundario hover:text-foreground hover:before:bg-superficie-1"}`}
      >
        <Icone className="size-[18px] shrink-0" aria-hidden="true" />
        <span className="min-w-0 truncate">{rotulo}</span>
      </a>
    </li>
  );
}

function TituloLateral({ children }: { children: ReactNode }) {
  return (
    <p className="truncate px-3.5 pb-0.5 pt-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-texto-secundario">{children}</p>
  );
}

/** Computador: barra lateral completa (240 px, protótipo). */
function BarraLateral({
  abaAtual,
  tocar,
  aoCriar,
}: {
  abaAtual: AbaId | null;
  tocar: (aba: AbaId) => void;
  aoCriar: (gatilho?: HTMLElement) => void;
}) {
  const router = useRouter();
  return (
    <aside
      aria-label="Navegação"
      className="fixed bottom-0 left-0 top-0 z-50 flex w-[240px] flex-col gap-0.5 overflow-y-auto border-r border-linha bg-background/[0.82] px-3 pb-6 backdrop-blur-[20px] backdrop-saturate-[1.7]"
      // Com faixa no player, termina em cima da barra de 84 px (--casca-tela-baixo do computador).
      style={{ paddingTop: "calc(env(safe-area-inset-top) + 18px)", bottom: "var(--casca-tela-baixo)" }}
    >
      <Link
        to="/"
        aria-label="Início"
        onClick={(e) => {
          haptic.selection();
          if (!haCamadaAberta()) return;
          e.preventDefault();
          fecharCamadasEDepois(() => void router.navigate({ to: "/" }));
        }}
        className="flex h-11 min-w-0 shrink-0 items-center gap-2 rounded-[10px] px-2.5"
      >
        <img src={logoIcon} alt="" className="h-8 w-[22px] shrink-0 object-contain" />
        <span className="truncate whitespace-nowrap text-base font-bold italic uppercase leading-none tracking-[-0.03em]">
          Empire <span className="text-destaque">Hub</span>
        </span>
      </Link>
      <button
        type="button"
        onClick={(e) => {
          haptic.light();
          aoCriar(e.currentTarget);
        }}
        // Botão claro de 36 px (protótipo `.sideCreate`) no `::before`; alvo de 44 px.
        className={`${ITEM_LATERAL} mb-1 h-11 shrink-0 justify-center gap-3 text-[13.5px] font-bold text-background hover:opacity-90 before:content-[''] before:absolute before:inset-x-0 before:inset-y-1 before:rounded-[10px] before:bg-foreground [&>*]:relative`}
      >
        <PenLine className="size-[18px] shrink-0" aria-hidden="true" />
        <span className="truncate">Criar</span>
      </button>
      <nav aria-label="Abas">
        <ul className="flex flex-col gap-0.5">
          {ABAS_CASCA.map((aba) => {
            const Icone = ICONES[aba.id];
            const ativa = aba.id === abaAtual;
            return (
              <li key={aba.id} className="min-w-0">
                <LinkAba
                  aba={aba}
                  ativa={ativa}
                  aoTocar={tocar}
                  className={`${ITEM_LATERAL} h-[46px] gap-3.5 text-sm font-bold ${ativa ? "text-foreground" : "text-texto-secundario hover:bg-superficie-1 hover:text-foreground"}`}
                >
                  {ativa && <IndicadorAba id="casca-aba-lateral" className="inset-0 rounded-[10px] bg-superficie-1" />}
                  <Icone className="relative z-[1] size-[22px] shrink-0" />
                  <span className="relative z-[1] min-w-0 truncate">{aba.rotulo}</span>
                </LinkAba>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="mt-3.5 border-t border-linha pt-3.5">
        <TituloLateral>Sua biblioteca</TituloLateral>
        <ul className="flex flex-col gap-0.5">
          <AtalhoLateral href="/empire-play/biblioteca?lista=minhas" icone={ListMusic} rotulo="Minhas playlists" />
          <AtalhoLateral href="/empire-play/biblioteca?lista=salvos" icone={Heart} rotulo="Salvos" />
        </ul>
        <TituloLateral>Meu Império</TituloLateral>
        <ul className="flex flex-col gap-0.5">
          <AtalhoLateral href="/ponto" icone={Target} rotulo="Ponto" />
          <AtalhoLateral href="/perfil" icone={User} rotulo="Perfil e economia" />
          <AtalhoLateral href="/empire-play/gestao?acao=editar" icone={PenLine} rotulo="Meus lançamentos" />
        </ul>
      </div>
    </aside>
  );
}

/**
 * Navegação do Beta por tamanho: barra de 5 abas embaixo (celular), trilho
 * lateral de 92 px (tablet) ou barra lateral completa de 240 px (computador).
 * A memória por aba vive aqui e sobrevive à troca de tamanho.
 */
export function NavBeta({
  tamanho,
  aoCriar,
  semBarra = false,
}: {
  tamanho: TamanhoCasca;
  aoCriar: (gatilho?: HTMLElement) => void;
  /** Tela empilhada no celular: a barra de baixo sai (a memória por aba continua). */
  semBarra?: boolean;
}) {
  const { abaMarcada, tocar } = useAbasCasca();
  if (tamanho === "celular") return semBarra ? null : <BarraAbas abaAtual={abaMarcada} tocar={tocar} />;
  if (tamanho === "tablet") return <TrilhoLateral abaAtual={abaMarcada} tocar={tocar} />;
  return <BarraLateral abaAtual={abaMarcada} tocar={tocar} aoCriar={aoCriar} />;
}
