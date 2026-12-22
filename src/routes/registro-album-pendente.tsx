import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { BackButton } from "@/components/BackButton";
import { getStoredSessionToken } from "@/components/LoginScreen";
import { ComentariosSemAvaliacao } from "@/components/MeuImperio/ComentariosSemAvaliacao";

// Admin: linhas extras de álbum ("ÁLBUNS - 6 E 10" etc.) que não entraram em
// REGISTRO na hora do comentário. Reenviar grava de novo; descartar tira da lista.
export const Route = createFileRoute("/registro-album-pendente")({
  head: () => ({ meta: [{ title: "Registro de álbuns pendente — Empire Hub" }] }),
  component: RegistroAlbumPendente,
});

interface ItemRetro {
  chave: string;
  album: string;
  jogador: string;
  faixas: number | null;
  categoria: string | null;
  jaGravado: boolean;
}

interface ItemFila {
  chave: string;
  quando: string;
  jogador: string;
  album: string;
  categoria: string;
  liberado: boolean;
}

interface Pendencia {
  id: string;
  jogador: string;
  categoria: string;
  album: string;
  criadoEm: string;
}

const CAMINHO = "/api/admin/registro-album-faixas";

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

function RegistroAlbumPendente() {
  const [lista, setLista] = useState<Pendencia[] | null>(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState("");
  const [retro, setRetro] = useState<ItemRetro[]>([]);
  const [fila, setFila] = useState<ItemFila[]>([]);

  const carregar = () => {
    setErro("");
    chamar()
      .then((j) => {
        setLista(j.pendencias || []);
        setRetro(j.retroativo || []);
        setFila(j.fila || []);
      })
      .catch((e: Error) => setErro(e.message));
  };
  useEffect(carregar, []);

  const agir = async (id: string, acao: "reenviar" | "descartar") => {
    setOcupado(id);
    try {
      await chamar({ id, acao });
      toast.success(acao === "reenviar" ? "Gravado em REGISTRO." : "Descartado.");
      setLista((l) => (l || []).filter((p) => p.id !== id));
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setOcupado("");
    }
  };

  const aGravar = retro.filter((r) => !r.jaGravado && r.categoria);
  const gravarRetro = async () => {
    setOcupado("retro");
    try {
      const r = await chamar({ acao: "retroativo" });
      toast.success(`Retroativo: ${r.gravados} gravados, ${r.pendentes} pendentes.`);
      carregar();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setOcupado("");
    }
  };

  return (
    <div className="min-h-screen p-4 space-y-4">
      <div className="flex items-center gap-2 min-w-0">
        <BackButton />
        <h1 className="flex-1 min-w-0 truncate font-black uppercase text-sm tracking-widest">
          Registro de álbuns pendente
        </h1>
      </div>
      <p className="text-xs text-texto-principal-60">
        Linhas de categoria de álbum (1º mês) que falharam ao entrar em REGISTRO. O comentário do
        jogador já está salvo; aqui você só reenvia a linha extra.
      </p>

      {erro && <p className="text-sm text-texto-vermelho-400">{erro}</p>}

      {/* A conversão grava em REGISTRO e pode deixar pendência nova: recarrega a tela. */}
      <ComentariosSemAvaliacao aoConverter={carregar} />

      {fila.length > 0 && (
        <div className="p-3 rounded-2xl bg-white/[0.03] border border-linha-2 space-y-2 min-w-0">
          <p className="font-black uppercase text-xs tracking-widest truncate">
            Fila semanal (sexta 12h)
          </p>
          {fila.map((f) => (
            <div key={f.chave} className="flex items-center gap-2 min-w-0 text-xs">
              <span className="shrink-0 text-texto-principal-60">
                {new Date(f.quando).toLocaleDateString("pt-BR", {
                  day: "2-digit",
                  month: "2-digit",
                })}
              </span>
              <span className="flex-1 min-w-0 truncate">
                <b>{f.jogador}</b> · {f.album}
              </span>
              <span
                className={`shrink-0 font-black uppercase ${f.liberado ? "text-texto-principal-40" : "text-primary"}`}
              >
                {f.liberado ? "Liberado" : f.categoria}
              </span>
            </div>
          ))}
        </div>
      )}

      {retro.length > 0 && (
        <div className="p-3 rounded-2xl bg-white/[0.03] border border-linha-2 space-y-2 min-w-0">
          <p className="font-black uppercase text-xs tracking-widest truncate">
            Retroativo da exceção
          </p>
          <p className="text-xs text-texto-principal-60">
            Quem já tinha comentado nos álbuns da exceção. Confira e toque em gravar.
          </p>
          {retro.map((r) => (
            <div key={r.chave} className="flex items-center gap-2 min-w-0 text-xs">
              <span className="flex-1 min-w-0 truncate">
                <b>{r.jogador}</b> · {r.album}
              </span>
              <span
                className={`shrink-0 font-black uppercase ${r.jaGravado ? "text-texto-principal-40" : r.categoria ? "text-primary" : "text-texto-vermelho-400"}`}
              >
                {r.jaGravado
                  ? "Gravado"
                  : (r.categoria ?? `Sem categoria (${r.faixas ?? "?"} faixas)`)}
              </span>
            </div>
          ))}
          <button
            type="button"
            disabled={!!ocupado || aGravar.length === 0}
            onClick={gravarRetro}
            className="w-full min-w-0 flex items-center justify-center gap-2 px-3 py-2 rounded-full bg-primary text-black font-black text-xs uppercase disabled:opacity-50"
          >
            {ocupado === "retro" && <Loader2 className="size-4 shrink-0 animate-spin" />}
            <span className="truncate">Gravar {aGravar.length} no REGISTRO</span>
          </button>
        </div>
      )}
      {!lista && !erro && <Loader2 className="size-5 animate-spin" />}
      {lista && lista.length === 0 && (
        <p className="text-sm text-texto-principal-60">Nenhuma pendência. 🎉</p>
      )}

      {lista?.map((p) => (
        <div
          key={p.id}
          className="p-3 rounded-2xl bg-white/[0.03] border border-linha-2 space-y-2 min-w-0"
        >
          <div className="min-w-0">
            <p className="font-bold text-sm truncate">{p.jogador}</p>
            <p className="text-xs text-primary font-black uppercase truncate">{p.categoria}</p>
            <p className="text-xs text-texto-principal-60 truncate">
              {p.album} · {new Date(p.criadoEm).toLocaleString("pt-BR")}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!!ocupado}
              onClick={() => agir(p.id, "reenviar")}
              className="flex-1 min-w-0 flex items-center justify-center gap-2 px-3 py-2 rounded-full bg-primary text-black font-black text-xs uppercase disabled:opacity-50"
            >
              {ocupado === p.id ? (
                <Loader2 className="size-4 shrink-0 animate-spin" />
              ) : (
                <RotateCcw className="size-4 shrink-0" />
              )}
              <span className="truncate">Reenviar</span>
            </button>
            <button
              type="button"
              disabled={!!ocupado}
              onClick={() => agir(p.id, "descartar")}
              className="min-w-0 flex items-center justify-center gap-2 px-3 py-2 rounded-full bg-superficie-1 text-texto-principal-80 font-black text-xs uppercase disabled:opacity-50"
            >
              <Trash2 className="size-4 shrink-0" />
              <span className="truncate">Descartar</span>
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
