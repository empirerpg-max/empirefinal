import { useState, type CSSProperties, type MouseEvent } from "react";
import { motion } from "motion/react";
import { SmartImg } from "@/components/SmartImg";
import { IconeProto } from "@/components/Casca/IconeProto";
import { TextoTroca } from "@/components/Movimento/TextoTroca";
import { useMovimento } from "@/hooks/useMovimento";
import { haptic } from "@/lib/telegram";
import { CLASSE_TOQUE, DESFOQUE, SEM_DESFOQUE, DURACAO, CURVA_SAIDA, MOLA } from "@/lib/movimento";
import { fracaoTocada, type ControlesPlayer, type LayoutPlayer } from "@/lib/player/layout";
import { posicaoMiniPlayer } from "@/lib/player/sobreposicao";
import { useEmpirePlayer } from "@/components/EmpirePlay/PlayerContext";
import { ALTURA_BARRA_PLAYER_PX, ALTURA_MINI_PLAYER_PX } from "@/lib/casca/abas";
import { Equalizador } from "./Equalizador";
import { MenuFaixa } from "./MenuFaixa";

/** Capa da faixa (quadrada); sem capa, o degradê roxo com a nota musical. */
export function CapaFaixa({ capa, titulo, tamanho, className = "" }: { capa: string | null; titulo: string; tamanho: number; className?: string }) {
  const semCapa = (
    <div className="grid size-full place-items-center bg-gradient-to-br from-destaque/70 to-folha text-texto-principal-80">
      <IconeProto nome="music" className="size-[45%]" />
    </div>
  );
  return (
    <div className={`shrink-0 overflow-hidden bg-folha ${className}`}>
      {capa ? <SmartImg src={capa} size={tamanho} alt={titulo} className="size-full object-cover" fallback={semCapa} /> : semCapa}
    </div>
  );
}

/**
 * Mini player do Beta (protótipo `.mini` + `renderMini()`).
 * - Flutuante (celular/tablet): 54 px, raio 14, opaco, com sombra; no celular
 *   8 px das bordas e 6 px acima da barra de 5 abas; no tablet à direita do
 *   trilho, 12 px das bordas.
 * - Barra (computador): de ponta a ponta, 84 px, colada embaixo, com o
 *   progresso centralizado (36% da largura).
 * Tocar em qualquer lugar fora de ⏸/⋯ abre o "Tocando agora". Para o leitor
 * de tela e o teclado, capa + título são um `<button>` de verdade ("Abrir
 * player: título — artista"), irmão de ⏸/▶ e ⋯ (folha da faixa), todos com
 * alvo ≥ 44 px; a caixa de fora só repassa o toque nas folgas entre eles.
 */
