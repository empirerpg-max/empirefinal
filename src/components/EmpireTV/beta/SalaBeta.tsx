import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { Users } from "lucide-react";
import { api, type ProgramaTV } from "@/lib/api";
import type { SalaAtual } from "@/lib/tv/salaFixa";
import { useJogador, useIsAdmin } from "@/hooks/useJogador";
import { useEnquetesTV, type EnquetesTV } from "@/components/EmpireTV/useEnquetesTV";
import { NovaEnqueteSheet } from "@/components/EmpireTV/NovaEnqueteSheet";
import { ScrollRow } from "@/components/ScrollRow";
import { classePilula, IndicadorPilula, RotuloPilula } from "@/components/Casca/FileiraSecao";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { VideoTopoBeta } from "./VideoTopoBeta";
import { FaixaPrograma, origemDoToque } from "./FaixaPrograma";
import { ConteudoSecao, FolhasSala, tituloSecao, type FolhaSala, type PropsSecoesSala } from "./FolhasSala";
import { useLayoutSala } from "@/hooks/useViewport";
import { ChatBeta } from "./ChatBeta";

export type PresencaRowSala = { telegram_id: string; nome: string; watched_seconds: number; percentual: number };

/**
 * Peças da sala da versão anterior, reaproveitadas sem mudar o que desenham.
 * Vêm de `src/routes/tv.tsx` (que as passa por aqui em vez de este arquivo
 * importar o arquivo da rota: importar de um arquivo de rota duplicaria o
 * código no pacote principal e criaria um ciclo).
 */
