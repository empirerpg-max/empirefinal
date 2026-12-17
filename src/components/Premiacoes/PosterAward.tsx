import { Link } from "@tanstack/react-router";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { coresDe } from "@/lib/inicio/degrades";

/**
 * Pôster de um Award; abre `/awards/$nome`.
 * - Sem `variante`: o cartão da vitrine `/awards` de hoje, sem mudar nada
 *   (versão anterior).
 * - `variante="beta"` (Início › Premiações e `/awards` no Beta): o
 *   `awardPoster` do protótipo (`.awPoster`): fundo `#111`, imagem a 85 %
 *   sobre o degradê do pôster (sem foto, ou foto que não carrega, fica o
 *   degradê), sombra `.awShade` e o nome 14 px 900, entrelinha 1,1,
 *   tracking −0,01em, a 12 px das bordas. Palavra mais larga que o pôster
 *   (nome longo, tela estreita) quebra (hífen onde o navegador sabe), sem
 *   passar da borda.
 */
export function PosterAward({ nome, foto, variante }: { nome: string; foto: string; variante?: "beta" }) {
  if (variante === "beta") {
    const [a, b] = coresDe(nome);
    return (
      <Link
        to="/awards/$nome"
        params={{ nome }}
        className={`relative block aspect-[4/5] min-w-0 overflow-hidden rounded-[24px] border border-linha bg-[#111] text-left ${CLASSE_TOQUE}`}
      >
        <span
          className="absolute inset-0 opacity-[.85]"
          style={{ background: `radial-gradient(90% 70% at 70% 15%,${a},transparent 70%),linear-gradient(170deg,${b},#000)` }}
        >
          {foto && (
            <img
              src={foto}
              alt=""
              referrerPolicy="no-referrer"
              className="size-full object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = "none";
              }}
            />
          )}
        </span>
        <span
          className="absolute inset-0"
          style={{ background: "linear-gradient(0deg,#000,rgba(0,0,0,.4) 45%,rgba(0,0,0,.1))" }}
        />
        <b className="absolute inset-x-3 bottom-3 text-sm font-black uppercase leading-[1.1] tracking-[-0.01em] text-texto-sobre-midia hyphens-auto [overflow-wrap:anywhere]">
          {nome}
        </b>
      </Link>
    );
  }
  return (
    <Link
      to="/awards/$nome"
      params={{ nome }}
      className="group relative aspect-[4/5] rounded-3xl overflow-hidden border border-linha bg-fundo-neutro-900"
    >
      {foto && (
        <img
          src={foto}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-70 group-active:scale-105 transition-transform duration-300"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = "none";
          }}
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-veu-100 via-veu-40 to-veu-10" />
      <div className="absolute inset-x-0 bottom-0 p-3">
        <p className="text-sm font-black uppercase leading-tight tracking-tight text-texto-sobre-midia drop-shadow">
          {nome}
        </p>
      </div>
    </Link>
  );
}
