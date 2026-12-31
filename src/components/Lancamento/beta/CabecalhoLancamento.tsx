// Cabeçalho da página do lançamento (fase 2+3, Task 16, spec 5.3.4 itens 1 a 4): capa (toque = tela cheia), título,
// artistas com ✓, tipo · lançamento · nº de faixas, degradê da capa, selos, Tocar + 2º botão e Shop/Info/Visual.
// Peças de hoje reaproveitadas sem editar: AwardBadge, PreSaveCounterBadge, ScoreBadge, VerifiedBadge,
// ExtraMaterialButtons.
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Maximize2, Music, Pause, PictureInPicture2, Play, RotateCw, Shuffle, ListPlus, TrendingUp, X } from "lucide-react";
import { AwardBadge } from "@/components/AwardBadge";
import { ExtraMaterialButtons, type ExtraMaterialData } from "@/components/EmpirePlay/ExtraMaterial";
import { PreSaveCounterBadge } from "@/components/PreSaveCounterBadge";
import { ScoreBadge } from "@/components/EmpirePlay/ScoreBadge";
import { VideoMediaBox, type PlayableVideo } from "@/components/EmpirePlay/VideoPlayer";
import { GaleriaFotos } from "@/components/Beta/GaleriaFotos";
import { SmartImg } from "@/components/SmartImg";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import { degradeDe } from "@/lib/inicio/degrades";
import { linhaDoTipo, type DadosMidia } from "@/lib/forum/lancamento";
import { rotuloDoBotaoTocar } from "@/lib/lancamento/botaoTocar";
import type { PremioTopico } from "@/lib/forum/lista";
import type { TipoLancamento } from "@/lib/forum/topico";
import { CLASSE_TOQUE } from "@/lib/movimento";

/** Capa em tela cheia: fecha pelo ✕, por fora, Esc e pelo voltar (só ela). */
function CapaTelaCheia({ capa, titulo, aoFechar }: { capa: string; titulo: string; aoFechar: () => void }) {
  const { fechar } = useHistoryOverlay(true, aoFechar);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && fechar();
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [fechar]);
  return createPortal(
    <div data-capa-cheia="" role="dialog" aria-label={`Capa de ${titulo}`} onClick={() => fechar()} className="fixed inset-0 z-[320] grid place-items-center bg-veu-90 p-4">
      <button type="button" aria-label="Fechar capa" onClick={(e) => { e.stopPropagation(); fechar(); }} className={`absolute right-3 top-3 grid size-11 place-items-center rounded-full bg-superficie-3 text-texto-principal ${CLASSE_TOQUE}`}>
        <X aria-hidden="true" className="size-5" />
      </button>
      <SmartImg src={capa} size={1200} alt={titulo} className="max-h-[85dvh] max-w-full rounded-2xl object-contain" />
    </div>,
    document.body,
  );
}

function Selo({ children, classe = "", inv }: { children: ReactNode; classe?: string; inv?: string }) {
  return (
    <span {...(inv ? { "data-inv": inv } : {})} className={`inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide ${classe}`}>
      {children}
    </span>
  );
}

export type BotoesPrincipais = {
  /** "Tocar" / "Pausar" / "Continuar" / "Assistir". */
  rotuloTocar: string;
  /** O tópico ainda está vindo (só a prévia da lista chegou): o botão espera calado, sem acusar falta de áudio. */
  carregando?: boolean;
  /** Desenho do botão — vem junto com o rótulo (ver lib/lancamento/botaoTocar). */
  iconeTocar: "tocar" | "pausar";
  podeTocar: boolean;
  aoTocar: () => void;
  /** 2º botão: Playlist (música), Aleatório (álbum), Mini player (vídeo). */
  segundo?: { rotulo: string; tipo: "playlist" | "aleatorio" | "mini"; desabilitado?: boolean; aoEscolher: () => void };
};

