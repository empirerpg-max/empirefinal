// Um lado do Wrapped (Geral, Lado A ou Lado B), com um submenu por vez.
//
// Trocar de lado ou de grupo não empurra histórico: são abas da mesma página, e
// o voltar leva para a entrada do Wrapped.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { createPortal } from "react-dom";
import { ScrollRow } from "@/components/ScrollRow";
import { useEmpirePlayer } from "@/components/EmpirePlay/PlayerContext";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import { ALTURA_MINI_PLAYER_PX } from "@/lib/casca/abas";
import { espacoParaMiniPx } from "@/lib/player/sobreposicao";
import { haptic } from "@/lib/telegram";
import { cn } from "@/lib/utils";
import type { EdicaoWrapped } from "@/lib/wrapped";
import { LADOS, montarLado, type LadoWrapped } from "@/lib/wrappedGrupos";
import { CenaCategoria, DestaqueCategoria, FolhaCategoria } from "./Categoria";
import { DiscoWrapped } from "./DiscoWrapped";
import { Aurora } from "./Palco";
import { TEXTO_ACENTO, acentoDaCena } from "./acentos";

const PILULA = "mr-2 shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-[13px] font-black transition-colors last:mr-0";
const LIGADA = "bg-wrapped-texto text-wrapped-palco";
const DESLIGADA = "bg-wrapped-texto/10 text-wrapped-texto hover:bg-wrapped-texto/20";

