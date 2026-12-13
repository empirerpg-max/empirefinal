// Grade alta do Social no Beta (fase 4b, Task 6): 3 colunas de tiles 9:16 com um selo de vidro no rodapé. Peça única de
// Tá na Mídia (selo = nome do veículo) e da galeria do perfil (selo = curtidas). Todo tile é 9:16 (R9): quem escolhe o
// enquadramento é o jogador, na hora de publicar. Texto do selo QUEBRA, nunca é cortado (zero reticência).
import type { LucideIcon } from "lucide-react";
import { Check, Play } from "lucide-react";
import { SmartImg } from "@/components/SmartImg";
import { driveVideo, resolveImg } from "@/lib/api";
import { haptic } from "@/lib/telegram";
import { CLASSE_TOQUE } from "@/lib/movimento";

export type FundoTile = {
  /** Imagem (ou vídeo, com `video`) do tile; sem ela aparece só o gradiente. */
  url?: string;
  gradiente: string;
  /** Logo do veículo (R10): a imagem aparece INTEIRA e centrada sobre o gradiente, nunca recortada. */
  inteiro?: boolean;
  video?: boolean;
  /** Texto que aparece no lugar da imagem quando o post não tem mídia ou ela não carrega. */
  textoReserva?: string;
};

export function GradeAlta<T>({
  itens,
  chave,
  rotulo,
  fundo,
  selo,
  aoAbrir,
  marcado,
}: {
  itens: T[];
  chave: (it: T) => string;
  /** aria-label do tile. */
  rotulo: (it: T) => string;
  fundo: (it: T) => FundoTile;
  selo: (it: T) => { icone?: LucideIcon; texto: string };
  aoAbrir: (it: T) => void;
  /** Tile destacado (ex.: o perfil de mídia com quem o jogador age): anel e marca de "feito". */
  marcado?: (it: T) => boolean;
}) {
  return (
    <div data-grade-alta="" className="grid grid-cols-3 gap-1.5 px-4">
      {itens.map((it) => {
        const f = fundo(it);
        const s = selo(it);
        const Icone = s.icone;
        const ativo = !!marcado?.(it);
        const reserva = f.textoReserva ? (
          <span className="absolute inset-0 grid place-items-center p-2 pb-10 text-center text-[11px] font-bold leading-snug text-texto-sobre-midia">
            <span className="break-words">{f.textoReserva}</span>
          </span>
        ) : null;
        return (
          <button
            key={chave(it)}
            type="button"
            data-tile=""
            {...(ativo ? { "data-marcado": "true" } : {})}
            aria-label={rotulo(it)}
            onClick={() => {
              haptic.selection();
              aoAbrir(it);
            }}
            style={{ backgroundImage: f.gradiente }}
            className={`relative block aspect-[9/16] w-full min-w-0 overflow-clip rounded-[14px] bg-superficie-2 text-left ${ativo ? "ring-2 ring-destaque" : ""} ${CLASSE_TOQUE}`}
          >
            {f.url ? (
              f.video ? (
                <video src={driveVideo(f.url)} muted playsInline preload="metadata" className="absolute inset-0 size-full object-cover" />
              ) : (
                <SmartImg
                  src={resolveImg(f.url)}
                  alt=""
                  className={f.inteiro ? "absolute inset-3 h-[calc(100%-1.5rem)] w-[calc(100%-1.5rem)] object-contain" : "absolute inset-0 size-full object-cover"}
                  fallback={reserva}
                />
              )
            ) : (
              reserva
            )}
            {f.video && <Play aria-hidden="true" className="absolute right-1.5 top-1.5 size-4 fill-texto-sobre-midia text-texto-sobre-midia drop-shadow" />}
            {ativo && (
              <span aria-hidden="true" className="absolute left-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-destaque text-foreground">
                <Check className="size-3.5" />
              </span>
            )}
            <span
              data-selo-tile=""
              className="absolute inset-x-1.5 bottom-1.5 flex min-w-0 items-center justify-center gap-1 rounded-2xl bg-vidro-selo px-2 py-1 text-center text-[11px] font-bold leading-tight text-texto-sobre-midia backdrop-blur-sm"
            >
              {Icone && <Icone aria-hidden="true" className="size-3 shrink-0" />}
              <span className="min-w-0 break-words">{s.texto}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
