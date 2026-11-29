import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Music, Flame, Youtube, Disc3, DollarSign, Search, X, ChevronLeft, Loader2, Radio, Globe,
} from "lucide-react";
import {
  getChartFilters, getChartData,
  getMonthlyYears, getMonthlyDates, getMonthlyArtists, getMonthlyStats, getRealTime, getRealTimePaises,
  type ChartRow, type RealTimeData, type RealTimePaisesData,
} from "@/lib/charts";
import { resolveImg } from "@/lib/api";
import { useDragScroll } from "@/hooks/useDragScroll";
import { useBeta } from "@/hooks/useBeta";
import { CronometroSemana } from "@/components/Beta/CronometroSemana";
import { StickyScrollArrowLeft, StickyScrollArrowRight } from "@/components/StickyScrollArrows";
import { ScrollRow } from "@/components/ScrollRow";
import { ChartsListaBeta, PilulaBeta, type ContextoMenuLinha } from "@/components/Beta/Charts/ChartsListaBeta";
import { MenuLinhaChart } from "@/components/Beta/Charts/MenuLinhaChart";
import type { LinhaChart } from "@/lib/beta/charts";
import type { PlayableTrack } from "@/components/EmpirePlay/MusicPlayer";
import { ChartsPaisBeta } from "@/components/Beta/Charts/ChartsPaisBeta";
import { AoVivoBeta } from "@/components/Beta/Charts/AoVivoBeta";

type CategoryId = "hot100" | "paradas" | "spotify" | "apple" | "youtube" | "albums" | "sales";
export type TabId = "live" | CategoryId;

// "Início" removido a pedido do usuário — mantém só os blocos de verdade
// (Ao vivo + categorias de chart).
const VALID_TABS: TabId[] = ["live", "hot100", "paradas", "spotify", "apple", "youtube", "albums", "sales"];

export const Route = createFileRoute("/charts")({
  head: () => ({
    meta: [
      { title: "Empire Charts" },
      { name: "description", content: "Charts oficiais do Empire — Hot 100, Spotify, Apple, YouTube e mais." },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): { tab?: TabId; q?: string } => ({
    tab: VALID_TABS.includes(s.tab as TabId) ? (s.tab as TabId) : undefined,
    // Busca inicial do Beta (link "Copiar link" do Compartilhar); a versão anterior ignora.
    q: typeof s.q === "string" && s.q.trim() ? s.q.slice(0, 200) : undefined,
  }),
  component: ChartsPage,
});

export interface CategoryConfig {
  id: CategoryId;
  label: string;
  tab: string;
  hasStyle?: boolean;
  countryTab?: string;
  paradas?: boolean;
  monthlyPlatform?: string;
  icon: typeof Music;
  color: string;
}

const CATEGORIES: CategoryConfig[] = [
  { id: "hot100", label: "Global 100", tab: "BILLBOARD HOT 100", hasStyle: true, icon: Flame, color: "text-red-400" },
  { id: "paradas", label: "Paradas Oficiais", tab: "PARADAS OFICIAIS", icon: Globe, color: "text-amber-300", paradas: true },
  {
    id: "spotify", label: "Spotify Global", tab: "SPOTIFY", icon: Music, color: "text-emerald-400",
    countryTab: "SPOTIFY COUNTRIES", monthlyPlatform: "SPOTIFY",
  },
  {
    id: "apple", label: "Apple Music", tab: "APPLE MUSIC", icon: Music, color: "text-rose-400",
    countryTab: "APPLE MUSIC COUNTRIES", monthlyPlatform: "APPLE MUSIC",
  },
  {
    id: "youtube", label: "YouTube", tab: "YOUTUBE", icon: Youtube, color: "text-red-500",
    countryTab: "YOUTUBE COUNTRIES", monthlyPlatform: "YOUTUBE",
  },
  { id: "albums", label: "Álbuns", tab: "DADOS ÁLBUNS", hasStyle: true, icon: Disc3, color: "text-amber-400" },
  { id: "sales", label: "Sales", tab: "DIGITAL SALES", icon: DollarSign, color: "text-sky-400" },
];

// Bolhas coloridas desfocadas no fundo — mesma linguagem visual do mockup
// de referência (fundo "Discover"), adaptada pro tema escuro do app: em vez
// de bolhas pastel sólidas numa base clara, usam glows translúcidos numa
// base escura. Puramente decorativo, fixo atrás do conteúdo (pointer-events
// none), então nunca atrapalha scroll/toque.
function ChartsBubbleBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -top-24 -right-16 size-72 rounded-full bg-primary/25 blur-3xl" />
      <div className="absolute top-1/3 -left-20 size-64 rounded-full bg-sky-500/15 blur-3xl" />
      <div className="absolute bottom-0 right-1/4 size-48 rounded-full bg-fuchsia-500/10 blur-3xl" />
    </div>
  );
}

