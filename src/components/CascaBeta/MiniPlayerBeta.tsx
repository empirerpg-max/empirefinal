import { useState } from "react";
import { Disc, Maximize2, SkipForward, X } from "lucide-react";
import { SmartImg } from "@/components/SmartImg";
import { ActionSheet, type AcaoMenu } from "@/components/ActionSheet";
import { haptic } from "@/lib/telegram";
import { useTamanhoCasca } from "./NavegacaoBeta";
import { IconeOpcoes, IconePausar, IconeTocar } from "./IconesPrototipo";

/**
 * Mini player do Beta no visual do protótipo (só monta na versão beta; a
 * anterior continua com o mini player de hoje, em MusicPlayer.tsx).
 *
 * Celular: 54 px, 8 px dos lados, 6 px acima da barra de baixo, raio 14,
 * fundo --p-surface2, barra de progresso de 2 px. Tablet: flutua a 12 px do
 * chão, depois do trilho. Computador: barra fixa de 84 px na largura toda.
 *
 * Funções de hoje: tocar no mini abre o player; ⏸/▶ no próprio mini; próxima
 * faixa, abrir o player e fechar no ⋯ (ActionSheet, voltar fecha só a folha).
 */
export function MiniPlayerBeta({
  titulo,
  artista,
  capa,
  tocando,
  progresso,
  aoExpandir,
  aoTocarPausar,
  aoProxima,
  aoFechar,
}: {
  titulo: string;
  artista: string;
  capa?: string;
  tocando: boolean;
  /** 0 a 1. */
  progresso: number;
  aoExpandir: () => void;
  aoTocarPausar: () => void;
  aoProxima: (() => void) | null;
  aoFechar: () => void;
}) {
  const tamanho = useTamanhoCasca();
  const [menu, setMenu] = useState(false);
  const computador = tamanho === "computador";

  const acoes: AcaoMenu[] = [
    ...(aoProxima ? [{ id: "proxima", rotulo: "Próxima faixa", icone: SkipForward, aoEscolher: aoProxima }] : []),
    { id: "abrir", rotulo: "Abrir player", icone: Maximize2, aoEscolher: aoExpandir },
    { id: "fechar", rotulo: "Fechar player", icone: X, aoEscolher: aoFechar },
  ];

  const posicao: React.CSSProperties =
    tamanho === "celular"
      ? { left: 8, right: 8, bottom: "calc(var(--casca-baixo, 74px) + 6px)", height: 54 }
      : tamanho === "tablet"
        ? { left: "calc(var(--casca-esquerda, 92px) + 12px)", right: 12, bottom: "calc(12px + env(safe-area-inset-bottom))", height: 54 }
        : { left: 0, right: 0, bottom: 0, height: 84 };

  const pct = `${Math.max(0, Math.min(1, progresso)) * 100}%`;

  return (
    <>
      <div
        data-mini-player-beta
        className={`fixed z-[100] flex items-center overflow-hidden bg-[var(--p-surface2)] text-[var(--p-fg)] ${
          computador ? "gap-4 border-t border-[var(--p-line)] px-6" : "gap-2.5 rounded-[14px] px-2"
        }`}
        style={{
          ...posicao,
          boxShadow: computador ? undefined : "0 8px 24px -8px rgba(0,0,0,.45)",
          paddingBottom: computador ? "env(safe-area-inset-bottom)" : undefined,
        }}
      >
        <button
          type="button"
          aria-label="Abrir player"
          onClick={() => {
            haptic.light();
            aoExpandir();
          }}
          className={`flex h-full min-w-0 flex-1 items-center text-left ${computador ? "gap-4" : "gap-2.5"}`}
        >
          <span
            className={`relative shrink-0 overflow-hidden rounded-[8px] bg-[var(--p-bg)] ${computador ? "size-14" : "size-[38px]"}`}
          >
            {capa ? (
              <SmartImg
                src={capa}
                size={300}
                alt=""
                className="size-full object-cover"
                fallback={
                  <span className="grid size-full place-items-center">
                    <Disc className="size-5 text-[var(--p-play)]" aria-hidden="true" />
                  </span>
                }
              />
            ) : (
              <span className="grid size-full place-items-center">
                <Disc className="size-5 text-[var(--p-play)]" aria-hidden="true" />
              </span>
            )}
          </span>
          <span className="min-w-0 flex-1">
            <b className="flex min-w-0 items-center text-[13px] font-bold">
              {tocando && (
                <span className="p-eq" aria-label="tocando">
                  <i />
                  <i />
                  <i />
                </span>
              )}
              <span className="truncate">{titulo}</span>
            </b>
            <small className="block truncate text-[11.5px] text-[var(--p-muted)]">{artista}</small>
          </span>
        </button>
        {/* Alvos de 40 px com o desenho de 36 do protótipo (⏸ e ⋯ a 10 px um do outro). */}
        <div className="-mx-0.5 flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            aria-label={tocando ? "Pausar" : "Tocar"}
            onClick={() => {
              haptic.light();
              aoTocarPausar();
            }}
            className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-white/5"
          >
            {tocando ? <IconePausar className="size-5 shrink-0" /> : <IconeTocar className="size-5 shrink-0" />}
          </button>
          <button
            type="button"
            aria-label="Opções da faixa"
            aria-haspopup="dialog"
            onClick={() => {
              haptic.selection();
              setMenu(true);
            }}
            className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-white/5"
          >
            <IconeOpcoes className="size-5 shrink-0" />
          </button>
        </div>
        <span
          aria-hidden="true"
          className={`absolute h-0.5 overflow-hidden rounded-sm bg-[var(--p-line)] ${
            computador ? "bottom-3.5 left-1/2 w-[36%] -translate-x-1/2" : "inset-x-2.5 bottom-[3px]"
          }`}
        >
          <i className="block h-full rounded-sm bg-[var(--p-fg)]" style={{ width: pct }} />
        </span>
      </div>
      <ActionSheet aberto={menu} titulo={titulo} acoes={acoes} aoFechar={() => setMenu(false)} />
    </>
  );
}
