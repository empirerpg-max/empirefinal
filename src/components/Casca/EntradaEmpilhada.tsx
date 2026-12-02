import { useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { useMovimento } from "@/hooks/useMovimento";
import { CURVA_SAIDA, DURACAO, DURACAO_REDUZIDA } from "@/lib/movimento";

// Momento do último voltar/avançar do navegador: quem chega por ele não "entra"
// de novo (a tela já existia; ex.: voltar de um "Abrir …" para o Como usar).
// Pelo `navigate` (traverse) da Navigation API, que vem antes de a URL mudar:
// o `popstate` só chega depois de a tela nova montar e não serve. Sem a
// Navigation API, a tela também desliza ao voltar.
let ultimoPop = -Infinity;
if (typeof window !== "undefined") {
  const nav = (window as unknown as { navigation?: EventTarget }).navigation;
  nav?.addEventListener("navigate", (e) => {
    if ((e as Event & { navigationType?: string }).navigationType === "traverse") ultimoPop = performance.now();
  });
}
const JANELA_POP_MS = 1000;

/**
 * Raiz de uma tela empilhada do Beta (Meu Império, Como usar): entra
 * deslizando da direita (`x: 100% → 0`, como o `.stackPage` do protótipo) em
 * `DURACAO.folha` com `CURVA_SAIDA`; com "reduzir movimento", só opacidade
 * (≤ 150 ms); chegando pelo voltar/avançar, aparece sem deslizar.
 *
 * Fica DENTRO do <Outlet /> (o wrapper dele só anima opacidade): o transform
 * aqui é o bloco de contenção de `position: fixed`, então nada fixo pode
 * morar dentro (folhas vão em portal). No fim o transform volta a `none`.
 * Deslizar de lado não muda a altura nem a rolagem do #app-scroll.
 */
export function EntradaEmpilhada({ children }: { children: ReactNode }) {
  const { reduzir } = useMovimento();
  const [peloHistorico] = useState(
    () => typeof window !== "undefined" && performance.now() - ultimoPop < JANELA_POP_MS,
  );
  const props = peloHistorico
    ? { initial: false as const }
    : reduzir
      ? { initial: { opacity: 0 }, animate: { opacity: 1, transition: { duration: DURACAO_REDUZIDA, ease: "linear" as const } } }
      : { initial: { x: "100%" }, animate: { x: 0, transition: { duration: DURACAO.folha, ease: CURVA_SAIDA } } };
  return (
    <motion.div data-entrada-empilhada="" className="w-full min-w-0" {...props}>
      {children}
    </motion.div>
  );
}
