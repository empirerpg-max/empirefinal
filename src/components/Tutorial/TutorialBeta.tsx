import { useEffect, useRef, useState, type MouseEvent } from "react";
import { useRouter } from "@tanstack/react-router";
import { motion } from "motion/react";
import { lerTutorialMd, type Bloco, type TemaTutorial, type Trecho } from "@/lib/tutorial/md";
import { ATALHOS_TUTORIAL, IMAGENS_TUTORIAL, type Atalho } from "@/lib/tutorial/atalhos";
import {
  ESTADO_TUTORIAL_INICIAL,
  comEstadoTutorial,
  lerEstadoTutorial,
  type EstadoTutorial,
  type VersaoTutorial,
} from "@/lib/tutorial/estado";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { useMovimento } from "@/hooks/useMovimento";
import { haptic } from "@/lib/telegram";
import { EVENTO_ABRIR_BOAS_VINDAS } from "@/components/Beta/BoasVindasBeta";
import mdBeta from "../../../docs/tutorial/tutorial-beta-test.md?raw";
import mdAnterior from "../../../docs/tutorial/tutorial-versao-anterior.md?raw";

type Versao = VersaoTutorial;

// Os dois tutoriais são lidos dos documentos do repositório (docs/tutorial/*.md):
// mudar o texto é editar o .md (e, se a tela mudou, rodar tutorial-capturas.mjs).
const TEMAS: Record<Versao, TemaTutorial[]> = {
  beta: lerTutorialMd(mdBeta),
  anterior: lerTutorialMd(mdAnterior),
};

const SUBTITULO: Record<Versao, string> = {
  beta: "Como usar a versão nova. Toque num tema para abrir.",
  anterior: "Como usar a versão anterior (o app de hoje).",
};

function Texto({ trechos }: { trechos: Trecho[] }) {
  return (
    <>
      {trechos.map((t, i) =>
        t.negrito ? (
          <b key={i} className="font-bold">
            {t.texto}
          </b>
        ) : t.italico ? (
          <i key={i}>{t.texto}</i>
        ) : (
          <span key={i}>{t.texto}</span>
        ),
      )}
    </>
  );
}

/** Um bloco do tema (protótipo `.tut .corpo`: p, ul/ol, h5 e blockquote âmbar). */
function BlocoTutorial({ bloco }: { bloco: Bloco }) {
  if (bloco.tipo === "sub") return <h3 className="mb-1.5 mt-3.5 text-[14.5px] font-bold">{bloco.titulo}</h3>;
  if (bloco.tipo === "importante")
    return (
      <blockquote className="mb-2.5 rounded-[8px] border-l-[3px] border-[#f59e0b] bg-superficie-2 px-3 py-2.5 text-[13.5px]">
        <Texto trechos={bloco.trechos} />
      </blockquote>
    );
  if (bloco.tipo === "lista") {
    // Subitens (recuados no .md) ficam logo abaixo do item de cima, com o recuo dele.
    const classe = `mb-2.5 grid gap-1.5 pl-5 ${bloco.ordenada ? "list-decimal" : "list-disc"} ${bloco.aninhada ? "-mt-1 ml-5" : ""}`;
    const itens = bloco.itens.map((it, i) => (
      <li key={i} className="pl-0.5">
        <Texto trechos={it} />
      </li>
    ));
    return bloco.ordenada ? (
      <ol start={bloco.inicio} className={classe}>
        {itens}
      </ol>
    ) : (
      <ul className={classe}>{itens}</ul>
    );
  }
  return (
    <p className="mb-2.5">
      <Texto trechos={bloco.trechos} />
    </p>
  );
}

/**
 * Um tema (protótipo `.tut details`): `<details>` com "＋"/"−" à direita; o
 * corpo cresce/encolhe com a mola dos tokens (`layout`; com "reduzir
 * movimento" troca na hora). O `open` do `<details>` só sai quando o corpo
 * terminou de fechar.
 */
