import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Loader2, Search, X } from "lucide-react";
import { toast } from "sonner";
import { getChartData, getChartFilters, type ChartRow } from "@/lib/charts";
import {
  acharAlbumNoForum,
  albunsDoForum,
  camposDaLinha,
  embaralhar,
  filaTocavel,
  tituloDoChart,
  type AlbumDoForum,
  type LinhaChart,
} from "@/lib/beta/charts";
import { ligarTitulosNoCatalogo } from "@/lib/beta/tocaveis";
import { ScrollRow } from "@/components/ScrollRow";
import { useEmpirePlayer } from "@/components/EmpirePlay/PlayerContext";
import type { PlayableTrack } from "@/components/EmpirePlay/MusicPlayer";
import type { CategoryConfig } from "@/routes/charts";
import { CabecalhoChart } from "./CabecalhoChart";
import { LinhaChartBeta } from "./LinhaChartBeta";

/** O que o menu ⋯ de uma linha precisa saber do chart em que ela está. */
export type ContextoMenuLinha = {
  /** Semanas do chart (mais nova primeiro), para achar a anterior. */
  datas: string[];
  /** Nome do chart no cartão quando não é o da categoria (ex.: país/parada). */
  nomeChart?: string;
  /** Lista sem movimento semanal (Por país/Paradas): cartão sem "Subiu/Caiu". */
  semMovimento?: boolean;
};

/** Item de fileira `ScrollRow` (texto inteiro, nunca truncado — a fileira rola). */
export function PilulaBeta({
  id,
  ativa,
  aoEscolher,
  children,
}: {
  id: string;
  ativa: boolean;
  aoEscolher: () => void;
  children: ReactNode;
}) {
  return (
    <div data-scroll-item={id} className="shrink-0 py-1 pr-1.5">
      <button
        type="button"
        aria-pressed={ativa}
        onClick={aoEscolher}
        className={`shrink-0 whitespace-nowrap h-8 px-3 rounded-full text-xs font-semibold transition ${
          ativa
            ? "bg-primary text-primary-foreground"
            : "bg-muted text-muted-foreground hover:bg-muted/70"
        }`}
      >
        {children}
      </button>
    </div>
  );
}

export function BuscaBeta({
  valor,
  aoMudar,
  placeholder,
}: {
  valor: string;
  aoMudar: (v: string) => void;
  placeholder: string;
}) {
  return (
    <div className="relative">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 shrink-0 text-muted-foreground" />
      <input
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
        placeholder={placeholder}
        className="w-full h-10 pl-9 pr-10 rounded-full bg-muted/60 border border-border/60 text-sm outline-none focus:ring-1 focus:ring-primary placeholder:text-muted-foreground"
      />
      {valor && (
        <button
          type="button"
          onClick={() => aoMudar("")}
          aria-label="Limpar busca"
          className="absolute right-1 top-1/2 -translate-y-1/2 size-8 grid place-items-center rounded-full text-muted-foreground hover:text-foreground"
        >
          <X className="size-4 shrink-0" />
        </button>
      )}
    </div>
  );
}

export function CarregandoBeta({ texto = "Carregando..." }: { texto?: string }) {
  return (
    <div className="py-10 flex items-center justify-center text-sm text-muted-foreground gap-2">
      <Loader2 className="size-4 shrink-0 animate-spin" /> {texto}
    </div>
  );
}

export function VazioBeta({ texto }: { texto: string }) {
  return <div className="py-10 text-center text-sm text-muted-foreground italic px-6">{texto}</div>;
}

/**
 * Tracks de cada linha (mesma ordem de `rows`), cruzadas com o catálogo.
 * `null` enquanto cruza ou quando `desligado`; falha vira tudo `null` (nunca trava).
 */
export function useTracksDasLinhas(
  linhas: LinhaChart[] | null,
  desligado = false,
): (PlayableTrack | null)[] | null {
  // Guarda de quais linhas são as tracks: no render em que as linhas trocam,
  // as tracks antigas (de outra semana/categoria) nunca aparecem nas novas.
  const [cruzadas, setCruzadas] = useState<{
    de: LinhaChart[];
    tracks: (PlayableTrack | null)[];
  } | null>(null);
  useEffect(() => {
    if (!linhas || desligado) return;
    let vivo = true;
    ligarTitulosNoCatalogo(linhas.map(tituloDoChart)).then((tracks) => {
      if (vivo) setCruzadas({ de: linhas, tracks });
    });
    return () => {
      vivo = false;
    };
  }, [linhas, desligado]);
  return !desligado && cruzadas && cruzadas.de === linhas ? cruzadas.tracks : null;
}

