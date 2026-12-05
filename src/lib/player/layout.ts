// Regras puras do player de música do Beta (mini, barra do computador e o ⋯ da faixa).
import type { TamanhoCasca } from "../casca/abas";

/** Celular/tablet: mini flutuante (protótipo `.mini`); computador: barra de ponta a ponta. */
export type LayoutPlayer = "flutuante" | "barra";

export function layoutPlayer(t: TamanhoCasca): LayoutPlayer {
  return t === "computador" ? "barra" : "flutuante";
}

export type ItemMenuFaixa = "playlist" | "salvar" | "forum" | "compartilhar" | "reportar" | "proxima" | "fechar";

/**
 * Itens do ⋯ da faixa, na ordem do protótipo (`ACTIONS.faixa`) com
 * "Compartilhar" (fase 2, P9) antes de "Reportar", mais "Próxima faixa" e "Fechar
 * player" no fim (P8: saíram do mini). "Abrir discussão no Fórum" só quando a
 * faixa tem tópico; "Próxima faixa" só quando há fila.
 */
export function itensMenuFaixa(i: { temForum: boolean; temProxima: boolean }): ItemMenuFaixa[] {
  const itens: ItemMenuFaixa[] = ["playlist", "salvar"];
  if (i.temForum) itens.push("forum");
  itens.push("compartilhar", "reportar");
  if (i.temProxima) itens.push("proxima");
  itens.push("fechar");
  return itens;
}

/**
 * O que as peças do player do Beta (mini, barra, "Tocando agora", ⋯) precisam
 * do `MusicPlayer`: a faixa, o estado do áudio e as ações. O `<audio>`, o
 * player do YouTube e toda a lógica continuam no `MusicPlayer`.
 */
export type ControlesPlayer = {
  faixa: import("../../components/EmpirePlay/MusicPlayer").PlayableTrack;
  capa: string | null;
  tocando: boolean;
  tempo: number;
  duracao: number;
  carregando: boolean;
  /** Erro do áudio: null sem erro; "" com erro sem detalhe; senão o detalhe (ex.: "HTTP 403"). */
  erroAudio: string | null;
  /** Há outra faixa na fila (o ⋯ mostra "Próxima faixa"). */
  temProxima: boolean;
  alternar(): void;
  proxima(): void;
  anterior(): void;
  buscar(s: number): void;
  fechar(): void;
  reportarErrado(): void;
};

/** "m:ss" (o mesmo formato do player de hoje). */
export function formatarTempo(segundos: number): string {
  if (isNaN(segundos) || segundos < 0) return "0:00";
  const m = Math.floor(segundos / 60);
  const s = Math.floor(segundos % 60);
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

/** Fração tocada (0–1) para as barras de progresso. */
export function fracaoTocada(tempo: number, duracao: number): number {
  if (!duracao || !isFinite(duracao) || duracao <= 0) return 0;
  return Math.min(1, Math.max(0, tempo / duracao));
}
