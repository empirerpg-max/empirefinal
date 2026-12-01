import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useBeta } from "@/hooks/useBeta";
import { MOTIVOS_VOLTA, ROTULO_MOTIVO, type MotivoVolta } from "@/lib/beta/regras";
import { Folha } from "./Folha";
import { BOTAO_PRI_BETA, BOTAO_SEC_BETA, CAMPO_BETA } from "./FolhaReportar";
import { CLASSE_TOQUE } from "@/lib/movimento";

/**
 * Folha "Voltar para a versão anterior?". No Beta tem o desenho do protótipo
 * (frase de abertura, motivos em pílulas, Ficar no Beta | Voltar agora) e o
 * movimento novo; fora dele, a de hoje.
 */
export function FolhaVoltarVersao({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }) {
  const { trocarVersao, estado } = useBeta();
  const beta = estado.versao === "beta";
  const [motivo, setMotivo] = useState<MotivoVolta | null>(null);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (!aberto) return;
    setMotivo(null);
    setTexto("");
    setEnviando(false);
    setErro("");
  }, [aberto]);

  return (
    <Folha
      aberto={aberto}
      titulo="Voltar para a versão anterior?"
      aoFechar={aoFechar}
      movimento={beta ? "beta" : undefined}
    >
      {(fechar) => {
        const voltarAgora = async () => {
          setEnviando(true);
          setErro("");
          const ok = await trocarVersao("anterior", {
            motivo: motivo ?? undefined,
            texto: texto.trim() || undefined,
          });
          setEnviando(false);
          if (ok) toast.success("Pronto! Você está na versão anterior.");
          else setErro("Não deu para voltar agora. Tente de novo.");
        };
        if (beta) {
          return (
            <div className="min-w-0">
              <p id="voltar-motivo-titulo" className="-mt-1.5 mb-3 text-[12.5px] leading-snug text-texto-secundario">
                Tudo o que você fez continua lá. Se quiser, conte por que está voltando (opcional):
              </p>
              {/* Pílulas do protótipo (.chip); escolha única, tocar de novo desmarca. */}
              <div role="radiogroup" aria-labelledby="voltar-motivo-titulo" className="flex flex-wrap gap-x-2">
                {MOTIVOS_VOLTA.map((m) => {
                  const marcado = motivo === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={marcado}
                      onClick={() => setMotivo(marcado ? null : m)}
                      className={`relative flex min-h-11 min-w-0 max-w-full items-center px-3.5 text-[13px] font-bold before:absolute before:inset-x-0 before:inset-y-[3.5px] before:rounded-full before:content-[''] [&>*]:relative ${CLASSE_TOQUE} ${
                        marcado ? "text-background before:bg-foreground" : "before:bg-folha-2"
                      }`}
                    >
                      <span className="truncate">{ROTULO_MOTIVO[m]}</span>
                    </button>
                  );
                })}
              </div>
              <label htmlFor="voltar-texto" className="mt-2.5 block text-[13px] font-bold">
                Quer contar mais? (opcional)
              </label>
              <textarea
                id="voltar-texto"
                value={texto}
                maxLength={500}
                onChange={(e) => setTexto(e.target.value)}
                rows={3}
                className={`${CAMPO_BETA} mt-1.5 min-h-16 resize-y`}
              />
              {erro && (
                <p role="alert" className="mt-2 text-[13px] text-queda">
                  {erro}
                </p>
              )}
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" onClick={() => fechar()} className={BOTAO_SEC_BETA}>
                  <span className="truncate">Ficar no Beta</span>
                </button>
                <button type="button" disabled={enviando} onClick={voltarAgora} className={BOTAO_PRI_BETA}>
                  <span className="truncate">{enviando ? "Voltando…" : "Voltar agora"}</span>
                </button>
              </div>
            </div>
          );
        }
        return (
        <div className="space-y-3">
          <div role="radiogroup" aria-label="Motivo" className="rounded-2xl bg-muted/40 border border-border overflow-hidden divide-y divide-border">
            {MOTIVOS_VOLTA.map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={motivo === m}
                // tocar de novo desmarca (o motivo é opcional)
                onClick={() => setMotivo(motivo === m ? null : m)}
                className="w-full min-w-0 min-h-11 flex items-center gap-3 px-3 text-left"
              >
                <span
                  className={`shrink-0 size-5 rounded-full border-2 grid place-items-center ${motivo === m ? "border-primary" : "border-muted-foreground/50"}`}
                  aria-hidden="true"
                >
                  {motivo === m && <span className="size-2.5 rounded-full bg-primary" />}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-bold">{ROTULO_MOTIVO[m]}</span>
              </button>
            ))}
          </div>

          <label className="block">
            <span className="block px-1 mb-1 text-sm font-bold">Quer contar mais? (opcional)</span>
            <textarea
              value={texto}
              maxLength={500}
              onChange={(e) => setTexto(e.target.value)}
              rows={3}
              className="w-full rounded-2xl border border-border bg-muted/40 px-3 py-2 text-sm outline-none focus:border-primary/50"
            />
          </label>

          {erro && <p role="alert" className="px-1 text-sm text-destructive">{erro}</p>}

          <div className="flex gap-2">
            <button
              type="button"
              disabled={enviando}
              onClick={voltarAgora}
              className="flex-1 min-w-0 min-h-11 px-3 rounded-2xl bg-primary text-primary-foreground text-sm font-bold disabled:opacity-40 active:scale-[0.98] transition-transform"
            >
              <span className="block truncate">Voltar agora</span>
            </button>
            <button
              type="button"
              onClick={() => fechar()}
              className="flex-1 min-w-0 min-h-11 px-3 rounded-2xl bg-muted text-foreground text-sm font-bold active:scale-[0.98] transition-transform"
            >
              <span className="block truncate">Ficar no Beta</span>
            </button>
          </div>
        </div>
        );
      }}
    </Folha>
  );
}
