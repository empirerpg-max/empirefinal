import { useEffect, useRef, useState, type RefObject } from "react";
import { Folha } from "@/components/Beta/Folha";
import { PainelGif, useSeletorGif } from "@/components/EmpireTV/ChatPecas";
import { useIsAdmin } from "@/hooks/useJogador";
import { envolverSelecao } from "@/lib/tv/chatBeta";
import { CLASSE_TOQUE } from "@/lib/movimento";

/** Limite do texto, como no banco (`tv_chat_messages.text`, o envio corta em 500). */
export const LIMITE_MENSAGEM = 500;

/** Marcas que `renderFormattedText` desenha (como hoje: *negrito* e _itálico_). */
const MARCA = { negrito: "*", italico: "_" } as const;

/** Botão da caixa com fundo (protótipo `.btn`): área de toque de 44 px, pílula de 40 px. */
const BOTAO_PILULA = `relative grid h-11 shrink-0 place-items-center text-[13.5px] font-extrabold ${CLASSE_TOQUE} before:absolute before:inset-x-0 before:inset-y-0.5 before:rounded-full before:content-[''] [&>*]:relative`;

/**
 * Caixa de mensagem do chat da sala do Beta (protótipo `pages.tv()` ›
 * `.tvComposer`): **Aa** (folha "Formatar mensagem" com Negrito / Itálico, que
 * envolve a seleção do campo), campo, **GIF** (o seletor de hoje, acima da
 * caixa), 📊 só para admin (`useIsAdmin`; abre a "Nova enquete" pela sala) e
 * enviar. Até 500 caracteres.
 *
 * `onEnviar` recebe o texto cru (texto ou `GIF::url`) e rejeita se o envio
 * falhar (o texto volta para o campo).
 */
export function CaixaMensagemBeta({
  inputRef,
  placeholder,
  onEnviar,
  onNovaEnquete,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  placeholder: string;
  onEnviar: (rawText: string) => Promise<void>;
  onNovaEnquete?: () => void;
}) {
  const admin = useIsAdmin();
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const gif = useSeletorGif(onEnviar, setEnviando);

  const enviar = async () => {
    const t = texto.trim();
    if (!t || enviando) return;
    setEnviando(true);
    setTexto("");
    try {
      await onEnviar(t);
    } catch {
      setTexto(t);
    } finally {
      setEnviando(false);
    }
  };

  // Folha "Formatar mensagem". A seleção do campo é guardada ao abrir (o foco
  // vai para a folha); depois de formatar, o campo volta a ter o foco com a
  // seleção nova — num efeito, que roda depois de a folha devolver o foco ao Aa.
  const [formato, setFormato] = useState(false);
  const selecao = useRef<{ ini: number; fim: number }>({ ini: 0, fim: 0 });
  const [focarEm, setFocarEm] = useState<{ ini: number; fim: number; n: number } | null>(null);
  const abrirFormato = () => {
    const el = inputRef.current;
    selecao.current = {
      ini: el?.selectionStart ?? texto.length,
      fim: el?.selectionEnd ?? texto.length,
    };
    setFormato(true);
  };
  const formatar = (marca: string) => {
    const r = envolverSelecao(texto, selecao.current.ini, selecao.current.fim, marca);
    if (r.texto.length > LIMITE_MENSAGEM) return;
    setTexto(r.texto);
    setFocarEm((f) => ({ ini: r.ini, fim: r.fim, n: (f?.n ?? 0) + 1 }));
  };
  useEffect(() => {
    if (!focarEm) return;
    const el = inputRef.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(focarEm.ini, focarEm.fim);
  }, [focarEm, inputRef]);

  return (
    <>
      <PainelGif g={gif} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void enviar();
        }}
        data-caixa-beta=""
        className="flex items-center gap-1.5 border-t border-linha bg-background px-3 py-2"
      >
        {/* Aa (protótipo `.tvEmoji`: 36×40, sem fundo); toque de 44 px pela borda. */}
        <button
          type="button"
          onClick={abrirFormato}
          aria-label="Negrito e itálico"
          aria-haspopup="dialog"
          className={`relative grid h-11 w-9 shrink-0 place-items-center text-[15px] font-black ${CLASSE_TOQUE} before:absolute before:inset-y-0 before:-inset-x-1 before:content-['']`}
        >
          <span aria-hidden="true">Aa</span>
        </button>
        <input
          ref={inputRef}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder={placeholder}
          aria-label="Mensagem do chat"
          maxLength={LIMITE_MENSAGEM}
          enterKeyHint="send"
          className="h-10 min-w-0 flex-1 rounded-full bg-folha px-3 text-base text-foreground outline-none placeholder:text-texto-secundario focus:ring-1 focus:ring-destaque"
        />
        <button
          type="button"
          onClick={() =>
            gif.gifPickerOpen ? gif.setGifPickerOpen(false) : void gif.openGifPicker()
          }
          aria-pressed={gif.gifPickerOpen}
          aria-label="GIF e stickers"
          className={`${BOTAO_PILULA} px-3 ${gif.gifPickerOpen ? "text-destaque before:bg-destaque/20" : "before:bg-folha-2"}`}
        >
          <span>GIF</span>
        </button>
        {admin && onNovaEnquete && (
          <button
            type="button"
            onClick={onNovaEnquete}
            aria-label="Criar enquete (só admin)"
            className={`${BOTAO_PILULA} w-11 text-[15px] before:inset-0.5 before:bg-folha-2`}
          >
            <span aria-hidden="true">📊</span>
          </button>
        )}
        <button
          type="submit"
          // O toque no enviar não tira o foco do campo: o teclado fica aberto (como nos apps de chat).
          onMouseDown={(e) => e.preventDefault()}
          disabled={!texto.trim()}
          aria-label="Enviar"
          className={`${BOTAO_PILULA} w-11 text-background before:inset-0.5 before:bg-destaque disabled:opacity-40`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="size-4 shrink-0"
          >
            <path d="M22 2 11 13" />
            <path d="M22 2 15 22l-4-9-9-4 20-7z" />
          </svg>
        </button>
      </form>
      <Folha
        aberto={formato}
        titulo="Formatar mensagem"
        aoFechar={() => setFormato(false)}
        movimento="beta"
        larga
        classeTitulo="text-[17px]"
      >
        {(fechar) => (
          <>
            <p className="-mt-2 mb-3 text-[12.5px] leading-snug text-texto-secundario">
              Como hoje: *negrito* e _itálico_
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  fechar();
                  formatar(MARCA.negrito);
                }}
                className={`${BOTAO_PILULA} min-w-0 flex-1 px-4 font-black before:bg-folha-2`}
              >
                <span className="min-w-0 truncate">B Negrito</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  fechar();
                  formatar(MARCA.italico);
                }}
                className={`${BOTAO_PILULA} min-w-0 flex-1 px-4 italic before:bg-folha-2`}
              >
                <span className="min-w-0 truncate">I Itálico</span>
              </button>
            </div>
          </>
        )}
      </Folha>
    </>
  );
}
