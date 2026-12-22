import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Music } from "lucide-react";
import { SmartImg } from "@/components/SmartImg";
import { getMonthlyArtists, getMonthlyDates, getMonthlyStats, getMonthlyYears, type ChartRow } from "@/lib/charts";
import { degradeDe } from "@/lib/inicio/degrades";
import { FileiraPilulas } from "./FileiraPilulas";

const SEM_RETRY = { retry: false, refetchOnWindowFocus: false } as const;

function Carregando({ texto }: { texto: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-8 text-sm text-texto-secundario">
      <Loader2 aria-hidden="true" className="size-4 shrink-0 animate-spin" /> {texto}
    </div>
  );
}

/**
 * Charts › Artistas do mês (Spotify, Apple Music, YouTube): ano → mês → artista → números do mês. Mesmas chamadas e
 * mesmos campos da visão de hoje (`ChartsMonthlyView`); o seletor "Selecionar artista" vira a lista de artistas
 * do protótipo. Chamado com `key` da plataforma: trocar de aba recomeça limpo.
 */
export function ArtistasDoMes({ platform, cor }: { platform: string; cor: string }) {
  const [ano, setAno] = useState<string | null>(null);
  const [mes, setMes] = useState<string | null>(null);
  const [artista, setArtista] = useState("");
  const anos = useQuery({ queryKey: ["charts-beta", "anos"], queryFn: getMonthlyYears, ...SEM_RETRY });
  const meses = useQuery({ queryKey: ["charts-beta", "meses", ano], queryFn: () => getMonthlyDates(ano!), enabled: !!ano, ...SEM_RETRY });
  const artistas = useQuery({ queryKey: ["charts-beta", "artistas", platform, mes, ano], queryFn: () => getMonthlyArtists(platform, mes!, ano!), enabled: !!ano && !!mes, ...SEM_RETRY });
  const stats = useQuery({
    queryKey: ["charts-beta", "stats", platform, mes, ano, artista],
    queryFn: async () => {
      const d = await getMonthlyStats(platform, mes!, ano!, artista);
      return Array.isArray(d) && d[0] ? d[0] : null;
    },
    enabled: !!ano && !!mes && !!artista,
    ...SEM_RETRY,
  });

  if (anos.isPending) return <Carregando texto="Carregando..." />;
  const listaAnos = Array.isArray(anos.data) ? anos.data : [];
  if (!listaAnos.length) return <p className="px-6 py-10 text-center text-sm italic text-texto-secundario">Nenhum dado mensal encontrado.</p>;
  const listaMeses = Array.isArray(meses.data) ? meses.data : [];
  const listaArtistas = Array.isArray(artistas.data) ? artistas.data : [];

  return (
    <div className="space-y-3 pb-6">
      <FileiraPilulas
        rotulo="Ano"
        grupo="charts-ano"
        itens={listaAnos.map((a) => ({ id: a, rotulo: a }))}
        selecionado={ano ?? undefined}
        invPrimeira="CH-am-1"
        onEscolher={(a) => {
          setAno(a);
          setMes(null);
          setArtista("");
        }}
      />
      {ano && (meses.isPending ? (
        <Carregando texto="Carregando meses..." />
      ) : listaMeses.length > 0 ? (
        <FileiraPilulas
          rotulo="Mês"
          grupo="charts-mes"
          itens={listaMeses.map((m) => ({ id: m, rotulo: m }))}
          selecionado={mes ?? undefined}
          invPrimeira="CH-am-2"
          onEscolher={(m) => {
            setMes(m);
            setArtista("");
          }}
        />
      ) : null)}
      {mes && (artistas.isPending ? (
        <Carregando texto="Carregando artistas..." />
      ) : listaArtistas.length > 0 ? (
        <section aria-label="Selecionar artista">
          <h3 className="mx-4 mb-1 text-[11px] font-extrabold uppercase tracking-wider text-texto-secundario">Selecionar artista</h3>
          {listaArtistas.map((a, i) => (
            <button
              key={a}
              type="button"
              aria-pressed={a === artista}
              data-inv={i === 0 ? "CH-am-3" : undefined}
              onClick={() => setArtista(a)}
              className={`flex min-h-[56px] w-full min-w-0 items-center gap-3 px-4 py-2 text-left hover:bg-superficie-1 ${a === artista ? "bg-superficie-1" : ""}`}
            >
              <span className="w-[26px] shrink-0 text-center text-[17px] font-black tabular-nums">{i + 1}</span>
              <span className="size-10 shrink-0 rounded-full" style={{ background: degradeDe(a) }} />
              <b className="min-w-0 flex-1 break-words font-bold [overflow-wrap:anywhere]">{a}</b>
            </button>
          ))}
        </section>
      ) : null)}
      {artista && (stats.isPending ? <Carregando texto="Carregando perfil..." /> : stats.data && ano && mes ? (
        <PerfilDoMes platform={platform} artista={artista} data={stats.data} mes={mes} ano={ano} cor={cor} />
      ) : null)}
    </div>
  );
}

