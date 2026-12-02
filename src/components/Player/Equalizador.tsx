/**
 * Equalizador "tocando" (protótipo `.eq`): 3 barras de 3 px verdes (--p-play
 * #10b981, verde = tocando) em 12 px de
 * altura, subindo e descendo fora de fase. Pausado ou com "reduzir movimento",
 * ficam paradas em 8 px.
 */
export function Equalizador({ tocando }: { tocando: boolean }) {
  return (
    <span aria-hidden="true" data-equalizador={tocando ? "tocando" : "parado"} className="mr-1.5 inline-flex h-3 items-end gap-0.5 align-[-1px]">
      {[0, -0.3, -0.6].map((atraso) => (
        <i
          key={atraso}
          className={`block w-[3px] rounded-[1px] bg-[#10b981] ${
            tocando ? "h-[3px] animate-[eq-beta_1s_ease-in-out_infinite] motion-reduce:h-2 motion-reduce:animate-none" : "h-2"
          }`}
          style={tocando ? { animationDelay: `${atraso}s` } : undefined}
        />
      ))}
    </span>
  );
}
