import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Check, ChevronDown, ListMusic, Loader2, MessageSquare, Music, Play, RotateCw, Search, Shuffle, X, Heart, Share2 } from "lucide-react";
import { ActionSheet, type AcaoMenu } from "@/components/ActionSheet";
import { FolhaCompartilhar } from "@/components/Compartilhar/FolhaCompartilhar";
import { AddToPlaylistSheet } from "@/components/AddToPlaylistSheet";
import { SmartImg } from "@/components/SmartImg";
import { type PlayableTrack } from "@/components/EmpirePlay/MusicPlayer";
import { toPlayableTrack, toPlaylistTrack } from "@/components/EmpirePlay/mappers";
import { useEmpirePlayer } from "@/components/EmpirePlay/PlayerContext";
import { api, driveRawImg, type PlaylistTrack } from "@/lib/api";
import { getChartData, getChartFilters, type ChartRow } from "@/lib/charts";
import { type CategoriaChart } from "@/lib/charts/abas";
import { acharNoCatalogo, indexarCatalogoDoApp, type ItemCatalogo } from "@/lib/charts/catalogo";
import type { DadosCartao } from "@/lib/compartilhar/cartao";
import { filaTocavel } from "@/lib/charts/fila";
import {
  CATEGORIAS_BETA, estilosDe, filtrarGlobal, filtrarPais, linhaDoChart, linhaDoPais, paisesDe, rotuloUnidade,
} from "@/lib/charts/leituras";
import { itensMenuLinhaChart } from "@/lib/charts/menu";
import { degradeDe } from "@/lib/inicio/degrades";
import { useTelegramUser } from "@/lib/telegram";
import { ArtistasDoMes } from "./ArtistasDoMes";
import { FileiraPilulas } from "./FileiraPilulas";
import { LinhaChart } from "./LinhaChart";

type Visao = "global" | "pais" | "mes";
const SEM_RETRY = { retry: false, refetchOnWindowFocus: false } as const;
const COR_PLATAFORMA: Partial<Record<CategoriaChart, string>> = { spotify: "text-texto-esmeralda-400", apple: "text-texto-rosado-400", youtube: "text-texto-vermelho-500" };
const BTN = "inline-flex h-11 min-w-0 shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-[13.5px] font-extrabold whitespace-nowrap";

/**
 * Chart semanal no formato de playlist (protótipo `chartPlaylist()`): cabeçalho com o nome completo do chart,
 * Tocar · Aleatório, visões Global | Por país | Artistas do mês (Spotify, Apple Music e YouTube), seletores de
 * semana/estilo e busca (mesmas opções de hoje), linhas com ⋯. Mesmos dados e mesmas chamadas de `charts.tsx`.
 * Chamado com `key={aba}`: trocar de aba recomeça limpo (1ª data, todos os estilos, busca vazia, visão Global).
 */
export function ChartPlaylist({ aba }: { aba: CategoriaChart }) {
  const cat = CATEGORIAS_BETA[aba];
  const [visao, setVisao] = useState<Visao>("global");
  const temVisao = !!cat.countryTab || !!cat.monthlyPlatform;
  const pilulas = temVisao ? (
    <div data-inv="CH-gl-13" className="mb-2.5">
      <FileiraPilulas
        rotulo="Visão do chart"
        grupo="charts-visao"
        itens={[{ id: "global", rotulo: "Global" }, { id: "pais", rotulo: "Por país" }, { id: "mes", rotulo: "Artistas do mês" }]}
        selecionado={visao}
        onEscolher={(v) => setVisao(v as Visao)}
      />
    </div>
  ) : null;

  if (visao === "mes" && cat.monthlyPlatform) {
    return (
      <div>
        <Cabecalho cat={cat} capa={null} />
        {pilulas}
        <ArtistasDoMes key={cat.monthlyPlatform} platform={cat.monthlyPlatform} cor={COR_PLATAFORMA[aba] ?? "text-destaque"} />
      </div>
    );
  }
  const tabFonte = visao === "pais" && cat.countryTab ? cat.countryTab : cat.tab;
  return <ListaChart key={tabFonte} cat={cat} tabFonte={tabFonte} porPais={visao === "pais" || !!cat.paradas} pilulas={pilulas} />;
}

