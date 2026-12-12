// Fileira de Stories do topo do Feed (Instagram, últimas 24 h). Busca própria (`subtipo=Story&desde=`): a página do
// feed não alcança os Stories. O visualizador é o StoriesViewer (a peça antiga, com `visual="beta"`).
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence } from "motion/react";
import { Plus } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { haptic } from "@/lib/telegram";
import { opcoesConsulta } from "@/lib/consultas";
import { ScrollRow } from "@/components/ScrollRow";
import { StoriesViewer } from "@/components/Social/StoriesViewer";
import type { Post } from "@/lib/social/tipos";
import { gruposDeStory } from "@/lib/social/feed";
import { AvatarSocial } from "./AvatarSocial";
import type { ContextoSocial } from "./contexto";

const TTL_STORY_MS = 24 * 60 * 60 * 1000;

function useVistos(userId: string) {
  const chave = `empire_seen_stories_${userId || "anon"}`;
  const [vistos, setVistos] = useState<Set<string>>(new Set());
  useEffect(() => {
    try {
      const bruto = localStorage.getItem(chave);
      setVistos(bruto ? new Set(JSON.parse(bruto)) : new Set());
    } catch {
      setVistos(new Set());
    }
  }, [chave]);
  const marcar = (id: string) =>
    setVistos((prev) => {
      if (prev.has(id)) return prev;
      const novo = new Set(prev).add(id);
      try {
        localStorage.setItem(chave, JSON.stringify([...novo]));
      } catch {
        /* sem storage: vale na sessão */
      }
      return novo;
    });
  return { vistos, marcar };
}

export function FileiraStories({
  ctx,
  aoNovoStory,
  aoCurtir,
  likedPulse,
}: {
  ctx: ContextoSocial;
  aoNovoStory: () => void;
  aoCurtir: (id: string) => void;
  likedPulse: string | null;
}) {
  const qc = useQueryClient();
  const consulta = useQuery({
    queryKey: ["social", "stories"],
    queryFn: async () => {
      const data = await (api as any).listarPostsSocial({
        rede: "Instagram",
        subtipo: "Story",
        desde: Date.now() - TTL_STORY_MS,
        ordem: "data",
        limite: 100,
      });
      if (!Array.isArray(data?.itens)) throw new Error("resposta inválida");
      return data.itens as Post[];
    },
    ...opcoesConsulta("social"),
  });
  const grupos = useMemo(() => gruposDeStory(consulta.data ?? []), [consulta.data]);
  const { vistos, marcar } = useVistos(ctx.userId);
  const [aberto, setAberto] = useState<{ autor: string; index: number } | null>(null);
  const grupoAberto = aberto ? grupos.find((g) => g.autor === aberto.autor) : undefined;
  const indiceAberto = grupoAberto && aberto ? Math.min(aberto.index, grupoAberto.items.length - 1) : 0;
  useEffect(() => {
    const s = grupoAberto?.items[indiceAberto];
    if (s) marcar(s.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grupoAberto, indiceAberto]);

  async function excluir(story: Post, grupo: { autor: string; items: Post[] }) {
    haptic.selection();
    if (!confirm("Excluir este story? Não dá pra desfazer.")) return;
    const res: any = await api.deletarPostSocial(story.id, ctx.userId);
    if (res.ok) {
      haptic.success();
      if (grupo.items.length > 1) {
        const idx = grupo.items.findIndex((it) => it.id === story.id);
        setAberto({ autor: grupo.autor, index: Math.max(0, idx - 1) });
      } else setAberto(null);
      void qc.invalidateQueries({ queryKey: ["social", "stories"] });
      void qc.invalidateQueries({ queryKey: ["social", "feed"] });
    } else {
      alert(res.error || res.erro || "Não deu pra excluir o story.");
    }
  }

  if (consulta.isPending) {
    return (
      <div aria-hidden="true" data-estado="carregando" className="mb-4 flex gap-3.5 overflow-hidden px-4">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="flex w-[64px] shrink-0 flex-col items-center gap-1.5">
            <div className="size-16 animate-pulse rounded-full bg-superficie-1 motion-reduce:animate-none" />
            <div className="h-2.5 w-10 animate-pulse rounded bg-superficie-1 motion-reduce:animate-none" />
          </div>
        ))}
      </div>
    );
  }
  if (grupos.length === 0 && !ctx.ativo) return null;
  return (
    <section aria-label="Stories" className="mb-3">
      <ScrollRow rotulo="Stories dos artistas" className="-mx-0">
        {ctx.ativo && (
          <div data-scroll-item="novo" className="shrink-0 pl-4 pr-3.5">
            <button type="button" onClick={() => { haptic.selection(); aoNovoStory(); }} className="flex min-h-[88px] w-[68px] min-w-0 flex-col items-center gap-1.5 px-1">
              <span className="grid size-16 place-items-center rounded-full border-2 border-dashed border-texto-secundario/60 text-texto-secundario">
                <Plus aria-hidden="true" className="size-6" />
              </span>
              <span className="w-full break-words text-center text-[12px] font-bold leading-tight text-texto-secundario">Seu story</span>
            </button>
          </div>
        )}
        {grupos.map((g, i) => {
          const visto = g.items.every((p) => vistos.has(p.id));
          const primeiroNaoVisto = g.items.findIndex((p) => !vistos.has(p.id));
          const ultimo = g.items[g.items.length - 1];
          return (
            <div key={g.autor} data-scroll-item={g.autor} data-story-grupo={g.autor} className={`shrink-0 ${i === grupos.length - 1 ? "pr-4" : "pr-3.5"} ${!ctx.ativo && i === 0 ? "pl-4" : ""}`}>
              <button
                type="button"
                onClick={() => {
                  haptic.selection();
                  setAberto({ autor: g.autor, index: primeiroNaoVisto === -1 ? 0 : primeiroNaoVisto });
                }}
                className="flex min-h-[88px] w-[68px] min-w-0 flex-col items-center gap-1.5 px-1"
              >
                <span className={`rounded-full p-[2.5px] ${visto ? "bg-superficie-2" : "bg-gradient-to-tr from-[color:var(--social-anel-a)] via-[color:var(--social-anel-b)] to-[color:var(--social-anel-a)]"}`}>
                  <span className="block rounded-full border-2 border-background">
                    <AvatarSocial nome={g.autor} foto={ultimo.avatar} className="size-[54px]" />
                  </span>
                </span>
                <span className={`w-full break-words text-center text-[12px] font-bold leading-tight ${visto ? "text-texto-secundario" : "text-foreground"}`}>{g.autor}</span>
              </button>
            </div>
          );
        })}
      </ScrollRow>
      <AnimatePresence>
        {grupoAberto && (
          <StoriesViewer
            visual="beta"
            group={grupoAberto}
            index={indiceAberto}
            myTgId={ctx.myTgId}
            userId={ctx.userId}
            likedPulse={likedPulse}
            onIndexChange={(i) => setAberto({ autor: grupoAberto.autor, index: i })}
            onLike={aoCurtir}
            onExcluir={excluir}
            onClose={() => setAberto(null)}
          />
        )}
      </AnimatePresence>
    </section>
  );
}

