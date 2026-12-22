// Fase 8, entrega 4a: a tela "Lançar faixa de álbum" do Beta — destino do item "Faixa de álbum" do
// menu Criar da casca (`/empire-play/gestao?acao=faixa-album`). Na versão anterior a mesma URL
// continua abrindo o modal de hoje (`LancarFaixaAlbumModal.tsx`, que não pode ser editado).
// Ver `docs/superpowers/specs/2026-12-22-fase-8-faixa-album-4a-design.md`.
import { TituloTela } from "@/components/Catalogo/beta/pecas";
import { useFaixaAlbum } from "./useFaixaAlbum";

export function TelaFaixaAlbum({ artistaInicial }: { artistaInicial?: string }) {
  const e = useFaixaAlbum(artistaInicial);

  return (
    <div
      data-tela="faixa-album"
      data-conteudo-beta=""
      aria-busy={e.carregandoFaixas}
      className="mx-auto w-full min-w-0 max-w-[1100px] pb-24"
    >
      <TituloTela>Lançar faixa de álbum</TituloTela>
    </div>
  );
}
