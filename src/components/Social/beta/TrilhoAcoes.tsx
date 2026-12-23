// Trilho de ações do cartão do Social (fase 4b, Task 2): exatamente TRÊS toques — curtir, comentar, repostar —, iguais
// nas duas densidades. `alta`: vidro em pé, encostado na borda direita da mídia (recorte côncavo em `.trilho-recorte`).
// `rente`: deitado, sem vidro, embaixo do texto. O ⋯ e o Compartilhar saíram do trilho (vivem no menu do cartão).
import { motion } from "motion/react";
import { Heart, MessageCircle, Repeat2 } from "lucide-react";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { comentariosExibidos, curtidasDeJogador, curtidasExibidas, type Densidade } from "@/lib/social/cartao";
import { formatarSeguidores } from "@/lib/social/seguidores";
import type { Post } from "@/lib/social/tipos";

export function TrilhoAcoes({
  densidade,
  post,
  euCurti,
  pulso,
  nReposts,
  repostou,
  repostando,
  aoCurtir,
  aoComentar,
  aoRepostar,
  aoAbrirCurtidasReais,
}: {
  densidade: Densidade;
  post: Post;
  euCurti: boolean;
  pulso: boolean;
  nReposts: number;
  repostou?: boolean;
  repostando?: boolean;
  aoCurtir: () => void;
  aoComentar: () => void;
  aoRepostar?: () => void;
  aoAbrirCurtidasReais?: () => void;
}) {
  const alta = densidade === "alta";
  const reais = curtidasDeJogador(post);
  const base = alta ? "text-texto-sobre-midia" : "text-texto-secundario";
  const botao = alta
    ? "grid min-h-11 min-w-11 place-items-center content-center justify-items-center gap-0.5 px-1"
    : "flex min-h-11 min-w-11 items-center gap-1.5 px-2";
  const dest = alta ? "text-destaque-sobre-midia" : "text-destaque";
  const destFill = alta ? "fill-destaque-sobre-midia" : "fill-destaque";
  const cls = (ativo: string | false) => `${botao} text-[11px] font-extrabold tabular-nums disabled:opacity-50 ${CLASSE_TOQUE} ${ativo || base}`;
  const clique = (f?: () => void) => (e: React.MouseEvent) => {
    e.stopPropagation();
    f?.();
  };
  return (
    <div
      data-trilho={densidade}
      onClick={(e) => e.stopPropagation()}
      className={
        alta
          ? "trilho-recorte absolute right-0 top-1/2 z-[3] grid w-14 -translate-y-1/2 justify-items-center gap-2.5 rounded-l-[28px] border border-r-0 border-vidro-acoes-linha bg-vidro-acoes py-2 backdrop-blur-[16px] backdrop-saturate-150"
          : "mt-2 flex min-w-0 flex-wrap items-center gap-0.5"
      }
    >
      <button type="button" data-acao="curtir" aria-label={euCurti ? "Descurtir" : "Curtir"} aria-pressed={euCurti} onClick={clique(aoCurtir)} className={cls(false)}>
        <motion.span animate={pulso ? { scale: [1, 1.4, 1] } : { scale: 1 }} transition={{ duration: 0.35 }} className="grid">
          {/* Só o coração ganha cor; o número fica na cor dos outros (contraste sobre a foto, pedido do dono 22/12). */}
          <Heart aria-hidden="true" className={`size-[21px] ${euCurti ? `${dest} ${destFill}` : ""}`} />
        </motion.span>
        <span>{formatarSeguidores(curtidasExibidas(post, Date.now()))}</span>
        {reais > 0 && (
          // No trilho em pé o selo repete a regra dos outros ícones: ícone NO EIXO, número centrado embaixo.
          // Em linha ("♥ 9") o par ficava centrado, mas aí nem o coração nem o número caíam no eixo — o
          // coraçãozinho saía 4,7 px à esquerda do coração grande logo acima e lia torto (print do dono, 13/12).
          <span
            data-selo-real=""
            className={
              alta
                ? "mt-1 grid justify-items-center gap-px text-[10px] font-extrabold leading-none"
                : "flex items-center gap-[3px] text-[10px] font-extrabold"
            }
          >
            <Heart aria-hidden="true" className={`size-3 ${dest} ${destFill} stroke-[2.2]`} />
            {reais}
          </span>
        )}
      </button>
      <button type="button" data-acao="comentar" aria-label="Comentários" onClick={clique(aoComentar)} className={cls(false)}>
        <MessageCircle aria-hidden="true" className="size-[21px]" />
        {!post.trancado && <span>{comentariosExibidos(post, Date.now())}</span>}
      </button>
      <button
        type="button"
        data-acao="repostar"
        aria-label={repostou ? "Desfazer repost" : "Repostar"}
        aria-pressed={!!repostou}
        disabled={repostando || !aoRepostar}
        onClick={clique(aoRepostar)}
        className={cls(false)}
      >
        <Repeat2 aria-hidden="true" className={`size-[21px] ${repostou ? (alta ? "text-alta-sobre-midia" : "text-alta") : ""}`} />
        <span>{nReposts}</span>
      </button>
    </div>
  );
}
