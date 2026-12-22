import { lazy, Suspense } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Disc3, DollarSign, Flame, Globe, Music, Radio, Target, Youtube } from "lucide-react";
import { ScrollRow } from "@/components/ScrollRow";
import { CronometroSemana } from "@/components/Inicio/CronometroSemana";
import { IndicadorPilula, RotuloPilula, classePilula } from "@/components/Casca/FileiraSecao";
import { ATRIBUTO_ROLAGEM_TELA } from "@/lib/casca/abas";
import { ABAS_CHARTS_BETA, type TabId } from "@/lib/charts/abas";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { haptic } from "@/lib/telegram";
import { EsqueletoTela } from "@/components/Casca/EsqueletoTela";

const AoVivoBeta = lazy(() => import("./AoVivoBeta"));
const ChartPlaylist = lazy(() => import("./ChartPlaylist").then((m) => ({ default: m.ChartPlaylist })));

// Ícone e cor de cada aba, como na barra de hoje (verde Spotify, rosa Apple Music, vermelho YouTube).
const ICONE_ABA: Record<TabId, { icone: typeof Music; cor: string }> = {
  live: { icone: Radio, cor: "text-texto-vermelho-500" },
  hot100: { icone: Flame, cor: "text-texto-vermelho-400" },
  paradas: { icone: Globe, cor: "text-texto-ambar-300" },
  spotify: { icone: Music, cor: "text-texto-esmeralda-400" },
  apple: { icone: Music, cor: "text-texto-rosado-400" },
  youtube: { icone: Youtube, cor: "text-texto-vermelho-500" },
  albums: { icone: Disc3, cor: "text-texto-ambar-400" },
  sales: { icone: DollarSign, cor: "text-texto-ceu-400" },
};

/**
 * `/charts` do Beta (protótipo `charts()`): "Charts" + "Meu Ponto", a barra da semana, a fileira de abas (`?tab=`;
 * sem `tab` = Ao vivo) e o conteúdo da aba. Chamado só quando a versão é a Beta (a rota escolhe).
 */
export default function ChartsBeta({ tab }: { tab?: TabId }) {
  const aba: TabId = tab ?? "live";
  const navigate = useNavigate();

  // Trocar de aba troca só o `?tab=`. Com camada aberta (`__overlays`) o replace apagaria a marca dela: empurra.
  const trocar = (id: TabId) => {
    if (id === aba) return;
    haptic.selection();
    const comCamada = ((window.history.state as { __overlays?: unknown[] } | null)?.__overlays?.length ?? 0) > 0;
    void navigate({ to: "/charts", search: (id === "live" ? {} : { tab: id }) as never, replace: !comCamada });
  };

  return (
    <div
      className="fixed inset-0 flex flex-col overflow-hidden bg-background text-foreground"
      style={{ top: "var(--casca-tela-topo)", bottom: "var(--casca-tela-baixo)", left: "var(--casca-esquerda)" }}
    >
      <div className="relative flex-1 overflow-y-auto overflow-x-hidden" {...{ [ATRIBUTO_ROLAGEM_TELA]: "" }} data-tela="charts-beta">
        <div className="mx-auto w-full max-w-[1100px]">
          <div className="mr-4 flex min-w-0 items-center justify-between gap-2">
            <h1 className="mx-4 mb-3 mt-1.5 min-w-0 font-['Fjalla_One'] text-[30px] font-black uppercase italic leading-[1.05] tracking-[-0.02em]">
              Charts
            </h1>
            <Link
              to="/ponto"
              onClick={() => haptic.selection()}
              className={`inline-flex min-h-11 min-w-0 shrink-0 items-center gap-1.5 rounded-full bg-superficie-2 px-4 text-[12.5px] font-extrabold ${CLASSE_TOQUE}`}
            >
              <Target aria-hidden="true" className="size-4 shrink-0" />
              <span className="truncate">Meu Ponto</span>
            </Link>
          </div>
          <CronometroSemana />
          <div data-inv="CH-ge-1">
          <ScrollRow rotulo="Abas do Charts" selecionado={aba} className="mb-1">
            {ABAS_CHARTS_BETA.map((a, i) => (
              <div
                key={a.id}
                data-scroll-item={a.id}
                className={`shrink-0 ${i === 0 ? "pl-4" : ""} ${i === ABAS_CHARTS_BETA.length - 1 ? "pr-4" : "pr-2"}`}
              >
                <button
                  type="button"
                  aria-pressed={a.id === aba}
                  onClick={() => trocar(a.id)}
                  data-inv={a.id === "spotify" ? "CH-ge-5" : undefined}
                  className={classePilula(a.id === aba)}
                >
                  <IndicadorPilula ativa={a.id === aba} grupo="charts" />
                  <RotuloPilula>
                    <span className="inline-flex items-center gap-1.5">
                      {(() => {
                        const { icone: Icone, cor } = ICONE_ABA[a.id];
                        return <Icone aria-hidden="true" className={`size-3.5 shrink-0 ${a.id === aba ? "" : cor}`} />;
                      })()}
                      {a.rotulo}
                    </span>
                  </RotuloPilula>
                </button>
              </div>
            ))}
          </ScrollRow>
          </div>
          <Suspense fallback={<EsqueletoTela forma="lista" abas={false} raiz="div" />}>
            {aba === "live" ? <AoVivoBeta /> : <ChartPlaylist key={aba} aba={aba} />}
          </Suspense>
        </div>
      </div>
    </div>
  );
}
