// Catálogo › Buscar do Beta (protótipo `catalogo()` › buscar): um campo e as fileiras Tudo · Músicas · Vídeos ·
// Álbuns · Artistas. "Tudo" sem texto é "Navegar por gênero"; com texto, a busca rápida de hoje (`/api/busca`,
// debounce 250 ms, 2 letras no mínimo). Cada tipo é a lista de hoje, num catálogo só.
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { Clapperboard, Disc3, Music, User } from "lucide-react";
import { api, driveImg, type GrupoResultadoBusca } from "@/lib/api";
import { degradeDe } from "@/components/Inicio/Prateleira";
import { generosDe } from "@/lib/catalogo/genero";
import { useMusicas } from "@/lib/catalogo/leituras";
import { validarTipoBusca, type TipoBusca } from "@/lib/catalogo/rotas";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { haptic } from "@/lib/telegram";
import { ListaAlbuns, ListaArtistas, ListaMusicas, ListaVideos } from "./ListasBuscar";
import { Aviso, CampoBusca, EsqueletoGrade, FileiraOpcoes } from "./pecas";

const PLACEHOLDER: Record<TipoBusca, string> = {
  tudo: "Buscar músicas, vídeos, álbuns, artistas…",
  musicas: "Buscar músicas ou artistas",
  videos: "Buscar vídeos ou artistas",
  albuns: "Buscar álbuns ou artistas",
  artistas: "Buscar artistas",
};
const INV_CAMPO: Partial<Record<TipoBusca, string>> = { musicas: "CA-musicas-2", videos: "CA-videos-2", albuns: "CA-albuns-1", artistas: "CA-artistas-3" };
const ROTULO_GRUPO = { musicas: "Músicas", videos: "Vídeos", albuns: "Álbuns", artistas: "Artistas" } as const;
const ICONE = { musicas: Music, videos: Clapperboard, albuns: Disc3, artistas: User } as const;
const POR_GRUPO = 4;

