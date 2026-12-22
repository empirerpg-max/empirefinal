import { useCallback, useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { getStoredSessionToken } from "@/components/LoginScreen";

// Admin: comentários publicados "Sem avaliação". Se o jogador escolheu errado,
// a administração informa a nota e o comentário passa a valer pontos (REGISTRO,
// nota/média e prestígio). Ver comentarioSemAvaliacaoAdminController.ts.
interface Item {
  aba: string;
  linha: number;
  topicId: string;
  jogadorId: string;
  jogador: string;
  trecho: string;
  data: string;
  titulo: string;
}

const CAMINHO = "/api/admin/comentario-sem-avaliacao";
const chave = (c: Item) => `${c.aba}:${c.linha}`;

async function chamar(body?: unknown) {
  const res = await fetch(CAMINHO, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getStoredSessionToken() || ""}`,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const json = await res.json().catch(() => null);
  if (!json?.success) throw new Error(json?.error || "Falha na operação.");
  return json;
}

export function ComentariosSemAvaliacao({ aoConverter }: { aoConverter: () => void }) {
  const [itens, setItens] = useState<Item[] | null>(null);
  const [erro, setErro] = useState("");
  const [notas, setNotas] = useState<Record<string, string>>({});
  const [ocupado, setOcupado] = useState("");

  const carregar = useCallback(() => {
    setErro("");
    chamar()
      .then((j) => setItens(j.comentarios || []))
      .catch((e: Error) => setErro(e.message));
  }, []);
  useEffect(carregar, [carregar]);

  const converter = async (c: Item) => {
    const nota = Number(notas[chave(c)]);
    setOcupado(chave(c));
    try {
      const r = await chamar({ aba: c.aba, linha: c.linha, topicId: c.topicId, jogadorId: c.jogadorId, nota });
      if (r.notaGravada) toast.success(`${c.jogador}: registrado com nota ${nota}.`);
      else toast.error("Entrou no REGISTRO, mas a nota não foi gravada no lançamento.");
      aoConverter();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setOcupado("");
      carregar();
    }
  };

  return (
    <section className="p-3 rounded-2xl bg-superficie-1 border border-linha-2 space-y-3 min-w-0">
      <h2 className="font-black uppercase text-xs tracking-widest">Comentários sem avaliação</h2>
      <p className="text-xs text-texto-secundario">
        Não valem pontos. Se o jogador escolheu errado, digite a nota e converta: entra no REGISTRO, na média e no
        prestígio.
      </p>
      {erro && <p className="text-sm text-texto-vermelho-400">{erro}</p>}
      {!itens && !erro && <Loader2 className="size-5 animate-spin" />}
      {itens?.length === 0 && <p className="text-sm text-texto-secundario">Nenhum comentário sem avaliação.</p>}
      {itens?.map((c) => {
        const k = chave(c);
        const n = Number(notas[k]);
        const valida = Number.isInteger(n) && n >= 1 && n <= 100;
        return (
          <div key={k} className="space-y-2 border-t border-linha-2 pt-3 min-w-0">
            <p className="text-sm font-bold break-words">
              {c.jogador} · {c.titulo}
            </p>
            <p className="text-xs text-texto-secundario break-words">
              {c.data} · {c.trecho}
            </p>
            <div className="flex gap-2">
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={100}
                placeholder="Nota"
                aria-label={`Nota de ${c.jogador} em ${c.titulo}`}
                value={notas[k] || ""}
                onChange={(e) => setNotas((v) => ({ ...v, [k]: e.target.value }))}
                className="w-24 min-h-11 shrink-0 rounded-full border border-linha-controle bg-superficie-2 px-4 text-sm text-foreground"
              />
              <button
                type="button"
                disabled={!!ocupado || !valida}
                onClick={() => converter(c)}
                className="flex-1 min-w-0 min-h-11 flex items-center justify-center gap-2 px-3 rounded-full bg-primary text-primary-foreground font-black text-xs uppercase disabled:opacity-50"
              >
                {ocupado === k ? (
                  <Loader2 className="size-4 shrink-0 animate-spin" />
                ) : (
                  <Check className="size-4 shrink-0" />
                )}
                <span className="truncate">Converter</span>
              </button>
            </div>
          </div>
        );
      })}
    </section>
  );
}
