import type { ReactNode } from "react";
import type { ProgramaTV } from "@/lib/api";
import { Folha } from "@/components/Beta/Folha";
import { EnquetesPanel } from "@/components/EmpireTV/EnquetesPanel";
import type { EnquetesTV } from "@/components/EmpireTV/useEnquetesTV";
import type { PecasSala, PresencaRowSala } from "./SalaBeta";

export type FolhaSala = "redcarpet" | "participantes" | "minha" | "enquetes" | "sobre";

/** Subtítulo da folha (protótipo `openTvSheet` › `head(t, sub)`: 12,5 px, cinza). */
function Sub({ children }: { children: ReactNode }) {
  return <p className="-mt-2 mb-3 text-[12.5px] leading-snug text-texto-secundario">{children}</p>;
}

/** Data e hora do programa, como "03/12/2026 · 20:00" (ou o `data_inicio`). */
function quando(p: ProgramaTV): string {
  if (p.data_inicio) return p.data_inicio;
  return [p.data, p.horario].filter(Boolean).join(" · ");
}

/** O que as seções da sala recebem (nas folhas e na coluna do computador). */
export type PropsSecoesSala = {
  programa: ProgramaTV;
  espectadores: number | null;
  comRedCarpet: boolean;
  pecas: PecasSala;
  presenca: PresencaRowSala[];
  presencaCarregando: boolean;
  /** % da própria pessoa (a linha `?jogador_id=` que o círculo já lê); `null` enquanto carrega. */
  meuPct: number | null;
  meusMinutos: number;
  enquetes: EnquetesTV;
  isAdmin: boolean;
  destaqueEnquete: string | null;
  onDestaqueEnqueteConsumido: () => void;
  /** "＋ Nova" na seção Enquetes: na folha, fecha a folha e só depois abre a "Nova enquete" (camada antiga). */
  onNovaEnquete: () => void;
  destaqueRedCarpet: string | null;
  onDestaqueRedCarpetConsumido: () => void;
};

/** Título de cada seção (o da folha; na coluna, só o de "Sua participação", que não tem aba). */
export function tituloSecao(secao: FolhaSala, p: { programa: ProgramaTV; meuPct: number | null }): string {
  if (secao === "redcarpet") return "Red Carpet";
  if (secao === "participantes") return "Participantes";
  if (secao === "enquetes") return "📊 Enquetes desta sala";
  if (secao === "sobre") return p.programa.titulo;
  return p.meuPct == null ? "Sua participação" : `Sua participação: ${p.meuPct}%`;
}

/**
 * Conteúdo de uma seção da sala: o mesmo painel da versão anterior, sem
 * mudança. Mostrado dentro da `Folha` (celular) ou dentro da coluna da direita
 * (computador e tablet, sem folhas: `emColuna`, que ocupa a altura da coluna).
 * `fechar`: o `fechar` da folha (a "Nova enquete" só abre depois que ela fecha).
 */