export function PaginaLado({ edicao, inicial, aoFechar }: { edicao: EdicaoWrapped; inicial: LadoWrapped["id"]; aoFechar: () => void }) {
  const { fechar } = useHistoryOverlay(true, aoFechar);
  const lados = LADOS.map((l) => ({ ...l, grupos: montarLado(l, edicao.categorias) })).filter((l) => l.grupos.length);
  const [ladoId, setLadoId] = useState<string>(inicial);
  const [grupoId, setGrupoId] = useState("");
  const [abertaId, setAbertaId] = useState<string | null>(null);

  const lado = lados.find((l) => l.id === ladoId) ?? lados[0]!;
  const nGrupo = Math.max(0, lado.grupos.findIndex((g) => g.id === grupoId));
  const grupo = lado.grupos[nGrupo]!;
  // A cor vem da ordem no lado inteiro: vizinhas nunca repetem, nem na virada de grupo.
  const todas = lado.grupos.flatMap((g) => g.categorias);
  const acentoDe = (id: string) => acentoDaCena(todas.findIndex((c) => c.id === id));
  const nAberta = todas.findIndex((c) => c.id === abertaId);
  const seguinte = lado.grupos[nGrupo + 1];
  const outroLado = lados[lados.indexOf(lado) + 1];

  const moldura = useRef<HTMLDivElement>(null);
  const abertura = useRef<HTMLElement>(null);
  const ir = (l: string, g = "") => {
    haptic.selection();
    setLadoId(l);
    setGrupoId(g);
  };
  // Submenu novo começa do começo dele; lado novo, do disco.
  const antes = useRef(lado.id);
  useLayoutEffect(() => {
    const m = moldura.current;
    if (!m) return;
    const virou = antes.current !== lado.id;
    antes.current = lado.id;
    m.scrollTo(0, virou ? 0 : Math.min(m.scrollTop, abertura.current?.offsetHeight ?? 0));
  }, [lado.id, grupo.id]);

  const { currentTrack, registrarTelaCheia } = useEmpirePlayer();
  useEffect(() => registrarTelaCheia(), [registrarTelaCheia]);
  const doPlayer = currentTrack ? espacoParaMiniPx(ALTURA_MINI_PLAYER_PX) : 0;

  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      ref={moldura}
      data-folha="wrapped-lado"
      className="sobre-palco fixed inset-0 z-[140] overflow-y-auto overscroll-contain bg-wrapped-palco"
      style={{ paddingBottom: `calc(env(safe-area-inset-bottom) + 1.5rem + ${doPlayer}px)` }}
    >
      <div className="sticky top-0 z-20 bg-wrapped-palco" style={{ paddingTop: "calc(env(safe-area-inset-top) + 0.5rem)" }}>
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 pb-2">
          <button
            type="button"
            onClick={() => {
              haptic.selection();
              fechar();
            }}
            aria-label="Voltar"
            className="grid size-11 shrink-0 place-items-center rounded-full bg-wrapped-texto/10 text-wrapped-texto"
          >
            <ArrowLeft className="size-5" />
          </button>
          <ScrollRow rotulo="Lados do Wrapped" selecionado={lado.id} className="min-w-0 flex-1" setas="largo">
            {lados.map((l) => (
              <button key={l.id} type="button" data-scroll-item={l.id} aria-pressed={l.id === lado.id} onClick={() => ir(l.id)} className={cn(PILULA, l.id === lado.id ? LIGADA : DESLIGADA)}>
                {l.rotulo}
              </button>
            ))}
          </ScrollRow>
        </div>
      </div>

      <header ref={abertura} className="relative overflow-hidden">
        <Aurora acento={lado.acento} altura="150px" />
        <div className="relative mx-auto max-w-3xl px-4 pb-5 pt-[118px]">
          <DiscoWrapped
            key={lado.id}
            acento={lado.acento}
            foto={todas[0]!.podio[0]?.foto}
            letra={lado.selo}
            className="absolute -right-10 top-4 w-36 min-[380px]:w-48 motion-safe:animate-[spin_14s_linear_infinite] sm:right-4 sm:w-56"
          />
          <h2 className={cn("relative text-6xl font-black leading-[0.9] tracking-[-0.045em]", TEXTO_ACENTO[lado.acento])}>{lado.rotulo}</h2>
          <p className="relative mt-3 text-sm font-bold text-wrapped-texto">{lado.quando}</p>
          <p className="relative mt-1 max-w-[24ch] text-sm text-wrapped-texto-fraco">{lado.explica}</p>
        </div>
      </header>

      <div className="sticky z-10 bg-wrapped-palco pb-2 pt-1" style={{ top: "calc(env(safe-area-inset-top) + 3.75rem)" }}>
        <div className="mx-auto max-w-3xl px-4">
          <ScrollRow rotulo={`Submenus de ${lado.rotulo}`} selecionado={grupo.id} key={lado.id}>
            {lado.grupos.map((g) => (
              <button key={g.id} type="button" data-scroll-item={g.id} aria-pressed={g.id === grupo.id} onClick={() => ir(lado.id, g.id)} className={cn(PILULA, g.id === grupo.id ? LIGADA : DESLIGADA)}>
                {g.rotulo}
              </button>
            ))}
          </ScrollRow>
        </div>
      </div>

      <main key={`${lado.id}/${grupo.id}`} className="mx-auto max-w-3xl px-4 pt-2 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300">
        <p className="mb-4 max-w-[46ch] text-sm leading-snug text-wrapped-texto-fraco">{grupo.explica}</p>
        <DestaqueCategoria ano={edicao.ano} categoria={grupo.categorias[0]!} acento={acentoDe(grupo.categorias[0]!.id)} aoAbrir={() => setAbertaId(grupo.categorias[0]!.id)} />
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {grupo.categorias.slice(1).map((c) => (
            <CenaCategoria key={c.id} categoria={c} acento={acentoDe(c.id)} aoAbrir={() => setAbertaId(c.id)} />
          ))}
        </div>

        {(seguinte || outroLado) && (
          <button
            type="button"
            data-seguinte={seguinte ? "grupo" : "lado"}
            onClick={() => (seguinte ? ir(lado.id, seguinte.id) : ir(outroLado!.id))}
            className="mt-5 flex w-full min-w-0 items-center gap-4 rounded-3xl bg-wrapped-texto/10 p-4 text-left hover:bg-wrapped-texto/20"
          >
            {!seguinte && <DiscoWrapped acento={outroLado!.acento} letra={outroLado!.selo} foto={outroLado!.grupos[0]!.categorias[0]!.podio[0]?.foto} className="w-16 shrink-0" />}
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-bold text-wrapped-texto-fraco">{seguinte ? "A seguir" : "Virar o disco"}</span>
              <span className="mt-0.5 block text-xl font-black leading-tight tracking-[-0.02em] text-wrapped-texto">{seguinte ? seguinte.rotulo : outroLado!.rotulo}</span>
            </span>
            <ArrowRight className="size-5 shrink-0 text-wrapped-texto" />
          </button>
        )}
      </main>

      {nAberta >= 0 && (
        <FolhaCategoria
          ano={edicao.ano}
          categoria={todas[nAberta]!}
          acento={acentoDe(todas[nAberta]!.id)}
          liberada={edicao.liberada}
          anterior={todas[nAberta - 1]}
          proxima={todas[nAberta + 1]}
          aoTrocar={(c) => {
            setAbertaId(c.id);
            // Quem volta encontra o submenu da categoria em que parou.
            setGrupoId(lado.grupos.find((g) => g.categorias.includes(c))!.id);
          }}
          aoFechar={() => setAbertaId(null)}
        />
      )}
    </div>,
    document.body,
  );
}
