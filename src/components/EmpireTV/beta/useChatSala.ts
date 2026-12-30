import { useCallback, useEffect, useRef, useState } from "react";
import { getStoredLogin } from "@/components/LoginScreen";
import { CHAVE_CHAT_SALA } from "@/lib/tv/salaFixa";
import { ENQ_PREFIX_CHAT, ENQRES_PREFIX_CHAT, USUARIO_SISTEMA, colorFor } from "@/lib/tv/chatTexto";
import type { MensagemChat } from "@/lib/tv/chatBeta";
import { enviarMensagemChat } from "@/lib/tv/enviarChat";
import { toast } from "sonner";
import { ehCelular } from "@/lib/tvAparelho";
import { tetoDeMensagensVivas } from "./tetoMensagens";

// Dados do chat da sala (Supabase `tv_chat_messages`, chave fixa
// CHAVE_CHAT_SALA): histórico, tempo real, mensagens anteriores e envio.
// Mesma lógica do `ChatPanel` da versão anterior (src/routes/tv.tsx), que
// segue com a cópia dele para não mudar nada lá (spec 1d: o antigo só passa a
// usar o hook se o `anterior-igual` continuar sem diferença — ficou só no Beta).

/** Mensagens buscadas ao abrir e teto das que ficam vivas na tela (memória: GIFs em vídeo). */
export const HISTORICO_CHAT = 150;
/**
 * Teto de linhas vivas, por aparelho (ver `tetoMensagens.ts`): 60 no celular,
 * 150 no computador. É o que devolve o quadro por segundo no telefone — a
 * medição de 30/12 mostrou 60 FPS só com o vídeo e 30 FPS com o chat.
 */
export const MAX_MENSAGENS_VIVAS = tetoDeMensagensVivas(ehCelular());
/** Página de mensagens anteriores (rolar até o topo / "↑ Ver mensagens anteriores"). */
export const PAGINA_ANTERIORES = 50;

const COLUNAS = "id,user_name,user_id,user_photo,text,reply_to,created_at";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function daLinha(r: any): MensagemChat {
  return {
    id: r.id,
    user: r.user_name,
    user_id: r.user_id || null,
    userPhoto: r.user_photo || undefined,
    text: r.text,
    ts: new Date(r.created_at).getTime(),
    color: colorFor(r.user_name),
    reply_to: r.reply_to || undefined,
  };
}

/**
 * Avisos para quem desenha a lista (todos lidos por ref: a lista não precisa
 * estar estável). Chamados ANTES de o DOM crescer.
 */
export type EventosChatSala = {
  /** Histórico (re)carregado; `primeira` = abertura da sala. */
  aoCarregarHistorico: (primeira: boolean) => void;
  /** Mensagem nova do tempo real (não repetida); `minha` = do próprio jogador. */
  aoChegar: (minha: boolean) => void;
  /** Mensagens anteriores vão entrar no começo da lista. */
  antesDeAnteriores: () => void;
  /** A pessoa está no fim da lista? (só então a lista é podada) */
  noFim: () => boolean;
  /** Aviso de enquete chegou ao vivo: recarregar a lista de enquetes. */
  aoAvisoEnquete: () => void;
};

