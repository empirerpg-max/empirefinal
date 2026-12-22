// "Reportar conteúdo errado" do ⋯ da página do lançamento: o mesmo envio do Beta (`useBeta().reportar`, que já anexa tela,
// rota e versão); o texto leva o título, o artista e o id do lançamento para a moderação achar o item.
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Folha } from "@/components/Beta/Folha";
import { useBeta } from "@/hooks/useBeta";
import { CLASSE_TOQUE } from "@/lib/movimento";

const MAX = 2000;

export function FolhaReportarLancamento({ aberto, aoFechar, rotuloTipo, titulo, artista, idLancamento }: { aberto: boolean; aoFechar: () => void; rotuloTipo: string; titulo: string; artista: string; idLancamento: string }) {
  const { reportar } = useBeta();
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  useEffect(() => {
    if (!aberto) return;
    setTexto("");
    setErro("");
    setEnviando(false);
  }, [aberto]);
  return (
    <Folha aberto={aberto} titulo="Reportar conteúdo errado" aoFechar={aoFechar} movimento="beta">
      {(fechar) => {
        const enviar = async () => {
          if (enviando || !texto.trim()) return;
          setEnviando(true);
          setErro("");
          const r = await reportar({ texto: `[Conteúdo errado] ${rotuloTipo} "${titulo}" (${artista}) · id ${idLancamento}\n${texto.trim()}`, incluirTecnico: false });
          setEnviando(false);
          if (r.ok) {
            toast.success("Recebido! A moderação vai olhar.");
            fechar();
          } else setErro(r.erro);
        };
        return (
          <div className="space-y-3">
            <p className="break-words text-[13px] text-texto-secundario">
              {rotuloTipo} · {titulo}
              {artista ? ` · ${artista}` : ""}
            </p>
            <label className="block">
              <span className="mb-1 block px-1 text-sm font-bold">O que está errado?</span>
              <textarea
                value={texto}
                maxLength={MAX}
                onChange={(e) => setTexto(e.target.value)}
                rows={4}
                className="w-full rounded-2xl border border-border bg-muted/40 px-3 py-2 text-sm outline-none focus:border-primary/50"
              />
            </label>
            {erro && (
              <p role="alert" className="break-words text-[13px] text-queda">
                {erro}
              </p>
            )}
            <button
              type="button"
              disabled={enviando || !texto.trim()}
              onClick={() => void enviar()}
              className={`min-h-11 w-full min-w-0 rounded-full bg-destaque px-4 text-[14.5px] font-extrabold text-background disabled:opacity-50 ${CLASSE_TOQUE}`}
            >
              {enviando ? "Enviando..." : "Enviar"}
            </button>
          </div>
        );
      }}
    </Folha>
  );
}
