// A lista do Wrapped: número solto, título, e o valor à direita.
//
// Nas referências a colocação nunca é uma medalha nem um círculo colorido: é o
// número cru, grande e discreto, na cor do acento esmaecida, com uma linha
// fina separando as entradas (cenas `top-songs` e `top-genres`). O 1º lugar
// não ganha ícone — ganha corpo: fica maior e em cor cheia.
import { TEXTO_ACENTO, type FamiliaAcento } from "./acentos";
import { cn } from "@/lib/utils";

export interface LinhaWrapped {
  pos: number;
  titulo: string;
  nota?: string | null;
  valor: string;
}

export function ListaWrapped({
  acento,
  linhas,
  compacta,
}: {
  acento: FamiliaAcento;
  linhas: LinhaWrapped[];
  /** Na vitrine mostra só o essencial; na folha, tudo. */
  compacta?: boolean;
}) {
  return (
    <ol className="divide-y" style={{ borderColor: "var(--wrapped-linha)" }}>
      {linhas.map((l) => {
        const primeiro = l.pos === 1;
        return (
          <li
            key={l.pos}
            className={cn(
              "flex items-baseline gap-3 border-t-0",
              compacta ? "py-2" : "py-3",
            )}
            style={{ borderColor: "var(--wrapped-linha)" }}
          >
            <span
              className={cn(
                "shrink-0 text-right font-black tabular-nums leading-none",
                primeiro ? TEXTO_ACENTO[acento] : "text-wrapped-texto-fraco",
                primeiro ? "w-7 text-2xl" : "w-7 text-lg",
              )}
            >
              {l.pos}
            </span>
            <div className="min-w-0 flex-1">
              <p
                className={cn(
                  "[overflow-wrap:anywhere] font-black leading-tight",
                  primeiro ? cn("text-base", TEXTO_ACENTO[acento]) : "text-sm text-wrapped-texto",
                )}
              >
                {l.titulo}
              </p>
              {l.nota && !compacta && (
                <p className="mt-0.5 text-xs text-wrapped-texto-fraco">{l.nota}</p>
              )}
            </div>
            <span className="shrink-0 text-xs font-black tabular-nums text-wrapped-texto-fraco">
              {l.valor}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
