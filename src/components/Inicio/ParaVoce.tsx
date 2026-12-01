import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import { Music } from "lucide-react";
import { api, driveImg } from "@/lib/api";
import { useTelegramUser, haptic } from "@/lib/telegram";
import { getStoredLogin } from "@/components/LoginScreen";
import { LoadErrorState } from "@/components/LoadErrorState";
import { ActivityTicker } from "@/components/ActivityTicker";
import { SmartImg } from "@/components/SmartImg";
import { IconeProto } from "@/components/Casca/IconeProto";
import { useHomeConfig } from "@/lib/homeFlags";
import { useJogador } from "@/hooks/useJogador";
import { useMovimento } from "@/hooks/useMovimento";
import { chaveInicio, useDadosInicio } from "@/hooks/useDadosInicio";
import { opcoesConsulta } from "@/lib/consultas";
import { agoraServidor } from "@/lib/relogio";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { montarPraFazer } from "@/lib/inicio/praFazer";
import { ordemParaVoce, type SecaoParaVoce } from "@/lib/inicio/ordem";
import { PLATFORM_META } from "@/lib/inicio/plataformas";
import {
  lerAcervo,
  lerLancamentosRecentes,
  lerPostagens,
  lerShowsGlobais,
  montarProximosEventos,
  textoEvento,
} from "@/lib/inicio/leituras";
import { CronometroSemana } from "./CronometroSemana";
import { Secao } from "./Secao";
import { Cartao, EsqueletoPrateleira, Prateleira, Vazio, degradeDe } from "./Prateleira";
import { PrateleiraBanners } from "./PrateleiraBanners";
import { FaixaAoVivo } from "./FaixaAoVivo";
import { EsqueletoPraFazer, ListaPraFazer } from "./ListaPraFazer";

const CATALOGO = { ...opcoesConsulta("catalogo"), retry: false } as const;

type Estado = "carregando" | "ok" | "erro";
/** Uma seção desenhada: estado (vai no `data-estado`) e o conteúdo; `null` = a seção some. */
type Desenho = { estado: Estado; no: ReactNode } | null;

/** Estado de uma consulta: com dado = ok; sem dado e falhou = erro; senão carregando. */
const estadoDe = (q: { data?: unknown; isError: boolean }): Estado =>
  q.data !== undefined ? "ok" : q.isError ? "erro" : "carregando";

const erro = (recarregar: () => void) => (
  <div className="mx-4">
    <LoadErrorState compacto onRetry={recarregar} />
  </div>
);

/** Linhas de esqueleto no formato do `.group` (ícone quadrado + 2 linhas). */
function EsqueletoGrupo({ n }: { n: number }) {
  return (
    <div aria-hidden="true" className="mx-4 divide-y divide-linha overflow-hidden rounded-[18px] bg-superficie-1">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-3.5 py-3">
          <span className="size-[30px] shrink-0 animate-pulse rounded-[8px] bg-superficie-2" />
          <span className="min-w-0 flex-1 space-y-1.5">
            <span className="block h-3.5 w-2/5 animate-pulse rounded bg-superficie-2" />
            <span className="block h-3 w-3/5 animate-pulse rounded bg-superficie-2" />
          </span>
        </div>
      ))}
    </div>
  );
}

const CLASSE_LINHA =
  "flex w-full min-w-0 items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-superficie-2";

/** Linha do `.group` (protótipo `.row`): ícone quadrado de 30 px, título 700, apoio 12,5 px e `›`. */
function Linha({
  icone,
  titulo,
  apoio,
  para,
}: {
  icone: ReactNode;
  titulo: string;
  apoio: string;
  para: { to: string; params?: Record<string, string>; search?: Record<string, string> };
}) {
  return (
    <Link
      to={para.to as string}
      params={para.params as never}
      search={(para.search ?? {}) as never}
      onClick={() => haptic.selection()}
      className={CLASSE_LINHA}
    >
      {icone}
      <span className="min-w-0 flex-1">
        <b className="block truncate text-[15px] font-bold">{titulo}</b>
        <small className="block truncate text-[12.5px] text-texto-secundario">{apoio}</small>
      </span>
      <IconeProto nome="chev" className="size-[18px] shrink-0 text-texto-secundario" />
    </Link>
  );
}

/**
 * Início › Para você do Beta (protótipo `inicio()`, aba "voce"): "Olá", e as
 * seções na ordem de `ordemParaVoce` (U8). Cada seção lê sozinha e tem o seu
 * esqueleto, vazio e erro: uma leitura que falha não derruba as outras e a
 * primeira pintura não espera nenhuma.
 */
