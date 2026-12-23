import React, { useRef, useState, useEffect } from "react";
import { X, Send, Sparkles, Star, ThumbsUp, User, TriangleAlert } from "lucide-react";
import { useTelegramUser } from "@/lib/telegram";
import { getStoredLogin } from "@/components/LoginScreen";
import { RichTextToolbar } from "./RichTextToolbar";
import { useBackClose } from "@/hooks/use-back-close";

export interface CommentModalProps {
  isOpen: boolean;
  onClose: () => void;
  tipoMedia: "musica" | "music-video" | "video" | "album";
  tituloMedia: string;
  topicId?: string;
  onCommentSubmitted?: (data: any) => void;
  // "modal" (padrão) cobre a tela inteira, como sempre foi. "inline" renderiza
  // o mesmo formulário encaixado no fluxo da página (usado no Fórum, pra dar
  // pra comentar sem perder de vista o resto do tópico por trás de um popup).
  variant?: "modal" | "inline";
  // ID do comentário-pai — presente quando é uma resposta (ver "Responder"
  // no Fórum), não um comentário novo no tópico. replyingToName é só pra
  // mostrar "Respondendo a Fulano" no formulário.
  replyTo?: string;
  replyingToName?: string;
}

const INTERVAL_OPTIONS = ["45 - 60", "61 - 75", "76 - 90", "91 - 100"] as const;

