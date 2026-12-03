import type { RealtimeChannel } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState } from "react";
import { CHAVE_CHAT_SALA } from "@/lib/tv/salaFixa";
import {
  ENQ_PREFIX,
  ENQRES_PREFIX,
  ID_SISTEMA,
  juntarHistorico,
  mensagemDoBanco,
  type MensagemChat,
} from "@/lib/tv/chatBeta";

/** Mensagens buscadas ao abrir e mantidas na lista ao vivo (o mesmo teto da versão anterior). */
export const LIMITE_HISTORICO = 150;
export const MAX_AO_VIVO = 150;
/** Página de mensagens antigas ao rolar até o topo (`range` do Supabase). */
export const PAGINA_ANTIGAS = 50;

type LinhaBanco = Parameters<typeof mensagemDoBanco>[0];

const COLUNAS = "id,user_name,user_id,user_photo,text,reply_to,created_at";

export type OpcoesChatSala = {
  eu: { id?: string; nome: string; foto: string };
  /** A pessoa está no fim da lista agora (ref, lida na hora): só então a lista é podada. */
  noFim: () => boolean;
  /** Mensagem nova ao vivo, ANTES de o DOM crescer (`minha` = enviada por este aparelho/pessoa). */
  aoChegar: (minha: boolean) => void;
  /** O histórico vai trocar a lista (ao abrir ou ao voltar do segundo plano). */
  aoCarregarHistorico: (primeira: boolean) => void;
  /** Aviso de enquete do servidor chegou: recarregar a lista de enquetes. */
  aoAvisoEnquete: () => void;
};

/**
 * Dados do chat da sala (chave fixa `CHAVE_CHAT_SALA`), só no Beta: a mesma
 * lógica do `ChatPanel` da versão anterior (que não muda), extraída para o
 * chat compacto.
 *
 * - histórico das 150 mais recentes ao abrir e de novo quando a aba volta a
 *   ficar visível (o websocket cai em silêncio no celular), com o canal do
 *   Realtime refeito;
 * - antigas em páginas de 50 (`range`), sem o teto ao vivo;
 * - ao vivo, a lista é podada para 150 só com a pessoa no fim;
 * - envio otimista (aparece na hora; troca o id quando o servidor confirma).
 *
 * `chegadas` conta as mensagens de outras pessoas que chegaram ao vivo (base do
 * "↓ N novas").
 */
