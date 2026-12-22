// Pilha de páginas de lançamento abertas umas por cima das outras (fase 2+3, Task 17): cada uma é uma camada
// (`useHistoryOverlay` dentro de `PaginaLancamento`), então cada voltar fecha só a de cima. Usada pelo Fórum e pela
// rota do álbum. Álbum antigo nunca entra na pilha: `aoAntigo` leva à tela de álbum antigo de hoje.
import { useState } from "react";
import type { RefLancamento } from "@/lib/forum/topico";
import type { AbrirLancamento } from "./PaginaLancamento";

export function usePilhaLancamento(inicial: RefLancamento[], aoAntigo: (r: RefLancamento) => void) {
  const [pilha, setPilha] = useState<RefLancamento[]>(inicial);
  const abrir: AbrirLancamento = (r, opcoes) => {
    if (r.origem === "antigo") return aoAntigo(r);
    setPilha((p) => (opcoes?.noLugar ? [...p.slice(0, -1), r] : [...p, r]));
  };
  /** Fecha a página `i` e todas as de cima. */
  const fecharDe = (i: number) => setPilha((p) => p.slice(0, i));
  return { pilha, setPilha, abrir, fecharDe };
}