export function ConteudoSecao({
  secao,
  emColuna = false,
  fechar,
  ...p
}: PropsSecoesSala & { secao: FolhaSala; emColuna?: boolean; fechar?: (depois?: () => void) => void }) {
  const { RedCarpetPanel, ParticipantesPanel, SobrePanel } = p.pecas;
  if (secao === "redcarpet") {
    if (!p.comRedCarpet) return null;
    return (
      <>
        <Sub>
          Looks postados nesta sala (várias fotos por look, curtir, excluir o seu). O ranking dos mais curtidos é a
          base do prêmio da noite. O vídeo continua tocando atrás.
        </Sub>
        <div className={`-mx-4 flex min-h-0 flex-col ${emColuna ? "flex-1" : "h-[52dvh]"}`}>
          <RedCarpetPanel
            programa={p.programa}
            highlightPostId={p.destaqueRedCarpet}
            onHighlightConsumed={p.onDestaqueRedCarpetConsumido}
            variante="beta"
          />
        </div>
      </>
    );
  }
  if (secao === "participantes") {
    return (
      <>
        <Sub>
          {p.espectadores != null ? `${p.espectadores.toLocaleString("pt-BR")} assistindo agora · ` : ""}% igual à que será
          creditada
        </Sub>
        <div className="-mx-3">
          <ParticipantesPanel rows={p.presenca} loading={p.presencaCarregando} />
        </div>
      </>
    );
  }
  if (secao === "minha") {
    const { meuPct, meusMinutos } = p;
    return (
      <>
        <Sub>
          Medida pelo tempo em que você esteve na sala ou no mini player. É o mesmo número que vai para a planilha no
          fim.
        </Sub>
        {meuPct != null && (
          <>
            <div className="mb-3 divide-y divide-linha overflow-hidden rounded-[14px] bg-folha-2">
              <div className="px-3.5 py-3">
                <b className="block text-[14px]">{`Presente em ${meusMinutos} ${meusMinutos === 1 ? "minuto" : "minutos"}`}</b>
                <small className="mt-0.5 block text-[12px] leading-snug text-texto-secundario">
                  Conta o tempo com a sala aberta ou o mini player tocando, com a tela ligada, entre o Início e o
                  Término do evento marcados pelo admin. Somam todas as vezes que você entrou.
                </small>
              </div>
            </div>
            <div className="rounded-[14px] bg-folha-2 px-3.5 py-3">
              {meuPct >= 90 ? (
                <b className="block text-[13px]">Você já garantiu o prestígio "Assistir TV"</b>
              ) : (
                <>
                  <b className="block text-[13px]">{`Faltam ${90 - meuPct}% para o prestígio "Assistir TV"`}</b>
                  <p className="mt-1 text-[12px] leading-snug text-texto-secundario">
                    Quem chega a 90% ganha o prestígio, como hoje. Fique com a sala ou o mini player aberto até o
                    Término.
                  </p>
                </>
              )}
            </div>
          </>
        )}
      </>
    );
  }
  if (secao === "enquetes") {
    return (
      <>
        <Sub>Arquivo do chat: todas as enquetes desta transmissão, com os resultados guardados</Sub>
        <div className="-mx-4 flex min-h-0 flex-col">
          <EnquetesPanel
            programaId={p.programa.id}
            lista={p.enquetes.lista}
            carregado={p.enquetes.carregado}
            isAdmin={p.isAdmin}
            onMudou={p.enquetes.recarregar}
            onNova={() => (fechar ? fechar(p.onNovaEnquete) : p.onNovaEnquete())}
            destaqueId={p.destaqueEnquete}
            onDestaqueConsumido={p.onDestaqueEnqueteConsumido}
            semCabecalho
          />
        </div>
      </>
    );
  }
  return (
    <>
      <Sub>{[quando(p.programa), "Empire TV"].filter(Boolean).join(" · ")}</Sub>
      <div className="-mx-4">
        <SobrePanel programa={p.programa} semTitulo />
      </div>
    </>
  );
}

/** Altura máxima de cada folha (protótipo `openTvSheet`). */
const ALTURA_FOLHA: Record<FolhaSala, string> = {
  redcarpet: "max-h-[78dvh]",
  participantes: "max-h-[75dvh]",
  minha: "max-h-[75dvh]",
  enquetes: "max-h-[80dvh]",
  sobre: "max-h-[75dvh]",
};
const ORDEM: FolhaSala[] = ["redcarpet", "participantes", "minha", "enquetes", "sobre"];

/**
 * As folhas da sala do Beta (protótipo `openTvSheet`): Red Carpet,
 * Participantes, Sua participação, Enquetes e Sobre. Cada uma é uma `Folha`
 * (por cima do vídeo, que continua tocando; voltar fecha só ela,
 * `useHistoryOverlay`). O conteúdo é o `ConteudoSecao` (o mesmo da coluna do
 * computador). No computador e no tablet a sala não usa folhas (`aberta` = null).
 */
export function FolhasSala({
  aberta,
  origem,
  aoFechar,
  ...p
}: PropsSecoesSala & {
  aberta: FolhaSala | null;
  origem: { x: number; y: number } | null;
  aoFechar: () => void;
}) {
  const comum = { origem, aoFechar, movimento: "beta" as const, arrastavel: true, larga: true, classeTitulo: "text-[17px]" };
  return (
    <>
      {ORDEM.filter((s) => s !== "redcarpet" || p.comRedCarpet).map((s) => (
        <Folha key={s} {...comum} aberto={aberta === s} titulo={tituloSecao(s, p)} alturaMax={ALTURA_FOLHA[s]}>
          {(fechar) => <ConteudoSecao secao={s} fechar={fechar} {...p} />}
        </Folha>
      ))}
    </>
  );
}
