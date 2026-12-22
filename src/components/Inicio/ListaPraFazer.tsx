import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { IconeProto } from "@/components/Casca/IconeProto";
import { haptic } from "@/lib/telegram";
import type { ItemPraFazer } from "@/lib/inicio/praFazer";

/**
 * Tinta do ícone por cor do item. O anel é a MESMA cor a 13% (`${cor}22`), então tinta e fundo dela
 * andam juntos: no escuro o tingido fica escuro e a cor viva contrasta; no claro o tingido fica
 * quase tão claro quanto a cor, e o ícone some — medido em 17/12 na auditoria de não-texto:
 * âmbar 1,73:1, esmeralda 1,99:1, céu 2,16:1, violeta 2,54:1, rosa 2,66:1, com 3:1 de mínimo.
 * O token resolve para o hex de HOJE no escuro (que não muda) e para o 800 da mesma família no
 * claro. A chave é minúscula porque a cor do item vem escrita à mão (ex.: `#957AF8`).
 * `scripts/tinta-pra-fazer.test.ts` reprova se nascer item com cor que não está aqui.
 */
export const TINTA_PRA_FAZER: Record<string, string> = {
  "#f59e0b": "var(--tinta-pf-ambar)",
  "#10b981": "var(--tinta-pf-esmeralda)",
  "#0ea5e9": "var(--tinta-pf-ceu)",
  "#957af8": "var(--tinta-pf-violeta)",
  "#ec4899": "var(--tinta-pf-rosa)",
  "#e11d48": "var(--tinta-pf-rubi)",
};

/** A tinta do ícone; cor sem token cai na própria cor, como era antes (nunca fica sem ícone). */
export const tintaDe = (cor: string): string => TINTA_PRA_FAZER[cor.toLowerCase()] ?? cor;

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
            style={{ background: `${it.cor}22`, color: tintaDe(it.cor) }}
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
  acao,
}: {
  icone: ReactNode;
  titulo: string;
  apoio: string;
  /** Botão à direita (ex.: sininho "Lembrar", Task 14): a linha vira "ícone + texto" que abre o destino e a ação ao lado, sem o `›` (protótipo, Próximos eventos). */
  acao?: ReactNode;
  para: { to: string; params?: Record<string, string>; search?: Record<string, string> };
}) {
  if (acao) {
    // O botão de 44 px tem o círculo de 36 no meio: `pr-2` + `mr-2.5` deixam o círculo a
    // 12 px do texto e a 14 px da borda, como o `.row` do protótipo.
    return (
      <div className="flex w-full min-w-0 items-center transition-colors hover:bg-superficie-2">
        <Link
          to={para.to as string}
          params={para.params as never}
          search={(para.search ?? {}) as never}
          onClick={() => haptic.selection()}
          className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-3.5 pr-2 text-left"
        >
          {icone}
          <span className="min-w-0 flex-1">
            <b className="block truncate text-sm font-bold leading-[1.45]">{titulo}</b>
            <small className="block truncate text-[12.5px] leading-[1.45] text-texto-secundario">{apoio}</small>
          </span>
        </Link>
        <span className="mr-2.5 shrink-0">{acao}</span>
      </div>
    );
  }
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