/** "Tocar"/"Assistir" + o 2º botão (Playlist, Aleatório ou Mini player). */
function BotoesDoCabecalho({ botoes }: { botoes: BotoesPrincipais }) {
  const seg = botoes.segundo;
  return (
    <div className={`grid gap-2.5 px-4 pt-3.5 ${seg ? "grid-cols-2" : "grid-cols-1"}`}>
      <button
        type="button"
        data-inv="TP-7"
        disabled={!botoes.podeTocar}
        onClick={botoes.aoTocar}
        className={`flex h-11 min-w-0 items-center justify-center gap-2 rounded-full bg-[#10b981] px-3 text-[15px] font-bold text-black disabled:opacity-50 ${CLASSE_TOQUE}`}
      >
        {botoes.iconeTocar === "pausar" ? (
          <Pause aria-hidden="true" className="size-4 shrink-0 fill-current" />
        ) : (
          <Play aria-hidden="true" className="size-4 shrink-0 fill-current" />
        )}
        <span className="min-w-0 truncate">{rotuloDoBotaoTocar({ rotulo: botoes.rotuloTocar, podeTocar: botoes.podeTocar, carregando: !!botoes.carregando })}</span>
      </button>
      {seg && (
        <button
          type="button"
          disabled={seg.desabilitado}
          onClick={seg.aoEscolher}
          className={`flex h-11 min-w-0 items-center justify-center gap-2 rounded-full bg-superficie-2 px-3 text-[15px] font-bold disabled:opacity-50 ${CLASSE_TOQUE}`}
        >
          {seg.tipo === "aleatorio" ? <Shuffle aria-hidden="true" className="size-4 shrink-0" /> : seg.tipo === "mini" ? <PictureInPicture2 aria-hidden="true" className="size-4 shrink-0" /> : <ListPlus aria-hidden="true" className="size-4 shrink-0" />}
          <span className="min-w-0 truncate">{seg.rotulo}</span>
        </button>
      )}
    </div>
  );
}

