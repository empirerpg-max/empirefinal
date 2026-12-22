// Cartão de comentários da página do lançamento (spec 5.3.4 item 5): total, quando foi o último, o comentário mais
// recente, "Avaliar & Comentar" (a janela de hoje) e "Ver todos". Em música e álbum o aviso do Metacritic: a nota
// vai para o Metacritic da Imprensa e NÃO aparece no tópico (regra das notas do dono).
import { MessageSquare, Sparkles } from "lucide-react";
import { quandoDoComentario, trechoDoComentario, ultimoComentario } from "@/lib/forum/lancamento";
import type { ComentarioTopico } from "@/lib/forum/topico";
import { CLASSE_TOQUE } from "@/lib/movimento";

export function CartaoComentarios({
  comentarios,
  carregando,
  erro,
  mostrarAvisoMetacritic,
  agora,
  aoAvaliar,
  aoVerTodos,
}: {
  comentarios: ComentarioTopico[];
  carregando: boolean;
  erro: boolean;
  mostrarAvisoMetacritic: boolean;
  agora: number;
  aoAvaliar: () => void;
  aoVerTodos: () => void;
}) {
  const ultimo = ultimoComentario(comentarios);
  const quando = ultimo ? quandoDoComentario(ultimo.data, agora) : "";
  return (
    <section data-inv="TP-9" aria-label="Resumo dos comentários" className="mx-4 mt-5 min-w-0 rounded-2xl bg-superficie-1 p-4">
      <div className="flex min-w-0 items-center justify-between gap-3">
        <h2 className="flex min-w-0 items-center gap-2 text-[17px] font-extrabold">
          <MessageSquare aria-hidden="true" className="size-[18px] shrink-0 text-destaque" />
          <span className="min-w-0 break-words">{carregando ? "Comentários" : erro ? "Comentários" : `Comentários · ${comentarios.length}`}</span>
        </h2>
        {!carregando && !erro && comentarios.length > 0 && (
          <button type="button" onClick={aoVerTodos} className={`min-h-11 shrink-0 px-2 text-[13.5px] font-bold text-destaque ${CLASSE_TOQUE}`}>
            Ver todos
          </button>
        )}
      </div>
      {carregando ? (
        <p className="mt-1 text-[13px] text-texto-secundario">Carregando comentários...</p>
      ) : erro ? (
        <p className="mt-1 break-words text-[13px] text-texto-secundario">Não deu para carregar os comentários agora.</p>
      ) : ultimo ? (
        <p className="mt-1 break-words text-[13px] text-texto-secundario [overflow-wrap:anywhere]">
          Último {quando ? `${quando} · ` : ""}
          <b className="text-foreground">{ultimo.jogador}:</b> {trechoDoComentario(ultimo.comentario)}
        </p>
      ) : (
        <p className="mt-1 break-words text-[13px] text-texto-secundario">Nenhum comentário ainda. Seja o primeiro a avaliar!</p>
      )}
      {mostrarAvisoMetacritic && (
        <p className="mt-2 break-words text-[12.5px] text-texto-secundario">Sua nota vai para o Metacritic da Imprensa e não aparece aqui.</p>
      )}
      <button
        type="button"
        onClick={aoAvaliar}
        className={`mt-3 flex min-h-11 w-full min-w-0 items-center justify-center gap-2 rounded-full bg-destaque px-3 text-[14.5px] font-bold text-background ${CLASSE_TOQUE}`}
      >
        <Sparkles aria-hidden="true" className="size-4 shrink-0" />
        <span className="min-w-0 truncate">Avaliar &amp; Comentar</span>
      </button>
    </section>
  );
}
