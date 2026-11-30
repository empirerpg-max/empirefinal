import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  Camera,
  ChevronRight,
  Clapperboard,
  Flame,
  Loader2,
  MessageCircle,
  Mic,
  PartyPopper,
  Radio,
  Ticket,
  Users2,
} from "lucide-react";
import { fmtMoney } from "@/lib/api";
import { SmartImg } from "@/components/SmartImg";
import { LoadErrorState } from "@/components/LoadErrorState";
import { CreateTourSheet } from "@/components/Tours/CreateTourSheet";
import { haptic } from "@/lib/telegram";
import { TituloSecao } from "../ParaVoceBeta";

export interface TurneCard {
  idUnico: string;
  artista: string;
  nomeTurne: string;
  porte: string;
  capaUrl: string;
  status: string;
  totalShows: number;
  arrecadacaoTempoReal: number;
  metaLucro: number;
  sistemaNovo: boolean;
  agenda: { numero: number; data: string; soldOut: boolean }[];
}
export interface MissaoBeta {
  idUnico: string;
  artista: string;
  nomeTurne: string;
  showNumero: number;
  local: string;
  cidade: string;
  data: string;
  diasRestantes: number;
  hoje: boolean;
}
export interface NoticiaBeta {
  idUnico: string;
  artista: string;
  nomeTurne: string;
  showNumero: number;
  local: string;
  cidade: string;
  data: string;
  soldOut: boolean;
  tipo: string;
  texto: string;
  fotoUrl?: string | null;
  vendidosPct: number;
  timestamp: string;
}

const TIPO: Record<string, { label: string; Icone: typeof Camera }> = {
  foto: { label: "Foto + resumo", Icone: Camera },
  especial: { label: "Evento especial", Icone: PartyPopper },
  entrevista: { label: "Entrevista rápida", Icone: Mic },
  interacao: { label: "Interação com fã", Icone: MessageCircle },
  live: { label: "Live nas redes", Icone: Radio },
  colab: { label: "Colab surpresa", Icone: Users2 },
  sorteio: { label: "Sorteio VIP", Icone: Ticket },
  bastidores: { label: "Bastidores", Icone: Clapperboard },
};

const NOTICIAS_INICIAIS = 3;
const RENTAVEIS_INICIAIS = 5;
const GRADIENTE = "linear-gradient(90deg,var(--p-accent),#22d3ee)";

function parseDataBR(value: string): Date | null {
  const m = (value || "").match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])) : null;
}
/** Shows já feitos: esgotados ou com data passada (mesma conta de hoje). */
function realizados(t: TurneCard) {
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  return t.agenda.filter((s) => {
    if (s.soldOut) return true;
    const d = parseDataBR(s.data);
    return !!d && d < hoje;
  }).length;
}

function Capa({ t, tam }: { t: TurneCard; tam: number }) {
  const fundo = <div className="size-full" style={{ background: "linear-gradient(140deg,#7c3aed,#22d3ee)" }} />;
  return (
    <span
      aria-hidden
      className="relative block shrink-0 overflow-hidden rounded-lg"
      style={{ width: tam, height: tam }}
    >
      {t.capaUrl ? <SmartImg src={t.capaUrl} size={200} alt="" className="size-full object-cover" fallback={fundo} /> : fundo}
    </span>
  );
}

/** Estado "Ao vivo" da turnê em andamento (selo do protótipo, cor ao vivo). */
function SeloAoVivo() {
  return (
    <span className="p-badge shrink-0" data-selo="ao-vivo" style={{ background: "#ef444422", color: "var(--p-live)" }}>
      <i aria-hidden className="size-1.5 rounded-full" style={{ background: "var(--p-live)", animation: "p-pulse 1.4s ease-in-out infinite" }} />
      Ao vivo
    </span>
  );
}

