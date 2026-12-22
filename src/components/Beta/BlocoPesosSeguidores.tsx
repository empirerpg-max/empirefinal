import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Power } from "lucide-react";
import { toast } from "sonner";
import { useIsAdmin } from "@/hooks/useJogador";
import { api, type PerfilParaPrevia } from "@/lib/api";
import { opcoesConsulta } from "@/lib/consultas";
import { formatarSeguidores, seguidoresDoPerfil, type Pesos } from "@/lib/social/seguidores";
import { baseExibida, type Rede } from "@/lib/social/seguidoresCharts";
import { cn } from "@/lib/utils";

// Bloco do admin: pesos dos seguidores calculados do Empire Social (spec 5.6.6).
// Seguidores = P·posts + C·curtidas + M·comentários + R·reposts. A prévia mostra, para um perfil real,
// quanto ele tem hoje e quanto teria com os pesos digitados, ANTES de salvar.
// Com "Seguidores pelos charts" ligado, a base dos charts soma por baixo (docs/social-seguidores.md).
const CAMPOS: { id: keyof Pesos; rotulo: string }[] = [
  { id: "P", rotulo: "Por post" },
  { id: "C", rotulo: "Por curtida" },
  { id: "M", rotulo: "Por comentário" },
  { id: "R", rotulo: "Por repost" },
];
const MAX_PESO = 100_000;
const REDES: Record<string, Rede> = { instagram: "ig", tiktok: "tt", twitter: "tw" };

/** A base que soma no número exibido, como no servidor: só com a chave ligada e em rede conhecida. */
function baseDoPerfil(p: PerfilParaPrevia, ligado: boolean): number {
  const rede = ligado ? REDES[p.rede.trim().toLowerCase()] : undefined;
  return rede ? baseExibida(p.base, rede) : 0;
}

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

  const alternarCharts = useMutation({
    mutationFn: (ligado: boolean) => api.salvarSeguidoresCharts(ligado),
    onSuccess: (d) => {
      qc.setQueryData(["social-pesos"], (antes: typeof q.data) =>
        antes ? { ...antes, chartsLigado: d.chartsLigado } : antes,
      );
      qc.invalidateQueries({ queryKey: ["social"] });
      toast.success(d.chartsLigado ? "Seguidores pelos charts ligado." : "Seguidores pelos charts desligado.");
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
  const ligado = q.data.chartsLigado;
  const dosCharts = perfil ? baseDoPerfil(perfil, ligado) : 0;
  const antes = perfil ? dosCharts + seguidoresDoPerfil(perfil, base) : 0;
  const depois = perfil && novos ? dosCharts + seguidoresDoPerfil(perfil, novos) : antes;
  const porBase = [...artistas].sort((a, b) => (b.base ?? -1) - (a.base ?? -1));

  return (
    <section className="mt-4" aria-label="Pesos dos seguidores">
      <button
        type="button"
        role="switch"
        aria-checked={ligado}
        disabled={alternarCharts.isPending}
        onClick={() => alternarCharts.mutate(!ligado)}
        className="mb-4 flex w-full min-w-0 items-center gap-3 rounded-2xl border border-linha-controle bg-superficie-1 px-4 py-3 text-left disabled:opacity-50"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold">Seguidores pelos charts</span>
          <span className="block break-words text-xs text-texto-secundario">
            {ligado ? "Ligado" : "Desligado"}. Soma a base dos charts aos perfis de artista, em até 1 minuto.
          </span>
        </span>
        {alternarCharts.isPending ? (
          <Loader2 className="size-6 shrink-0 animate-spin text-texto-secundario" aria-hidden="true" />
        ) : (
          <Power className={cn("size-6 shrink-0", ligado ? "text-alta" : "text-texto-secundario")} aria-hidden="true" />
        )}
      </button>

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

      <h2 className="mt-6 text-sm font-bold">Base dos charts por perfil</h2>
      <p className="text-xs text-texto-secundario">
        Sem base ou abaixo de 50 mil, o perfil começa em 50 mil. O fator é o ajuste pelas postagens no app.
      </p>
      <div className="mt-2 overflow-x-auto rounded-2xl bg-superficie-1">
        <table className="w-full whitespace-nowrap text-sm">
          <thead>
            <tr className="text-xs text-texto-secundario">
              <th scope="col" className="px-3 py-2 text-left font-bold">Perfil</th>
              <th scope="col" className="px-3 py-2 text-right font-bold">Base dos charts</th>
              <th scope="col" className="px-3 py-2 text-right font-bold">Fator</th>
            </tr>
          </thead>
          <tbody>
            {porBase.map((p) => (
              <tr key={`${p.artista}|${p.rede}`} className="border-t border-linha">
                <th scope="row" className="px-3 py-2 text-left font-normal">
                  {p.artista} <span className="text-texto-secundario">({p.rede})</span>
                </th>
                <td className="px-3 py-2 text-right tabular-nums">
                  {/* o mesmo valor que soma no perfil (piso e teto), mesmo com a chave desligada */}
                  {baseDoPerfil(p, true) ? formatarSeguidores(baseDoPerfil(p, true)) : "—"}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">
                  {p.fator === null ? "—" : p.fator.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
