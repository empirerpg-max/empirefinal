import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight, Library, Settings2 } from "lucide-react";
import { haptic, type TgUser } from "@/lib/telegram";
import { api, driveImg, fmtMoney, type Artist } from "@/lib/api";
import { Grupo, LinhaImperio } from "./Grupo";

type LoadState<T> = { status: "loading" } | { status: "error" } | { status: "ok"; data: T };

const FOTO_RESERVA =
  "https://images.unsplash.com/photo-1514525253361-bee8718a300c?w=400&h=400&fit=crop";

/**
 * "Meus Artistas" do /perfil: lista com fortuna + "Gerenciar" (abre o
 * GlobalLinkModal da raiz). `variante="beta"` mostra o mesmo conteúdo como
 * grupo do Meu Império.
 */
export function MeusArtistas({
  user,
  variante = "anterior",
}: {
  user: TgUser | null;
  variante?: "anterior" | "beta";
}) {
  const [myArtists, setMyArtists] = useState<LoadState<Artist[]>>({ status: "loading" });

  useEffect(() => {
    if (!user || user.id === "guest") {
      setMyArtists({ status: "ok", data: [] });
      return;
    }
    api
      .meusArtistas(user.id)
      .then((d) => setMyArtists({ status: "ok", data: d }))
      .catch(() => setMyArtists({ status: "error" }));
  }, [user]);

  const openLinkModal = () => {
    haptic.light();
    (window as any).setShowLinkModal?.(true);
  };

  if (variante === "beta") {
    return (
      <Grupo titulo="Meus artistas" ordem={1}>
        {myArtists.status === "loading" ? (
          <div className="h-[52px] animate-pulse" />
        ) : myArtists.status === "ok" && myArtists.data.length > 0 ? (
          myArtists.data.map((a) => (
            <Link
              key={a.nome}
              to="/artistas/$nome"
              params={{ nome: a.nome }}
              onClick={() => haptic.selection()}
              className="w-full min-w-0 min-h-[60px] flex items-center gap-3 px-4 py-2 transition-colors hover:bg-superficie-1"
            >
              <img
                src={driveImg(a.foto, 100)}
                className="size-10 shrink-0 rounded-xl object-cover border border-linha"
                alt=""
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = FOTO_RESERVA;
                }}
              />
              <span className="flex-1 min-w-0">
                <span className="block truncate text-sm font-semibold">{a.nome}</span>
                {a.fortuna_total !== null && (
                  <span className="block truncate text-xs text-texto-secundario">
                    {fmtMoney(a.fortuna_total)}
                  </span>
                )}
              </span>
              <ChevronRight className="size-4 shrink-0 text-texto-secundario" aria-hidden="true" />
            </Link>
          ))
        ) : (
          <LinhaImperio
            icone={Library}
            rotulo="Vincule seu primeiro artista"
            onClick={openLinkModal}
            destaque
          />
        )}
        {/* Sem artista, a linha "Vincule seu primeiro artista" já abre o mesmo modal. */}
        {myArtists.status === "ok" && myArtists.data.length > 0 && (
          <LinhaImperio icone={Settings2} rotulo="Gerenciar artistas" onClick={openLinkModal} />
        )}
      </Grupo>
    );
  }

  return (
    <section className="mb-8">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-xs font-black uppercase tracking-[0.2em]">Meus Artistas</h2>
        <button
          onClick={openLinkModal}
          className="text-[11px] font-bold uppercase text-primary tracking-wider hover:underline"
        >
          Gerenciar
        </button>
      </div>

      {myArtists.status === "loading" ? (
        <div className="space-y-2">
          {[1, 2].map((i) => (
            <div key={i} className="h-16 rounded-2xl bg-white/5 animate-pulse" />
          ))}
        </div>
      ) : myArtists.status === "ok" && myArtists.data.length > 0 ? (
        <div className="space-y-2">
          {myArtists.data.map((a) => (
            <Link
              key={a.nome}
              to="/artistas/$nome"
              params={{ nome: a.nome }}
              onClick={() => haptic.selection()}
              className="flex items-center gap-3 p-3 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/[0.08] transition-all"
            >
              <div className="size-12 rounded-xl bg-secondary overflow-hidden flex-shrink-0 border border-white/10">
                <img
                  src={driveImg(a.foto, 100)}
                  className="w-full h-full object-cover"
                  alt={a.nome}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = FOTO_RESERVA;
                  }}
                />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-black uppercase truncate">{a.nome}</p>
                {a.fortuna_total !== null && (
                  <p className="text-[11px] font-bold text-primary/80">
                    {fmtMoney(a.fortuna_total)}
                  </p>
                )}
              </div>
              <ChevronRight className="size-4 text-muted-foreground" />
            </Link>
          ))}
        </div>
      ) : (
        <button
          onClick={openLinkModal}
          className="w-full p-6 rounded-2xl bg-card/50 border-2 border-dashed border-primary/20 flex flex-col items-center text-center hover:bg-primary/5 transition-all"
        >
          <Library className="size-8 text-primary mb-2" />
          <p className="text-sm font-black uppercase">Vincule seu primeiro artista</p>
        </button>
      )}
    </section>
  );
}
