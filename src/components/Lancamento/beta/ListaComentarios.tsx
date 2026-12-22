// Lista de comentários da página do lançamento (spec 5.3.4 item 7): avatar, nome com ✓, texto rico, hora, reações
// (`ReactionBar` de hoje), Responder (1 nível), "N respostas", Editar o próprio. Mesmas regras do Fórum de hoje,
// com a regra das notas: em vídeo "N likes"; em música e álbum a nota nunca aparece.
import { useRef, useState } from "react";
import { Check, Loader2, Pencil, X } from "lucide-react";
import { ReactionBar } from "@/components/EmpirePlay/ReactionBar";
import { RichTextToolbar } from "@/components/EmpirePlay/RichTextToolbar";
import { SmartImg } from "@/components/SmartImg";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { corDoNome, iniciaisDe, quandoDoComentario } from "@/lib/forum/lancamento";
import { comentarioVisivel, ordemComentarios, respostasAninhadas, type ComentarioTopico, type TipoLancamento } from "@/lib/forum/topico";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { renderRichText } from "@/lib/richText";

type Props = {
  tipo: TipoLancamento;
  comentarios: ComentarioTopico[];
  carregando: boolean;
  erro: boolean;
  agora: number;
  meuId: string;
  aoTentarDeNovo: () => void;
  aoReagir: (id: string, emoji: string) => void;
  aoEditar: (id: string, texto: string) => Promise<boolean>;
  /** Resposta ao comentário-raiz `raizId`; devolve a mensagem de erro (ou null se foi). */
  aoResponder: (raizId: string, texto: string) => Promise<string | null>;
};

// Chips da ReactionBar de hoje (não editável) ganham a área de toque de 44 px por um pseudo-elemento invisível.
const BOTAO_TEXTO = `inline-flex min-h-11 items-center gap-1 px-2 text-[12.5px] font-bold text-texto-secundario hover:text-foreground ${CLASSE_TOQUE}`;

