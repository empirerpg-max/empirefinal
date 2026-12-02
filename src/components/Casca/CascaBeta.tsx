import { useEffect, useRef, useState, type RefObject } from "react";
import { useLocation, useRouter, useRouterState } from "@tanstack/react-router";
import {
  ATRIBUTO_TELA_FIXA,
  abaDaRota,
  fileiraDaRota,
  lembrarTela,
  paginaEmpilhada,
  rotuloVoltar,
  telaAntes,
  type TamanhoCasca,
  type TelasPorEntrada,
} from "@/lib/casca/abas";
import { haptic } from "@/lib/telegram";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { TextoTroca } from "@/components/Movimento/TextoTroca";
import { TopoBeta } from "./TopoBeta";
import { FaixaVendoComo } from "./FaixaVendoComo";
import { NavBeta } from "./NavBeta";
import { PuxarParaAtualizar } from "./PuxarParaAtualizar";
import { FolhaCriar } from "./FolhaCriar";
import { FolhaBeta } from "@/components/Beta/FolhaBeta";
import { EVENTO_ABRIR_FOLHA_BETA } from "@/lib/beta/regras";
import { EVENTO_ABRIR_CRIAR } from "@/lib/casca/criar";
import { NotificationBell } from "@/components/NotificationBell";
import { ehDeslizeLateral, itemSelecionado, proximaAbaInicio } from "@/lib/casca/fileiras";
import { haCamadaAberta } from "@/hooks/useHistoryOverlay";

/**
 * Cabeçalho da tela empilhada (protótipo `.stackHead`): "‹ tela anterior" em
 * roxo + título, no lugar do topo do app. O "‹" volta UMA tela (histórico);
 * aberta direto (sem tela antes no app), vai para o Início.
 */