function ChartsPage() {
  const { tab: tabFromUrl, q } = Route.useSearch();
  const [tab, setTab] = useState<TabId>(tabFromUrl || "live");
  // `q` (link do Compartilhar) é lido uma vez: só a primeira lista do Beta
  // usa, depois sai do estado e da URL (não volta em remontagem nem no voltar).
  const [qPendente, setQPendente] = useState(q);
  const navigate = Route.useNavigate();
  useEffect(() => {
    // Seguro com replace: nenhuma camada aberta ao montar.
    if (q !== undefined) navigate({ search: (s) => ({ ...s, q: undefined }), replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao montar
  }, []);
  const category = CATEGORIES.find((c) => c.id === tab) || null;
  const beta = useBeta().estado.versao === "beta";
  // Beta: a aba vai para a URL, para quem sai (ex.: "Abrir no Fórum", álbum)
  // voltar no mesmo chart. `replace` é seguro aqui: toda camada do Beta
  // (folhas, playlist do Ao vivo) é `fixed inset-0` por cima da barra de abas,
  // então não dá para trocar de aba com camada aberta. A versão anterior
  // continua só com o estado.
  const trocarAba = (t: TabId) => {
    setTab(t);
    if (beta) navigate({ search: (s) => ({ ...s, tab: t }), replace: true });
  };

  return (
    <div className="fixed inset-0 top-[calc(4rem+env(safe-area-inset-top))] bottom-[calc(4rem+env(safe-area-inset-bottom))] bg-background text-foreground overflow-hidden flex flex-col">
      <ChartsTabBar active={tab} onChange={beta ? trocarAba : setTab} />
      <div className="relative flex-1 overflow-y-auto overflow-x-hidden">
        <ChartsBubbleBackdrop />
        <div className="relative">
          {beta && <CronometroSemana className="px-4 pt-3" />}
          {tab === "live" ? (
            beta ? <AoVivoBeta /> : <ChartsRealTime />
          ) : category ? (
            <ChartsCategoryView
              category={category}
              buscaInicial={qPendente}
              aoUsarBuscaInicial={() => setQPendente(undefined)}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

// Botão padrão de aba/filtro do Charts — mesmo tratamento visual em todo
// lugar (tab bar do topo e "caixinhas de escolha" de data/estilo/ano/mês):
// cápsula "glass" com borda translúcida em repouso, e quando ativa ganha um
// gradiente primary→accent com glow por baixo — mesma linguagem neon/vidro
// do resto do app, sem depender de nenhuma lib nova.
function chartsPillClass(active: boolean, withIcon = false) {
  return `group relative shrink-0 h-9 px-4 rounded-full text-xs font-bold transition-all duration-200 active:scale-95 ${
    withIcon ? "flex items-center gap-1.5" : ""
  } ${
    active
      ? "text-primary-foreground shadow-[0_4px_18px_-4px_var(--primary)] scale-[1.04]"
      : "text-muted-foreground border border-white/10 bg-white/[0.04] backdrop-blur-md hover:bg-white/[0.08] hover:text-foreground hover:border-white/20"
  }`;
}

// Camada de fundo da pílula ativa — separada do texto/ícone (que fica numa
// camada acima, z-10) pra poder sobrepor um gradiente + brilho sem afetar o
// contraste do conteúdo.
function ChartsPillActiveBg() {
  return (
    <span
      className="absolute inset-0 rounded-full bg-gradient-to-br from-primary via-primary to-fuchsia-500/80"
      aria-hidden="true"
    />
  );
}

function ChartsTabBar({ active, onChange }: { active: TabId; onChange: (t: TabId) => void }) {
  const tabsScroll = useDragScroll<HTMLDivElement>();
  return (
    <div className="relative shrink-0 border-b border-white/10 bg-background/80 backdrop-blur-xl">
      {/* linha de glow sutil no rodapé da barra — mesma paleta primary/fuchsia usada nos blobs de fundo do Charts */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent" />
      <div
        ref={tabsScroll.ref}
        className="h-12 flex items-center gap-2 px-3 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden cursor-grab active:cursor-grabbing select-none"
      >
        <StickyScrollArrowLeft show={tabsScroll.canScrollLeft} onClick={() => tabsScroll.scrollByAmount(-1)} />
        <StickyScrollArrowRight show={tabsScroll.canScrollRight} onClick={() => tabsScroll.scrollByAmount(1)} />
        <button onClick={() => onChange("live")} className={chartsPillClass(active === "live", true)}>
          {active === "live" && <ChartsPillActiveBg />}
          <Radio
            className={`relative z-10 size-3.5 ${active === "live" ? "text-primary-foreground" : "text-red-500"} animate-pulse`}
          />
          <span className="relative z-10">Ao vivo</span>
        </button>
        {CATEGORIES.map((c) => {
          const Icon = c.icon;
          const isActive = active === c.id;
          return (
            <button key={c.id} onClick={() => onChange(c.id)} className={chartsPillClass(isActive, true)}>
              {isActive && <ChartsPillActiveBg />}
              <Icon className={`relative z-10 size-3.5 ${isActive ? "" : c.color}`} />
              <span className="relative z-10">{c.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------- Cover com fallback gracioso (sem placeholder externo) ----------
function CoverImg({ src, alt, className }: { src?: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className={`${className} bg-muted grid place-items-center`}>
        <Music className="size-1/3 text-muted-foreground" />
      </div>
    );
  }
  return (
    <img src={resolveImg(src)} alt={alt} loading="lazy" className={className} referrerPolicy="no-referrer" onError={() => setFailed(true)} />
  );
}

// ---------- Ao vivo (Real Time) ----------
const REALTIME_COLS: { key: keyof RealTimeData; label: string; color: string; bar: string; icon: typeof Music }[] = [
  { key: "spotify", label: "Spotify", color: "text-emerald-400", bar: "bg-emerald-400", icon: Music },
  { key: "apple", label: "Apple Music", color: "text-rose-400", bar: "bg-rose-400", icon: Music },
  { key: "youtube", label: "YouTube", color: "text-red-500", bar: "bg-red-500", icon: Youtube },
];

function parseNum(v: unknown): number {
  const n = Number(String(v ?? "").replace(/[^\d]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

function ChartsRealTime() {
  const [data, setData] = useState<RealTimeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<keyof RealTimeData | null>(null);
  const [view, setView] = useState<"mundo" | "pais">("mundo");
  const [paisesData, setPaisesData] = useState<RealTimePaisesData | null>(null);
  const [pais, setPais] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const load = () => {
      getRealTime()
        .then((d) => alive && setData(d))
        .catch(() => alive && setData({}))
        .finally(() => alive && setLoading(false));
      // Por país só busca quando a visão está aberta (mesmo intervalo de 30 s).
      if (view === "pais") {
        getRealTimePaises()
          .then((d) => alive && setPaisesData(d))
          .catch(() => alive && setPaisesData({}));
      }
    };
    load();
    const id = setInterval(load, 30_000);
    return () => { alive = false; clearInterval(id); };
  }, [view]);

  const backToGrid = () => { setSelected(null); setView("mundo"); setPais(null); };

  if (loading) return <LoadingBlock text="Carregando ao vivo..." />;

  const activeCol = REALTIME_COLS.find((c) => c.key === selected);
  if (activeCol) {
    const rowsPais = paisesData?.[activeCol.key] || [];
    // Países na ordem que a API devolve (peso desc), sem repetir.
    const paises = Array.from(new Set(rowsPais.map((r) => String(r.pais ?? "")).filter(Boolean)));
    const paisAtual = pais && paises.includes(pais) ? pais : paises[0] ?? null;
    const items = view === "pais"
      ? rowsPais.filter((r) => String(r.pais ?? "") === paisAtual)
      : data?.[activeCol.key] || [];
    const maxVal = Math.max(1, ...items.map((it) => parseNum(it.streams || it.semana || it.val || it.s)));
    return (
      <div className="p-4">
        <button
          onClick={backToGrid}
          className="flex items-center gap-1.5 text-sm font-bold text-muted-foreground hover:text-foreground mb-4"
        >
          <ChevronLeft className="size-4" /> Ao vivo
        </button>
        <h1 className={`font-['Fjalla_One'] text-2xl uppercase tracking-tight mb-5 flex items-center gap-2 ${activeCol.color}`}>
          <activeCol.icon className="size-5" /> {activeCol.label}
        </h1>
        <div className="flex items-center gap-1.5 mb-3">
          <ChartsPill active={view === "mundo"} onClick={() => setView("mundo")}>Mundo</ChartsPill>
          <ChartsPill active={view === "pais"} onClick={() => setView("pais")}>Por país</ChartsPill>
        </div>
        {view === "pais" && paises.length > 0 && (
          <div className="mb-4">
            <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-0.5">País</div>
            <PillScroller>
              {paises.map((p) => (
                <button
                  key={p}
                  onClick={() => setPais(p)}
                  aria-label={`País: ${p}`}
                  className={`shrink-0 h-8 px-3 rounded-full text-xs font-semibold transition ${
                    p === paisAtual ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/70"
                  }`}
                >
                  {p}
                </button>
              ))}
            </PillScroller>
          </div>
        )}
        {items.length === 0 ? (
          <div className="text-sm text-muted-foreground italic py-10 text-center">
            {view === "pais" ? (paisesData ? "Sem dados por país agora." : "Carregando...") : "Sem dados agora."}
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((it, i) => {
              const pos = it.posicao || it.pos || it.p || "-";
              const cover = it.capa || it.c;
              const title = it.titulo || it.musica || it.tit || it.t || "—";
              const val = it.streams || it.semana || it.val || it.s || "-";
              const pct = Math.max(4, (parseNum(val) / maxVal) * 100);
              return (
                <div key={i} className="rounded-2xl border border-border/50 bg-card/40 p-3 shadow-sm shadow-black/10">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-6 shrink-0 text-center text-sm font-black text-muted-foreground">{pos}</div>
                    <CoverImg src={cover} alt={title} className="size-10 rounded-xl object-cover shrink-0" />
                    <div className="min-w-0 flex-1 text-sm font-semibold line-clamp-2 leading-snug break-words">{title}</div>
                    <div className={`shrink-0 text-sm font-black ${activeCol.color}`}>{val}</div>
                  </div>
                  <div className="h-2 rounded-full bg-muted/60 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${activeCol.bar} transition-all duration-700`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="p-4">
      <h1 className="font-['Fjalla_One'] text-2xl uppercase tracking-tight mb-4 flex items-center gap-2">
        <Radio className="size-5 text-red-500 animate-pulse" /> Ao vivo
      </h1>
      <div className="grid gap-4 sm:grid-cols-3">
        {REALTIME_COLS.map(({ key, label, color, icon: Icon }) => {
          const items = data?.[key] || [];
          const top = items[0];
          const topTitle = top?.titulo || top?.musica || top?.tit || top?.t || "";
          const topCover = top?.capa || top?.c;
          return (
            <button
              key={key}
              onClick={() => items.length > 0 && setSelected(key)}
              disabled={items.length === 0}
              className="relative overflow-hidden rounded-3xl border border-border/60 bg-card/50 p-4 text-left transition-all active:scale-[0.98] hover:border-border disabled:opacity-50"
            >
              <div className="flex items-center gap-2 mb-3">
                <Icon className={`size-4 ${color}`} />
                <span className={`text-xs font-bold uppercase tracking-wider ${color}`}>{label}</span>
                {items.length > 0 && (
                  <span className="ml-auto text-[9px] font-bold text-muted-foreground">{items.length} faixas</span>
                )}
              </div>
              {items.length === 0 ? (
                <div className="text-xs text-muted-foreground italic py-4 text-center">Sem dados agora.</div>
              ) : (
                <div className="flex items-center gap-3">
                  <CoverImg src={topCover} alt={topTitle} className="size-14 rounded-2xl object-cover shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[9px] font-bold text-muted-foreground uppercase">#1 agora</p>
                    <p className="text-sm font-semibold line-clamp-2 leading-snug break-words">{topTitle}</p>
                  </div>
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function LoadingBlock({ text = "Carregando..." }: { text?: string }) {
  return (
    <div className="py-10 flex items-center justify-center text-sm text-muted-foreground gap-2">
      <Loader2 className="size-4 animate-spin" /> {text}
    </div>
  );
}

function EmptyBlock({ text }: { text: string }) {
  return <div className="py-10 text-center text-sm text-muted-foreground italic px-6">{text}</div>;
}

// Pílula de filtro simples (texto só, sem ícone) — reaproveita o mesmo
// visual glass/gradiente da tab bar principal, incluindo a camada de fundo
// (ChartsPillActiveBg): sem ela, o texto ativo ficava "text-primary-foreground"
// (claro) sem nenhum fundo por trás pra dar contraste, e sumia visualmente.
function ChartsPill({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} className={chartsPillClass(active)}>
      {active && <ChartsPillActiveBg />}
      <span className="relative z-10">{children}</span>
    </button>
  );
}

// ---------- Categoria (Hot 100 / Spotify / Apple / YouTube / Álbuns / Sales) ----------
type SubView = "global" | "country" | "monthly";

function ChartsCategoryView({
  category,
  buscaInicial,
  aoUsarBuscaInicial,
}: {
  category: CategoryConfig;
  /** Só o Beta usa (busca vinda do `q` da URL). */
  buscaInicial?: string;
  aoUsarBuscaInicial?: () => void;
}) {
  const [subView, setSubView] = useState<SubView>("global");
  const beta = useBeta().estado.versao === "beta";
  // Menu ⋯ das linhas do Beta (cada abertura ganha um `n` novo: estado limpo).
  // Abrir outro ⋯ enquanto um "Postar" espera a folha Compartilhar sair (até 3 s)
  // descarta esse Postar (o menu antigo desmonta) — caso raro, aceito.
  const [menuBeta, setMenuBeta] = useState<{
    n: number;
    linha: LinhaChart;
    track: PlayableTrack | null;
    data: string;
    contexto: ContextoMenuLinha;
  } | null>(null);
  const aoMenuBeta = (linha: LinhaChart, track: PlayableTrack | null, data: string, contexto: ContextoMenuLinha) =>
    setMenuBeta((m) => ({ n: (m?.n ?? 0) + 1, linha, track, data, contexto }));
  const menuDaLinha = menuBeta && (
    <MenuLinhaChart
      key={menuBeta.n}
      linha={menuBeta.linha}
      track={menuBeta.track}
      categoria={category}
      data={menuBeta.data}
      contexto={menuBeta.contexto}
      aoFechar={() => setMenuBeta((m) => (m?.n === menuBeta.n ? null : m))}
    />
  );
  if (category.paradas) {
    return beta ? (
      <>
        <ChartsPaisBeta
          tab={category.tab}
          ordenarPor="ordem"
          categoriaId={category.id}
          nome={category.label}
          aoMenu={aoMenuBeta}
          buscaInicial={buscaInicial}
          aoUsarBuscaInicial={aoUsarBuscaInicial}
        />
        {menuDaLinha}
      </>
    ) : (
      <ChartsCountryView tab={category.tab} ordenarPor="ordem" />
    );
  }
  const hasSubTabs = !!category.countryTab || !!category.monthlyPlatform;

  if (beta) {
    // `subView` sobrevive à troca de categoria (mesmo componente): Spotify ›
    // Por país e depois Global 100 não tem "Por país" e ficaria em branco.
    // Visão que a categoria não tem vale como Global. (A versão anterior,
    // abaixo, ainda tem esse defeito; fica igual de propósito.)
    const vista: SubView =
      (subView === "country" && !category.countryTab) || (subView === "monthly" && !category.monthlyPlatform)
        ? "global"
        : subView;
    return (
      <div>
        {hasSubTabs && (
          <div className="px-4 pt-3">
            <ScrollRow rotulo="Visão" selecionado={vista}>
              <PilulaBeta id="global" ativa={vista === "global"} aoEscolher={() => setSubView("global")}>
                Global
              </PilulaBeta>
              {category.countryTab && (
                <PilulaBeta id="country" ativa={vista === "country"} aoEscolher={() => setSubView("country")}>
                  Por país
                </PilulaBeta>
              )}
              {category.monthlyPlatform && (
                <PilulaBeta id="monthly" ativa={vista === "monthly"} aoEscolher={() => setSubView("monthly")}>
                  Artistas do mês
                </PilulaBeta>
              )}
            </ScrollRow>
          </div>
        )}
        {vista === "global" && (
          <ChartsListaBeta
            categoria={category}
            aoMenu={aoMenuBeta}
            buscaInicial={buscaInicial}
            aoUsarBuscaInicial={aoUsarBuscaInicial}
          />
        )}
        {vista === "country" && category.countryTab && (
          <ChartsPaisBeta
            tab={category.countryTab}
            categoriaId={category.id}
            nome={category.label}
            aoMenu={aoMenuBeta}
            buscaInicial={buscaInicial}
            aoUsarBuscaInicial={aoUsarBuscaInicial}
          />
        )}
        {vista === "monthly" && category.monthlyPlatform && (
          <ChartsMonthlyView platform={category.monthlyPlatform} color={category.color} />
        )}
        {menuDaLinha}
      </div>
    );
  }

  return (
    <div>
      {hasSubTabs && (
        <div className="px-4 pt-3">
          <PillScroller>
            <ChartsPill active={subView === "global"} onClick={() => setSubView("global")}>Global</ChartsPill>
            {category.countryTab && (
              <ChartsPill active={subView === "country"} onClick={() => setSubView("country")}>Por país</ChartsPill>
            )}
            {category.monthlyPlatform && (
              <ChartsPill active={subView === "monthly"} onClick={() => setSubView("monthly")}>Artistas do mês</ChartsPill>
            )}
          </PillScroller>
        </div>
      )}
      {subView === "global" && <ChartsGlobalView category={category} />}
      {subView === "country" && category.countryTab && <ChartsCountryView tab={category.countryTab} />}
      {subView === "monthly" && category.monthlyPlatform && (
        <ChartsMonthlyView platform={category.monthlyPlatform} color={category.color} />
      )}
    </div>
  );
}

function ChartsGlobalView({ category }: { category: CategoryConfig }) {
  const [dates, setDates] = useState<string[]>([]);
  const [styles, setStyles] = useState<string[]>([]);
  const [date, setDate] = useState<string | null>(null);
  const [style, setStyle] = useState<string>("ALL");
  const [rows, setRows] = useState<ChartRow[] | null>(null);
  const [search, setSearch] = useState("");
  const [loadingFilters, setLoadingFilters] = useState(true);
  const [loadingRows, setLoadingRows] = useState(false);

  // Reset ao trocar de categoria
  useEffect(() => {
    let alive = true;
    setLoadingFilters(true);
    setDate(null);
    setStyle("ALL");
    setSearch("");
    setRows(null);
    getChartFilters(category.tab)
      .then((f) => {
        if (!alive) return;
        setDates(f.dates || []);
        setStyles(f.styles || []);
        setDate((f.dates || [])[0] || null);
      })
      .catch(() => alive && setDates([]))
      .finally(() => alive && setLoadingFilters(false));
    return () => { alive = false; };
  }, [category.tab]);

  useEffect(() => {
    if (!date) return;
    let alive = true;
    setLoadingRows(true);
    getChartData(category.tab, date)
      .then((r) => alive && setRows(Array.isArray(r) ? r : []))
      .catch(() => alive && setRows([]))
      .finally(() => alive && setLoadingRows(false));
    return () => { alive = false; };
  }, [category.tab, date]);

  const derivedStyles = useMemo(() => {
    if (styles.length) return styles;
    if (!category.hasStyle || !rows) return [];
    const set = new Set<string>();
    for (const r of rows) {
      const s = r.estilo || r.style;
      if (s) set.add(s);
    }
    return Array.from(set).sort();
  }, [styles, rows, category.hasStyle]);

  const filteredRows = useMemo(() => {
    if (!rows) return [];
    let list = rows;
    if (category.hasStyle && style !== "ALL") {
      list = list.filter((r) => (r.estilo || r.style) === style);
    }
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter((r) => {
        const title = (r.musica || r.titulo || r.album || r.tit || r.t || "").toLowerCase();
        const artist = (r.artista || r.art || r.a || "").toLowerCase();
        return title.includes(q) || artist.includes(q);
      });
    }
    return list;
  }, [rows, style, search, category.hasStyle]);

  const isBB = category.tab.includes("BILLBOARD");
  const isYT = category.tab.includes("YOUTUBE");
  const isAlbum = category.tab.includes("ÁLBUNS");
  const valueLabel = isYT ? "VIEWS" : isBB ? "PTS" : isAlbum ? "UNIDADES" : "";

  if (loadingFilters) {
    return (
      <div className="h-full flex items-center justify-center text-sm text-muted-foreground gap-2">
        <Loader2 className="size-4 animate-spin" /> Carregando...
      </div>
    );
  }

  if (!dates.length) {
    return (
      <div className="h-full flex items-center justify-center text-sm text-muted-foreground italic p-10 text-center">
        Nenhuma data encontrada pra "{category.label}".
      </div>
    );
  }

  return (
    <div className="p-4">
      <h1 className="font-['Fjalla_One'] text-2xl uppercase tracking-tight mb-4 flex items-center gap-2">
        <category.icon className={`size-5 ${category.color}`} /> {category.label}
      </h1>

      <PillScroller>
        {dates.map((d) => (
          <button
            key={d}
            onClick={() => setDate(d)}
            className={`shrink-0 h-8 px-3 rounded-full text-xs font-semibold transition ${
              d === date ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/70"
            }`}
          >
            {d}
          </button>
        ))}
      </PillScroller>

      {category.hasStyle && derivedStyles.length > 0 && (
        <div className="mt-2">
          <PillScroller>
            <button
              onClick={() => setStyle("ALL")}
              className={`shrink-0 h-8 px-3 rounded-full text-xs font-semibold transition ${
                style === "ALL" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/70"
              }`}
            >
              Todos os estilos
            </button>
            {derivedStyles.map((s) => (
              <button
                key={s}
                onClick={() => setStyle(s)}
                className={`shrink-0 h-8 px-3 rounded-full text-xs font-semibold transition ${
                  style === s ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/70"
                }`}
              >
                {s}
              </button>
            ))}
          </PillScroller>
        </div>
      )}

      <div className="relative mt-3 mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar artista ou música..."
          className="w-full h-10 pl-9 pr-9 rounded-full bg-muted/60 border border-border/60 text-sm outline-none focus:ring-1 focus:ring-primary placeholder:text-muted-foreground"
        />
        {search && (
          <button
            onClick={() => setSearch("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            aria-label="Limpar busca"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {loadingRows ? (
        <div className="py-10 flex items-center justify-center text-sm text-muted-foreground gap-2">
          <Loader2 className="size-4 animate-spin" /> Carregando chart...
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="py-10 text-center text-sm text-muted-foreground italic">Nenhum resultado encontrado.</div>
      ) : (
        <div className="space-y-1.5">
          {filteredRows.map((r, i) => {
            const pos = r.posicao || r.pos || r.p || "-";
            const cover = r.capa || r.c;
            const title = r.musica || r.titulo || r.album || r.tit || r.t || "—";
            const artist = r.artista || r.art || r.a || "";
            const val = r.semana || r.streams || r.pontos || r.vendas || r.val || r.s || "0";
            // Global 100: só existe o total da semana (pontos), não um acumulado.
            const valTotal = category.id === "hot100" ? "" : r.valTotal || r.total || r.geral || "";
            const st = r.status || r.st || "=";
            const stColor = st === "↑" ? "text-emerald-400" : st === "↓" ? "text-red-400" : st === "NEW" ? "text-primary" : "text-muted-foreground";
            const stLabel = st === "↑" ? "▲" : st === "↓" ? "▼" : st === "NEW" ? "NEW" : "=";
            return (
              <div key={i} className="flex items-center gap-3 rounded-2xl border border-border/50 bg-card/40 p-2.5 shadow-sm shadow-black/10">
                <div className="w-9 shrink-0 text-center">
                  <div className="text-base font-black">{pos}</div>
                  <div className={`text-[9px] font-bold ${stColor}`}>{stLabel}</div>
                </div>
                <CoverImg src={cover} alt={title} className="size-11 rounded-xl object-cover shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold line-clamp-2 leading-snug break-words">{title}</div>
                  {artist && <div className="text-xs text-muted-foreground line-clamp-1 break-words">{artist}</div>}
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-sm font-black">{val}</div>
                  <div className="text-[9px] text-muted-foreground font-bold">
                    {valueLabel ? `${valueLabel} SEMANA` : "SEMANA"}
                  </div>
                  {valTotal && valTotal !== "0" && (
                    <>
                      <div className="text-xs font-bold text-primary mt-1">{valTotal}</div>
                      <div className="text-[9px] text-muted-foreground font-bold">TOTAL</div>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---------- Charts por país ----------
function ChartsCountryView({ tab, ordenarPor }: { tab: string; ordenarPor?: "ordem" }) {
  const [dates, setDates] = useState<string[]>([]);
  const [date, setDate] = useState<string | null>(null);
  const [rows, setRows] = useState<ChartRow[] | null>(null);
  const [country, setCountry] = useState("");
  const [search, setSearch] = useState("");
  const [loadingFilters, setLoadingFilters] = useState(true);
  const [loadingRows, setLoadingRows] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoadingFilters(true);
    setDate(null);
    setCountry("");
    setSearch("");
    setRows(null);
    getChartFilters(tab)
      .then((f) => {
        if (!alive) return;
        setDates(f.dates || []);
        setDate((f.dates || [])[0] || null);
      })
      .catch(() => alive && setDates([]))
      .finally(() => alive && setLoadingFilters(false));
    return () => { alive = false; };
  }, [tab]);

  useEffect(() => {
    if (!date) return;
    let alive = true;
    setLoadingRows(true);
    getChartData(tab, date)
      .then((r) => alive && setRows(Array.isArray(r) ? r : []))
      .catch(() => alive && setRows([]))
      .finally(() => alive && setLoadingRows(false));
    return () => { alive = false; };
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
    return names.sort((a, b) => (ord.get(a)! - ord.get(b)!) || a.localeCompare(b));
  }, [rows, ordenarPor]);

  // Modo paradas: sempre uma parada selecionada (a primeira por ordem).
  useEffect(() => {
    if (ordenarPor === "ordem" && countries.length && !countries.includes(country)) setCountry(countries[0]);
  }, [ordenarPor, countries, country]);

  const paradaDesc = useMemo(() => {
    if (ordenarPor !== "ordem" || !rows) return "";
    return rows.find((r) => r.pais === country && r.desc)?.desc || "";
  }, [ordenarPor, rows, country]);

  const filtered = useMemo(() => {
    if (!rows) return [];
    let list = rows;
    if (country) list = list.filter((r) => r.pais === country);
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (r) =>
          (r.tit || "").toLowerCase().includes(q) ||
          (r.art || "").toLowerCase().includes(q) ||
          (r.pais || "").toLowerCase().includes(q),
      );
    }
    return list;
  }, [rows, country, search]);

  if (loadingFilters) return <LoadingBlock />;
  if (!dates.length) return <EmptyBlock text={`Nenhuma data encontrada pra "${tab}".`} />;

  return (
    <div className="p-4">
      <PillScroller>
        {dates.map((d) => (
          <ChartsPill key={d} active={d === date} onClick={() => setDate(d)}>{d}</ChartsPill>
        ))}
      </PillScroller>

      <div className="flex flex-col sm:flex-row gap-2 mt-3 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={ordenarPor === "ordem" ? "Artista ou música..." : "País, artista ou música..."}
            className="w-full h-10 pl-9 pr-9 rounded-full bg-muted/60 border border-border/60 text-sm outline-none focus:ring-1 focus:ring-primary placeholder:text-muted-foreground"
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label="Limpar busca">
              <X className="size-4" />
            </button>
          )}
        </div>
        {ordenarPor !== "ordem" && (
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="h-10 px-3 rounded-full bg-muted/60 border border-border/60 text-sm font-semibold outline-none focus:ring-1 focus:ring-primary shrink-0"
          >
            <option value="">Todos os países</option>
            {countries.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        )}
      </div>

      {ordenarPor === "ordem" && (
        <div className="mb-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1.5">Parada</div>
          <PillScroller>
            {countries.map((c) => (
              <ChartsPill key={c} active={c === country} onClick={() => setCountry(c)}>{c}</ChartsPill>
            ))}
          </PillScroller>
          {paradaDesc && <p className="mt-2 text-xs text-muted-foreground">{paradaDesc}</p>}
        </div>
      )}

      {loadingRows ? (
        <LoadingBlock text="Carregando chart..." />
      ) : filtered.length === 0 ? (
        <EmptyBlock text="Nenhum resultado encontrado." />
      ) : (
        <div className="space-y-1.5">
          {filtered.map((r, i) => (
            <div key={i} className="flex items-center gap-3 rounded-2xl border border-border/50 bg-card/40 p-2.5 shadow-sm shadow-black/10">
              <div className="w-9 shrink-0 text-center text-base font-black">{r.pos || "-"}</div>
              <CoverImg src={r.capa} alt={r.tit || ""} className="size-11 rounded-xl object-cover shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold line-clamp-2 leading-snug break-words">{r.tit || "—"}</div>
                {r.art && <div className="text-xs text-muted-foreground line-clamp-1 break-words">{r.art}</div>}
              </div>
              <div className="shrink-0 text-right">
                <div className="text-sm font-black">{r.val || "0"}</div>
                {r.pais && <div className="text-[9px] text-muted-foreground font-bold uppercase">{r.pais}</div>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------- Artistas do mês ----------
function ChartsMonthlyView({ platform, color }: { platform: string; color: string }) {
  const [years, setYears] = useState<string[]>([]);
  const [year, setYear] = useState<string | null>(null);
  const [months, setMonths] = useState<string[]>([]);
  const [month, setMonth] = useState<string | null>(null);
  const [artists, setArtists] = useState<string[]>([]);
  const [artist, setArtist] = useState("");
  const [stats, setStats] = useState<ChartRow | null>(null);
  const [loadingYears, setLoadingYears] = useState(true);
  const [loadingMonths, setLoadingMonths] = useState(false);
  const [loadingArtists, setLoadingArtists] = useState(false);
  const [loadingStats, setLoadingStats] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoadingYears(true);
    setYear(null);
    setMonths([]);
    setMonth(null);
    setArtists([]);
    setArtist("");
    setStats(null);
    getMonthlyYears()
      .then((y) => alive && setYears(Array.isArray(y) ? y : []))
      .catch(() => alive && setYears([]))
      .finally(() => alive && setLoadingYears(false));
    return () => { alive = false; };
  }, [platform]);

  const pickYear = (y: string) => {
    setYear(y);
    setMonth(null);
    setArtists([]);
    setArtist("");
    setStats(null);
    setLoadingMonths(true);
    getMonthlyDates(y)
      .then((m) => setMonths(Array.isArray(m) ? m : []))
      .catch(() => setMonths([]))
      .finally(() => setLoadingMonths(false));
  };

  const pickMonth = (m: string) => {
    if (!year) return;
    setMonth(m);
    setArtist("");
    setStats(null);
    setLoadingArtists(true);
    getMonthlyArtists(platform, m, year)
      .then((a) => setArtists(Array.isArray(a) ? a : []))
      .catch(() => setArtists([]))
      .finally(() => setLoadingArtists(false));
  };

  const pickArtist = (a: string) => {
    setArtist(a);
    if (!a || !year || !month) { setStats(null); return; }
    setLoadingStats(true);
    getMonthlyStats(platform, month, year, a)
      .then((d) => setStats(Array.isArray(d) && d[0] ? d[0] : null))
      .catch(() => setStats(null))
      .finally(() => setLoadingStats(false));
  };

  if (loadingYears) return <LoadingBlock />;
  if (!years.length) return <EmptyBlock text="Nenhum dado mensal encontrado." />;

  return (
    <div className="p-4 space-y-3">
      <PillScroller>
        {years.map((y) => (
          <ChartsPill key={y} active={y === year} onClick={() => pickYear(y)}>{y}</ChartsPill>
        ))}
      </PillScroller>

      {loadingMonths ? (
        <LoadingBlock text="Carregando meses..." />
      ) : months.length > 0 ? (
        <PillScroller>
          {months.map((m) => (
            <ChartsPill key={m} active={m === month} onClick={() => pickMonth(m)}>{m}</ChartsPill>
          ))}
        </PillScroller>
      ) : null}

      {loadingArtists ? (
        <LoadingBlock text="Carregando artistas..." />
      ) : artists.length > 0 ? (
        <select
          value={artist}
          onChange={(e) => pickArtist(e.target.value)}
          className="w-full h-10 px-3 rounded-full bg-muted/60 border border-border/60 text-sm font-semibold outline-none focus:ring-1 focus:ring-primary"
        >
          <option value="">Selecionar artista</option>
          {artists.map((a) => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>
      ) : null}

      {loadingStats ? (
        <LoadingBlock text="Carregando perfil..." />
      ) : stats && month && year ? (
        <MonthlyArtistProfile platform={platform} artist={artist} data={stats} month={month} year={year} color={color} />
      ) : null}
    </div>
  );
}

function MonthlyArtistProfile({
  platform, artist, data, month, year, color,
}: {
  platform: string; artist: string; data: ChartRow; month: string; year: string; color: string;
}) {
  const cover = data.capaArtista || data.capa;
  const listeners = data.totalOuvintes || data.ov;
  const rank = data.rank && data.rank !== "-" ? data.rank : null;
  const songs: ChartRow[] = data.musicas || data.m || [];
  const bio = data.sobre || data.bio;
  const isYT = platform.includes("YOUTUBE");
  const listenerLabel = isYT ? "visualizações mensais" : "ouvintes mensais";

  return (
    <div className="rounded-2xl overflow-hidden border border-border/50">
      <div className="relative h-48 bg-muted">
        <CoverImg src={cover} alt={artist} className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
        <div className="absolute bottom-3 left-4 right-4">
          <h2 className="font-['Fjalla_One'] text-2xl text-white uppercase tracking-tight">{artist}</h2>
          {listeners && <div className={`text-sm font-semibold ${color}`}>{listeners} {listenerLabel}</div>}
          {rank && (
            <span className="inline-block mt-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/15 text-white">
              #{rank} em {month} {year}
            </span>
          )}
        </div>
      </div>
      <div className="p-4 grid gap-5 sm:grid-cols-[2fr,1fr]">
        {songs.length > 0 && (
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-2">
              {isYT ? "Vídeos populares" : "Populares"}
            </h3>
            <div className="space-y-2">
              {songs.slice(0, 5).map((s, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground w-4 text-right shrink-0">{i + 1}</span>
                  <CoverImg src={s.capaMusica || s.c} alt={s.titulo || s.t || ""} className="size-10 rounded-md object-cover shrink-0" />
                  <span className="text-sm font-medium flex-1 line-clamp-2 leading-snug break-words">{s.titulo || s.t}</span>
                  <span className={`text-xs font-bold shrink-0 ${color}`}>{s.streams || s.s}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        {bio && (
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-2">Sobre</h3>
            <div className="text-sm text-muted-foreground leading-relaxed bg-muted/40 rounded-xl p-3">{bio}</div>
          </div>
        )}
      </div>
    </div>
  );
}

function PillScroller({ children }: { children: React.ReactNode }) {
  const scroll = useDragScroll<HTMLDivElement>();
  return (
    <div className="relative">
      <div
        ref={scroll.ref}
        className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden cursor-grab active:cursor-grabbing select-none py-1"
      >
        <StickyScrollArrowLeft show={scroll.canScrollLeft} onClick={() => scroll.scrollByAmount(-1)} />
        {children}
        <StickyScrollArrowRight show={scroll.canScrollRight} onClick={() => scroll.scrollByAmount(1)} />
      </div>
    </div>
  );
}
