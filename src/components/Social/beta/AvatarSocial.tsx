// Avatar redondo do Social no Beta: foto (Drive passa pelo proxy; URL externa vai direta) ou a inicial do nome.
import { resolveImg } from "@/lib/api";
import { SmartImg } from "@/components/SmartImg";

export function urlDeFoto(foto?: string): string | undefined {
  if (!foto) return undefined;
  return foto.includes("drive.google.com") || foto.includes("googleusercontent.com") ? resolveImg(foto) : foto;
}

export function AvatarSocial({ nome, foto, className = "size-10" }: { nome: string; foto?: string; className?: string }) {
  const inicial = (nome || "?").trim().charAt(0).toUpperCase() || "?";
  return (
    <span className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-superficie-2 text-[13px] font-black text-foreground ${className}`}>
      <SmartImg
        src={urlDeFoto(foto)}
        alt=""
        className="size-full object-cover"
        fallback={<span aria-hidden="true">{inicial}</span>}
      />
    </span>
  );
}
