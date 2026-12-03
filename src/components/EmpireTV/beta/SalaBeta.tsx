import { useCallback, useEffect, useMemo, useState, type ComponentType, type MouseEvent, type ReactNode } from "react";
import { Users } from "lucide-react";
import { api, type ProgramaTV } from "@/lib/api";
import type { SalaAtual } from "@/lib/tv/salaFixa";
import { useJogador, useIsAdmin } from "@/hooks/useJogador";
import { useEnquetesTV, type EnquetesTV } from "@/components/EmpireTV/useEnquetesTV";
import { NovaEnqueteSheet } from "@/components/EmpireTV/NovaEnqueteSheet";
import { ScrollRow } from "@/components/ScrollRow";
import { classePilula, RotuloPilula } from "@/components/Casca/FileiraSecao";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { VideoTopoBeta } from "./VideoTopoBeta";
import { FaixaPrograma, origemDoToque } from "./FaixaPrograma";
import { FolhasSala, type FolhaSala } from "./FolhasSala";
import { ChatBeta } from "./ChatBeta";

export type PresencaRowSala = { telegram_id: string; nome: string; watched_seconds: number; percentual: number };

/**
 * Peças da sala da versão anterior, reaproveitadas sem mudar o que desenham.
 * Vêm de `src/routes/tv.tsx` (que as passa por aqui em vez de este arquivo
 * importar o arquivo da rota: importar de um arquivo de rota duplicaria o
 * código no pacote principal e criaria um ciclo).
 */
export type PecasSala = {
  RedCarpetPanel: ComponentType<{ programa: ProgramaTV; highlightPostId: string | null; onHighlightConsumed: () => void }>;
  ParticipantesPanel: ComponentType<{ rows: PresencaRowSala[]; loading: boolean }>;
  SobrePanel: ComponentType<{ programa: ProgramaTV; semTitulo?: boolean }>;
  AdminEventoBar: ComponentType<{ programaId: string; variante?: "beta" }>;
  ParticipacaoCirculo: ComponentType<{ pct: number | null; onClick: (e: MouseEvent<HTMLButtonElement>) => void; variante?: "beta" }>;
  BotaoAtualizarPendente: ComponentType<{ sobreVideo?: boolean }>;
  temRedCarpet: (p: ProgramaTV) => boolean;
};

/** O que o chat da sala (`ChatBeta`, chat compacto da Task 10) recebe da sala. */
export type PropsChatSala = {
  programaId: string;
  /** Vai na denúncia de mensagem (planilha/aviso da equipe). */
  programaTitulo: string;
  onOpenRedCarpetPost: (postId: string, nomePrograma?: string) => void;
  enquetes: EnquetesTV;
  isAdmin: boolean;
  onAbrirEnquete: (id: string) => void;
  onNovaEnquete?: () => void;
  onFaixaEnqueteExpandida: (expandida: boolean) => void;
};

function useLargo(): boolean {
  const [largo, setLargo] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 760px)");
    const ver = () => setLargo(mq.matches);
    ver();
    mq.addEventListener("change", ver);
    return () => mq.removeEventListener("change", ver);
  }, []);
  return largo;
}

/** Altura visível de verdade (teclado aberto no iPhone), como a sala da versão anterior. */
function useAlturaVisivel() {
  const [vv, setVv] = useState<{ height: number; offsetTop: number } | null>(null);
  useEffect(() => {
    const v = window.visualViewport;
    if (!v) return;
    const ver = () => setVv({ height: v.height, offsetTop: v.offsetTop });
    ver();
    v.addEventListener("resize", ver);
    v.addEventListener("scroll", ver);
    return () => {
      v.removeEventListener("resize", ver);
      v.removeEventListener("scroll", ver);
    };
  }, []);
  return vv;
}

/** Itens da fileira da sala (protótipo `.tvChips`): ícone (emoji ou traço) + rótulo inteiro. */
const ITENS: { id: FolhaSala; rotulo: string; icone: ReactNode }[] = [
  { id: "redcarpet", rotulo: "Red Carpet", icone: <span aria-hidden="true" className="relative z-[2] shrink-0">📸</span> },
  { id: "participantes", rotulo: "Participantes", icone: <Users className="relative z-[2] size-[13px] shrink-0" aria-hidden="true" /> },
  { id: "enquetes", rotulo: "Enquetes", icone: <span aria-hidden="true" className="relative z-[2] shrink-0">📊</span> },
  { id: "sobre", rotulo: "Sobre", icone: null },
];

/**
 * Sala da Empire TV do Beta (spec 1d G4; protótipo `pages.tv()`): cabeçalho
 * "‹ Início · Empire TV", vídeo no topo só com os botões por cima, faixa fina,
 * barra só-admin, fileira rolável (Red Carpet quando o programa tem,
 * Participantes, Enquetes, Sobre) que abre folhas por cima do vídeo, e o chat.
 *
 * - `programa`: o que a sala mostra (no ar ou o próximo); `sala`: a sala fixa do
 *   servidor (a barra do admin age no `sala.programaId`); `proximo`: sem nada
 *   no ar, o texto "Próximo: …" no lugar do vídeo.
 * - Chat: `ChatBeta` (chat compacto), com as ações da sala (abrir a folha
 *   Enquetes ou Red Carpet a partir de um aviso).
 * - Computador/tablet (≥ 760 px): vídeo à esquerda, chat em coluna à direita
 *   (forma inicial; as abas ao lado do chat, sem folhas, vêm na Task 12).
 */
