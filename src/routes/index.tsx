import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import {
  Trophy,
  TrendingUp,
  User,
  Music2,
  Music,
  Instagram,
  Twitter,
  Video,
  Quote,
  Calendar,
  Clock,
  Tv,
  Newspaper,
  BookOpen,
  MessageSquareText,
} from "lucide-react";
import { toast } from "sonner";
import { useTelegramUser, haptic } from "@/lib/telegram";
import { api, driveImg, driveRawImg, type ChartData, type NivelJogador } from "@/lib/api";
import { useHomeConfig } from "@/lib/homeFlags";
import { getStoredLogin } from "@/components/LoginScreen";
import { LoadErrorState } from "@/components/LoadErrorState";
import { ActivityTicker } from "@/components/ActivityTicker";
import { SpotlightBannerCarousel } from "@/components/SpotlightBannerCarousel";
import { PreSaveBannerCarousel } from "@/components/PreSaveBannerCarousel";
import { SmartImg } from "@/components/SmartImg";
import { useDragScroll } from "@/hooks/useDragScroll";
import { StickyScrollArrowLeft, StickyScrollArrowRight } from "@/components/StickyScrollArrows";
import { useBeta } from "@/hooks/useBeta";
import { PLATFORM_META } from "@/lib/inicio/plataformas";
import {
  combinarAcervo,
  LIMITE_POSTS_DO_INICIO,
  lerPostagensDoInicio,
  montarProximosEventos,
  type AcervoItem,
  type LancamentoRecente,
  type ProximoEvento,
  type SocialPostResumo,
} from "@/lib/inicio/leituras";

// Para você e Premiações do Beta: pedaços separados, baixados só por quem está no Beta.
const ParaVoce = lazy(() => import("@/components/Inicio/ParaVoce").then((m) => ({ default: m.ParaVoce })));
const PremiacoesInicio = lazy(() =>
  import("@/components/Inicio/PremiacoesInicio").then((m) => ({ default: m.PremiacoesInicio })),
);

export const Route = createFileRoute("/")({
  // Aba do Início do Beta (`/?aba=premiacoes`); qualquer outro valor some.
  validateSearch: (s: Record<string, unknown>): { aba?: "premiacoes" } =>
    s.aba === "premiacoes" ? { aba: "premiacoes" } : {},
  component: Inicio,
});

/**
 * No Beta, o Início é o Para você (protótipo `inicio()`) sem `?aba` e a aba
 * Premiações com `?aba=premiacoes`; na versão anterior, sempre o Início de
 * hoje (`Index`), sem nenhuma mudança.
 */
function Inicio() {
  const beta = useBeta().estado.versao === "beta";
  const aba = Route.useSearch({ select: (s) => s.aba });
  if (beta) {
    return (
      <Suspense fallback={null}>{aba === "premiacoes" ? <PremiacoesInicio /> : <ParaVoce />}</Suspense>
    );
  }
  return <Index />;
}

type LoadState<T> =
  { status: "loading" } | { status: "error"; error: string } | { status: "ok"; data: T };

