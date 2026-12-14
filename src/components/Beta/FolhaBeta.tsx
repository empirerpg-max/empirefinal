import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { BookOpen, Bug, ChevronLeft, ChevronRight, CircleHelp, Palette, Undo2, type LucideIcon } from "lucide-react";
import { useBeta } from "@/hooks/useBeta";
import { useTema } from "@/hooks/useTema";
import { Folha } from "./Folha";
import { FolhaAparencia } from "./FolhaAparencia";
import { FolhaReportar } from "./FolhaReportar";
import { FolhaVoltarVersao } from "./FolhaVoltarVersao";

// Abrir a folha de fora do topo ("Abrir o Beta test" do tutorial): a CascaBeta ouve este evento.
export { EVENTO_ABRIR_FOLHA_BETA } from "@/lib/beta/regras";

const LINHA = "w-full min-w-0 min-h-11 flex items-center gap-3 px-3 py-2 text-left active:bg-muted transition-colors";

/** Linha da folha no Beta (protótipo: ícone de 30 px colorido, título, linha de apoio e ›). */
function LinhaBeta({
  icone: Icone,
  corIcone,
  titulo,
  apoio,
  onClick,
}: {
  icone: LucideIcon;
  corIcone: string;
  titulo: string;
  apoio: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full min-w-0 min-h-11 flex items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-folha-2"
    >
      <span className={`grid size-[30px] shrink-0 place-items-center rounded-[8px] ${corIcone}`}>
        <Icone className="size-[17px]" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        {/* Quebra em duas linhas em vez de cortar com "…": numa tela de 320 px "Voltar para a versão anterior" não cabe
            numa linha só, e texto cortado não é aceitável (a linha pode crescer de altura; a palavra não pode sumir). */}
        <span className="block break-words text-sm font-bold">{titulo}</span>
        <span className="block break-words text-[12.5px] text-texto-secundario">{apoio}</span>
      </span>
      <ChevronRight className="size-[18px] shrink-0 text-texto-secundario" aria-hidden="true" />
    </button>
  );
}

/** Menu do selo BETA. Reportar abre POR CIMA (voltar fecha só ela); Voltar à anterior troca no mesmo toque. */
export function FolhaBeta({
  aberto,
  aoFechar,
  origem,
}: {
  aberto: boolean;
  aoFechar: () => void;
  /** Centro do selo tocado (só usado na casca do Beta: a folha nasce dali). */
  origem?: { x: number; y: number } | null;
}) {
  const { estado } = useBeta();
  const router = useRouter();
  const [reportar, setReportar] = useState(false);
  const [voltar, setVoltar] = useState(false);
  const [aparencia, setAparencia] = useState(false);
  const { tema } = useTema();

  return (
    <>
      <Folha
        aberto={aberto}
        titulo="Você está no Beta test"
        aoFechar={aoFechar}
        // Movimento novo (6.23) só na casca do Beta; na versão anterior, o de antes.
        movimento={estado.versao === "beta" ? "beta" : undefined}
        origem={origem}
        antesDoTitulo={
          estado.versao === "beta" ? (
            // Selo amarelo do protótipo (.betaPill), só ao lado do título.
            <span className="shrink-0 rounded-full bg-fundo-ambar-500 px-2 py-[5px] text-[10.5px] font-bold leading-none tracking-[0.08em] text-sobre-ambar">
              BETA
            </span>
          ) : undefined
        }
      >
        {(fechar) =>
          estado.versao === "beta" ? (
            // Visual do protótipo; mesmas ações da versão anterior.
            <>
              <p className="-mt-1.5 mb-3.5 text-[12.5px] leading-snug text-texto-secundario">
                Esta é a versão nova do Empire Hub. Seus artistas, lançamentos e comentários são os mesmos nas duas
                versões.
              </p>
              <div className="min-w-0 overflow-hidden rounded-[18px] divide-y divide-linha">
                <LinhaBeta
                  icone={CircleHelp}
                  corIcone="bg-fundo-ambar-500 text-sobre-ambar"
                  titulo="Reportar um problema"
                  apoio="Conte o que aconteceu; a tela atual vai junto"
                  onClick={() => setReportar(true)}
                />
                <LinhaBeta
                  icone={BookOpen}
                  corIcone="bg-destaque text-texto-sobre-midia"
                  titulo="Como usar"
                  apoio="Tutorial das duas versões"
                  // muda de tela: só depois que a entrada da folha saiu do histórico;
                  // aberta no próprio Como usar ("Abrir o Beta test"), só fecha (sem /tutorial repetido)
                  onClick={() =>
                    router.state.location.pathname === "/tutorial"
                      ? fechar()
                      : fechar(() => router.navigate({ to: "/tutorial" }))
                  }
                />
                <LinhaBeta
                  icone={Palette}
                  corIcone="bg-folha-2 text-foreground"
                  titulo="Aparência"
                  apoio={tema === "claro" ? "Claro" : "Original"}
                  onClick={() => setAparencia(true)}
                />
                {estado.podeVoltar && (
                  <LinhaBeta
                    icone={ChevronLeft}
                    corIcone="bg-folha-2 text-foreground"
                    titulo="Voltar para a versão anterior"
                    apoio="Você pode voltar ao Beta quando quiser"
                    // troca no mesmo toque: a folha nova reaproveita a entrada desta
                    onClick={() => {
                      fechar();
                      setVoltar(true);
                    }}
                  />
                )}
              </div>
            </>
          ) : (
          <div className="rounded-2xl bg-muted/40 border border-border overflow-hidden divide-y divide-border">
            <button type="button" onClick={() => setReportar(true)} className={LINHA}>
              <Bug className="size-[18px] shrink-0" />
              <span className="min-w-0 flex-1 truncate text-sm font-bold">Reportar um problema</span>
            </button>
            <button
              type="button"
              // muda de tela: só depois que a entrada da folha saiu do histórico
              onClick={() => fechar(() => router.navigate({ to: "/tutorial" }))}
              className={LINHA}
            >
              <BookOpen className="size-[18px] shrink-0" />
              <span className="min-w-0 flex-1 truncate text-sm font-bold">Como usar</span>
            </button>
            {estado.podeVoltar && (
              <button
                type="button"
                // troca no mesmo toque: a folha nova reaproveita a entrada desta
                onClick={() => {
                  fechar();
                  setVoltar(true);
                }}
                className={LINHA}
              >
                <Undo2 className="size-[18px] shrink-0" />
                <span className="min-w-0 flex-1 truncate text-sm font-bold">Voltar para a versão anterior</span>
              </button>
            )}
          </div>
          )
        }
      </Folha>
      <FolhaReportar aberto={reportar} aoFechar={() => setReportar(false)} />
      <FolhaAparencia aberto={aparencia} aoFechar={() => setAparencia(false)} />
      <FolhaVoltarVersao aberto={voltar} aoFechar={() => setVoltar(false)} />
    </>
  );
}
