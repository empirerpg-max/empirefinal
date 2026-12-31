// Página do lançamento no Beta (fase 2+3, Task 16): partes comuns de música, álbum e vídeo + ⋯ com ações de admin.
// Ordem (spec 5.3.4): cabeçalho · selos · Tocar + 2º botão (♡ e ⋯ no topo) · Shop/Info/Visual · cartão de comentários ·
// conteúdo do tipo (álbum, música, vídeo: Task 17) · lista de comentários · "Avaliar & Comentar" fixo no rodapé.
// É uma camada por cima (useHistoryOverlay): o voltar fecha só ela. Dados: `useTopicoBeta` (mesmas rotas do Fórum de hoje).
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, Flag, Heart, MoreHorizontal, Pencil, RotateCcw, Share2, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ActionSheet, type AcaoMenu } from "@/components/ActionSheet";
import { AddToPlaylistSheet } from "@/components/AddToPlaylistSheet";
import { BotaoSalvar } from "@/components/Catalogo/beta/BotaoSalvar";
import { FolhaCompartilhar } from "@/components/Compartilhar/FolhaCompartilhar";
import { Folha } from "@/components/Beta/Folha";
import { CommentModal } from "@/components/EmpirePlay/CommentModal";
import { EditModal } from "@/components/EmpirePlay/EditModal";
import { useExtraMaterial, VisualBlocosView } from "@/components/EmpirePlay/ExtraMaterial";
import { toPlaylistTrack } from "@/components/EmpirePlay/mappers";
import type { PlayableTrack } from "@/components/EmpirePlay/MusicPlayer";
import { useEmpirePlayer } from "@/components/EmpirePlay/PlayerContext";
import type { PlayableVideo } from "@/components/EmpirePlay/VideoPlayer";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import { useIsAdmin, useJogador } from "@/hooks/useJogador";
import { api, driveRawImg } from "@/lib/api";
import { opcoesConsulta } from "@/lib/consultas";
import { faixasDoAlbum, videoParaPlayer, type FaixaAlbum } from "@/lib/forum/conteudoTipo";
import { dadosDaMidia, ROTULO_TIPO } from "@/lib/forum/lancamento";
import { acharItemParaEditar, categoriaDoTipo, type ItemParaEditar } from "@/lib/lancamento/editorLancamento";
import { normalizarNome, premioDoTopico, abaDoTipo, type PremioCru } from "@/lib/forum/lista";
import { itensMenuLancamento, type ItemMenuLancamento } from "@/lib/forum/menuLancamento";
import type { RefLancamento } from "@/lib/forum/topico";
import { estadoBotaoTocar } from "@/lib/lancamento/botaoTocar";
import { espacoParaMiniPx } from "@/lib/player/sobreposicao";
import { ALTURA_MINI_PLAYER_PX } from "@/lib/casca/abas";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { haptic } from "@/lib/telegram";
import { CabecalhoLancamento, type BotoesPrincipais } from "./CabecalhoLancamento";
import { CartaoComentarios } from "./CartaoComentarios";
import { FolhaReportarLancamento } from "./FolhaReportarLancamento";
import { ConteudoAlbum } from "./ConteudoAlbum";
import { ConteudoMusica } from "./ConteudoMusica";
import { ConteudoVideo } from "./ConteudoVideo";
import { ConteudoPerformanceFotos } from "./ConteudoPerformanceFotos";
import { ListaComentarios } from "./ListaComentarios";
import { useTopicoBeta } from "./useTopicoBeta";
import { CABECALHO_SEGURO, ESTILO_TELA_FIXA } from "./telaFixa";

const EditorLancamento = lazy(() => import("./EditorLancamento"));

/** Nomes dos artistas do jogador (uma leitura só; a lista completa de artistas não é necessária aqui). */
async function lerMeusArtistas(telegramId: string, usuario?: string): Promise<string[]> {
  const qs = new URLSearchParams({ telegramId });
  if (usuario) qs.set("usuario", usuario);
  const r = await fetch(`/api/artistas/meus-nomes?${qs.toString()}`);
  const j = r.ok ? await r.json().catch(() => null) : null;
  return Array.isArray(j?.data) ? j.data.map(String) : [];
}

