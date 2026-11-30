import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Folha } from "@/components/Beta/Folha";
import { IconeP } from "@/components/CascaBeta/IconesPrototipo";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import { useIsAdmin } from "@/hooks/useJogador";
import { ITENS_CRIAR, SUBFOLHAS_CRIAR, type ItemCriar, type SubfolhaCriar } from "@/lib/beta/casca";
import { destinoDoItem, itensMaisDeTodos, itensSoAdmin, rotuloMaisOpcoes } from "@/lib/beta/casca-telas";

/**
 * Folha "Criar" da casca do Beta (protótipo `openCreate`): 6 cartões com
 * ícone, "Editar meus lançamentos", "Mais opções" e, para admin, "Só admin".
 * Novo álbum e Pre-save abrem a subfolha (`openCreateSub`) na mesma folha;
 * a subfolha tem entrada própria no histórico (voltar volta ao Criar).
 */
export function FolhaCriar({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }) {
  const navigate = useNavigate();
  const admin = useIsAdmin();
  const [maisAberto, setMaisAberto] = useState(false);
  const [sub, setSub] = useState<SubfolhaCriar | null>(null);
  const { fechar: fecharSub } = useHistoryOverlay(aberto && sub !== null, () => setSub(null));

  // Reabre sempre no Criar, com "Mais opções" fechado.
  useEffect(() => {
    if (!aberto) {
      setMaisAberto(false);
      setSub(null);
    }
  }, [aberto]);

  const subfolha = sub ? SUBFOLHAS_CRIAR[sub] : null;
  const mais = rotuloMaisOpcoes(maisAberto);

  return (
    <Folha
      aberto={aberto}
      titulo={subfolha ? subfolha.titulo : "Criar"}
      aoFechar={aoFechar}
      extraCabecalho={
        subfolha ? (
          <button
            type="button"
            onClick={() => fecharSub()}
            className="flex h-10 min-w-0 shrink-0 items-center rounded-full bg-[var(--p-surface2)] px-4 text-[12.5px] font-extrabold"
          >
            ‹ Criar
          </button>
        ) : undefined
      }
    >
      {(fechar) => {
        const ir = (destino: { to: string; search?: Record<string, string> }) => {
          const { to, search } = destinoDoItem(destino);
          // Fecha a folha (sai do histórico, com a subfolha junto) e só então navega; sem replace.
          fechar(() => navigate({ to, search } as never));
        };
        const tocar = (item: ItemCriar) => (item.sub ? setSub(item.sub) : ir(item));

        if (subfolha) {
          return (
            <div className="overflow-hidden rounded-[var(--p-radius)] bg-[var(--p-surface)]">
              {subfolha.itens.map((item, i) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => ir(item)}
                  className={`flex w-full min-w-0 items-center gap-3 px-3.5 py-3 text-left tracking-normal hover:bg-[var(--p-surface2)] ${
                    i > 0 ? "border-t border-[var(--p-line)]" : ""
                  }`}
                >
                  <span className="min-w-0 flex-1">
                    <b className="block truncate font-bold">{item.rotulo}</b>
                    <small className="block text-[12.5px] text-[var(--p-muted)]">{item.subtitulo}</small>
                  </span>
                  <IconeP nome="chev" className="size-[18px] shrink-0 text-[var(--p-muted)]" />
                </button>
              ))}
            </div>
          );
        }

        const linha = (item: ItemCriar) => (
          <button
            key={item.id}
            type="button"
            onClick={() => ir(item)}
            className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-[12px] tracking-normal bg-[var(--p-surface)] px-3 py-2 text-left text-[13px] font-bold"
          >
            {item.icone && <IconeP nome={item.icone} className="size-[18px] shrink-0 text-[var(--p-muted)]" />}
            <span className="min-w-0 break-words leading-[1.2]">{item.rotulo}</span>
          </button>
        );
        const soAdmin = itensSoAdmin(admin);

        return (
          <div className="-mx-1 max-h-[62vh] overflow-auto overscroll-contain px-1 pb-1">
            <div className="grid grid-cols-3 gap-2">
              {ITENS_CRIAR.principais.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => tocar(item)}
                  className="flex min-w-0 flex-col items-center gap-2 rounded-[16px] tracking-normal bg-[var(--p-surface2)] px-1.5 py-3.5 text-center text-[12.5px] font-bold leading-[1.2] active:scale-95 transition-transform"
                >
                  {item.icone && (
                    <span className="grid size-9 shrink-0 place-items-center text-[var(--p-accent)]">
                      <IconeP nome={item.icone} className="size-6 shrink-0" />
                    </span>
                  )}
                  <span className="max-w-full break-words">{item.rotulo}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => ir(ITENS_CRIAR.editar)}
              className="mt-2.5 flex w-full min-w-0 items-center gap-3 rounded-[16px] tracking-normal bg-[var(--p-surface2)] px-3.5 py-3 text-left active:scale-[0.99]"
            >
              <IconeP nome="pen" className="size-5 shrink-0 text-[var(--p-accent)]" />
              <span className="min-w-0 flex-1">
                <b className="block truncate text-[14px] font-bold">Editar meus lançamentos</b>
                <small className="block truncate text-[12px] text-[var(--p-muted)]">Capa, letra, tracklist, encarte, pre-saves</small>
              </span>
              <IconeP nome="chev" className="size-[18px] shrink-0 text-[var(--p-muted)]" />
            </button>
            <button
              type="button"
              aria-expanded={maisAberto}
              onClick={() => setMaisAberto((v) => !v)}
              className="mt-1.5 flex w-full min-w-0 items-center gap-1.5 px-1 py-3 tracking-normal text-left text-[13.5px] font-extrabold"
            >
              <span className="min-w-0 truncate">{mais.texto}</span>
              <span className="shrink-0 text-[var(--p-muted)]">{mais.contagem}</span>
              <IconeP
                nome="chev"
                className={`ml-auto size-[18px] shrink-0 text-[var(--p-muted)] transition-transform ${maisAberto ? "rotate-90" : ""}`}
              />
            </button>
            {maisAberto && (
              <>
                <div className="grid grid-cols-2 gap-1.5">{itensMaisDeTodos().map(linha)}</div>
                {soAdmin.length > 0 && (
                  <>
                    <p className="mb-1.5 mt-3 text-[11px] font-extrabold uppercase tracking-[0.06em] text-[var(--p-muted)]">
                      Só admin
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">{soAdmin.map(linha)}</div>
                  </>
                )}
              </>
            )}
          </div>
        );
      }}
    </Folha>
  );
}
