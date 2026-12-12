// Avatar redondo do Social no Beta: foto (Drive passa pelo proxy; URL externa vai direta) ou a inicial do nome.
import { resolveImg } from "@/lib/api";
import { SmartImg } from "@/components/SmartImg";

export function urlDeFoto(foto?: string): string | undefined {
  if (!foto) return undefined;
  return foto.includes("drive.google.com") || foto.includes("googleusercontent.com") ? resolveImg(foto) : foto;
}

/** `sobreMidia`: avatar sobre a foto do cartão — cores dos tokens da fusão (hex/rgba), que a sonda de contraste consegue medir. */
/** `canto`: avatar de canto arredondado (12 px) em vez de círculo — o dos comentários da fusão (protótipo `.cm .av`). */
export function AvatarSocial({ nome, foto, className = "size-10", sobreMidia = false, canto = false }: { nome: string; foto?: string; className?: string; sobreMidia?: boolean; canto?: boolean }) {
  const inicial = (nome || "?").trim().charAt(0).toUpperCase() || "?";
  return (
    <span className={`grid shrink-0 place-items-center overflow-hidden ${canto ? "rounded-[12px]" : "rounded-full"} ${sobreMidia ? "bg-vidro-acoes text-texto-sobre-midia" : "bg-superficie-2 text-foreground"} text-[13px] font-black ${className}`}>
      <SmartImg
        src={urlDeFoto(foto)}
        alt=""
        className="size-full object-cover"
        fallback={<span aria-hidden="true">{inicial}</span>}
      />
    </span>
  );
}
