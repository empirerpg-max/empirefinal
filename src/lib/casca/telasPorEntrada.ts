// Tela de cada entrada do histórico (`__TSR_index` → pathname), guardada na
// sessão pela casca do Beta (sobrevive a recarregar). Lida também pelo
// "Voltar" das subtelas (useVoltarPara).
import type { TelasPorEntrada } from "./abas";

const CHAVE_TELAS = "casca-telas-por-entrada";

export function lerTelas(): TelasPorEntrada {
  try {
    const t = JSON.parse(sessionStorage.getItem(CHAVE_TELAS) || "{}");
    return t && typeof t === "object" ? (t as TelasPorEntrada) : {};
  } catch {
    return {};
  }
}

export function guardarTelas(t: TelasPorEntrada) {
  try {
    sessionStorage.setItem(CHAVE_TELAS, JSON.stringify(t));
  } catch {
    // sem armazenamento: só perde o rótulo depois de recarregar ("Voltar")
  }
}