/** ♡ da música: o "Salvos de faixa" de hoje (Suas Curtidas). Álbum e vídeo usam `BotaoSalvar` (Biblioteca). */
function CoracaoDaFaixa({ faixa }: { faixa: ReturnType<typeof toPlaylistTrack> | null }) {
  const { jogador } = useJogador();
  const tgId = jogador?.id ?? "";
  const qc = useQueryClient();
  const salvos = useQuery({ queryKey: ["salvos", tgId], queryFn: () => api.listarSalvos(tgId), enabled: !!tgId, ...opcoesConsulta("catalogo") });
  const ativo = !!faixa && !!salvos.data?.some((s) => s.drive_url === faixa.drive_url);
  const alternar = async () => {
    if (!faixa || !tgId) return;
    haptic.selection();
    try {
      if (ativo) {
        await api.removerSalvo(tgId, faixa.drive_url);
        toast("Removido de Suas Curtidas");
      } else {
        await api.salvarFaixa(tgId, faixa);
        toast("Salvo em Suas Curtidas");
      }
      void qc.invalidateQueries({ queryKey: ["salvos", tgId] });
    } catch {
      toast("Não foi possível salvar agora");
    }
  };
  return (
    <button
      type="button"
      aria-pressed={ativo}
      aria-label={ativo ? "Remover de Suas Curtidas" : "Salvar em Suas Curtidas"}
      disabled={!faixa || !tgId}
      onClick={() => void alternar()}
      className={`grid size-11 shrink-0 place-items-center rounded-full disabled:opacity-40 ${ativo ? "text-queda" : "text-foreground"} ${CLASSE_TOQUE}`}
    >
      <Heart aria-hidden="true" className={`size-[22px] shrink-0 ${ativo ? "fill-current" : ""}`} />
    </button>
  );
}

export type AbrirLancamento = (ref: RefLancamento, opcoes?: { noLugar?: boolean }) => void;

/**
 * `aoAbrir`: abrir outro lançamento a partir desta página (Do álbum, Ver tópico da faixa, Mais vídeos). `noLugar` = troca o
 * lançamento desta mesma página (vídeo relacionado), sem empilhar outra.
 * `comoRota`: a página É a tela da rota (`/empire-play/album/$id`), não uma camada por cima de outra: sem entrada própria
 * no histórico; sair (seta) é `aoFechar` (voltar de rota) e o voltar do aparelho já faz isso sozinho.
 */
