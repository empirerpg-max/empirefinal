// Telas do Catálogo no Beta (fase 2+3): Início · Buscar · Biblioteca (pílulas no alto), a página de gênero e,
// por enquanto como marcador, Álbum (Meus lançamentos tem a rota e a tela próprias, Task 18).
import { Suspense, lazy } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useEmpirePlayer } from "@/components/EmpirePlay/PlayerContext";
import { useAbaWrapped } from "@/hooks/useAbaWrapped";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import { FileiraOpcoes, Quadro, TituloTela } from "./pecas";
import { EsqueletoTela } from "@/components/Casca/EsqueletoTela";

export type TelaCatalogo = "inicio" | "buscar" | "biblioteca" | "genero" | "album";

const InicioCatalogo = lazy(() => import("./InicioCatalogo"));
const BuscarCatalogo = lazy(() => import("./BuscarCatalogo"));
const BibliotecaCatalogo = lazy(() => import("./BibliotecaCatalogo"));
const PaginaGenero = lazy(() => import("./PaginaGenero"));

const SEGMENTOS = [
  { id: "inicio", rotulo: "Início", inv: "CA-painel-2", para: "/empire-play" },
  { id: "buscar", rotulo: "Buscar", inv: undefined, para: "/empire-play/buscar" },
  { id: "biblioteca", rotulo: "Biblioteca", inv: "CA-painel-7", para: "/empire-play/biblioteca" },
  { id: "wrapped", rotulo: "Wrapped", inv: undefined, para: "/empire-play/wrapped" },
] as const;

function Miolo({ tela, param }: { tela: TelaCatalogo; param?: string }) {
  switch (tela) {
    case "inicio": return <InicioCatalogo />;
    case "buscar": return <BuscarCatalogo />;
    case "biblioteca": return <BibliotecaCatalogo />;
    case "genero": return <PaginaGenero genero={param ?? ""} />;
    default: return null;
  }
}

export default function CatalogoBeta({ tela, param }: { tela: TelaCatalogo; param?: string }) {
  const navigate = useNavigate();
  const comWrapped = useAbaWrapped();
  // O player de vídeo de hoje não tem entrada no histórico; nas telas do Beta ele é uma camada: voltar fecha só o vídeo.
  const { currentVideo, closeVideo } = useEmpirePlayer();
  useHistoryOverlay(!!currentVideo, closeVideo);
  const comSegmento = tela === "inicio" || tela === "buscar" || tela === "biblioteca";
  if (!comSegmento && tela !== "genero") return <main data-tela={`catalogo-${tela}`} data-param={param} className="min-h-[50vh]" />;
  return (
    <Quadro tela={`catalogo-${tela}`}>
      {comSegmento && (
        <>
          <TituloTela>Catálogo</TituloTela>
          <FileiraOpcoes
            rotulo="Telas do Catálogo"
            grupo="catalogo-segmento"
            selecionado={tela}
            onEscolher={(id) => {
              const s = SEGMENTOS.find((x) => x.id === id)!;
              void navigate({ to: s.para, search: (id === "buscar" ? { tipo: "tudo" } : {}) as never });
            }}
            className="mb-4"
            itens={SEGMENTOS.filter((s) => s.id !== "wrapped" || comWrapped).map((s) => ({ id: s.id, rotulo: s.rotulo, inv: s.inv }))}
          />
        </>
      )}
      <Suspense fallback={<EsqueletoTela forma="grade" abas={false} raiz="div" />}>
        <Miolo tela={tela} param={param} />
      </Suspense>
    </Quadro>
  );
}