export function MiniPlayerBeta({
  c,
  layout,
  aoAbrir,
  celular = false,
  sobreAbas = false,
}: {
  c: ControlesPlayer;
  layout: LayoutPlayer;
  aoAbrir(): void;
  /** Flutuante no celular (8 px das bordas); senão o do tablet (à direita do trilho, 12 px). */
  celular?: boolean;
  /** Celular com a barra de 5 abas embaixo: o mini fica 6 px acima dela (sem ela, 12 px da borda). */
  sobreAbas?: boolean;
}) {
  const mov = useMovimento();
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const barra = layout === "barra";
  const fracao = fracaoTocada(c.tempo, c.duracao);

  // Com tela cheia aberta por cima (página de lançamento etc.), o mini sobe de camada e
  // desce pro rodapé — senão fica coberto, ou flutuando onde a barra de abas não está.
  const { sobreTelaCheia } = useEmpirePlayer();
  const lugar = posicaoMiniPlayer({ barra, sobreAbas, sobreTelaCheia });
  const posicao: CSSProperties = barra
    ? { left: 0, right: 0, bottom: lugar.bottom, height: ALTURA_BARRA_PLAYER_PX, zIndex: lugar.zIndex }
    : celular
      ? { left: 8, right: 8, bottom: lugar.bottom, height: ALTURA_MINI_PLAYER_PX, zIndex: lugar.zIndex }
      : {
          left: sobreTelaCheia ? 12 : "calc(var(--casca-esquerda) + 12px)",
          right: 12,
          bottom: lugar.bottom,
          height: ALTURA_MINI_PLAYER_PX,
          zIndex: lugar.zIndex,
        };

  // Sobe com desfoque (com "reduzir movimento", só opacidade).
  const entrada = mov.reduzir
    ? mov.entrada
    : {
        initial: { opacity: 0, y: 16, filter: DESFOQUE },
        animate: {
          opacity: 1,
          y: 0,
          filter: SEM_DESFOQUE,
          transition: { y: MOLA, opacity: { duration: DURACAO.folha, ease: CURVA_SAIDA }, filter: { duration: DURACAO.folha, ease: CURVA_SAIDA } },
          transitionEnd: { filter: "none" },
        },
      };

  const abrir = () => {
    haptic.selection();
    aoAbrir();
  };
  const semAbrir = (f: (e: MouseEvent<HTMLButtonElement>) => void) => (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    f(e);
  };

  return (
    <>
      <motion.div
        data-player-beta={layout}
        onClick={abrir}
        initial={entrada.initial as any}
        animate={entrada.animate as any}
        style={posicao}
        className={`fixed flex cursor-pointer items-center overflow-hidden bg-folha-2 text-foreground has-[[data-abrir-player]:focus-visible]:ring-2 has-[[data-abrir-player]:focus-visible]:ring-destaque ${
          barra ? "gap-4 border-t border-linha px-6" : "gap-2.5 rounded-[14px] px-2 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.45)]"
        }`}
      >
        {/* Mesmo espaçamento da caixa de fora (o -mx-1 compensa o px-1): o desenho não muda; o anel de foco fica na caixa. */}
        <button
          type="button"
          data-abrir-player=""
          aria-label={`Abrir player: ${c.faixa.titulo} — ${c.faixa.artista}`}
          onClick={semAbrir(abrir)}
          className={`-mx-1 flex min-w-0 flex-1 items-center self-stretch px-1 text-left outline-none ${barra ? "gap-4" : "gap-2.5"}`}
        >
          <CapaFaixa capa={c.capa} titulo={c.faixa.titulo} tamanho={barra ? 112 : 76} className={`rounded-[8px] ${barra ? "size-14" : "size-[38px]"}`} />
          <span className="min-w-0 flex-1 leading-[1.45]">
            <b className="block truncate text-[13px] font-bold">
              <Equalizador tocando={c.tocando} />
              {c.faixa.titulo}
            </b>
            <small className="block truncate text-[11.5px] text-texto-secundario">{c.faixa.artista}</small>
          </span>
        </button>
        <button
          type="button"
          aria-label={c.tocando ? "Pausar" : "Tocar"}
          onClick={semAbrir(() => {
            haptic.light();
            c.alternar();
          })}
          // Alvo de 44 px que cresce só para a esquerda (o desenho de 36 px fica no lugar):
          // assim sobram 10 px (16 no computador) entre os alvos de ⏸ e ⋯.
          className={`-ml-2 flex size-11 shrink-0 items-center justify-end rounded-full pr-2 ${CLASSE_TOQUE}`}
        >
          <TextoTroca chave={c.tocando ? "pausar" : "tocar"}>
            <IconeProto nome={c.tocando ? "pause" : "play"} className="size-5" />
          </TextoTroca>
        </button>
        <button
          type="button"
          aria-label="Opções da faixa"
          aria-haspopup="dialog"
          onClick={semAbrir((e) => {
            haptic.selection();
            const r = e.currentTarget.getBoundingClientRect();
            setMenu({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
          })}
          // Alvo de 44 px que cresce só para a direita (até a borda do mini).
          className={`-mr-2 flex size-11 shrink-0 items-center justify-start rounded-full pl-2 ${CLASSE_TOQUE}`}
        >
          <IconeProto nome="more" className="size-5" />
        </button>
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute h-0.5 rounded-[2px] bg-linha ${
            barra ? "bottom-3.5 left-1/2 w-[36%] -translate-x-1/2" : "inset-x-2.5 bottom-[3px]"
          }`}
        >
          <i className="block h-full rounded-[2px] bg-foreground" style={{ width: `${fracao * 100}%` }} />
        </span>
      </motion.div>
      <MenuFaixa c={c} aberto={menu !== null} aoFechar={() => setMenu(null)} origem={menu} />
    </>
  );
}
