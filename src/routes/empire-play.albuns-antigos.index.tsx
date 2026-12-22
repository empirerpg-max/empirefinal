import { comDesvio } from "@/components/Catalogo/DesvioCatalogo";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronLeft, Disc3 } from "lucide-react";
import { api } from "@/lib/api";
import { SmartImg } from "@/components/SmartImg";

export const Route = createFileRoute("/empire-play/albuns-antigos/")({
  component: comDesvio(AlbunsAntigosPage),
});

function AlbunsAntigosPage() {
  const [albuns, setAlbuns] = useState<
    Awaited<ReturnType<typeof api.listarAlbunsAntigos>> | null
  >(null);
  // Sem o .catch, uma falha na chamada deixava `albuns` null pra sempre —
  // o skeleton de carregamento ficava girando indefinidamente em vez de
  // cair pra um estado vazio/erro.
  const [erro, setErro] = useState(false);

  useEffect(() => {
    api
      .listarAlbunsAntigos()
      .then(setAlbuns)
      .catch(() => setErro(true));
  }, []);

  return (
    <div>
      <Link to="/empire-play/albuns" className="inline-flex items-center gap-1 text-texto-secundario-4 mb-4">
        <ChevronLeft className="size-4" /> Voltar
      </Link>

      <header className="mb-6 flex items-center gap-3">
        <Disc3 className="size-7 text-texto-esmeralda-500" />
        <div>
          <p className="text-[10px] uppercase tracking-widest text-texto-secundario-2 font-black">Catálogo</p>
          <h1 className="text-xl font-black text-texto-principal">Álbuns legados</h1>
        </div>
      </header>

      {erro ? (
        <div className="text-center py-12 text-texto-secundario-2 text-xs italic">
          Falha ao carregar os álbuns legados. Tente novamente em instantes.
        </div>
      ) : albuns === null ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="aspect-square rounded-2xl bg-fundo-neutro-900-60 animate-pulse border border-linha-2" />
          ))}
        </div>
      ) : albuns.length === 0 ? (
        <div className="text-center py-12 text-texto-secundario-2 text-xs italic">
          Nenhum álbum antigo cadastrado ainda.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {albuns.map((a) => (
            <Link
              key={a.id}
              to="/empire-play/albuns-antigos/$id"
              params={{ id: a.id }}
              className="group"
            >
              <div className="aspect-square rounded-2xl bg-fundo-neutro-900 overflow-hidden border border-linha group-hover:border-linha-esmeralda-500-40 transition-colors">
                {a.capa_url ? (
                  <SmartImg
                    src={a.capa_url}
                    size={300}
                    alt=""
                    className="w-full h-full object-cover"
                    fallback={
                      <div className="w-full h-full grid place-items-center text-texto-neutro-700">
                        <Disc3 className="size-8" />
                      </div>
                    }
                  />
                ) : (
                  <div className="w-full h-full grid place-items-center text-texto-neutro-700">
                    <Disc3 className="size-8" />
                  </div>
                )}
              </div>
              <p className="mt-2 text-sm font-bold text-texto-principal truncate group-hover:text-texto-esmeralda-400">{a.titulo}</p>
              <p className="text-xs text-texto-secundario-2 truncate">
                {a.artista} • {a.totalFaixas} faixas
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
