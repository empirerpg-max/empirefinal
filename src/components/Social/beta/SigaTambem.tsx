// "Siga também" (Task 13; spec 5.6.2): outros perfis na MESMA rede, mais seguidores primeiro (como hoje), numa fileira que rola.
import { ScrollRow } from "@/components/ScrollRow";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { formatarSeguidores } from "@/lib/social/seguidores";
import { ehPerfilDeMidia, type PerfilSocialApi } from "@/lib/social/perfil";
import { AvatarSocial } from "./AvatarSocial";

export function sugestoesSigaTambem(perfis: PerfilSocialApi[], rede: string, artista: string, max = 6): PerfilSocialApi[] {
  return perfis
    .filter((p) => p.rede.toLowerCase() === rede.toLowerCase() && p.artista.toLowerCase() !== artista.toLowerCase())
    .sort((a, b) => (b.seguidores || 0) - (a.seguidores || 0))
    .slice(0, max);
}

export function SigaTambem({
  sugestoes, aoAbrir, oferece, segue, emAndamento, aoSeguir,
}: {
  sugestoes: PerfilSocialApi[];
  aoAbrir: (p: PerfilSocialApi) => void;
  oferece: (p: PerfilSocialApi) => boolean;
  segue: (p: PerfilSocialApi) => boolean;
  emAndamento: string | null;
  aoSeguir: (p: PerfilSocialApi) => void;
}) {
  if (sugestoes.length === 0) return null;
  return (
    <section data-siga-tambem="" className="mt-5">
      <h2 className="mx-4 mb-2 text-[17px] font-bold text-foreground">Siga também</h2>
      <ScrollRow rotulo="Siga também">
        {sugestoes.map((s, i) => (
          <div key={`${s.artista}|${s.rede}`} data-scroll-item={`${s.artista}|${s.rede}`} className={`w-[132px] shrink-0 pr-2 ${i === 0 ? "pl-4" : ""} ${i === sugestoes.length - 1 ? "pr-4" : ""}`}>
            <div className="flex flex-col items-center gap-1 rounded-[20px] bg-superficie-1 p-3 text-center">
              <button type="button" aria-label={`Abrir o perfil de ${s.artista}`} onClick={() => aoAbrir(s)} className={`flex min-h-11 w-full min-w-0 flex-col items-center gap-1 ${CLASSE_TOQUE}`}>
                <AvatarSocial nome={s.artista} foto={s.avatar_url || s.avatar || s.foto} className="size-16" />
                <span className="flex w-full min-w-0 items-center justify-center gap-1 text-[13px] font-bold text-foreground">
                  <span className="min-w-0 break-words">{s.artista}</span>
                  <VerifiedBadge className="size-3.5 shrink-0" />
                </span>
                <span data-seguidores="" className="text-[12px] text-texto-secundario">{formatarSeguidores(s.seguidores || 0)} seguidores</span>
              </button>
              {oferece(s) && !ehPerfilDeMidia(s) && (
                <button
                  type="button"
                  data-seguir=""
                  aria-pressed={segue(s)}
                  disabled={emAndamento === `${s.artista}|${s.rede}`}
                  onClick={() => aoSeguir(s)}
                  className={`mt-1 min-h-11 w-full rounded-full px-3 text-[13px] font-bold disabled:opacity-60 ${CLASSE_TOQUE} ${segue(s) ? "bg-superficie-2 text-foreground" : "bg-foreground text-background"}`}
                >
                  {segue(s) ? "Seguindo" : "Seguir"}
                </button>
              )}
            </div>
          </div>
        ))}
      </ScrollRow>
    </section>
  );
}
