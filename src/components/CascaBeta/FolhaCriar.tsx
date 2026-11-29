import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ChevronDown, ChevronRight, Pencil } from "lucide-react";
import { Folha } from "@/components/Beta/Folha";
import { useIsAdmin } from "@/hooks/useJogador";
import { ITENS_CRIAR, type ItemCriar } from "@/lib/beta/casca";
import { destinoDoItem, itensMaisVisiveis, rotuloMaisOpcoes } from "@/lib/beta/casca-telas";

/** Folha "Criar" da casca nova do Beta: 6 atalhos, editar e "Mais opções". */
export function FolhaCriar({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }) {
  const navigate = useNavigate();
  const admin = useIsAdmin();
  const [maisAberto, setMaisAberto] = useState(false);
  const mais = itensMaisVisiveis(admin);

  // Reabre sempre com "Mais opções" fechado.
  useEffect(() => {
    if (!aberto) setMaisAberto(false);
  }, [aberto]);

  return (
    <Folha aberto={aberto} titulo="Criar" aoFechar={aoFechar}>
      {(fechar) => {
        const ir = (item: ItemCriar) => {
          const { to, search } = destinoDoItem(item);
          // Fecha a folha (sai do histórico) e só então navega; sem replace.
          fechar(() => navigate({ to, search } as never));
        };
        return (
          <div className="max-h-[62dvh] overflow-y-auto space-y-3">
            <div className="grid grid-cols-3 gap-2">
              {ITENS_CRIAR.principais.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => ir(item)}
                  className="min-w-0 min-h-14 px-1 py-2 rounded-2xl bg-muted text-xs font-semibold text-center active:scale-95 transition-transform"
                >
                  <span className="block min-w-0 px-1 leading-tight line-clamp-2">{item.rotulo}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => ir(ITENS_CRIAR.editar)}
              className="flex w-full min-w-0 min-h-10 items-center gap-2 px-3 rounded-xl bg-muted/60 text-sm active:scale-[0.99]"
            >
              <Pencil className="size-4 shrink-0" />
              <span className="min-w-0 flex-1 truncate text-left">Editar meus lançamentos</span>
              <ChevronRight className="size-4 shrink-0" />
            </button>
            <button
              type="button"
              aria-expanded={maisAberto}
              onClick={() => setMaisAberto((v) => !v)}
              className="flex w-full min-w-0 min-h-10 items-center gap-2 px-3 rounded-xl border border-border text-sm font-semibold"
            >
              <span className="min-w-0 flex-1 truncate text-left">{rotuloMaisOpcoes(admin)}</span>
              <ChevronDown className={`size-4 shrink-0 transition-transform ${maisAberto ? "rotate-180" : ""}`} />
            </button>
            {maisAberto && (
              <div className="grid grid-cols-2 gap-2">
                {mais.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => ir(item)}
                    className="min-w-0 min-h-11 px-2 py-2 rounded-xl bg-muted/60 text-sm text-left active:scale-95 transition-transform"
                  >
                    <span className="block min-w-0 px-1 leading-tight line-clamp-2">{item.rotulo}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      }}
    </Folha>
  );
}
