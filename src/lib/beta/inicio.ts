// Início do Beta ("Para você"): regras puras usadas pela tela.
import type { Versao } from "./regras";

/** Campos do programa da Empire TV (/api/tv/programas) que a Início usa. */
export interface ProgramaTv {
  id?: string;
  titulo: string;
  /** dd/mm/yyyy, horário de Brasília */
  data?: string;
  /** HH:MM, horário de Brasília */
  horario?: string;
  duracao_min?: number;
  finalizado?: boolean;
  /** Sinal da própria programação (status "Transmitindo" ou janela de horário). */
  ao_vivo?: boolean;
  status?: string;
  /** Quantos assistem agora (presença na sala da TV). */
  espectadores?: number;
}

/** "23 assistindo" quando há gente na sala; `null` com 0, vazio ou valor inválido. */
export function textoAssistindo(espectadores: number | undefined): string | null {
  if (typeof espectadores !== "number" || !Number.isFinite(espectadores) || espectadores < 1) return null;
  return `${Math.floor(espectadores).toLocaleString("pt-BR")} assistindo`;
}

/** Contagem curta da faixa Ao vivo do protótipo ("1,2 mil", "23"); null sem ninguém na sala. */
export function contagemCurta(espectadores: number | undefined): string | null {
  if (typeof espectadores !== "number" || !Number.isFinite(espectadores) || espectadores < 1) return null;
  return new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 }).format(Math.floor(espectadores));
}

/** dd/mm/yyyy + HH:MM de Brasília (UTC−3, sem horário de verão) → ms UTC; NaN se inválido. */
function inicioMs(p: ProgramaTv): number {
  const d = p.data?.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const h = p.horario?.match(/^(\d{1,2}):(\d{2})$/);
  if (!d || !h) return NaN;
  return Date.UTC(Number(d[3]), Number(d[2]) - 1, Number(d[1]), Number(h[1]) + 3, Number(h[2]));
}

/** Programa no ar agora; com mais de um, o de início mais recente. */
export function programaAoVivo(programas: ProgramaTv[], agoraMs: number): ProgramaTv | null {
  let melhor: ProgramaTv | null = null;
  let melhorInicio = -Infinity;
  for (const p of programas) {
    if (p.finalizado) continue;
    const ini = inicioMs(p);
    let noAr: boolean;
    if (p.ao_vivo !== undefined) {
      noAr = p.ao_vivo === true || p.status?.toLowerCase() === "transmitindo";
    } else if (p.status?.toLowerCase() === "transmitindo") {
      noAr = true;
    } else {
      // Resposta antiga, sem o sinal: janela de horário, só com duração explícita.
      const dur = p.duracao_min && p.duracao_min > 0 ? p.duracao_min : 0;
      noAr = Number.isFinite(ini) && dur > 0 && ini <= agoraMs && agoraMs < ini + dur * 60000;
    }
    if (!noAr) continue;
    const ordem = Number.isFinite(ini) ? ini : -Infinity;
    if (melhor === null || ordem > melhorInicio) {
      melhor = p;
      melhorInicio = ordem;
    }
  }
  return melhor;
}

/** Aba Premiações (Beta): o que está aberto agora. */
export const PREMIACOES_ABERTAS: readonly { rotulo: string; to: string }[] = [
  { rotulo: "Indicar", to: "/premiacoes/indicar" },
  { rotulo: "Votação", to: "/premiacoes/votacao" },
  { rotulo: "Inscrição em festival", to: "/festivais/inscricao" },
];

export const SEUS_PREMIOS: { rotulo: string; to: string } = { rotulo: "Prêmios já ganhos", to: "/premiacoes" };

// ---- Boas-vindas ao Beta (Task 4) ----

/** Onde ficou cada coisa (texto do protótipo). `icone` é a chave do ícone na folha. */
export const ITENS_BOAS_VINDAS: readonly { icone: string; titulo: string; onde: string }[] = [
  { icone: "tv", titulo: "Empire TV, Turnês e Premiações", onde: "Início › abas no topo" },
  { icone: "archive", titulo: "Acervo (agora Imprensa)", onde: "Social › Imprensa" },
  { icone: "pen", titulo: "Gestão e Pre-save", onde: "botão ＋ Criar" },
  { icone: "user", titulo: "Perfil, Ponto, Market, Premiações", onde: "sua foto, no topo" },
  { icone: "forum", titulo: "Fórum", onde: "aba própria na barra de baixo" },
];

/** A folha abre sozinha só no Beta, na 1ª vez, sem "Vendo como" e se não foi fechada nesta sessão. */
export function deveMostrarBoasVindas(e: {
  versao: Versao;
  boasVindasVistas: boolean;
  impersonando: boolean;
  jaFechadaNestaSessao: boolean;
  /** Chave "pendente" no aparelho: já foi fechada, só falta o POST (reenvio). */
  pendente: boolean;
}): boolean {
  return e.versao === "beta" && !e.boasVindasVistas && !e.impersonando && !e.jaFechadaNestaSessao && !e.pendente;
}
