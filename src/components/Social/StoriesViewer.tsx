// Visualizador de Story em tela cheia. Movido de src/routes/social.tsx (Task 8, fase 4).
// Navegação entre os stories do mesmo autor (toque na direita avança, na esquerda volta,
// igual Instagram). O grupo vem já atualizado de quem hospeda (reflete curtida/novo story na hora).
import { motion } from "motion/react";
import { ChevronLeft, ChevronRight, Heart, Trash2, X } from "lucide-react";
import { resolveImg } from "@/lib/api";
import { SmartImg } from "@/components/SmartImg";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { haptic } from "@/lib/telegram";
import type { Post } from "@/lib/social/tipos";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import { PostMedia, StoryMusicCard } from "@/components/Social/MidiaSocial";

export interface GrupoStory {
  autor: string;
  handle?: string;
  avatar?: string;
  items: Post[];
}

export function StoriesViewer({
  group,
  index,
  myTgId,
  userId,
  likedPulse,
  onIndexChange,
  onLike,
  onExcluir,
  onClose,
  visual = "antigo",
}: {
  group: GrupoStory;
  /** Índice do story aberto dentro de `group.items` (quem hospeda guarda). */
  index: number;
  myTgId: string;
  userId?: string;
  likedPulse: string | null;
  onIndexChange: (i: number) => void;
  onLike: (postId: string) => void;
  onExcluir?: (story: Post, group: GrupoStory) => void;
  onClose: () => void;
  /** R14: "beta" = contraste medível (hex), texto que quebra, botões maiores. Alvo de toque e voltar valem nas duas. */
  visual?: "antigo" | "beta";
}) {
  const beta = visual === "beta";
  // Camada por cima: entrada própria no histórico (voltar fecha só o visualizador).
  const { fechar } = useHistoryOverlay(true, onClose);
  const story = group.items[index];
  const liked = !!myTgId && !!story.analytics.likedBy?.includes(myTgId);

  const goTo = (i: number) => {
    if (i < 0) return; // já é o primeiro — toque na esquerda não faz nada
    if (i >= group.items.length) {
      onClose(); // acabaram os stories desse autor — fecha
      return;
    }
    haptic.selection();
    onIndexChange(i);
  };

  return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        data-peca-social="stories" className={`toque-44 fixed inset-0 z-[130] bg-veu-90 flex items-center justify-center sm:p-6${beta ? " peca-visual-beta" : ""}`}
      >
        {/* Sem limite de tamanho, o story (imagem vertical 9:16)
            esticava/cortava exageradamente em telas largas de
            desktop — mobile já ficava certo por já ser estreito. Cai
            pra um painel no formato de story de verdade a partir de
            sm, centralizado, em vez do full-bleed que só faz sentido
            em tela de celular. */}
        <div className="relative w-full h-full sm:h-auto sm:max-h-full sm:w-auto sm:aspect-[9/16] sm:max-w-md sm:rounded-2xl sm:overflow-hidden bg-veu-100">
          {story.material ? (
            <StoryMusicCard material={story.material} audio={story.audio} autoplay />
          ) : story.media_url ? (
            <PostMedia
              url={story.media_url}
              tipo={story.media_tipo}
              resolveUrl={resolveImg}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full grid place-items-center text-muted-foreground text-xs font-black uppercase">
              Story
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-veu-60 via-transparent to-veu-70 pointer-events-none" />

          {/* Barrinhas de progresso — uma por story do autor, igual
              Instagram, pra saber quantos tem e onde você está. */}
          {group.items.length > 1 && (
            <div
              className="absolute inset-x-3 top-0 flex gap-1 z-10"
              style={{ marginTop: "calc(env(safe-area-inset-top) + 8px)" }}
            >
              {group.items.map((it, i) => (
                <div key={it.id} className="h-[3px] flex-1 rounded-full bg-superficie-5 overflow-hidden">
                  <div className={`h-full bg-white ${i <= index ? "w-full" : "w-0"}`} />
                </div>
              ))}
            </div>
          )}

          {/* Zonas de toque esquerda/direita pra navegar entre os
              stories do mesmo autor — com uma setinha discreta
              avisando que dá pra avançar/voltar. */}
          {group.items.length > 1 && (
            <>
              {index > 0 && (
                <button
                  onClick={() => goTo(index - 1)}
                  className="absolute inset-y-0 left-0 w-[35%] z-10 flex items-center justify-start pl-2 opacity-35 active:opacity-90 transition-opacity"
                  aria-label="Story anterior"
                >
                  <ChevronLeft className="size-6 text-texto-principal" />
                </button>
              )}
              <button
                onClick={() => goTo(index + 1)}
                className="absolute inset-y-0 right-0 w-[35%] z-10 flex items-center justify-end pr-2 opacity-35 active:opacity-90 transition-opacity"
                aria-label="Próximo story"
              >
                <ChevronRight className="size-6 text-texto-sobre-midia" />
              </button>
            </>
          )}

          {/* Cabeçalho */}
          <div
            className="absolute inset-x-0 top-0 flex items-center gap-2.5 px-4 z-10"
            style={{ paddingTop: `calc(env(safe-area-inset-top) + ${group.items.length > 1 ? "22px" : "14px"})` }}
          >
            <div className="size-9 rounded-full overflow-hidden bg-secondary border border-linha-4 shrink-0 grid place-items-center">
              <SmartImg
                src={story.avatar}
                alt=""
                className="w-full h-full object-cover"
                fallback={<span className="text-[10px] font-black uppercase">{story.autor[0]}</span>}
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className={`text-sm font-black text-texto-sobre-midia ${beta ? "break-words" : "truncate"} flex items-center gap-1`}>
                {story.autor}
                <VerifiedBadge className="size-3.5 shrink-0" />
              </p>
              <p className={`${beta ? "text-xs text-[color:var(--social-texto-suave)] break-all" : "text-[11px] text-texto-sobre-midia-70 truncate"}`}>{story.handle}</p>
            </div>
            {story.telegram_id && String(story.telegram_id) === String(userId || "") && (
              <button
                onClick={() => onExcluir?.(story, group)}
                aria-label="Excluir story"
                className={`${beta ? "size-11 bg-veu-55" : "size-9 bg-veu-40"} rounded-full border border-linha-3 grid place-items-center text-texto-sobre-midia shrink-0`}
              >
                <Trash2 className="size-4" />
              </button>
            )}
            <button
              onClick={() => fechar()}
              aria-label="Fechar"
              className={`${beta ? "size-11 bg-veu-55" : "size-9 bg-veu-40"} rounded-full border border-linha-3 grid place-items-center text-texto-sobre-midia shrink-0`}
            >
              <X className="size-4.5" />
            </button>
          </div>

          {/* Texto do story sobreposto na foto */}
          {story.texto && (
            <div className="absolute inset-x-6 bottom-24 sm:bottom-28 text-center z-10 pointer-events-none">
              <p className="text-2xl sm:text-3xl font-black italic text-texto-sobre-midia leading-tight [text-shadow:0_2px_16px_rgba(0,0,0,0.7)] whitespace-pre-wrap">
                {story.texto}
              </p>
            </div>
          )}

          {/* Curtir */}
          <div
            className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 px-4 pb-4 z-10"
            style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 16px)" }}
          >
            <button
              onClick={() => onLike(story.id)}
              className="flex items-center gap-2 min-w-0"
            >
              <motion.div animate={likedPulse === story.id ? { scale: [1, 1.4, 1] } : { scale: 1 }}>
                <Heart className={`size-6 ${liked ? "fill-icone-rosado-500 text-texto-rosado-500" : "text-texto-sobre-midia"}`} />
              </motion.div>
              {story.analytics.likes > 0 && (
                <span className={`${beta ? "text-sm break-words" : "text-xs truncate"} text-texto-sobre-midia-90 font-semibold`}>
                  {story.analytics.likes} curtida{story.analytics.likes === 1 ? "" : "s"}
                </span>
              )}
            </button>
            <button
              onClick={() => onLike(story.id)}
              className="px-5 py-2 rounded-full bg-white text-black text-xs font-black uppercase tracking-wide shrink-0"
            >
              {liked ? "Curtido" : "Curtir"}
            </button>
          </div>
        </div>
      </motion.div>
  );
}
