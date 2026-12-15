import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useIsAdmin } from "@/hooks/useJogador";
import { api } from "@/lib/api";
import { opcoesConsulta } from "@/lib/consultas";
import { formatarSeguidores, seguidoresDoPerfil, type Pesos } from "@/lib/social/seguidores";

// Bloco do admin: pesos dos seguidores calculados do Empire Social (spec 5.6.6).
// Seguidores = P·posts + C·curtidas + M·comentários + R·reposts. A prévia mostra, para um perfil real,
// quanto ele tem hoje e quanto teria com os pesos digitados, ANTES de salvar.
const CAMPOS: { id: keyof Pesos; rotulo: string }[] = [
  { id: "P", rotulo: "Por post" },
  { id: "C", rotulo: "Por curtida" },
  { id: "M", rotulo: "Por comentário" },
  { id: "R", rotulo: "Por repost" },
];
const MAX_PESO = 100_000;

/** Texto digitado -> peso válido (0 a 100000), ou null. */
function lerCampo(t: string): number | null {
  if (t.trim() === "") return null;
  const n = Number(t.replace(",", "."));
  return Number.isFinite(n) && n >= 0 && n <= MAX_PESO ? n : null;
}

export function BlocoPesosSeguidores() {
  const isAdmin = useIsAdmin();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["social-pesos"],
    queryFn: () => api.socialPesos(),
    enabled: isAdmin,
    ...opcoesConsulta("aoVivo"),
  });
  const [texto, setTexto] = useState<Record<keyof Pesos, string> | null>(null);
  const [perfilSel, setPerfilSel] = useState("");

  // O rascunho nasce dos pesos do servidor; depois só o admin mexe nele.
  useEffect(() => {
    if (q.data && !texto) {
      const p = q.data.pesos;
      setTexto({ P: String(p.P), C: String(p.C), M: String(p.M), R: String(p.R) });
    }
  }, [q.data, texto]);

  const artistas = useMemo(() => (q.data?.perfis ?? []).filter((p) => !p.midia), [q.data]);
  // Sem escolha, a prévia usa o perfil que mais tem uso (é onde a mudança mais aparece).
  const perfil = useMemo(() => {
    const doSel = artistas.find((p) => `${p.artista}|${p.rede}` === perfilSel);
    if (doSel) return doSel;
    return [...artistas].sort(
      (a, b) => b.posts + b.curtidas + b.comentarios + b.reposts - (a.posts + a.curtidas + a.comentarios + a.reposts),
    )[0];
  }, [artistas, perfilSel]);

  const salvar = useMutation({
    mutationFn: (p: Pesos) => api.salvarSocialPesos(p),
    onSuccess: (d) => {
      qc.setQueryData(["social-pesos"], (antes: typeof q.data) => (antes ? { ...antes, pesos: d.pesos } : antes));
      qc.invalidateQueries({ queryKey: ["social"] });
      toast.success("Pesos salvos. Os seguidores já usam os novos.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!isAdmin) return null;
  if (q.isLoading || (!texto && !q.isError)) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className="size-6 animate-spin text-texto-secundario" aria-label="Carregando" />
      </div>
    );
  }
  if (q.isError || !texto || !q.data) {
    return (
      <div className="mt-3 rounded-2xl bg-superficie-1 p-4 text-sm">
        <p className="text-queda">{(q.error as Error | null)?.message ?? "Não foi possível carregar."}</p>
        <button type="button" onClick={() => q.refetch()} className="mt-2 rounded-full bg-superficie-2 px-4 py-2 min-h-11 text-sm font-bold">
          Tentar novamente
        </button>
      </div>
    );
  }

  const base = q.data.pesos;
  const lidos = CAMPOS.map((c) => lerCampo(texto[c.id]));
  const valido = lidos.every((v) => v !== null);
  const novos: Pesos | null = valido ? { P: lidos[0]!, C: lidos[1]!, M: lidos[2]!, R: lidos[3]! } : null;
  const mudou = !!novos && CAMPOS.some((c) => novos[c.id] !== base[c.id]);
  const antes = perfil ? seguidoresDoPerfil(perfil, base) : 0;
  const depois = perfil && novos ? seguidoresDoPerfil(perfil, novos) : antes;

  return (
    <section className="mt-4" aria-label="Pesos dos seguidores">
      <h2 className="text-sm font-bold">Pesos dos seguidores do Social</h2>
      <p className="text-xs text-texto-secundario">
        Seguidores do artista = posts, curtidas, comentários e reposts, cada um vezes o peso abaixo. Vale para todos em até 1 minuto, sem publicar.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {CAMPOS.map((c) => {
          const invalido = lerCampo(texto[c.id]) === null;
          return (
            <label key={c.id} className="block min-w-0">
              <span className="block truncate text-xs text-texto-secundario">{c.rotulo}</span>
              <input
                type="text"
                inputMode="decimal"
                value={texto[c.id]}
                aria-invalid={invalido}
                onChange={(e) => setTexto({ ...texto, [c.id]: e.target.value })}
                className={
                  "mt-1 w-full min-w-0 rounded-xl border bg-superficie-1 px-3 min-h-11 text-sm focus:outline-none focus:border-destaque " +
                  (invalido ? "border-queda" : "border-linha")
                }
              />
            </label>
          );
        })}
      </div>
      {!valido && <p className="mt-2 text-xs text-queda">Use números de 0 a {MAX_PESO.toLocaleString("pt-BR")}.</p>}

      <div className="mt-4 rounded-2xl bg-superficie-1 p-3">
        <label className="block min-w-0">
          <span className="block text-xs text-texto-secundario">Prévia com o perfil</span>
          <select
            value={perfil ? `${perfil.artista}|${perfil.rede}` : ""}
            onChange={(e) => setPerfilSel(e.target.value)}
            disabled={artistas.length === 0}
            className="mt-1 w-full min-w-0 rounded-xl border border-linha bg-superficie-2 px-3 min-h-11 text-sm"
          >
            {artistas.length === 0 && <option value="">Nenhum perfil com contadores</option>}
            {artistas.map((p) => (
              <option key={`${p.artista}|${p.rede}`} value={`${p.artista}|${p.rede}`}>
                {p.artista} ({p.rede})
              </option>
            ))}
          </select>
        </label>
        {perfil && (
          <p className="mt-2 break-words text-sm font-bold" aria-live="polite">
            {perfil.artista}: {formatarSeguidores(antes)} → {formatarSeguidores(depois)}
          </p>
        )}
      </div>

      <button
        type="button"
        disabled={!mudou || salvar.isPending}
        onClick={() => novos && salvar.mutate(novos)}
        className="mt-4 flex w-full min-w-0 items-center justify-center gap-2 rounded-full bg-destaque px-4 py-3 min-h-11 text-sm font-bold text-texto-sobre-midia disabled:opacity-40"
      >
        {salvar.isPending && <Loader2 className="size-4 shrink-0 animate-spin" />}
        <span className="truncate">Salvar pesos</span>
      </button>
    </section>
  );
}
