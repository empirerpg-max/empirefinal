import { Link } from "@tanstack/react-router";
import { haptic } from "@/lib/telegram";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { formatarEspectadores, type AoVivo } from "@/lib/inicio/aoVivo";

/**
 * Faixa "Ao vivo" do Para você (protótipo `.liveMini`): ponto vermelho
 * pulsando (parado com "reduzir movimento"), "Ao vivo: {título} · {n}"
 * cortado com "…" e o botão roxo "Entrar" (32 px visíveis, alvo de 44 px)
 * que abre a sala.
 */
export function FaixaAoVivo({ aoVivo }: { aoVivo: AoVivo }) {
  return (
    <div className="mx-4 my-3 flex min-w-0 items-center gap-2.5 rounded-xl bg-superficie-1 py-2 pl-3 pr-2 text-[13px]">
      <span
        aria-hidden="true"
        className="size-2 shrink-0 rounded-full bg-ao-vivo animate-[pulse_1.4s_ease-in-out_infinite] motion-reduce:animate-none"
      />
      <span className="min-w-0 flex-1 truncate">
        <b className="font-bold">Ao vivo:</b> {aoVivo.titulo} ·{" "}
        <span className="text-texto-secundario">{formatarEspectadores(aoVivo.espectadores)}</span>
      </span>
      <Link
        to="/tv"
        // Id numérico vai como número: o roteador escreve `?sala=7` (texto viraria `?sala="7"`);
        // o validateSearch do /tv devolve texto do mesmo jeito.
        search={{ sala: /^\d+$/.test(aoVivo.id) ? Number(aoVivo.id) : aoVivo.id } as never}
        onClick={() => haptic.light()}
        className={`-my-1.5 grid h-11 shrink-0 place-items-center ${CLASSE_TOQUE}`}
      >
        <span className="inline-flex h-8 items-center rounded-full bg-destaque px-3 text-xs font-bold text-[#0b0620]">
          Entrar
        </span>
      </Link>
    </div>
  );
}
