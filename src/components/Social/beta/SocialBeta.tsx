// Tela do Social no Beta (fase 4, Task 9): título, "Interagindo como", "Redes ▾" (só no Feed) e a fileira de abas
// Feed · Vídeos · Tá na Mídia · Imprensa · Perfis. Imprensa é link para /acervo (R11); a News mora lá (Task 16) e os links
// antigos dela (`?aba=News`, `?postId=` de uma News) são levados para a Imprensa.
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { haptic } from "@/lib/telegram";
import { opcoesConsulta } from "@/lib/consultas";
import { useCarimboCriar } from "@/hooks/useCarimboCriar";
import { ScrollRow } from "@/components/ScrollRow";
import { classePilula, IndicadorPilula, RotuloPilula } from "@/components/Casca/FileiraSecao";
import { EsqueletoTela } from "@/components/Casca/EsqueletoTela";
import { SocialPostComposer } from "@/components/Social/SocialPostComposer";
import { CHAVE_RASCUNHO_COMPARTILHAR } from "@/components/Compartilhar/FolhaCompartilhar";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { ABAS_SOCIAL_BETA, ROTULOS_ABA_SOCIAL, abaDaUrl, redeSalvaDoAparelho, salvarRede, type AbaSocialBeta, type RedeFiltro } from "@/lib/social/abas";
import type { Post } from "@/lib/social/tipos";
import { AvatarSocial } from "./AvatarSocial";
import { FolhaInteragirComo, type OpcaoComo } from "./FolhaInteragirComo";
import { FolhaRedes } from "./FolhaRedes";
import { FolhaComentarios } from "./FolhaComentarios";
import { FeedBeta } from "./FeedBeta";
import { useContextoSocial } from "./useContextoSocial";
import { AbaVideos } from "./AbaVideos";
import { AbaMidia } from "./AbaMidia";
import { AbaPerfis } from "./AbaPerfis";
import { invalidarPerfis, type PerfilSocialApi } from "@/lib/social/perfil";
import type { ContextoSocial } from "./contexto";
import { destinoDoPostId } from "@/lib/social/imprensa";

type ComposerAberto = { editando: Post | null; tipo: "Instagram" | "Twitter" | "TikTok" | null; modoIg: "Feed" | "Story"; blackout?: string; imagem?: string };

