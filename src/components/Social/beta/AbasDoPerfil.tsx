// Abas e conteúdo do perfil (Task 13; spec 5.6.2): Instagram em grade quadrada (Posts · Reels · Marcados), Twitter em lista
// (Posts · Respostas · Mídia · Curtidas), TikTok em grade vertical 9:16 (Vídeos · Curtidos). Todas funcionam.
import { memo } from "react";
import { Film, Grid3x3, Heart, Image as ImageIcon, MessageCircle, Music2, Play, Twitter } from "lucide-react";
import { SmartImg } from "@/components/SmartImg";
import { PostMedia } from "@/components/Social/MidiaSocial";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { ScrollRow } from "@/components/ScrollRow";
import { classePilula, IndicadorPilula, RotuloPilula } from "@/components/Casca/FileiraSecao";
import { resolveImg, driveVideo } from "@/lib/api";
import { renderRichText } from "@/lib/richText";
import { haptic } from "@/lib/telegram";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { tempoRelativo } from "@/lib/social/feed";
import { formatarSeguidores } from "@/lib/social/seguidores";
import { abasDaRede, ROTULOS_ABA_PERFIL, type AbaPerfil, type PerfilSocialApi, type RedeSocial } from "@/lib/social/perfil";
import type { Post } from "@/lib/social/tipos";
import { AvatarSocial } from "./AvatarSocial";

export type RespostaPerfil = { postId: string; postAutor: string; texto: string; data: string };

const VAZIO: Record<AbaPerfil, string> = {
  Posts: "Nenhuma publicação ainda",
  Reels: "Nenhum reel ainda",
  Marcados: "Ninguém marcou este perfil ainda",
  Respostas: "Nenhuma resposta ainda",
  Midia: "Nenhuma mídia ainda",
  Curtidas: "Nenhuma curtida ainda",
  Videos: "Nenhum vídeo ainda",
  Curtidos: "Nenhum vídeo curtido ainda",
};
const ICONE_ABA: Partial<Record<AbaPerfil, typeof Grid3x3>> = { Posts: Grid3x3, Reels: Film, Videos: Music2, Curtidos: Heart };

function Tile({ post, vertical, aoAbrir }: { post: Post; vertical: boolean; aoAbrir: (p: Post) => void }) {
  const video = post.media_tipo === "video";
  return (
    <button
      type="button"
      aria-label={`Abrir a publicação de ${post.autor}`}
      onClick={() => {
        haptic.selection();
        aoAbrir(post);
      }}
      className={`relative block w-full overflow-hidden bg-superficie-2 ${vertical ? "aspect-[9/16]" : "aspect-square"} ${CLASSE_TOQUE}`}
    >
      {post.media_url ? (
        video ? (
          <video src={driveVideo(post.media_url)} muted playsInline preload="metadata" className="absolute inset-0 size-full object-cover" />
        ) : (
          <SmartImg src={resolveImg(post.media_url)} alt="" className="absolute inset-0 size-full object-cover" fallback={<span className="absolute inset-0 grid place-items-center p-2 text-[11px] font-bold text-texto-secundario">{post.texto}</span>} />
        )
      ) : (
        <span className="absolute inset-0 grid place-items-center p-2 text-left text-[11px] font-bold leading-snug text-texto-secundario">
          <span className="line-clamp-4 break-words">{post.texto}</span>
        </span>
      )}
      {video && <Play aria-hidden="true" className="absolute right-1.5 top-1.5 size-4 fill-white text-white drop-shadow" />}
      {vertical && (
        <span className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-gradient-to-t from-black/80 to-transparent p-1.5 text-[11px] font-bold text-white">
          <Play aria-hidden="true" className="size-3 fill-current" /> {formatarSeguidores(post.analytics.likes)}
        </span>
      )}
    </button>
  );
}

function LinhaTweet({ post, perfil, aoAbrir, aoCurtir, euCurti }: { post: Post; perfil: PerfilSocialApi; aoAbrir: (p: Post) => void; aoCurtir: (id: string) => void; euCurti: boolean }) {
  const outro = post.autor !== perfil.artista; // aba Curtidas mostra o post de quem foi curtido
  return (
    <article data-post-id={post.id} className="flex min-w-0 gap-3 border-b border-linha px-4 py-3">
      <AvatarSocial nome={post.autor} foto={outro ? post.avatar : perfil.avatar_url || perfil.avatar || perfil.foto} className="size-10" />
      <div className="min-w-0 flex-1">
        <button type="button" onClick={() => aoAbrir(post)} className={`block w-full min-w-0 text-left ${CLASSE_TOQUE}`}>
          <span className="flex min-w-0 flex-wrap items-center gap-x-1 text-[14px]">
            <span className="min-w-0 break-words font-black text-foreground">{post.autor}</span>
            <VerifiedBadge className="size-4 shrink-0" />
            <span className="min-w-0 break-words text-texto-secundario">
              {post.handle ? `@${post.handle.replace(/^@/, "")}` : ""} · {tempoRelativo(new Date(post.data).getTime())}
            </span>
          </span>
          <span className="mt-0.5 block whitespace-pre-line break-words text-[14px] leading-snug text-foreground">{renderRichText(post.texto, { hashtags: true })}</span>
        </button>
        {post.media_url && (
          <div className="mt-2 aspect-video overflow-hidden rounded-2xl border border-linha bg-superficie-2">
            <PostMedia url={post.media_url} tipo={post.media_tipo} resolveUrl={resolveImg} className="size-full object-cover" />
          </div>
        )}
        <div className="mt-1 flex items-center gap-1 text-[12px] text-texto-secundario">
          <button type="button" aria-label="Comentários" onClick={() => aoAbrir(post)} className={`flex min-h-11 items-center gap-1.5 rounded-full px-3 ${CLASSE_TOQUE}`}>
            <MessageCircle aria-hidden="true" className="size-4" /> {post.analytics.comments}
          </button>
          <button type="button" aria-label={euCurti ? "Descurtir" : "Curtir"} aria-pressed={euCurti} onClick={() => aoCurtir(post.id)} className={`flex min-h-11 items-center gap-1.5 rounded-full px-3 ${euCurti ? "text-destaque" : ""} ${CLASSE_TOQUE}`}>
            <Heart aria-hidden="true" className={`size-4 ${euCurti ? "fill-destaque" : ""}`} /> {post.analytics.likes}
          </button>
        </div>
      </div>
    </article>
  );
}

