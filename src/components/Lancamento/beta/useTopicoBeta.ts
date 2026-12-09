// Dados do tópico/lançamento no Beta (fase 2+3, Task 15). Copia a lógica do `selectedTopic` de Forum.tsx
// (chamadas em src/lib/forum/topico.ts); ainda não é desenhado em lugar nenhum (a Task 16 usa).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
} from "@/lib/forum/topico";

export type ResultadoComentar = { ok: boolean; erro?: string; contaComoComentado: boolean; dados?: any };

export function useTopicoBeta(ref: RefLancamento) {
  const { jogador } = useJogador();
  const ehAdmin = useIsAdmin();
  const meuId = jogador?.id || "";
  const [topico, setTopico] = useState<Record<string, any> | null>(null);
  const [comentarios, setComentarios] = useState<ComentarioTopico[]>([]);
  // Começa carregando: no 1º desenho ainda não há resposta (sem isso "Tópico não encontrado" piscava um quadro).
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(false);
  const [falhaNoTopico, setFalhaNoTopico] = useState(false);
  const [topicIdReal, setTopicIdReal] = useState("");
  const [adminCarregando, setAdminCarregando] = useState<"pendente" | "excluir" | null>(null);
  const [adminMensagem, setAdminMensagem] = useState<string | null>(null);
  const token = useRef(0); // token de corrida (Forum.tsx commentsFetchToken)
  const idDoTopico = useRef<string | null>(null);
  const comentariosRef = useRef<ComentarioTopico[]>([]);
  comentariosRef.current = comentarios;

  const recarregar = useCallback(async () => {
    const meu = ++token.current;
    setCarregando(true);
    setErro(false);
    setFalhaNoTopico(false);
    // Só limpa o id real ao trocar de tópico, nunca numa recarga do mesmo (Forum.tsx, 2026-11-30).
    const chave = `${ref.tipo}:${ref.id}`;
    if (idDoTopico.current !== chave) {
      idDoTopico.current = chave;
      setTopicIdReal("");
    }
    const r = await carregarComentarios(ref, () => meu === token.current);
    if (r.descartado || meu !== token.current) return;
    if (r.media) setTopico(r.media);
    if (r.topicIdReal) setTopicIdReal(r.topicIdReal);
    setComentarios(r.comentarios);
    setErro(r.erro);
    setFalhaNoTopico(r.falhaNoTopico);
    setCarregando(false);
  }, [ref.tipo, ref.id, ref.origem]);

  useEffect(() => {
    setTopico(null);
    setComentarios([]);
    void recarregar();
    return () => {
      token.current++; // descarta busca em andamento ao sair/trocar
    };
  }, [recarregar]);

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
      const c = comentariosRef.current.find((x) => x.id === id);
      if (!c || c.rowIndex == null || !c.sheetComments || !meuId) return;
      setComentarios((p) => p.map((x) => (x.id === id ? aplicarReacao(x, emoji, meuId) : x)));
      try {
        const res = await fetch("/api/forum/comment-reaction", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sheetComments: c.sheetComments, rowIndex: c.rowIndex, emoji, jogadorId: meuId }),
        });
        const json = await res.json();
        if (json?.success && json.data) {
          setComentarios((p) =>
            p.map((x) => (x.id === id ? { ...x, reactions: json.data.reactions || {}, reactedBy: json.data.reactedBy || {} } : x)),
          );
        } else {
          setComentarios((p) => p.map((x) => (x.id === id ? c : x))); // volta se a rota falhar
        }
      } catch (err) {
        console.error("Erro ao reagir ao comentário:", err);
        setComentarios((p) => p.map((x) => (x.id === id ? c : x)));
      }
    },
    [meuId],
  );

  /** Editar o próprio comentário (POST /api/forum/comment-edit). */
  const editar = useCallback(
    async (id: string, texto: string): Promise<boolean> => {
      const c = comentariosRef.current.find((x) => x.id === id);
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
          setComentarios((p) => p.map((x) => (x.id === id ? { ...x, comentario: novo } : x)));
          return true;
        }
      } catch (err) {
        console.error("Erro ao editar comentário:", err);
      }
      return false;
    },
    [meuId],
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
