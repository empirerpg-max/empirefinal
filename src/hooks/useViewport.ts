import { useEffect, useRef, useState } from "react";
import { layoutSala, type LayoutSala } from "@/lib/tv/chatBeta";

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
 */
export function useLayoutSala(): { layout: LayoutSala; vv: { height: number; offsetTop: number } | null } {
  const vv = useVisualViewport();
  const base = useRef<{ largura: number; altura: number } | null>(null);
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
        base.current = { largura, altura };
      }
      const tecladoPx = Math.max(0, (base.current?.altura ?? altura) - altura);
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
  return { layout, vv };
}
