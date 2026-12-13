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

/** Cor da barra do celular (`<meta name="theme-color">`) em cada tema. O escuro é a que o app sempre teve. */
export const COR_BARRA: Record<Tema, string> = { escuro: "#000000", claro: "#f6f5fc" };

/**
 * Põe o tema efetivo no documento: classes no <html> e no <body> (o `dark` mora nos DOIS), a chave que o
 * script do <head> lê e a cor da barra do celular. Idempotente; nunca lança.
 */
export function aplicarTemaNoDocumento(efetivo: Tema): void {
  try {
    if (typeof document === "undefined") return;
    const { poe, tira } = classesDoTema(efetivo);
    for (const el of [document.documentElement, document.body]) {
      if (!el) continue;
      el.classList.remove(...tira);
      el.classList.add(...poe);
    }
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", COR_BARRA[efetivo]);
  } catch {
    /* documento estranho: o tema só não muda */
  }
  sincronizarTemaAtivo(efetivo);
}

/**
 * Script do <head> (texto, roda antes da primeira pintura): lê a chave "ativo" e, se for claro, troca as
 * classes do <html> já, e as do <body> + a barra assim que existirem (o <body> não existe quando o <head> roda).
 * Nunca lança: qualquer falha deixa o app escuro, que é o padrão.
 */
export const SCRIPT_TEMA_INICIAL = `(function(){try{
if(localStorage.getItem(${JSON.stringify(CHAVE_TEMA_ATIVO)})!=="claro")return;
var d=document.documentElement;
d.classList.remove("dark");d.classList.add("tema-claro");
function corpo(){try{
var b=document.body;if(b){b.classList.remove("dark");b.classList.add("tema-claro");}
var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",${JSON.stringify(COR_BARRA.claro)});
}catch(e){}}
corpo();
document.addEventListener("DOMContentLoaded",corpo);
}catch(e){}})();`;
