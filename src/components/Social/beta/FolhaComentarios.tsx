// Comentários de um post (folha por cima do feed). Mesmas chamadas da tela antiga: listar, comentar como o artista do
// "Interagindo como" (com o @ dele na rede do post) e editar o próprio comentário. Os comentários de NPC (perfis
// inventados) vêm na mesma lista: tocar no autor abre o mini-perfil; ⋯ oculta (dono do post) ou denuncia.
import { useEffect, useRef, useState } from "react";
import { CornerDownRight, EyeOff, Flag, Heart, MoreHorizontal, Pencil, Send } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Folha } from "@/components/Beta/Folha";
import { ActionSheet, type AcaoMenu } from "@/components/ActionSheet";
import { comentariosExibidos } from "@/lib/social/cartao";
import { api } from "@/lib/api";
import { haptic } from "@/lib/telegram";
import { renderRichText } from "@/lib/richText";
import { tempoRelativo } from "@/lib/social/feed";
import { podeCurtirNpc } from "@/lib/social/npc/dono";
import { CLASSE_TOQUE } from "@/lib/movimento";
import type { Post } from "@/lib/social/tipos";
import { AvatarSocial } from "./AvatarSocial";
import { FolhaPerfilNpc, type PerfilNpc } from "./FolhaPerfilNpc";
import { atualizarPostNoCache, perfilNaRede, type ContextoSocial } from "./contexto";
import { invalidarPerfis, type PerfilSocialApi } from "@/lib/social/perfil";
import { montarFios } from "@/lib/social/fios";

/** O @ para o chip Responder: o autor do comentário já é um @ (quem comenta com o perfil do artista) ou um nome; nome
 *  com espaço procura o perfil do artista e usa o @ dele (nunca "@Kai Moreau "). */
export function arrobaDoComentario(autor: string, perfis: PerfilSocialApi[]): string {
  const a = (autor || "").trim().replace(/^@/, "");
  if (a && !/\s/.test(a)) return `@${a}`;
  const perfil = perfis.find((p) => (p.artista || "").trim().toLowerCase() === a.toLowerCase() && p.handle);
  return `@${(perfil?.handle ?? a.replace(/\s+/g, "")).replace(/^@/, "")}`;
}

