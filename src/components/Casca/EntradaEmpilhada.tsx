import { useState, type ReactNode } from "react";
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
 * deslizando da direita (`translateX(100%) → 0`, como o `.stackPage` do
 * protótipo) em `DURACAO.folha` com `CURVA_SAIDA`; com "reduzir movimento",
 * só opacidade (≤ 150 ms); chegando pelo voltar/avançar, aparece sem deslizar.
 *
 * Animação CSS (keyframes em styles.css), no compositor: não disputa quadros
 * com a cascata dos grupos e já toca no primeiro desenho. `backwards`: no fim
 * não sobra transform (o transform é bloco de contenção de `position: fixed`;
 * mesmo assim nada fixo mora aqui dentro — folhas vão em portal).
 * Fica DENTRO do <Outlet /> (o wrapper dele só anima opacidade). Deslizar de
 * lado não muda a altura nem a rolagem do #app-scroll.
 */
export function EntradaEmpilhada({ children }: { children: ReactNode }) {
  const { reduzir } = useMovimento();
  const [peloHistorico] = useState(
    () => typeof window !== "undefined" && performance.now() - ultimoPop < JANELA_POP_MS,
  );
  const animacao = peloHistorico
    ? undefined
    : reduzir
      ? `casca-aparecer ${DURACAO_REDUZIDA}s linear backwards`
      : `casca-entrar-direita ${DURACAO.folha}s cubic-bezier(${CURVA_SAIDA.join(",")}) backwards`;
  return (
    <div data-entrada-empilhada="" className="w-full min-w-0" style={animacao ? { animation: animacao } : undefined}>
      {children}
    </div>
  );
}
