// O que aparece enquanto o pedaço de JavaScript da página do lançamento está vindo (fase 1 de velocidade do Fórum).
//
// POR QUE EXISTE (relato do dono, 09/12: "demora MUITO pra carregar"): a página é `lazy`, e o Fórum a envolvia num
// `<Suspense fallback={null}>` — ou seja, do toque até o pedaço chegar a pessoa via a LISTA ainda na tela (ou nada),
// sem sinal de que algo abriu. Agora abre na hora a casca da página, já com a capa e o título que a lista tinha
// (`previa`), no mesmo lugar onde a página de verdade vai desenhá-los: quando ela entra, não há salto.
//
// Esta peça é de propósito pequena e sem `lazy`: ela viaja no pedaço principal, senão ela mesma precisaria carregar.
import { useEffect } from "react";
import { ChevronLeft } from "lucide-react";
import { useEmpirePlayer } from "@/components/EmpirePlay/PlayerContext";
import { SmartImg } from "@/components/SmartImg";
import type { PreviaLancamento } from "@/lib/forum/previaLancamento";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { CABECALHO_SEGURO, ESTILO_TELA_FIXA } from "./telaFixa";

export function EsqueletoLancamento({
  previa,
  rotuloVoltar = "Fórum",
  aoFechar,
  ehVideo = false,
}: {
  previa?: PreviaLancamento;
  rotuloVoltar?: string;
  aoFechar?: () => void;
  ehVideo?: boolean;
}) {
  // Esta casca também é `fixed inset-0` opaca em z-140: enquanto ela está na tela, cobriria o player igual à página de
  // verdade. Avisar faz o mini player subir de camada e descer pro rodapé (lib/player/sobreposicao).
  const { registrarTelaCheia } = useEmpirePlayer();
  useEffect(() => registrarTelaCheia(), [registrarTelaCheia]);
  return (
    <section
      data-tela="lancamento-esqueleto"
      aria-busy="true"
      aria-label={previa?.titulo ? `Abrindo ${previa.titulo}` : "Abrindo o lançamento"}
      className="fixed inset-0 z-[140] flex min-w-0 flex-col bg-background"
      style={ESTILO_TELA_FIXA}
    >
      <header className="shrink-0 border-b border-linha bg-background/90 backdrop-blur" style={CABECALHO_SEGURO}>
        <div className="mx-auto flex h-full w-full max-w-[1100px] items-center gap-1 px-1">
          <button
            type="button"
            onClick={aoFechar}
            className={`flex min-h-11 min-w-0 shrink-0 items-center gap-0.5 px-2 text-[15px] font-bold text-destaque ${CLASSE_TOQUE}`}
          >
            <ChevronLeft aria-hidden="true" className="size-5 shrink-0" />
            <span className="min-w-0">{rotuloVoltar}</span>
          </button>
          <span className="min-w-0 flex-1 truncate text-[16px] font-bold">{previa?.titulo ?? ""}</span>
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-hidden">
        <div data-conteudo-beta="" className="mx-auto w-full min-w-0 max-w-[1100px]">
          {ehVideo ? (
            <>
              <div className="w-full bg-veu-100">
                <div className="mx-auto w-full md:max-w-[calc(60dvh*16/9)]">
                  {previa?.capa ? (
                    <SmartImg src={previa.capa} size={600} alt="" className="aspect-video w-full object-cover" />
                  ) : (
                    <div aria-hidden="true" className="aspect-video w-full animate-pulse bg-superficie-1/40" />
                  )}
                </div>
              </div>
              <div className="min-w-0 px-4 pt-3.5">
                <h1 className="max-w-full break-words text-[23px] font-extrabold leading-tight tracking-tight [overflow-wrap:anywhere]">
                  {previa?.titulo ?? ""}
                </h1>
                <p className="mt-1 break-words text-[13.5px] font-bold text-destaque">{previa?.displayArtists ?? ""}</p>
              </div>
            </>
          ) : (
            <section className="flex flex-col items-center px-4 pb-4 pt-6 text-center">
              {previa?.capa ? (
                <SmartImg src={previa.capa} size={600} alt="" className="size-[210px] rounded-[18px] object-cover" />
              ) : (
                <div aria-hidden="true" className="size-[210px] animate-pulse rounded-[18px] bg-superficie-1" />
              )}
              {previa?.titulo ? (
                <h1 className="mt-5 max-w-full break-words text-[23px] font-extrabold leading-tight tracking-tight [overflow-wrap:anywhere]">
                  {previa.titulo}
                </h1>
              ) : (
                <div aria-hidden="true" className="mt-5 h-6 w-48 animate-pulse rounded bg-superficie-1" />
              )}
              {previa?.displayArtists ? (
                <p className="mt-1 max-w-full break-words text-[13.5px] font-bold text-destaque">{previa.displayArtists}</p>
              ) : (
                <div aria-hidden="true" className="mt-2 h-4 w-32 animate-pulse rounded bg-superficie-1" />
              )}
            </section>
          )}
          <div aria-hidden="true" className="grid grid-cols-2 gap-2.5 px-4 pt-3.5">
            <div className="h-11 animate-pulse rounded-full bg-superficie-1" />
            <div className="h-11 animate-pulse rounded-full bg-superficie-1" />
          </div>
          <div aria-hidden="true" className="mx-4 mt-4 h-28 animate-pulse rounded-2xl bg-superficie-1" />
        </div>
      </div>
    </section>
  );
}
