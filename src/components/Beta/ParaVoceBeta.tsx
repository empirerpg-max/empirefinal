import { Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { BookOpen, MessageSquareText, Music, Newspaper } from "lucide-react";
import { haptic, useTelegramUser } from "@/lib/telegram";
import { api, driveImg, type Artist, type ChartData, type NivelJogador } from "@/lib/api";
import { getStoredLogin } from "@/components/LoginScreen";
import { DEFAULT_HOME_CONFIG, type HomeConfig } from "@/lib/homeFlags";
import type { ProgramaTv } from "@/lib/beta/inicio";
import { SmartImg } from "@/components/SmartImg";
import { LoadErrorState } from "@/components/LoadErrorState";
import { ActivityTicker } from "@/components/ActivityTicker";
import { IconeP } from "@/components/CascaBeta/IconesPrototipo";
import { CronometroSemana } from "./CronometroSemana";
import { FaixaAoVivo } from "./FaixaAoVivo";
import { Prateleira } from "./Prateleira";
import { PrateleiraBanners } from "./PrateleiraBanners";

export type LoadState<T> = { status: "loading" } | { status: "error"; error: string } | { status: "ok"; data: T };

export interface LancamentoRecente {
  id: string;
  titulo: string;
  artista: string;
  coverUrl: string | null;
  dataIso: string;
  tipo?: "album" | "musica";
}

export interface ProximoEvento {
  id: string;
  tipo: "show" | "tv";
  titulo: string;
  subtitulo: string;
  data: string; // dd/mm/yyyy
  horario?: string; // HH:MM, só quando existe (TV)
  timestamp: number;
  linkTo: string;
  linkParams?: Record<string, string>;
  linkSearch?: Record<string, string>;
}

export interface SocialPostResumo {
  id: string;
  tipo: string;
  subtipo?: string;
  autor: string;
  handle?: string;
  avatar?: string;
  texto: string;
  media_url?: string;
  data: string;
}

export interface AcervoItem {
  id: string;
  tipo: "revista" | "entrevista";
  titulo: string;
  artista: string;
  capa?: string;
  data: string;
}

// Cores dos ícones de "Top por plataforma" (protótipo) e aba do /charts de cada uma.
const PLATAFORMAS: Record<string, { rotulo: string; cor: string; aba: "spotify" | "apple" | "youtube" | "albums" | "sales" }> = {
  spotify: { rotulo: "Spotify", cor: "#1db954", aba: "spotify" },
  apple_music: { rotulo: "Apple Music", cor: "#fc3c44", aba: "apple" },
  youtube: { rotulo: "YouTube", cor: "#ff0000", aba: "youtube" },
  billboard_200: { rotulo: "Billboard 200", cor: "#957af8", aba: "albums" },
  digital_sales: { rotulo: "Digital Sales", cor: "#3b82f6", aba: "sales" },
};

/** Seções que o painel Empire Admin liga/desliga e ordena; no protótipo as de charts vêm antes de Próximos eventos. */
const SECOES_DE_CHARTS = new Set(["billboard", "topPlataformas"]);

/**
 * O admin mudou a ordem das seções? Com a ordem padrão vale a do protótipo
 * (charts antes de Próximos eventos, Social e Imprensa no fim); com uma ordem
 * escolhida no painel, as quatro seções saem juntas exatamente nessa ordem.
 */
export function ordemPersonalizada(order: string[]): boolean {
  return order.join(",") !== DEFAULT_HOME_CONFIG.order.join(",");
}

/**
 * Início › Para você no visual do protótipo (fase V). Mesmos dados e destinos
 * da Início de hoje (index.tsx busca tudo e passa aqui); só o desenho e a
 * ordem mudam: Olá (com o nível) · banners · Ao vivo · cronômetro ·
 * Meus artistas · Lançamentos · Global 100 · Top por plataforma · Próximos eventos ·
 * atividade · No Social agora · Da Imprensa. As seções do painel respeitam
 * liga/desliga e, se o admin mudou a ordem, saem todas na ordem dele.
 */
export function ParaVoceBeta({
  nomeUsuario,
  meuNivel,
  programasTv,
  lancamentos,
  topCharts,
  eventos,
  postagens,
  acervo,
  config,
  aoTentarDeNovo,
}: {
  nomeUsuario: string;
  meuNivel: NivelJogador | null;
  programasTv: ProgramaTv[];
  lancamentos: LoadState<LancamentoRecente[]>;
  topCharts: Record<string, ChartData>;
  eventos: LoadState<ProximoEvento[]>;
  postagens: LoadState<SocialPostResumo[]>;
  acervo: LoadState<AcervoItem[]>;
  config: HomeConfig;
  aoTentarDeNovo: () => void;
}) {
  const ligada = (k: string) =>
    k in config.sections && (config.sections as Record<string, { enabled: boolean }>)[k].enabled;
  const secoes: Record<string, () => ReactNode> = {
    billboard: () => <SecaoGlobal100 data={topCharts.billboard_hot_100} />,
    topPlataformas: () => <SecaoPlataformas ids={Object.keys(config.sections.topPlataformas.links)} topCharts={topCharts} />,
    meusArtistas: () => <SecaoSocial postagens={postagens} aoTentarDeNovo={aoTentarDeNovo} />,
    acervoRecente: () => <SecaoImprensa acervo={acervo} aoTentarDeNovo={aoTentarDeNovo} />,
  };
  const personalizada = ordemPersonalizada(config.order);
  // Ordem do admin: todas juntas depois de Lançamentos. Padrão: a do protótipo.
  const daOrdem = (charts: boolean) =>
    config.order
      .filter((k) => (personalizada ? charts : SECOES_DE_CHARTS.has(k) === charts) && ligada(k) && secoes[k])
      .map((k) => <div key={k}>{secoes[k]()}</div>);

  return (
    <div className="pb-6">
      <div className="mx-4 mb-2.5 flex min-w-0 items-baseline justify-between gap-3">
        <p className="min-w-0 break-words text-[15px] font-[800]">Olá, {nomeUsuario}</p>
        {meuNivel?.nivelAtual && (
          // Nível/prestígio de hoje, em texto pequeno ao lado do "Olá".
          <span className="flex min-w-0 max-w-[55%] items-center gap-1 text-right text-[12px] font-bold text-[var(--p-muted)]">
            <IconeP nome="trophy" className="size-3.5 shrink-0 text-[#f59e0b]" />
            <span className="min-w-0 break-words">
              Nv {meuNivel.nivelAtual.nivel} · {meuNivel.nivelAtual.nome}
            </span>
          </span>
        )}
      </div>

      <PrateleiraBanners className="mb-1.5" />
      <FaixaAoVivo programas={programasTv} className="mx-4 my-3" />
      <CronometroSemana className="mx-4 mb-3" />

      <SecaoMeusArtistas />

      <TituloSecao id="lancamentos-recentes-h" titulo="Lançamentos recentes" link={{ rotulo: "Ver tudo", to: "/empire-play" }} />
      {lancamentos.status === "loading" ? (
        <EsqueletoPrateleira />
      ) : lancamentos.status === "ok" && lancamentos.data.length > 0 ? (
        <Prateleira rotulo="Lançamentos recentes">
          {lancamentos.data.map((l) => (
            <Link
              key={l.id}
              to="/empire-play/forum"
              search={{ tab: l.tipo === "album" ? "albuns" : "musicas", id: l.id }}
              onClick={() => haptic.selection()}
              className="w-[140px] min-w-0 text-left min-[700px]:w-[170px] min-[1000px]:w-[190px]"
            >
              <Capa src={l.coverUrl} alt={l.titulo} icone={<Music className="size-8 shrink-0" />} />
              {/* Título inteiro (quebra a linha em vez de "…", como hoje). */}
              <b className="mt-[7px] block break-words text-[13px] font-bold">{l.titulo}</b>
              <small className="block break-words text-[12px] text-[var(--p-muted)]">{l.artista}</small>
            </Link>
          ))}
        </Prateleira>
      ) : (
        <Vazio>Nenhum lançamento recente encontrado nos charts.</Vazio>
      )}

      {daOrdem(true)}

      <TituloSecao id="proximos-eventos-h" titulo="Próximos eventos" />
      {eventos.status === "loading" ? (
        <div className="mx-4 h-[124px] animate-pulse rounded-[18px] bg-[var(--p-surface)]" />
      ) : eventos.status === "ok" && eventos.data.length > 0 ? (
        <div className="p-group mx-4">
          {eventos.data.map((ev) => (
            <Link
              key={ev.id}
              to={ev.linkTo as any}
              params={ev.linkParams as any}
              search={ev.linkSearch as any}
              onClick={() => haptic.selection()}
              className="p-row"
            >
              <span className="grid size-[30px] shrink-0 place-items-center rounded-[8px] bg-[var(--p-surface2)] text-[var(--p-fg)]">
                <IconeP nome={ev.tipo === "show" ? "ticket" : "tv"} className="size-[17px] shrink-0" />
              </span>
              <span className="min-w-0 flex-1">
                <b className="block truncate font-bold">{ev.titulo}</b>
                <small className="block truncate text-[12.5px] text-[var(--p-muted)]">
                  {ev.subtitulo} · {ev.data}
                  {ev.horario ? ` ${ev.horario}` : ""}
                </small>
              </span>
              <IconeP nome="chev" className="size-[18px] shrink-0 text-[var(--p-muted)]" />
            </Link>
          ))}
        </div>
      ) : (
        <Vazio>Nenhum evento agendado no momento.</Vazio>
      )}

      <ActivityTicker aparencia="prototipo" className="mx-4 mt-[18px]" />

      {daOrdem(false)}
    </div>
  );
}

/** Título de seção do protótipo (`.h2`): 18/800 e link roxo 13/700 à direita. */
export function TituloSecao({
  id,
  titulo,
  link,
}: {
  id?: string;
  titulo: string;
  link?: { rotulo: string; to: string; search?: Record<string, string> };
}) {
  return (
    <div className="mx-4 mt-[22px] mb-2.5 flex min-w-0 items-baseline justify-between gap-2.5">
      <h2 id={id} className="p-h2 m-0 min-w-0">
        {titulo}
      </h2>
      {link && (
        <Link
          to={link.to as any}
          search={link.search as any}
          onClick={() => haptic.selection()}
          // Protótipo: o texto do link termina 8 px depois da margem de 16 (como medido no par).
          className="p-link -my-3 -mr-3 shrink-0 rounded-[10px] py-3 pr-1 pl-2"
        >
          {link.rotulo}
        </Link>
      )}
    </div>
  );
}

function Capa({
  src,
  alt,
  icone,
  className = "aspect-square",
}: {
  src?: string | null;
  alt: string;
  icone: ReactNode;
  className?: string;
}) {
  return (
    <span className={`block w-full overflow-hidden rounded-[18px] bg-[var(--p-surface2)] ${className}`}>
      <SmartImg
        src={src}
        size={400}
        className="size-full object-cover"
        alt={alt}
        fallback={<span className="grid size-full place-items-center text-[var(--p-muted)]">{icone}</span>}
      />
    </span>
  );
}

function Vazio({ children }: { children: ReactNode }) {
  return <p className="mx-4 text-[12.5px] text-[var(--p-muted)]">{children}</p>;
}

function EsqueletoPrateleira({ largo = false }: { largo?: boolean }) {
  return (
    <div className="flex gap-3 overflow-hidden px-4">
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className={`shrink-0 animate-pulse rounded-[18px] bg-[var(--p-surface)] ${largo ? "h-[130px] w-[230px]" : "size-[140px]"}`}
        />
      ))}
    </div>
  );
}