export function ParaVoce() {
  const { jogador, carregado } = useJogador();
  const jogadorId = jogador?.id ?? null;
  const { user } = useTelegramUser();
  const nome = getStoredLogin()?.nome || user?.name || "Visitante";
  const config = useHomeConfig();
  const { item } = useMovimento();
  // Mesmo id que o Meu Império passa para os artistas (o login; com "Vendo
  // como", o do jogador visto — a troca recarrega a página).
  const dados = useDadosInicio(jogadorId);
  const praFazer = montarPraFazer(dados.entrada);

  const charts = useQuery({ queryKey: chaveInicio("charts", null), queryFn: () => api.topCharts({ lancarErro: true }), ...CATALOGO });
  const lancamentos = useQuery({ queryKey: chaveInicio("lancamentos", null), queryFn: lerLancamentosRecentes, ...CATALOGO });
  const postagens = useQuery({ queryKey: chaveInicio("postagens", null), queryFn: lerPostagens, ...CATALOGO });
  const acervo = useQuery({ queryKey: chaveInicio("acervo", null), queryFn: lerAcervo, ...CATALOGO });
  const shows = useQuery({ queryKey: chaveInicio("shows", null), queryFn: lerShowsGlobais, ...CATALOGO });

  const abrirGerenciar = () => (window as any).setShowLinkModal?.(true);

  const desenhos: Record<SecaoParaVoce, () => Desenho> = {
    banners: () => ({ estado: "ok", no: <PrateleiraBanners /> }),

    aoVivo: () => (dados.aoVivo ? { estado: "ok", no: <FaixaAoVivo aoVivo={dados.aoVivo} /> } : null),

    cronometro: () => ({ estado: "ok", no: <CronometroSemana /> }),

    praFazer: () => {
      const estado: Estado | null = praFazer.length ? "ok" : dados.carregando ? "carregando" : dados.erro ? "erro" : null;
      if (!estado) return null;
      return {
        estado,
        no: (
          <Secao titulo="Pra fazer hoje">
            {estado === "ok" ? (
              <ListaPraFazer itens={praFazer} />
            ) : estado === "carregando" ? (
              <EsqueletoPraFazer />
            ) : (
              erro(dados.recarregar)
            )}
          </Secao>
        ),
      };
    },

    meusArtistas: () => {
      const m = dados.meusArtistas;
      // Sem jogador (depois de ler o login): sem artistas, não espera leitura nenhuma.
      const estado: Estado = m.dados ? "ok" : m.erro ? "erro" : !carregado || (jogadorId && m.carregando) ? "carregando" : "ok";
      const lista = m.dados ?? [];
      return {
        estado,
        no: (
          <Secao titulo="Meus artistas" acao={{ rotulo: "Gerenciar", onClick: abrirGerenciar }}>
            {estado === "carregando" ? (
              <div aria-hidden="true" className="flex gap-3 overflow-hidden px-4 pb-1">
                {[0, 1].map((k) => (
                  <div key={k} className="w-24 shrink-0">
                    <div className="size-24 animate-pulse rounded-full bg-superficie-1" />
                    <div className="mx-auto mt-2 h-3 w-16 animate-pulse rounded bg-superficie-1" />
                  </div>
                ))}
              </div>
            ) : estado === "erro" ? (
              erro(dados.recarregar)
            ) : lista.length === 0 ? (
              <Vazio>Você ainda não tem artistas.</Vazio>
            ) : (
              <Prateleira rotulo="Meus artistas">
                {lista.map((a) => (
                  <Link
                    key={a.nome}
                    to="/artistas/$nome"
                    params={{ nome: a.nome }}
                    onClick={() => haptic.selection()}
                    className={`block w-24 min-w-0 text-center ${CLASSE_TOQUE}`}
                  >
                    <span className="block size-24 overflow-hidden rounded-full bg-superficie-1">
                      <SmartImg
                        src={a.foto ? driveImg(a.foto, 200) : null}
                        alt=""
                        className="size-full object-cover"
                        fallback={<span className="block size-full" style={{ background: degradeDe(a.nome) }} />}
                      />
                    </span>
                    <b className="mt-[7px] line-clamp-2 break-words text-[13px] font-bold">{a.nome}</b>
                  </Link>
                ))}
              </Prateleira>
            )}
          </Secao>
        ),
      };
    },

    lancamentos: () => {
      const estado = estadoDe(lancamentos);
      const lista = lancamentos.data ?? [];
      return {
        estado,
        no: (
          <Secao titulo="Lançamentos recentes" acao={{ rotulo: "Ver tudo", to: "/empire-play" }}>
            {estado === "carregando" ? (
              <EsqueletoPrateleira />
            ) : estado === "erro" ? (
              erro(() => void lancamentos.refetch())
            ) : lista.length === 0 ? (
              <Vazio>Nenhum lançamento recente.</Vazio>
            ) : (
              <Prateleira rotulo="Lançamentos recentes">
                {lista.map((l) => (
                  <Cartao
                    key={l.id}
                    capa={l.coverUrl}
                    rotuloCapa={l.titulo}
                    titulo={l.titulo}
                    apoio={l.artista}
                    para={{ to: "/empire-play/forum", search: { tab: l.tipo === "album" ? "albuns" : "musicas", id: l.id } }}
                  />
                ))}
              </Prateleira>
            )}
          </Secao>
        ),
      };
    },

    global100: () => {
      const estado = estadoDe(charts);
      const n1 = charts.data?.billboard_hot_100 as
        | (NonNullable<typeof charts.data>[string] & { semanasNoTopo?: number; variacao?: string })
        | undefined;
      return {
        estado,
        no: (
          <Secao titulo="Global 100 · #1" acao={{ rotulo: "Charts", to: "/charts", search: { tab: "hot100" } }}>
            {estado === "carregando" ? (
              <div aria-hidden="true" className="mx-4 flex items-center gap-3 rounded-[22px] bg-superficie-1 p-3">
                <span className="size-16 shrink-0 animate-pulse rounded-[10px] bg-superficie-2" />
                <span className="min-w-0 flex-1 space-y-1.5">
                  <span className="block h-3.5 w-2/5 animate-pulse rounded bg-superficie-2" />
                  <span className="block h-3 w-3/5 animate-pulse rounded bg-superficie-2" />
                </span>
              </div>
            ) : estado === "erro" ? (
              erro(() => void charts.refetch())
            ) : !n1?.musica ? (
              <Vazio>O Global 100 desta semana ainda não saiu.</Vazio>
            ) : (
              <Link
                to="/charts"
                search={{ tab: "hot100" } as never}
                onClick={() => haptic.light()}
                className={`mx-4 flex min-w-0 items-center gap-3 rounded-[22px] bg-superficie-1 p-3 ${CLASSE_TOQUE}`}
              >
                <span className="block size-16 shrink-0 overflow-hidden rounded-[10px]">
                  <SmartImg
                    src={n1.foto || null}
                    size={200}
                    alt=""
                    className="size-full object-cover"
                    fallback={<span className="block size-full" style={{ background: degradeDe(n1.musica) }} />}
                  />
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-[15px] font-bold">{n1.musica}</b>
                  <small className="block truncate text-[12.5px] text-texto-secundario">
                    {n1.artista}
                    {n1.semanasNoTopo ? ` · ${n1.semanasNoTopo}ª semana no topo` : ""}
                  </small>
                </span>
                {n1.variacao && (
                  <span className="shrink-0 rounded-full bg-superficie-2 px-2 py-[3px] text-[10.5px] font-bold uppercase tracking-[0.04em]">
                    {n1.variacao}
                  </span>
                )}
              </Link>
            )}
          </Secao>
        ),
      };
    },

    topPlataformas: () => {
      const ids = Object.keys(config.sections.topPlataformas.links).filter((id) => PLATFORM_META[id]);
      if (!ids.length) return null;
      const estado = estadoDe(charts);
      return {
        estado,
        no: (
          <Secao titulo="Top por plataforma" acao={{ rotulo: "Charts", to: "/charts" }}>
            {estado === "carregando" ? (
              <EsqueletoGrupo n={ids.length} />
            ) : estado === "erro" ? (
              erro(() => void charts.refetch())
            ) : (
              <div className="mx-4 min-w-0 divide-y divide-linha overflow-hidden rounded-[18px] bg-superficie-1">
                {ids.map((id) => {
                  const meta = PLATFORM_META[id];
                  const d = charts.data?.[id];
                  return (
                    <Linha
                      key={id}
                      icone={
                        <span
                          className="grid size-[30px] shrink-0 place-items-center rounded-[8px] text-white"
                          style={{ background: meta.fundo }}
                        >
                          {/* Protótipo: o mesmo ícone de música em todas, na cor de cada plataforma. */}
                          <Music className="size-[17px]" aria-hidden="true" />
                        </span>
                      }
                      titulo={meta.label}
                      apoio={d?.musica ? `#1 ${d.musica} · ${d.artista}` : "Toque para abrir"}
                      para={{ to: "/charts", search: { tab: meta.chartsTab } }}
                    />
                  );
                })}
              </div>
            )}
          </Secao>
        ),
      };
    },

    eventos: () => {
      const tv = dados.programasTV;
      // Espera só leituras que estão de fato em andamento (uma consulta
      // desligada não segura a seção no esqueleto).
      const estado: Estado =
        shows.isError && tv.erro ? "erro" : shows.isLoading || tv.carregando ? "carregando" : "ok";
      const programas = (tv.dados ?? []).filter((p) => !!p.data);
      const eventos = estado === "ok" ? montarProximosEventos(shows.data, { success: true, data: programas }) : [];
      const agora = agoraServidor();
      return {
        estado,
        no: (
          <Secao titulo="Próximos eventos">
            {estado === "carregando" ? (
              <EsqueletoGrupo n={2} />
            ) : estado === "erro" ? (
              erro(() => {
                void shows.refetch();
                dados.recarregar();
              })
            ) : eventos.length === 0 ? (
              <Vazio>Nenhum evento agendado no momento.</Vazio>
            ) : (
              <div className="mx-4 min-w-0 divide-y divide-linha overflow-hidden rounded-[18px] bg-superficie-1">
                {eventos.map((ev) => {
                  const t = textoEvento(ev, agora);
                  return (
                    <Linha
                      key={ev.id}
                      icone={
                        <span className="grid size-[30px] shrink-0 place-items-center rounded-[8px] bg-superficie-2 text-foreground">
                          <IconeProto nome={ev.tipo === "tv" ? "tv" : "ticket"} className="size-[17px]" />
                        </span>
                      }
                      titulo={t.titulo}
                      apoio={t.apoio}
                      para={{ to: ev.linkTo, params: ev.linkParams, search: ev.linkSearch }}
                    />
                  );
                })}
              </div>
            )}
          </Secao>
        ),
      };
    },

    ticker: () => ({ estado: "ok", no: <ActivityTicker variante="linha" /> }),

    social: () => {
      const estado = estadoDe(postagens);
      const lista = postagens.data ?? [];
      return {
        estado,
        no: (
          <Secao titulo="No Social agora" acao={{ rotulo: "Abrir", to: "/social" }}>
            {estado === "carregando" ? (
              <EsqueletoPrateleira largo n={2} />
            ) : estado === "erro" ? (
              erro(() => void postagens.refetch())
            ) : lista.length === 0 ? (
              <Vazio>Nenhuma publicação ainda.</Vazio>
            ) : (
              <Prateleira rotulo="No Social agora" largo>
                {lista.map((p) => (
                  <Cartao
                    key={p.id}
                    capa={p.media_url}
                    rotuloCapa={p.texto}
                    titulo={`@${p.handle || p.autor}`}
                    apoio={p.texto}
                    para={{ to: "/social", search: { postId: p.id } }}
                  />
                ))}
              </Prateleira>
            )}
          </Secao>
        ),
      };
    },

    imprensa: () => {
      const estado = estadoDe(acervo);
      const lista = acervo.data ?? [];
      return {
        estado,
        no: (
          <Secao titulo="Da Imprensa" acao={{ rotulo: "Abrir", to: "/acervo" }}>
            {estado === "carregando" ? (
              <EsqueletoPrateleira />
            ) : estado === "erro" ? (
              erro(() => void acervo.refetch())
            ) : lista.length === 0 ? (
              <Vazio>Nada publicado ainda.</Vazio>
            ) : (
              <Prateleira rotulo="Da Imprensa">
                {lista.map((it) => (
                  <Cartao
                    key={it.id}
                    capa={it.capa}
                    rotuloCapa={it.titulo}
                    titulo={it.titulo}
                    apoio={it.tipo === "revista" ? "Revista" : "Entrevista"}
                    para={{ to: "/acervo" }}
                  />
                ))}
              </Prateleira>
            )}
          </Secao>
        ),
      };
    },
  };

  return (
    <div data-paravoce className="min-w-0 pb-6 min-[1000px]:px-4">
      {/* Protótipo: 18 px da pílula até o "Olá" (margem 14 + padding 4 das pílulas); a fileira da casca deixa 11,5. */}
      <p className="mx-4 mb-2.5 mt-[6.5px] text-[15px] font-extrabold">Olá, {nome}</p>
      {ordemParaVoce(config).map((s, i) => {
        const d = desenhos[s]();
        if (!d) return null;
        // Cascata pela posição na ordem (fixa): uma seção que aparece depois
        // (ex.: Ao vivo) não muda a animação das outras no meio do caminho.
        const c = item(i);
        return (
          <motion.div key={s} data-secao={s} data-estado={d.estado} initial={c.initial as any} animate={c.animate as any}>
            {d.no}
          </motion.div>
        );
      })}
    </div>
  );
}