export function SalaBeta({
  programa,
  sala,
  proximo,
  onMinimizar,
  onSair,
  pecas,
}: {
  programa: ProgramaTV;
  sala: SalaAtual | null;
  proximo: SalaAtual["proximo"];
  onMinimizar: () => void;
  onSair: () => void;
  pecas: PecasSala;
}) {
  const { jogador } = useJogador();
  const myId = jogador?.id ?? null;
  const isAdmin = useIsAdmin();
  const largo = useLargo();
  const vv = useAlturaVisivel();

  const [folha, setFolha] = useState<FolhaSala | null>(null);
  const [origem, setOrigem] = useState<{ x: number; y: number } | null>(null);
  const abrir = (f: FolhaSala, e?: MouseEvent<HTMLElement>) => {
    setOrigem(e ? origemDoToque(e) : null);
    setFolha(f);
  };
  const fecharFolha = useCallback(() => setFolha(null), []);

  // Presença: fora da folha Participantes só a linha do jogador (1 linha no
  // D1 por minuto); com ela aberta, a sala toda a cada 60 s — igual à versão anterior.
  const [presenca, setPresenca] = useState<PresencaRowSala[]>([]);
  const [presencaCarregando, setPresencaCarregando] = useState(true);
  const participantesAberto = folha === "participantes";
  const presencaAtiva = !!myId || participantesAberto;
  useEffect(() => {
    setPresenca([]);
    setPresencaCarregando(true);
  }, [programa.id]);
  useEffect(() => {
    if (!presencaAtiva) return;
    let vivo = true;
    const ler = () => {
      api.listarPresencaTV(programa.id, participantesAberto ? undefined : String(myId))
        .then((r) => { if (vivo) setPresenca(r); })
        .catch(() => {})
        .finally(() => { if (vivo) setPresencaCarregando(false); });
    };
    ler();
    const t = setInterval(ler, 60_000);
    return () => { vivo = false; clearInterval(t); };
  }, [programa.id, presencaAtiva, participantesAberto, myId]);
  const minhaLinha = useMemo(
    () => (myId ? presenca.find((r) => r.telegram_id === String(myId)) ?? null : null),
    [presenca, myId],
  );
  const meuPct = useMemo(() => {
    if (!myId || presencaCarregando) return null;
    const minha = presenca.find((r) => r.telegram_id === String(myId));
    return minha ? Math.max(0, Math.min(100, Math.round(minha.percentual))) : 0;
  }, [presenca, presencaCarregando, myId]);

  // Red Carpet só quando o tipo de evento tem (como hoje); o programa novo sem
  // ele fecha a folha.
  const comRedCarpet = pecas.temRedCarpet(programa);
  useEffect(() => {
    if (!comRedCarpet) setFolha((f) => (f === "redcarpet" ? null : f));
  }, [comRedCarpet]);
  const [destaqueRedCarpet, setDestaqueRedCarpet] = useState<string | null>(null);
  const abrirPostRedCarpet = useCallback((postId: string, nomePrograma?: string) => {
    if (!comRedCarpet || (nomePrograma && nomePrograma !== programa.titulo)) return;
    setDestaqueRedCarpet(postId);
    setOrigem(null);
    setFolha("redcarpet");
  }, [comRedCarpet, programa.titulo]);

  // Enquetes: atualiza a cada 5 s só com a folha aberta ou a faixa do chat expandida.
  const [faixaExpandida, setFaixaExpandida] = useState(false);
  const enquetes = useEnquetesTV(programa.id, folha === "enquetes" || faixaExpandida);
  const [destaqueEnquete, setDestaqueEnquete] = useState<string | null>(null);
  const abrirEnquete = useCallback((id: string) => {
    setDestaqueEnquete(id);
    setOrigem(null);
    setFolha("enquetes");
  }, []);
  const [novaEnquete, setNovaEnquete] = useState(false);
  const abrirNovaEnquete = useCallback(() => setNovaEnquete(true), []);

  const espectadores = programa.ao_vivo && !proximo && programa.espectadores > 0 ? programa.espectadores : null;
  const itens = ITENS.filter((i) => i.id !== "redcarpet" || comRedCarpet);
  const { AdminEventoBar } = pecas;

  const cabecalho = (
    <header
      className={`flex shrink-0 items-center gap-1.5 border-b border-linha bg-background pl-1 pr-2.5 ${largo ? "col-span-2" : ""}`}
      style={{ height: "calc(3.5rem + env(safe-area-inset-top))", paddingTop: "env(safe-area-inset-top)" }}
    >
      <button
        type="button"
        onClick={onSair}
        aria-label="Voltar para Início"
        className={`flex h-[44px] min-w-0 max-w-[50%] items-center gap-0.5 rounded-[10px] px-1.5 text-sm font-bold text-destaque ${CLASSE_TOQUE}`}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-[22px] shrink-0">
          <path d="m15 5-7 7 7 7" />
        </svg>
        <span className="min-w-0 truncate">Início</span>
      </button>
      <h1 className="min-w-0 flex-1 truncate text-[15px] font-bold">Empire TV</h1>
    </header>
  );

  const video = (
    <div className={`shrink-0 bg-black ${largo ? "col-start-1 row-start-2" : ""}`}>
      <div
        className="relative mx-auto w-full"
        style={largo ? { aspectRatio: "16 / 9", maxHeight: "calc(100dvh - 3.5rem - env(safe-area-inset-top) - 200px)" } : { aspectRatio: "16 / 9" }}
      >
        <VideoTopoBeta programa={programa} proximo={proximo} onMinimizar={onMinimizar} />
      </div>
    </div>
  );

  const faixa = (
    <div className={`min-w-0 ${largo ? "col-start-1 row-start-3" : ""}`}>
      <FaixaPrograma
        programa={programa}
        espectadores={espectadores}
        meuPct={meuPct}
        mostrarParticipacao={!!myId}
        onSobre={(e) => abrir("sobre", e)}
        onParticipacao={(e) => abrir("minha", e)}
        pecas={pecas}
      />
    </div>
  );

  const admin = isAdmin && (
    <div className={`min-w-0 ${largo ? "col-start-1 row-start-4" : ""}`}>
      <AdminEventoBar programaId={sala?.programaId ?? programa.id} variante="beta" />
    </div>
  );

  const fileira = (
    <div className={`min-w-0 shrink-0 py-1.5 ${largo ? "col-start-1 row-start-5 self-start" : ""}`}>
      <ScrollRow rotulo="Seções da sala">
        {itens.map((it, i) => (
          <div key={it.id} data-scroll-item={it.id} className={`shrink-0 ${i === 0 ? "pl-4" : ""} ${i === itens.length - 1 ? "pr-4" : "pr-2"}`}>
            <button type="button" onClick={(e) => abrir(it.id, e)} className={`${classePilula(false)} gap-1`}>
              {it.icone}
              <RotuloPilula>{it.rotulo}</RotuloPilula>
            </button>
          </div>
        ))}
      </ScrollRow>
    </div>
  );

  const areaChat = (
    <div className={largo ? "col-start-2 row-start-2 row-span-5 flex min-h-0 min-w-0 flex-col border-l border-linha" : "flex min-h-0 flex-1 flex-col"}>
      <ChatBeta
        programaId={programa.id}
        programaTitulo={programa.titulo}
        onOpenRedCarpetPost={abrirPostRedCarpet}
        enquetes={enquetes}
        isAdmin={isAdmin}
        onAbrirEnquete={abrirEnquete}
        onNovaEnquete={isAdmin ? abrirNovaEnquete : undefined}
        onFaixaEnqueteExpandida={setFaixaExpandida}
      />
    </div>
  );

  return (
    <div
      data-sala-beta=""
      className={
        largo
          ? "relative grid h-full min-h-0 overflow-hidden bg-background grid-cols-[minmax(0,1fr)_clamp(320px,34%,400px)] grid-rows-[auto_auto_auto_auto_auto_minmax(0,1fr)]"
          : "relative flex flex-col overflow-hidden bg-background"
      }
      style={
        largo
          ? undefined
          : { height: vv ? vv.height : "100%", transform: vv?.offsetTop ? `translateY(${vv.offsetTop}px)` : undefined }
      }
    >
      {cabecalho}
      {video}
      {faixa}
      {admin}
      {fileira}
      {areaChat}
      <FolhasSala
        aberta={folha}
        origem={origem}
        aoFechar={fecharFolha}
        programa={programa}
        espectadores={espectadores}
        comRedCarpet={comRedCarpet}
        pecas={pecas}
        presenca={presenca}
        presencaCarregando={presencaCarregando}
        meuPct={meuPct}
        meusMinutos={minhaLinha ? Math.round(minhaLinha.watched_seconds / 60) : 0}
        enquetes={enquetes}
        isAdmin={isAdmin}
        destaqueEnquete={destaqueEnquete}
        onDestaqueEnqueteConsumido={() => setDestaqueEnquete(null)}
        onNovaEnquete={abrirNovaEnquete}
        destaqueRedCarpet={destaqueRedCarpet}
        onDestaqueRedCarpetConsumido={() => setDestaqueRedCarpet(null)}
      />
      {novaEnquete && isAdmin && (
        <NovaEnqueteSheet
          programaId={programa.id}
          onClose={() => setNovaEnquete(false)}
          onPublicada={() => void enquetes.recarregar()}
        />
      )}
    </div>
  );
}