function LinhaTurne({ t, detalhe }: { t: TurneCard; detalhe: string }) {
  return (
    <Link
      to="/tours/$nome"
      params={{ nome: t.artista }}
      search={{ id: t.idUnico }}
      onClick={() => haptic.selection()}
      className="p-row min-w-0 active:opacity-70"
    >
      <Capa t={t} tam={48} />
      <span className="min-w-0 flex-1">
        <b className="block truncate text-[14px] font-bold">{t.nomeTurne}</b>
        <small className="block text-[12.5px] text-[var(--p-muted)]">{detalhe}</small>
      </span>
      {t.status === "Em andamento" && <SeloAoVivo />}
      <ChevronRight aria-hidden className="size-[18px] shrink-0 text-[var(--p-muted)]" />
    </Link>
  );
}

function detalheDe(t: TurneCard) {
  const total = t.totalShows || t.agenda.length || 1;
  return [t.artista, t.porte, `${realizados(t)} de ${total} shows`].filter(Boolean).join(" · ");
}

function Vazio({ texto }: { texto: string }) {
  return <p className="mx-4 rounded-[18px] border border-dashed border-[var(--p-line)] p-5 text-center text-[13px] text-[var(--p-muted)]">{texto}</p>;
}
function Carregando() {
  return (
    <div className="flex justify-center py-8 opacity-60" role="status" aria-label="Carregando">
      <Loader2 className="size-6 animate-spin" />
    </div>
  );
}

function CartaoMinhaTurne({ t, missoes }: { t: TurneCard; missoes: MissaoBeta[] }) {
  const total = t.totalShows || t.agenda.length || 1;
  const feitos = realizados(t);
  const soldOuts = t.agenda.filter((s) => s.soldOut).length;
  const andamento = t.status === "Em andamento";
  const alvo = missoes.find((m) => m.hoje) ?? missoes[0];
  const proximo = alvo ? ` · próximo: ${alvo.cidade}, ${alvo.data}` : "";
  return (
    <div className="mx-4 mt-3.5 overflow-hidden rounded-[22px] bg-[var(--p-surface)] p-3.5"
      data-bloco="minha-turne">
      <Link
        to="/tours/$nome"
        params={{ nome: t.artista }}
        search={{ id: t.idUnico }}
        onClick={() => haptic.selection()}
        className="block min-w-0 active:opacity-70"
      >
        <span className="flex min-w-0 items-center justify-between gap-2">
          <b className="min-w-0 truncate text-[16px] font-bold">{t.nomeTurne}</b>
          {andamento && <SeloAoVivo />}
          <span
            className="p-badge shrink-0"
            style={andamento ? { background: "#047857", color: "#fff" } : { background: "var(--p-surface2)" }}
          >
            {andamento ? "Em andamento" : t.status}
          </span>
        </span>
        <span className="block text-[12.5px] text-[var(--p-muted)]">
          {`${[t.artista, t.porte].filter(Boolean).join(" · ")} · show ${Math.min(feitos + 1, total)} de ${total}${proximo}`}
        </span>
        <span className="mt-2 block h-1.5 overflow-hidden rounded-[3px] bg-[var(--p-surface2)]">
          <i className="block h-full" style={{ width: `${Math.min(100, Math.round((feitos / total) * 100))}%`, background: GRADIENTE }} />
        </span>
        <span className="mt-2 flex items-center justify-between gap-2 text-[12.5px]">
          <span className="min-w-0 truncate">
            Arrecadado <b>{fmtMoney(t.arrecadacaoTempoReal)}</b>
          </span>
          <span className="shrink-0 text-[var(--p-muted)]">{soldOuts} sold out</span>
        </span>
      </Link>
      <Link
        to="/tours/$nome"
        params={{ nome: t.artista }}
        search={{ id: t.idUnico }}
        onClick={() => haptic.selection()}
        className="p-btn mt-3 min-w-0 px-4 active:opacity-80"
        style={{ background: "var(--p-accent)", color: "var(--p-accent-fg)" }}
      >
        <Ticket aria-hidden className="size-4 shrink-0" />
        <span className="truncate">Fazer a ação do dia</span>
      </Link>
      {missoes.length > 0 && <ListaMissoes missoes={missoes} />}
    </div>
  );
}