function Index() {
  const [topCharts, setTopCharts] = useState<Record<string, ChartData>>({});
  const [lancamentosRecentes, setLancamentosRecentes] = useState<LoadState<LancamentoRecente[]>>({
    status: "loading",
  });
  const [ultimasPostagens, setUltimasPostagens] = useState<LoadState<SocialPostResumo[]>>({
    status: "loading",
  });
  const [acervoRecente, setAcervoRecente] = useState<LoadState<AcervoItem[]>>({
    status: "loading",
  });
  const [proximosEventos, setProximosEventos] = useState<LoadState<ProximoEvento[]>>({
    status: "loading",
  });
  const [syncing, setSyncing] = useState(false);
  const postagensScroll = useDragScroll<HTMLDivElement>();
  const lancamentosScroll = useDragScroll<HTMLDivElement>();
  const acervoScroll = useDragScroll<HTMLDivElement>();
  const plataformasScroll = useDragScroll<HTMLDivElement>();
  const { user, ready } = useTelegramUser();
  const config = useHomeConfig();
  const login = getStoredLogin();
  const fotoUsuario = login?.fotoPerfil || user?.photo_url || "";
  // "sized" → "raw" (proxy autenticado, funciona mesmo com arquivo do
  // Drive não compartilhado publicamente) → "falhou". Mesmo fallback de
  // perfil.tsx/__root.tsx.
  const [fotoUsuarioStage, setFotoUsuarioStage] = useState<"sized" | "raw" | "falhou">("sized");
  // Mesmo motivo de perfil.tsx/__root.tsx: sem isso, uma foto trocada
  // (heartbeat ou edição manual na planilha) ficava presa no estágio da
  // foto ANTERIOR.
  useEffect(() => {
    setFotoUsuarioStage("sized");
  }, [fotoUsuario]);
  const nomeUsuario = login?.nome || user?.name || "Visitante";

  // Prestígio/nível do jogador logado — mostrado no lugar do antigo botão de
  // recarregar do cabeçalho (redundante com o botão fixo na barra do topo,
  // ver __root.tsx).
  const [meuNivel, setMeuNivel] = useState<NivelJogador | null>(null);
  useEffect(() => {
    const usuario = login?.usuario;
    const telegramId = user?.id && user.id !== "guest" ? user.id : undefined;
    if (!usuario && !telegramId) return;
    api
      .meuNivel({ usuario, telegramId })
      .then(setMeuNivel)
      .catch(() => setMeuNivel(null));
  }, [login?.usuario, user?.id]);

  const fetchData = async (silent = false) => {
    if (!silent) setSyncing(true);

    const tasks: Promise<unknown>[] = [];

    tasks.push(
      api
        .topCharts()
        .then(setTopCharts)
        .catch(() => {}),
    );

    tasks.push(
      fetch("/api/empire-play/lancamentos-recentes")
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (json?.success && Array.isArray(json.data)) {
            setLancamentosRecentes({ status: "ok", data: json.data });
          } else {
            setLancamentosRecentes({ status: "error", error: "Falha ao carregar" });
          }
        })
        .catch((e) => setLancamentosRecentes({ status: "error", error: String(e?.message || e) })),
    );

    // "Últimas Publicações" mistura posts do Social com matérias de News —
    // os dois têm o mesmo formato (autor, texto curto, imagem opcional) e
    // já vivem dentro do módulo Social, então cabem no mesmo carrossel.
    // Revistas/Entrevistas ficam de fora (seção própria, ver abaixo) —
    // conteúdo mais denso (capa, múltiplas páginas, pergunta-e-resposta),
    // não cabe no mesmo card pequeno.
    tasks.push(
      // Só os posts mais novos bastam para o topo 8 (ver lerPostagensDoInicio): mesma resposta, sem baixar tudo.
      lerPostagensDoInicio(
        (cursor) =>
          (api as any).listarPostsSocial({ limite: LIMITE_POSTS_DO_INICIO, cursor }).catch(() => []),
        (api as any).listarNewsSocial().catch(() => []),
      )
        .then((data: SocialPostResumo[]) => {
          setUltimasPostagens({ status: "ok", data });
        })
        .catch((e: any) =>
          setUltimasPostagens({ status: "error", error: String(e?.message || e) }),
        ),
    );

    tasks.push(
      Promise.all([
        api.listarRevistasAcervo().catch(() => []),
        api.listarEntrevistasAcervo().catch(() => []),
      ])
        .then(([revistas, entrevistas]) => {
          setAcervoRecente({ status: "ok", data: combinarAcervo(revistas, entrevistas) });
        })
        .catch((e: any) => setAcervoRecente({ status: "error", error: String(e?.message || e) })),
    );

    // Próximos Eventos mistura os shows de turnê de TODOS os jogadores (não
    // só os meus) com a programação do Empire TV — é pra estimular a galera
    // a acompanhar/comentar a turnê uns dos outros, igual já rola na Central
    // de Notícias dentro do menu Tour. Por isso não depende de login.
    tasks.push(
      Promise.all([
        fetch("/api/turnes/proximas-globais")
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch("/api/tv/programas")
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ])
        .then(([missoesRes, tvRes]) => {
          setProximosEventos({ status: "ok", data: montarProximosEventos(missoesRes, tvRes) });
        })
        .catch((e: any) => setProximosEventos({ status: "error", error: String(e?.message || e) })),
    );

    await Promise.allSettled(tasks);
    if (!silent) setSyncing(false);
  };

  useEffect(() => {
    if (!ready) return;
    fetchData(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, user]);

  const sections: Record<string, () => ReactNode> = {
    meusArtistas: () => (
      <section className="mb-10" aria-labelledby="ultimas-postagens-h">
        <div className="flex items-center justify-between mb-4">
          <h2
            id="ultimas-postagens-h"
            className="text-xs font-black uppercase tracking-[0.2em] flex items-center gap-2"
          >
            <span className="size-2 rounded-full bg-primary animate-pulse" aria-hidden="true" />
            Últimas Publicações
          </h2>
          <Link
            to="/social"
            onClick={() => haptic.selection()}
            className="text-[11px] font-bold uppercase text-primary tracking-wider hover:underline min-h-11 grid place-items-center"
          >
            Ver tudo
          </Link>
        </div>

        {ultimasPostagens.status === "loading" ? (
          <div className="flex gap-3 overflow-x-hidden">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="min-w-[150px] h-[10rem] rounded-[1.5rem] bg-superficie-1 animate-pulse"
              />
            ))}
          </div>
        ) : ultimasPostagens.status === "error" ? (
          <LoadErrorState onRetry={() => fetchData(false)} />
        ) : ultimasPostagens.data.length === 0 ? (
          <div className="w-full p-6 rounded-[1.75rem] bg-card/50 border-2 border-dashed border-primary/20 flex flex-col items-center justify-center text-center min-h-32">
            <p className="text-sm font-black uppercase tracking-tight mb-1">
              Nenhuma publicação ainda
            </p>
            <p className="text-[11px] font-medium text-muted-foreground leading-snug max-w-[18rem]">
              Poste como um dos seus artistas no Social pra aparecer aqui.
            </p>
          </div>
        ) : (
          <div
            ref={postagensScroll.ref}
            className="flex gap-3 overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 snap-x cursor-grab active:cursor-grabbing select-none"
          >
            <StickyScrollArrowLeft
              show={postagensScroll.canScrollLeft}
              onClick={() => postagensScroll.scrollByAmount(-1)}
            />
            <StickyScrollArrowRight
              show={postagensScroll.canScrollRight}
              onClick={() => postagensScroll.scrollByAmount(1)}
            />
            {ultimasPostagens.data.map((p) => {
              const isNews = p.tipo === "News";
              const PlatformIcon = isNews
                ? Newspaper
                : p.tipo === "Instagram"
                  ? Instagram
                  : p.tipo === "TikTok"
                    ? Video
                    : Twitter;
              return p.media_url ? (
                <Link
                  key={p.id}
                  to="/social"
                  search={{ postId: p.id }}
                  onClick={() => haptic.selection()}
                  className="min-w-[150px] snap-center rounded-[1.5rem] overflow-hidden bg-superficie-1 border border-linha active:scale-95 transition-all flex flex-col"
                >
                  <div className="aspect-square bg-secondary overflow-hidden relative">
                    <SmartImg
                      src={p.media_url}
                      size={300}
                      className="w-full h-full object-cover"
                      alt={p.autor}
                    />
                    {isNews && (
                      <span className="absolute top-2 left-2 size-6 rounded-full bg-veu-60 backdrop-blur-md grid place-items-center border border-linha">
                        <Newspaper className="size-3 text-primary" aria-hidden="true" />
                      </span>
                    )}
                  </div>
                  <div className="p-2.5">
                    <h3 className="text-[11px] font-black uppercase leading-tight line-clamp-1">
                      {isNews ? p.texto : p.autor}
                    </h3>
                    <p className="text-[10px] text-muted-foreground font-bold truncate mt-0.5">
                      {isNews ? p.autor : p.tipo}
                    </p>
                  </div>
                </Link>
              ) : (
                <Link
                  key={p.id}
                  to="/social"
                  search={{ postId: p.id }}
                  onClick={() => haptic.selection()}
                  className="min-w-[220px] max-w-[220px] snap-center rounded-[1.5rem] bg-superficie-1 border border-linha active:scale-95 transition-all flex flex-col p-3.5"
                >
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-[11px] font-black uppercase leading-tight line-clamp-1">
                      {p.autor}
                    </h3>
                    <PlatformIcon
                      className="size-3.5 text-muted-foreground shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="flex-1 flex items-start gap-1.5">
                    <Quote className="size-3 text-primary/50 shrink-0 mt-0.5" aria-hidden="true" />
                    <p className="text-[12px] font-medium leading-snug line-clamp-4">{p.texto}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    ),

    acervoRecente: () => (
      <section className="mb-10" aria-labelledby="acervo-recente-h">
        <div className="flex items-center justify-between mb-4">
          <h2 id="acervo-recente-h" className="text-xs font-black uppercase tracking-[0.2em]">
            Revistas &amp; Entrevistas
          </h2>
          <Link
            to="/acervo"
            onClick={() => haptic.selection()}
            className="text-[11px] font-bold uppercase text-primary tracking-wider hover:underline min-h-11 grid place-items-center"
          >
            Ver tudo
          </Link>
        </div>

        {acervoRecente.status === "loading" ? (
          <div className="flex gap-2 overflow-x-hidden">
            {[1, 2, 3].map((i) => (
              <div key={i} className="min-w-[150px] h-12 rounded-xl bg-superficie-1 animate-pulse" />
            ))}
          </div>
        ) : acervoRecente.status === "error" ? (
          <LoadErrorState onRetry={() => fetchData(false)} />
        ) : acervoRecente.data.length === 0 ? (
          <div className="w-full p-6 rounded-[1.75rem] bg-card/50 border-2 border-dashed border-primary/20 flex flex-col items-center justify-center text-center min-h-32">
            <p className="text-sm font-black uppercase tracking-tight mb-1">Nada publicado ainda</p>
            <p className="text-[11px] font-medium text-muted-foreground leading-snug max-w-[18rem]">
              Publique uma revista ou entrevista no Acervo pra aparecer aqui.
            </p>
          </div>
        ) : (
          <div
            ref={acervoScroll.ref}
            className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide -mx-4 px-4 snap-x cursor-grab active:cursor-grabbing select-none"
          >
            <StickyScrollArrowLeft
              show={acervoScroll.canScrollLeft}
              onClick={() => acervoScroll.scrollByAmount(-1)}
            />
            <StickyScrollArrowRight
              show={acervoScroll.canScrollRight}
              onClick={() => acervoScroll.scrollByAmount(1)}
            />
            {acervoRecente.data.map((item) => {
              const TipoIcon = item.tipo === "revista" ? BookOpen : MessageSquareText;
              return (
                <Link
                  key={item.id}
                  to="/acervo"
                  onClick={() => haptic.selection()}
                  className="min-w-[150px] max-w-[150px] snap-center rounded-xl bg-superficie-1 border border-linha active:scale-95 transition-all flex items-center gap-2 p-2"
                >
                  <div className="size-8 shrink-0 rounded-md bg-secondary overflow-hidden relative">
                    <SmartImg
                      src={item.capa}
                      size={80}
                      className="w-full h-full object-cover"
                      alt={item.titulo}
                      fallback={
                        <div className="w-full h-full grid place-items-center opacity-30">
                          <TipoIcon className="size-3.5" aria-hidden="true" />
                        </div>
                      }
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[10px] font-black uppercase leading-tight line-clamp-1">
                      {item.titulo}
                    </h3>
                    <p className="text-[9px] text-muted-foreground font-bold truncate">
                      {item.artista}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    ),

    billboard: () => {
      const data = topCharts.billboard_hot_100;

      return (
        <section className="mb-12" aria-labelledby="billboard-h">
          <div className="flex items-center justify-between mb-4">
            <h2 id="billboard-h" className="text-xs font-black uppercase tracking-[0.2em]">
              Global 100 #1
            </h2>
          </div>
          <Link
            to="/charts"
            search={{ tab: "hot100" }}
            onClick={() => haptic.light()}
            className="group relative block w-full aspect-[16/10] rounded-[2rem] overflow-hidden border border-linha shadow-2xl bg-superficie-1 text-left"
          >
            <SmartImg
              src={data?.foto}
              size={800}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
              alt={data?.musica ? `Capa: ${data.musica}` : "Global 100"}
              fallback={
                <div className="w-full h-full flex flex-col items-center justify-center gap-4 opacity-20">
                  <TrendingUp className="size-20" aria-hidden="true" />
                  <span className="text-xs font-black uppercase tracking-[0.3em]">
                    Global Chart
                  </span>
                </div>
              }
            />
            <div className="absolute inset-0 bg-gradient-to-t from-veu-100 via-veu-30 to-transparent" />

            <div className="absolute inset-x-4 bottom-4 p-4 rounded-[1.5rem] bg-superficie-2 backdrop-blur-xl border border-linha-4 shadow-2xl">
              <div className="flex items-center gap-3">
                <div className="size-12 rounded-full bg-primary grid place-items-center flex-shrink-0">
                  <TrendingUp className="size-6 text-black" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-texto-sobre-midia text-sm font-black uppercase tracking-tight leading-tight mb-0.5 line-clamp-1">
                    {data?.musica || "Ver Global 100"}
                  </h3>
                  <p className="text-primary text-[11px] font-bold uppercase tracking-wider truncate">
                    {data?.artista || "Dados semanais"}
                  </p>
                </div>
              </div>
            </div>

            <div className="absolute top-4 right-4">
              <span className="px-3 py-1.5 rounded-full bg-primary text-black text-[10px] font-black uppercase tracking-wider shadow-lg">
                This week
              </span>
            </div>
          </Link>
        </section>
      );
    },

    topPlataformas: () => (
      <section className="mb-12" aria-labelledby="platforms-h">
        <h2
          id="platforms-h"
          className="text-xs font-black uppercase tracking-[0.2em] mb-4 text-muted-foreground"
        >
          Top por plataforma
        </h2>
        <div
          ref={plataformasScroll.ref}
          className="flex gap-3 overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 snap-x cursor-grab active:cursor-grabbing select-none"
        >
          <StickyScrollArrowLeft
            show={plataformasScroll.canScrollLeft}
            onClick={() => plataformasScroll.scrollByAmount(-1)}
          />
          <StickyScrollArrowRight
            show={plataformasScroll.canScrollRight}
            onClick={() => plataformasScroll.scrollByAmount(1)}
          />
          {Object.entries(config.sections.topPlataformas.links).map(([id]) => {
            const meta = PLATFORM_META[id];
            if (!meta) return null;
            const data = topCharts[id];
            const Icon = meta.icon;
            return (
              <Link
                key={id}
                to="/charts"
                search={{ tab: meta.chartsTab }}
                onClick={() => haptic.light()}
                aria-label={`Abrir parada ${meta.label}`}
                className="min-w-[104px] snap-center group relative overflow-hidden rounded-[1.25rem] border border-linha bg-superficie-1 backdrop-blur-md active:scale-95 transition-all shadow-xl text-left"
              >
                <div className="aspect-square overflow-hidden relative">
                  <SmartImg
                    src={data?.foto}
                    size={250}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    alt={`${meta.label} #1`}
                    fallback={
                      <div className="w-full h-full bg-secondary flex flex-col items-center justify-center p-2">
                        <Icon
                          className={`size-7 ${meta.color} opacity-30 mb-1`}
                          aria-hidden="true"
                        />
                        <span className="text-[9px] font-bold uppercase opacity-50 text-center">
                          Abrir
                        </span>
                      </div>
                    }
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-veu-100 via-veu-20 to-transparent" />
                  <div className="absolute top-2 left-2 size-6 rounded-full bg-veu-60 backdrop-blur-md grid place-items-center border border-linha">
                    <Icon className={`size-3.5 ${meta.color}`} aria-hidden="true" />
                  </div>
                </div>
                <div className="p-2">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-primary mb-0.5 block truncate">
                    {meta.label}
                  </span>
                  <h4 className="text-[11px] font-black uppercase leading-tight line-clamp-1">
                    {data?.musica || "Ver parada"}
                  </h4>
                  <p className="text-[10px] text-muted-foreground font-medium truncate">
                    {data?.artista || "Toque para abrir"}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    ),
  };

  const isEnabled = (key: string) =>
    key in config.sections &&
    (config.sections as Record<string, { enabled: boolean }>)[key].enabled;

  return (
    <div className="pb-24 px-4 pt-6 max-w-md mx-auto min-h-screen">
      {/* Header */}
      <header className="flex items-center justify-between mb-6 animate-in fade-in duration-500">
        <div className="flex items-center gap-3 min-w-0">
          <div className="size-12 shrink-0 rounded-full bg-primary/20 border border-primary/30 grid place-items-center overflow-hidden">
            {fotoUsuario && fotoUsuarioStage !== "falhou" ? (
              <img
                src={
                  fotoUsuarioStage === "raw" ? driveRawImg(fotoUsuario) : driveImg(fotoUsuario, 100)
                }
                className="size-12 rounded-full object-cover"
                alt={`Foto de ${nomeUsuario}`}
                referrerPolicy="no-referrer"
                loading="lazy"
                decoding="async"
                onError={() => setFotoUsuarioStage((s) => (s === "sized" ? "raw" : "falhou"))}
              />
            ) : (
              <User className="size-5 text-primary" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            {/* Sem truncate — quebra a linha em vez de cortar com "...",
                mas continua no mesmo tamanho/espaçamento de sempre. */}
            <p className="text-base font-black leading-tight break-words">Olá, {nomeUsuario}</p>
            <p className="text-[11px] uppercase font-bold text-muted-foreground tracking-[0.15em] mt-1">
              Empire <span className="text-primary">Hub</span>
            </p>
          </div>
        </div>
        {/* Prestígio/nível do jogador — no lugar do antigo botão de
            recarregar, redundante com o botão fixo na barra do topo. */}
        {meuNivel?.nivelAtual && (
          <div className="flex flex-col items-end gap-1 shrink-0 max-w-[112px]">
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-fundo-ambar-500-15 border border-linha-ambar-500-25 text-texto-ambar-400 text-[10px] font-black uppercase tracking-wide whitespace-nowrap">
              <Trophy className="size-3" aria-hidden="true" />
              Nv {meuNivel.nivelAtual.nivel}
            </span>
            <span className="text-[9px] font-bold text-muted-foreground text-right leading-tight break-words">
              {meuNivel.nivelAtual.nome}
            </span>
          </div>
        )}
      </header>

      <ActivityTicker />

      <SpotlightBannerCarousel />
      <PreSaveBannerCarousel />

      <section className="mb-10" aria-labelledby="lancamentos-recentes-h">
        <h2
          id="lancamentos-recentes-h"
          className="text-xs font-black uppercase tracking-[0.2em] mb-4"
        >
          Lançamentos Recentes
        </h2>

        {lancamentosRecentes.status === "loading" ? (
          <div className="flex gap-3 overflow-x-hidden">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="min-w-[140px] h-[10.5rem] rounded-[1.5rem] bg-superficie-1 animate-pulse"
              />
            ))}
          </div>
        ) : lancamentosRecentes.status === "ok" && lancamentosRecentes.data.length > 0 ? (
          <div
            ref={lancamentosScroll.ref}
            className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide -mx-4 px-4 snap-x cursor-grab active:cursor-grabbing select-none"
          >
            <StickyScrollArrowLeft
              show={lancamentosScroll.canScrollLeft}
              onClick={() => lancamentosScroll.scrollByAmount(-1)}
            />
            <StickyScrollArrowRight
              show={lancamentosScroll.canScrollRight}
              onClick={() => lancamentosScroll.scrollByAmount(1)}
            />
            {lancamentosRecentes.data.map((l) => (
              <Link
                key={l.id}
                to="/empire-play/forum"
                search={{ tab: l.tipo === "album" ? "albuns" : "musicas", id: l.id }}
                onClick={() => haptic.selection()}
                className="min-w-[140px] snap-center rounded-[1.5rem] overflow-hidden bg-superficie-1 border border-linha active:scale-95 transition-all"
              >
                <div className="aspect-square bg-secondary overflow-hidden">
                  <SmartImg
                    src={l.coverUrl}
                    size={300}
                    className="w-full h-full object-cover"
                    alt={l.titulo}
                    fallback={
                      <div className="w-full h-full grid place-items-center opacity-20">
                        <Music className="size-8" aria-hidden="true" />
                      </div>
                    }
                  />
                </div>
                <div className="p-2.5">
                  {/* Sem line-clamp/truncate — título completo sempre visível,
                      quebrando em mais linhas quando precisar, em vez de
                      cortar com reticências. */}
                  <h3 className="text-[11px] font-black uppercase leading-tight">{l.titulo}</h3>
                  <p className="text-[10px] text-muted-foreground font-bold mt-0.5">{l.artista}</p>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground/60 font-medium">
            Nenhum lançamento recente encontrado nos charts.
          </p>
        )}
      </section>

      <section className="mb-10" aria-labelledby="proximos-eventos-h">
        <h2 id="proximos-eventos-h" className="text-xs font-black uppercase tracking-[0.2em] mb-4">
          Próximos Eventos
        </h2>

        {proximosEventos.status === "loading" ? (
          <div className="flex flex-col gap-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-superficie-1 animate-pulse" />
            ))}
          </div>
        ) : proximosEventos.status === "ok" && proximosEventos.data.length > 0 ? (
          <div className="flex flex-col gap-2">
            {proximosEventos.data.map((ev) => (
              <Link
                key={ev.id}
                to={ev.linkTo as any}
                params={ev.linkParams as any}
                search={ev.linkSearch as any}
                onClick={() => haptic.selection()}
                className="flex items-center gap-3 rounded-xl bg-superficie-1 border border-linha px-3 py-2.5 active:scale-[0.98] transition-all"
              >
                <div className="shrink-0 size-9 rounded-lg bg-superficie-1 border border-linha grid place-items-center">
                  {ev.tipo === "show" ? (
                    <Music2 className="size-4 text-primary" aria-hidden="true" />
                  ) : (
                    <Tv className="size-4 text-primary" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-[11px] font-black uppercase leading-tight">{ev.titulo}</h3>
                  <p className="text-[10px] text-muted-foreground font-bold truncate mt-0.5">
                    {ev.subtitulo}
                  </p>
                </div>
                <div className="shrink-0 flex flex-col items-end gap-0.5 text-right">
                  <span className="flex items-center gap-1 text-[10px] font-black text-foreground/80">
                    <Calendar className="size-3" aria-hidden="true" />
                    {ev.data}
                  </span>
                  {ev.horario ? (
                    <span className="flex items-center gap-1 text-[10px] font-bold text-muted-foreground">
                      <Clock className="size-3" aria-hidden="true" />
                      {ev.horario}
                    </span>
                  ) : null}
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground/60 font-medium">
            Nenhum evento agendado no momento.
          </p>
        )}
      </section>

      {config.order.map((key) =>
        isEnabled(key) && sections[key] ? <div key={key}>{sections[key]()}</div> : null,
      )}

      <footer className="mt-12 text-center pb-6 border-t border-linha-2 pt-6">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/40">
          Empire Hub • Est. 2026
        </p>
      </footer>
    </div>
  );
}
