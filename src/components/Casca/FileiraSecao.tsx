import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, type ReactNode } from "react";
import { motion } from "motion/react";
import { ScrollRow } from "@/components/ScrollRow";
import { useMovimento } from "@/hooks/useMovimento";
import { CLASSE_TOQUE, DURACAO } from "@/lib/movimento";
import { ALTURA_FILEIRA_PX, fileiraDaRota } from "@/lib/casca/abas";
import { itemSelecionado, itensDaFileira } from "@/lib/casca/fileiras";

/**
 * Classes da pílula de aba do Beta (protótipo `.chip`: 37 px visíveis, 13 px
 * 700, fundo `superficie-1`, texto claro; ativa = clara com texto escuro, U13).
 * O alvo de toque é a pílula inteira, de 44 px; o fundo visível (37 px) é o
 * `::before` (z-0) e o fundo claro da ativa é o `IndicadorPilula` (z-[1]),
 * que desliza de uma para a outra (spec 6.23) POR CIMA do fundo das outras
 * pílulas e por baixo de todos os rótulos (`RotuloPilula`, z-[2]).
 */
export function classePilula(ativa: boolean): string {
  return `relative inline-flex min-h-11 shrink-0 items-center whitespace-nowrap px-3.5 text-[13px] font-bold ${CLASSE_TOQUE} before:content-[''] before:absolute before:inset-x-0 before:inset-y-[3.5px] before:z-0 before:rounded-full before:bg-superficie-1 ${
    // Ativa: texto escuro só depois que o fundo claro chegou (data-indo some
    // no fim do deslize); antes, cinza, legível sobre o escuro e sobre o claro.
    ativa ? "text-background data-[indo]:text-texto-secundario" : "text-foreground"
  }`;
}

/**
 * Fundo da pílula ativa: um por fileira (`grupo`), desliza entre as pílulas
 * com a mola (`layoutId`). Fica DENTRO da pílula (o contrato do ScrollRow,
 * filhos diretos com `data-scroll-item`, não muda), em `z-[1]` sem isolar a
 * pílula: acima do fundo (`::before`, z-0) de todas as pílulas e abaixo dos
 * rótulos (`RotuloPilula`, `z-[2]`), então deslizando ele passa por cima do
 * fundo e por baixo do texto das outras pílulas.
 */
export function IndicadorPilula({ ativa, grupo }: { ativa: boolean; grupo: string }) {
  const { layout } = useMovimento();
  const ref = useRef<HTMLSpanElement>(null);
  // Marca a pílula (fora do React) enquanto o fundo desliza até ela. A mola
  // chega visualmente em ~DURACAO.folha, mas só "assenta" bem depois: o texto
  // escurece nesse tempo (ou no fim da animação, o que vier antes).
  const timer = useRef<number | undefined>(undefined);
  const marcar = (indo: boolean) => {
    const pai = ref.current?.parentElement;
    window.clearTimeout(timer.current);
    if (!pai) return;
    if (!indo) return pai.removeAttribute("data-indo");
    pai.setAttribute("data-indo", "");
    timer.current = window.setTimeout(() => pai.removeAttribute("data-indo"), DURACAO.folha * 1000);
  };
  useEffect(() => {
    const pai = ref.current?.parentElement;
    return () => {
      window.clearTimeout(timer.current);
      pai?.removeAttribute("data-indo");
    };
  }, [ativa]);
  if (!ativa) return null;
  return (
    <motion.span
      ref={ref}
      onLayoutAnimationStart={() => marcar(true)}
      onLayoutAnimationComplete={() => marcar(false)}
      layoutId={`pilula-${grupo}`}
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 inset-y-[3.5px] z-[1] rounded-full bg-foreground"
      transition={layout}
    />
  );
}

/** Rótulo da pílula, acima do indicador que desliza. */
export function RotuloPilula({ children }: { children: ReactNode }) {
  return <span className="relative z-[2]">{children}</span>;
}

/**
 * Fileira de seção do Beta: fica no slot 0 do #app-scroll (rola junto com o
 * conteúdo). Início em `/` (e `/?aba=premiacoes`), `/tv`, `/tours`, `/awards`; Social só em `/acervo` (o
 * `/social` tem a fileira própria). Sem fileira: devolve null.
 */
export function FileiraSecao() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const search = useRouterState({ select: (s) => s.location.search }) as Record<string, unknown>;
  const fileira = fileiraDaRota(pathname, search);
  if (!fileira) return null;
  const itens = itensDaFileira(fileira);
  const sel = itemSelecionado(fileira, pathname, search);
  return (
    // Protótipo: pílula visível a 18 px do topo e 18 px até o conteúdo.
    <div className="mx-auto w-full max-w-[1100px] px-4 pt-3.5" style={{ height: ALTURA_FILEIRA_PX }}>
      <ScrollRow rotulo={fileira === "inicio" ? "Início" : "Social"} selecionado={sel} className="-mx-4">
        {itens.map((it, i) => (
          <div
            key={it.id}
            data-scroll-item={it.id}
            className={`shrink-0 ${i === 0 ? "pl-4" : ""} ${i === itens.length - 1 ? "pr-4" : "pr-2"}`}
          >
            <Link
              to={it.para as string}
              search={(it.busca ?? {}) as never}
              aria-current={it.id === sel ? "page" : undefined}
              className={classePilula(it.id === sel)}
            >
              <IndicadorPilula ativa={it.id === sel} grupo={fileira} />
              <RotuloPilula>{it.rotulo}</RotuloPilula>
            </Link>
          </div>
        ))}
      </ScrollRow>
    </div>
  );
}
