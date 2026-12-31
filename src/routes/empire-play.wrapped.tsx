// Catálogo › Wrapped: os destaques do ano, por categoria e recorte.
//
// A edição é apurada e congelada no servidor (ver backend/src/services/wrapped),
// então esta tela só lê. Enquanto o dono não libera, o jogador vê "em breve" e
// o admin vê a prévia com um aviso — é o que permite conferir antes de soltar.
//
// O visual segue as 33 referências que o dono trouxe, medidas em
// docs/wrapped/analise-ffmpeg-referencias.md. O que vem de lá, e por quê:
//
//   · cada categoria recebe UM acento, girando entre quatro famílias — é o
//     mecanismo central da identidade, não enfeite (ver Wrapped/acentos.ts);
//   · o conteúdo vive num palco quase preto com aurora e grão, igual nos dois
//     temas, como a capa de um álbum: é mídia, e mídia não muda de cor quando
//     o tema muda (regra 3 do CLAUDE.md). A moldura em volta segue o tema;
//   · colocação é número solto, nunca medalha em círculo;
//   · a entrada são três discos (Geral, Lado A, Lado B), e cada um abre uma página
//     com submenus (ver Wrapped/PaginaLado.tsx): nada de lista corrida;
//   · o campeão de cada categoria aparece como carta inclinada, com as
//     proporções do componente de referência.
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { Loader2, Lock } from "lucide-react";
import { ScrollRow } from "@/components/ScrollRow";
import { PaginaLado } from "@/components/Wrapped/PaginaLado";
import { Palco } from "@/components/Wrapped/Palco";
import { PortasWrapped } from "@/components/Wrapped/PortasWrapped";
import { VerComo } from "@/components/Wrapped/VerComo";
import { useIsAdmin } from "@/hooks/useJogador";
import { haptic } from "@/lib/telegram";
import { cn } from "@/lib/utils";
import { wrappedApi, type EdicaoWrapped } from "@/lib/wrapped";
import type { LadoWrapped } from "@/lib/wrappedGrupos";

export const Route = createFileRoute("/empire-play/wrapped")({
  component: WrappedPagina,
});

/** Anos que a aba oferece. Entra um por ano, do mais novo para o mais velho. */
const ANOS = [2026] as const;