function SecaoGlobal100({ data }: { data?: ChartData }) {
  return (
    <section aria-labelledby="billboard-h">
      <TituloSecao id="billboard-h" titulo="Global 100 · #1" link={{ rotulo: "Charts", to: "/charts", search: { tab: "hot100" } }} />
      <Link
        to="/charts"
        search={{ tab: "hot100" }}
        onClick={() => haptic.light()}
        className="mx-4 flex min-w-0 items-center gap-3 rounded-[22px] bg-[var(--p-surface)] p-3 text-left"
      >
        <span className="size-16 shrink-0 overflow-hidden rounded-[10px] bg-[var(--p-surface2)]">
          <SmartImg
            src={data?.foto}
            size={200}
            className="size-full object-cover"
            alt={data?.musica ? `Capa: ${data.musica}` : "Global 100"}
            fallback={<span className="grid size-full place-items-center text-[var(--p-muted)]"><IconeP nome="chart" className="size-6 shrink-0" /></span>}
          />
        </span>
        <span className="min-w-0 flex-1">
          <b className="block truncate font-bold">{data?.musica || "Ver Global 100"}</b>
          <span className="block truncate text-[12.5px] text-[var(--p-muted)]">{data?.artista || "Dados semanais"}</span>
        </span>
        <span className="p-badge shrink-0 bg-[var(--p-surface2)]">Esta semana</span>
      </Link>
    </section>
  );
}