function CabecalhoEmpilhado({ titulo, anterior }: { titulo: string; anterior: string | null }) {
  const router = useRouter();
  const temAntes = router.history.canGoBack();
  // Sem tela antes no app: "Início". Com tela antes mas sem saber qual (a
  // página foi recarregada aqui): "Voltar".
  const rotulo = !temAntes ? rotuloVoltar(null) : anterior ? rotuloVoltar(anterior) : "Voltar";
  return (
    <header
      className="fixed top-0 right-0 z-[60] flex items-center gap-1.5 border-b border-linha bg-background/[0.82] pl-1 pr-2.5 backdrop-blur-[20px] backdrop-saturate-[1.7]"
      style={{
        left: "var(--casca-esquerda)",
        height: "calc(3.5rem + env(safe-area-inset-top))",
        paddingTop: "env(safe-area-inset-top)",
      }}
    >
      <button
        type="button"
        aria-label={rotulo === "Voltar" ? "Voltar" : `Voltar para ${rotulo}`}
        onClick={() => {
          haptic.light();
          if (temAntes) router.history.back();
          else void router.navigate({ to: "/" });
        }}
        className={`flex h-[44px] min-w-0 max-w-[50%] items-center gap-0.5 rounded-[10px] px-1.5 text-sm font-bold text-destaque ${CLASSE_TOQUE}`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="size-[22px] shrink-0"
        >
          <path d="m15 5-7 7 7 7" />
        </svg>
        <span className="min-w-0 truncate">{rotulo}</span>
      </button>
      <h1 className="min-w-0 flex-1 truncate text-[15px] font-bold">
        <TextoTroca chave={titulo}>{titulo}</TextoTroca>
      </h1>
      {/* Sem o topo, o painel do sino continua aqui (Meu Império › Notificações abre ele). */}
      <NotificationBell variante="contorno" semBotao />
    </header>
  );
}

/**
 * O toque começou num lugar que não troca de aba ao deslizar: item de fileira
 * (`data-scroll-item`) ou a própria fileira (`ScrollRow`), campo, camada
 * (folha, modal), qualquer coisa que rola de lado ou qualquer elemento fixo
 * que não seja a própria tela (`ATRIBUTO_TELA_FIXA`, a TV): folhas e modais
 * antigos de estado local (ex.: "Criar turnê" em /tours) são fixos e não têm
 * `role="dialog"` — deslizar lá jogaria fora o formulário.
 */
function toqueForaDoDeslize(alvo: EventTarget | null, raiz: HTMLElement): boolean {
  if (!(alvo instanceof Element)) return true;
  if (alvo.closest("[data-scroll-item], input, textarea, select, [contenteditable='true'], [role='dialog'], [aria-modal='true']"))
    return true;
  for (let el: Element | null = alvo; el && el !== raiz; el = el.parentElement) {
    if (el.querySelector(":scope > [data-scroll-item]")) return true;
    const s = getComputedStyle(el);
    if (/(auto|scroll)/.test(s.overflowX) && el.scrollWidth > el.clientWidth) return true;
    if (s.position === "fixed" && !el.hasAttribute(ATRIBUTO_TELA_FIXA)) return true;
  }
  return false;
}

/**
 * Deslizar para o lado troca entre Para você, Empire TV, Turnês e Premiações
 * (U11; protótipo: só com a fileira do Início, fora das fileiras que rolam).
 * Sem animação de deslize: a troca de tela é a de sempre (opacidade curta no
 * wrapper do <Outlet />, nada com "reduzir movimento"). Cada troca é uma
 * entrada nova no histórico (voltar = aba anterior).
 */
function useDeslizarAbasInicio(alvo: RefObject<HTMLElement | null>, ativo: boolean) {
  const router = useRouter();
  useEffect(() => {
    const el = alvo.current;
    if (!el || !ativo) return;
    let inicio: { x: number; y: number } | null = null;
    const comecar = (e: TouchEvent) => {
      inicio = null;
      if (e.touches.length !== 1 || haCamadaAberta()) return;
      const { pathname, search } = router.state.location;
      if (fileiraDaRota(pathname, search as Record<string, unknown>) !== "inicio") return;
      if (toqueForaDoDeslize(e.target, el)) return;
      inicio = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };
    // Segundo dedo (pinça) ou o navegador tomou o gesto: não é deslizar.
    const cancelar = (e: TouchEvent) => {
      if (e.type === "touchcancel" || e.touches.length > 1) inicio = null;
    };
    const soltar = (e: TouchEvent) => {
      const i = inicio;
      inicio = null;
      if (!i || haCamadaAberta()) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - i.x;
      const dy = t.clientY - i.y;
      if (!ehDeslizeLateral(dx, dy)) return;
      const { pathname, search } = router.state.location;
      const atual = itemSelecionado("inicio", pathname, search as Record<string, unknown>);
      const prox = proximaAbaInicio(atual, dx < 0 ? 1 : -1);
      if (!prox) return;
      void router.navigate({ to: prox.para, search: (prox.busca ?? {}) as never });
    };
    el.addEventListener("touchstart", comecar, { passive: true });
    el.addEventListener("touchmove", cancelar, { passive: true });
    el.addEventListener("touchend", soltar, { passive: true });
    el.addEventListener("touchcancel", cancelar, { passive: true });
    return () => {
      el.removeEventListener("touchstart", comecar);
      el.removeEventListener("touchmove", cancelar);
      el.removeEventListener("touchend", soltar);
      el.removeEventListener("touchcancel", cancelar);
    };
  }, [alvo, ativo, router]);
}

const CHAVE_TELAS = "casca-telas-por-entrada";
function lerTelas(): TelasPorEntrada {
  try {
    const t = JSON.parse(sessionStorage.getItem(CHAVE_TELAS) || "{}");
    return t && typeof t === "object" ? (t as TelasPorEntrada) : {};
  } catch {
    return {};
  }
}
function guardarTelas(t: TelasPorEntrada) {
  try {
    sessionStorage.setItem(CHAVE_TELAS, JSON.stringify(t));
  } catch {
    // sem armazenamento: só perde o rótulo depois de recarregar ("Voltar")
  }
}

/**
 * Casca do Beta: topo (ou o cabeçalho da tela empilhada, ex.: Meu Império),
 * faixa "Vendo como", navegação por tamanho (barra de abas / trilho / barra
 * lateral; a tela empilhada tira a barra de baixo do celular, como no
 * protótipo) e puxar para atualizar no celular e no tablet. O #app-scroll é
 * da raiz (irmão desta casca), não daqui. Carregada sob demanda pela raiz
 * (só quem está no Beta baixa este pedaço).
 */
export function CascaBeta({ tamanho }: { tamanho: TamanhoCasca }) {
  const { pathname } = useLocation();
  const empilhada = paginaEmpilhada(pathname);
  // Tela de cada entrada do histórico (guardada na sessão: sobrevive a
  // recarregar): o rótulo do "‹" é a tela da entrada para onde ele volta.
  const indice = useRouterState({
    select: (s) => {
      const i = (s.location.state as unknown as Record<string, unknown> | undefined)?.__TSR_index;
      return typeof i === "number" ? i : 0;
    },
  });
  const [telas, setTelas] = useState<TelasPorEntrada>(lerTelas);
  useEffect(() => {
    setTelas((t) => {
      const novo = lembrarTela(t, indice, pathname);
      if (novo !== t) guardarTelas(novo);
      return novo;
    });
  }, [indice, pathname]);
  const anterior = telaAntes(telas, indice);

  // Folha Criar (topo no celular, trilho no tablet, barra lateral no computador).
  const [criarAberto, setCriarAberto] = useState(false);
  // Centro do ＋ tocado: a folha nasce dali (spec 6.23).
  const [origemCriar, setOrigemCriar] = useState<{ x: number; y: number } | null>(null);
  const abrirCriar = (gatilho?: HTMLElement) => {
    const r = gatilho?.getBoundingClientRect();
    setOrigemCriar(r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null);
    setCriarAberto(true);
  };
  // Folha do selo BETA aberta de fora do topo (o topo some na tela empilhada).
  const [folhaBetaAberta, setFolhaBetaAberta] = useState(false);
  // "Abrir o Criar" / "Abrir o Beta test" do tutorial: abrem por cima da tela
  // atual (cada folha tem a sua entrada no histórico; voltar fecha só ela).
  useEffect(() => {
    const criar = () => {
      setOrigemCriar(null);
      setCriarAberto(true);
    };
    const beta = () => setFolhaBetaAberta(true);
    window.addEventListener(EVENTO_ABRIR_CRIAR, criar);
    window.addEventListener(EVENTO_ABRIR_FOLHA_BETA, beta);
    return () => {
      window.removeEventListener(EVENTO_ABRIR_CRIAR, criar);
      window.removeEventListener(EVENTO_ABRIR_FOLHA_BETA, beta);
    };
  }, []);
  // O #app-scroll vem depois da casca na raiz: só existe depois de montar.
  const appScroll = useRef<HTMLElement | null>(null);
  const [comScroll, setComScroll] = useState(false);
  useEffect(() => {
    appScroll.current = document.getElementById("app-scroll");
    setComScroll(!!appScroll.current);
  }, []);
  useDeslizarAbasInicio(appScroll, comScroll);
  // Charts e TV rolam num elemento interno fixo (a tela inteira é dele).
  const internos = abaDaRota(pathname) === "charts" || pathname === "/tv";

  return (
    <>
      {empilhada ? (
        <CabecalhoEmpilhado titulo={empilhada} anterior={anterior} />
      ) : (
        <TopoBeta tamanho={tamanho} aoCriar={abrirCriar} />
      )}
      <FaixaVendoComo />
      {/* Sempre montada (a memória por aba vive nela); só esconde a barra do celular na tela empilhada. */}
      <NavBeta tamanho={tamanho} aoCriar={abrirCriar} semBarra={!!empilhada && tamanho === "celular"} />
      {comScroll && tamanho !== "computador" && <PuxarParaAtualizar alvo={appScroll} internos={internos} />}
      <FolhaCriar
        aberto={criarAberto}
        aoFechar={() => setCriarAberto(false)}
        origem={origemCriar}
        tamanho={tamanho}
        // "Novo artista": o mesmo modal de vincular artista da raiz (__root.tsx).
        aoVincularArtista={() => (window as any).setShowLinkModal?.(true)}
      />
      <FolhaBeta aberto={folhaBetaAberta} aoFechar={() => setFolhaBetaAberta(false)} />
    </>
  );
}
