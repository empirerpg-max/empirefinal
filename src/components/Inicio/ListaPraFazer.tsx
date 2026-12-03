import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { IconeProto } from "@/components/Casca/IconeProto";
import { haptic } from "@/lib/telegram";
import type { ItemPraFazer } from "@/lib/inicio/praFazer";

/**
 * "Pra fazer hoje" (protótipo `.group` + `.todo`): anel de 34 px com a cor do
 * item a 13% e o ícone nela, título 14 px 700 e apoio 11,67 px (o `small`
 * do navegador sobre os 14 px do protótipo), entrelinha 1,45 (os dois cortados com
 * "…"), e o `›`. Cada linha abre o destino do item.
 */
export function ListaPraFazer({ itens }: { itens: ItemPraFazer[] }) {
  return (
    <div className="mx-4 min-w-0 divide-y divide-linha overflow-hidden rounded-[18px] bg-superficie-1">
      {itens.map((it) => (
        <Link
          key={`${it.id}-${it.titulo}`}
          to={it.para.to as string}
          params={it.para.params as never}
          search={(it.para.search ?? {}) as never}
          onClick={() => haptic.selection()}
          className="flex w-full min-w-0 items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-superficie-2"
        >
          <span
            className="grid size-[34px] shrink-0 place-items-center rounded-full"
            style={{ background: `${it.cor}22`, color: it.cor }}
          >
            <IconeProto nome={it.icone} className="size-[17px]" />
          </span>
          <span className="min-w-0 flex-1">
            <b className="block truncate text-sm font-bold leading-[1.45]">{it.titulo}</b>
            <small className="block truncate text-[11.6667px] leading-[1.45] text-texto-secundario">{it.apoio}</small>
          </span>
          <IconeProto nome="chev" className="size-[18px] shrink-0 text-texto-secundario" />
        </Link>
      ))}
    </div>
  );
}

/** Esqueleto: `n` linhas no formato do "Pra fazer hoje". */
export function EsqueletoPraFazer({ n = 3 }: { n?: number }) {
  return (
    <div aria-hidden="true" className="mx-4 divide-y divide-linha overflow-hidden rounded-[18px] bg-superficie-1">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-3.5 py-3">
          <span className="size-[34px] shrink-0 animate-pulse rounded-full bg-superficie-2" />
          <span className="min-w-0 flex-1 space-y-1.5">
            <span className="block h-3.5 w-3/5 animate-pulse rounded bg-superficie-2" />
            <span className="block h-3 w-2/5 animate-pulse rounded bg-superficie-2" />
          </span>
        </div>
      ))}
    </div>
  );
}

/**
 * Linha do `.group` (protótipo `.row`): ícone quadrado de 30 px, título
 * 14 px 700, apoio 12,5 px, entrelinha 1,45 (medidos no protótipo) e `›`
 * (Para você e Premiações).
 */
export function Linha({
  icone,
  titulo,
  apoio,
  para,
}: {
  icone: ReactNode;
  titulo: string;
  apoio: string;
  para: { to: string; params?: Record<string, string>; search?: Record<string, string> };
}) {
  return (
    <Link
      to={para.to as string}
      params={para.params as never}
      search={(para.search ?? {}) as never}
      onClick={() => haptic.selection()}
      className="flex w-full min-w-0 items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-superficie-2"
    >
      {icone}
      <span className="min-w-0 flex-1">
        <b className="block truncate text-sm font-bold leading-[1.45]">{titulo}</b>
        <small className="block truncate text-[12.5px] leading-[1.45] text-texto-secundario">{apoio}</small>
      </span>
      <IconeProto nome="chev" className="size-[18px] shrink-0 text-texto-secundario" />
    </Link>
  );
}
