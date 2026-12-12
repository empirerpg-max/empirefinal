// Aba Tá na Mídia (fase 4, Task 14; spec 5.6.4): a grade dos perfis de mídia compartilhados (qualquer jogador pode postar e
// interagir como eles), como hoje, com "Interagir como" em cada card. Tocar no card abre a página do perfil.
import { Check } from "lucide-react";
import { toast } from "sonner";
import { haptic } from "@/lib/telegram";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { ehPerfilDeMidia, type PerfilSocialApi } from "@/lib/social/perfil";
import { AvatarSocial } from "./AvatarSocial";

export function AbaMidia({
  perfis,
  ativo,
  aoAbrir,
  aoInteragirComo,
}: {
  perfis: PerfilSocialApi[];
  ativo: string | null;
  aoAbrir: (p: PerfilSocialApi) => void;
  aoInteragirComo: (nome: string) => void;
}) {
  const vistos = new Set<string>();
  const midias = perfis.filter(ehPerfilDeMidia).filter((p) => {
    const k = p.artista.trim().toLowerCase();
    if (!k || vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
  return (
    <div data-aba-social="midia" className="px-4 pb-4">
      <p className="mb-3 break-words text-[13px] text-texto-secundario">Perfis de mídia compartilhados: qualquer jogador pode postar e interagir como eles.</p>
      {midias.length === 0 ? (
        <p className="py-10 text-center text-[14px] font-bold text-texto-secundario">Nenhum perfil de mídia disponível ainda.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3">
          {midias.map((p) => {
            const eu = ativo !== null && ativo.trim().toLowerCase() === p.artista.trim().toLowerCase();
            return (
              <li key={p.artista} data-midia-card="" className="flex min-w-0 flex-col items-center gap-2 rounded-[20px] bg-superficie-1 p-3 text-center">
                <button type="button" aria-label={`Abrir o perfil de ${p.artista}`} onClick={() => { haptic.selection(); aoAbrir(p); }} className={`flex min-h-11 w-full min-w-0 flex-col items-center gap-2 ${CLASSE_TOQUE}`}>
                  <AvatarSocial nome={p.artista} foto={p.avatar_url || p.avatar || p.foto} className="size-16" />
                  <span className="w-full min-w-0 break-words text-[13px] font-bold text-foreground">{p.artista}</span>
                </button>
                <button
                  type="button"
                  data-interagir-como=""
                  aria-pressed={eu}
                  onClick={() => {
                    haptic.selection();
                    aoInteragirComo(p.artista);
                    toast.success(`Agora você interage como ${p.artista}`);
                  }}
                  className={`flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full px-3 text-[13px] font-bold ${CLASSE_TOQUE} ${eu ? "bg-superficie-2 text-foreground" : "bg-foreground text-background"}`}
                >
                  {eu && <Check aria-hidden="true" className="size-4 shrink-0" />}
                  <span className="min-w-0 break-words">{eu ? "Interagindo" : "Interagir como"}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
