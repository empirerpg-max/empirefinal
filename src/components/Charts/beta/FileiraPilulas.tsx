import { ScrollRow } from "@/components/ScrollRow";
import { IndicadorPilula, RotuloPilula, classePilula } from "@/components/Casca/FileiraSecao";

/**
 * Fileira de pílulas do Charts (protótipo `chips`): `ScrollRow` + o visual das abas do Beta. `invPrimeira` põe um
 * `data-inv` na 1ª pílula (o inventário clica nela para avançar). Texto inteiro, a fileira é que rola.
 */
export function FileiraPilulas({
  rotulo,
  grupo,
  itens,
  selecionado,
  onEscolher,
  invPrimeira,
}: {
  rotulo: string;
  grupo: string;
  itens: { id: string; rotulo: string }[];
  selecionado?: string;
  onEscolher: (id: string) => void;
  invPrimeira?: string;
}) {
  return (
    <ScrollRow rotulo={rotulo} selecionado={selecionado}>
      {itens.map((it, i) => (
        <div key={it.id} data-scroll-item={it.id} className={`shrink-0 ${i === 0 ? "pl-4" : ""} ${i === itens.length - 1 ? "pr-4" : "pr-2"}`}>
          <button
            type="button"
            aria-pressed={it.id === selecionado}
            onClick={() => onEscolher(it.id)}
            data-inv={i === 0 ? invPrimeira : undefined}
            className={classePilula(it.id === selecionado)}
          >
            <IndicadorPilula ativa={it.id === selecionado} grupo={grupo} />
            <RotuloPilula>{it.rotulo}</RotuloPilula>
          </button>
        </div>
      ))}
    </ScrollRow>
  );
}
