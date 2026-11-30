import { useEffect, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Folha } from "@/components/Beta/Folha";
import { useIsAdmin } from "@/hooks/useJogador";
import { haptic } from "@/lib/telegram";
import {
  CRIAR_EDITAR,
  CRIAR_PRINCIPAIS,
  CRIAR_SUB,
  itensMais,
  type ItemCriar,
} from "@/lib/casca/criar";

type Sub = "album" | "presave";

// O router grava a string "1" como "%221%22" na URL (JSON, para não virar
// número); número puro sai "novo=1" (a rota /social valida como número).
const paraUrl = (search?: Record<string, string>) =>
  Object.fromEntries(Object.entries(search ?? {}).map(([k, v]) => [k, /^\d+$/.test(v) ? Number(v) : v]));
const TITULO_SUB: Record<Sub, string> = { album: "Novo álbum", presave: "Pre-save" };

/**
 * Folha "Criar" da casca do Beta (spec 5.7.1): 6 principais em 3×2, "Editar
 * meus lançamentos", "Mais opções" que abre dentro da folha e subfolhas
 * (Novo álbum, Pre-save) que trocam o conteúdo da MESMA camada — sem nova
 * entrada no histórico, então o voltar do celular fecha a folha inteira.
 * Item que muda de tela usa `fechar(depois)` (a entrada da folha sai antes
 * de navegar; ver useHistoryOverlay).
 */
export function FolhaCriar({
  aberto,
  aoFechar,
  aoVincularArtista,
}: {
  aberto: boolean;
  aoFechar: () => void;
  aoVincularArtista: () => void;
}) {
  const router = useRouter();
  const admin = useIsAdmin();
  const [sub, setSub] = useState<Sub | null>(null);
  const [maisAberto, setMaisAberto] = useState(false);

  // Cada abertura começa na raiz, com "Mais opções" recolhido.
  useEffect(() => {
    if (aberto) return;
    setSub(null);
    setMaisAberto(false);
  }, [aberto]);

  const mais = itensMais(admin);
  const maisComuns = mais.filter((i) => !i.soAdmin);
  const maisAdmin = mais.filter((i) => i.soAdmin);

  const tocar = (item: ItemCriar, fechar: (depois?: () => void) => void) => {
    if (item.emBreve) return;
    const d = item.destino;
    haptic.selection();
    if (d.tipo === "sub") {
      setSub(d.sub);
      return;
    }
    if (d.tipo === "vincularArtista") {
      fechar(aoVincularArtista);
      return;
    }
    fechar(() => {
      void router.navigate({ to: d.to as any, search: paraUrl(d.search) as any });
    });
  };

  return (
    <Folha
      aberto={aberto}
      titulo={sub ? TITULO_SUB[sub] : "Criar"}
      aoFechar={aoFechar}
      larga
      alturaMax="max-h-[62dvh]"
      arrastavel
      voltar={sub ? { rotulo: "Criar", aoVoltar: () => setSub(null) } : undefined}
    >
      {(fechar) =>
        sub ? (
          <div className="space-y-2">
            {CRIAR_SUB[sub].map((item) => (
              <ItemLinha key={item.id} item={item} aoTocar={() => tocar(item, fechar)} />
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              {CRIAR_PRINCIPAIS.map((item) => {
                const Icone = item.icone;
                const abreSub = item.destino.tipo === "sub";
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-criar={item.id}
                    onClick={() => tocar(item, fechar)}
                    className="min-w-0 min-h-[76px] flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-linha bg-superficie-1 px-1.5 py-2 text-center active:scale-[0.97] transition-transform"
                  >
                    <Icone className="size-5 shrink-0 text-destaque" aria-hidden="true" />
                    <span className="max-w-full min-w-0 line-clamp-2 break-words text-[12.5px] font-semibold leading-tight">
                      {item.rotulo}
                      {abreSub && <span aria-hidden="true"> ›</span>}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-criar={CRIAR_EDITAR.id}
              onClick={() => tocar(CRIAR_EDITAR, fechar)}
              className="w-full min-w-0 min-h-12 flex items-center gap-2.5 rounded-2xl border border-linha bg-superficie-1 px-3 text-left active:scale-[0.99] transition-transform"
            >
              <CRIAR_EDITAR.icone className="size-5 shrink-0 text-destaque" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">{CRIAR_EDITAR.rotulo}</span>
              <ChevronRight className="size-5 shrink-0 text-texto-secundario" aria-hidden="true" />
            </button>

            <button
              type="button"
              aria-expanded={maisAberto}
              onClick={() => setMaisAberto((v) => !v)}
              className="w-full min-w-0 min-h-11 flex items-center gap-2 rounded-2xl px-2 text-left text-texto-secundario"
            >
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">Mais opções ({mais.length})</span>
              <ChevronDown
                className={`size-5 shrink-0 transition-transform ${maisAberto ? "rotate-180" : ""}`}
                aria-hidden="true"
              />
            </button>

            {maisAberto && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  {maisComuns.map((item) => (
                    <ItemCompacto key={item.id} item={item} aoTocar={() => tocar(item, fechar)} />
                  ))}
                </div>
                {maisAdmin.length > 0 && (
                  <div className="space-y-2">
                    <p className="px-1 text-[10.5px] font-semibold uppercase tracking-wider text-texto-secundario">
                      Só admin
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {maisAdmin.map((item) => (
                        <ItemCompacto key={item.id} item={item} aoTocar={() => tocar(item, fechar)} />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )
      }
    </Folha>
  );
}

/** Item das "Mais opções" (2 colunas, alvo ≥ 44 px; Cinema desabilitado "em breve"). */
function ItemCompacto({ item, aoTocar }: { item: ItemCriar; aoTocar: () => void }) {
  const Icone = item.icone;
  return (
    <button
      type="button"
      data-criar={item.id}
      disabled={item.emBreve}
      onClick={aoTocar}
      className="min-w-0 min-h-11 flex items-center gap-2 rounded-xl border border-linha bg-superficie-1 px-2.5 py-1.5 text-left active:scale-[0.98] transition-transform disabled:opacity-50 disabled:active:scale-100"
    >
      <Icone className="size-4 shrink-0 text-destaque" aria-hidden="true" />
      <span className="min-w-0 flex-1 line-clamp-2 break-words text-[13px] font-medium leading-tight">
        {item.rotulo}
      </span>
      {item.emBreve && (
        <span className="shrink-0 rounded-full bg-superficie-2 px-1.5 py-0.5 text-[10px] font-semibold text-texto-secundario">
          em breve
        </span>
      )}
    </button>
  );
}

/** Item de subfolha (lista de 1 coluna). */
function ItemLinha({ item, aoTocar }: { item: ItemCriar; aoTocar: () => void }) {
  const Icone = item.icone;
  return (
    <button
      type="button"
      data-criar={item.id}
      onClick={aoTocar}
      className="w-full min-w-0 min-h-12 flex items-center gap-2.5 rounded-2xl border border-linha bg-superficie-1 px-3 text-left active:scale-[0.99] transition-transform"
    >
      <Icone className="size-5 shrink-0 text-destaque" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate text-sm font-semibold">{item.rotulo}</span>
      <ChevronRight className="size-5 shrink-0 text-texto-secundario" aria-hidden="true" />
    </button>
  );
}