type Comentario = {
  autor: string;
  texto: string;
  data?: string;
  telegram_id?: string;
  rowIndex?: number;
  avatar?: string;
  id?: string;
  /** Id do comentário respondido: a lista mostra este dentro dele (`montarFios`). */
  respA?: string;
  // Só nos de NPC:
  npc?: { id: string; handle: string; foto: string; bio: string };
  curtidasNpc?: number;
  curtido?: boolean;
};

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
  const campoRef = useRef<HTMLInputElement>(null);
  const [editando, setEditando] = useState<number | null>(null);
  const [textoEdicao, setTextoEdicao] = useState("");
  const idDoPost = postAberto?.id;
  const [menu, setMenu] = useState<Comentario | null>(null);
  const [perfilNpc, setPerfilNpc] = useState<PerfilNpc | null>(null);
  // Resposta a um comentário (de jogador ou de NPC): só vale enquanto o @ dele continuar no começo do texto.
  const respondendo = useRef<{ id: string; arroba: string } | null>(null);
  const souDonoDoPost = !!post?.telegram_id && String(post.telegram_id) === ctx.userId;
  const curtoNpc = !!post && podeCurtirNpc(post, ctx.userId, ctx.profiles);

  async function carregar(id: string) {
    try {
      setErro(false);
      setComentarios((await (api as any).listarComentariosSocial(id, true)) as Comentario[]);
    } catch {
      setErro(true);
      setComentarios([]);
    }
  }
  useEffect(() => {
    setComentarios(null);
    setNovo("");
    setEditando(null);
    setMenu(null);
    setPerfilNpc(null);
    respondendo.current = null;
    if (idDoPost) void carregar(idDoPost);
  }, [idDoPost]);

  async function enviar() {
    if (!post || !novo.trim() || !ctx.ativo || enviando) return;
    setEnviando(true);
    try {
      // O @ do meu artista NA REDE do post (ex.: o do Instagram se o post é do Instagram); sem perfil nessa rede, o nome.
      const perfil = perfilNaRede(ctx.profiles, ctx.ativo.nome, post.tipo);
      const alvo = respondendo.current;
      const respondeA = alvo && novo.trim().startsWith(alvo.arroba) ? alvo.id : undefined;
      const res = await (api as any).comentarPostSocial({ postId: post.id, autor: perfil?.handle || ctx.ativo.nome, texto: novo, respondeA }, ctx.myTgId);
      if (res?.ok) {
        haptic.success();
        setNovo("");
        respondendo.current = null;
        void carregar(post.id);
        invalidarPerfis(qc); // a resposta e o contador do perfil aparecem na hora
        atualizarPostNoCache(qc, post.id, (p) => ({ ...p, analytics: { ...p.analytics, comments: p.analytics.comments + 1 } }));
      } else {
        // O texto fica na caixa: nada se perde e a pessoa pode tentar de novo. A mensagem do servidor
        // (ex.: "Comentários desativados neste post.") diz o motivo quando houver.
        toast.error(res?.error || "Não deu para enviar o comentário. Tente de novo.");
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

  const mudarComentario = (id: string, muda: Partial<Comentario>) => setComentarios((l) => l?.map((c) => (c.id === id ? { ...c, ...muda } : c)) ?? l);

  async function curtirNpc(c: Comentario) {
    const curtir = !c.curtido;
    haptic.selection();
    mudarComentario(c.id!, { curtido: curtir });
    try {
      const res = await (api as any).curtirComentarioNpc(c.id, curtir, ctx.userId);
      if (!res?.ok) throw new Error("recusado");
    } catch {
      mudarComentario(c.id!, { curtido: !curtir });
      toast.error("Não deu para curtir. Tente de novo.");
    }
  }

  async function ocultar(c: Comentario) {
    try {
      const res = await (api as any).ocultarComentarioNpc(c.id, ctx.userId);
      if (!res?.ok) throw new Error("recusado");
      setComentarios((l) => l?.filter((x) => x.id !== c.id) ?? l);
      toast.success("Comentário ocultado deste post.");
    } catch {
      toast.error("Não deu para ocultar. Tente de novo.");
    }
  }

  async function denunciar(c: Comentario) {
    try {
      const res = await (api as any).denunciarComentarioNpc(c.id, ctx.userId);
      if (!res?.ok) throw new Error("recusado");
      toast.success("Denúncia enviada. Obrigado.");
    } catch {
      toast.error("Não deu para denunciar. Tente de novo.");
    }
  }

  const acoesDoMenu: AcaoMenu[] = menu
    ? [
        ...(souDonoDoPost ? [{ id: "ocultar", rotulo: "Ocultar", icone: EyeOff, aoEscolher: () => void ocultar(menu) }] : []),
        { id: "denunciar", rotulo: "Denunciar", icone: Flag, destrutiva: true, aoEscolher: () => void denunciar(menu) },
      ]
    : [];

  const nComentarios = !post ? 0 : comentarios ? Math.max(post.analytics.comments, comentarios.length) : comentariosExibidos(post, Date.now());

  return (
    <>
    <Folha aberto={!!postAberto} titulo={post?.trancado ? "Comentários" : `Comentários · ${nComentarios}`} aoFechar={aoFechar} movimento="beta" alturaMax="max-h-[78dvh]">
      {(fechar) =>
        post && (
          <div className="flex min-h-0 flex-col">
            {/* O post e os comentários rolam juntos; o campo de escrever fica sempre à vista embaixo. */}
            <div className="flex max-h-[44dvh] min-h-24 flex-col overflow-y-auto overscroll-contain" aria-live="polite">
              <div data-post-folha="" className="mb-1 rounded-2xl bg-superficie-1 p-3">
                <button
                  type="button"
                  aria-label={`Abrir o perfil de ${post.autor}`}
                  onClick={() => fechar(() => ctx.abrirPerfil(post.autor, post.tipo))}
                  className={`min-h-11 max-w-full break-words text-left text-[13px] font-bold text-texto-secundario ${CLASSE_TOQUE}`}
                >
                  {post.autor}
                </button>
                <p className="whitespace-pre-wrap break-words text-[14px] leading-snug text-foreground">{renderRichText(post.texto, { hashtags: true })}</p>
              </div>
              {comentarios === null ? (
                <div aria-hidden="true" className="space-y-3 py-3">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="h-12 animate-pulse rounded-2xl bg-superficie-1 motion-reduce:animate-none" />
                  ))}
                </div>
              ) : erro ? (
                <p className="py-6 text-center text-[14px] text-texto-secundario">Não deu para carregar os comentários. Feche e abra de novo.</p>
              ) : comentarios.length === 0 && !post.trancado ? (
                <p className="py-6 text-center text-[14px] text-texto-secundario">Ninguém comentou ainda. Seja o primeiro.</p>
              ) : (
                montarFios(comentarios).flatMap(({ c: raiz, respostas }) => [raiz, ...respostas].map((c, j) => ({ c, resposta: j > 0 }))).map(({ c, resposta }, i) => {
                  const ms = c.data ? new Date(c.data).getTime() : NaN;
                  const npc = c.npc;
                  const abrirNpc = npc ? () => setPerfilNpc({ nome: c.autor, handle: npc.handle, foto: npc.foto, bio: npc.bio }) : undefined;
                  const curtidas = (c.curtidasNpc ?? 0) + (c.curtido ? 1 : 0);
                  return (
                    <div
                      key={c.id ?? c.rowIndex ?? i}
                      data-comentario=""
                      data-resposta={resposta ? "" : undefined}
                      className={resposta ? "ml-[54px] flex min-w-0 gap-2.5 pb-3" : "flex min-w-0 gap-3 border-t border-linha py-3 first:border-t-0"}
                    >
                      {abrirNpc ? (
                        <button type="button" data-comentario-avatar="" aria-label={`Ver quem é ${c.autor}`} onClick={abrirNpc} className={`-my-px -mr-0.5 grid size-11 shrink-0 place-items-center self-start ${CLASSE_TOQUE}`}>
                          <AvatarSocial nome={c.autor} foto={c.avatar} canto className={resposta ? "size-8" : "size-[42px]"} />
                        </button>
                      ) : (
                        <span data-comentario-avatar="" className="shrink-0">
                          <AvatarSocial nome={c.autor} foto={c.avatar} canto className={resposta ? "size-8" : "size-[42px]"} />
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        {npc ? (
                          <div className="flex min-w-0 items-start gap-1">
                            <button type="button" data-comentario-nome="" onClick={abrirNpc} className={`-mt-2 flex min-h-11 min-w-0 flex-1 flex-wrap content-center items-baseline gap-x-1 px-1 text-left ${CLASSE_TOQUE}`}>
                              <span className="break-words text-[13px] font-extrabold leading-tight text-foreground">{c.autor}</span>
                              <span className="break-all text-[12px] font-bold text-texto-secundario">@{npc.handle.replace(/^@/, "")}</span>
                            </button>
                            <button
                              type="button"
                              aria-label={`Opções do comentário de ${c.autor}`}
                              onClick={() => setMenu(c)}
                              className={`-mt-2 grid size-11 shrink-0 place-items-center text-texto-secundario ${CLASSE_TOQUE}`}
                            >
                              <MoreHorizontal aria-hidden="true" className="size-4" />
                            </button>
                          </div>
                        ) : (
                          <p data-comentario-nome="" className="break-words text-[13px] font-extrabold leading-tight text-foreground">{c.autor}</p>
                        )}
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
                            <p data-comentario-texto="" className="mb-1 mt-0.5 whitespace-pre-wrap break-words text-[13px] leading-normal text-foreground">{c.texto}</p>
                            <div className="flex min-w-0 flex-wrap items-center gap-x-2">
                              <button
                                type="button"
                                data-responder=""
                                onClick={() => {
                                  haptic.selection();
                                  const arroba = npc ? `@${npc.handle.replace(/^@/, "")}` : arrobaDoComentario(c.autor, ctx.profiles as PerfilSocialApi[]);
                                  respondendo.current = c.id ? { id: c.id, arroba } : null;
                                  setNovo(`${arroba} `);
                                  campoRef.current?.focus();
                                }}
                                className={`relative inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[10px] bg-superficie-2 px-2.5 text-[12px] font-extrabold text-foreground ${CLASSE_TOQUE} after:absolute after:left-1/2 after:top-1/2 after:h-11 after:w-full after:min-w-11 after:-translate-x-1/2 after:-translate-y-1/2 after:content-['']`}
                              >
                                <CornerDownRight aria-hidden="true" className="size-3.5 shrink-0" /> <span>Responder</span>
                              </button>
                              {npc &&
                                (curtoNpc ? (
                                  <button
                                    type="button"
                                    aria-label={c.curtido ? "Descurtir" : "Curtir"}
                                    aria-pressed={!!c.curtido}
                                    onClick={() => void curtirNpc(c)}
                                    className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 px-1 text-[12px] font-bold ${c.curtido ? "text-destaque" : "text-texto-secundario"}`}
                                  >
                                    <Heart aria-hidden="true" className={`size-3.5 shrink-0 ${c.curtido ? "fill-destaque" : ""}`} /> <span>{curtidas}</span>
                                  </button>
                                ) : (
                                  curtidas > 0 && (
                                    <span className="inline-flex shrink-0 items-center gap-1 px-1 text-[12px] font-bold text-texto-secundario">
                                      <Heart aria-hidden="true" className="size-3.5 shrink-0" /> <span>{curtidas}</span>
                                      <span className="sr-only">curtidas</span>
                                    </span>
                                  )
                                ))}
                              {c.rowIndex && c.telegram_id && String(c.telegram_id) === ctx.userId && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    haptic.selection();
                                    setEditando(c.rowIndex!);
                                    setTextoEdicao(c.texto);
                                  }}
                                  className="inline-flex min-h-11 shrink-0 items-center gap-1.5 px-1 text-[12px] font-bold text-texto-secundario"
                                >
                                  <Pencil aria-hidden="true" className="size-3.5 shrink-0" /> <span>Editar</span>
                                </button>
                              )}
                              {Number.isFinite(ms) && <span data-comentario-hora="" className="ml-auto shrink-0 text-[11px] font-bold text-texto-secundario">{tempoRelativo(ms)}</span>}
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            {post.trancado ? (
              <p data-comentarios-trancados="" className="border-t border-linha px-1 py-4 text-center text-[14px] text-texto-secundario">
                Comentários desativados
              </p>
            ) : (
              <div className="flex items-center gap-2 border-t border-linha pt-3">
                {ctx.ativo && <AvatarSocial nome={ctx.ativo.nome} foto={ctx.ativo.foto} className="size-[34px]" />}
                <input
                  ref={campoRef}
                  type="text"
                  value={novo}
                  onChange={(e) => setNovo(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void enviar()}
                  aria-label="Escrever comentário"
                  placeholder={ctx.ativo ? `Comentar como ${ctx.ativo.nome}…` : "Escolha um perfil para comentar"}
                  disabled={!ctx.ativo}
                  className="h-11 min-w-0 flex-1 rounded-full border border-linha-controle bg-background px-4 text-base text-foreground outline-none placeholder:text-texto-secundario focus:ring-2 focus:ring-destaque/60"
                />
                <button
                  type="button"
                  onClick={() => void enviar()}
                  disabled={enviando || !novo.trim() || !ctx.ativo}
                  aria-label="Enviar comentário"
                  className={`grid size-11 shrink-0 place-items-center rounded-full bg-destaque text-background disabled:opacity-40 ${CLASSE_TOQUE}`}
                >
                  <Send aria-hidden="true" className="size-[18px]" />
                </button>
              </div>
            )}
          </div>
        )
      }
    </Folha>
    <ActionSheet aberto={!!postAberto && !!menu} titulo={menu?.autor} acoes={acoesDoMenu} aoFechar={() => setMenu(null)} movimento="beta" />
    <FolhaPerfilNpc perfil={postAberto ? perfilNpc : null} aoFechar={() => setPerfilNpc(null)} />
    </>
  );
}