export function useChatSala(opcoes: OpcoesChatSala) {
  const [mensagens, setMensagens] = useState<MensagemChat[]>([]);
  const [temMaisAntigas, setTemMaisAntigas] = useState(true);
  const [carregandoAntigas, setCarregandoAntigas] = useState(false);
  const [erroAntigas, setErroAntigas] = useState(false);
  const [chegadas, setChegadas] = useState(0);
  const [carregado, setCarregado] = useState(false);
  const op = useRef(opcoes);
  op.current = opcoes;
  const mensagensRef = useRef<MensagemChat[]>([]);
  mensagensRef.current = mensagens;
  const carregandoRef = useRef(false);

  useEffect(() => {
    let vivo = true;
    let canal: RealtimeChannel | null = null;
    let primeira = true;

    const buscarHistorico = async () => {
      const { supabase } = await import("@/integrations/supabase/client");
      const { data } = await supabase
        .from("tv_chat_messages")
        .select(COLUNAS)
        .eq("programa_id", CHAVE_CHAT_SALA)
        .order("created_at", { ascending: false })
        .limit(LIMITE_HISTORICO);
      if (!vivo || !data) return;
      const recebidas = data
        .slice()
        .reverse()
        .map((r) => mensagemDoBanco(r as LinhaBanco));
      const eraPrimeira = primeira;
      primeira = false;
      op.current.aoCarregarHistorico(eraPrimeira);
      // Volta do 2º plano com a pessoa lendo mais acima: junta por id (não perde as
      // páginas antigas nem as pendentes) e conta as novas de outras pessoas.
      const noFim = eraPrimeira || op.current.noFim();
      const { eu } = op.current;
      const ehMinha = (m: MensagemChat) => (eu.id ? m.userId === eu.id : m.user === eu.nome);
      const r = juntarHistorico(mensagensRef.current, recebidas, noFim, ehMinha);
      if (r.trocou) setTemMaisAntigas(data.length === LIMITE_HISTORICO);
      if (r.novasDeOutros) setChegadas((n) => n + r.novasDeOutros);
      setMensagens(r.lista);
      setCarregado(true);
    };

    const abrirCanal = async () => {
      const { supabase } = await import("@/integrations/supabase/client");
      if (canal) {
        supabase.removeChannel(canal);
        canal = null;
      }
      if (!vivo) return;
      canal = supabase
        .channel(`tv_chat_beta_${CHAVE_CHAT_SALA}_${Date.now()}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "tv_chat_messages",
            filter: `programa_id=eq.${CHAVE_CHAT_SALA}`,
          },
          (payload: { new: Partial<LinhaBanco> }) => {
            const r = payload.new;
            if (!r?.id) return;
            if (
              r.user_id === ID_SISTEMA &&
              typeof r.text === "string" &&
              (r.text.startsWith(ENQ_PREFIX) || r.text.startsWith(ENQRES_PREFIX))
            ) {
              op.current.aoAvisoEnquete();
            }
            if (mensagensRef.current.some((m) => m.id === r.id)) return;
            const { eu } = op.current;
            const minha = eu.id ? r.user_id === eu.id : r.user_name === eu.nome;
            // Decide ANTES de o DOM crescer com a mensagem nova.
            op.current.aoChegar(minha);
            if (!minha) setChegadas((n) => n + 1);
            const nova = mensagemDoBanco(r as LinhaBanco);
            setMensagens((prev) => {
              if (prev.some((m) => m.id === nova.id)) return prev;
              const prox = [...prev, nova];
              return op.current.noFim() && prox.length > MAX_AO_VIVO
                ? prox.slice(prox.length - MAX_AO_VIVO)
                : prox;
            });
          },
        )
        .subscribe();
    };

    void buscarHistorico();
    void abrirCanal();
    const aoVoltar = () => {
      if (document.visibilityState !== "visible") return;
      void buscarHistorico();
      void abrirCanal();
    };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      vivo = false;
      document.removeEventListener("visibilitychange", aoVoltar);
      void (async () => {
        if (!canal) return;
        const { supabase } = await import("@/integrations/supabase/client");
        supabase.removeChannel(canal);
      })();
    };
    // Chave fixa: trocar de programa não refaz a busca nem o canal.
  }, []);

  /** Página de antigas. `antesDeAplicar` roda logo antes de a lista crescer (para guardar a posição). */
  const carregarAntigas = useCallback(async (antesDeAplicar: () => void) => {
    const atual = mensagensRef.current;
    if (carregandoRef.current || atual.length === 0) return;
    carregandoRef.current = true;
    setCarregandoAntigas(true);
    setErroAntigas(false);
    try {
      const maisVelha = new Date(atual[0].ts).toISOString();
      const { supabase } = await import("@/integrations/supabase/client");
      const { data, error } = await supabase
        .from("tv_chat_messages")
        .select(COLUNAS)
        .eq("programa_id", CHAVE_CHAT_SALA)
        .lt("created_at", maisVelha)
        .order("created_at", { ascending: false })
        .range(0, PAGINA_ANTIGAS - 1);
      if (error) throw error;
      const mais = (data || []).map((r) => mensagemDoBanco(r as LinhaBanco)).reverse();
      setTemMaisAntigas(mais.length === PAGINA_ANTIGAS);
      if (mais.length > 0) {
        antesDeAplicar();
        setMensagens((prev) => {
          const ja = new Set(prev.map((m) => m.id));
          return [...mais.filter((m) => !ja.has(m.id)), ...prev];
        });
      }
    } catch {
      setErroAntigas(true);
    } finally {
      carregandoRef.current = false;
      setCarregandoAntigas(false);
    }
  }, []);

  /** Poda para as 150 mais recentes (só chamar com a pessoa no fim). As que saem voltam a ser "antigas". */
  const podar = useCallback(() => {
    if (carregandoRef.current || mensagensRef.current.length <= MAX_AO_VIVO) return;
    setTemMaisAntigas(true);
    setMensagens((prev) =>
      prev.length > MAX_AO_VIVO ? prev.slice(prev.length - MAX_AO_VIVO) : prev,
    );
  }, []);

  /** Envio otimista; lança erro se o servidor recusar (quem chamou devolve o texto ao campo). */
  const enviar = useCallback(async (texto: string, resposta: MensagemChat | null) => {
    const { eu } = op.current;
    const payload = {
      programa_id: CHAVE_CHAT_SALA,
      user_name: eu.nome.slice(0, 60),
      user_id: eu.id || null,
      user_photo: eu.foto || null,
      text: texto.slice(0, 500),
      reply_to: resposta
        ? { id: resposta.id, user: resposta.user, text: resposta.text.slice(0, 80) }
        : null,
    };
    const tempId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    op.current.aoChegar(true);
    setMensagens((prev) => [
      ...prev,
      {
        id: tempId,
        user: payload.user_name,
        userId: payload.user_id || undefined,
        userPhoto: payload.user_photo || undefined,
        text: payload.text,
        ts: Date.now(),
        reply_to: payload.reply_to,
        pending: true,
      },
    ]);
    const { supabase } = await import("@/integrations/supabase/client");
    const { data, error } = await supabase
      .from("tv_chat_messages")
      .insert(payload)
      .select("id,created_at")
      .single();
    if (error || !data) {
      setMensagens((prev) => prev.filter((m) => m.id !== tempId));
      throw error || new Error("Falha ao enviar mensagem.");
    }
    setMensagens((prev) => {
      if (prev.some((m) => m.id === data.id && m.id !== tempId))
        return prev.filter((m) => m.id !== tempId);
      return prev.map((m) =>
        m.id === tempId
          ? { ...m, id: data.id, ts: new Date(data.created_at).getTime(), pending: false }
          : m,
      );
    });
  }, []);

  return {
    mensagens,
    carregado,
    temMaisAntigas,
    carregandoAntigas,
    erroAntigas,
    chegadas,
    carregarAntigas,
    podar,
    enviar,
  };
}
