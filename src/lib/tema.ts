// Escolha do tema (fase 5 — Modo claro). Lógica pura: nada de React, nada de servidor.
// Duas chaves de aparelho:
//   empire_tema        = a escolha do jogador; sobrevive à troca de versão e ao logout.
//   empire_tema_ativo  = "claro" só quando o claro deve valer AGORA. É a única que o script
//                        do <head> lê antes da primeira pintura (ele não sabe quem está logado).
// Todo acesso ao localStorage fica em try/catch: modo privado ou storage negado cai em escuro.

export type Tema = "escuro" | "claro";
export const CHAVE_TEMA = "empire_tema";
export const CHAVE_TEMA_ATIVO = "empire_tema_ativo";

function armazenamento(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** A escolha guardada. Ausente, torta ou sem storage = escuro. */
export function temaSalvo(): Tema {
  try {
    return armazenamento()?.getItem(CHAVE_TEMA) === "claro" ? "claro" : "escuro";
  } catch {
    return "escuro";
  }
}

export function salvarTema(t: Tema): void {
  try {
    armazenamento()?.setItem(CHAVE_TEMA, t);
  } catch {
    /* storage negado: a escolha vale só nesta sessão */
  }
}

/** O tema que vale de fato: fora do Beta (versão anterior) é sempre escuro. */
export function temaEfetivo(escolha: Tema, noBeta: boolean): Tema {
  return noBeta ? escolha : "escuro";
}

/** Grava (ou apaga) a chave que o script antes da primeira pintura lê. */
export function sincronizarTemaAtivo(efetivo: Tema): void {
  try {
    const s = armazenamento();
    if (!s) return;
    if (efetivo === "claro") s.setItem(CHAVE_TEMA_ATIVO, "claro");
    else s.removeItem(CHAVE_TEMA_ATIVO);
  } catch {
    /* storage negado: sem a chave o app abre escuro, que é o padrão seguro */
  }
}

/** Classes a pôr e a tirar no <html> e no <body>. */
export function classesDoTema(efetivo: Tema): { poe: string[]; tira: string[] } {
  return efetivo === "claro" ? { poe: ["tema-claro"], tira: ["dark"] } : { poe: ["dark"], tira: ["tema-claro"] };
}