function TemaDetalhes({
  tema,
  imagem,
  atalho,
  aberto,
  aoAlternar,
  aoAtalho,
}: {
  tema: TemaTutorial;
  imagem: string | undefined;
  atalho: Atalho | null;
  aberto: boolean;
  aoAlternar: () => void;
  aoAtalho: (a: Atalho) => void;
}) {
  const { layout } = useMovimento();
  const [montado, setMontado] = useState(aberto);
  // Abrir: o <details> abre já (o corpo cresce depois); fechar: só no fim da animação.
  if (aberto && !montado) setMontado(true);
  const alternar = (e: MouseEvent) => {
    e.preventDefault();
    haptic.selection();
    aoAlternar();
  };
  return (
    <details open={montado} className="mx-4 mb-2 overflow-hidden rounded-[18px] bg-superficie-1">
      <summary
        onClick={alternar}
        className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 py-3.5 text-[15px] font-extrabold [&::-webkit-details-marker]:hidden"
      >
        <span className="min-w-0">{tema.titulo}</span>
        <span aria-hidden="true" className="shrink-0 text-texto-secundario">
          {aberto ? "−" : "＋"}
        </span>
      </summary>
      <motion.div
        initial={false}
        animate={{ height: aberto ? "auto" : 0 }}
        transition={layout}
        onAnimationComplete={() => {
          if (!aberto) setMontado(false);
        }}
        className="overflow-hidden"
      >
        <div data-corpo-tutorial className="px-4 pb-3.5 text-sm leading-[1.6]">
          {imagem && (
            <img
              src={imagem}
              alt={`Captura: ${tema.titulo}`}
              loading="lazy"
              width={480}
              height={1012}
              className="mx-auto mb-3 block h-auto w-[62%] max-w-[240px] rounded-[14px] border border-linha"
            />
          )}
          {tema.blocos.map((b, i) => (
            <BlocoTutorial key={i} bloco={b} />
          ))}
          {atalho && (
            <button
              type="button"
              onClick={() => aoAtalho(atalho)}
              // .btn.pri do protótipo: 40 px visíveis, pílula roxa; o toque tem 44 px.
              className={`relative -mb-0.5 mt-0.5 flex min-h-11 w-full min-w-0 items-center justify-center px-4 text-[13.5px] font-bold text-sobre-destaque-2 ${CLASSE_TOQUE} before:absolute before:inset-x-0 before:inset-y-0.5 before:rounded-full before:bg-destaque before:content-[''] [&>*]:relative`}
            >
              <span className="truncate">{atalho.rotulo} ›</span>
            </button>
          )}
        </div>
      </motion.div>
    </details>
  );
}

/**
 * Como usar (`/tutorial` no Beta; protótipo `pages.tutorial`): tela empilhada
 * "‹ … | Como usar" com "Ver de novo o que mudou" (reabre as boas-vindas em
 * revisão), a escolha Beta test | Versão anterior e um tema por `## ` dos
 * .md, cada um com a captura e o atalho "Abrir … ›" (só no Beta).
 */
