import { Link } from "@tanstack/react-router";

/**
 * Pôster de um Award (protótipo `awardPoster`/`.awPoster`): foto 4:5 com o
 * degradê por cima e o nome embaixo; abre `/awards/$nome`. É o cartão da
 * vitrine `/awards` de hoje, sem mudar nada, usado também no Início ›
 * Premiações do Beta.
 */
export function PosterAward({ nome, foto }: { nome: string; foto: string }) {
  return (
    <Link
      to="/awards/$nome"
      params={{ nome }}
      className="group relative aspect-[4/5] rounded-3xl overflow-hidden border border-white/10 bg-neutral-900"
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
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-black/10" />
      <div className="absolute inset-x-0 bottom-0 p-3">
        <p className="text-sm font-black uppercase leading-tight tracking-tight text-white drop-shadow">
          {nome}
        </p>
      </div>
    </Link>
  );
}