/** "Suas próximas missões" de hoje, agora dentro do cartão da turnê. */
function ListaMissoes({ missoes, titulo = true }: { missoes: MissaoBeta[]; titulo?: boolean }) {
  return (
    <div className="mt-3.5 border-t border-[var(--p-line)] pt-2.5" data-bloco="missoes">
      {titulo && (
        <p className="mb-1 flex items-baseline justify-between gap-2 text-[12.5px]">
          <b className="min-w-0 truncate font-bold">Suas próximas missões</b>
          <span className="shrink-0 text-[var(--p-muted)]">
            {missoes.length} {missoes.length === 1 ? "show" : "shows"}
          </span>
        </p>
      )}
      {missoes.map((m) => (
        <Link
          key={`${m.idUnico}-${m.showNumero}`}
          to="/tours/$nome"
          params={{ nome: m.artista }}
          search={{ id: m.idUnico }}
          onClick={() => haptic.selection()}
          className="-mx-1 flex min-h-[44px] min-w-0 items-center gap-2.5 rounded-[10px] px-1 py-1.5 active:opacity-70"
        >
          <span
            className="p-badge shrink-0"
            style={m.hoje ? { background: "#f59e0b", color: "#000" } : { background: "var(--p-surface2)" }}
          >
            {m.hoje ? "Hoje" : `Em ${m.diasRestantes} dia${m.diasRestantes === 1 ? "" : "s"}`}
          </span>
          <span className="min-w-0 flex-1">
            <b className="block truncate text-[13px] font-bold">{m.local}</b>
            <small className="block truncate text-[12px] text-[var(--p-muted)]">
              {m.cidade} · {m.data}
            </small>
            <small className="flex min-w-0 items-center gap-1 text-[11.5px] font-bold" style={{ color: "var(--p-up)" }}>
              <Flame aria-hidden className="size-3 shrink-0" />
              <span className="truncate">Qualquer ação = sold out</span>
            </small>
          </span>
          <ChevronRight aria-hidden className="size-[18px] shrink-0 text-[var(--p-muted)]" />
        </Link>
      ))}
    </div>
  );
}

