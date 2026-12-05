// Telas novas do Catálogo no Beta (fase 2+3). Por enquanto marcadores: cada Task seguinte troca o seu
// pela tela de verdade (Buscar, Biblioteca, Gênero, Álbum, Meus lançamentos).
export type TelaCatalogo = "buscar" | "biblioteca" | "genero" | "album" | "meus-lancamentos";

export default function CatalogoBeta({ tela, param }: { tela: TelaCatalogo; param?: string }) {
  return <main data-tela={`catalogo-${tela}`} data-param={param} className="min-h-[50vh]" />;
}
