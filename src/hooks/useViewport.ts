import { useEffect, useRef, useState, type RefObject } from "react";
import { layoutSala, tecladoAbertoSala, type LayoutSala } from "@/lib/tv/chatBeta";

// Ganchos de tela da sala da Empire TV, usados pela versão anterior
// (`src/routes/tv.tsx`, WatchView) e pela sala do Beta (`SalaBeta`). Saíram
// de tv.tsx sem mudança (Task 12 da fase 1d): um arquivo de rota não pode
// ser importado por componentes (duplicaria o código no pacote e criaria ciclo).

/** `window.matchMedia(query)`, atualizado quando muda. */
export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(query);
    setMatches(mq.matches);
    const onChange = () => setMatches(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [query]);
  return matches;
}

// Acompanha window.visualViewport (altura visível de verdade + quanto a
// página foi "panada" pra cima) — usado pra manter vídeo/cabeçalho
// realmente visíveis quando o teclado abre no iOS Safari. position:fixed/
// absolute sozinhos não bastam: no iOS, focar um campo às vezes PANA a
// página (desloca tudo pra cima, inclusive elementos fixed) em vez de
// encolher a viewport, e como visualViewport.height/offsetTop refletem
// exatamente a área visível a qualquer momento, corrigir com base neles
// funciona nos dois comportamentos (resize OU pan), sem adivinhar qual
// o navegador vai escolher.
export function useVisualViewport() {
  const [vv, setVv] = useState<{ height: number; offsetTop: number } | null>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => setVv({ height: viewport.height, offsetTop: viewport.offsetTop });
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, []);
  return vv;
}

function campoDeTextoComFoco(): boolean {
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;
  if (el.isContentEditable) return true;
  if (el.tagName === "TEXTAREA") return true;
  if (el.tagName !== "INPUT") return false;
  const tipo = (el as HTMLInputElement).type;
  return !["button", "checkbox", "radio", "range", "submit", "reset", "file", "color", "image"].includes(tipo);
}

/**
 * Forma da sala do Beta (`layoutSala`, a única fonte da verdade) e a área
 * visível (`useVisualViewport`, para o teclado não cobrir nada).
 *
 * `tecladoPx`: no Android o teclado encolhe a janela (`innerHeight`); a
 * altura de antes do teclado (a última medida com a mesma largura e sem
 * campo de texto com foco) volta a ser somada, para digitar nunca trocar a
 * forma (ex.: tablet deitado digitando continua "coluna"). No iPhone a
 * janela não encolhe e `tecladoPx` fica 0.
 *
 * `teclado` (`tecladoAbertoSala`): no retrato, um campo de texto dentro de
 * `areaChat` tem o foco e a área visível é bem menor que a janela cheia —
 * a sala esconde cabeçalho, faixa, barra só-admin e fileira para o chat e a
 * caixa caberem acima do teclado (iPhone: a janela não encolhe; só o
 * `visualViewport`).
 */
export function useLayoutSala(areaChat?: RefObject<HTMLElement | null>): {
  layout: LayoutSala;
  vv: { height: number; offsetTop: number } | null;
  teclado: boolean;
} {
  const vv = useVisualViewport();
  const base = useRef<{ largura: number; altura: number } | null>(null);
  const [alturaCheia, setAlturaCheia] = useState(() => (typeof window === "undefined" ? 0 : window.innerHeight));
  const [focoChat, setFocoChat] = useState(false);
  useEffect(() => {
    const ver = () => {
      const el = document.activeElement;
      const area = areaChat?.current;
      setFocoChat(!!area && !!el && area.contains(el) && campoDeTextoComFoco());
    };
    // No focusout o foco ainda não foi para o próximo elemento: confere depois.
    let t: ReturnType<typeof setTimeout> | undefined;
    const depois = () => { clearTimeout(t); t = setTimeout(ver, 0); };
    ver();
    document.addEventListener("focusin", ver);
    document.addEventListener("focusout", depois);
    return () => {
      clearTimeout(t);
      document.removeEventListener("focusin", ver);
      document.removeEventListener("focusout", depois);
    };
  }, [areaChat]);
  // Já começa na forma certa (a sala só monta no navegador; sem `window`, retrato).
  const [layout, setLayout] = useState<LayoutSala>(() =>
    typeof window === "undefined" ? "retrato" : layoutSala({ largura: window.innerWidth, altura: window.innerHeight, tecladoPx: 0 }),
  );
  useEffect(() => {
    const medir = () => {
      const largura = window.innerWidth;
      const altura = window.innerHeight;
      const b = base.current;
      if (!b || b.largura !== largura || !campoDeTextoComFoco() || altura > b.altura) {
        // Girou o aparelho com o teclado aberto (Android): `altura` já vem sem o
        // teclado e a forma viraria "coluna" por engano (768×700 → l > a).
        // Nesse caso a altura sem teclado é estimada pela tela (`screen`), que
        // acompanha a rotação e nunca é menor que a janela.
        const girouComTeclado = !!b && b.largura !== largura && campoDeTextoComFoco();
        const cheia = girouComTeclado && window.screen?.width === largura ? Math.max(altura, window.screen.height) : altura;
        base.current = { largura, altura: cheia };
      }
      const tecladoPx = Math.max(0, (base.current?.altura ?? altura) - altura);
      setAlturaCheia(altura + tecladoPx);
      setLayout(layoutSala({ largura, altura, tecladoPx }));
    };
    medir();
    window.addEventListener("resize", medir);
    window.addEventListener("orientationchange", medir);
    return () => {
      window.removeEventListener("resize", medir);
      window.removeEventListener("orientationchange", medir);
    };
  }, []);
  const teclado = tecladoAbertoSala({ layout, campoChatComFoco: focoChat, alturaCheia, alturaVisivel: vv?.height ?? alturaCheia });
  return { layout, vv, teclado };
}
