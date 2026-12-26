// O disco do Wrapped: Lado A e Lado B são os dois lados de um vinil.
//
// É um picture disc: a mesma aurora do palco prensada no disco, com o matiz do
// lado, os sulcos por cima e a foto do campeão no selo.
import { SmartImg } from "@/components/SmartImg";
import { cn } from "@/lib/utils";
import { GIRO_ACENTO, type FamiliaAcento } from "./acentos";

export function DiscoWrapped({
  acento,
  foto,
  letra,
  className,
}: {
  acento: FamiliaAcento;
  foto?: string | null;
  /** Quem não tem foto mostra a letra do lado no selo. */
  letra: string;
  className?: string;
}) {
  return (
    <div aria-hidden className={cn("relative aspect-square overflow-hidden rounded-full bg-wrapped-palco-fundo", className)}>
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: "url(/wrapped/aurora.webp)", filter: `hue-rotate(${GIRO_ACENTO[acento]}deg)` }}
      />
      <div
        className="absolute inset-0 rounded-full"
        style={{
          backgroundImage:
            "repeating-radial-gradient(circle at center, transparent 0 3px, color-mix(in oklab, var(--wrapped-palco-fundo) 42%, transparent) 3px 4px), radial-gradient(circle at center, transparent 40%, color-mix(in oklab, var(--wrapped-palco-fundo) 55%, transparent) 100%)",
        }}
      />
      <div className="absolute inset-[29%] grid place-items-center overflow-hidden rounded-full border-2 border-wrapped-palco-fundo bg-wrapped-palco">
        <span className="text-xl font-black text-wrapped-texto">{letra}</span>
        {foto && <SmartImg src={foto} alt="" size={240} className="absolute inset-0 size-full object-cover" />}
      </div>
      <div className="absolute inset-[47.5%] rounded-full bg-wrapped-palco-fundo" />
    </div>
  );
}
