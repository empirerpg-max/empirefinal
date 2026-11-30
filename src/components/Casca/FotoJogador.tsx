import { useEffect, useState, type ReactNode } from "react";
import { User } from "lucide-react";
import { driveImg, driveRawImg } from "@/lib/api";
import { getStoredLogin } from "@/components/LoginScreen";

/**
 * Foto do jogador logado (a do login salvo). Cascata "sized" → "raw" (proxy
 * autenticado, funciona mesmo com arquivo do Drive não compartilhado
 * publicamente) → "falhou" (mostra o `fallback`, por padrão o ícone `User`).
 * Mesmo fallback de perfil.tsx/TopicThumbImg/AlbumCoverImg.
 */
export function FotoJogador({
  tamanho,
  className,
  fallback,
}: {
  tamanho: number;
  className?: string;
  fallback?: ReactNode;
}) {
  const foto = getStoredLogin()?.fotoPerfil || "";
  const [estagio, setEstagio] = useState<"sized" | "raw" | "falhou">("sized");
  // Sem isso, uma foto nova (trocada pelo heartbeat ou editada na planilha)
  // ficava presa no estágio da foto ANTERIOR (ex: "falhou") — a cascata
  // sized→raw→falhou só reagia a erro de carregamento, nunca a troca de URL.
  useEffect(() => {
    setEstagio("sized");
  }, [foto]);

  if (!foto || estagio === "falhou") {
    return <>{fallback ?? <User className={className} aria-hidden="true" />}</>;
  }
  return (
    <img
      src={estagio === "raw" ? driveRawImg(foto) : driveImg(foto, tamanho)}
      alt=""
      referrerPolicy="no-referrer"
      onError={() => setEstagio((s) => (s === "sized" ? "raw" : "falhou"))}
      className={className}
    />
  );
}