export function CabecalhoLancamento({
  tipo,
  dados,
  carregando,
  naoEncontrado,
  aoTentarDeNovo,
  idTopico,
  premio,
  extra,
  visualAberto,
  aoAlternarVisual,
  botoes,
  video,
  galeria,
}: {
  tipo: TipoLancamento;
  dados: DadosMidia | null;
  carregando: boolean;
  naoEncontrado: boolean;
  /** Dados do tópico não vieram (falha passageira): botão "Tentar de novo". */
  aoTentarDeNovo?: () => void;
  /** Id do tópico (PreSaveCounterBadge, só álbum). */
  idTopico: string;
  premio: PremioTopico | null;
  extra: ExtraMaterialData | null;
  visualAberto: boolean;
  aoAlternarVisual: () => void;
  /** Sem botões (performance em fotos): não há o que tocar — a galeria é o conteúdo e comentar é a ação. */
  botoes?: BotoesPrincipais;
  /** Vídeo: o player embutido no topo (controles nativos); `iniciar` > 0 já começa tocando ("Assistir"). */
  video?: { player: PlayableVideo; iniciar: number };
  /** "Performance em fotos": a galeria ocupa o lugar do player (não existem os dois ao mesmo tempo). */
  galeria?: { fotos: string[] };
}) {
  const [cheia, setCheia] = useState(false);
  const [capaFalhou, setCapaFalhou] = useState(false);
  useEffect(() => setCapaFalhou(false), [dados?.capa]);
  const titulo = dados?.titulo ?? (naoEncontrado ? "Tópico não encontrado" : "");
  const capa = dados?.capa && !capaFalhou ? dados.capa : null;
  const ehVideo = tipo === "video";
  const temSelos = !!dados && (!!dados.semanasNoChart || !!premio || tipo === "album" || (ehVideo && !!dados.nota));

  if (carregando && !dados) {
    return (
      <section data-estado="carregando" aria-busy="true" className="flex flex-col items-center px-4 pb-4 pt-6">
        <p className="sr-only">Carregando o lançamento...</p>
        <div aria-hidden="true" className="size-[210px] animate-pulse rounded-[18px] bg-superficie-1" />
        <div aria-hidden="true" className="mt-5 h-6 w-48 animate-pulse rounded bg-superficie-1" />
        <div aria-hidden="true" className="mt-2 h-4 w-32 animate-pulse rounded bg-superficie-1" />
      </section>
    );
  }

  // Vídeo: com a prévia da lista o título e o artista já aparecem, e no lugar do player fica a mesma faixa preta
  // (16:9) que ele vai ocupar — assim a tela não dá um salto de layout quando o tópico chega.
  if (ehVideo && dados) {
    return (
      <>
        <div data-inv="TP-video-1" className="w-full bg-veu-100">
          {/* Computador/tablet: o vídeo não passa de 60% da altura da tela (16:9), centralizado na faixa preta. */}
          <div className="mx-auto w-full md:max-w-[calc(60dvh*16/9)]">
            {galeria ? (
              <GaleriaFotos fotos={galeria.fotos} rotulo={`Fotos de ${titulo}`} />
            ) : video ? (
              <VideoMediaBox key={`${video.player.id}:${video.iniciar > 0 ? "play" : "capa"}`} video={video.player} startPlaying={video.iniciar > 0} wrapperClassName="rounded-none border-0 shadow-none" />
            ) : (
              <div aria-hidden="true" data-video-esperando="" className="aspect-video w-full animate-pulse bg-superficie-1/40" />
            )}
          </div>
        </div>
        <div data-inv="TP-video-2" className="min-w-0 px-4 pt-3.5">
          <span className="inline-block max-w-full break-words rounded-md bg-superficie-2 px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wide">{dados.tipoVideo || "Vídeo"}</span>
          <h1 data-inv="TP-3" className="mt-2.5 max-w-full break-words text-[23px] font-extrabold leading-tight tracking-tight [overflow-wrap:anywhere]">
            {titulo}
          </h1>
          <p className="mt-1 inline-flex max-w-full flex-wrap items-center gap-x-1 break-words text-[13.5px] text-texto-secundario">
            <span className="inline-flex min-w-0 items-center gap-1 font-bold text-destaque">
              <span className="min-w-0 [overflow-wrap:anywhere]">{dados.artistas || "Artista não informado"}</span>
              <VerifiedBadge className="size-4 shrink-0" />
            </span>
            {dados.lancamento && (
              <span data-inv="TP-4" className="min-w-0">
                · Lançamento: {dados.lancamento}
              </span>
            )}
          </p>
        </div>
        {temSelos && (
          <div className="flex flex-wrap items-center gap-1.5 px-4 pt-3">
            {dados.nota ? (
              <span data-inv="TP-video-3" className="min-w-0 max-w-full">
                <ScoreBadge score={dados.nota} variant="likes" />
              </span>
            ) : null}
            {dados.semanasNoChart ? (
              <Selo inv="TP-5" classe="border-linha-esmeralda-400-30 bg-fundo-esmeralda-500-15 text-texto-esmeralda-300">
                <TrendingUp aria-hidden="true" className="size-3.5 shrink-0" />
                <span className="min-w-0 break-words">
                  {dados.semanasNoChart} {dados.semanasNoChart === 1 ? "semana" : "semanas"} no chart
                </span>
              </Selo>
            ) : null}
            {premio ? (
              <span data-inv="TP-6" className="min-w-0 max-w-full">
                <AwardBadge {...premio} />
              </span>
            ) : null}
          </div>
        )}
        {botoes && <BotoesDoCabecalho botoes={botoes} />}
      </>
    );
  }

  return (
    <>
      <section className="relative isolate flex flex-col items-center overflow-hidden px-4 pb-4 pt-6 text-center">
        {/* degradê da capa: a própria capa desfocada, esmaecendo no fundo da tela */}
        <div aria-hidden="true" className="absolute inset-0 -z-10 md:[mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]">
          {capa ? (
            <SmartImg src={capa} size={100} alt="" className="size-full scale-125 object-cover opacity-45 blur-3xl saturate-150" />
          ) : (
            <span className="block size-full opacity-60" style={{ background: degradeDe(titulo || "lancamento") }} />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-background/80 to-background" />
        </div>

        {dados ? (
          <div
            className={`relative overflow-hidden bg-superficie-2 shadow-[0_18px_40px_rgba(0,0,0,.45)] ${
              ehVideo ? "aspect-video w-full max-w-md rounded-2xl" : "size-[210px] rounded-[18px]"
            }`}
          >
            {capa ? (
              <SmartImg
                src={capa}
                size={ehVideo ? 640 : 600}
                alt={`Capa de ${dados.titulo}`}
                className="size-full object-cover"
                fallback={<span className="grid size-full place-items-center bg-superficie-1 text-texto-secundario"><Music aria-hidden="true" className="size-14" /></span>}
              />
            ) : (
              <span role="img" aria-label={`Capa de ${dados.titulo}`} className="grid size-full place-items-center text-texto-secundario" style={{ background: degradeDe(dados.titulo) }}>
                <Music aria-hidden="true" className="size-14 opacity-70" />
              </span>
            )}
            {capa && (
              <button
                type="button"
                data-inv="TP-2"
                aria-label="Ver capa em tela cheia"
                title="Ver capa em tela cheia"
                onClick={() => setCheia(true)}
                className="absolute right-1 top-1 grid size-11 place-items-center"
              >
                <span className="grid size-8 place-items-center rounded-full bg-veu-55 text-texto-sobre-midia backdrop-blur-sm">
                  <Maximize2 aria-hidden="true" className="size-4" />
                </span>
              </button>
            )}
          </div>
        ) : null}

        <h1 data-inv={dados ? "TP-3" : undefined} className="mt-5 max-w-full break-words text-[26px] font-extrabold leading-tight tracking-tight [overflow-wrap:anywhere]">
          {titulo || "Lançamento"}
        </h1>
        {dados ? (
          <>
            <p className="mt-1 inline-flex max-w-full items-center justify-center gap-1 break-words text-[15px] font-bold text-destaque [overflow-wrap:anywhere]">
              <span className="min-w-0">{dados.artistas || "Artista não informado"}</span>
              <VerifiedBadge className="size-4 shrink-0" />
            </p>
            <p className="mt-1 break-words text-[13.5px] text-texto-secundario">
              <span data-inv="TP-4">{linhaDoTipo(tipo, { ...dados, faixas: null })}</span>
              {tipo === "album" && dados.faixas ? (
                <span data-inv="TP-album-7">
                  {" · "}
                  {dados.faixas} {dados.faixas === 1 ? "faixa" : "faixas"}
                </span>
              ) : null}
            </p>
          </>
        ) : naoEncontrado ? (
          <p className="mt-1 break-words text-[13.5px] text-texto-secundario">Esse link aponta para um tópico que não existe mais.</p>
        ) : (
          <>
            <p data-falha-topico="" className="mt-1 break-words text-[13.5px] text-texto-secundario">Não deu para carregar os dados do lançamento agora.</p>
            {aoTentarDeNovo && !carregando && (
              <button type="button" onClick={aoTentarDeNovo} className="mt-3 inline-flex min-h-11 min-w-0 max-w-full items-center gap-1.5 rounded-full bg-superficie-2 px-4 text-[14px] font-bold">
                <RotateCw aria-hidden="true" className="size-4 shrink-0" />
                <span className="min-w-0 truncate">Tentar de novo</span>
              </button>
            )}
          </>
        )}
      </section>

      {dados && temSelos && (
        <div className="flex flex-wrap items-center gap-1.5 px-4">
          {dados.semanasNoChart ? (
            <Selo inv="TP-5" classe="border-linha-esmeralda-400-30 bg-fundo-esmeralda-500-15 text-texto-esmeralda-300">
              <TrendingUp aria-hidden="true" className="size-3.5 shrink-0" />
              <span className="min-w-0 break-words">
                {dados.semanasNoChart} {dados.semanasNoChart === 1 ? "semana" : "semanas"} no chart
              </span>
            </Selo>
          ) : null}
          {premio ? (
            <span data-inv="TP-6" className="min-w-0 max-w-full">
              <AwardBadge {...premio} />
            </span>
          ) : null}
          {tipo === "album" ? (
            <span data-inv="TP-29" className="min-w-0 max-w-full">
              <PreSaveCounterBadge albumTopicId={idTopico} />
            </span>
          ) : null}
          {ehVideo && dados.nota ? <ScoreBadge score={dados.nota} variant="likes" /> : null}
        </div>
      )}

      {dados && (
        <>
          {botoes && <BotoesDoCabecalho botoes={botoes} />}
          {extra && !ehVideo && (
            <div data-inv="TP-8" className="px-4 pt-3 [&_button]:min-h-11">
              <ExtraMaterialButtons data={extra} titulo={dados.titulo} artista={dados.artistaPrincipal} visualAtivo={visualAberto} onToggleVisual={aoAlternarVisual} />
            </div>
          )}
        </>
      )}
      {cheia && capa && <CapaTelaCheia capa={capa} titulo={titulo} aoFechar={() => setCheia(false)} />}
    </>
  );
}
