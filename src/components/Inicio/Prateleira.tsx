import { Children, createContext, useContext, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ScrollRow } from "@/components/ScrollRow";
import { SmartImg } from "@/components/SmartImg";
import { haptic } from "@/lib/telegram";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { degradeDe } from "@/lib/inicio/degrades";

// Largura do cartão e da capa (protótipo `.tile`): 140 px no celular, 170 no
// tablet, 190 no computador; largo 230×130 (300×170 no computador). Os
// limites são os da casca (tamanhoCasca: tablet ≥ 700, computador ≥ 1000),
// pela largura da janela, que é a da casca.
const LARGURA = {
  normal: "w-[140px] min-[700px]:w-[170px] min-[1000px]:w-[190px]",
  largo: "w-[230px] min-[1000px]:w-[300px]",
};
const CAPA = {
  normal: "size-[140px] min-[700px]:size-[170px] min-[1000px]:size-[190px]",
  largo: "h-[130px] w-[230px] min-[1000px]:h-[170px] min-[1000px]:w-[300px]",
};

const Largo = createContext(false);

/**
 * Prateleira do Para você (protótipo `.shelf`): fileira que rola na
 * horizontal com 12 px entre os cartões e 16 px nas pontas, sem barra, com
 * snap; setas (ScrollRow) só no tablet e no computador. `largo`: cartões
 * largos (230×130). Cada filho vira um item da fileira.
 */
export function Prateleira({ children, largo = false, rotulo }: { children: ReactNode; largo?: boolean; rotulo: string }) {
  const itens = Children.toArray(children);
  return (
    <Largo.Provider value={largo}>
      <ScrollRow rotulo={rotulo} setas="largo">
        {itens.map((c, i) => (
          <div
            key={i}
            data-scroll-item={String(i)}
            className={`shrink-0 pb-1 ${i === 0 ? "pl-4" : ""} ${i === itens.length - 1 ? "pr-4" : "pr-3"}`}
          >
            {c}
          </div>
        ))}
      </ScrollRow>
    </Largo.Provider>
  );
}

// Degradês das capas de reserva: em src/lib/inicio/degrades.ts (o pôster de Award também usa).
export { degradeDe } from "@/lib/inicio/degrades";

/** Capa de reserva: degradê + o rótulo em branco no canto de baixo (protótipo `.cv`). */
export function CapaReserva({ chave, rotulo }: { chave: string; rotulo?: string }) {
  return (
    <span
      className="grid size-full items-end justify-items-start p-2.5 text-[15px] font-bold uppercase leading-[0.95] tracking-[-0.03em] text-texto-sobre-midia [text-shadow:0_1px_8px_rgba(0,0,0,.35)]"
      style={{ background: degradeDe(chave) }}
    >
      {rotulo && <span className="line-clamp-3 w-full break-words text-left">{rotulo}</span>}
    </span>
  );
}

type Destino = { to: string; params?: Record<string, string>; search?: Record<string, unknown> };

/**
 * Cartão da prateleira (protótipo `.tile`): capa, nome 13 px 700 em até 2
 * linhas, apoio 12 px. `to` vira link; `onClick`, botão.
 */
export function Cartao({
  capa,
  rotuloCapa,
  titulo,
  apoio,
  para,
  onClick,
}: {
  capa?: string | null;
  /** Texto da capa de reserva (sem imagem). */
  rotuloCapa?: string;
  titulo: string;
  apoio?: string;
  para?: Destino;
  onClick?: () => void;
}) {
  const largo = useContext(Largo);
  const tam = largo ? "largo" : "normal";
  const conteudo = (
    <>
      <span className={`block overflow-hidden rounded-[18px] bg-superficie-1 ${CAPA[tam]}`}>
        <SmartImg
          src={capa || null}
          size={largo ? 600 : 400}
          wide={largo}
          alt=""
          className="size-full object-cover"
          fallback={<CapaReserva chave={titulo} rotulo={rotuloCapa} />}
        />
      </span>
      <b className="mt-[7px] line-clamp-2 break-words text-[13px] font-bold">{titulo}</b>
      {apoio && <small className="block truncate text-xs text-texto-secundario">{apoio}</small>}
    </>
  );
  const classe = `block min-w-0 text-left ${LARGURA[tam]} ${CLASSE_TOQUE}`;
  if (para) {
    return (
      <Link
        to={para.to as string}
        params={para.params as never}
        search={para.search as never}
        onClick={() => haptic.selection()}
        className={classe}
      >
        {conteudo}
      </Link>
    );
  }
  return (
    <button
      type="button"
      onClick={() => {
        haptic.selection();
        onClick?.();
      }}
      className={classe}
    >
      {conteudo}
    </button>
  );
}

/** Esqueleto da prateleira: `n` cartões no formato (capa + 2 linhas). */
export function EsqueletoPrateleira({ n = 3, largo = false }: { n?: number; largo?: boolean }) {
  const tam = largo ? "largo" : "normal";
  return (
    <div aria-hidden="true" className="flex gap-3 overflow-hidden px-4 pb-1">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className={`shrink-0 ${LARGURA[tam]}`}>
          <div className={`animate-pulse rounded-[18px] bg-superficie-1 ${CAPA[tam]}`} />
          <div className="mt-2 h-3 w-4/5 animate-pulse rounded bg-superficie-1" />
          <div className="mt-1.5 h-2.5 w-1/2 animate-pulse rounded bg-superficie-1" />
        </div>
      ))}
    </div>
  );
}

/** Frase de vazio de uma seção (16 px das bordas, texto secundário). */
export function Vazio({ children }: { children: ReactNode }) {
  return <p className="mx-4 text-[13px] text-texto-secundario">{children}</p>;
}