export default function PaginaLancamento({
  lancamento,
  aoFechar,
  aoAbrir,
  comoRota = false,
  rotuloVoltar = "Fórum",
}: {
  lancamento: RefLancamento;
  aoFechar: () => void;
  aoAbrir: AbrirLancamento;
  comoRota?: boolean;
  rotuloVoltar?: string;
}) {
  const ref = useMemo<RefLancamento>(() => ({ tipo: lancamento.tipo, id: lancamento.id, origem: lancamento.origem }), [lancamento.tipo, lancamento.id, lancamento.origem]);
  const { tipo } = ref;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { jogador } = useJogador();
  const ehAdmin = useIsAdmin();
  const { playSong, playVideo, currentTrack, isPlaying, alternarReproducao, registrarTelaCheia } = useEmpirePlayer();
  // Esta tela é `fixed inset-0` com fundo opaco: enquanto estiver aberta, ela cobriria o
  // player inteiro (mini em z-55, "Tocando agora" em z-90). Avisar o player faz ele subir
  // de camada e descer pro rodapé, em vez de sumir (ver lib/player/sobreposicao).
  useEffect(() => registrarTelaCheia(), [registrarTelaCheia]);
  const { fechar: fecharCamada } = useHistoryOverlay(!comoRota, aoFechar);
  // Sair da página: camada = fecha a entrada dela; rota = sai da rota (ação que muda de tela só roda `depois`, sem voltar antes).
  const fechar = (depois?: () => void) => (comoRota ? (depois ? depois() : aoFechar()) : fecharCamada(depois));
  const t = useTopicoBeta(ref);
  const { acoesAdmin } = t;

  // Enquanto o tópico não chega, vale a prévia que a lista passou (título, artista, capa): o cabeçalho desenha na hora
  // em vez de esqueleto. O que a prévia não sabe (link, código único, faixas) continua faltando até o tópico chegar.
  const dados = useMemo(() => dadosDaMidia(t.topico ?? lancamento.previa ?? null, tipo), [t.topico, lancamento.previa, tipo]);
  // Só "não encontrado" quando o servidor disse 404; falha passageira mostra "Não deu para carregar" com "Tentar de novo".
  const naoEncontrado = !t.carregando && !t.topico && !t.erro && !t.falhaNoTopico;
  const premios = useQuery<PremioCru[]>({ queryKey: ["forum", "premios"], queryFn: () => api.listarAwardsTodos(), ...opcoesConsulta("catalogo") });
  const premio = useMemo(
    () => (dados && Array.isArray(premios.data) ? premioDoTopico(premios.data, dados.titulo, dados.artistaPrincipal) : null),
    [dados, premios.data],
  );
  const extra = useExtraMaterial(tipo === "video" ? null : dados?.codigoUnico, tipo === "album" ? "album" : "musica");
  const [visual, setVisual] = useState(false);

  // Trocou de lançamento no lugar (vídeo relacionado): volta ao começo, fecha "Visual" e para o "Assistir" do anterior.
  useEffect(() => {
    setVisual(false);
    setIniciarVideo(0);
    document.getElementById("lancamento-rolagem")?.scrollTo({ top: 0 });
  }, [ref.tipo, ref.id]);

  const idNaUrl = ref.origem === "antigo" ? `antigo-${ref.id}` : ref.id;
  const topicIdParaGravar = t.topicIdReal || String(t.topico?.telegramTopicId || t.topico?.id || ref.id);
  const meuId = jogador?.id ?? "";
  const agora = Date.now();

  // ---- tocar
  const faixaUnica = (): PlayableTrack | null =>
    dados?.link
      ? {
          id: String(t.topico?.id || ref.id),
          titulo: dados.titulo,
          artista: dados.artistas,
          capa_url: dados.capa || undefined,
          url: dados.link,
          telegramTopicId: String(t.topico?.telegramTopicId || t.topico?.id || ref.id),
          letra: t.topico?.lyrics || undefined,
          letraSincronizada: t.topico?.syncedLyrics || null,
        }
      : null;
  const fila = (): PlayableTrack[] => {
    if (tipo === "album") {
      return faixasDoAlbum(t.topico)
        .filter((f) => f.audioUrl)
        .map((f) => ({
          id: f.chave,
          titulo: f.titulo,
          artista: f.artista,
          capa_url: f.capa || dados?.capa || undefined,
          url: f.audioUrl!,
          telegramTopicId: f.telegramTopicId || f.chave,
          letra: f.letra || undefined,
          letraSincronizada: f.letraSincronizada,
        }));
    }
    const u = faixaUnica();
    return u ? [u] : [];
  };
  // Vídeo: o player fica no topo da página; "Assistir" começa a tocar nele e "Mini player" abre o player do app.
  const [iniciarVideo, setIniciarVideo] = useState(0);
  // "Performance em fotos" não tem vídeo nenhum: a galeria ocupa o lugar do player, e o player NÃO é
  // montado (sem isso, `videoParaPlayer` cairia no próprio id como link e abriria um vídeo que não existe).
  const galeriaDeFotos = tipo === "video" && dados && dados.fotos.length > 0 ? { fotos: dados.fotos } : null;
  // Só com o tópico de verdade: `videoParaPlayer` sem mídia usaria o próprio id como link (vídeo que não existe).
  const playerDoVideo: PlayableVideo | null =
    tipo === "video" && t.topico && !galeriaDeFotos ? videoParaPlayer(t.topico, ref.id) : null;
  const tocar = (aleatorio = false) => {
    if (tipo === "video") {
      if (!dados?.link) return;
      setIniciarVideo((n) => n + 1);
      document.getElementById("lancamento-rolagem")?.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const f = fila();
    if (!f.length) return;
    const ordem = aleatorio ? [...f].sort(() => Math.random() - 0.5) : f;
    playSong(ordem[0], ordem);
  };
  const podeTocar = tipo === "video" ? !!dados?.link : fila().length > 0;
  const [paraPlaylist, setParaPlaylist] = useState<ReturnType<typeof toPlaylistTrack> | null>(null);
  const faixaParaSalvar = tipo === "musica" && faixaUnica() ? toPlaylistTrack(faixaUnica()!) : null;
  const tocarFaixaDoAlbum = (f: FaixaAlbum) => {
    const q = fila();
    const alvo = q.find((x) => x.id === f.chave);
    if (alvo) playSong(alvo, q);
  };
  // Pausar/continuar sem sair do tópico: o mini player (onde fica o pause) está em z-100 e
  // esta página em z-140 com fundo opaco, então ele fica coberto. Quando a faixa no player é
  // desta página, este botão vira o pause dela.
  const botaoTocar = estadoBotaoTocar({
    tipo,
    idsDaPagina: fila().map((f) => f.id).filter((id): id is string => !!id),
    idTocando: currentTrack?.id ?? null,
    tocando: isPlaying,
  });
  const botoes: BotoesPrincipais = {
    rotuloTocar: botaoTocar.rotulo,
    carregando: t.carregando,
    iconeTocar: botaoTocar.icone,
    podeTocar,
    aoTocar: () => (botaoTocar.acao === "alternar" ? alternarReproducao() : tocar(false)),
    segundo:
      tipo === "album"
        ? { rotulo: "Aleatório", tipo: "aleatorio", desabilitado: !podeTocar, aoEscolher: () => tocar(true) }
        : tipo === "musica"
          ? { rotulo: "Playlist", tipo: "playlist", desabilitado: !faixaParaSalvar, aoEscolher: () => faixaParaSalvar && setParaPlaylist(faixaParaSalvar) }
          : { rotulo: "Mini player", tipo: "mini", desabilitado: !podeTocar, aoEscolher: () => playerDoVideo && playVideo(playerDoVideo) },
  };

  // ---- ⋯
  const [menu, setMenu] = useState(false);
  const [menuJaAbriu, setMenuJaAbriu] = useState(false);
  const [cartao, setCartao] = useState<{ titulo: string; artista: string; capa: string | null; link: string } | null>(null);
  const [reportando, setReportando] = useState(false);
  const [editandoTopico, setEditandoTopico] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const [editor, setEditor] = useState<{ item: ItemParaEditar; artista: string } | null>(null);
  const [textoExcluir, setTextoExcluir] = useState("");
  const [avaliando, setAvaliando] = useState(false);

  // "Dono" do lançamento = o jogador que tem o artista principal; só consulta depois que o ⋯ abriu uma vez.
  const meusArtistas = useQuery({
    queryKey: ["meus-artistas", meuId],
    queryFn: () => lerMeusArtistas(meuId, jogador?.usuario),
    enabled: menuJaAbriu && !!meuId && !ehAdmin,
    ...opcoesConsulta("catalogo"),
  });
  const ehDono = !!dados && !!meusArtistas.data?.some((nome) => normalizarNome(nome) === normalizarNome(dados.artistaPrincipal));

  const itens = itensMenuLancamento({ ehDono, ehAdmin });
  const confirmarPendente = () => {
    if (!window.confirm(`Marcar "${dados?.titulo ?? ref.id}" como pendente? Isso remove o tópico e os comentários, mas NÃO apaga a música/vídeo/álbum.`)) return;
    void depoisDaAcaoAdmin(acoesAdmin.marcarPendente());
  };
  const timerSair = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timerSair.current && clearTimeout(timerSair.current)), []);
  async function depoisDaAcaoAdmin(p: Promise<{ ok: boolean; mensagem: string }>) {
    const r = await p;
    if (r.ok) {
      toast(r.mensagem);
      setExcluindo(false);
      void qc.invalidateQueries({ queryKey: ["forum"] });
      timerSair.current = setTimeout(() => fechar(), 1200); // como hoje: mostra a mensagem e volta para a lista
    }
  }
  // ⋯ Editar lançamento: abre o editor direto neste lançamento (mesma lista que o EditModal lê: `/api/editar?artist=&tipo=`).
  // Se a planilha de edição não achar o item, cai em Meus lançamentos (a lista dele) em vez de ficar sem resposta.
  async function abrirEditor() {
    if (!dados) return;
    const artista = dados.artistaPrincipal;
    try {
      const r = await fetch(`/api/editar?${new URLSearchParams({ artist: artista, tipo: categoriaDoTipo(tipo) })}`);
      const j = r.ok ? await r.json().catch(() => null) : null;
      const item = j?.success && Array.isArray(j.data) ? acharItemParaEditar(j.data, { codigoUnico: dados.codigoUnico ?? undefined, topicId: topicIdParaGravar, titulo: dados.titulo }) : null;
      if (item) return setEditor({ item, artista });
    } catch {
      /* cai no aviso abaixo */
    }
    toast("Não achei este lançamento na lista de edição. Abrindo Meus lançamentos.");
    fechar(() => void navigate({ to: "/meus-lancamentos" }));
  }
  const mapa: Record<ItemMenuLancamento, AcaoMenu> = {
    compartilhar: {
      id: "compartilhar",
      rotulo: "Compartilhar",
      icone: Share2,
      aoEscolher: () => dados && setCartao({ titulo: dados.titulo, artista: dados.artistas, capa: dados.capa ? (driveRawImg(dados.capa) ?? dados.capa) : null, link: `/empire-play/forum?tab=${abaDoTipo(tipo)}&id=${idNaUrl}` }),
    },
    reportar: { id: "reportar", rotulo: "Reportar conteúdo errado", icone: Flag, aoEscolher: () => setReportando(true) },
    "editar-lancamento": {
      id: "editar-lancamento",
      rotulo: "Editar lançamento",
      icone: Pencil,
      aoEscolher: () => void abrirEditor(),
    },
    "editar-topico": { id: "editar-topico", rotulo: "Editar tópico", icone: Pencil, navega: true, aoEscolher: () => setEditandoTopico(true) },
    pendente: { id: "pendente", rotulo: "Marcar como pendente", icone: RotateCcw, destrutiva: true, aoEscolher: confirmarPendente },
    excluir: {
      id: "excluir",
      rotulo: "Excluir tópico",
      icone: Trash2,
      destrutiva: true,
      aoEscolher: () => {
        setTextoExcluir("");
        setExcluindo(true);
      },
    },
  };

  const titulo = dados?.titulo ?? "";
  const ehMetacritic = tipo !== "video";

  return (
    <section data-tela="lancamento" data-tipo={tipo} aria-label={titulo ? `Lançamento ${titulo}` : "Lançamento"} className="fixed inset-0 z-[140] flex min-w-0 flex-col bg-background" style={ESTILO_TELA_FIXA}>
      <header className="shrink-0 border-b border-linha bg-background/90 backdrop-blur" style={CABECALHO_SEGURO}>
        <div className="mx-auto flex h-full w-full max-w-[1100px] items-center gap-1 px-1">
          <button type="button" data-inv="TP-1" onClick={() => fechar()} className={`flex min-h-11 min-w-0 shrink-0 items-center gap-0.5 px-2 text-[15px] font-bold text-destaque ${CLASSE_TOQUE}`}>
            <ChevronLeft aria-hidden="true" className="size-5 shrink-0" />
            <span className="min-w-0">{rotuloVoltar}</span>
          </button>
          <span className="min-w-0 flex-1 truncate text-[16px] font-bold">{titulo}</span>
          {dados && tipo === "musica" && <CoracaoDaFaixa faixa={faixaParaSalvar} />}
          {dados && tipo !== "musica" && <BotaoSalvar item={{ tipo, ref: idNaUrl, titulo: dados.titulo, capa: dados.capa }} />}
          <button
            type="button"
            data-inv={ehAdmin || ehDono ? "TP-22" : "TP-21"}
            aria-label="Mais opções"
            onClick={() => {
              setMenuJaAbriu(true);
              setMenu(true);
            }}
            className={`grid size-11 shrink-0 place-items-center rounded-full ${CLASSE_TOQUE}`}
          >
            <MoreHorizontal aria-hidden="true" className="size-[22px]" />
          </button>
        </div>
        </header>

        <div
          id="lancamento-rolagem"
          className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden pb-28"
          // Com faixa no player, o mini flutua no rodapé POR CIMA desta tela: sem esta
          // folga a mais, ele taparia o fim do último comentário.
          style={currentTrack ? { paddingBottom: `calc(7rem + ${espacoParaMiniPx(ALTURA_MINI_PLAYER_PX)}px)` } : undefined}
        >
         <div data-conteudo-beta="" className="mx-auto w-full min-w-0 max-w-[1100px]">
          {acoesAdmin.mensagem && (
            <p role="status" data-mensagem-admin="" className="mx-4 mt-3 break-words rounded-xl bg-superficie-1 px-3 py-2 text-[13px] font-medium">
              {acoesAdmin.mensagem}
            </p>
          )}
          <CabecalhoLancamento
            tipo={tipo}
            dados={dados}
            carregando={t.carregando}
            naoEncontrado={naoEncontrado}
            aoTentarDeNovo={() => void t.recarregar()}
            idTopico={topicIdParaGravar}
            premio={premio}
            extra={extra}
            visualAberto={visual}
            aoAlternarVisual={() => setVisual((v) => !v)}
            botoes={galeriaDeFotos ? undefined : botoes}
            video={playerDoVideo ? { player: playerDoVideo, iniciar: iniciarVideo } : undefined}
            galeria={galeriaDeFotos ?? undefined}
          />
          {dados && visual && extra ? (
            <div className="mt-4">
              <VisualBlocosView arte={extra.arte} />
            </div>
          ) : (
            <>
              <CartaoComentarios
                comentarios={t.comentarios}
                carregando={t.carregando}
                erro={t.erro}
                mostrarAvisoMetacritic={ehMetacritic}
                agora={agora}
                aoAvaliar={() => setAvaliando(true)}
                aoVerTodos={() => document.getElementById("lancamento-comentarios")?.scrollIntoView({ block: "start", behavior: "smooth" })}
              />
              {t.topico && tipo === "album" && <ConteudoAlbum topico={t.topico} aoTocarFaixa={tocarFaixaDoAlbum} aoAbrir={aoAbrir} />}
              {t.topico && tipo === "musica" && <ConteudoMusica topico={t.topico} aoAbrir={aoAbrir} />}
              {galeriaDeFotos && dados?.texto && <ConteudoPerformanceFotos texto={dados.texto} />}
              {t.topico && tipo === "video" && dados && (
                <ConteudoVideo idAtual={ref.id} artista={dados.artistaPrincipal} aoTrocar={(r) => aoAbrir(r, { noLugar: true })} />
              )}
              <ListaComentarios
                tipo={tipo}
                comentarios={t.comentarios}
                carregando={t.carregando}
                erro={t.erro}
                agora={agora}
                meuId={meuId}
                aoTentarDeNovo={() => void t.recarregar()}
                aoReagir={(id, emoji) => void t.reagir(id, emoji)}
                aoEditar={t.editar}
                aoResponder={async (raiz, texto) => {
                  const r = await t.comentar({ texto, replyTo: raiz });
                  return r.ok ? null : (r.erro ?? "Não deu pra enviar sua resposta. Tente de novo.");
                }}
              />
            </>
          )}
        </div>
      </div>

      {/* Com faixa no player, o mini flutua no rodapé POR CIMA desta tela: sem a folga a mais,
          ele cairia em cima do "Avaliar & Comentar" (visto na captura de conferência). */}
      <footer
        className="absolute inset-x-0 bottom-0 border-t border-linha bg-background/95 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur"
        style={currentTrack ? { paddingBottom: `calc(max(1rem, env(safe-area-inset-bottom)) + ${espacoParaMiniPx(ALTURA_MINI_PLAYER_PX)}px)` } : undefined}
      >
        <div className="mx-auto w-full max-w-[1100px] px-3 md:px-4">
          <button
            type="button"
            data-inv="TP-10"
            onClick={() => setAvaliando(true)}
            className={`flex h-[46px] w-full min-w-0 items-center justify-center gap-2 rounded-full bg-destaque px-3 text-[15px] font-bold text-background ${CLASSE_TOQUE}`}
          >
            <Sparkles aria-hidden="true" className="size-[18px] shrink-0" />
            <span className="min-w-0 truncate">Avaliar &amp; Comentar</span>
          </button>
        </div>
      </footer>

      <ActionSheet aberto={menu} titulo={titulo || "Opções"} acoes={itens.map((i) => mapa[i])} aoFechar={() => setMenu(false)} />
      <FolhaCompartilhar dados={cartao ? { titulo: cartao.titulo, artista: cartao.artista, capaUrl: cartao.capa } : null} link={cartao?.link} aoFechar={() => setCartao(null)} />
      <FolhaReportarLancamento aberto={reportando} aoFechar={() => setReportando(false)} rotuloTipo={ROTULO_TIPO[tipo]} titulo={titulo} artista={dados?.artistas ?? ""} idLancamento={idNaUrl} />
      <AddToPlaylistSheet track={paraPlaylist} onClose={() => setParaPlaylist(null)} />

      <Folha aberto={avaliando} titulo="Avaliar & Comentar" aoFechar={() => setAvaliando(false)} movimento="beta" larga>
        {(fecharFolha) => (
          <CommentModal
            isOpen
            variant="inline"
            onClose={() => fecharFolha()}
            tipoMedia={tipo}
            tituloMedia={titulo || ref.id}
            topicId={topicIdParaGravar}
            onCommentSubmitted={(dadosEnviados) => {
              void t.recarregar();
              void qc.invalidateQueries({ queryKey: ["forum", "resumo"] });
              // Só "Com avaliação" marca o tópico como comentado (o ✓ da lista); sem avaliação não marca (dono, 06/12).
              if (!dadosEnviados?.semAvaliacao) void qc.invalidateQueries({ queryKey: ["forum", "meus-comentarios"] });
            }}
          />
        )}
      </Folha>

      {editor && (
        <Suspense fallback={null}>
          <EditorLancamento
            key={editor.item.id}
            item={editor.item}
            categoria={categoriaDoTipo(tipo)}
            artista={editor.artista}
            aoFechar={() => {
              setEditor(null);
              void t.recarregar();
              void qc.invalidateQueries({ queryKey: ["forum"] });
            }}
          />
        </Suspense>
      )}

      {ehAdmin && editandoTopico && dados && (
        <EditModal
          isOpen={editandoTopico}
          onClose={() => setEditandoTopico(false)}
          defaultArtist={dados.artistaPrincipal}
          associatedArtists={[dados.artistaPrincipal]}
          defaultCategory={tipo === "musica" ? "musicas" : tipo === "video" ? "videos" : "albuns"}
        />
      )}

      <Folha aberto={ehAdmin && excluindo} titulo="Excluir tópico — irreversível" aoFechar={() => setExcluindo(false)} movimento="beta">
        {(fecharFolha) => (
          <div className="space-y-3">
            <p className="break-words text-[13px] text-texto-secundario">Isso apaga a linha de verdade da planilha, o D1, EDIÇÃO CHARTS e todos os comentários. Pra confirmar, digite o título exato:</p>
            <p className="break-words rounded-lg bg-superficie-1 px-3 py-2 text-[13px] font-bold">{titulo}</p>
            <input
              type="text"
              aria-label="Digite o título aqui"
              value={textoExcluir}
              onChange={(e) => setTextoExcluir(e.target.value)}
              placeholder="Digite o título aqui"
              className="h-11 w-full min-w-0 rounded-xl bg-folha-2 px-3 text-[14px] outline-none focus-visible:ring-2 focus-visible:ring-queda/60"
            />
            {acoesAdmin.mensagem && !acoesAdmin.carregando && (
              <p role="alert" className="break-words rounded-lg bg-queda/10 px-3 py-2 text-[13px] font-semibold text-queda">
                {acoesAdmin.mensagem}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => fecharFolha()} className={`min-h-11 min-w-0 rounded-full bg-folha-2 px-3 text-[13.5px] font-extrabold ${CLASSE_TOQUE}`}>
                Cancelar
              </button>
              <button
                type="button"
                disabled={textoExcluir.trim() !== titulo.trim() || acoesAdmin.carregando === "excluir"}
                onClick={() => void depoisDaAcaoAdmin(acoesAdmin.excluirTopico())}
                className={`min-h-11 min-w-0 rounded-full bg-fundo-vermelho-600 px-3 text-[13.5px] font-extrabold text-texto-sobre-midia disabled:opacity-40 ${CLASSE_TOQUE}`}
              >
                {acoesAdmin.carregando === "excluir" ? "Excluindo..." : "Excluir de verdade"}
              </button>
            </div>
          </div>
        )}
      </Folha>
    </section>
  );
}
