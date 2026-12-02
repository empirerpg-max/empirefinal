import { useEffect, useRef, useState } from "react";
import { useLocation, useRouter, useRouterState } from "@tanstack/react-router";
import {
  abaDaRota,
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
        aria-label={`Voltar para ${rotulo}`}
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