function AbasDoPerfilBase({
  rede, aba, aoMudarAba, perfil, posts, respostas, carregando, erro, aoTentar, aoAbrirPost, aoCurtir, minhaId, fimRef, carregandoMais,
}: {
  rede: RedeSocial;
  aba: AbaPerfil;
  aoMudarAba: (a: AbaPerfil) => void;
  perfil: PerfilSocialApi;
  posts: Post[];
  respostas: RespostaPerfil[];
  carregando: boolean;
  erro: boolean;
  aoTentar: () => void;
  aoAbrirPost: (p: Post) => void;
  aoCurtir: (id: string) => void;
  minhaId: string;
  fimRef: (el: HTMLDivElement | null) => void;
  carregandoMais: boolean;
}) {
  const abas = abasDaRede(rede);
  const grade = rede !== "Twitter";
  const lista = aba === "Respostas" ? respostas.length : posts.length;
  return (
    <section data-perfil-rede={rede} aria-label={`Conteúdo de ${perfil.artista} no ${rede}`}>
      <ScrollRow rotulo="Abas do perfil" selecionado={aba} className="mb-1 border-b border-linha">
        {abas.map((a, i) => {
          const Icone = ICONE_ABA[a];
          return (
            <div key={a} data-scroll-item={a} className={`shrink-0 pr-2 ${i === 0 ? "pl-4" : ""} ${i === abas.length - 1 ? "pr-4" : ""}`}>
              <button type="button" data-aba-perfil={a} aria-pressed={aba === a} onClick={() => aoMudarAba(a)} className={classePilula(aba === a)}>
                <IndicadorPilula ativa={aba === a} grupo={`perfil-abas-${rede}`} />
                {Icone && <Icone aria-hidden="true" className="size-4 shrink-0" />}
                <RotuloPilula>{ROTULOS_ABA_PERFIL[a]}</RotuloPilula>
              </button>
            </div>
          );
        })}
      </ScrollRow>
      {carregando ? (
        <div aria-hidden="true" data-estado="carregando" className="grid grid-cols-3 gap-[2px] animate-pulse motion-reduce:animate-none">
          {Array.from({ length: 6 }, (_, i) => <div key={i} className={`bg-superficie-1 ${rede === "TikTok" ? "aspect-[9/16]" : "aspect-square"}`} />)}
        </div>
      ) : erro ? (
        <div role="alert" className="mx-4 rounded-[20px] bg-superficie-1 p-6 text-center">
          <p className="text-[15px] font-bold text-foreground">Não deu para carregar esta aba.</p>
          <button type="button" onClick={aoTentar} className={`mt-3 min-h-11 rounded-full bg-foreground px-5 text-[14px] font-bold text-background ${CLASSE_TOQUE}`}>Tentar de novo</button>
        </div>
      ) : lista === 0 ? (
        <div data-vazio="" className="flex flex-col items-center gap-2 px-6 py-14 text-center text-texto-secundario">
          {rede === "Twitter" ? <Twitter aria-hidden="true" className="size-9" /> : rede === "TikTok" ? <Music2 aria-hidden="true" className="size-9" /> : <ImageIcon aria-hidden="true" className="size-9" />}
          <p className="text-[14px] font-bold">{VAZIO[aba]}</p>
        </div>
      ) : aba === "Respostas" ? (
        <ul>
          {respostas.map((r, i) => (
            <li key={`${r.postId}-${i}`} className="border-b border-linha px-4 py-3">
              <p className="break-words text-[12px] text-texto-secundario">Respondendo a {r.postAutor} · {tempoRelativo(new Date(r.data).getTime())}</p>
              <p className="mt-0.5 whitespace-pre-line break-words text-[14px] leading-snug text-foreground">{r.texto}</p>
            </li>
          ))}
        </ul>
      ) : grade ? (
        <div data-grade={rede} className="grid grid-cols-3 gap-[2px]">
          {posts.map((p) => <Tile key={p.id} post={p} vertical={rede === "TikTok"} aoAbrir={aoAbrirPost} />)}
        </div>
      ) : (
        <div>
          {posts.map((p) => <LinhaTweet key={p.id} post={p} perfil={perfil} aoAbrir={aoAbrirPost} aoCurtir={aoCurtir} euCurti={!!minhaId && !!p.analytics.likedBy?.includes(minhaId)} />)}
        </div>
      )}
      <div ref={fimRef} className="py-3 text-center text-[12px] font-bold text-texto-secundario">{carregandoMais ? "carregando…" : ""}</div>
    </section>
  );
}

export const AbasDoPerfil = memo(AbasDoPerfilBase);
