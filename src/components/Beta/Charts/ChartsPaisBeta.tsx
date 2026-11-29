import { useEffect, useMemo, useState } from "react";
import { getChartData, getChartFilters, type ChartRow } from "@/lib/charts";
import { camposDaLinha, embaralhar, filaTocavel, type LinhaChart } from "@/lib/beta/charts";
import { ScrollRow } from "@/components/ScrollRow";
import { useEmpirePlayer } from "@/components/EmpirePlay/PlayerContext";
import type { PlayableTrack } from "@/components/EmpirePlay/MusicPlayer";
import { CabecalhoChart } from "./CabecalhoChart";
import { LinhaChartBeta } from "./LinhaChartBeta";
import {
  BuscaBeta,
  CarregandoBeta,
  PilulaBeta,
  VazioBeta,
  useTracksDasLinhas,
  type ContextoMenuLinha,
} from "./ChartsListaBeta";

/** Por país / Paradas no Beta: mesmo dado e filtros de `ChartsCountryView` (src/routes/charts.tsx). */
export function ChartsPaisBeta({
  tab,
  ordenarPor,
  categoriaId,
  nome,
  aoMenu,
  buscaInicial,
  aoUsarBuscaInicial,
}: {
  tab: string;
  ordenarPor?: "ordem";
  categoriaId: string;
  nome: string;
  aoMenu: (l: LinhaChart, track: PlayableTrack | null, data: string, contexto: ContextoMenuLinha) => void;
  /** Busca inicial (do `q` da URL); some depois de usada (`aoUsarBuscaInicial`). */
  buscaInicial?: string;
  aoUsarBuscaInicial?: () => void;
}) {
  const { currentTrack, playSong } = useEmpirePlayer();
  const [dates, setDates] = useState<string[]>([]);
  const [date, setDate] = useState<string | null>(null);
  const [rows, setRows] = useState<ChartRow[] | null>(null);
  const [country, setCountry] = useState("");
  // Busca vinda do link do Compartilhar (`q`): usada só na carga inicial.
  const [search, setSearch] = useState(buscaInicial ?? "");
  const [loadingFilters, setLoadingFilters] = useState(true);
  const [loadingRows, setLoadingRows] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoadingFilters(true);
    setDate(null);
    setCountry("");
    setSearch(buscaInicial ?? "");
    // Avisa quem guarda a busca para não reaplicar. Seguro no StrictMode: a 2ª
    // execução do efeito ainda vê a mesma `buscaInicial` e repõe o mesmo valor.
    if (buscaInicial) aoUsarBuscaInicial?.();
    setRows(null);
    getChartFilters(tab)
      .then((f) => {
        if (!alive) return;
        setDates(f.dates || []);
        setDate((f.dates || [])[0] || null);
      })
      .catch(() => alive && setDates([]))
      .finally(() => alive && setLoadingFilters(false));
    return () => {
      alive = false;
    };
  }, [tab]);

  useEffect(() => {
    if (!date) return;
    let alive = true;
    setLoadingRows(true);
    getChartData(tab, date)
      .then((r) => alive && setRows(Array.isArray(r) ? r : []))
      .catch(() => alive && setRows([]))
      .finally(() => alive && setLoadingRows(false));
    return () => {
      alive = false;
    };
  }, [tab, date]);

  const countries = useMemo(() => {
    if (!rows) return [];
    const names = Array.from(new Set(rows.map((r) => r.pais).filter(Boolean))) as string[];
    if (ordenarPor !== "ordem") return names.sort();
    const ord = new Map<string, number>();
    for (const r of rows) {
      const n = Number(r.ordem);
      if (r.pais && !ord.has(r.pais)) ord.set(r.pais, Number.isFinite(n) ? n : 9999);
    }
    return names.sort((a, b) => ord.get(a)! - ord.get(b)! || a.localeCompare(b));
  }, [rows, ordenarPor]);

  // Modo paradas: sempre uma parada selecionada (a primeira por ordem).
  useEffect(() => {
    if (ordenarPor === "ordem" && countries.length && !countries.includes(country)) setCountry(countries[0]);
  }, [ordenarPor, countries, country]);

  const paradaDesc = useMemo(() => {
    if (ordenarPor !== "ordem" || !rows) return "";
    return rows.find((r) => r.pais === country && r.desc)?.desc || "";
  }, [ordenarPor, rows, country]);

  // Só as linhas do país/parada escolhido (todas em "Todos os países"):
  // é o que aparece e o que se cruza com o catálogo (troca de país cruza de
  // novo; o cache de tocaveis.ts evita repetir títulos).
  const doPais = useMemo(() => {
    if (!rows) return null;
    // Paradas: até o efeito acima escolher a 1ª parada, não cruza a semana inteira.
    if (ordenarPor === "ordem" && countries.length > 0 && !countries.includes(country)) return null;
    return country ? rows.filter((r) => r.pais === country) : rows;
  }, [rows, country, countries, ordenarPor]);
  // Mesmos campos que ChartsCountryView mostra hoje (r.pos, r.capa, r.tit, r.art, r.val).
  const linhas = useMemo(
    () =>
      doPais
        ? doPais.map((r): LinhaChart => {
            const n = Number(r.pos);
            return {
              ...camposDaLinha(r, categoriaId),
              pos: Number.isFinite(n) ? n : 0,
              posTexto: String(r.pos || "-"),
              capa: r.capa || undefined,
              titulo: String(r.tit || "—"),
              artista: String(r.art || ""),
              valor: String(r.val || "0"),
              valTotal: "",
            };
          })
        : null,
    [doPais, categoriaId],
  );
  const tracks = useTracksDasLinhas(linhas);

  // Mesma busca de ChartsCountryView, guardando o índice para achar a track.
  const visiveis = useMemo(() => {
    if (!doPais || !linhas) return [];
    let list = doPais.map((r, i) => ({ r, i }));
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        ({ r }) =>
          (r.tit || "").toLowerCase().includes(q) ||
          (r.art || "").toLowerCase().includes(q) ||
          (r.pais || "").toLowerCase().includes(q),
      );
    }
    return list.map(({ r, i }) => ({ pais: r.pais || "", linha: linhas[i], track: tracks?.[i] ?? null }));
  }, [doPais, linhas, tracks, search]);

  // Vazia (Tocar/Aleatório desligados) enquanto carrega ou cruza: nunca a fila anterior.
  const fila = useMemo(
    () => (loadingRows || !tracks ? [] : filaTocavel(visiveis.map((v) => v.track))),
    [visiveis, loadingRows, tracks],
  );

  // Capa da posição 1 do que está escolhido (país/parada), sem depender da busca.
  const capa = useMemo(() => (linhas?.find((l) => l.pos === 1) ?? linhas?.[0])?.capa, [linhas]);

  // Cartão com o nome da parada / do país; sem movimento semanal (a lista não mostra).
  const contextoMenu = (pais: string): ContextoMenuLinha => ({
    datas: dates,
    nomeChart: pais ? (ordenarPor === "ordem" ? pais : `${nome} · ${pais}`) : nome,
    semMovimento: true,
  });

  if (loadingFilters) return <CarregandoBeta />;
  if (!dates.length) return <VazioBeta texto={`Nenhuma data encontrada pra "${tab}".`} />;

  return (
    <div className="p-4">
      <CabecalhoChart
        capa={capa}
        nome={country || nome}
        podeTocar={fila.length > 0}
        aoTocar={() => fila.length > 0 && playSong(fila[0], fila)}
        aoAleatorio={() => {
          const f = embaralhar(fila);
          if (f.length > 0) playSong(f[0], f);
        }}
      />

      <ScrollRow rotulo="Semana" selecionado={date ?? undefined}>
        {dates.map((d) => (
          <PilulaBeta key={d} id={d} ativa={d === date} aoEscolher={() => setDate(d)}>
            {d}
          </PilulaBeta>
        ))}
      </ScrollRow>

      <div className="flex flex-col sm:flex-row gap-2 mt-3 mb-4">
        <div className="flex-1 min-w-0">
          <BuscaBeta
            valor={search}
            aoMudar={setSearch}
            placeholder={ordenarPor === "ordem" ? "Artista ou música..." : "País, artista ou música..."}
          />
        </div>
        {ordenarPor !== "ordem" && (
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            aria-label="País"
            className="h-10 px-3 rounded-full bg-muted/60 border border-border/60 text-sm font-semibold outline-none focus:ring-1 focus:ring-primary shrink-0"
          >
            <option value="">Todos os países</option>
            {countries.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        )}
      </div>

      {ordenarPor === "ordem" && (
        <div className="mb-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1.5">Parada</div>
          <ScrollRow rotulo="Parada" selecionado={country || undefined}>
            {countries.map((c) => (
              <PilulaBeta key={c} id={c} ativa={c === country} aoEscolher={() => setCountry(c)}>
                {c}
              </PilulaBeta>
            ))}
          </ScrollRow>
          {paradaDesc && <p className="mt-2 text-xs text-muted-foreground">{paradaDesc}</p>}
        </div>
      )}

      {/* Sem `doPais` a semana ainda não chegou (ou a 1ª parada não foi escolhida): carregando, não "Nenhum resultado". */}
      {loadingRows || !doPais ? (
        <CarregandoBeta texto="Carregando chart..." />
      ) : visiveis.length === 0 ? (
        <VazioBeta texto="Nenhum resultado encontrado." />
      ) : (
        <div className="space-y-1.5">
          {visiveis.map(({ pais, linha, track }, i) => (
            <LinhaChartBeta
              key={i}
              linha={linha}
              rotuloValor={pais}
              track={track}
              tocando={!!track?.id && currentTrack?.id === track.id}
              buscando={!tracks}
              semMovimento
              aoTocar={() => track && playSong(track, fila)}
              aoMenu={() => aoMenu(linha, track, date ?? "", contextoMenu(pais))}
            />
          ))}
        </div>
      )}
    </div>
  );
}
