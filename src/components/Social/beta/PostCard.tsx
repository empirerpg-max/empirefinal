// Post do Feed no Beta. Cada rede com o visual dela (Instagram: mídia em cima e carrossel de até 10 fotos; Twitter:
// texto em primeiro plano e música anexada; TikTok: card vertical que abre o player em tela cheia), Blackout como hoje.
// Ações: Curtir · Comentar · Compartilhar (copia o link) · ⋯ (ActionSheet). Alvo de toque de 44 px em tudo.
import { memo, useState } from "react";
import { motion } from "motion/react";
import { Copy, Disc, EyeOff, Heart, Instagram, MessageCircle, MoreHorizontal, Music, Pencil, Play, Repeat2, Share2, Trash2, Twitter, Video } from "lucide-react";
import { ActionSheet, type AcaoMenu } from "@/components/ActionSheet";
import { SmartImg } from "@/components/SmartImg";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { PostMedia, PostCarousel, PostAudioBadge } from "@/components/Social/MidiaSocial";
import { resolveImg, driveVideo } from "@/lib/api";
import { renderRichText } from "@/lib/richText";
import { haptic } from "@/lib/telegram";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { linhaDeRepost, textoCurtidas, tempoRelativo } from "@/lib/social/feed";
import type { Post } from "@/lib/social/tipos";
import { AvatarSocial } from "./AvatarSocial";
import type { ContextoSocial } from "./contexto";
import { useNavigate } from "@tanstack/react-router";

const REDE = {
  Instagram: { Icone: Instagram, cor: "text-[color:var(--social-instagram)]" },
  Twitter: { Icone: Twitter, cor: "text-[color:var(--social-twitter)]" },
  TikTok: { Icone: Video, cor: "text-[color:var(--social-tiktok)]" },
} as const;

