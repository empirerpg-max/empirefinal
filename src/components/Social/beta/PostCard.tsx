// Cartão do Feed no Beta (fase 4b, Task 4): um esqueleto, duas densidades. `alta` quando o post tem mídia (foto/vídeo/
// carrossel de altura fixa, véu escuro, autor e legenda POR CIMA da foto, trilho de vidro em pé) e `rente` quando é
// texto (texto primeiro, trilho deitado). O trilho tem os mesmos três toques nas duas. A rede aparece uma vez, em
// símbolo, sobre o avatar. Seguir fica no cartão, pequeno (32 px visíveis, 44 px de toque por `.toque-44`).
// Texto sobre a foto usa só os tokens da fusão (hex/rgba), para o contraste ser MEDIDO e não suposto.
import { memo, useRef, useState } from "react";
import { motion } from "motion/react";
import { Copy, Disc, EyeOff, Heart, Image as ImageIcon, Instagram, MoreHorizontal, Music, Pencil, Play, Repeat2, Share2, Trash2, Twitter, User, Video } from "lucide-react";
import { ActionSheet, type AcaoMenu } from "@/components/ActionSheet";
import { SmartImg } from "@/components/SmartImg";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { PostMedia, PostCarousel, PostAudioBadge } from "@/components/Social/MidiaSocial";
import { resolveImg, driveVideo } from "@/lib/api";
import { renderRichText } from "@/lib/richText";
import { haptic } from "@/lib/telegram";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { linhaDeRepost, linkDoPost, tempoRelativo } from "@/lib/social/feed";
import { curtidasDeJogador, densidadeDoPost, temAnexo } from "@/lib/social/cartao";
import type { Post } from "@/lib/social/tipos";
import { AvatarSocial } from "./AvatarSocial";
import { LegendaExpansivel } from "./LegendaExpansivel";
import { TrilhoAcoes } from "./TrilhoAcoes";
import type { ContextoSocial } from "./contexto";
import { useNavigate } from "@tanstack/react-router";

const REDE = {
  Instagram: { Icone: Instagram, cor: "text-[color:var(--social-instagram)]" },
  Twitter: { Icone: Twitter, cor: "text-[color:var(--social-twitter)]" },
  TikTok: { Icone: Video, cor: "text-[color:var(--social-tiktok)]" },
} as const;

