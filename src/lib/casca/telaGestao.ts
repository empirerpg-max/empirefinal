// Qual tela NOVA do Beta a rota `/empire-play/gestao` mostra, e a trava que impede a rota de
// trocar a `Gestao.tsx` por uma tela nova debaixo do jogador.
//
// A rota decide o componente a cada render. Um atalho do Criar que mora na Gestão de hoje
// (`?acao=editar`, `faixa-album`, `performance`…) abre a `Gestao.tsx`; aplicado o atalho, a rota
// tira o `?acao=` da URL e, só com o `acao` da URL, a decisão passaria a dar uma tela nova — a
// Gestão (com o editor aberto e o que a pessoa digitou) sumiria. Por isso a escolha tem duas
// metades: `telaNovaDoCaso` (o que a URL pede) e `travaAtalho` (enquanto a Gestão mostra um atalho
// do Criar, a URL deixa de mandar). A trava vale por geração da Gestão e por aba: remontar a
// Gestão (novo atalho do Criar) ou trocar o `?tab=` solta, e a tela nova volta.

export type TelaNova = "musica" | "video" | "album" | "painel";

/** O que a URL pede, sem memória. `null` = a `Gestao.tsx` (versão anterior, atalhos de modal). */
export function telaNovaDoCaso(a: { beta: boolean; tab?: string; acao?: string }): TelaNova | null {
  if (!a.beta) return null;
  if (a.tab === "musica" || a.tab === "video") return a.acao ? null : a.tab;
  // Álbum: qualquer `?tab=album`. `retroativo` e `substituir` são modos da MESMA tela nova.
  if (a.tab === "album") return "album";
  // Painel de entrada: sem `tab` e sem `acao` (o `?nome=` não conta).
  if (!a.tab && !a.acao) return "painel";
  return null;
}

export type TravaAtalho = { geracao: number; tab?: string } | null;

/**
 * Atalho do Criar em andamento na Gestão. Liga quando a URL pede a Gestão POR TER um `?acao=`
 * (o editor, a faixa de álbum…); fica ligada depois de o `?acao=` sair da URL; solta quando a
 * Gestão remonta (`geracao`) ou a aba (`?tab=`) muda. Pura: a rota guarda o resultado num `useRef`.
 */
export function travaAtalho(
  anterior: TravaAtalho,
  agora: { beta: boolean; tela: TelaNova | null; acao?: string; geracao: number; tab?: string },
): TravaAtalho {
  if (!agora.beta) return null;
  if (agora.tela === null && agora.acao) return { geracao: agora.geracao, tab: agora.tab };
  if (anterior && anterior.geracao === agora.geracao && anterior.tab === agora.tab) return anterior;
  return null;
}