function NoticiaLinha({ n }: { n: NoticiaBeta }) {
  const tipo = TIPO[n.tipo];
  return (
    <Link
      to="/tours/$nome"
      params={{ nome: n.artista }}
      search={{ id: n.idUnico }}
      hash="central-noticias"
      onClick={() => haptic.selection()}
      className="p-row min-w-0 items-start active:opacity-70"
    >
      {n.fotoUrl ? (
        <span aria-hidden className="relative block size-12 shrink-0 overflow-hidden rounded-lg">
          <SmartImg src={n.fotoUrl} size={200} alt="" className="size-full object-cover" />
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-2">
          <b className="min-w-0 flex-1 truncate text-[12.5px] font-bold" style={{ color: "var(--p-accent)" }}>
            {n.artista} · {n.local}
          </b>
          {n.soldOut && (
            <span className="p-badge shrink-0" style={{ background: "#f59e0b22", color: "#f59e0b" }}>
              Sold out
            </span>
          )}
        </span>
        <span className="mt-0.5 line-clamp-3 block text-[13.5px] leading-snug">{n.texto}</span>
        <span className="mt-1 flex min-w-0 items-center justify-between gap-2 text-[12px] text-[var(--p-muted)]">
          <span className="flex min-w-0 items-center gap-1.5">
            {tipo && <tipo.Icone aria-hidden className="size-3.5 shrink-0" />}
            <span className="truncate">{tipo?.label ?? n.tipo}</span>
          </span>
          <span className="flex shrink-0 items-center gap-0.5 font-bold" style={{ color: "var(--p-accent)" }}>
            Comentar <ChevronRight aria-hidden className="size-3" />
          </span>
        </span>
      </span>
    </Link>
  );
}

/**
 * Início › Turnês no visual do protótipo (fase V): Minha turnê (com as
 * próximas missões) · Em andamento · Notícias das turnês · Finalizadas ·
 * Nova turnê · Mais rentáveis. Mesmos dados e ações da tela de hoje.
 */
export function TurnesBeta({
  telegramId,
  meusArtistas,
  minhas,
  publicas,
  publicasErro,
  carregando,
  missoes,
  feed,
  onRecarregarPublicas,
  onRecarregarMinhas,
}: {
  telegramId: string | number;
  meusArtistas: string[];
  minhas: TurneCard[] | null;
  publicas: TurneCard[] | null;
  publicasErro: boolean;
  carregando: boolean;
  missoes: MissaoBeta[] | null;
  feed: NoticiaBeta[] | null;
  onRecarregarPublicas: () => void;
  onRecarregarMinhas: () => void;
}) {
  const [criando, setCriando] = useState(false);
  const [todasNoticias, setTodasNoticias] = useState(false);
  const [todasRentaveis, setTodasRentaveis] = useState(false);

  const minhasIds = new Set((minhas || []).map((t) => t.idUnico));
  const emAndamento = (publicas || []).filter((t) => !minhasIds.has(t.idUnico) && t.status === "Em andamento");
  const finalizadas = (publicas || []).filter((t) => !minhasIds.has(t.idUnico) && t.status !== "Em andamento");
  const ranking = [...(minhas || []), ...(publicas || [])]
    .filter((t, i, arr) => arr.findIndex((o) => o.idUnico === t.idUnico) === i)
    .sort((a, b) => b.arrecadacaoTempoReal - a.arrecadacaoTempoReal);
  const rankingVisivel = todasRentaveis ? ranking : ranking.slice(0, RENTAVEIS_INICIAIS);

  const missoesLista = telegramId && missoes ? missoes : [];
  const idsMinhas = new Set((minhas || []).map((t) => t.idUnico));
  const missoesSoltas = missoesLista.filter((m) => !idsMinhas.has(m.idUnico));
  const noticias = feed && !todasNoticias ? feed.slice(0, NOTICIAS_INICIAIS) : feed;
  const temMinhas = !!telegramId && meusArtistas.length > 0;

  return (
    <div className="pb-24">
      {(temMinhas || missoesSoltas.length > 0) && (
        <>
          <div className="-mt-3.5">
            <TituloSecao titulo="Minha turnê" />
          </div>
          {temMinhas &&
            (!minhas ? (
              <Carregando />
            ) : minhas.length === 0 ? (
              <Vazio texto="Você ainda não tem nenhuma turnê. Que tal criar a primeira?" />
            ) : (
              minhas.map((t) => (
                <CartaoMinhaTurne key={t.idUnico} t={t} missoes={missoesLista.filter((m) => m.idUnico === t.idUnico)} />
              ))
            ))}
          {missoesSoltas.length > 0 && (
            <div className="mx-4 mt-3 rounded-[22px] bg-[var(--p-surface)] p-3.5 pt-1">
              <ListaMissoes missoes={missoesSoltas} />
            </div>
          )}
        </>
      )}

      <div className={temMinhas || missoesSoltas.length > 0 ? undefined : "-mt-3.5"}>
        <TituloSecao titulo="Em andamento" />
      </div>
      {publicasErro ? (
        <LoadErrorState onRetry={onRecarregarPublicas} />
      ) : publicas === null ? (
        <Carregando />
      ) : emAndamento.length === 0 ? (
        <Vazio texto="Nenhum outro jogador com turnê em andamento no momento." />
      ) : (
        <div>
          {emAndamento.map((t) => (
            <LinhaTurne key={t.idUnico} t={t} detalhe={detalheDe(t)} />
          ))}
        </div>
      )}

      {(feed === null || feed.length > 0) && (
        <>
          <TituloSecao titulo="Notícias das turnês" />
          {noticias === null ? (
            <Carregando />
          ) : (
            <div data-bloco="noticias">
              {noticias.map((n) => (
                <NoticiaLinha key={`${n.idUnico}-${n.showNumero}`} n={n} />
              ))}
              {feed && !todasNoticias && feed.length > NOTICIAS_INICIAIS && (
                <div className="px-4 pt-1">
                  <button
                    type="button"
                    onClick={() => setTodasNoticias(true)}
                    className="p-btn min-w-0 w-full px-4"
                    style={{ background: "var(--p-surface2)" }}
                  >
                    <span className="truncate">Ver mais ({feed.length - NOTICIAS_INICIAIS})</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}

      <TituloSecao titulo="Finalizadas" />
      {carregando ? (
        <Carregando />
      ) : finalizadas.length === 0 ? (
        <Vazio texto="Nenhuma turnê finalizada no momento." />
      ) : (
        <div data-bloco="finalizadas">
          {finalizadas.map((t) => (
            <LinhaTurne key={t.idUnico} t={t} detalhe={[t.artista, t.porte, "encerrada"].filter(Boolean).join(" · ")} />
          ))}
        </div>
      )}

      {meusArtistas.length > 0 && (
        <div className="mt-3 px-4">
          <button
            type="button"
            onClick={() => {
              haptic.selection();
              setCriando(true);
            }}
            className="p-btn w-full min-w-0 px-4"
            style={{ background: "var(--p-surface2)" }}
          >
            <Ticket aria-hidden className="size-4 shrink-0" />
            <span className="truncate">Nova turnê</span>
          </button>
        </div>
      )}

      <div className="mx-4 mt-[22px] mb-2.5 flex min-w-0 items-baseline justify-between gap-2.5">
        <h2 className="p-h2 m-0 min-w-0">Mais rentáveis</h2>
        {ranking.length > RENTAVEIS_INICIAIS && (
          <button
            type="button"
            aria-expanded={todasRentaveis}
            onClick={() => setTodasRentaveis((v) => !v)}
            className="p-link -my-3 -mr-3 shrink-0 rounded-[10px] py-3 pr-1 pl-2"
          >
            {todasRentaveis ? "Ver menos" : "Ver todas"}
          </button>
        )}
      </div>
      <p className="mt-px mb-2.5 px-4 text-[12.5px] text-[var(--p-muted)]">
        Ranking histórico: minhas turnês e as de todo mundo, em andamento ou já finalizadas.
      </p>
      {carregando ? (
        <Carregando />
      ) : ranking.length === 0 ? (
        <Vazio texto="Nenhuma turnê arrecadou nada ainda." />
      ) : (
        <div className="p-group mx-4" data-bloco="rentaveis">
          {rankingVisivel.map((t, i) => (
            <Link
              key={t.idUnico}
              to="/tours/$nome"
              params={{ nome: t.artista }}
              search={{ id: t.idUnico }}
              onClick={() => haptic.selection()}
              className="p-row min-w-0 active:opacity-70"
            >
              <span className="w-[26px] shrink-0 text-center text-[17px] font-black tabular-nums">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <b className="block truncate text-[14px] font-bold">{t.nomeTurne}</b>
                <small className="block truncate text-[12.5px] text-[var(--p-muted)]">{t.artista}</small>
              </span>
              <b className="shrink-0 text-[12px]">{fmtMoney(t.arrecadacaoTempoReal)}</b>
            </Link>
          ))}
        </div>
      )}

      {criando && (
        <CreateTourSheet
          telegramId={telegramId as any}
          artistas={meusArtistas}
          onClose={() => setCriando(false)}
          onCreated={() => {
            setCriando(false);
            onRecarregarMinhas();
          }}
        />
      )}
    </div>
  );
}
