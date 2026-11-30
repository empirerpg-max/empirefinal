import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import { ordenarAcoes, type AcaoMenu } from "@/lib/acoesMenu";
import { useBeta } from "@/hooks/useBeta";
import {
  Alca,
  CLASSE_FOLHA_PROTOTIPO,
  CLASSE_FUNDO_PROTOTIPO,
  ESTILO_FOLHA_PROTOTIPO,
} from "@/components/Beta/folhaPrototipo";

export type { AcaoMenu } from "@/lib/acoesMenu";

// useLayoutEffect avisa no servidor; no SSR usa useEffect (que nem roda lá).
const useEfeitoIsomorfico = typeof window === "undefined" ? useEffect : useLayoutEffect;

// Põe overflow:hidden no body enquanto houver pelo menos uma folha aberta
// (contador: folha por cima de folha não destrava cedo demais). Atenção: hoje
// o app rola num container interno (src/routes/__root.tsx), não no body, então
// isto NÃO impede a página de baixo de rolar; só evita a rolagem do body em
// telas que rolem nele. A folha cobre a tela com o fundo escurecido, que
// recebe os toques. Travar o container interno fica para quando for preciso.
let travas = 0;
let overflowAntes = "";
function travarRolagem(): () => void {
  if (travas === 0) {
    overflowAntes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  travas++;
  return () => {
    travas--;
    if (travas === 0) document.body.style.overflow = overflowAntes;
  };
}

const FOCAVEIS =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Menu ⋯ como folha de baixo (spec 6.3), compartilhado pelas telas Beta.
 *
 * - Fundo escurecido clicável, X implícito pelo "Cancelar", Esc e o voltar
 *   do celular fecham (voltar = tela anterior, via `useHistoryOverlay`).
 * - Ações na ordem dada, destrutivas em vermelho e por último
 *   (`ordenarAcoes`).
 * - Foco vai para a folha ao abrir e volta para quem estava focado (o botão
 *   ⋯) ao fechar; Tab fica preso dentro da folha.
 *
 * Contrato do `aoEscolher`:
 * - Ação comum (abre outra folha, copia, alterna algo): `fechar()` e, no
 *   MESMO toque (síncrono, sem await/setTimeout no meio), `aoEscolher()`.
 *   aoEscolher roda no mesmo toque; se abrir outra folha, abra de forma
 *   síncrona: a nova reaproveita a entrada desta (sem entrada órfã). Abrir
 *   depois de um await não é coordenado com o go() do histórico em voo.
 * - Ação que muda de tela: marque `navega: true`. A folha fecha e
 *   `aoEscolher` só roda depois que a entrada dela saiu do histórico
 *   (marca fora do state, conferida no popstate e a cada 250 ms; teto de 3 s
 *   em que roda assim mesmo), para o voltar da tela nova levar à página
 *   de antes, sem entrada órfã no meio.
 *
 * Na versão Beta usa o visual do protótipo (`openActions`: alça, título
 * 16/700, grupo com ícone 30×30 em `--p-surface2`, "Cancelar" pílula);
 * fora dela, o de hoje. Mesmo comportamento nas duas.
 *
 * SSR-safe: só renderiza (portal no document.body) depois de montar no cliente.
 */
export function ActionSheet({
  aberto,
  titulo,
  acoes,
  aoFechar,
}: {
  aberto: boolean;
  titulo?: string;
  acoes: AcaoMenu[];
  aoFechar: () => void;
}) {
  const { fechar } = useHistoryOverlay(aberto, aoFechar);
  const prototipo = useBeta().estado.versao === "beta";
  const [montado, setMontado] = useState(false);
  const folhaRef = useRef<HTMLDivElement>(null);
  // Durante a animação de saída o AnimatePresence mantém os filhos do último
  // render (com aberto=true); o ref segue a prop REAL (atualizado a cada
  // commit) e ignora toques nessa hora. Nunca é escrito à mão: se quem
  // hospeda não fechar, ou reabrir no mesmo lote, a folha segue usável.
  const abertoRef = useRef(aberto);
  useEfeitoIsomorfico(() => {
    abertoRef.current = aberto;
  });

  useEffect(() => setMontado(true), []);

  // Foco + trava de rolagem enquanto aberta. A limpeza (restaurar o foco)
  // roda antes dos efeitos de uma folha que abra no mesmo commit, então a
  // nova folha fica com o foco.
  useEffect(() => {
    if (!aberto || !montado) return;
    const antes = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const destravar = travarRolagem();
    folhaRef.current?.focus({ preventScroll: true });
    return () => {
      destravar();
      if (antes && antes.isConnected) antes.focus({ preventScroll: true });
    };
  }, [aberto, montado]);

  if (!montado) return null;

  const rotulo = titulo || "Opções";
  const lista = ordenarAcoes(acoes);

  const aoTeclar = (ev: KeyboardEvent<HTMLDivElement>) => {
    if (ev.key === "Escape") {
      ev.stopPropagation();
      ev.preventDefault();
      if (abertoRef.current) fechar();
      return;
    }
    if (ev.key !== "Tab" || !folhaRef.current) return;
    const focaveis = Array.from(folhaRef.current.querySelectorAll<HTMLElement>(FOCAVEIS));
    if (focaveis.length === 0) return;
    const primeiro = focaveis[0];
    const ultimo = focaveis[focaveis.length - 1];
    const atual = document.activeElement;
    if (ev.shiftKey && (atual === primeiro || atual === folhaRef.current)) {
      ev.preventDefault();
      ultimo.focus();
    } else if (!ev.shiftKey && atual === ultimo) {
      ev.preventDefault();
      primeiro.focus();
    }
  };

  const escolher = (acao: AcaoMenu) => {
    if (!abertoRef.current) return;
    if (acao.navega) {
      // muda de tela: só depois que a entrada da folha saiu
      fechar(acao.aoEscolher);
      return;
    }
    // Mesmo toque, nesta ordem: fecha e só então a ação.
    // Nada assíncrono no meio.
    fechar();
    acao.aoEscolher();
  };

  if (prototipo) {
    return createPortal(
      <AnimatePresence>
        {aberto && (
          <div key="folha" className="fixed inset-0 z-[300]">
            <motion.div
              className={CLASSE_FUNDO_PROTOTIPO}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => abertoRef.current && fechar()}
              aria-hidden="true"
            />
            <motion.div
              ref={folhaRef}
              role="dialog"
              aria-modal="true"
              aria-label={rotulo}
              tabIndex={-1}
              onKeyDown={aoTeclar}
              initial={{ y: "105%" }}
              animate={{ y: 0 }}
              exit={{ y: "105%" }}
              transition={{ type: "tween", duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
              className={`${CLASSE_FOLHA_PROTOTIPO} max-h-[85dvh] overflow-y-auto`}
              style={ESTILO_FOLHA_PROTOTIPO}
            >
              <Alca />
              {titulo && <b className="mb-2 block min-w-0 truncate text-base font-bold">{titulo}</b>}
              {lista.length > 0 && (
                <div className="overflow-hidden rounded-[var(--p-radius)] bg-[var(--p-surface)]">
                  {lista.map((acao, i) => {
                    const Icone = acao.icone;
                    return (
                      <button
                        key={acao.id}
                        type="button"
                        onClick={() => escolher(acao)}
                        className={`flex w-full min-w-0 items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-[var(--p-surface2)] ${
                          i > 0 ? "border-t border-[var(--p-line)]" : ""
                        } ${acao.destrutiva ? "text-[var(--p-down)]" : "text-[var(--p-fg)]"}`}
                      >
                        {Icone && (
                          <span className="grid size-[30px] shrink-0 place-items-center rounded-[8px] bg-[var(--p-surface2)]">
                            <Icone className="size-[17px] shrink-0" />
                          </span>
                        )}
                        <b className="min-w-0 flex-1 truncate font-bold">{acao.rotulo}</b>
                      </button>
                    );
                  })}
                </div>
              )}
              <button
                type="button"
                onClick={() => abertoRef.current && fechar()}
                className="mt-3 flex h-10 w-full min-w-0 items-center justify-center rounded-full bg-[var(--p-surface2)] px-4 text-[13.5px] font-extrabold active:scale-[0.98] transition-transform"
              >
                <span className="block truncate">Cancelar</span>
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>,
      document.body,
    );
  }

  return createPortal(
    <AnimatePresence>
      {aberto && (
        <div key="folha" className="fixed inset-0 z-[300] flex items-end sm:items-center justify-center">
          <motion.div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => abertoRef.current && fechar()}
            aria-hidden="true"
          />
          <motion.div
            ref={folhaRef}
            role="dialog"
            aria-modal="true"
            aria-label={rotulo}
            tabIndex={-1}
            onKeyDown={aoTeclar}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "tween", duration: 0.22, ease: "easeOut" }}
            className="relative w-full sm:max-w-sm max-h-[85dvh] overflow-y-auto rounded-t-[1.75rem] sm:rounded-[1.75rem] border-t sm:border border-border bg-background text-foreground shadow-2xl px-4 pt-2 outline-none"
            style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-muted-foreground/40" aria-hidden="true" />
            {titulo && <b className="block min-w-0 truncate px-1 mb-2 text-base font-bold">{titulo}</b>}

            {lista.length > 0 && (
              <div className="rounded-2xl bg-muted/40 border border-border overflow-hidden divide-y divide-border">
                {lista.map((acao) => {
                  const Icone = acao.icone;
                  return (
                    <button
                      key={acao.id}
                      type="button"
                      onClick={() => escolher(acao)}
                      className={`w-full min-w-0 min-h-11 flex items-center gap-3 px-3 py-2 text-left active:bg-muted transition-colors ${
                        acao.destrutiva ? "text-destructive" : "text-foreground"
                      }`}
                    >
                      {Icone && (
                        <span className="size-9 shrink-0 rounded-xl bg-muted grid place-items-center">
                          <Icone className="size-[18px] shrink-0" />
                        </span>
                      )}
                      <span className="min-w-0 flex-1 truncate text-sm font-bold">{acao.rotulo}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={() => abertoRef.current && fechar()}
              className="mt-3 w-full min-w-0 min-h-11 px-3 rounded-2xl bg-muted text-foreground text-sm font-bold active:scale-[0.98] transition-transform"
            >
              <span className="block truncate">Cancelar</span>
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
