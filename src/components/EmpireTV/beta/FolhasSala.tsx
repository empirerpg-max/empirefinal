import type { ReactNode } from "react";
import type { ProgramaTV } from "@/lib/api";
import { Folha } from "@/components/Beta/Folha";
import { EnquetesPanel } from "@/components/EmpireTV/EnquetesPanel";
import type { EnquetesTV } from "@/components/EmpireTV/useEnquetesTV";
import type { PecasSala, PresencaRowSala } from "./SalaBeta";

export type FolhaSala = "redcarpet" | "participantes" | "enquetes" | "sobre";

/** Subtítulo da folha (protótipo `openTvSheet` › `head(t, sub)`: 12,5 px, cinza). */
function Sub({ children }: { children: ReactNode }) {
  return <p className="-mt-2 mb-3 text-[12.5px] leading-snug text-texto-secundario">{children}</p>;
}

/** Data e hora do programa, como "03/12/2026 · 20:00" (ou o `data_inicio`). */
function quando(p: ProgramaTV): string {
  if (p.data_inicio) return p.data_inicio;
  return [p.data, p.horario].filter(Boolean).join(" · ");
}

/**
 * As quatro folhas da sala do Beta (protótipo `openTvSheet`): Red Carpet,
 * Participantes, Enquetes e Sobre. Cada uma é uma `Folha` (por cima do vídeo,
 * que continua tocando; voltar fecha só ela, `useHistoryOverlay`). O conteúdo
 * é o mesmo painel da versão anterior, sem mudança.
 */
export function FolhasSala({
  aberta,
  origem,
  aoFechar,
  programa,
  espectadores,
  comRedCarpet,
  pecas,
  presenca,
  presencaCarregando,
  enquetes,
  isAdmin,
  destaqueEnquete,
  onDestaqueEnqueteConsumido,
  onNovaEnquete,
  destaqueRedCarpet,
  onDestaqueRedCarpetConsumido,
}: {
  aberta: FolhaSala | null;
  origem: { x: number; y: number } | null;
  aoFechar: () => void;
  programa: ProgramaTV;
  espectadores: number | null;
  comRedCarpet: boolean;
  pecas: PecasSala;
  presenca: PresencaRowSala[];
  presencaCarregando: boolean;
  enquetes: EnquetesTV;
  isAdmin: boolean;
  destaqueEnquete: string | null;
  onDestaqueEnqueteConsumido: () => void;
  /** "＋ Nova" na folha Enquetes: fecha a folha e só depois abre a "Nova enquete" (camada antiga). */
  onNovaEnquete: () => void;
  destaqueRedCarpet: string | null;
  onDestaqueRedCarpetConsumido: () => void;
}) {
  const { RedCarpetPanel, ParticipantesPanel, SobrePanel } = pecas;
  const comum = { origem, aoFechar, movimento: "beta" as const, arrastavel: true, larga: true, classeTitulo: "text-[17px]" };
  return (
    <>
      {comRedCarpet && (
        <Folha {...comum} aberto={aberta === "redcarpet"} titulo="Red Carpet" alturaMax="max-h-[78dvh]">
          {() => (
            <>
              <Sub>
                Looks postados nesta sala (várias fotos por look, curtir, excluir o seu). O ranking dos mais curtidos é a
                base do prêmio da noite. O vídeo continua tocando atrás.
              </Sub>
              <div className="-mx-4 flex h-[52dvh] min-h-0 flex-col">
                <RedCarpetPanel
                  programa={programa}
                  highlightPostId={destaqueRedCarpet}
                  onHighlightConsumed={onDestaqueRedCarpetConsumido}
                />
              </div>
            </>
          )}
        </Folha>
      )}
      <Folha {...comum} aberto={aberta === "participantes"} titulo="Participantes" alturaMax="max-h-[75dvh]">
        {() => (
          <>
            <Sub>
              {espectadores != null ? `${espectadores.toLocaleString("pt-BR")} assistindo agora · ` : ""}% igual à que será
              creditada
            </Sub>
            <div className="-mx-3">
              <ParticipantesPanel rows={presenca} loading={presencaCarregando} />
            </div>
          </>
        )}
      </Folha>
      <Folha {...comum} aberto={aberta === "enquetes"} titulo="📊 Enquetes desta sala" alturaMax="max-h-[80dvh]">
        {(fechar) => (
          <>
            <Sub>Arquivo do chat: todas as enquetes desta transmissão, com os resultados guardados</Sub>
            <div className="-mx-4 flex min-h-0 flex-col">
              <EnquetesPanel
                programaId={programa.id}
                lista={enquetes.lista}
                carregado={enquetes.carregado}
                isAdmin={isAdmin}
                onMudou={enquetes.recarregar}
                onNova={() => fechar(onNovaEnquete)}
                destaqueId={destaqueEnquete}
                onDestaqueConsumido={onDestaqueEnqueteConsumido}
                semCabecalho
              />
            </div>
          </>
        )}
      </Folha>
      <Folha {...comum} aberto={aberta === "sobre"} titulo={programa.titulo} alturaMax="max-h-[75dvh]">
        {() => (
          <>
            <Sub>{[quando(programa), "Empire TV"].filter(Boolean).join(" · ")}</Sub>
            <div className="-mx-4">
              <SobrePanel programa={programa} semTitulo />
            </div>
          </>
        )}
      </Folha>
    </>
  );
}