export function SocialBeta({ search }: { search: { postId?: string; artist?: string; novo?: 1; aba?: string } }) {
  const navigate = useNavigate();
  const router = useRouter();
  const qc = useQueryClient();
  const { myTgId, admin, contexto, opcoes, meusNomes, ativo, salvoComo, profiles, escolherComo } = useContextoSocial();
  const { carimbo: carimboCriar, voltouAntes } = useCarimboCriar();

  // ---- aba: da URL (`?aba=`), com os atalhos antigos (?artist= abre a página de perfil; ?aba=News leva à Imprensa)
  const [aba, setAba] = useState<AbaSocialBeta>(abaDaUrl(search));
  /**
   * Troca de aba e guarda no `?aba=` (sem nova entrada): o voltar de uma página aberta daqui devolve a mesma aba.
   * Vídeos não vai para a URL: é uma camada por cima (tem entrada própria no histórico) e fechar devolve a aba de antes.
   */
  const abaAntesDeVideos = useRef<AbaSocialBeta>("Feed");
  function mudarAba(nova: AbaSocialBeta) {
    if (nova === "Videos") {
      if (aba !== "Videos") abaAntesDeVideos.current = aba;
      setAba(nova);
      return;
    }
    setAba(nova);
    const href = router.buildLocation({ to: "/social", search: nova === "Feed" ? {} : { aba: nova } } as never).href;
    window.history.replaceState(window.history.state, "", href);
  }
  const abaPrev = useRef({ aba: search.aba, artist: search.artist, carimboCriar });
  useEffect(() => {
    const p = abaPrev.current;
    if (p.aba === search.aba && p.artist === search.artist && p.carimboCriar === carimboCriar) return;
    abaPrev.current = { aba: search.aba, artist: search.artist, carimboCriar };
    setAba(abaDaUrl(search));
  }, [search.aba, search.artist, carimboCriar]);

  // Link antigo `?artist=` (a página do artista, notificações): abre a página de perfil e substitui esta entrada (sem camada aberta ainda).
  useEffect(() => {
    if (search.artist) void navigate({ to: "/social/perfil/$artista", params: { artista: search.artist }, search: {}, replace: true } as never);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.artist]);

  // ---- filtro de rede salvo no aparelho (lido no cliente; o 1º desenho é o esqueleto)
  const [rede, setRede] = useState<RedeFiltro | null>(null);
  useEffect(() => setRede(redeSalvaDoAparelho()), []);

  // ---- camadas
  const [folhaComo, setFolhaComo] = useState(false);
  const [folhaRedes, setFolhaRedes] = useState(false);
  const [comentarios, setComentarios] = useState<Post | null>(null);
  const [composer, setComposer] = useState<ComposerAberto | null>(null);

  const ctx: ContextoSocial = {
    myTgId,
    userId: myTgId,
    admin,
    ativo: ativo ? { nome: ativo.nome, foto: ativo.foto } : null,
    meusNomes,
    profiles,
    abrirComentarios: setComentarios,
    editarPost: (p) => {
      const eraBlackout = !!p.autor && !opcoes.some((o) => o.nome === p.autor);
      setComposer({ editando: p, tipo: p.tipo, modoIg: p.subtipo === "Story" ? "Story" : "Feed", blackout: eraBlackout ? p.autor : undefined });
    },
    abrirFoto: () => {},
    abrirTikTok: () => {},
    abrirPerfil: (artista, redePost) => void navigate({ to: "/social/perfil/$artista", params: { artista }, search: redePost ? { rede: redePost } : {} } as never),
  };

  // ---- "?novo=1" (Criar › Post Social): abre o composer uma vez por chegada; sair do ?novo=1 ou voltar a uma entrada mais antiga fecha.
  const novoAtendido = useRef<number | null>(null);
  const rascunho = useRef<ComposerAberto | null>(null);
  const atalhoValido = !search.postId && !search.artist;
  useEffect(() => {
    if (search.novo !== 1 || !atalhoValido || voltouAntes) {
      if (novoAtendido.current !== null) setComposer(null);
      novoAtendido.current = null;
      return;
    }
    if (novoAtendido.current === carimboCriar || !contexto.isSuccess) return;
    novoAtendido.current = carimboCriar;
    if (opcoes.length === 0) return;
    haptic.medium();
    setAba("Feed");
    // Vindo do Compartilhar: abre com a imagem do cartão (lida uma vez).
    let novoComposer: ComposerAberto = { editando: null, tipo: null, modoIg: "Feed" };
    try {
      const bruto = sessionStorage.getItem(CHAVE_RASCUNHO_COMPARTILHAR);
      sessionStorage.removeItem(CHAVE_RASCUNHO_COMPARTILHAR);
      const r = bruto ? (JSON.parse(bruto) as { url?: string; formato?: string }) : null;
      if (r?.url) novoComposer = { editando: null, tipo: "Instagram", modoIg: r.formato === "stories" ? "Story" : "Feed", imagem: r.url };
    } catch {
      /* sem rascunho */
    }
    rascunho.current = novoComposer;
    setComposer(novoComposer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.novo, atalhoValido, voltouAntes, carimboCriar, contexto.isSuccess, opcoes.length]);

  // ---- link direto ?postId=: busca o post por id e abre os comentários (se não é post, é News: a tela antiga cuida)
  const postDoLink = useQuery({
    queryKey: ["social", "post", search.postId],
    enabled: !!search.postId,
    queryFn: async () => {
      const data = await (api as any).listarPostsSocial({ id: search.postId });
      // `?? null`: id que não é de post (News) volta {itens: []}; `undefined` faria a consulta falhar em vez de "não é post".
      return ((Array.isArray(data?.itens) ? data.itens[0] : null) ?? null) as Post | null;
    },
    ...opcoesConsulta("social"),
  });
  const linkAbertoPara = useRef<string | null>(null);
  useEffect(() => {
    if (!search.postId || !postDoLink.data || linkAbertoPara.current === search.postId) return;
    linkAbertoPara.current = search.postId;
    setComentarios(postDoLink.data);
  }, [search.postId, postDoLink.data]);
  const linkEhNews = !!search.postId && postDoLink.isSuccess && !postDoLink.data;

  // Link antigo da News: `?aba=News` e o `?postId=` de uma matéria (o sino e o Início mandam) abrem na Imprensa. Substitui esta
  // entrada (nenhuma camada aberta ainda), então um voltar a mais cai na tela de onde se veio.
  useEffect(() => {
    if (search.aba === "News" && !search.postId) void navigate({ to: "/acervo", search: { aba: "News" }, replace: true } as never);
    else if (search.postId && linkEhNews) {
      const d = destinoDoPostId(search.postId, true);
      void navigate({ to: d.to, search: d.search, replace: true } as never);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.aba, search.postId, linkEhNews]);

  function abrirComposer(c: Partial<ComposerAberto> = {}) {
    if (!ativo) return;
    haptic.medium();
    setComposer({ editando: null, tipo: null, modoIg: "Feed", ...c });
  }
  function fecharComposer() {
    setComposer(null);
    rascunho.current = null;
  }
  function aoPostar() {
    fecharComposer();
    void qc.invalidateQueries({ queryKey: ["social", "feed"] });
    void qc.invalidateQueries({ queryKey: ["social", "stories"] });
    invalidarPerfis(qc);
  }

  const abasTela = ABAS_SOCIAL_BETA.map((id) => ({ id, rotulo: ROTULOS_ABA_SOCIAL[id] }));

  return (
    <main data-tela="social" data-conteudo-beta="" className="mx-auto w-full min-w-0 max-w-[1100px] pb-32">
      <h1 className="mx-4 mb-3 mt-1.5 min-w-0 break-words font-['Fjalla_One'] text-[30px] font-black uppercase italic leading-[1.05] tracking-[-0.02em]">Social</h1>

      <div className="mx-4 mb-3 flex min-w-0 items-stretch gap-2">
        <button
          type="button"
          data-interagindo-como=""
          onClick={() => setFolhaComo(true)}
          aria-label={ativo ? `Interagindo como ${ativo.nome}. Trocar` : "Escolher com qual perfil interagir"}
          className={`flex min-h-12 min-w-0 flex-1 items-center gap-2.5 rounded-full bg-superficie-1 py-1 pl-1.5 pr-3 text-left ${CLASSE_TOQUE}`}
        >
          {ativo ? <AvatarSocial nome={ativo.nome} foto={ativo.foto} className="size-9" /> : <span className="size-9 shrink-0 rounded-full bg-superficie-2" />}
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block text-[12px] text-texto-secundario">Interagindo como</span>
            <span className="block break-words text-[15px] font-bold text-foreground">{ativo ? ativo.nome : contexto.isPending && !!myTgId ? "…" : "Nenhum perfil"}</span>
          </span>
          <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-texto-secundario" />
        </button>
        {aba === "Feed" && (
          <button
            type="button"
            data-filtro-redes=""
            onClick={() => setFolhaRedes(true)}
            aria-label={`Filtrar por rede. Agora: ${rede ?? "Todas"}`}
            className={`flex min-h-12 shrink-0 items-center gap-1.5 rounded-full bg-superficie-1 px-4 text-[14px] font-bold text-foreground ${CLASSE_TOQUE} ${rede && rede !== "Todas" ? "ring-1 ring-destaque/60" : ""}`}
          >
            <span>{rede && rede !== "Todas" ? rede : "Redes"}</span>
            <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-texto-secundario" />
          </button>
        )}
      </div>

      <ScrollRow rotulo="Social" selecionado={aba} className="mb-3">
        {abasTela.slice(0, 3).map((t, i) => (
          <div key={t.id} data-scroll-item={t.id} className={`shrink-0 pr-2 ${i === 0 ? "pl-4" : ""}`}>
            <button
              type="button"
              aria-pressed={aba === t.id}
              onClick={() => {
                haptic.selection();
                mudarAba(t.id);
              }}
              className={classePilula(aba === t.id)}
            >
              <IndicadorPilula ativa={aba === t.id} grupo="social-abas-beta" />
              <RotuloPilula>{t.rotulo}</RotuloPilula>
            </button>
          </div>
        ))}
        <div data-scroll-item="imprensa" className="shrink-0 pr-2">
          <Link to="/acervo" className={classePilula(false)}>
            <RotuloPilula>Imprensa</RotuloPilula>
          </Link>
        </div>
        {abasTela.slice(3).map((t) => (
          <div key={t.id} data-scroll-item={t.id} className="shrink-0 pr-4">
            <button
              type="button"
              aria-pressed={aba === t.id}
              onClick={() => {
                haptic.selection();
                mudarAba(t.id);
              }}
              className={classePilula(aba === t.id)}
            >
              <IndicadorPilula ativa={aba === t.id} grupo="social-abas-beta" />
              <RotuloPilula>{t.rotulo}</RotuloPilula>
            </button>
          </div>
        ))}
      </ScrollRow>

      <div className="mx-auto w-full min-w-0 max-w-[640px]">
        {aba === "Midia" ? (
          contexto.isPending && !!myTgId ? (
            <EsqueletoTela forma="grade" abas={false} raiz="div" n={4} />
          ) : (
            <AbaMidia perfis={profiles as PerfilSocialApi[]} ativo={ativo?.nome ?? null} aoAbrir={(p) => ctx.abrirPerfil(p.artista, p.rede)} aoInteragirComo={escolherComo} />
          )
        ) : aba === "Perfis" ? (
          <AbaPerfis perfis={profiles as PerfilSocialApi[]} aoAbrir={ctx.abrirPerfil} aoConfigurar={() => void navigate({ to: "/social/perfis" } as never)} />
        ) : aba === "Videos" ? (
          <AbaVideos ctx={ctx} aoFechar={() => setAba(abaAntesDeVideos.current)} />
        ) : rede === null || salvoComo === null ? (
          <EsqueletoTela forma="lista" abas={false} raiz="div" n={3} />
        ) : (
          <FeedBeta
            key={aba}
            rede={rede}
            ctx={ctx}
            aoNovoStory={() => abrirComposer({ tipo: "Instagram", modoIg: "Story" })}
            aoNovoPost={() => abrirComposer()}
          />
        )}
      </div>

      {ativo && (
        <button
          type="button"
          onClick={() => abrirComposer()}
          aria-label="Novo post"
          data-social-fab=""
          style={{ bottom: "calc(var(--casca-acima-player, var(--casca-baixo)) + 1rem)" }}
          className="fixed right-6 z-50 grid size-14 place-items-center rounded-full bg-foreground text-background shadow-2xl active:scale-90 min-[1000px]:hidden"
        >
          <Plus aria-hidden="true" className="size-7 stroke-[2.5]" />
        </button>
      )}

      <FolhaInteragirComo
        aberto={folhaComo}
        opcoes={opcoes}
        meusNomes={meusNomes}
        ativo={ativo?.nome ?? null}
        aoEscolher={escolherComo}
        aoFechar={() => setFolhaComo(false)}
      />
      <FolhaRedes
        aberto={folhaRedes}
        rede={rede ?? "Todas"}
        aoEscolher={(r) => {
          salvarRede(r);
          setRede(r);
        }}
        aoFechar={() => setFolhaRedes(false)}
      />
      <FolhaComentarios
        post={comentarios}
        ctx={ctx}
        aoFechar={() => {
          const veioDoLink = !!search.postId && !!comentarios && comentarios.id === postDoLink.data?.id;
          setComentarios(null);
          // O link direto (?postId=, ex.: o toque numa notificação) abre o post como a tela em si: fechar os comentários
          // volta para a tela de onde se veio (1 voltar), não deixa o Social vazio do post no meio do caminho.
          if (veioDoLink) window.setTimeout(() => window.history.back(), 0);
        }}
      />
      {composer && (
        <SocialPostComposer
          visual="beta"
          telegramId={myTgId}
          activeArtist={ativo ? { nome: ativo.nome, foto: ativo.foto } : undefined}
          profiles={profiles}
          initialType={composer.tipo}
          initialIgMode={composer.modoIg}
          initialBlackoutAutor={composer.blackout}
          initialImageUrl={composer.imagem}
          editingPost={composer.editando ? { id: composer.editando.id, texto: composer.editando.texto, media_url: composer.editando.media_url, media_tipo: composer.editando.media_tipo } : null}
          onClose={fecharComposer}
          onPosted={aoPostar}
        />
      )}
    </main>
  );
}