function WrappedPagina() {
  const ehAdmin = useIsAdmin();
  const [ano, setAno] = useState<number>(ANOS[0]);
  const [edicao, setEdicao] = useState<EdicaoWrapped | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aberto, setAberto] = useState<LadoWrapped["id"] | null>(null);
  const [trabalhando, setTrabalhando] = useState<string | null>(null);
  /** O Liberar abre a premiação para todos: um toque sem querer não pode bastar. */
  const [confirmando, setConfirmando] = useState(false);

  const carregar = useCallback((qual: number) => {
    setEdicao(null);
    setErro(null);
    return wrappedApi
      .edicao(qual)
      .then(setEdicao)
      .catch((e: Error) => setErro(e.message));
  }, []);

  useEffect(() => {
    void carregar(ano);
  }, [ano, carregar]);

  const acao = async (nome: string, fn: () => Promise<unknown>) => {
    setTrabalhando(nome);
    try {
      await fn();
      await carregar(ano);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setTrabalhando(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-5">
      {/* A capa: o ano é o herói, como o número nas cenas de referência. */}
      <Palco acento="coral" className="mb-5 rounded-3xl">
        <div className="px-5 pb-7 pt-[104px]">
          <h1 className="text-sm font-black text-wrapped-coral">
            Wrapped Empire{" "}
            <span className="block text-[4.2rem] leading-[0.86] tracking-[-0.045em] tabular-nums text-wrapped-texto">
              {ano}
            </span>
          </h1>
          <p className="mt-3 max-w-[32ch] text-sm text-wrapped-texto-fraco">
            O ano inteiro nos charts do Empire. Escolha um lado do disco.
          </p>
        </div>
      </Palco>

      {ANOS.length > 1 && (
        <ScrollRow rotulo="Anos do Wrapped" selecionado={String(ano)} className="mb-5">
          {ANOS.map((a) => (
            <button
              key={a}
              type="button"
              data-scroll-item={String(a)}
              onClick={() => {
                haptic.selection();
                setAno(a);
              }}
              className={cn(
                "mr-2 shrink-0 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-black tabular-nums transition-colors last:mr-0",
                a === ano
                  ? "bg-fundo-esmeralda-500 text-texto-sobre-destaque"
                  : "bg-superficie-1 text-texto-secundario-4 hover:bg-superficie-2",
              )}
            >
              {a}
            </button>
          ))}
        </ScrollRow>
      )}

      {ehAdmin && (
        <div className="mb-5 rounded-2xl border border-linha bg-superficie-1 p-3">
          <p className="mb-2 text-[11px] font-black uppercase tracking-wider text-texto-secundario">
            Administração
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={trabalhando !== null}
              onClick={() => void acao("apurar", () => wrappedApi.apurar(ano))}
              className="min-w-0 rounded-xl bg-superficie-2 px-3 py-2 text-[11px] font-black uppercase tracking-wider text-texto-principal hover:bg-superficie-3 disabled:opacity-50"
            >
              {trabalhando === "apurar" ? "Apurando…" : `Apurar ${ano}`}
            </button>
            {edicao?.apuradoEm && !confirmando && (
              <button
                type="button"
                disabled={trabalhando !== null}
                onClick={() =>
                  edicao.liberada
                    ? void acao("liberar", () => wrappedApi.liberar(ano, false))
                    : setConfirmando(true)
                }
                className={cn(
                  "min-w-0 rounded-xl px-3 py-2 text-[11px] font-black uppercase tracking-wider disabled:opacity-50",
                  edicao.liberada
                    ? "bg-superficie-2 text-texto-principal hover:bg-superficie-3"
                    : "bg-fundo-esmeralda-500 text-texto-sobre-destaque",
                )}
              >
                {trabalhando === "liberar" ? "Salvando…" : edicao.liberada ? "Recolher" : "Liberar para todos"}
              </button>
            )}
            {confirmando && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmando(false);
                    void acao("liberar", () => wrappedApi.liberar(ano, true));
                  }}
                  className="min-w-0 rounded-xl bg-fundo-esmeralda-500 px-3 py-2 text-[11px] font-black uppercase tracking-wider text-texto-sobre-destaque"
                >
                  Sim, liberar agora
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmando(false)}
                  className="min-w-0 rounded-xl bg-superficie-2 px-3 py-2 text-[11px] font-black uppercase tracking-wider text-texto-principal hover:bg-superficie-3"
                >
                  Cancelar
                </button>
                <span className="text-[11px] text-texto-secundario">Todos os jogadores passam a ver o resultado.</span>
              </>
            )}
            {edicao?.apuradoEm && (
              <span className="text-[11px] text-texto-secundario-4">
                apurado em {new Date(edicao.apuradoEm).toLocaleString("pt-BR")}
              </span>
            )}
          </div>
        </div>
      )}

      {edicao?.previa && (
        <p className="mb-4 flex items-center gap-2 rounded-xl border border-linha-ambar-400 bg-superficie-1 px-3 py-2 text-xs text-texto-ambar-400">
          <Lock className="size-3.5 shrink-0" />
          <span className="min-w-0">Prévia: só a administração vê esta edição até você liberar.</span>
        </p>
      )}

      {erro && <p className="py-6 text-sm text-destructive">{erro}</p>}

      {!erro && !edicao && (
        <div className="flex items-center justify-center gap-2 py-14 text-texto-secundario-4">
          <Loader2 className="size-4 animate-spin" /> <span className="text-sm">Carregando…</span>
        </div>
      )}

      {edicao && edicao.categorias.length === 0 && (
        <div className="py-14 text-center">
          <p className="text-sm font-bold text-texto-principal">O Wrapped {ano} ainda não saiu.</p>
          <p className="mt-1 text-xs text-texto-secundario-4">
            {edicao.estado === "inexistente"
              ? "Nenhuma edição foi apurada para este ano."
              : "A edição está pronta e será liberada em breve."}
          </p>
        </div>
      )}

      {!!edicao?.categorias.length && (
        <>
          <div className="mb-6">
            <PortasWrapped categorias={edicao.categorias} aoAbrir={setAberto} />
          </div>
          <VerComo ano={ano} admin={ehAdmin} apuradoEm={edicao.apuradoEm} />
        </>
      )}

      <div className="h-24" aria-hidden />

      {aberto && edicao && <PaginaLado edicao={edicao} inicial={aberto} aoFechar={() => setAberto(null)} />}
    </div>
  );
}