function Cabecalho({ cat, capa }: { cat: (typeof CATEGORIAS_BETA)[CategoriaChart]; capa: string | null }) {
  return (
    <div className="flex items-end gap-3.5 px-4 pb-1.5 pt-3.5">
      <span className="block size-[104px] shrink-0 overflow-hidden rounded-[18px]" style={{ background: degradeDe(cat.nome) }}>
        <SmartImg src={capa} size={300} alt="" className="size-full object-cover" fallback={<span className="block size-full" />} />
      </span>
      <div className="min-w-0">
        <span className="text-[11.5px] font-extrabold uppercase tracking-[0.06em] text-texto-secundario">Chart</span>
        <h2 data-inv="CH-ge-2" className="mb-1 mt-0.5 break-words font-['Fjalla_One'] text-[26px] leading-[1.05]">
          {cat.nome}
        </h2>
        <span className="text-[13px] text-texto-secundario">Atualiza toda quinta</span>
      </div>
    </div>
  );
}

function Mensagem({ children, nome }: { children: React.ReactNode; nome?: string }) {
  return (
    <div data-estado={nome} className="px-6 py-10 text-center text-sm italic text-texto-secundario">
      {children}
    </div>
  );
}

function ListaChart({ cat, tabFonte, porPais, pilulas }: { cat: (typeof CATEGORIAS_BETA)[CategoriaChart]; tabFonte: string; porPais: boolean; pilulas: React.ReactNode }) {
  const navigate = useNavigate();
  const { user } = useTelegramUser();
  const { currentTrack, playSong } = useEmpirePlayer();
  const ehAlbum = cat.id === "albums";
  const [dataEscolhida, setDataEscolhida] = useState<string | null>(null);
  const [estilo, setEstilo] = useState("ALL");
  const [pais, setPais] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [folha, setFolha] = useState<"data" | "estilo" | null>(null);
  const [menu, setMenu] = useState<{ tit: string; art: string; st: string; pos: string } | null>(null);
  const [cartao, setCartao] = useState<{ dados: DadosCartao; link?: string } | null>(null);
  const [paraPlaylist, setParaPlaylist] = useState<PlaylistTrack | null>(null);

  const filtros = useQuery({ queryKey: ["charts-beta", "filtros", tabFonte], queryFn: () => getChartFilters(tabFonte), ...SEM_RETRY });
  const datas = filtros.data?.dates ?? [];
  const data = dataEscolhida && datas.includes(dataEscolhida) ? dataEscolhida : (datas[0] ?? null);
  const dados = useQuery({ queryKey: ["charts-beta", "dados", tabFonte, data], queryFn: () => getChartData(tabFonte, data!), enabled: !!data, ...SEM_RETRY });
  const rows: ChartRow[] = Array.isArray(dados.data) ? dados.data : [];

  // Catálogo (só para tocar/abrir): um pedido, 5 min de cache; álbuns usam a lista de álbuns.
  const catalogo = useQuery({
    queryKey: ["charts-beta", "catalogo", ehAlbum ? "albuns" : "musicas"],
    queryFn: async () => {
      const r = await fetch(ehAlbum ? "/api/empire-play/albuns" : "/api/empire-play/musicas").then((x) => x.json()).catch(() => null);
      return (r?.success && Array.isArray(r.data) ? r.data : []) as ItemCatalogo[];
    },
    staleTime: 5 * 60_000,
    ...SEM_RETRY,
  });
  const indice = useMemo(() => indexarCatalogoDoApp(catalogo.data ?? []), [catalogo.data]);

  const paises = useMemo(() => (porPais ? paisesDe(rows, !!cat.paradas) : []), [porPais, rows, cat.paradas]);
  const paisAtual = cat.paradas ? (pais && paises.includes(pais) ? pais : (paises[0] ?? "")) : (pais ?? "");
  const estilos = useMemo(() => estilosDe(filtros.data?.styles ?? [], rows, !!cat.hasStyle), [filtros.data, rows, cat.hasStyle]);

  const visiveis: ChartRow[] = porPais ? filtrarPais(rows, paisAtual, busca) : filtrarGlobal(rows, { hasStyle: cat.hasStyle, estilo, busca });
  const linhas = visiveis.map((r) => (porPais ? linhaDoPais(r) : linhaDoChart(r, cat.id)));

  const achar = (l: { tit: string; art: string }): PlayableTrack | null => {
    if (ehAlbum) return null;
    const it = acharNoCatalogo(indice, l.tit, l.art);
    return it?.audioUrl ? toPlayableTrack(it) : null;
  };
  const { fila, semAudio } = useMemo(() => filaTocavel(linhas, achar), [linhas.map((l) => l.tit).join("|"), indice]); // eslint-disable-line react-hooks/exhaustive-deps

  const tocar = (aleatorio: boolean) => {
    if (!fila.length) return;
    const ordem = aleatorio ? [...fila].sort(() => Math.random() - 0.5) : fila;
    playSong(ordem[0], ordem);
  };
  const aoTocarLinha = (i: number) => {
    const l = linhas[i];
    if (ehAlbum) {
      const alb = acharNoCatalogo(indice, l.tit, l.art);
      const id = alb?.id as string | undefined;
      if (!id) return void toast("Álbum não encontrado no catálogo");
      return void navigate({ to: "/empire-play/album/$id", params: { id } });
    }
    const t = achar(l);
    if (!t) return void toast("Sem áudio no catálogo");
    playSong(t, fila);
  };

  const tgId = (typeof window !== "undefined" ? localStorage.getItem("empire_tg_id") : null) || user?.id || "";
  const salvar = async (t: PlayableTrack) => {
    const pt = toPlaylistTrack(t);
    try {
      const salvos = await api.listarSalvos(tgId);
      if (salvos.some((s) => s.drive_url === pt.drive_url)) {
        await api.removerSalvo(tgId, pt.drive_url);
        toast("Removido de Suas Curtidas");
      } else {
        await api.salvarFaixa(tgId, pt);
        toast("Salvo em Suas Curtidas");
      }
    } catch {
      toast("Não foi possível salvar agora");
    }
  };

  const acoesDe = (m: { tit: string; art: string; st?: string; pos?: string }): AcaoMenu[] => {
    const menu = m;
    const item = acharNoCatalogo(indice, menu.tit, menu.art);
    const t = achar(menu);
    const forumId = item?.id as string | undefined;
    const ids = itensMenuLinhaChart({ temForum: !!forumId, ehAlbum, temAudio: !!t, temCompartilhar: true });
    const linha = linhas.find((x) => x.tit === m.tit && x.art === m.art) as { capa?: string } | undefined;
    const mapa: Record<string, AcaoMenu> = {
      compartilhar: {
        id: "compartilhar", rotulo: "Compartilhar", icone: Share2,
        aoEscolher: () => setCartao({ dados: { titulo: m.tit, artista: m.art, capaUrl: linha?.capa ? (driveRawImg(linha.capa) ?? linha.capa) : null, pos: Number(m.pos) || undefined, st: m.st, chartNome: cat.nome, dataChart: data ?? undefined }, link: forumId ? `/empire-play/forum?tab=${ehAlbum ? "albuns" : "musicas"}&id=${forumId}` : undefined }),
      },
      playlist: { id: "playlist", rotulo: "Adicionar à playlist", icone: ListMusic, aoEscolher: () => t && setParaPlaylist(toPlaylistTrack(t)) },
      salvar: { id: "salvar", rotulo: "Salvar", icone: Heart, aoEscolher: () => t && void salvar(t) },
      forum: {
        id: "forum", rotulo: "Abrir no Fórum", icone: MessageSquare, navega: true,
        aoEscolher: () => void navigate({ to: "/empire-play/forum", search: { tab: ehAlbum ? "albuns" : "musicas", id: forumId } as never }),
      },
    };
    return ids.map((i) => mapa[i]).filter(Boolean);
  };

  const capa = linhas[0]?.capa || null;
  const buscaPlaceholder = porPais ? (cat.paradas ? "Artista ou música..." : "País, artista ou música...") : "Buscar artista ou música...";
  const unidade = rotuloUnidade(cat);

  const invData = cat.paradas ? "CH-pa-1" : porPais ? "CH-pp-1" : "CH-gl-1";
  const invBusca = cat.paradas ? "CH-pa-2" : porPais ? "CH-pp-2" : "CH-gl-2";
  const invLinha = cat.paradas ? "CH-pa-5" : porPais ? "CH-pp-4" : null;

  let corpo: React.ReactNode;
  if (filtros.isPending) corpo = <Mensagem nome="carregando"><Loader2 aria-hidden="true" className="mr-2 inline size-4 animate-spin" />Carregando...</Mensagem>;
  else if (filtros.isError) corpo = <ErroComTentar onTentar={() => void filtros.refetch()} />;
  else if (!datas.length) corpo = <Mensagem nome="sem-datas">Nenhuma data encontrada pra "{cat.nome}".</Mensagem>;
  else if (dados.isPending) corpo = <Mensagem nome="carregando-chart"><Loader2 aria-hidden="true" className="mr-2 inline size-4 animate-spin" />Carregando chart...</Mensagem>;
  else if (dados.isError) corpo = <ErroComTentar onTentar={() => void dados.refetch()} />;
  else if (!linhas.length) corpo = <Mensagem nome="vazio">Nenhum resultado encontrado.</Mensagem>;
  else {
    corpo = (
      <div data-lista-chart>
        {linhas.map((l, i) => {
          const t = achar(l);
          return (
            <LinhaChart
              key={`${l.pos}:${l.tit}:${"pais" in l ? l.pais : ""}:${i}`}
              d={{ ...l, unidade: porPais ? undefined : unidade }}
              primeira={i === 0}
              invLinha={invLinha ?? undefined}
              mostrarMovimento={!porPais}
              tocando={!!t && !!currentTrack && currentTrack.id === t.id}
              semAudio={!ehAlbum && semAudio.has(i)}
              onToque={() => aoTocarLinha(i)}
              onMenu={() => {
                if (!acoesDe(l).length) return void toast("Nenhuma ação para esta linha agora");
                setMenu({ tit: l.tit, art: l.art, st: l.st, pos: l.pos });
              }}
            />
          );
        })}
      </div>
    );
  }

  const paradaDesc = cat.paradas ? (rows.find((r) => r.pais === paisAtual && r.desc)?.desc ?? "") : "";
  const chipsPais = porPais && paises.length > 0 && (
    <div data-inv={cat.paradas ? "CH-pa-3" : "CH-pp-3"} className="mb-2.5">
      {cat.paradas && <div className="mx-4 mb-1 text-[10px] font-bold uppercase tracking-wider text-texto-secundario">Parada</div>}
      <FileiraPilulas
        rotulo={cat.paradas ? "Paradas" : "Países"}
        grupo="charts-pais"
        itens={[...(cat.paradas ? [] : [{ id: "", rotulo: "Todos os países" }]), ...paises.map((p) => ({ id: p, rotulo: p }))]}
        selecionado={paisAtual}
        onEscolher={setPais}
      />
      {paradaDesc && <p data-inv="CH-pa-4" className="mx-4 mt-1 text-xs text-texto-secundario">{paradaDesc}</p>}
    </div>
  );

  const mostrarControles = !filtros.isPending && !filtros.isError && datas.length > 0;

  return (
    <div className="pb-6" data-lista={tabFonte}>
      <Cabecalho cat={cat} capa={capa} />
      <div className="grid grid-cols-2 gap-2 px-4 pb-2.5 pt-2">
        <button type="button" onClick={() => tocar(false)} disabled={!fila.length} className={`${BTN} bg-[#047857] text-texto-sobre-midia disabled:pointer-events-none disabled:opacity-40`}>
          <Play aria-hidden="true" className="size-4 shrink-0 fill-current" />
          <span className="truncate">Tocar</span>
        </button>
        <button type="button" onClick={() => tocar(true)} disabled={!fila.length} className={`${BTN} bg-superficie-2 disabled:pointer-events-none disabled:opacity-40`}>
          <Shuffle aria-hidden="true" className="size-4 shrink-0" />
          <span className="truncate">Aleatório</span>
        </button>
      </div>
      {pilulas}
      {chipsPais}
      {mostrarControles && (
        <div className="px-4 pb-1 pt-1">
          <div className="mb-2 flex items-center gap-2">
          <button type="button" data-inv={invData} onClick={() => setFolha("data")} className={`${BTN} h-11 bg-superficie-2 text-[12.5px]`}>
            <span className="truncate">{data ?? "Semana"}</span>
            <ChevronDown aria-hidden="true" className="size-4 shrink-0" />
          </button>
          {cat.hasStyle && estilos.length > 0 && !porPais && (
            <button type="button" data-inv="CH-gl-11" onClick={() => setFolha("estilo")} className={`${BTN} h-11 bg-superficie-2 text-[12.5px]`}>
              <span className="truncate">{estilo === "ALL" ? "Todos os estilos" : estilo}</span>
              <ChevronDown aria-hidden="true" className="size-4 shrink-0" />
            </button>
          )}
          </div>
          <label data-inv={invBusca} className="relative flex h-11 w-full min-w-0 items-center rounded-xl bg-superficie-1 pl-3">
            <Search aria-hidden="true" className="size-[18px] shrink-0 text-texto-secundario" />
            <input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder={buscaPlaceholder}
              aria-label="Buscar neste chart"
              className="h-full min-w-0 flex-1 bg-transparent px-2 pr-9 text-sm outline-none placeholder:text-texto-secundario"
            />
            {busca && (
              <button type="button" aria-label="Limpar busca" onClick={() => setBusca("")} className="absolute right-0 grid size-11 place-items-center text-texto-secundario">
                <X aria-hidden="true" className="size-4" />
              </button>
            )}
          </label>
        </div>
      )}
      {corpo}

      <ActionSheet
        aberto={folha === "data"}
        titulo="Semana"
        acoes={datas.map((d) => ({ id: d, rotulo: d, icone: d === data ? Check : undefined, aoEscolher: () => setDataEscolhida(d) }))}
        aoFechar={() => setFolha(null)}
      />
      <ActionSheet
        aberto={folha === "estilo"}
        titulo="Estilo"
        acoes={[{ id: "ALL", rotulo: "Todos os estilos", icone: estilo === "ALL" ? Check : undefined, aoEscolher: () => setEstilo("ALL") }, ...estilos.map((s) => ({ id: s, rotulo: s, icone: s === estilo ? Check : undefined, aoEscolher: () => setEstilo(s) }))]}
        aoFechar={() => setFolha(null)}
      />
      <ActionSheet aberto={!!menu} titulo={menu?.tit ?? ""} acoes={menu ? acoesDe(menu) : []} aoFechar={() => setMenu(null)} />
      <FolhaCompartilhar dados={cartao?.dados ?? null} link={cartao?.link} aoFechar={() => setCartao(null)} />
      <AddToPlaylistSheet track={paraPlaylist} onClose={() => setParaPlaylist(null)} />
    </div>
  );
}

function ErroComTentar({ onTentar }: { onTentar: () => void }) {
  return (
    <div data-estado="erro" className="flex flex-col items-center gap-3 px-6 py-10 text-center">
      <p className="text-sm font-bold text-texto-secundario">Não foi possível carregar o chart.</p>
      <button type="button" onClick={onTentar} className={`${BTN} min-h-11 bg-superficie-2`}>
        <RotateCw aria-hidden="true" className="size-4 shrink-0" />
        <span className="truncate">Tentar novamente</span>
      </button>
    </div>
  );
}