export function useChatSala(eventos: EventosChatSala) {
  const [mensagens, setMensagens] = useState<MensagemChat[]>([]);
  const [temMaisAntigas, setTemMaisAntigas] = useState(true);
  const [carregandoAntigas, setCarregandoAntigas] = useState(false);
  const [erroAntigas, setErroAntigas] = useState(false);
  const carregandoRef = useRef(false);
  const mensagensRef = useRef<MensagemChat[]>([]);
  mensagensRef.current = mensagens;
  const ev = useRef(eventos);
  ev.current = eventos;

  // Identidade só do login próprio (como a versão anterior).
  const login = getStoredLogin();
  const nome = login?.nome || "Anônimo";
  const myId = login?.id || null;
  const foto = login?.fotoPerfil || "";
  const idRef = useRef({ myId, nome, foto });
  idRef.current = { myId, nome, foto };

  // Histórico + tempo real; ao voltar do segundo plano refaz os dois (o
  // websocket do celular cai em silêncio). Chave fixa: trocar de programa não refaz.
  useEffect(() => {
    let vivo = true;
    let canal: any = null; // eslint-disable-line @typescript-eslint/no-explicit-any
    let primeira = true;

    const buscarHistorico = async () => {
      const { supabase } = await import("@/integrations/supabase/client");
      const { data } = await supabase
        .from("tv_chat_messages")
        .select(COLUNAS)
        .eq("programa_id", CHAVE_CHAT_SALA)
        .order("created_at", { ascending: false })
        .limit(HISTORICO_CHAT);
      if (!vivo || !data) return;
      setTemMaisAntigas(data.length === HISTORICO_CHAT);
      ev.current.aoCarregarHistorico(primeira);
      primeira = false;
      setMensagens(data.slice().reverse().map(daLinha));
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
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (payload: any) => {
            const r = payload.new;
            if (
              r?.user_id === USUARIO_SISTEMA &&
              typeof r?.text === "string" &&
              (r.text.startsWith(ENQ_PREFIX_CHAT) || r.text.startsWith(ENQRES_PREFIX_CHAT))
            ) {
              ev.current.aoAvisoEnquete();
            }
            if (!mensagensRef.current.some((m) => m.id === r.id)) {
              const { myId: mid, nome: dn } = idRef.current;
              ev.current.aoChegar(mid ? r.user_id === mid : r.user_name === dn);
            }
            setMensagens((prev) => {
              if (prev.some((m) => m.id === r.id)) return prev;
              const next = [...prev, daLinha(r)];
              return ev.current.noFim() && next.length > MAX_MENSAGENS_VIVAS
                ? next.slice(next.length - MAX_MENSAGENS_VIVAS)
                : next;
            });
          },
        )
        .subscribe();
    };

    setMensagens([]);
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
  }, []);

  /** Busca as PAGINA_ANTERIORES mensagens antes da mais antiga na tela (`range` do Supabase). */
  const carregarAntigas = useCallback(async () => {
    const atuais = mensagensRef.current;
    if (carregandoRef.current || atuais.length === 0) return;
    carregandoRef.current = true;
    setCarregandoAntigas(true);
    setErroAntigas(false);
    try {
      const maisAntiga = atuais.find((m) => !m.pending) ?? atuais[0];
      const { supabase } = await import("@/integrations/supabase/client");
      const { data, error } = await supabase
        .from("tv_chat_messages")
        .select(COLUNAS)
        .eq("programa_id", CHAVE_CHAT_SALA)
        .lt("created_at", new Date(maisAntiga.ts).toISOString())
        .order("created_at", { ascending: false })
        .range(0, PAGINA_ANTERIORES - 1);
      if (error) throw error;
      const mais = (data || []).map(daLinha);
      setTemMaisAntigas(mais.length === PAGINA_ANTERIORES);
      if (mais.length > 0) {
        ev.current.antesDeAnteriores();
        setMensagens((prev) => {
          const existentes = new Set(prev.map((m) => m.id));
          return [...mais.reverse().filter((m) => !existentes.has(m.id)), ...prev];
        });
      }
    } catch {
      setErroAntigas(true);
    } finally {
      carregandoRef.current = false;
      setCarregandoAntigas(false);
    }
  }, []);

  /** Com a pessoa no fim: volta ao teto de mensagens vivas (as de fora voltam a ser "anteriores"). */
  const podar = useCallback(() => {
    if (carregandoRef.current || mensagensRef.current.length <= MAX_MENSAGENS_VIVAS) return;
    setTemMaisAntigas(true);
    setMensagens((prev) =>
      prev.length > MAX_MENSAGENS_VIVAS ? prev.slice(prev.length - MAX_MENSAGENS_VIVAS) : prev,
    );
  }, []);

  /**
   * Envia (texto ou `GIF::url`), mostrando na hora com meia opacidade até o
   * servidor confirmar. Rejeita se falhar (a mensagem otimista sai).
   */
  const enviar = useCallback(async (rawText: string, resposta: MensagemChat | null) => {
    const { myId: mid, nome: dn, foto: ft } = idRef.current;
    const payload = {
      programa_id: CHAVE_CHAT_SALA,
      user_name: dn.slice(0, 60),
      user_id: mid || null,
      user_photo: ft || null,
      text: rawText.slice(0, 500),
      reply_to: resposta
        ? { id: resposta.id, user: resposta.user, text: resposta.text.slice(0, 80) }
        : null,
    };
    const tempId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    ev.current.aoChegar(true); // mensagem própria sempre leva ao fim
    setMensagens((prev) => [
      ...prev,
      {
        id: tempId,
        user: payload.user_name,
        user_id: payload.user_id,
        userPhoto: payload.user_photo || undefined,
        text: payload.text,
        ts: Date.now(),
        color: colorFor(payload.user_name),
        reply_to: payload.reply_to || undefined,
        pending: true,
      },
    ]);
    // Pelo servidor (sessão): o `user_id` gravado é o da sessão, nunca o do corpo.
    let data: { id: string; created_at: string };
    try {
      data = await enviarMensagemChat(
        { text: payload.text, user_name: payload.user_name, user_photo: payload.user_photo, reply_to: payload.reply_to },
        { avisar: (msg) => toast.error(msg) },
      );
    } catch (error) {
      setMensagens((prev) => prev.filter((m) => m.id !== tempId));
      throw error;
    }
    // Se o tempo real já trouxe a mensagem (com o id de verdade), só tira a otimista.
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
    temMaisAntigas,
    carregandoAntigas,
    erroAntigas,
    carregarAntigas,
    podar,
    enviar,
    myId,
    nome,
  };
}
