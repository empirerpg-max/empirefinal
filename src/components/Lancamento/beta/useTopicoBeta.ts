// Dados do tópico/lançamento no Beta (fase 2+3, Task 15). Copia a lógica do `selectedTopic` de Forum.tsx
// (chamadas em src/lib/forum/topico.ts).
//
// VELOCIDADE (09/12, pedido do dono: "quero um site fluido, que eu clique e abra na hora"):
// isto era `useState` + `useEffect` + `fetch` cru, SEM cache. Abrir o mesmo tópico de novo
// custava a busca inteira outra vez, sempre. Agora passa pelo React Query, que a lista do
// Fórum já usava: reabrir mostra na hora o que está guardado e atualiza por trás. As
// mudanças na hora (reação, edição) continuam sendo aplicadas na mão, agora no cache.
import { useCallback, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { chaveTopico, opcoesTopico } from "@/lib/forum/cacheTopico";
import { getStoredLogin } from "@/components/LoginScreen";
import { useJogador, useIsAdmin } from "@/hooks/useJogador";
import {
  aplicarReacao,
  carregarComentarios,
  contaComoComentado,
  executarAcaoAdmin,
  montarCorpoComentario,
  type AcaoAdmin,
  type ComentarioTopico,
  type NovoComentario,
  type RefLancamento,
  type ResultadoComentarios,
} from "@/lib/forum/topico";

export type ResultadoComentar = { ok: boolean; erro?: string; contaComoComentado: boolean; dados?: any };

export function useTopicoBeta(ref: RefLancamento) {
  const { jogador } = useJogador();
  const ehAdmin = useIsAdmin();
  const meuId = jogador?.id || "";
  const qc = useQueryClient();
  const chave = useMemo(() => chaveTopico(ref), [ref.tipo, ref.id, ref.origem]); // eslint-disable-line react-hooks/exhaustive-deps
  const [adminCarregando, setAdminCarregando] = useState<"pendente" | "excluir" | null>(null);
  const [adminMensagem, setAdminMensagem] = useState<string | null>(null);

  // As mesmas opções que a lista usa pra pré-carregar no toque (ver opcoesTopico).
  const consulta = useQuery(opcoesTopico(ref));

  const dados = consulta.data;
  const topico = dados?.media ?? null;
  const comentarios = useMemo(() => dados?.comentarios ?? [], [dados]);
  // Primeira carga = não há NADA guardado pra mostrar. Com dado guardado a tela abre na hora
  // e a atualização acontece por trás, sem esqueleto.
  const carregando = consulta.isPending;
  const erro = consulta.isError;
  const falhaNoTopico = consulta.isError || !!dados?.falhaNoTopico;
  const topicIdReal = dados?.topicIdReal ?? "";

  const recarregar = useCallback(async () => {
    await consulta.refetch();
  }, [consulta]);

  /** Troca a lista de comentários no cache (mudança na hora, antes da resposta do servidor). */
  const mexerNosComentarios = useCallback(
    (f: (c: ComentarioTopico[]) => ComentarioTopico[]) => {
      qc.setQueryData(chave, (velho: ResultadoComentarios | undefined) =>
        velho ? { ...velho, comentarios: f(velho.comentarios) } : velho,
      );
    },
    [qc, chave],
  );
  const comentariosAgora = useCallback(
    () => (qc.getQueryData(chave) as ResultadoComentarios | undefined)?.comentarios ?? [],
    [qc, chave],
  );

  const topicIdParaGravar = topicIdReal || String(topico?.topicId || topico?.telegramTopicId || ref.id);
  const titulo = String(topico?.title || ref.id);

  /** Comentário/resposta (POST /api/forum/comment). Recarrega a lista no sucesso. */
  const comentar = useCallback(
    async (c: NovoComentario): Promise<ResultadoComentar> => {
      const naoConta = false;
      try {
        const nome = getStoredLogin()?.nome || jogador?.usuario || "";
        const res = await fetch("/api/forum/comment", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            montarCorpoComentario({ tipo: ref.tipo, titulo, topicId: topicIdParaGravar, jogadorId: meuId, nomeJogador: nome }, c),
          ),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.success) {
          return { ok: false, erro: json?.error || "Não deu pra enviar. Tente de novo.", contaComoComentado: naoConta };
        }
        void recarregar();
        return { ok: true, contaComoComentado: contaComoComentado({ ...c, semAvaliacao: c.semAvaliacao || json.data?.semAvaliacao }), dados: json.data };
      } catch {
        return { ok: false, erro: "Não deu pra enviar (falha de rede). Tente de novo.", contaComoComentado: naoConta };
      }
    },
    [ref.tipo, titulo, topicIdParaGravar, meuId, jogador?.usuario, recarregar],
  );

  /** Reação (POST /api/forum/comment-reaction): muda na hora e volta a do servidor. */
  const reagir = useCallback(
    async (id: string, emoji: string) => {
      const c = comentariosAgora().find((x: ComentarioTopico) => x.id === id);
      if (!c || c.rowIndex == null || !c.sheetComments || !meuId) return;
      mexerNosComentarios((p) => p.map((x) => (x.id === id ? aplicarReacao(x, emoji, meuId) : x)));
      try {
        const res = await fetch("/api/forum/comment-reaction", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sheetComments: c.sheetComments, rowIndex: c.rowIndex, emoji, jogadorId: meuId }),
        });
        const json = await res.json();
        if (json?.success && json.data) {
          mexerNosComentarios((p) =>
            p.map((x) => (x.id === id ? { ...x, reactions: json.data.reactions || {}, reactedBy: json.data.reactedBy || {} } : x)),
          );
        } else {
          mexerNosComentarios((p) => p.map((x) => (x.id === id ? c : x))); // volta se a rota falhar
        }
      } catch (err) {
        console.error("Erro ao reagir ao comentário:", err);
        mexerNosComentarios((p) => p.map((x) => (x.id === id ? c : x)));
      }
    },
    [meuId, comentariosAgora, mexerNosComentarios],
  );

  /** Editar o próprio comentário (POST /api/forum/comment-edit). */
  const editar = useCallback(
    async (id: string, texto: string): Promise<boolean> => {
      const c = comentariosAgora().find((x: ComentarioTopico) => x.id === id);
      const novo = texto.trim();
      if (!c || c.rowIndex == null || !c.sheetComments || !meuId || !novo) return false;
      try {
        const res = await fetch("/api/forum/comment-edit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sheetComments: c.sheetComments, rowIndex: c.rowIndex, jogadorId: meuId, novoTexto: novo }),
        });
        const json = await res.json();
        if (json?.success) {
          mexerNosComentarios((p) => p.map((x) => (x.id === id ? { ...x, comentario: novo } : x)));
          return true;
        }
      } catch (err) {
        console.error("Erro ao editar comentário:", err);
      }
      return false;
    },
    [meuId, comentariosAgora, mexerNosComentarios],
  );

  const rodarAdmin = useCallback(
    async (acao: AcaoAdmin) => {
      setAdminCarregando(acao === "marcar-pendente" ? "pendente" : "excluir");
      setAdminMensagem(null);
      const r = await executarAcaoAdmin(acao, {
        tipo: ref.tipo,
        idTopico: topicIdReal || String(topico?.telegramTopicId || ""),
        idCatalogo: String(topico?.id || ref.id),
        titulo,
      });
      setAdminMensagem(r.mensagem);
      setAdminCarregando(null);
      return r;
    },
    [ref.tipo, ref.id, topicIdReal, topico, titulo],
  );

  const acoesAdmin = useMemo(
    () => ({
      /** Só decide o que mostrar; a rota recusa quem não é admin. */
      ehAdmin,
      carregando: adminCarregando,
      mensagem: adminMensagem,
      marcarPendente: () => rodarAdmin("marcar-pendente"),
      excluirTopico: () => rodarAdmin("excluir-topico"),
    }),
    [ehAdmin, adminCarregando, adminMensagem, rodarAdmin],
  );

  // Não há "excluir comentário" (o Fórum de hoje não tem essa rota); excluir o TÓPICO é só `acoesAdmin.excluirTopico`.
  return { topico, comentarios, carregando, erro, falhaNoTopico, recarregar, comentar, reagir, editar, acoesAdmin, topicIdReal };
}