function PostCardBase({
  post,
  ctx,
  likedPulse,
  aoCurtir,
  aoExcluir,
  aoCopiarLink,
  idsVideo,
  aoRepostar,
  repostou,
  repostando,
  aoSeguir,
  seguindo,
  seguindoEmAndamento,
  aoAbrirCurtidasReais,
  aoAbrirPost,
}: {
  post: Post;
  ctx: ContextoSocial;
  likedPulse: string | null;
  aoCurtir: (id: string) => void;
  aoExcluir: (p: Post) => void;
  aoCopiarLink: (p: Post) => void;
  /** Ids dos vídeos de TikTok do feed, na ordem (o player abre neste e desliza para os outros). */
  idsVideo: string[];
  aoRepostar?: (p: Post) => void;
  repostou?: boolean;
  repostando?: boolean;
  /** Só vem quando o botão Seguir é oferecido (artista do jogador, post de outro perfil). */
  aoSeguir?: (p: Post) => void;
  seguindo?: boolean;
  seguindoEmAndamento?: boolean;
  /** Folha "Quem curtiu de verdade" (Task 9): item do ⋯, só quando alguém curtiu de verdade. */
  aoAbrirCurtidasReais?: (p: Post) => void;
  /** Tela do post (Task 10): item "Abrir o post" do ⋯, só no cartão com mídia (o `rente` já mostra tudo). */
  aoAbrirPost?: (p: Post) => void;
}) {
  const navigate = useNavigate();
  const [menu, setMenu] = useState(false);
  const artigo = useRef<HTMLElement | null>(null);
  const rede = REDE[post.tipo as keyof typeof REDE] ?? REDE.Instagram;
  const Icone = rede.Icone;
  const alta = densidadeDoPost(post) === "alta";
  const densidade = alta ? "alta" : "rente";
  const euCurti = !!post.analytics.likedBy?.includes(ctx.myTgId);
  const meu = !!ctx.ativo && post.autor === ctx.ativo.nome;
  const dono = !!post.telegram_id && String(post.telegram_id) === ctx.userId;
  // Autor que não é nenhum artista nem perfil de mídia do jogador = post em Blackout (nome fictício).
  const blackout = dono && !ctx.meusNomes.has(post.autor);
  const podeExcluir = ctx.admin || (dono && Date.now() - new Date(post.data).getTime() <= 24 * 60 * 60 * 1000);
  const quando = tempoRelativo(new Date(post.data).getTime());
  const linhaRepost = linhaDeRepost(post.reposts);
  const nReposts = post.reposts?.length ?? 0;
  const abrirComentarios = () => ctx.abrirComentarios(post);
  const texto = (post.texto || "").trim();
  const handle = post.handle ? post.handle.replace(/^@/, "") : "";

  const compartilhar = () => {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      void navigator.share({ url: linkDoPost(window.location.origin, post.id) }).catch(() => {});
    } else aoCopiarLink(post);
  };
  const reais = curtidasDeJogador(post);
  const acoesMenu: AcaoMenu[] = [
    // Troca de camada no mesmo toque: o menu fecha e a folha abre de forma SÍNCRONA (reaproveita a entrada do histórico).
    ...(reais > 0 && aoAbrirCurtidasReais ? [{ id: "curtidas", rotulo: `Quem curtiu de verdade · ${reais}`, icone: Heart, aoEscolher: () => aoAbrirCurtidasReais(post) }] : []),
    ...(alta && aoAbrirPost ? [{ id: "abrir", rotulo: "Abrir o post", icone: ImageIcon, aoEscolher: () => aoAbrirPost(post) }] : []),
    { id: "compartilhar", rotulo: "Compartilhar", icone: Share2, aoEscolher: compartilhar },
    { id: "link", rotulo: "Copiar link", icone: Copy, aoEscolher: () => aoCopiarLink(post) },
    { id: "perfil", rotulo: handle ? `Ver perfil de @${handle}` : `Ver perfil de ${post.autor}`, icone: User, navega: true, aoEscolher: () => ctx.abrirPerfil(post.autor, post.tipo) },
    ...(dono ? [{ id: "editar", rotulo: "Editar", icone: Pencil, aoEscolher: () => ctx.editarPost(post) }] : []),
    ...(podeExcluir ? [{ id: "excluir", rotulo: "Excluir", icone: Trash2, destrutiva: true, aoEscolher: () => aoExcluir(post) }] : []),
  ];

  const midia =
    post.tipo === "TikTok" && post.media_tipo === "video" && post.media_url ? (
      <>
        <video src={driveVideo(post.media_url)} muted playsInline preload="metadata" className="absolute inset-0 size-full object-cover" />
        <button
          type="button"
          aria-label="Abrir o vídeo em tela cheia"
          onClick={(e) => {
            e.stopPropagation();
            haptic.selection();
            ctx.abrirTikTok(idsVideo, Math.max(0, idsVideo.indexOf(post.id)));
          }}
          className="absolute inset-0 z-[1] grid place-items-center"
        >
          <span className="grid size-14 place-items-center rounded-full border border-vidro-acoes-linha bg-vidro-acoes backdrop-blur-sm">
            <Play aria-hidden="true" className="ml-0.5 size-6 fill-texto-sobre-midia text-texto-sobre-midia" />
          </span>
        </button>
      </>
    ) : post.extra_media?.length ? (
      <div className="midia-carrossel toque-44 absolute inset-0">
        <PostCarousel folgaDireita={alta} urls={[post.media_url!, ...post.extra_media]} resolveUrl={resolveImg} onImageClick={(url) => ctx.abrirFoto(resolveImg(url) || url)} />
      </div>
    ) : (
      <PostMedia
        url={post.media_url}
        tipo={post.media_tipo}
        resolveUrl={resolveImg}
        className="absolute inset-0 size-full object-cover"
        muted={post.tipo === "TikTok" && !!post.audio}
        onImageClick={post.media_tipo !== "video" ? () => ctx.abrirFoto(resolveImg(post.media_url) || post.media_url || "") : undefined}
      />
    );

  const material = post.material ? (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        haptic.selection();
        void navigate({ to: "/empire-play/forum", search: { tab: post.material!.tipo === "album" ? "albuns" : "musicas", id: post.material!.topicId } as never });
      }}
      className={`flex min-h-16 w-full min-w-0 items-stretch overflow-hidden rounded-2xl border border-linha-controle bg-superficie-1 text-left ${CLASSE_TOQUE}`}
    >
      <span className="grid size-16 shrink-0 place-items-center overflow-hidden bg-superficie-2">
        <SmartImg
          src={post.material.capaUrl}
          alt=""
          className="size-full object-cover"
          fallback={post.material.tipo === "album" ? <Disc aria-hidden="true" className="size-6 text-texto-secundario" /> : <Music aria-hidden="true" className="size-6 text-texto-secundario" />}
        />
      </span>
      <span className="flex min-w-0 flex-col justify-center px-3.5 py-2">
        <span className="break-words text-[14px] font-bold leading-tight text-foreground">{post.material.titulo}</span>
        <span className="break-words text-[12px] text-texto-secundario">
          {post.material.tipo === "album" ? "Álbum" : "Música"} de {post.material.artista || post.autor}
        </span>
      </span>
    </button>
  ) : null;

  const anexos = temAnexo(post) ? (
    <div data-anexos="" onClick={(e) => e.stopPropagation()} className="flex min-w-0 flex-col gap-3">
      {post.audio && <PostAudioBadge audio={post.audio} />}
      {material}
    </div>
  ) : null;

  const sm = alta; // texto sobre a foto: cores dos tokens da fusão
  const seloRede = (
    <span
      data-selo-rede=""
      aria-hidden="true"
      className={`absolute -bottom-0.5 -right-0.5 grid size-[18px] place-items-center rounded-full border ${sm ? "border-vidro-acoes-linha bg-veu-midia" : "border-linha bg-folha"}`}
    >
      <Icone className={`size-[11px] ${rede.cor}`} />
    </span>
  );
  const rotuloSeguir = seguindo ? "Seguindo" : "Seguir";
  const linhaAutor = (
    <div className="flex min-w-0 items-start gap-1">
      <button type="button" onClick={(e) => { e.stopPropagation(); ctx.abrirPerfil(post.autor, post.tipo); }} className={`flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left ${CLASSE_TOQUE}`}>
        <span className="relative shrink-0">
          <AvatarSocial nome={post.autor} foto={post.avatar} className="size-[34px]" sobreMidia={sm} />
          {seloRede}
        </span>
        <span className="min-w-0 flex-1 py-1">
          <span className={`flex min-w-0 flex-wrap items-center gap-x-1 text-[14.5px] font-extrabold leading-tight ${sm ? "text-texto-sobre-midia" : "text-foreground"}`}>
            <span className="min-w-0 break-words">{post.autor}</span>
            <VerifiedBadge className={`size-3.5 shrink-0 ${sm ? "[--primary:var(--selo-sobre-midia)] [--primary-foreground:var(--selo-sobre-midia-fg)]" : ""}`} />
            {meu && <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-black uppercase ${sm ? "bg-vidro-acoes text-texto-sobre-midia" : "bg-destaque/20 text-destaque"}`}>Você</span>}
            {blackout && (
              <span className={`flex shrink-0 items-center gap-1 text-[11px] font-black uppercase ${sm ? "text-texto-sobre-midia-suave" : "text-texto-secundario"}`}>
                <EyeOff aria-hidden="true" className="size-3.5 shrink-0" /> Blackout
              </span>
            )}
          </span>
          <span className={`block min-w-0 break-words text-[11.5px] leading-tight ${sm ? "text-texto-sobre-midia-suave" : "text-texto-secundario"}`}>
            {handle ? `@${handle} · ` : ""}
            {quando}
          </span>
        </span>
      </button>
      {aoSeguir && (
        <span className="toque-44 flex min-h-11 shrink-0 items-center">
          <button
            type="button"
            data-seguir=""
            aria-pressed={!!seguindo}
            disabled={seguindoEmAndamento}
            onClick={(e) => {
              e.stopPropagation();
              aoSeguir(post);
            }}
            className={`flex h-8 shrink-0 items-center rounded-full px-3 text-[12px] font-bold disabled:opacity-60 ${CLASSE_TOQUE} ${
              sm ? (seguindo ? "border border-vidro-acoes-linha bg-vidro-acoes text-texto-sobre-midia" : "bg-texto-sobre-midia text-veu-midia") : seguindo ? "bg-superficie-2 text-foreground" : "bg-foreground text-background"
            }`}
          >
            {rotuloSeguir}
          </button>
        </span>
      )}
      <button
        type="button"
        data-mais=""
        aria-label="Mais opções"
        onClick={(e) => {
          e.stopPropagation();
          setMenu(true);
        }}
        className={`grid size-11 shrink-0 place-items-center rounded-full ${sm ? "text-texto-sobre-midia" : "text-texto-secundario"} ${CLASSE_TOQUE}`}
      >
        <MoreHorizontal aria-hidden="true" className="size-5" />
      </button>
    </div>
  );

  const trilho = (
    <TrilhoAcoes
      densidade={densidade}
      post={post}
      euCurti={euCurti}
      pulso={likedPulse === post.id}
      nReposts={nReposts}
      repostou={repostou}
      repostando={repostando}
      aoCurtir={() => aoCurtir(post.id)}
      aoComentar={abrirComentarios}
      aoRepostar={aoRepostar ? () => aoRepostar(post) : undefined}
    />
  );

  const repost = linhaRepost && (
    <p
      data-repost-linha=""
      className={
        alta
          ? "absolute left-3.5 top-3.5 z-[3] flex max-w-[calc(100%-6rem)] min-w-0 items-center gap-1.5 rounded-full border border-vidro-acoes-linha bg-vidro-acoes px-2.5 py-1 text-[11.5px] font-bold text-texto-sobre-midia"
          : "mb-2 flex min-w-0 items-center gap-1.5 text-[12px] font-bold text-alta"
      }
    >
      <Repeat2 aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="min-w-0 break-words">
        {linhaRepost.texto} · {tempoRelativo(linhaRepost.data_ms)}
        {linhaRepost.mais > 0 ? ` · +${linhaRepost.mais}` : ""}
      </span>
    </p>
  );

  const classeArtigo = `relative mx-auto w-full min-w-0 max-w-[36rem] overflow-hidden rounded-3xl bg-superficie-1 ${meu ? "ring-1 ring-destaque/40" : ""}`;

  return (
    <motion.article
      ref={artigo}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      data-post-id={post.id}
      data-densidade={densidade}
      aria-label={`Post de ${post.autor}`}
      className={alta ? classeArtigo : `${classeArtigo} p-4`}
    >
      {alta ? (
        <>
          <div data-midia="" className="relative isolate h-[420px] overflow-hidden bg-folha md:h-[480px]">
            {midia}
            {/* O véu cobre o que a linha do autor pede, não a foto inteira. Era h-[70%] (294 px de 420): com a
                legenda fora da foto, 32% bastam para o nome ficar legível e a imagem aparecer (pedido do dono,
                13/12: "tem imagem que tá sendo cortada quase toda por causa do texto"). */}
            <div aria-hidden="true" className="veu-midia-gradiente pointer-events-none absolute inset-x-0 bottom-0 z-[1] h-[32%]" />
            {repost}
            {trilho}
            <div data-sobre-midia="" onClick={abrirComentarios} className="absolute inset-x-0 bottom-0 z-[2] min-w-0 cursor-pointer pb-2 pl-4 pr-[60px] text-texto-sobre-midia">
              {linhaAutor}
            </div>
          </div>
          {/* A legenda nasce no chão do cartão, nunca por cima da foto (pedido do dono, 13/12: "o texto padrão
              deveria cair também, mesmo sendo curto"). Abrir o "mais" cresce aqui mesmo, para baixo: o topo do
              cartão não se move e a foto nunca é coberta. */}
          {texto && (
            <div data-legenda-chao="" onClick={abrirComentarios} className="min-w-0 cursor-pointer px-4 pb-1 pt-3">
              <LegendaExpansivel texto={texto} ancora={() => artigo.current} />
            </div>
          )}
          {anexos && <div className="px-4 pb-4 pt-3">{anexos}</div>}
        </>
      ) : (
        <>
          {repost}
          {linhaAutor}
          {texto && (
            <div className="mt-1 min-w-0 cursor-pointer" onClick={abrirComentarios}>
              <p className={`whitespace-pre-wrap break-words text-pretty leading-snug text-foreground ${post.tipo === "Twitter" ? "text-[17px]" : "text-[15px]"}`}>{renderRichText(texto, { hashtags: true })}</p>
            </div>
          )}
          {anexos && <div className="mt-3">{anexos}</div>}
          {trilho}
        </>
      )}
      <ActionSheet aberto={menu} titulo="Opções do post" acoes={acoesMenu} aoFechar={() => setMenu(false)} />
    </motion.article>
  );
}

export const PostCard = memo(PostCardBase);