function BuscaGeral({ termo, aoVerTodos }: { termo: string; aoVerTodos: (t: TipoBusca) => void }) {
  const navigate = useNavigate();
  const [grupos, setGrupos] = useState<GrupoResultadoBusca[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [buscado, setBuscado] = useState("");
  const q = termo.trim();

  useEffect(() => {
    if (q.length < 2) {
      setGrupos([]);
      setCarregando(false);
      setBuscado("");
      return;
    }
    setCarregando(true);
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      api
        .buscar(q, { signal: ctrl.signal })
        .then((r) => {
          if (ctrl.signal.aborted) return;
          setGrupos(r.grupos);
          setBuscado(q);
          setCarregando(false);
        })
        .catch(() => {});
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  if (q.length < 2) return <Aviso>Digite pelo menos 2 letras.</Aviso>;
  if (carregando && !grupos.length) return <EsqueletoGrade n={4} colunas="grid-cols-1" />;
  if (!grupos.length || buscado !== q)
    return carregando ? <EsqueletoGrade n={4} colunas="grid-cols-1" /> : (
      <Aviso>
        Nada encontrado para “{q}”. Dica: confira a grafia ou busque só pelo nome do artista.
      </Aviso>
    );
  return (
    <div data-resultado="geral" className="space-y-5">
      {grupos.map((g) => {
        const Icone = ICONE[g.grupo];
        return (
          <section key={g.grupo} aria-label={ROTULO_GRUPO[g.grupo]}>
            <div className="mx-4 mb-2 flex min-w-0 items-baseline justify-between gap-2">
              <h3 className="min-w-0 text-[15px] font-extrabold">{ROTULO_GRUPO[g.grupo]}</h3>
              {g.total > POR_GRUPO && (
                <button
                  type="button"
                  onClick={() => aoVerTodos(g.grupo)}
                  className={`-my-3 inline-flex min-h-11 min-w-0 shrink-0 items-center px-2 text-[13px] font-bold text-destaque ${CLASSE_TOQUE}`}
                >
                  Ver todos ({g.total})
                </button>
              )}
            </div>
            <ul className="space-y-1 px-2">
              {g.itens.slice(0, POR_GRUPO).map((item) => (
                <li key={`${g.grupo}:${item.id}`}>
                  <button
                    type="button"
                    onClick={() => {
                      haptic.selection();
                      void navigate({ href: item.link } as never);
                    }}
                    className={`flex min-h-[56px] w-full min-w-0 items-center gap-3 rounded-2xl px-2 py-1.5 text-left hover:bg-superficie-1 ${CLASSE_TOQUE}`}
                  >
                    {item.capa ? (
                      <img src={driveImg(item.capa, 120)} alt="" loading="lazy" className={`size-11 shrink-0 object-cover ${g.grupo === "artistas" ? "rounded-full" : "rounded-lg"}`} />
                    ) : (
                      <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-superficie-2 text-texto-secundario">
                        <Icone aria-hidden="true" className="size-4" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <b className="block break-words text-sm font-bold leading-snug [overflow-wrap:anywhere]">{item.titulo}</b>
                      {item.subtitulo && <small className="block break-words text-[12.5px] text-texto-secundario [overflow-wrap:anywhere]">{item.subtitulo}</small>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function NavegarPorGenero() {
  const q = useMusicas();
  const generos = useMemo(() => generosDe(q.data?.catalogo ?? []), [q.data]);
  if (q.isPending) return <EsqueletoGrade n={6} />;
  if (generos.length === 0) return <Aviso>Nenhum gênero cadastrado ainda.</Aviso>;
  return (
    <section aria-label="Navegar por gênero">
      <h3 className="mx-4 mb-3 text-lg font-extrabold tracking-[-0.02em]">Navegar por gênero</h3>
      <div className="mx-4 grid grid-cols-2 gap-3">
        {generos.map((g) => (
          <Link
            key={g}
            to="/empire-play/genero/$genero"
            params={{ genero: g }}
            onClick={() => haptic.selection()}
            className={`flex min-h-[72px] min-w-0 items-end rounded-[14px] px-3 py-2.5 text-left text-texto-sobre-midia ${CLASSE_TOQUE}`}
            style={{ background: degradeDe(g) }}
          >
            <b className="min-w-0 break-words text-[15px] font-extrabold leading-tight">{g}</b>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default function BuscarCatalogo() {
  const navigate = useNavigate();
  const pesquisa = useSearch({ strict: false }) as { tipo?: unknown; q?: unknown; filter?: unknown };
  const tipo = validarTipoBusca(pesquisa.tipo);
  const filtro: "all" | "mine" = pesquisa.filter === "mine" ? "mine" : "all";
  const [texto, setTexto] = useState(() => (typeof pesquisa.q === "string" ? pesquisa.q : ""));
  // Chegando de "Ver tudo no Catálogo" da lupa (?q=) com a tela já montada: o texto acompanha a URL.
  const qUrl = typeof pesquisa.q === "string" ? pesquisa.q : null;
  const ultimoQ = useRef(qUrl);
  useEffect(() => {
    if (qUrl !== null && qUrl !== ultimoQ.current) setTexto(qUrl);
    ultimoQ.current = qUrl;
  }, [qUrl]);

  const ir = (t: TipoBusca, f: "all" | "mine" = "all") =>
    void navigate({
      to: "/empire-play/buscar",
      search: { tipo: t, ...(t === "artistas" && f === "mine" ? { filter: "mine" } : {}) } as never,
      replace: true,
    });

  return (
    <div className="min-w-0">
      <CampoBusca valor={texto} onMudar={setTexto} placeholder={PLACEHOLDER[tipo]} rotulo={PLACEHOLDER[tipo]} inv={INV_CAMPO[tipo]} />
      <FileiraOpcoes
        rotulo="O que buscar"
        grupo="buscar-tipo"
        selecionado={tipo}
        onEscolher={(id) => ir(id as TipoBusca)}
        className="mb-4"
        itens={[
          { id: "tudo", rotulo: "Tudo" },
          { id: "musicas", rotulo: "Músicas", inv: "CA-painel-4" },
          { id: "videos", rotulo: "Vídeos", inv: "CA-painel-5" },
          { id: "albuns", rotulo: "Álbuns", inv: "CA-painel-6" },
          { id: "artistas", rotulo: "Artistas", inv: "CA-painel-3" },
        ]}
      />
      {tipo === "tudo" && (texto.trim() ? <BuscaGeral termo={texto} aoVerTodos={(t) => ir(t)} /> : <NavegarPorGenero />)}
      {tipo === "musicas" && <ListaMusicas texto={texto} />}
      {tipo === "videos" && <ListaVideos texto={texto} />}
      {tipo === "albuns" && <ListaAlbuns texto={texto} />}
      {tipo === "artistas" && <ListaArtistas texto={texto} filtro={filtro} onFiltro={(f) => ir("artistas", f)} />}
    </div>
  );
}
