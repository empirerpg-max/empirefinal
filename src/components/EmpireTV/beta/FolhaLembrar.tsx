import { Folha } from "@/components/Beta/Folha";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { haptic } from "@/lib/telegram";
import { OPCOES_LEMBRETE_TV } from "@/lib/tv/lembretes";
import { IconeSino } from "./SinoLembrar";

/**
 * Folha "Me avise antes de começar" (protótipo, folha `Lembrar`): ícone do sino
 * + título, "{programa} · {quando}", as 5 opções com ✓ na escolhida, a nota do
 * aviso e, só quando já existe lembrete, "Não avisar mais" em vermelho.
 * Escolher uma opção grava e fecha (1 voltar fecha só a folha: `Folha`).
 */
export function FolhaLembrar({
  aberto,
  aoFechar,
  origem,
  titulo,
  quando,
  atual,
  aoEscolher,
}: {
  aberto: boolean;
  aoFechar: () => void;
  origem: { x: number; y: number } | null;
  titulo: string;
  quando: string;
  /** Antecedência já combinada (minutos) ou `null`. */
  atual: number | null;
  /** `null` = "Não avisar mais". */
  aoEscolher: (antecedenciaMin: number | null) => void;
}) {
  return (
    <Folha
      aberto={aberto}
      titulo="Me avise antes de começar"
      aoFechar={aoFechar}
      movimento="beta"
      origem={origem}
      arrastavel
      antesDoTitulo={
        <span aria-hidden="true" className="grid size-[30px] shrink-0 place-items-center rounded-[8px] bg-folha-2 text-foreground">
          <IconeSino className="size-[17px]" />
        </span>
      }
    >
      {(fechar) => {
        const escolher = (min: number | null) => {
          haptic.selection();
          aoEscolher(min);
          fechar();
        };
        return (
          <div data-folha-lembrar="">
            <p className="mb-3 min-w-0 break-words text-[12.5px] leading-snug text-texto-secundario" data-lembrar-quando="">
              {titulo} · {quando}
            </p>
            <div className="min-w-0 divide-y divide-linha overflow-hidden rounded-[18px]" role="group" aria-label="Quando avisar">
              {OPCOES_LEMBRETE_TV.map((o) => (
                <button
                  key={o.min}
                  type="button"
                  aria-pressed={atual === o.min}
                  data-lembrar-op={o.min}
                  onClick={() => escolher(o.min)}
                  className={`flex min-h-11 w-full min-w-0 items-center gap-3 px-3.5 py-3 text-left hover:bg-folha-2 ${CLASSE_TOQUE}`}
                >
                  <b className="min-w-0 flex-1 truncate text-sm font-bold">{o.rotulo}</b>
                  {atual === o.min && (
                    <b aria-hidden="true" className="shrink-0 text-destaque">
                      ✓
                    </b>
                  )}
                </button>
              ))}
            </div>
            <p className="mt-3 text-[12.5px] leading-snug text-texto-secundario">
              O aviso chega no sino e, se você ativou, como notificação no celular, por volta da hora escolhida.
            </p>
            {atual != null && (
              <button
                type="button"
                data-lembrar-op="nenhum"
                onClick={() => escolher(null)}
                className={`mt-3 grid h-11 w-full min-w-0 place-items-center ${CLASSE_TOQUE}`}
              >
                <span className="flex h-10 w-full min-w-0 items-center justify-center rounded-full bg-folha-2 px-4 text-[13.5px] font-extrabold text-queda">
                  <span className="truncate">Não avisar mais</span>
                </span>
              </button>
            )}
          </div>
        );
      }}
    </Folha>
  );
}