export function TutorialBeta() {
  const router = useRouter();
  const { layout } = useMovimento();
  // Volta de um "Abrir …" (ou recarregou): a entrada do histórico diz como a tela estava.
  const [inicial] = useState<EstadoTutorial>(() =>
    (typeof window !== "undefined" && lerEstadoTutorial(window.history.state)) || ESTADO_TUTORIAL_INICIAL,
  );
  const [versao, setVersao] = useState<Versao>(inicial.versao);
  const [abertos, setAbertos] = useState<number[]>(inicial.abertos);
  const temas = TEMAS[versao];

  /** Grava na entrada atual (replaceState, juntando ao state do roteador e das camadas). */
  const guardar = (estado: EstadoTutorial) => {
    try {
      // Só na entrada do próprio tutorial (um atraso não escreve na tela seguinte).
      if (window.location.pathname !== "/tutorial") return;
      window.history.replaceState(comEstadoTutorial(window.history.state, estado), "");
    } catch {
      // sem histórico: só não lembra ao voltar
    }
  };
  const rolagemAtual = () => document.getElementById("app-scroll")?.scrollTop ?? 0;
  // Cada troca de versão ou de tema aberto vai para a entrada (com a rolagem de agora).
  const primeira = useRef(true);
  useEffect(() => {
    if (primeira.current) {
      primeira.current = false;
      return;
    }
    guardar({ versao, abertos, rolagem: rolagemAtual() });
  }, [versao, abertos]);
  // Rolar também atualiza a entrada (espaçado: o navegador limita replaceState seguidos).
  const atualRef = useRef({ versao, abertos });
  atualRef.current = { versao, abertos };
  useEffect(() => {
    const el = document.getElementById("app-scroll");
    if (!el) return;
    let t = 0;
    const aoRolar = () => {
      window.clearTimeout(t);
      t = window.setTimeout(() => guardar({ ...atualRef.current, rolagem: el.scrollTop }), 300);
    };
    el.addEventListener("scroll", aoRolar, { passive: true });
    return () => {
      window.clearTimeout(t);
      el.removeEventListener("scroll", aoRolar);
    };
  }, []);
  // Devolve a rolagem guardada depois que a raiz subiu o #app-scroll ao topo (troca de rota).
  useEffect(() => {
    if (!inicial.rolagem) return;
    let tentativas = 0;
    const passo = () => {
      const el = document.getElementById("app-scroll");
      if (!el) return;
      el.scrollTo({ top: inicial.rolagem, behavior: "instant" as ScrollBehavior });
      if (Math.abs(el.scrollTop - inicial.rolagem) > 2 && ++tentativas < 10) window.setTimeout(passo, 100);
    };
    const id = window.requestAnimationFrame(() => window.requestAnimationFrame(passo));
    return () => window.cancelAnimationFrame(id);
  }, [inicial]);

  const trocarVersao = (v: Versao) => {
    if (v === versao) return;
    setVersao(v);
    setAbertos([0]);
  };
  const alternarTema = (i: number) =>
    setAbertos((a) => (a.includes(i) ? a.filter((n) => n !== i) : [...a, i].sort((x, y) => x - y)));

  const aoAtalho = (a: Atalho) => {
    haptic.light();
    // A rolagem de agora fica na entrada do tutorial antes de sair dela.
    guardar({ versao, abertos, rolagem: rolagemAtual() });
    const d = a.destino;
    // Folhas da casca (Criar, selo BETA): abrem por cima do tutorial; voltar fecha só elas.
    if ("evento" in d) window.dispatchEvent(new Event(d.evento));
    // Rota: entrada nova no histórico; 1 voltar volta ao tutorial.
    else void router.navigate({ to: d.to, search: d.search } as never);
  };

  return (
    <div data-tutorial-beta={versao} className="w-full min-w-0 pb-10">
      <div className="px-3 pt-1">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event(EVENTO_ABRIR_BOAS_VINDAS))}
          className={`inline-flex min-h-11 max-w-full min-w-0 items-center px-1 text-[13px] font-bold text-destaque ${CLASSE_TOQUE}`}
        >
          <span className="truncate">Ver de novo o que mudou</span>
        </button>
      </div>

      {/* .seg do protótipo: trilho de 3 px, botões de 34 px visíveis; o toque cresce para 44 px. */}
      <div className="pb-1.5 pt-1">
        <div
          role="group"
          aria-label="Versão do tutorial"
          className="mx-4 mb-3.5 flex rounded-[12px] bg-superficie-1 p-[3px]"
        >
          {(
            [
              ["beta", "Beta test"],
              ["anterior", "Versão anterior"],
            ] as const
          ).map(([v, rotulo]) => {
            const ativo = versao === v;
            return (
              <button
                key={v}
                type="button"
                aria-pressed={ativo}
                onClick={() => {
                  haptic.selection();
                  trocarVersao(v);
                }}
                className={`relative min-w-0 flex-1 rounded-[9px] px-2 py-2 text-[13px] font-bold leading-[18px] after:absolute after:inset-x-0 after:-inset-y-[5px] after:content-[''] ${CLASSE_TOQUE} ${ativo ? "text-foreground" : "text-texto-secundario"}`}
              >
                {ativo && (
                  <motion.span
                    layoutId="tutorial-versao"
                    aria-hidden="true"
                    transition={layout}
                    className="absolute inset-0 rounded-[9px] bg-folha-2 shadow-[0_1px_3px_rgba(0,0,0,.18)]"
                  />
                )}
                <span className="relative block truncate">{rotulo}</span>
              </button>
            );
          })}
        </div>
      </div>

      <p className="mx-4 mb-3 text-[13px] text-texto-secundario">{SUBTITULO[versao]}</p>

      <div key={versao}>
        {temas.map((t, i) => (
          <TemaDetalhes
            key={t.titulo}
            tema={t}
            imagem={IMAGENS_TUTORIAL[versao][i]}
            atalho={ATALHOS_TUTORIAL[versao][i] ?? null}
            aberto={abertos.includes(i)}
            aoAlternar={() => alternarTema(i)}
            aoAtalho={aoAtalho}
          />
        ))}
      </div>
    </div>
  );
}
