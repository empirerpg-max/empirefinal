import { useState } from "react";
import { Copy, Flag, Reply } from "lucide-react";
import { toast } from "sonner";
import { ActionSheet, type AcaoMenu } from "@/components/ActionSheet";
import { api } from "@/lib/api";
import { EMOJIS_REACAO } from "@/lib/tv/reacoes";
import type { MensagemChat } from "@/lib/tv/chatBeta";
import { GIF_PREFIX, VIDEO_GIF_PREFIX } from "@/lib/tv/chatTexto";
import { CLASSE_TOQUE } from "@/lib/movimento";
import type { ReacaoLinha } from "./LinhaChatBeta";

/** Mensagem com o menu aberto e onde o dedo/mouse estava (a folha nasce dali). */
export type MenuAberto = { m: MensagemChat; pos: { x: number; y: number } };

/** Texto que "Copiar texto" copia: o texto cru, ou o endereço do GIF (como a versão anterior). */
function textoParaCopiar(m: MensagemChat): string {
  return m.text.startsWith(GIF_PREFIX) || m.text.startsWith(VIDEO_GIF_PREFIX)
    ? m.text.replace(/^[A-Z_]+::/, "")
    : m.text;
}

/**
 * Menu da mensagem do chat da sala (segurar 500 ms ou botão direito; protótipo
 * `pages.tv()` › menu `data-tvmsg`): fileira dos 6 emojis (a minha reação em
 * destaque; tocar alterna e fecha), Responder, Copiar texto e — só em mensagem
 * de outra pessoa — Denunciar, por último e em vermelho, que troca a folha
 * por uma confirmação no mesmo toque (a nova reaproveita a entrada do
 * histórico: 1 voltar fecha o que estiver aberto).
 *
 * - `podeReagir`: sem login ou sem a tabela de reações, a fileira some.
 * - `minha`: mensagem do próprio jogador (sem Denunciar).
 */
export function MenuMensagem({
  menu,
  aoFechar,
  minha,
  podeReagir,
  reacoes,
  programaTitulo,
  onReagir,
  onResponder,
}: {
  menu: MenuAberto | null;
  aoFechar: () => void;
  minha: boolean;
  podeReagir: boolean;
  reacoes: ReacaoLinha[] | undefined;
  programaTitulo: string;
  onReagir: (m: MensagemChat, emoji: string) => void;
  onResponder: (m: MensagemChat) => void;
}) {
  // A confirmação guarda a própria mensagem: o menu já fechou quando ela aparece.
  const [confirmar, setConfirmar] = useState<MenuAberto | null>(null);
  const m = menu?.m ?? null;
  const pendente = !!m?.pending;

  const copiar = async (msg: MensagemChat) => {
    try {
      await navigator.clipboard.writeText(textoParaCopiar(msg));
      toast.success("Texto copiado");
    } catch {
      toast.error("Não foi possível copiar");
    }
  };

  const denunciar = async (msg: MensagemChat) => {
    const r = await api.denunciarMensagemTV({
      mensagemId: msg.id,
      autorNome: msg.user,
      autorId: msg.user_id ?? "",
      texto: msg.text,
      programaTitulo,
    });
    if (r.ok) toast.success("Mensagem denunciada para a moderação");
    else toast.error(r.erro || "Não foi possível denunciar");
  };

  const acoes: AcaoMenu[] = m
    ? [
        {
          id: "responder",
          rotulo: "Responder",
          detalhe: "No chat: arraste a mensagem para a esquerda",
          icone: Reply,
          aoEscolher: () => onResponder(m),
        },
        { id: "copiar", rotulo: "Copiar texto", icone: Copy, aoEscolher: () => void copiar(m) },
        ...(!minha && !pendente
          ? [
              {
                id: "denunciar",
                rotulo: "Denunciar",
                icone: Flag,
                destrutiva: true,
                // Mesmo toque: o menu fecha e a confirmação abre (reaproveita a entrada).
                aoEscolher: () => setConfirmar(menu),
              },
            ]
          : []),
      ]
    : [];

  const minhas = new Set((reacoes ?? []).filter((r) => r.minha).map((r) => r.emoji));

  return (
    <>
      <ActionSheet
        aberto={!!menu}
        acoes={acoes}
        aoFechar={aoFechar}
        movimento="beta"
        origem={menu?.pos ?? null}
        topo={
          m && podeReagir && !pendente
            ? (fechar) => (
                <div
                  className="-mx-1 mb-3 mt-1 flex justify-around"
                  role="group"
                  aria-label="Reagir"
                  data-menu-reacoes=""
                >
                  {EMOJIS_REACAO.map((e) => {
                    const ativa = minhas.has(e);
                    return (
                      <button
                        key={e}
                        type="button"
                        aria-label={`Reagir ${e}`}
                        aria-pressed={ativa}
                        onClick={() => {
                          fechar();
                          onReagir(m, e);
                        }}
                        className={`grid size-11 shrink-0 place-items-center rounded-full text-[28px] leading-none ${CLASSE_TOQUE} ${
                          ativa ? "bg-destaque/20 ring-2 ring-inset ring-destaque" : ""
                        }`}
                      >
                        {e}
                      </button>
                    );
                  })}
                </div>
              )
            : undefined
        }
      />
      <ActionSheet
        aberto={!!confirmar}
        titulo="Denunciar mensagem"
        acoes={
          confirmar
            ? [
                {
                  id: "confirmar-denuncia",
                  rotulo: "Denunciar",
                  icone: Flag,
                  destrutiva: true,
                  aoEscolher: () => void denunciar(confirmar.m),
                },
              ]
            : []
        }
        aoFechar={() => setConfirmar(null)}
        movimento="beta"
        topo={() => (
          <p className="mb-3 px-1 text-sm leading-snug" data-confirmar-denuncia="">
            Denunciar esta mensagem para a moderação?
            <small className="mt-1 block text-[12.5px] text-texto-secundario">
              A equipe recebe o aviso. A mensagem continua no chat.
            </small>
          </p>
        )}
      />
    </>
  );
}