export function ChartsListaBeta({
  categoria,
  aoMenu,
  buscaInicial,
  aoUsarBuscaInicial,
}: {
  categoria: CategoryConfig;
  aoMenu: (
    l: LinhaChart,
    track: PlayableTrack | null,
    data: string,
    contexto: ContextoMenuLinha,
  ) => void;
  /** Busca inicial (do `q` da URL); some depois de usada (`aoUsarBuscaInicial`). */
  buscaInicial?: string;
  aoUsarBuscaInicial?: () => void;
}) {
  const { currentTrack, playSong } = useEmpirePlayer();
  const navigate = useNavigate();
  const [dates, setDates] = useState<string[]>([]);
  const [styles, setStyles] = useState<string[]>([]);
  const [date, setDate] = useState<string | null>(null);
  const [style, setStyle] = useState<string>("ALL");
  const [rows, setRows] = useState<ChartRow[] | null>(null);
  // Busca vinda do link do Compartilhar (`q`): usada só na carga inicial.
  const [search, setSearch] = useState(buscaInicial ?? "");
  const [loadingFilters, setLoadingFilters] = useState(true);
  const [loadingRows, setLoadingRows] = useState(false);

  // Mesmo estado/efeitos de ChartsGlobalView (src/routes/charts.tsx).
  useEffect(() => {
    let alive = true;
    setLoadingFilters(true);
    setDate(null);
    setStyle("ALL");
    setSearch(buscaInicial ?? "");
    // Avisa quem guarda a busca para não reaplicar. Seguro no StrictMode: a 2ª
    // execução do efeito ainda vê a mesma `buscaInicial` e repõe o mesmo valor.
    if (buscaInicial) aoUsarBuscaInicial?.();
    setRows(null);
    getChartFilters(categoria.tab)
      .then((f) => {
        if (!alive) return;
        setDates(f.dates || []);
        setStyles(f.styles || []);
        setDate((f.dates || [])[0] || null);
      })
      .catch(() => alive && setDates([]))
      .finally(() => alive && setLoadingFilters(false));
    return () => {
      alive = false;
    };
  }, [categoria.tab]);

  useEffect(() => {
    if (!date) return;
    let alive = true;
    setLoadingRows(true);
    getChartData(categoria.tab, date)
      .then((r) => alive && setRows(Array.isArray(r) ? r : []))
      .catch(() => alive && setRows([]))
      .finally(() => alive && setLoadingRows(false));
    return () => {
      alive = false;
    };
  }, [categoria.tab, date]);

  const derivedStyles = useMemo(() => {
    if (styles.length) return styles;
    if (!categoria.hasStyle || !rows) return [];
    const set = new Set<string>();
    for (const r of rows) {
      const s = r.estilo || r.style;
      if (s) set.add(s);
    }
    return Array.from(set).sort();
  }, [styles, rows, categoria.hasStyle]);

  const isBB = categoria.tab.includes("BILLBOARD");
  const isYT = categoria.tab.includes("YOUTUBE");
  const isAlbum = categoria.tab.includes("ÁLBUNS");
  const valueLabel = isYT ? "VIEWS" : isBB ? "PTS" : isAlbum ? "UNIDADES" : "";
  const rotuloValor = valueLabel ? `${valueLabel} SEMANA` : "SEMANA";

  const linhas = useMemo(
    () => (rows ? rows.map((r) => camposDaLinha(r, categoria.id)) : null),
    [rows, categoria.id],
  );
  // Álbuns não tocam daqui: nem cruza com o catálogo.
  const tracks = useTracksDasLinhas(linhas, isAlbum);

  // Mesmos filtros de ChartsGlobalView, guardando o índice para achar a track.
  const visiveis = useMemo(() => {
    if (!rows || !linhas) return [];
    let list = rows.map((r, i) => ({ r, i }));
    if (categoria.hasStyle && style !== "ALL") {
      list = list.filter(({ r }) => (r.estilo || r.style) === style);
    }
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(({ r }) => {
        const title = (r.musica || r.titulo || r.album || r.tit || r.t || "").toLowerCase();
        const artist = (r.artista || r.art || r.a || "").toLowerCase();
        return title.includes(q) || artist.includes(q);
      });
    }
    return list.map(({ i }) => ({ linha: linhas[i], track: tracks?.[i] ?? null }));
  }, [rows, linhas, tracks, style, search, categoria.hasStyle]);

  // Fila = tocáveis visíveis, na ordem do chart. Vazia (Tocar/Aleatório
  // desligados) enquanto a semana nova carrega ou o cruzamento não terminou:
  // nunca toca a fila da semana anterior.
  const fila = useMemo(
    () => (loadingRows || !tracks ? [] : filaTocavel(visiveis.map((v) => v.track))),
    [visiveis, loadingRows, tracks],
  );

  const capa = useMemo(() => (linhas?.find((l) => l.pos === 1) ?? linhas?.[0])?.capa, [linhas]);

  // Álbuns do Fórum: buscados só no primeiro clique numa linha.
  const albunsRef = useRef<Promise<AlbumDoForum[]> | null>(null);
  const abrirAlbum = async (l: LinhaChart) => {
    if (!albunsRef.current) {
      albunsRef.current = fetch("/api/empire-play/albuns")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) =>
          albunsDoForum(
            d && d.success && Array.isArray(d.data) ? d.data : Array.isArray(d) ? d : [],
          ),
        )
        .catch(() => []);
    }
    const albuns = await albunsRef.current;
    // Falha de rede não fica guardada: o próximo clique tenta de novo.
    if (albuns.length === 0) albunsRef.current = null;
    const id = acharAlbumNoForum(l, albuns);
    if (!id) {
      toast("Álbum não encontrado no Fórum");
      return;
    }
    navigate({ to: "/empire-play/forum", search: { tab: "albuns", id } });
  };

  if (loadingFilters) return <CarregandoBeta />;

  if (!dates.length) {
    return <VazioBeta texto={`Nenhuma data encontrada pra "${categoria.label}".`} />;
  }

  return (
    <div className="p-4">
      <CabecalhoChart
        capa={capa}
        nome={categoria.label}
        podeTocar={fila.length > 0}
        aoTocar={() => fila.length > 0 && playSong(fila[0], fila)}
        aoAleatorio={() => {
          const f = embaralhar(fila);
          if (f.length > 0) playSong(f[0], f);
        }}
        semBotoes={isAlbum}
      />

      <ScrollRow rotulo="Semana" selecionado={date ?? undefined}>
        {dates.map((d) => (
          <PilulaBeta key={d} id={d} ativa={d === date} aoEscolher={() => setDate(d)}>
            {d}
          </PilulaBeta>
        ))}
      </ScrollRow>

      {categoria.hasStyle && derivedStyles.length > 0 && (
        <div className="mt-2">
          <ScrollRow rotulo="Estilo" selecionado={style}>
            <PilulaBeta id="ALL" ativa={style === "ALL"} aoEscolher={() => setStyle("ALL")}>
              Todos os estilos
            </PilulaBeta>
            {derivedStyles.map((s) => (
              <PilulaBeta key={s} id={s} ativa={style === s} aoEscolher={() => setStyle(s)}>
                {s}
              </PilulaBeta>
            ))}
          </ScrollRow>
        </div>
      )}

      <div className="mt-3 mb-4">
        <BuscaBeta valor={search} aoMudar={setSearch} placeholder="Buscar artista ou música..." />
      </div>

      {loadingRows ? (
        <CarregandoBeta texto="Carregando chart..." />
      ) : visiveis.length === 0 ? (
        <VazioBeta texto="Nenhum resultado encontrado." />
      ) : (
        <>
          {/* Rótulo do valor uma vez só, alinhado à coluna de valores (antes do ⋯ de 40 px). */}
          <div className="mb-1 pr-[3.25rem] text-right text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
            {visiveis.some(({ linha }) => linha.valTotal && linha.valTotal !== "0")
              ? `${rotuloValor} · Total`
              : rotuloValor}
          </div>
          <div className="space-y-1.5">
            {visiveis.map(({ linha, track }, i) => (
              <LinhaChartBeta
                key={i}
                linha={linha}
                track={track}
                tocando={!!track?.id && currentTrack?.id === track.id}
                ativa={isAlbum ? true : undefined}
                buscando={!isAlbum && !tracks}
                aoTocar={() => {
                  if (isAlbum) void abrirAlbum(linha);
                  else if (track) playSong(track, fila);
                }}
                aoMenu={() => aoMenu(linha, track, date ?? "", { datas: dates })}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
