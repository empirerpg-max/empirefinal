// Mini-perfil de um NPC (perfil inventado), por cima dos comentários: foto, nome, @ e bio. Sem seguidores nem
// perfil de jogo (spec §12). A `Folha` usa `useHistoryOverlay`: o voltar do celular fecha só esta camada.
import { useRef } from "react";
import { Folha } from "@/components/Beta/Folha";
import { AvatarSocial } from "./AvatarSocial";

export type PerfilNpc = { nome: string; handle: string; foto: string; bio: string };

export function FolhaPerfilNpc({ perfil: aberto, aoFechar }: { perfil: PerfilNpc | null; aoFechar: () => void }) {
  // Guarda o último perfil: na saída o conteúdo não some antes da animação acabar.
  const ultimo = useRef<PerfilNpc | null>(null);
  if (aberto) ultimo.current = aberto;
  const perfil = aberto ?? ultimo.current;
  return (
    <Folha aberto={!!aberto} titulo="Perfil" aoFechar={aoFechar} movimento="beta">
      {() =>
        perfil && (
          <div data-perfil-npc="" className="flex min-w-0 flex-col items-center gap-2 px-2 pb-2 text-center">
            <AvatarSocial nome={perfil.nome} foto={perfil.foto} className="size-24" />
            <p className="max-w-full break-words text-[18px] font-extrabold leading-tight text-foreground">{perfil.nome}</p>
            {perfil.handle && <p className="max-w-full break-words text-[13px] font-bold text-texto-secundario">@{perfil.handle.replace(/^@/, "")}</p>}
            {perfil.bio && <p className="max-w-full whitespace-pre-wrap break-words text-[14px] leading-snug text-foreground">{perfil.bio}</p>}
          </div>
        )
      }
    </Folha>
  );
}
