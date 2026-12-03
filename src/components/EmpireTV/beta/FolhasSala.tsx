import type { ReactNode } from "react";
import type { ProgramaTV } from "@/lib/api";
import { Folha } from "@/components/Beta/Folha";
import { EnquetesPanel } from "@/components/EmpireTV/EnquetesPanel";
import type { EnquetesTV } from "@/components/EmpireTV/useEnquetesTV";
import { quandoPrograma } from "@/lib/tv/quandoPrograma";
import type { PecasSala, PresencaRowSala } from "./SalaBeta";

export type FolhaSala = "redcarpet" | "participantes" | "enquetes" | "sobre" | "minha";

/** Prestígio "Assistir TV": quem chega a 90% (backend/src/controllers/tvController.ts, `presencaPct >= 90`). */
export const PCT_PRESTIGIO_TV = 90;

/** Subtítulo da folha (protótipo `openTvSheet` › `head(t, sub)`: 12,5 px, cinza). */
function Sub({ children }: { children: ReactNode }) {
  return <p className="-mt-2 mb-3 text-[12.5px] leading-snug text-texto-secundario">{children}</p>;
}

/** "1h14" ou "48 min" (protótipo: "Presente em 74 de 120 minutos"; o total não vem da API). */
function tempo(seg: number): string {
  const min = Math.floor(seg / 60);
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}`;
}

/**
 * As folhas da sala do Beta (protótipo `openTvSheet`): Red Carpet,
 * Participantes, Enquetes, Sobre e "Sua participação" (a pílula da faixa). Cada uma é uma `Folha` (por cima do vídeo,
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
  meuPct,
  minhaLinha,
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
  /** % do jogador (a mesma que vai para a planilha); null enquanto carrega. */
  meuPct: number | null;
  /** Linha de presença do jogador (tempo assistido), se já existe. */
  minhaLinha: PresencaRowSala | null;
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
                beta
              />
            </div>
          </>
        )}
      </Folha>
      <Folha {...comum} aberto={aberta === "sobre"} titulo={programa.titulo} alturaMax="max-h-[75dvh]">
        {() => (
          <>
            <Sub>{[quandoPrograma(programa), "Empire TV"].filter(Boolean).join(" · ")}</Sub>
            <div className="-mx-4">
              <SobrePanel programa={programa} semTitulo />
            </div>
          </>
        )}
      </Folha>
      <Folha
        {...comum}
        aberto={aberta === "minha"}
        titulo={meuPct == null ? "Sua participação" : `Sua participação: ${meuPct}%`}
        alturaMax="max-h-[75dvh]"
      >
        {() => {
          const falta = meuPct == null ? null : Math.max(0, PCT_PRESTIGIO_TV - meuPct);
          return (
            <>
              <Sub>
                Medida pelo tempo em que você esteve na sala ou no mini player. É o mesmo número que vai para a planilha no
                fim.
              </Sub>
              <div className="mb-3 overflow-hidden rounded-2xl bg-folha-2">
                <div className="px-3.5 py-3">
                  <b className="block text-[14px] font-bold">
                    {minhaLinha ? `Presente por ${tempo(minhaLinha.watched_seconds)}` : "Sua presença ainda não foi contada"}
                  </b>
                  <small className="mt-0.5 block text-[12px] leading-snug text-texto-secundario">
                    Conta o tempo com a sala aberta ou o mini player tocando, entre o Início e o Término do evento marcados
                    pelo admin. Somam todas as vezes que você entrou. Mensagens no chat não entram na porcentagem.
                  </small>
                </div>
              </div>
              <div className="rounded-2xl border border-linha bg-superficie-1 px-3.5 py-3">
                <b className="block text-[13px] font-bold">
                  {falta == null
                    ? `Prestígio "Assistir TV" a partir de ${PCT_PRESTIGIO_TV}%`
                    : falta > 0
                      ? `Faltam ${falta}% para o prestígio "Assistir TV"`
                      : `Você chegou a ${PCT_PRESTIGIO_TV}%: o prestígio "Assistir TV" sai no fim`}
                </b>
                <p className="mt-1 text-[12.5px] leading-snug text-texto-secundario">
                  Quem chega a {PCT_PRESTIGIO_TV}% ganha o prestígio, como hoje. Fique com a sala ou o mini player aberto até o
                  Término.
                </p>
              </div>
            </>
          );
        }}
      </Folha>
    </>
  );
}