export function ListaComentarios(p: Props) {
  const { tipo, carregando, erro } = p;
  const lista = ordemComentarios(p.comentarios);
  const [respondendo, setRespondendo] = useState<{ ancora: string; raiz: string; jogador: string } | null>(null);
  const [textoResposta, setTextoResposta] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erroResposta, setErroResposta] = useState("");
  const [abertas, setAbertas] = useState<Set<string>>(new Set());
  const [editando, setEditando] = useState<string | null>(null);
  const [textoEdicao, setTextoEdicao] = useState("");
  const [salvando, setSalvando] = useState(false);
  const refEdicao = useRef<HTMLTextAreaElement | null>(null);

  if (carregando) {
    return (
      <div data-inv="TP-14" data-estado="carregando" className="mx-4 mt-4 rounded-2xl bg-superficie-1 p-6 text-center text-[13px] text-texto-secundario">
        Carregando comentários...
      </div>
    );
  }
  if (erro) {
    return (
      <div data-inv="TP-14" data-estado="erro" role="alert" className="mx-4 mt-4 space-y-2 rounded-2xl bg-superficie-1 p-5 text-center">
        <p className="break-words text-[13px] text-texto-secundario">Não deu pra carregar os comentários agora (pode já existir comentário real aqui).</p>
        <button type="button" onClick={p.aoTentarDeNovo} className={`min-h-11 rounded-full bg-superficie-2 px-5 text-[13.5px] font-extrabold ${CLASSE_TOQUE}`}>
          Tentar novamente
        </button>
      </div>
    );
  }
  if (lista.length === 0) {
    return (
      <div data-inv="TP-14" data-estado="vazio" className="mx-4 mt-4 rounded-2xl bg-superficie-1 p-6 text-center text-[13px] text-texto-secundario">
        Nenhum comentário registrado ainda. Seja o primeiro a avaliar!
      </div>
    );
  }

  const grupos = respostasAninhadas(lista);

  const enviar = async () => {
    if (!respondendo || !textoResposta.trim() || enviando) return;
    setEnviando(true);
    setErroResposta("");
    const falha = await p.aoResponder(respondendo.raiz, textoResposta.trim());
    setEnviando(false);
    if (falha) return setErroResposta(falha);
    setAbertas((a) => new Set(a).add(respondendo.raiz));
    setRespondendo(null);
    setTextoResposta("");
  };

  const salvarEdicao = async (c: ComentarioTopico) => {
    if (salvando || !textoEdicao.trim()) return;
    setSalvando(true);
    const ok = await p.aoEditar(c.id, textoEdicao);
    setSalvando(false);
    if (ok) setEditando(null);
  };

  const bolha = (c: ComentarioTopico, raiz: string, ehResposta: boolean) => {
    const cor = corDoNome(c.jogador || c.id);
    const { mostrarNota } = comentarioVisivel(c, tipo);
    const meu = c.rowIndex != null && !!c.jogadorId && c.jogadorId === p.meuId;
    const hora = quandoDoComentario(c.data, p.agora);
    return (
      <div key={c.id} data-inv="TP-15" data-comentario={c.id} className="flex min-w-0 items-start gap-3">
        <span
          className={`mt-0.5 grid shrink-0 place-items-center overflow-hidden rounded-full bg-superficie-2 text-[11px] font-black ${ehResposta ? "size-7" : "size-[34px]"}`}
          style={{ color: cor }}
        >
          {c.foto ? <SmartImg src={c.foto} size={80} alt="" className="size-full object-cover" fallback={iniciaisDe(c.jogador)} /> : iniciaisDe(c.jogador)}
        </span>
        <div className="min-w-0 flex-1">
          {editando === c.id ? (
            <div className="rounded-2xl bg-superficie-1 p-3 ring-1 ring-destaque/40">
              <RichTextToolbar textareaRef={refEdicao} value={textoEdicao} onChange={setTextoEdicao} />
              <textarea
                ref={refEdicao}
                aria-label="Editar comentário"
                value={textoEdicao}
                onChange={(e) => setTextoEdicao(e.target.value)}
                rows={3}
                autoFocus
                className="w-full resize-none bg-transparent text-[14.5px] outline-none"
              />
              <div className="mt-1 flex justify-end gap-2">
                <button type="button" aria-label="Cancelar edição" disabled={salvando} onClick={() => setEditando(null)} className={`grid size-11 place-items-center rounded-full bg-superficie-2 ${CLASSE_TOQUE}`}>
                  <X aria-hidden="true" className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label="Salvar edição"
                  disabled={salvando || !textoEdicao.trim()}
                  onClick={() => void salvarEdicao(c)}
                  className={`grid size-11 place-items-center rounded-full bg-destaque text-background disabled:opacity-50 ${CLASSE_TOQUE}`}
                >
                  {salvando ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Check aria-hidden="true" className="size-4" />}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-[14px]">
                <b className="inline-flex min-w-0 items-center gap-1" style={{ color: cor }}>
                  <span className="min-w-0 break-words [overflow-wrap:anywhere]">{c.jogador}</span>
                  <VerifiedBadge className="size-3.5 shrink-0" />
                </b>
                {hora && <span className="text-[12.5px] text-texto-secundario">· {hora}</span>}
                {mostrarNota && c.nota ? (
                  <span data-inv="TP-18" className="rounded border border-linha-esmeralda-500-20 bg-fundo-esmeralda-500-10 px-1.5 py-0.5 text-[10.5px] font-bold text-texto-esmeralda-400">
                    {c.nota} likes
                  </span>
                ) : null}
              </div>
              <p className="mt-0.5 whitespace-pre-wrap break-words text-[14.5px] leading-snug [overflow-wrap:anywhere]">{renderRichText(c.comentario)}</p>
              <div className="-ml-2 flex flex-wrap items-center gap-x-1">
                {c.rowIndex != null && (
                  <span data-inv="TP-16" className="min-w-0 [&_button]:relative [&_button]:after:absolute [&>div]:gap-x-6 [&_button]:after:-inset-x-3 [&_button]:after:-inset-y-3 [&_button]:after:content-['']">
                    <ReactionBar reactions={c.reactions} reactedBy={c.reactedBy} myId={p.meuId} disabled={!p.meuId} onToggle={(emoji) => p.aoReagir(c.id, emoji)} />
                  </span>
                )}
                <button
                  type="button"
                  data-inv="TP-17"
                  onClick={() => {
                    if (respondendo?.ancora === c.id) return setRespondendo(null);
                    setRespondendo({ ancora: c.id, raiz, jogador: c.jogador });
                    setTextoResposta("");
                    setErroResposta("");
                  }}
                  className={BOTAO_TEXTO}
                >
                  Responder
                </button>
                {meu && (
                  <button
                    type="button"
                    data-inv="TP-19"
                    onClick={() => {
                      setEditando(c.id);
                      setTextoEdicao(c.comentario);
                    }}
                    className={BOTAO_TEXTO}
                  >
                    <Pencil aria-hidden="true" className="size-3 shrink-0" />
                    Editar
                  </button>
                )}
              </div>
            </>
          )}
          {respondendo?.ancora === c.id && (
            <div className="mt-1 rounded-2xl bg-superficie-1 p-3">
              <p className="mb-1 break-words text-[12px] font-semibold text-destaque">Respondendo a {respondendo.jogador}</p>
              <textarea
                aria-label="Sua resposta"
                value={textoResposta}
                onChange={(e) => setTextoResposta(e.target.value.slice(0, 500))}
                rows={2}
                autoFocus
                placeholder="Deixar comentário"
                className="w-full resize-none bg-transparent text-[14.5px] outline-none placeholder:text-texto-secundario"
              />
              {erroResposta && (
                <p role="alert" className="mb-1 break-words text-[12.5px] text-queda">
                  {erroResposta}
                </p>
              )}
              <div className="flex min-w-0 items-center justify-between gap-2">
                <span className="shrink-0 text-[11px] text-texto-secundario">{textoResposta.length}/500</span>
                <div className="flex min-w-0 items-center gap-1">
                  <button type="button" disabled={enviando} onClick={() => setRespondendo(null)} className={`min-h-11 px-3 text-[13px] font-bold text-texto-secundario ${CLASSE_TOQUE}`}>
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={enviando || !textoResposta.trim()}
                    onClick={() => void enviar()}
                    className={`min-h-11 rounded-full bg-destaque px-4 text-[13px] font-extrabold text-background disabled:opacity-50 ${CLASSE_TOQUE}`}
                  >
                    {enviando ? "Enviando..." : "Comentário"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div id="lancamento-comentarios" data-lista-comentarios className="mt-4 flex min-w-0 flex-col gap-3.5 px-4">
      {grupos.map(({ raiz, respostas }) => {
        const aberta = abertas.has(raiz.id);
        return (
          <div key={raiz.id}>
            {bolha(raiz, raiz.id, false)}
            {respostas.length > 0 && (
              <div className="ml-[46px] mt-1">
                {!aberta ? (
                  <button
                    type="button"
                    onClick={() => setAbertas((a) => new Set(a).add(raiz.id))}
                    className={`inline-flex min-h-11 items-center gap-2 text-[12.5px] font-semibold text-texto-secundario hover:text-foreground ${CLASSE_TOQUE}`}
                  >
                    <span aria-hidden="true" className="h-px w-4 bg-texto-secundario/50" />
                    {respostas.length} {respostas.length === 1 ? "resposta" : "respostas"}
                  </button>
                ) : (
                  <div className="flex flex-col gap-3">{respostas.map((r) => bolha(r, raiz.id, true))}</div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
