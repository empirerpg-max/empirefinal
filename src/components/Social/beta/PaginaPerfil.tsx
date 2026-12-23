// Página de perfil única por artista (fase 4, Task 13; spec 5.6.2). Uma página por artista: a rede troca aqui (Instagram |
// Twitter | TikTok) sem navegar (só o `?rede=` da URL muda, por replaceState), abre na rede do post de onde se veio, e o voltar
// leva à tela anterior (a página é uma rota, não uma camada). "Mensagem" saiu (decisão do dono).
import { useEffect, useMemo, useState } from "react";
import { fecharCamadasEDepois } from "@/hooks/useHistoryOverlay";
import { AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { opcoesConsulta } from "@/lib/consultas";
import { haptic } from "@/lib/telegram";
import { ScrollRow } from "@/components/ScrollRow";
import { classePilula, IndicadorPilula, RotuloPilula } from "@/components/Casca/FileiraSecao";
import { EsqueletoTela } from "@/components/Casca/EsqueletoTela";
import { TikTokViewer } from "@/components/Social/TikTokViewer";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { paginasEmLista } from "@/lib/social/feed";
import { gradienteDoArtista } from "@/lib/social/artistaCor";
import { formatarSeguidores } from "@/lib/social/seguidores";
import { abasDaRede, bioDoPerfil, ehPerfilDeMidia, postsDaAba, redeInicial, REDES_PERFIL, type AbaPerfil, type PerfilSocialApi, type RedeSocial } from "@/lib/social/perfil";
import type { Post } from "@/lib/social/tipos";
import { AvatarSocial } from "./AvatarSocial";
import { AbasDoPerfil, type RespostaPerfil } from "./AbasDoPerfil";
import { SigaTambem, sugestoesSigaTambem } from "./SigaTambem";
import { FolhaComentarios } from "./FolhaComentarios";
import { FolhaCurtidasReais } from "./FolhaCurtidasReais";
import { TelaPost } from "./TelaPost";
import { useRepostar } from "./useRepostar";
import { useAcoesPost } from "./useAcoesPost";
import { useContextoSocial } from "./useContextoSocial";
import { useSeguirPerfil } from "./useSeguirPerfil";
import type { ContextoSocial } from "./contexto";

const norm = (s: string) => (s || "").trim().toLowerCase();
const POR_PAGINA = 30;

export function PaginaPerfil({ artista, redeDaUrl }: { artista: string; redeDaUrl?: RedeSocial }) {
  const navigate = useNavigate();
  const router = useRouter();
  const social = useContextoSocial();
  const { ativo, meusNomes, profiles, myTgId } = social;
  const perfisDoArtista = useMemo(() => (profiles as PerfilSocialApi[]).filter((p) => norm(p.artista) === norm(artista)), [profiles, artista]);
  const [escolhida, setEscolhida] = useState<RedeSocial | null>(null);
  const rede = escolhida ?? redeInicial(redeDaUrl, perfisDoArtista);
  const [abaEscolhida, setAbaEscolhida] = useState<{ rede: RedeSocial; aba: AbaPerfil } | null>(null);
  const aba: AbaPerfil = abaEscolhida && abaEscolhida.rede === rede ? abaEscolhida.aba : rede ? abasDaRede(rede)[0] : "Posts";
  const perfil = rede ? perfisDoArtista.find((p) => norm(p.rede) === norm(rede)) : undefined;
  const nomeCanonico = perfisDoArtista[0]?.artista ?? artista;
  const meuArtista = meusNomes.has(nomeCanonico);
  const midia = !!perfil && ehPerfilDeMidia(perfil);

  // A bio é a que o jogador configurou no perfil da rede; a biografia do artista é só da página do artista (pedido do dono 22/12).
  const bio = bioDoPerfil(perfil?.bio);

  const [comentarios, setComentarios] = useState<Post | null>(null);
  const [telaPost, setTelaPost] = useState<Post | null>(null);
  const [curtidasReais, setCurtidasReais] = useState<Post | null>(null);
  const [tiktok, setTiktok] = useState<{ ids: string[]; start: number } | null>(null);
  const ctx: ContextoSocial = {
    myTgId, userId: myTgId, admin: social.admin, ativo: ativo ? { nome: ativo.nome, foto: ativo.foto } : null, meusNomes, profiles,
    abrirComentarios: setComentarios, editarPost: () => {}, abrirFoto: () => {},
    abrirTikTok: (ids, start) => setTiktok({ ids, start }),
    abrirPerfil: (a, r) => void navigate({ to: "/social/perfil/$artista", params: { artista: a }, search: r ? { rede: r } : {} } as never),
  };
  const seguir = useSeguirPerfil(ctx);

  // ---- cabeçalho: contagens do servidor (posts reais, seguidores e seguindo); sem a resposta, o que a lista de perfis já tem
  const cab = useQuery({
    queryKey: ["social", "perfil", norm(artista), norm(rede ?? ""), norm(ativo?.nome ?? "")],
    enabled: !!rede && !!perfil && !!ativo,
    queryFn: () => (api as any).perfilSocial({ artista: nomeCanonico, rede, como: meuArtista || !midia ? ativo?.nome : undefined }),
    ...opcoesConsulta("social"),
  });
  const contagens = cab.data?.contagens;

  // ---- posts do artista nesta rede (30 por página, mais recentes primeiro)
  const consulta = useInfiniteQuery({
    queryKey: ["social", "feed", "perfil", norm(artista), norm(rede ?? "")],
    enabled: !!rede && !!perfil,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      const data = await (api as any).listarPostsSocial({ autor: nomeCanonico, rede, ordem: "data", limite: POR_PAGINA, cursor: pageParam ?? undefined });
      if (!Array.isArray(data?.itens)) throw new Error("resposta inválida");
      return data as { itens: Post[]; proximoCursor: string | null };
    },
    getNextPageParam: (u) => u.proximoCursor ?? undefined,
    ...opcoesConsulta("social"),
  });
  // ---- Marcados: os posts mais recentes de TODAS as redes (a busca pelo @ é feita aqui, sobre os 100 últimos)
  const marcados = useInfiniteQuery({
    queryKey: ["social", "feed", "marcados", norm(perfil?.handle ?? "")],
    enabled: aba === "Marcados" && !!perfil?.handle,
    initialPageParam: null as string | null,
    queryFn: async () => {
      const data = await (api as any).listarPostsSocial({ ordem: "data", limite: 100 });
      if (!Array.isArray(data?.itens)) throw new Error("resposta inválida");
      return data as { itens: Post[]; proximoCursor: string | null };
    },
    getNextPageParam: () => undefined,
    ...opcoesConsulta("social"),
  });
  // ---- Curtidas/Curtidos: do servidor (curtidas do artista nesta rede)
  const ehCurtidas = aba === "Curtidas" || aba === "Curtidos";
  const curtidas = useInfiniteQuery({
    queryKey: ["social", "feed", "curtidas", norm(artista), norm(rede ?? "")],
    enabled: ehCurtidas && !!rede && !!perfil,
    initialPageParam: null as string | null,
    queryFn: async () => {
      const r = await (api as any).atividadePerfilSocial({ artista: nomeCanonico, rede, aba });
      if (!r?.ok || !Array.isArray(r.posts)) throw new Error("resposta inválida");
      return { itens: r.posts as Post[], proximoCursor: null };
    },
    getNextPageParam: () => undefined,
    ...opcoesConsulta("social"),
  });
  const respostas = useQuery({
    queryKey: ["social", "perfil-respostas", norm(artista), norm(rede ?? "")],
    enabled: aba === "Respostas" && !!rede && !!perfil,
    queryFn: async () => {
      const r = await (api as any).atividadePerfilSocial({ artista: nomeCanonico, rede, aba: "Respostas" });
      if (!r?.ok || !Array.isArray(r.respostas)) throw new Error("resposta inválida");
      return r.respostas as RespostaPerfil[];
    },
    ...opcoesConsulta("social"),
  });

  const doArtista = useMemo(() => paginasEmLista(consulta.data?.pages ?? []), [consulta.data]);
  const dosMarcados = useMemo(() => paginasEmLista(marcados.data?.pages ?? []), [marcados.data]);
  const dasCurtidas = useMemo(() => paginasEmLista(curtidas.data?.pages ?? []), [curtidas.data]);
  const fonte = aba === "Marcados" ? dosMarcados : ehCurtidas ? dasCurtidas : doArtista;
  const postsDaAbaAtual = useMemo(() => (perfil ? postsDaAba(aba, fonte, perfil) : []), [aba, fonte, perfil]);
  const ativa = aba === "Marcados" ? marcados : ehCurtidas ? curtidas : aba === "Respostas" ? null : consulta;
  const acoes = useAcoesPost(ctx, (id) => [...doArtista, ...dosMarcados, ...dasCurtidas].find((p) => p.id === id));
  const repost = useRepostar(ctx);
  const telaViva = telaPost ? ([...doArtista, ...dosMarcados, ...dasCurtidas].find((p) => p.id === telaPost.id) ?? telaPost) : null;

  // próxima página perto do fim da lista (só a lista do artista tem mais de uma)
  const [fim, setFim] = useState<HTMLDivElement | null>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = consulta;
  useEffect(() => {
    if (!fim || !hasNextPage || ativa !== consulta) return;
    const obs = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && !isFetchingNextPage && void fetchNextPage(), { rootMargin: "0px 0px 600px 0px" });
    obs.observe(fim);
    return () => obs.disconnect();
  }, [fim, hasNextPage, isFetchingNextPage, fetchNextPage, ativa, consulta, postsDaAbaAtual.length]);

  function trocarRede(r: RedeSocial) {
    if (r === rede) return;
    haptic.selection();
    setEscolhida(r);
    // Só a URL muda (`?rede=`), sem nova entrada no histórico e sem remontar a tela (replaceState com o state inteiro).
    const href = router.buildLocation({ to: "/social/perfil/$artista", params: { artista }, search: { rede: r } } as never).href;
    window.history.replaceState(window.history.state, "", href);
  }
  function voltar() {
    if (window.history.length > 1) window.history.back();
    else void navigate({ to: "/social" });
  }
  function abrirPost(p: Post) {
    if (p.tipo === "TikTok" && p.media_tipo === "video" && !!p.media_url) {
      const ids = postsDaAbaAtual.filter((x) => x.tipo === "TikTok" && x.media_tipo === "video" && !!x.media_url).map((x) => x.id);
      setTiktok({ ids, start: Math.max(0, ids.indexOf(p.id)) });
    } else setComentarios(p);
  }

  /** Tile da galeria: a tela do post (R6); vídeo de TikTok segue abrindo o player, como na fase 4. */
  function abrirTela(p: Post) {
    if (p.tipo === "TikTok" && p.media_tipo === "video" && !!p.media_url) abrirPost(p);
    else setTelaPost(p);
  }

  const carregandoContexto = social.contexto.isPending && !!myTgId;
  if (carregandoContexto || social.salvoComo === null) return <EsqueletoTela forma="lista" abas={false} />;

  const seguidores = contagens?.seguidores ?? perfil?.seguidores ?? 0;
  const seguindo = contagens?.seguindo ?? perfil?.seguindo ?? 0;
  const nPosts = Math.max(contagens?.posts ?? 0, aba === "Posts" || aba === "Videos" ? postsDaAbaAtual.length : 0);
  const handle = perfil?.handle ? `@${perfil.handle.replace(/^@/, "")}` : "";
  const sugestoes = rede ? sugestoesSigaTambem(profiles as PerfilSocialApi[], rede, nomeCanonico) : [];
  const abrirConfigurar = () => void navigate({ to: "/social/perfis", search: { artista: nomeCanonico, rede: rede ?? undefined } } as never);
  const ofereceSeguir = !!perfil && seguir.oferece(nomeCanonico, perfil.telegramId);
  // só depois de o contexto e a escolha salva estarem lidos, para o aviso não piscar no carregamento
  const semSeguir = perfil && !ofereceSeguir && social.contexto.isSuccess && social.salvoComo !== null ? seguir.motivoSemSeguir(nomeCanonico, perfil.telegramId) : null;

  return (
    <main data-tela="social-perfil" data-conteudo-beta="" className="mx-auto w-full min-w-0 max-w-[1100px] pb-32">
      <div className="mx-auto w-full min-w-0 max-w-[640px]">
        <div className="mx-2 mb-1 mt-1.5 flex min-w-0 items-center gap-1">
          <button type="button" aria-label="Voltar" onClick={voltar} className={`grid size-11 shrink-0 place-items-center rounded-full text-foreground ${CLASSE_TOQUE}`}>
            <ArrowLeft aria-hidden="true" className="size-6" />
          </button>
          <h1 className="min-w-0 flex-1 break-words text-[20px] font-bold leading-tight text-foreground">{nomeCanonico}</h1>
        </div>

        {/* Capa com o gradiente do artista (protótipo `.capa`), avatar de 96 px centrado por cima, nome e @ centrados. */}
        <div data-capa="" className="relative h-[120px]" style={{ backgroundImage: gradienteDoArtista(nomeCanonico, 150) }}>
          <span data-capa-fade="" aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[70%] bg-gradient-to-t from-background to-transparent" />
        </div>
        <div data-perfil-cabecalho="" className="relative z-[1] -mt-[46px] grid min-w-0 justify-items-center gap-1 px-4">
          <span data-avatar-perfil="" className="grid size-24 shrink-0 place-items-center rounded-full bg-background p-1">
            <AvatarSocial nome={nomeCanonico} foto={perfil?.avatar_url || perfil?.avatar || perfil?.foto} className="size-full" />
          </span>
          <h2 data-nome-perfil="" className="mt-2 flex min-w-0 max-w-full flex-wrap items-center justify-center gap-1 break-words text-center text-[21px] font-black uppercase italic leading-tight tracking-tight text-foreground">
            <span className="min-w-0 break-words">{nomeCanonico}</span>
            <VerifiedBadge className="size-4 shrink-0" />
          </h2>
          <p data-handle-perfil="" className="max-w-full break-words text-center text-[12.5px] font-bold text-texto-secundario">{[handle, midia ? "Perfil de mídia · qualquer jogador pode usar" : ""].filter(Boolean).join(" · ")}</p>
        </div>

        <div data-numeros="" className="mx-4 mt-4 grid grid-cols-3 gap-1 rounded-[18px] border border-linha bg-superficie-1 py-3">
          {[
            [formatarSeguidores(nPosts), "posts", false],
            [formatarSeguidores(seguidores), "seguidores", true],
            [formatarSeguidores(seguindo), "seguindo", false],
          ].map(([v, l, seg], i) => (
            <div key={String(l)} className={`grid min-w-0 justify-items-center gap-0.5 px-1 text-center ${i > 0 ? "border-l border-linha" : ""}`}>
              <b {...(seg ? { "data-seguidores": "" } : {})} className="block break-words text-[17px] font-black tabular-nums text-foreground">{String(v)}</b>
              <span className="block break-words text-[11px] font-bold text-texto-secundario">{String(l)}</span>
            </div>
          ))}
        </div>
        {bio && <p data-bio-perfil="" className="mx-4 mt-3 whitespace-pre-line break-words text-center text-[13px] leading-relaxed text-texto-secundario">{bio}</p>}
        {!perfil && <p className="mx-4 mt-3 break-words text-center text-[13px] text-texto-secundario">Este artista ainda não configurou perfis no Social.</p>}
        {ativo && meusNomes.has(ativo.nome) && !meuArtista && !midia && (
          <p className="mx-4 mt-3 break-words text-center text-[12px] text-texto-secundario">
            Você segue como <b className="text-foreground">{ativo.nome}</b> nesta rede. Quem segue é o artista, não o jogador.
          </p>
        )}

        <div data-acoes-perfil="" className="flex flex-wrap justify-center gap-2 px-4 pb-1 pt-3.5">
          {meuArtista ? (
            <button type="button" onClick={abrirConfigurar} className={`min-h-11 rounded-full bg-foreground px-6 text-[14px] font-bold text-background ${CLASSE_TOQUE}`}>
              {perfil ? "Editar perfil desta rede" : "Configurar meus perfis"}
            </button>
          ) : midia ? (
            <button
              type="button"
              onClick={() => {
                haptic.selection();
                social.escolherComo(nomeCanonico);
                toast.success(`Agora você interage como ${nomeCanonico}`);
              }}
              className={`min-h-11 rounded-full bg-foreground px-6 text-[14px] font-bold text-background ${CLASSE_TOQUE}`}
            >
              Interagir como
            </button>
          ) : (
            <>
              {ofereceSeguir && rede && (
                <button
                  type="button"
                  data-seguir=""
                  aria-pressed={seguir.segue(nomeCanonico, rede)}
                  disabled={seguir.emAndamento === `${nomeCanonico}|${rede}`}
                  onClick={() => void seguir.alternar(nomeCanonico, rede)}
                  className={`min-h-11 rounded-full px-6 text-[14px] font-bold disabled:opacity-60 ${CLASSE_TOQUE} ${seguir.segue(nomeCanonico, rede) ? "bg-superficie-2 text-foreground" : "bg-foreground text-background"}`}
                >
                  {seguir.segue(nomeCanonico, rede) ? "Seguindo" : "Seguir"}
                </button>
              )}
              {semSeguir && (
                <button
                  type="button"
                  data-seguir-indisponivel=""
                  aria-disabled="true"
                  aria-describedby="motivo-sem-seguir"
                  onClick={() => (semSeguir.tentarDeNovo ? semSeguir.tentarDeNovo() : toast(semSeguir.texto))}
                  className={`min-h-11 rounded-full border border-linha bg-superficie-1 px-6 text-[14px] font-bold text-texto-secundario ${CLASSE_TOQUE}`}
                >
                  Seguir
                </button>
              )}
              <Link to="/artistas/$nome" params={{ nome: nomeCanonico }} className={`grid min-h-11 place-items-center rounded-full bg-superficie-2 px-6 text-[14px] font-bold text-foreground ${CLASSE_TOQUE}`}>
                Ver artista
              </Link>
            </>
          )}
        </div>

        {semSeguir && !meuArtista && !midia && (
          <p id="motivo-sem-seguir" data-motivo-sem-seguir="" className="mx-4 mt-1 break-words text-center text-[12px] text-texto-secundario">
            {semSeguir.texto}
          </p>
        )}

        <div className="mt-4">
          {perfisDoArtista.length > 0 && (
            <ScrollRow rotulo="Rede do perfil" selecionado={rede ?? undefined} className="mb-2">
              {REDES_PERFIL.map((r, i) => {
                const configurada = perfisDoArtista.some((p) => norm(p.rede) === norm(r));
                return (
                  <div key={r} data-scroll-item={r} className={`shrink-0 pr-2 ${i === 0 ? "pl-4" : ""} ${i === REDES_PERFIL.length - 1 ? "pr-4" : ""}`}>
                    <button type="button" data-rede-perfil={r} aria-pressed={rede === r} disabled={!configurada && !meuArtista} onClick={() => trocarRede(r)} className={`${classePilula(rede === r)} disabled:opacity-40`}>
                      <IndicadorPilula ativa={rede === r} grupo="perfil-rede" />
                      <RotuloPilula>{r}</RotuloPilula>
                    </button>
                  </div>
                );
              })}
            </ScrollRow>
          )}
        </div>
        {rede && perfil ? (
          <div className="mt-4">
            <AbasDoPerfil
              rede={rede}
              aba={aba}
              aoMudarAba={(a) => {
                haptic.selection();
                setAbaEscolhida({ rede, aba: a });
              }}
              perfil={perfil}
              posts={postsDaAbaAtual}
              respostas={respostas.data ?? []}
              carregando={aba === "Respostas" ? respostas.isPending : !!ativa && ativa.isPending}
              erro={aba === "Respostas" ? respostas.isError : !!ativa && ativa.isError}
              aoTentar={() => void (aba === "Respostas" ? respostas.refetch() : ativa?.refetch())}
              aoAbrirPost={abrirPost}
              aoAbrirTela={abrirTela}
              aoCurtir={(id) => void acoes.curtir(id)}
              minhaId={myTgId}
              fimRef={setFim}
              carregandoMais={isFetchingNextPage}
            />
            <SigaTambem
              sugestoes={sugestoes}
              aoAbrir={(s) => ctx.abrirPerfil(s.artista, s.rede)}
              oferece={(s) => seguir.oferece(s.artista, s.telegramId)}
              segue={(s) => seguir.segue(s.artista, s.rede)}
              emAndamento={seguir.emAndamento}
              aoSeguir={(s) => void seguir.alternar(s.artista, s.rede)}
            />
          </div>
        ) : (
          <p data-sem-redes="" className="mx-4 mt-6 rounded-[20px] border border-dashed border-linha p-6 text-center text-[13px] text-texto-secundario">
            Nenhuma rede configurada para {nomeCanonico}.
          </p>
        )}
      </div>

      <FolhaComentarios post={comentarios} ctx={ctx} aoFechar={() => setComentarios(null)} />
      <TelaPost
        post={telaViva}
        ctx={ctx}
        aoFechar={() => setTelaPost(null)}
        aoCurtir={(id) => void acoes.curtir(id)}
        aoRepostar={ctx.ativo ? (x) => void repost.alternar(x) : undefined}
        repostou={telaViva ? repost.repostou(telaViva) : false}
        repostando={!!telaViva && repost.emAndamento === telaViva.id}
        pulso={!!telaViva && acoes.likedPulse === telaViva.id}
        aoAbrirCurtidasReais={setCurtidasReais}
        aoCopiarLink={(x) => void acoes.copiarLink(x)}
        idsVideo={postsDaAbaAtual.filter((x) => x.tipo === "TikTok" && x.media_tipo === "video" && !!x.media_url).map((x) => x.id)}
      />
      <FolhaCurtidasReais
        post={curtidasReais}
        perfis={profiles}
        aoAbrirPerfil={(a, r) => fecharCamadasEDepois(() => ctx.abrirPerfil(a, r))}
        aoFechar={() => setCurtidasReais(null)}
      />
      <AnimatePresence>
        {tiktok && (
          <TikTokViewer
            visual="beta"
            telaFixa
            posts={[...doArtista, ...dasCurtidas]}
            ids={tiktok.ids}
            startIndex={tiktok.start}
            myTgId={myTgId}
            onClose={() => setTiktok(null)}
            onLike={(id) => void acoes.curtir(id)}
            onOpenComments={setComentarios}
          />
        )}
      </AnimatePresence>
    </main>
  );
}