/** Botão de ação do card: ícone + contador, 44 px de alto, texto que não escapa. */
function Acao({ rotulo, ativo, onClick, children, desabilitado }: { rotulo: string; ativo?: boolean; onClick: () => void; children: React.ReactNode; desabilitado?: boolean }) {
  return (
    <button
      type="button"
      aria-label={rotulo}
      aria-pressed={ativo}
      disabled={desabilitado}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-2.5 text-[13px] font-bold hover:bg-superficie-1 ${CLASSE_TOQUE} ${ativo ? "text-destaque" : "text-texto-secundario"} disabled:opacity-50`}
    >
      {children}
    </button>
  );
}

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
}) {
  const navigate = useNavigate();
  const [menu, setMenu] = useState(false);
  const rede = REDE[post.tipo as keyof typeof REDE] ?? REDE.Instagram;
  const Icone = rede.Icone;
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

  const acoesMenu: AcaoMenu[] = [
    ...(dono ? [{ id: "editar", rotulo: "Editar", icone: Pencil, aoEscolher: () => ctx.editarPost(post) }] : []),
    { id: "link", rotulo: "Copiar link", icone: Copy, aoEscolher: () => aoCopiarLink(post) },
    ...(podeExcluir ? [{ id: "excluir", rotulo: "Excluir", icone: Trash2, destrutiva: true, aoEscolher: () => aoExcluir(post) }] : []),
  ];

  const texto = post.texto ? (
    <p className={`whitespace-pre-wrap break-words text-pretty leading-snug text-foreground ${post.tipo === "Twitter" ? "text-[17px]" : "text-[15px]"}`}>
      {renderRichText(post.texto, { hashtags: true })}
    </p>
  ) : null;

  const midia =
    post.tipo === "TikTok" && post.media_tipo === "video" && post.media_url ? (
      <button
        type="button"
        aria-label="Abrir o vídeo em tela cheia"
        onClick={(e) => {
          e.stopPropagation();
          haptic.selection();
          ctx.abrirTikTok(idsVideo, Math.max(0, idsVideo.indexOf(post.id)));
        }}
        className="relative aspect-[9/16] max-h-[30rem] w-full overflow-hidden rounded-[18px] bg-black"
      >
        <video src={driveVideo(post.media_url)} muted playsInline preload="metadata" className="absolute inset-0 size-full object-cover" />
        <span className="absolute inset-0 grid place-items-center bg-black/10">
          <span className="grid size-14 place-items-center rounded-full bg-black/55">
            <Play aria-hidden="true" className="ml-0.5 size-6 fill-white text-white" />
          </span>
        </span>
      </button>
    ) : post.media_url ? (
      post.extra_media?.length ? (
        <PostCarousel urls={[post.media_url, ...post.extra_media]} resolveUrl={resolveImg} onImageClick={(url) => ctx.abrirFoto(resolveImg(url) || url)} />
      ) : (
        <div className="aspect-square overflow-hidden rounded-[18px] bg-superficie-2">
          <PostMedia
            url={post.media_url}
            tipo={post.media_tipo}
            resolveUrl={resolveImg}
            className="size-full object-cover"
            muted={post.tipo === "TikTok" && !!post.audio}
            onImageClick={post.media_tipo !== "video" ? () => ctx.abrirFoto(resolveImg(post.media_url) || post.media_url || "") : undefined}
          />
        </div>
      )
    ) : null;

  const material = post.material ? (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        haptic.selection();
        void navigate({ to: "/empire-play/forum", search: { tab: post.material!.tipo === "album" ? "albuns" : "musicas", id: post.material!.topicId } as never });
      }}
      className={`flex min-h-16 w-full min-w-0 items-stretch overflow-hidden rounded-2xl border border-linha bg-superficie-1 text-left ${CLASSE_TOQUE}`}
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

  const corpo =
    post.tipo === "Twitter" ? (
      <>
        {texto}
        {midia}
        {post.audio && <PostAudioBadge audio={post.audio} />}
        {material}
      </>
    ) : (
      <>
        {midia}
        {post.audio && <PostAudioBadge audio={post.audio} />}
        {texto}
        {material}
      </>
    );

  return (
    <motion.article
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      data-post-id={post.id}
      aria-label={`Post de ${post.autor}`}
      className={`min-w-0 rounded-[20px] p-4 ${meu ? "bg-destaque/10 ring-1 ring-destaque/30" : "bg-superficie-1"}`}
    >
      {linhaRepost && (
        <p data-repost-linha="" className="mb-2.5 flex min-w-0 items-center gap-1.5 text-[12px] font-bold text-texto-secundario">
          <Repeat2 aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="min-w-0 break-words">
            {linhaRepost.texto} · {tempoRelativo(linhaRepost.data_ms)}
            {linhaRepost.mais > 0 ? ` · +${linhaRepost.mais}` : ""}
          </span>
        </p>
      )}
      <div className="mb-3 flex min-w-0 items-center gap-2">
        <button type="button" onClick={() => ctx.abrirPerfil(post.autor, post.tipo)} className={`flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left ${CLASSE_TOQUE}`}>
          <AvatarSocial nome={post.autor} foto={post.avatar} className="size-10" />
          <span className="min-w-0 flex-1">
            <span className="flex min-w-0 items-center gap-1 text-[15px] font-bold leading-tight text-foreground">
              <span className="min-w-0 break-words">{post.autor}</span>
              <VerifiedBadge className="size-3.5 shrink-0" />
              {meu && <span className="shrink-0 rounded-md bg-destaque/20 px-1.5 py-0.5 text-[11px] font-black uppercase text-destaque">Você</span>}
            </span>
            <span className="block min-w-0 break-words text-[12px] leading-tight text-texto-secundario">
              {post.handle ? `@${post.handle.replace(/^@/, "")} · ` : ""}
              {quando}
            </span>
          </span>
        </button>
        {blackout && (
          <span className="flex shrink-0 items-center gap-1 text-[11px] font-black uppercase text-texto-secundario">
            <EyeOff aria-hidden="true" className="size-3.5" /> Blackout
          </span>
        )}
        {aoSeguir && (
          <button
            type="button"
            data-seguir=""
            aria-pressed={!!seguindo}
            disabled={seguindoEmAndamento}
            onClick={() => aoSeguir(post)}
            className={`flex min-h-11 shrink-0 items-center rounded-full px-3.5 text-[13px] font-bold disabled:opacity-60 ${CLASSE_TOQUE} ${seguindo ? "bg-superficie-2 text-foreground" : "bg-foreground text-background"}`}
          >
            {seguindo ? "Seguindo" : "Seguir"}
          </button>
        )}
        <Icone aria-hidden="true" className={`size-[18px] shrink-0 ${rede.cor}`} />
        <button type="button" aria-label="Mais opções" onClick={() => setMenu(true)} className={`grid size-11 shrink-0 place-items-center rounded-full text-texto-secundario hover:bg-superficie-1 ${CLASSE_TOQUE}`}>
          <MoreHorizontal aria-hidden="true" className="size-5" />
        </button>
      </div>

      <div className="flex min-w-0 cursor-pointer flex-col gap-3" onClick={abrirComentarios}>
        {corpo}
      </div>

      <div className="mt-2 flex items-center gap-1 border-t border-linha pt-1.5">
        <Acao rotulo={euCurti ? "Descurtir" : "Curtir"} ativo={euCurti} onClick={() => aoCurtir(post.id)}>
          <motion.span animate={likedPulse === post.id ? { scale: [1, 1.4, 1] } : { scale: 1 }} transition={{ duration: 0.35 }} className="grid">
            <Heart aria-hidden="true" className={`size-[19px] ${euCurti ? "fill-destaque" : ""}`} />
          </motion.span>
          <span>{post.analytics.likes}</span>
        </Acao>
        <Acao rotulo="Comentários" onClick={abrirComentarios}>
          <MessageCircle aria-hidden="true" className="size-[19px]" />
          <span>{post.analytics.comments}</span>
        </Acao>
        {aoRepostar && (
          <Acao rotulo={repostou ? "Desfazer repost" : "Repostar"} ativo={repostou} desabilitado={repostando} onClick={() => aoRepostar(post)}>
            <Repeat2 aria-hidden="true" className="size-[19px]" />
            <span>{nReposts}</span>
          </Acao>
        )}
        <Acao rotulo="Compartilhar" onClick={() => aoCopiarLink(post)}>
          <Share2 aria-hidden="true" className="size-[19px]" />
        </Acao>
      </div>
      {post.analytics.likes > 0 && <p className="mt-0.5 px-2.5 text-[12px] text-texto-secundario">{textoCurtidas(post.analytics.likes, euCurti)}</p>}
      <ActionSheet aberto={menu} titulo="Opções do post" acoes={acoesMenu} aoFechar={() => setMenu(false)} />
    </motion.article>
  );
}

export const PostCard = memo(PostCardBase);