function SecaoPlataformas({ ids, topCharts }: { ids: string[]; topCharts: Record<string, ChartData> }) {
  const itens = ids.filter((id) => PLATAFORMAS[id]);
  if (itens.length === 0) return null;
  return (
    <section aria-labelledby="platforms-h">
      <TituloSecao id="platforms-h" titulo="Top por plataforma" link={{ rotulo: "Charts", to: "/charts" }} />
      <div className="p-group mx-4">
        {itens.map((id) => {
          const meta = PLATAFORMAS[id];
          const d = topCharts[id];
          return (
            <Link
              key={id}
              to="/charts"
              search={{ tab: meta.aba }}
              onClick={() => haptic.light()}
              aria-label={`Abrir parada ${meta.rotulo}`}
              className="p-row"
            >
              <span className="grid size-[30px] shrink-0 place-items-center rounded-[8px] text-white" style={{ background: meta.cor }}>
                <IconeP nome="music" className="size-[17px] shrink-0" />
              </span>
              <span className="min-w-0 flex-1">
                <b className="block truncate font-bold">{meta.rotulo}</b>
                <small className="block truncate text-[12.5px] text-[var(--p-muted)]">
                  {d?.musica ? `#1 ${d.musica}${d.artista ? ` · ${d.artista}` : ""}` : "Toque para abrir"}
                </small>
              </span>
              <IconeP nome="chev" className="size-[18px] shrink-0 text-[var(--p-muted)]" />
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function SecaoSocial({ postagens, aoTentarDeNovo }: { postagens: LoadState<SocialPostResumo[]>; aoTentarDeNovo: () => void }) {
  return (
    <section aria-labelledby="ultimas-postagens-h">
      <TituloSecao id="ultimas-postagens-h" titulo="No Social agora" link={{ rotulo: "Abrir", to: "/social" }} />
      {postagens.status === "loading" ? (
        <EsqueletoPrateleira largo />
      ) : postagens.status === "error" ? (
        <div className="mx-4">
          <LoadErrorState onRetry={aoTentarDeNovo} />
        </div>
      ) : postagens.data.length === 0 ? (
        <Vazio>Nenhuma publicação ainda. Poste como um dos seus artistas no Social pra aparecer aqui.</Vazio>
      ) : (
        <Prateleira rotulo="No Social agora">
          {postagens.data.map((p) => {
            const news = p.tipo === "News";
            return (
              <Link
                key={p.id}
                to="/social"
                search={{ postId: p.id }}
                onClick={() => haptic.selection()}
                className="w-[230px] min-w-0 text-left min-[1000px]:w-[300px]"
              >
                <span className="relative block h-[130px] w-full overflow-hidden rounded-[18px] bg-[var(--p-surface2)] min-[1000px]:h-[170px]">
                  {p.media_url ? (
                    <SmartImg src={p.media_url} size={400} className="size-full object-cover" alt={p.autor} />
                  ) : (
                    // Post só de texto: o texto vai no cartão (como hoje).
                    <span className="line-clamp-5 block p-3 text-[12.5px] leading-snug">{p.texto}</span>
                  )}
                  {news && (
                    <span className="absolute top-2 left-2 grid size-6 place-items-center rounded-full bg-black/60">
                      <Newspaper className="size-3 shrink-0" aria-hidden="true" />
                    </span>
                  )}
                </span>
                <b className="mt-[7px] block truncate text-[13px] font-bold">{news ? p.texto : p.handle ? `@${p.handle}` : p.autor}</b>
                <small className="block truncate text-[12px] text-[var(--p-muted)]">{news ? `News · ${p.autor}` : p.tipo}</small>
              </Link>
            );
          })}
        </Prateleira>
      )}
    </section>
  );
}

function SecaoImprensa({ acervo, aoTentarDeNovo }: { acervo: LoadState<AcervoItem[]>; aoTentarDeNovo: () => void }) {
  return (
    <section aria-labelledby="acervo-recente-h">
      <TituloSecao id="acervo-recente-h" titulo="Da Imprensa" link={{ rotulo: "Abrir", to: "/acervo" }} />
      {acervo.status === "loading" ? (
        <EsqueletoPrateleira />
      ) : acervo.status === "error" ? (
        <div className="mx-4">
          <LoadErrorState onRetry={aoTentarDeNovo} />
        </div>
      ) : acervo.data.length === 0 ? (
        <Vazio>Nada publicado ainda. Publique uma revista ou entrevista no Acervo pra aparecer aqui.</Vazio>
      ) : (
        <Prateleira rotulo="Da Imprensa">
          {acervo.data.map((item) => {
            const Icone = item.tipo === "revista" ? BookOpen : MessageSquareText;
            return (
              <Link
                key={item.id}
                to="/acervo"
                onClick={() => haptic.selection()}
                className="w-[140px] min-w-0 text-left min-[700px]:w-[170px] min-[1000px]:w-[190px]"
              >
                <Capa src={item.capa} alt={item.titulo} icone={<Icone className="size-7 shrink-0" />} />
                <b className="mt-[7px] block truncate text-[13px] font-bold">{item.titulo}</b>
                <small className="block truncate text-[12px] text-[var(--p-muted)]">
                  {item.tipo === "revista" ? "Revista" : "Entrevista"}
                  {item.artista ? ` · ${item.artista}` : ""}
                </small>
              </Link>
            );
          })}
        </Prateleira>
      )}
    </section>
  );
}

/**
 * "Meus artistas" do protótipo: círculos de 96 com o nome; tocar abre a
 * página do artista de hoje; "Gerenciar" abre o Meu Império. Mesma fonte do
 * Meu Império (`api.meusArtistas`). Some enquanto carrega, se der erro ou se o
 * jogador não tiver artistas.
 */
function SecaoMeusArtistas() {
  const { user } = useTelegramUser();
  const [artistas, setArtistas] = useState<Artist[]>([]);
  useEffect(() => {
    if (!user || user.id === "guest") {
      setArtistas([]);
      return;
    }
    let vivo = true;
    api
      .meusArtistas(user.id, getStoredLogin()?.usuario)
      .then((d) => vivo && setArtistas(Array.isArray(d) ? d : []))
      .catch(() => vivo && setArtistas([]));
    return () => {
      vivo = false;
    };
  }, [user]);
  if (artistas.length === 0) return null;
  return (
    <section aria-labelledby="meus-artistas-h">
      <TituloSecao id="meus-artistas-h" titulo="Meus artistas" link={{ rotulo: "Gerenciar", to: "/perfil" }} />
      <Prateleira rotulo="Meus artistas">
        {artistas.map((a) => (
          <Link
            key={a.nome}
            to="/artistas/$nome"
            params={{ nome: a.nome }}
            onClick={() => haptic.selection()}
            className="w-24 min-w-0 text-center"
          >
            <FotoArtista foto={a.foto} />
            <b className="mt-[7px] block truncate text-[13px] font-bold">{a.nome}</b>
          </Link>
        ))}
      </Prateleira>
    </section>
  );
}

/** Foto redonda de 96 do artista; sem foto (ou se falhar), círculo vazio. */
function FotoArtista({ foto }: { foto?: string }) {
  const [falhou, setFalhou] = useState(false);
  if (!foto || falhou) return <span className="block size-24 rounded-full bg-[var(--p-surface2)]" aria-hidden="true" />;
  return (
    <img
      src={driveImg(foto, 200)}
      alt=""
      loading="lazy"
      draggable={false}
      referrerPolicy="no-referrer"
      onError={() => setFalhou(true)}
      className="size-24 rounded-full bg-[var(--p-surface2)] object-cover"
    />
  );
}
