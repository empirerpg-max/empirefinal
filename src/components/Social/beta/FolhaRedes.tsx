// Folha "Redes": Todas · Instagram · Twitter · TikTok (5.6.4). Camada com entrada própria no histórico (Folha).
import { Check } from "lucide-react";
import { Folha } from "@/components/Beta/Folha";
import { REDES, type RedeFiltro } from "@/lib/social/abas";
import { CLASSE_TOQUE } from "@/lib/movimento";

export function FolhaRedes({
  aberto,
  rede,
  aoEscolher,
  aoFechar,
}: {
  aberto: boolean;
  rede: RedeFiltro;
  aoEscolher: (r: RedeFiltro) => void;
  aoFechar: () => void;
}) {
  return (
    <Folha aberto={aberto} titulo="Redes" aoFechar={aoFechar} movimento="beta">
      {(fechar) => (
        <ul className="flex flex-col gap-1 px-3 pb-4" aria-label="Filtrar o feed por rede">
          {REDES.map((r) => {
            const ativa = r === rede;
            return (
              <li key={r}>
                <button
                  type="button"
                  aria-pressed={ativa}
                  onClick={() => {
                    aoEscolher(r);
                    fechar();
                  }}
                  className={`flex min-h-12 w-full min-w-0 items-center gap-3 rounded-2xl px-4 text-left text-[15px] font-bold ${CLASSE_TOQUE} ${ativa ? "bg-superficie-2 text-foreground" : "text-foreground hover:bg-superficie-1"}`}
                >
                  <span className="min-w-0 flex-1 break-words">{r === "Todas" ? "Todas as redes" : r}</span>
                  {ativa && <Check aria-hidden="true" className="size-5 shrink-0 text-destaque" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Folha>
  );
}
