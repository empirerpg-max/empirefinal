// Legenda do cartão `alta` (fase 4b, Task 3): quatro linhas com CORTE LIMPO (`max-height` + `overflow: hidden`, nunca
// reticência) e o botão "mais". Quem decide se o "mais" aparece é a medição DEPOIS de pintar (`ResizeObserver` +
// `scrollHeight > clientHeight + 1`), nunca a contagem de caracteres: a mesma legenda cabe a 1300 px e não a 320 px.
// Aberta, a legenda sai de cima da foto e vai inteira para `destinoAberto` (o chão sólido do cartão), com o "menos".
// Abrir e fechar não move o topo do cartão: guardamos o topo da âncora e corrigimos o `#app-scroll` no mesmo quadro.
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { renderRichText } from "@/lib/richText";
import { CLASSE_TOQUE } from "@/lib/movimento";

export function LegendaExpansivel({
  texto,
  hashtags,
  linhas = 4,
  sobreMidia = false,
  ancora,
  destinoAberto,
}: {
  texto: string;
  hashtags?: string;
  linhas?: number;
  /** true = texto claro sobre a foto (cores dos tokens da fusão). */
  sobreMidia?: boolean;
  /** Topo do cartão, para a rolagem não pular ao abrir/fechar. */
  ancora?: () => HTMLElement | null;
  /** Onde a legenda inteira aparece quando aberta (chão sólido). Sem destino, abre no próprio lugar. */
  destinoAberto?: HTMLElement | null;
}) {
  const [aberto, setAberto] = useState(false);
  const [transborda, setTransborda] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const conteudo = useRef<HTMLParagraphElement>(null);
  const topoAntes = useRef<number | null>(null);

  // Medição depois de pintar, refeita quando a largura (ou o texto) muda. Só vale fechada: aberta, a caixa nem existe.
  useLayoutEffect(() => {
    const c = caixa.current;
    if (aberto || !c) return;
    const medir = () => setTransborda(c.scrollHeight > c.clientHeight + 1);
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(c);
    if (conteudo.current) ro.observe(conteudo.current);
    return () => ro.disconnect();
  }, [aberto, texto, linhas]);

  // Depois de trocar o estado, devolve o topo do cartão ao lugar onde estava.
  useLayoutEffect(() => {
    const antes = topoAntes.current;
    if (antes === null) return;
    const corrige = () => {
      const el = ancora?.();
      const rola = document.getElementById("app-scroll");
      if (el && rola) rola.scrollTop += el.getBoundingClientRect().top - antes;
    };
    corrige();
    const q = requestAnimationFrame(() => {
      corrige();
      topoAntes.current = null;
    });
    return () => cancelAnimationFrame(q);
  }, [aberto, ancora]);

  const alternar = () => {
    topoAntes.current = ancora?.()?.getBoundingClientRect().top ?? null;
    setAberto((v) => !v);
  };

  const botao = (rotulo: string, aoSobre: boolean) => (
    <button
      type="button"
      data-ver-mais=""
      aria-expanded={aberto}
      onClick={(e) => {
        e.stopPropagation();
        alternar();
      }}
      className={`flex min-h-11 min-w-11 items-center text-left text-[12.5px] font-extrabold ${CLASSE_TOQUE} ${aoSobre ? "text-texto-sobre-midia" : "text-destaque"}`}
    >
      {rotulo}
    </button>
  );

  const cheia = (
    <div data-legenda-cheia="" className="min-w-0">
      <p className="whitespace-pre-wrap break-words text-[13.5px] leading-[1.5] text-foreground">{renderRichText(texto, { hashtags: true })}</p>
      {hashtags && <p className="mt-2 break-words text-[12px] font-bold text-alta">{hashtags}</p>}
      {botao("menos", false)}
    </div>
  );

  if (aberto) return destinoAberto ? createPortal(cheia, destinoAberto) : cheia;

  return (
    <div className="min-w-0">
      <div ref={caixa} data-legenda="" style={{ maxHeight: `${linhas * 1.5}em`, lineHeight: 1.5 }} className={`overflow-hidden text-[13px] ${sobreMidia ? "text-texto-sobre-midia" : "text-foreground"}`}>
        <p ref={conteudo} className="whitespace-pre-wrap break-words">
          {renderRichText(texto, { hashtags: true })}
        </p>
      </div>
      {transborda && botao("mais", sobreMidia)}
    </div>
  );
}