export type PecasSala = {
  RedCarpetPanel: ComponentType<{ programa: ProgramaTV; highlightPostId: string | null; onHighlightConsumed: () => void; variante?: "beta" }>;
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

/** Itens da fileira da sala (protótipo `.tvChips`): ícone (emoji ou traço) + rótulo inteiro. */
const ITENS: { id: FolhaSala; rotulo: string; icone: ReactNode }[] = [
  { id: "redcarpet", rotulo: "Red Carpet", icone: <span aria-hidden="true" className="relative z-[2] shrink-0">📸</span> },
  { id: "participantes", rotulo: "Participantes", icone: <Users className="relative z-[2] size-[13px] shrink-0" aria-hidden="true" /> },
  { id: "enquetes", rotulo: "Enquetes", icone: <span aria-hidden="true" className="relative z-[2] shrink-0">📊</span> },
  { id: "sobre", rotulo: "Sobre", icone: null },
];

/**
 * Classes do chat no celular deitado (protótipo `.stackPage.tvroom.land`):
 * tema escuro sobre o vídeo, mensagens de 12,5 px sem foto e com fundo
 * transparente, caixa de mensagem em preto 55% e mais compacta, com Aa, GIF,
 * 📊 (admin) e enviar (o protótipo os esconde; aqui ficam para nenhuma função
 * sumir), sem a faixa da enquete (o aviso de enquete no chat abre a folha
 * Enquetes, onde se vota). Tudo por
 * CSS: o chat é o mesmo componente montado, então girar não perde nada.
 */
const CLASSES_CHAT_DEITADO = [
  "dark text-foreground",
  "[&_[data-enquete-faixa]]:hidden",
  "[&_[data-lista-chat]]:bg-[linear-gradient(90deg,transparent,rgba(0,0,0,.55)_18%)]",
  "[&_[data-linha-chat]]:bg-transparent [&_[data-linha-chat]]:text-[12.5px]",
  "[&_[data-avatar-chat]]:hidden",
  "[&_[data-rodape-chat]]:bg-veu-55",
  "[&_[data-caixa-beta]]:border-0 [&_[data-caixa-beta]]:bg-transparent [&_[data-caixa-beta]]:gap-1 [&_[data-caixa-beta]]:px-2",
].join(" ");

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
 * - Forma (Task 12): `useLayoutSala` → `layoutSala` (src/lib/tv/chatBeta.ts) é a
 *   única fonte da verdade:
 *   - "retrato" (celular em pé): vídeo 16:9 fixo no topo. Com o teclado aberto
 *     sobre o chat (`teclado`, `tecladoAbertoSala`), a sala fica só vídeo +
 *     mensagens + caixa colada no teclado: cabeçalho, faixa, barra só-admin e
 *     fileira somem (no iPhone eles sozinhos passavam da área acima do teclado
 *     e escondiam chat e caixa). No iPhone a janela não encolhe: a sala tem a
 *     altura do `visualViewport`, segue o `offsetTop` dele, e a página não rola
 *     por trás (html/body travados, `scrollTo(0, 0)`). Ver docs/beta-fundacoes.md,
 *     "Teclado do celular na sala";
 *   - "deitado" (celular deitado): vídeo em tela inteira, chat semitransparente
 *     na direita (38%, protótipo) com a caixa de mensagem embaixo dele; sem
 *     cabeçalho, faixa, barra do admin e fileira. Não empurra entrada no
 *     histórico (é só a forma da tela, não uma camada): girar de volta não
 *     deixa entrada órfã e uma folha aberta continua aberta;
 *   - "coluna" (tablet deitado e computador; tablet em pé é "retrato"): a sala fica ao lado do trilho/barra
 *     lateral da casca (não de ponta a ponta); à esquerda vídeo, faixa, barra
 *     do admin e a fileira (Red Carpet · Participantes · Enquetes · Sobre, como
 *     no protótipo); à direita a coluna do chat. A fileira troca o conteúdo da
 *     coluna, **sem folhas** e sem entrada no histórico, com o item ativo
 *     marcado; "‹ Chat" no topo da coluna ou tocar de novo no item ativo volta
 *     ao chat. O círculo "Sua participação" também abre na coluna.
 *   A árvore é a mesma nas três formas (só classes mudam): girar não remonta o
 *   player nem o chat (texto digitado, posição da leitura e folha aberta ficam).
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
  const refAreaChat = useRef<HTMLDivElement>(null);
  const refSala = useRef<HTMLDivElement>(null);
  const { layout, vv, teclado } = useLayoutSala(refAreaChat);
  const coluna = layout === "coluna";
  const deitado = layout === "deitado";
  // Em pé com o teclado aberto sobre o chat: só vídeo, chat e caixa (ver o comentário da função).
  const escondeNoTeclado = deitado || teclado;

  // Teclado aberto (iPhone): a página não rola por trás. O iOS rola a janela /
  // "pana" a área visível ao focar o campo; aqui ela volta ao topo a cada
  // mudança do visualViewport, e a própria sala (overflow-hidden, que o foco
  // também pode rolar) volta a 0. Se o iOS insistir no pan, a sala segue o
  // `offsetTop` (transform abaixo), então continua na área visível.
  useEffect(() => {
    if (!teclado) return;
    const html = document.documentElement;
    const antes = { html: html.style.overflow, body: document.body.style.overflow };
    html.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    return () => {
      html.style.overflow = antes.html;
      document.body.style.overflow = antes.body;
    };
  }, [teclado]);
  useEffect(() => {
    if (!teclado) return;
    if (window.scrollY !== 0 || (vv?.offsetTop ?? 0) !== 0) window.scrollTo(0, 0);
    const sala = refSala.current;
    if (sala && sala.scrollTop !== 0) sala.scrollTop = 0;
  }, [teclado, vv]);

  // Seção aberta: folha no celular (em pé ou deitado), conteúdo da coluna no
  // computador/tablet (null = Chat). Um estado só, então trocar de forma
  // (janela que estreita) mantém a seção: a coluna vira folha e vice-versa.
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
  const propsSecoes: PropsSecoesSala = {
    programa,
    espectadores,
    comRedCarpet,
    pecas,
    presenca,
    presencaCarregando,
    meuPct,
    meusMinutos: minhaLinha ? Math.round(minhaLinha.watched_seconds / 60) : 0,
    enquetes,
    isAdmin,
    destaqueEnquete,
    onDestaqueEnqueteConsumido: () => setDestaqueEnquete(null),
    onNovaEnquete: abrirNovaEnquete,
    destaqueRedCarpet,
    onDestaqueRedCarpetConsumido: () => setDestaqueRedCarpet(null),
  };

  const cabecalho = (
    <header
      className={`flex shrink-0 items-center gap-1.5 border-b border-linha bg-background pl-1 pr-2.5 ${coluna ? "col-span-2" : escondeNoTeclado ? "hidden" : ""}`}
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

  // Deitado: tela inteira; coluna: 16:9 com altura máxima para a faixa e a
  // barra do admin caberem (protótipo: altura da tela − 200 px).
  const video = (
    <div
      data-video-caixa=""
      className={deitado ? "absolute inset-y-0 bg-veu-100" : `shrink-0 bg-veu-100 ${coluna ? "col-start-1 row-start-2" : ""}`}
      // Deitado: o vídeo e os botões dele (⌄, Ao vivo, ⇄, ⛶, som) ficam fora do entalhe.
      style={deitado ? { left: "var(--recuo-esq)", right: "var(--recuo-dir)" } : undefined}
    >
      <div
        className={deitado ? "relative h-full w-full" : "relative mx-auto w-full"}
        style={
          deitado
            ? undefined
            : coluna
              ? { aspectRatio: "16 / 9", maxHeight: "calc(var(--altura-sala) - 3.5rem - env(safe-area-inset-top) - 200px)" }
              : { aspectRatio: "16 / 9" }
        }
      >
        <VideoTopoBeta
          programa={programa}
          proximo={proximo}
          onMinimizar={onMinimizar}
          // Deitado a faixa some; o "Atualizar" da recarga adiada vai para cima do vídeo (versão anterior: tv.tsx, `sobreVideo`).
          extraTopo={deitado ? <pecas.BotaoAtualizarPendente sobreVideo /> : undefined}
        />
      </div>
    </div>
  );

  const faixa = (
    <div data-faixa-sala="" className={`min-w-0 ${coluna ? "col-start-1 row-start-3" : escondeNoTeclado ? "hidden" : ""}`}>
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
    <div data-admin-sala="" className={`min-w-0 ${coluna ? "col-start-1 row-start-4" : escondeNoTeclado ? "hidden" : ""}`}>
      <AdminEventoBar programaId={sala?.programaId ?? programa.id} variante="beta" />
    </div>
  );

  // Fileira embaixo do vídeo (faixa e barra do admin), no celular em pé e na
  // coluna (protótipo `.tvChips`, também no computador). Celular: abre a folha.
  // Coluna: troca o conteúdo da coluna da direita, com o item ativo marcado;
  // tocar de novo no ativo volta ao chat (como o "‹ Chat" do topo da coluna).
  const fileira = (
    <div
      data-fileira-sala=""
      className={`min-w-0 shrink-0 py-1.5 ${coluna ? "col-start-1 row-start-5 self-start" : escondeNoTeclado ? "hidden" : ""}`}
    >
      <ScrollRow rotulo="Seções da sala" selecionado={coluna && folha ? folha : undefined}>
        {itens.map((it, i) => {
          const ativa = coluna && folha === it.id;
          return (
            <div key={it.id} data-scroll-item={it.id} className={`shrink-0 ${i === 0 ? "pl-4" : ""} ${i === itens.length - 1 ? "pr-4" : "pr-2"}`}>
              <button
                type="button"
                aria-pressed={coluna ? ativa : undefined}
                onClick={(e) => {
                  if (!coluna) return abrir(it.id, e);
                  setOrigem(null);
                  setFolha(ativa ? null : it.id);
                }}
                className={`${classePilula(ativa)} gap-1`}
              >
                {coluna && <IndicadorPilula ativa={ativa} grupo="sala-tv-coluna" />}
                {it.icone}
                <RotuloPilula>{it.rotulo}</RotuloPilula>
              </button>
            </div>
          );
        })}
      </ScrollRow>
    </div>
  );

  // Coluna: a seção aberta troca dentro da coluna (sem folha, sem entrada no
  // histórico); o chat continua montado por baixo (invisível), com o texto
  // digitado e a posição da leitura.
  const secaoNaColuna = coluna && folha ? folha : null;

  const areaChat = (
    <div
      ref={refAreaChat}
      data-coluna-sala={coluna ? "" : undefined}
      className={
        coluna
          ? "col-start-2 row-start-2 row-span-5 flex min-h-0 min-w-0 flex-col border-l border-linha"
          : deitado
            ? `absolute bottom-0 top-12 z-[6] flex w-[38%] min-h-0 min-w-0 flex-col ${CLASSES_CHAT_DEITADO}`
            : "flex min-h-0 flex-1 flex-col"
      }
      style={deitado ? { right: "var(--recuo-dir)" } : undefined}
    >
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div className={`flex min-h-0 flex-1 flex-col ${secaoNaColuna ? "invisible" : ""}`} aria-hidden={secaoNaColuna ? true : undefined}>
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
        {secaoNaColuna && (
          <section
            data-secao-coluna={secaoNaColuna}
            aria-label={tituloSecao(secaoNaColuna, propsSecoes)}
            className="absolute inset-0 flex min-h-0 flex-col overflow-y-auto overscroll-contain bg-background px-4 pb-4"
          >
            {/* Volta ao chat (o item ativo da fileira também volta). */}
            <div className="sticky top-0 z-[1] -mx-4 mb-3 flex shrink-0 items-center border-b border-linha bg-background px-1">
              <button
                type="button"
                data-voltar-chat=""
                onClick={() => setFolha(null)}
                className={`flex h-11 min-w-0 items-center gap-0.5 rounded-[10px] px-1.5 text-sm font-bold text-destaque ${CLASSE_TOQUE}`}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-[20px] shrink-0">
                  <path d="m15 5-7 7 7 7" />
                </svg>
                <span className="min-w-0 truncate">Chat</span>
              </button>
            </div>
            {secaoNaColuna === "minha" && (
              <h2 className="mb-3 min-w-0 truncate text-[17px] font-bold">{tituloSecao("minha", propsSecoes)}</h2>
            )}
            <ConteudoSecao secao={secaoNaColuna} emColuna {...propsSecoes} />
          </section>
        )}
      </div>
    </div>
  );

  // Altura: a visível de verdade (teclado aberto no iPhone/Android). Coluna:
  // ao lado do trilho/barra lateral da casca e acima da barra do player (se houver).
  const alturaVisivel = vv ? `${vv.height}px` : "100%";
  const estiloRaiz: CSSProperties & Record<"--altura-sala", string> & Partial<Record<"--recuo-esq" | "--recuo-dir", string>> = {
    "--altura-sala": coluna ? `calc(${alturaVisivel} - var(--casca-tela-baixo, 0px))` : alturaVisivel,
    height: "var(--altura-sala)",
    left: coluna ? "var(--casca-esquerda, 0px)" : 0,
    transform: vv?.offsetTop ? `translateY(${vv.offsetTop}px)` : undefined,
    // Teclado aberto em pé: sem o cabeçalho, o vídeo fica abaixo do entalhe/relógio do iPhone.
    paddingTop: teclado ? "env(safe-area-inset-top, 0px)" : undefined,
    // Deitado: recuo do entalhe (iPhone), usado pelo vídeo e pelo chat lateral.
    ...(deitado ? { "--recuo-esq": "env(safe-area-inset-left, 0px)", "--recuo-dir": "env(safe-area-inset-right, 0px)" } : {}),
  };

  return (
    <div
      ref={refSala}
      data-sala-beta=""
      data-layout={layout}
      data-teclado={teclado ? "" : undefined}
      className={
        coluna
          ? "pointer-events-auto absolute right-0 top-0 grid min-h-0 overflow-hidden bg-background grid-cols-[minmax(0,1fr)_clamp(320px,34%,400px)] grid-rows-[auto_auto_auto_auto_auto_minmax(0,1fr)]"
          : deitado
            ? "pointer-events-auto absolute right-0 top-0 overflow-hidden bg-veu-100"
            : "pointer-events-auto absolute right-0 top-0 flex flex-col overflow-hidden bg-background"
      }
      style={estiloRaiz}
    >
      {cabecalho}
      {video}
      {faixa}
      {admin}
      {fileira}
      {areaChat}
      <FolhasSala aberta={coluna ? null : folha} origem={origem} aoFechar={fecharFolha} {...propsSecoes} />
      {novaEnquete && isAdmin && (
        <NovaEnqueteSheet
          programaId={programa.id}
          onClose={() => setNovaEnquete(false)}
          onPublicada={() => void enquetes.recarregar()}
          permitirNota
        />
      )}
    </div>
  );
}
