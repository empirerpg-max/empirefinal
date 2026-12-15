import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight, Library, Plus } from "lucide-react";
import { LoadErrorState } from "@/components/LoadErrorState";
import { haptic, type TgUser } from "@/lib/telegram";
import { api, driveImg, fmtMoney, type Artist } from "@/lib/api";
import { Grupo } from "./Grupo";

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

  // Numa função só, porque o estado de erro precisa de um "Tentar novamente" que
  // refaça a leitura (unslop, 15/12: já gravava `status: "error"` mas nenhum dos
  // dois ramos o desenhava, e a falha aparecia para o jogador como "você não tem
  // artista nenhum" — nas duas versões).
  const carregar = useCallback(() => {
    if (!user || user.id === "guest") {
      setMyArtists({ status: "ok", data: [] });
      return;
    }
    setMyArtists({ status: "loading" });
    api
      // `lancarErro`: sem ele a api devolve lista vazia quando o endpoint falha
      // (`.catch(() => null)` lá dentro), e então o `.catch` daqui nunca corre — era por isso que
      // a falha chegava à tela como "você não tem artista nenhum". O parâmetro já existia para isto.
      .meusArtistas(user.id, undefined, { lancarErro: true })
      .then((d) => setMyArtists({ status: "ok", data: d }))
      .catch(() => setMyArtists({ status: "error" }));
  }, [user]);
  useEffect(carregar, [carregar]);

  const openLinkModal = () => {
    haptic.light();
    (window as any).setShowLinkModal?.(true);
  };

  if (variante === "beta") {
    // Protótipo: prateleira de fotos redondas (96 px) com nome e eCoin, e
    // "Adicionar" no fim; "Gerenciar" ao lado do título. Os dois abrem o
    // mesmo modal de vincular/criar artista.
    const tile = "flex w-24 shrink-0 snap-start flex-col items-center gap-1.5 text-center";
    return (
      <Grupo
        titulo="Meus artistas"
        ordem={1}
        semCaixa
        acao={
          <button
            type="button"
            onClick={openLinkModal}
            className="-my-3 -mr-2 shrink-0 min-h-11 px-2 text-[13px] font-bold text-destaque"
          >
            Gerenciar
          </button>
        }
      >
        {myArtists.status === "error" ? (
          <LoadErrorState compacto onRetry={carregar} />
        ) : (
        <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 snap-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {myArtists.status === "loading"
            ? [0, 1].map((k) => (
                <div key={k} className={tile} aria-hidden="true">
                  <span className="size-24 animate-pulse rounded-full bg-superficie-1" />
                </div>
              ))
            : myArtists.status === "ok" &&
              myArtists.data.map((a) => (
                <Link
                  key={a.nome}
                  to="/artistas/$nome"
                  params={{ nome: a.nome }}
                  onClick={() => haptic.selection()}
                  className={`${tile} min-w-0`}
                >
                  <img
                    src={driveImg(a.foto, 200)}
                    className="size-24 shrink-0 rounded-full object-cover"
                    alt=""
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = FOTO_RESERVA;
                    }}
                  />
                  <span className="w-full min-w-0">
                    <span className="block truncate text-[13px] font-bold">{a.nome}</span>
                    {a.fortuna_total !== null && (
                      <span className="block truncate text-xs text-texto-secundario">
                        {fmtMoney(a.fortuna_total)}
                      </span>
                    )}
                  </span>
                </Link>
              ))}
          <button type="button" onClick={openLinkModal} className={tile}>
            <span className="grid size-24 shrink-0 place-items-center rounded-full bg-superficie-2 text-texto-secundario">
              <Plus className="size-7" aria-hidden="true" />
            </span>
            <span className="block w-full truncate text-[13px] font-bold">Adicionar</span>
          </button>
        </div>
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
            <div key={i} className="h-16 rounded-2xl bg-superficie-1 animate-pulse" />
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
              className="flex items-center gap-3 p-3 rounded-2xl bg-superficie-1 border border-linha hover:bg-white/[0.08] transition-all"
            >
              <div className="size-12 rounded-xl bg-secondary overflow-hidden flex-shrink-0 border border-linha">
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
      ) : myArtists.status === "error" ? (
        <LoadErrorState onRetry={carregar} />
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
