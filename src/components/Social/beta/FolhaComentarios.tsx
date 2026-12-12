// Comentários de um post (folha por cima do feed). Mesmas chamadas da tela antiga: listar, comentar como o artista do
// "Interagindo como" (com o @ dele na rede do post) e editar o próprio comentário.
import { useEffect, useRef, useState } from "react";
import { Pencil, Send } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Folha } from "@/components/Beta/Folha";
import { api } from "@/lib/api";
import { haptic } from "@/lib/telegram";
import { renderRichText } from "@/lib/richText";
import type { Post } from "@/lib/social/tipos";
import { AvatarSocial } from "./AvatarSocial";
import { atualizarPostNoCache, perfilNaRede, type ContextoSocial } from "./contexto";
import { invalidarPerfis } from "@/lib/social/perfil";

type Comentario = { autor: string; texto: string; data?: string; telegram_id?: string; rowIndex?: number; avatar?: string };

export function FolhaComentarios({ post: postAberto, ctx, aoFechar }: { post: Post | null; ctx: ContextoSocial; aoFechar: () => void }) {
  // Guarda o último post: na saída da folha o conteúdo não some antes da animação acabar.
  const ultimo = useRef<Post | null>(null);
  if (postAberto) ultimo.current = postAberto;
  const post = postAberto ?? ultimo.current;
  const qc = useQueryClient();
  const [comentarios, setComentarios] = useState<Comentario[] | null>(null);
  const [erro, setErro] = useState(false);
  const [novo, setNovo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [editando, setEditando] = useState<number | null>(null);
  const [textoEdicao, setTextoEdicao] = useState("");
  const idDoPost = postAberto?.id;

  async function carregar(id: string) {
    try {
      setErro(false);
      setComentarios((await (api as any).listarComentariosSocial(id)) as Comentario[]);
    } catch {
      setErro(true);
      setComentarios([]);
    }
  }
  useEffect(() => {
    setComentarios(null);
    setNovo("");
    setEditando(null);
    if (idDoPost) void carregar(idDoPost);
  }, [idDoPost]);

  async function enviar() {
    if (!post || !novo.trim() || !ctx.ativo || enviando) return;
    setEnviando(true);
    try {
      // O @ do meu artista NA REDE do post (ex.: o do Instagram se o post é do Instagram); sem perfil nessa rede, o nome.
      const perfil = perfilNaRede(ctx.profiles, ctx.ativo.nome, post.tipo);
      const res = await (api as any).comentarPostSocial({ postId: post.id, autor: perfil?.handle || ctx.ativo.nome, texto: novo }, ctx.myTgId);
      if (res?.ok) {
        haptic.success();
        setNovo("");
        void carregar(post.id);
        invalidarPerfis(qc); // a resposta e o contador do perfil aparecem na hora
        atualizarPostNoCache(qc, post.id, (p) => ({ ...p, analytics: { ...p.analytics, comments: p.analytics.comments + 1 } }));
      } else {
        // O texto fica na caixa: nada se perde e a pessoa pode tentar de novo.
        toast.error("Não deu para enviar o comentário. Tente de novo.");
      }
    } catch {
      toast.error("Não deu para enviar o comentário. Confira a conexão e tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  async function salvarEdicao() {
    if (!post || !editando || !textoEdicao.trim()) return;
    try {
      const res = await (api as any).editarComentarioSocial(editando, textoEdicao.trim(), ctx.userId);
      if (res?.ok) {
        haptic.success();
        setEditando(null);
        void carregar(post.id);
      } else {
        toast.error("Não deu para salvar a edição. Tente de novo.");
      }
    } catch {
      toast.error("Não deu para salvar a edição. Confira a conexão e tente de novo.");
    }
  }

  return (
    <Folha aberto={!!postAberto} titulo="Comentários" aoFechar={aoFechar} movimento="beta" alturaMax="max-h-[88dvh]">
      {() =>
        post && (
          <div className="flex min-h-0 flex-col gap-3 px-4 pb-4">
            <div className="rounded-2xl bg-superficie-1 p-3">
              <p className="break-words text-[12px] font-bold text-texto-secundario">{post.autor}</p>
              <p className="mt-1 whitespace-pre-wrap break-words text-[14px] leading-snug text-foreground">{renderRichText(post.texto, { hashtags: true })}</p>
            </div>
            <div className="flex max-h-[42dvh] min-h-24 flex-col gap-4 overflow-y-auto pr-1" aria-live="polite">
              {comentarios === null ? (
                <div aria-hidden="true" className="space-y-3">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="h-12 animate-pulse rounded-2xl bg-superficie-1 motion-reduce:animate-none" />
                  ))}
                </div>
              ) : erro ? (
                <p className="py-6 text-center text-[14px] text-texto-secundario">Não deu para carregar os comentários. Feche e abra de novo.</p>
              ) : comentarios.length === 0 ? (
                <p className="py-6 text-center text-[14px] text-texto-secundario">Ninguém comentou ainda. Seja o primeiro.</p>
              ) : (
                comentarios.map((c, i) => (
                  <div key={c.rowIndex ?? i} className="flex min-w-0 gap-3">
                    <AvatarSocial nome={c.autor} foto={c.avatar} className="size-9" />
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-[13px] font-bold leading-tight text-foreground">{c.autor}</p>
                      {editando !== null && editando === c.rowIndex ? (
                        <div className="mt-1.5">
                          <textarea
                            value={textoEdicao}
                            onChange={(e) => setTextoEdicao(e.target.value)}
                            rows={2}
                            autoFocus
                            aria-label="Editar comentário"
                            className="w-full resize-none rounded-xl bg-superficie-1 px-3 py-2 text-base text-foreground outline-none focus:ring-2 focus:ring-destaque/60"
                          />
                          <div className="mt-1 flex justify-end gap-2">
                            <button type="button" onClick={() => setEditando(null)} className="min-h-11 rounded-full bg-superficie-1 px-4 text-[13px] font-bold text-texto-secundario">
                              Cancelar
                            </button>
                            <button type="button" onClick={salvarEdicao} disabled={!textoEdicao.trim()} className="min-h-11 rounded-full bg-foreground px-4 text-[13px] font-bold text-background disabled:opacity-50">
                              Salvar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <p className="mt-0.5 whitespace-pre-wrap break-words text-[14px] leading-snug text-foreground/90">{c.texto}</p>
                          {c.rowIndex && c.telegram_id && String(c.telegram_id) === ctx.userId && (
                            <button
                              type="button"
                              onClick={() => {
                                haptic.selection();
                                setEditando(c.rowIndex!);
                                setTextoEdicao(c.texto);
                              }}
                              className="mt-0.5 inline-flex min-h-11 items-center gap-1.5 px-1 text-[12px] font-bold text-texto-secundario"
                            >
                              <Pencil aria-hidden="true" className="size-3.5 shrink-0" /> <span>Editar</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="flex gap-2 border-t border-linha pt-3">
              <input
                type="text"
                value={novo}
                onChange={(e) => setNovo(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void enviar()}
                aria-label="Escrever comentário"
                placeholder={ctx.ativo ? `Comentar como ${ctx.ativo.nome}…` : "Escolha um perfil para comentar"}
                disabled={!ctx.ativo}
                className="h-11 min-w-0 flex-1 rounded-full bg-superficie-1 px-4 text-base text-foreground outline-none placeholder:text-texto-secundario focus:ring-2 focus:ring-destaque/60"
              />
              <button
                type="button"
                onClick={() => void enviar()}
                disabled={enviando || !novo.trim() || !ctx.ativo}
                aria-label="Enviar comentário"
                className="grid size-11 shrink-0 place-items-center rounded-full bg-foreground text-background disabled:opacity-40"
              >
                <Send aria-hidden="true" className="size-[18px]" />
              </button>
            </div>
          </div>
        )
      }
    </Folha>
  );
}