export const CommentModal: React.FC<CommentModalProps> = ({
  isOpen,
  onClose,
  tipoMedia,
  tituloMedia,
  topicId,
  onCommentSubmitted,
  variant = "modal",
  replyTo,
  replyingToName,
}) => {
  const { user: telegramUser } = useTelegramUser();
  const [nomeJogador, setNomeJogador] = useState("");
  const [comentario, setComentario] = useState("");
  const [intervalo, setIntervalo] = useState<string>("76 - 90");
  // Comentário com avaliação (nota sorteada, vai para o REGISTRO e marca o tópico como comentado) ou sem avaliação
  // (só o texto no tópico). Resposta nunca tem avaliação. Decisão do dono, 06/12.
  const [comAvaliacao, setComAvaliacao] = useState(true);
  const avaliando = !replyTo && comAvaliacao;
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const comentarioRef = useRef<HTMLTextAreaElement | null>(null);

  // Rascunho salvo automaticamente no localStorage enquanto a pessoa digita
  // — protege contra perder um comentário grande por causa de reload
  // (deploy novo, queda de conexão, fechar a aba sem querer etc). Chave por
  // tópico+resposta pra não misturar rascunho de um comentário com o de
  // outro. Caso real que motivou isso: jogador Gilson perdeu um comentário
  // enorme no álbum SANTISSIMA porque o app recarregou sozinho no meio da
  // digitação, logo após um deploy.
  const draftKey = `empire_comment_draft:${topicId || tituloMedia}:${replyTo || "root"}`;

  useEffect(() => {
    if (!isOpen) return;
    const salvo = localStorage.getItem(draftKey);
    if (salvo) setComentario(salvo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, draftKey]);

  useEffect(() => {
    if (!isOpen) return;
    if (comentario.trim()) localStorage.setItem(draftKey, comentario);
    else localStorage.removeItem(draftKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comentario, draftKey]);

  // Nome do jogador logado — mesmo padrão usado em toda a Ponto/Header/etc:
  // getStoredLogin()?.nome (login próprio) primeiro, telegramUser.name como
  // fallback só pra quem ainda não migrou pro login novo. Sempre automático,
  // nunca digitado à mão — antes esse campo dependia de /api/user/me (fonte
  // antiga, telegram_id às vezes sem match) e ficava em branco, obrigando o
  // jogador a digitar o próprio nome, com risco de erro de digitação.
  useEffect(() => {
    if (isOpen && !nomeJogador) {
      const nomeLogin = getStoredLogin()?.nome || telegramUser?.name || "";
      if (nomeLogin) setNomeJogador(nomeLogin);
    }
  }, [isOpen, telegramUser, nomeJogador]);

  // "Voltar" fecha o modal em vez de sair da tela por trás dele — só faz
  // sentido pro modal cobrindo a tela; encaixado (inline) não deve capturar
  // o botão voltar do dispositivo, senão sair do tópico via "voltar" fecharia
  // o formulário em vez de navegar de verdade.
  useBackClose(variant === "modal" && isOpen, onClose);

  if (!isOpen) return null;

  const isMetacritic = tipoMedia === "musica" || tipoMedia === "album";

  const questionText = isMetacritic
    ? "Para o Metacritic, qual nota você daria pra essa música/álbum?"
    : "Em questão de Likes, qual o intervalo que você daria?";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nomeJogador.trim()) {
      setErrorMsg("Por favor, digite seu nome de jogador.");
      return;
    }
    if (!comentario.trim()) {
      setErrorMsg("Por favor, escreva um comentário.");
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    // BUG REAL de produção (relatado 2026-11-04, "comentei e sumiu" — Weuller,
    // "I Am Hollywood"): esse fetch nunca teve timeout nenhum. Confirmado por
    // investigação: o comentário em questão não existe em NENHUMA aba de
    // comentários nem deixou rastro de falha em LOGS — ou seja, nem chegou a
    // completar no servidor. Sem AbortController, se a rede engasgasse ou o
    // Worker demorasse, a requisição ficava pendurada indefinidamente: sem
    // erro, sem sucesso, até o jogador desistir/fechar o app achando que
    // tinha enviado. Mesmo padrão já usado pro GET de comentários
    // (fetchComTimeout, Forum.tsx) — nunca tinha sido aplicado aqui, no envio.
    const COMMENT_SUBMIT_TIMEOUT_MS = 20_000;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), COMMENT_SUBMIT_TIMEOUT_MS);

    try {
      const response = await fetch("/api/forum/comment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipoMedia,
          tituloMedia,
          topicId,
          jogadorId: telegramUser?.id || "",
          nomeJogador: nomeJogador.trim(),
          comentario: comentario.trim(),
          intervalo,
          replyTo: replyTo || undefined,
          semAvaliacao: replyTo ? undefined : !comAvaliacao,
        }),
        signal: controller.signal,
      }).finally(() => clearTimeout(timer));

      const json = await response.json();

      if (!response.ok || !json.success) {
        throw new Error(json.error || "Erro ao publicar comentário.");
      }

      if (onCommentSubmitted) {
        onCommentSubmitted(json.data);
      }

      // Reset fields
      setComentario("");
      localStorage.removeItem(draftKey);
      onClose();
    } catch (err: any) {
      // Sem essa checagem, um timeout (AbortError) caía no fallback genérico
      // "Erro de conexão" — vago demais pro jogador saber que pode tentar de
      // novo com confiança (o texto digitado continua intacto no campo).
      const timedOut = err?.name === "AbortError";
      setErrorMsg(
        timedOut
          ? "A publicação demorou demais e foi cancelada. Seu texto não foi perdido — toque em enviar de novo."
          : err.message || "Erro de conexão ao enviar comentário.",
      );
    } finally {
      setLoading(false);
    }
  };

  const content = (
    <div
      className={
        variant === "inline"
          ? "relative w-full bg-fundo-neutro-900 border border-linha rounded-3xl p-5 sm:p-6 shadow-xl space-y-6 text-texto-principal overflow-clip animate-in fade-in slide-in-from-top-2 duration-300"
          : "relative w-full max-w-lg bg-fundo-neutro-900 border border-linha rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 text-texto-principal overflow-clip"
      }
    >
      {/* Glow de fundo */}
      <div className="absolute -top-12 -right-12 size-40 bg-fundo-esmeralda-500-10 rounded-full blur-3xl pointer-events-none" />

        {/* Header do Modal */}
        <div className="flex items-start justify-between gap-4 border-b border-linha pb-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-fundo-esmeralda-500-10 text-texto-esmeralda-400 text-xs font-semibold uppercase tracking-wider mb-2">
              <Sparkles className="size-3.5" />
              {!avaliando ? "Comentário" : isMetacritic ? "Metacritic & Comentário" : "Likes & Comentário"}
            </div>
            <h3 className="text-lg sm:text-xl font-black text-texto-principal line-clamp-1">{tituloMedia}</h3>
            {replyTo && (
              <p className="text-xs text-texto-esmeralda-400 font-semibold mt-1">
                Respondendo{replyingToName ? ` a ${replyingToName}` : ""}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="size-11 -mt-2 -mr-2 shrink-0 grid place-items-center rounded-full hover:bg-superficie-2 text-texto-secundario-4 hover:text-texto-principal transition"
          >
            <X className="size-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Campo Nome do Jogador */}
          <div>
            <label className="block text-xs font-bold text-texto-secundario-4 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <User className="size-3.5 text-texto-esmeralda-400" />
              Nome do Jogador / OFF
            </label>
            <input
              type="text"
              value={nomeJogador}
              readOnly
              placeholder="Carregando..."
              className="w-full px-4 py-3 bg-fundo-neutro-800-40 border border-linha rounded-2xl text-sm text-texto-secundario-3 placeholder-neutral-500 cursor-not-allowed"
            />
          </div>

          {/* Com ou sem avaliação (só no comentário novo; resposta nunca avalia). */}
          {!replyTo && (
            <div role="radiogroup" aria-label="Tipo de comentário" className="grid grid-cols-2 gap-2">
              {[
                { valor: true, rotulo: "Com avaliação" },
                { valor: false, rotulo: "Sem avaliação" },
              ].map((o) => {
                const ativo = comAvaliacao === o.valor;
                return (
                  <button
                    key={o.rotulo}
                    type="button"
                    role="radio"
                    aria-checked={ativo}
                    onClick={() => setComAvaliacao(o.valor)}
                    className={`min-h-11 min-w-0 rounded-2xl border px-3 py-1 text-xs font-black uppercase tracking-wider transition ${
                      ativo
                        ? "bg-[#00bc7d] text-black border-[#00d492]"
                        : "bg-fundo-neutro-800-60 border-linha text-texto-secundario-3 hover:bg-fundo-neutro-700-60 hover:text-texto-principal"
                    }`}
                  >
                    <span className="block leading-tight">{o.rotulo}</span>
                  </button>
                );
              })}
              {/* Aviso pedido pelo dono (22/12): jogador escolheu "Sem avaliação" sem saber que não conta ponto. */}
              <div role="status" className="col-span-2">
                {comAvaliacao ? (
                  <p className="text-[11px] text-texto-secundario-4">
                    Vale pontos: vai para o registro, sua nota conta para o tópico e marca que você já comentou.
                  </p>
                ) : (
                  <p className="flex items-start gap-2 rounded-2xl border border-linha-ambar-500-40 bg-fundo-ambar-500-10 px-3 py-2.5 text-xs font-semibold text-texto-ambar-400">
                    <TriangleAlert className="size-4 shrink-0 mt-px" aria-hidden />
                    <span className="min-w-0">
                      Sem avaliação não vale pontos: não há registro nem nota, e o tópico continua como não comentado
                      por você. Quer pontuar? Escolha “Com avaliação”.
                    </span>
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Pergunta Interativa de Intervalo (Metacritic / Likes) */}
          {avaliando && (
          <div>
            <label className="block text-xs sm:text-sm font-bold text-texto-neutro-200 mb-3 flex items-center gap-2">
              {isMetacritic ? (
                <Star className="size-4 text-texto-amarelo-400 fill-icone-amarelo-400" />
              ) : (
                <ThumbsUp className="size-4 text-texto-esmeralda-400" />
              )}
              {questionText}
            </label>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {INTERVAL_OPTIONS.map((option) => {
                const active = intervalo === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setIntervalo(option)}
                    className={`px-3 min-h-11 rounded-2xl text-xs font-black uppercase tracking-wider transition border text-center ${
                      active
                        ? "bg-[#00bc7d] text-black border-[#00d492] shadow-lg shadow-fundo-esmeralda-500-20 scale-[1.02]"
                        : "bg-fundo-neutro-800-60 border-linha text-texto-secundario-3 hover:bg-fundo-neutro-700-60 hover:text-texto-principal"
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-texto-secundario-4 mt-2 italic">
              * O sistema sorteará um valor aleatório dentro deste intervalo para a sua avaliação.
            </p>
          </div>
          )}

          {/* Campo Comentário */}
          <div>
            <label className="block text-xs font-bold text-texto-secundario-4 uppercase tracking-wider mb-2">
              Seu Comentário
            </label>
            <RichTextToolbar textareaRef={comentarioRef} value={comentario} onChange={setComentario} />
            <textarea
              ref={comentarioRef}
              rows={4}
              value={comentario}
              onChange={(e) => setComentario(e.target.value)}
              placeholder="Escreva sua opinião, análise ou mensagem para a comunidade..."
              className="w-full px-4 py-3 bg-fundo-neutro-800-80 border border-linha rounded-2xl text-sm text-texto-principal placeholder-neutral-500 focus:outline-none focus:border-linha-esmeralda-500 transition resize-none"
              required
            />
          </div>

          {errorMsg && (
            <div className="p-3 bg-fundo-vermelho-500-10 border border-linha-vermelho-500-30 rounded-2xl text-texto-vermelho-400 text-xs font-medium">
              {errorMsg}
            </div>
          )}

          {/* Botões do Rodapé */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-5 min-h-11 rounded-full text-xs font-bold text-texto-secundario-4 hover:text-texto-principal hover:bg-superficie-1 transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 min-h-11 rounded-full bg-[#00bc7d] hover:bg-[#00d492] text-black font-black text-xs uppercase tracking-wider flex items-center gap-2 shadow-lg shadow-fundo-esmeralda-500-20 transition disabled:opacity-50"
            >
              {loading ? (
                <>Enviando...</>
              ) : (
                <>
                  <Send className="size-3.5" />
                  Publicar Comentário
                </>
              )}
            </button>
          </div>
        </form>
    </div>
  );

  if (variant === "inline") return content;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-veu-80 backdrop-blur-md animate-fade-in">
      {content}
    </div>
  );
};