function PerfilDoMes({ platform, artista, data, mes, ano, cor }: { platform: string; artista: string; data: ChartRow; mes: string; ano: string; cor: string }) {
  const capa = data.capaArtista || data.capa;
  const ouvintes = data.totalOuvintes || data.ov;
  const rank = data.rank && data.rank !== "-" ? data.rank : null;
  const musicas: ChartRow[] = data.musicas || data.m || [];
  const bio = data.sobre || data.bio;
  const yt = platform.includes("YOUTUBE");
  return (
    <div data-inv="CH-am-4" className="mx-4 overflow-hidden rounded-[18px] bg-superficie-1">
      <div className="relative h-48 bg-superficie-2">
        <SmartImg src={capa || null} size={600} alt="" className="absolute inset-0 size-full object-cover" fallback={<span className="absolute inset-0" style={{ background: degradeDe(artista) }} />} />
        <div className="absolute inset-0 bg-gradient-to-t from-veu-85 via-veu-25 to-transparent" />
        <div className="absolute inset-x-4 bottom-3">
          <h2 className="font-['Fjalla_One'] text-2xl uppercase tracking-tight text-texto-sobre-midia">{artista}</h2>
          {ouvintes && <div className={`text-sm font-semibold ${cor}`}>{ouvintes} {yt ? "visualizações mensais" : "ouvintes mensais"}</div>}
          {rank && (
            <span data-inv="CH-am-5" className="mt-1.5 inline-block rounded-full bg-superficie-3 px-2.5 py-1 text-[11px] font-bold text-texto-principal">
              #{rank} em {mes} {ano}
            </span>
          )}
        </div>
      </div>
      <div className="grid gap-5 p-4">
        {musicas.length > 0 && (
          <div data-inv="CH-am-6">
            <h3 className="mb-2 text-sm font-bold uppercase tracking-wider text-texto-secundario">{yt ? "Vídeos populares" : "Populares"}</h3>
            <div className="space-y-2">
              {musicas.slice(0, 5).map((s, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="w-4 shrink-0 text-right text-xs text-texto-secundario">{i + 1}</span>
                  <span className="block size-10 shrink-0 overflow-hidden rounded-md bg-superficie-2">
                    <SmartImg src={s.capaMusica || s.c || null} size={100} alt="" className="size-full object-cover" fallback={<span className="grid size-full place-items-center text-texto-secundario"><Music aria-hidden="true" className="size-4" /></span>} />
                  </span>
                  <span className="min-w-0 flex-1 break-words text-sm font-medium leading-snug [overflow-wrap:anywhere]">{s.titulo || s.t}</span>
                  <span className={`shrink-0 text-xs font-bold ${cor}`}>{s.streams || s.s}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        {bio && (
          <div data-inv="CH-am-7">
            <h3 className="mb-2 text-sm font-bold uppercase tracking-wider text-texto-secundario">Sobre</h3>
            <div className="rounded-xl bg-superficie-2 p-3 text-sm leading-relaxed text-texto-secundario">{bio}</div>
          </div>
        )}
      </div>
    </div>
  );
}
