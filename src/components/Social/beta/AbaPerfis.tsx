// Aba Perfis (fase 4, Task 14; spec 5.6.4): "Configurar meus perfis" + busca por nome ou @ + a lista de artistas (todos os do
// catálogo, com ou sem rede configurada), cada um abrindo a página do perfil.
import { useMemo, useState } from "react";
import { ChevronRight, Search, UserRound } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { opcoesConsulta } from "@/lib/consultas";
import { haptic } from "@/lib/telegram";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { buscarPerfis, REDES_PERFIL, type PerfilSocialApi } from "@/lib/social/perfil";
import { AvatarSocial } from "./AvatarSocial";

const norm = (s: string) => (s || "").trim().toLowerCase();

export function AbaPerfis({ perfis, aoAbrir, aoConfigurar }: { perfis: PerfilSocialApi[]; aoAbrir: (artista: string, rede?: string) => void; aoConfigurar: () => void }) {
  const [termo, setTermo] = useState("");
  const catalogo = useQuery({
    queryKey: ["social", "artistas-todos"],
    queryFn: () => api.listarTodos() as Promise<{ nome: string; gravadora?: string }[]>,
    ...opcoesConsulta("social"),
  });
  // Perfis + os artistas do catálogo que ainda não têm rede (entram com rede vazia: continuam na lista, como hoje).
  const todos = useMemo<PerfilSocialApi[]>(() => {
    const comRede = new Set(perfis.map((p) => norm(p.artista)));
    const sem = (catalogo.data ?? []).filter((a) => !comRede.has(norm(a.nome))).map((a): PerfilSocialApi => ({ artista: a.nome, rede: "", handle: "", bio: "" }));
    return [...perfis, ...sem];
  }, [perfis, catalogo.data]);
  const gravadoras = useMemo(() => new Map((catalogo.data ?? []).map((a) => [norm(a.nome), a.gravadora])), [catalogo.data]);
  const achados = useMemo(() => buscarPerfis(termo, todos), [termo, todos]);

  return (
    <div data-aba-social="perfis" className="px-4 pb-4">
      <button type="button" data-configurar-perfis="" onClick={() => { haptic.selection(); aoConfigurar(); }} className={`mb-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-foreground px-4 text-[14px] font-bold text-background ${CLASSE_TOQUE}`}>
        <UserRound aria-hidden="true" className="size-5 shrink-0" />
        <span className="min-w-0 break-words">Configurar meus perfis</span>
      </button>
      <label className="mb-3 flex min-h-11 items-center gap-2 rounded-full bg-superficie-1 px-4">
        <Search aria-hidden="true" className="size-5 shrink-0 text-texto-secundario" />
        <input
          type="search"
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
          placeholder="Buscar artista ou @"
          aria-label="Buscar perfil"
          className="min-h-11 min-w-0 flex-1 bg-transparent text-[15px] text-foreground outline-none placeholder:text-texto-secundario"
        />
      </label>
      {catalogo.isPending && todos.length === 0 ? (
        <p className="py-10 text-center text-[14px] text-texto-secundario">Carregando…</p>
      ) : achados.length === 0 ? (
        <p data-vazio="" className="py-10 text-center text-[14px] font-bold text-texto-secundario">{termo.trim() ? "Nenhum artista encontrado." : "Nenhum artista ainda."}</p>
      ) : (
        <ul className="flex flex-col gap-1" aria-label="Artistas">
          {achados.map((p) => {
            const redes = REDES_PERFIL.filter((r) => todos.some((x) => norm(x.artista) === norm(p.artista) && norm(x.rede) === norm(r)));
            const handle = p.handle ? `@${p.handle.replace(/^@/, "")}` : "";
            const linha = [handle, ...(redes.length ? [redes.join(" · ")] : [gravadoras.get(norm(p.artista)) || "Independent"])].filter(Boolean).join(" · ");
            return (
              <li key={norm(p.artista)}>
                <button type="button" data-perfil-linha={p.artista} onClick={() => { haptic.selection(); aoAbrir(p.artista, p.rede || undefined); }} className={`flex min-h-14 w-full min-w-0 items-center gap-3 rounded-2xl px-2 py-1.5 text-left hover:bg-superficie-1 ${CLASSE_TOQUE}`}>
                  <AvatarSocial nome={p.artista} foto={p.avatar_url || p.avatar || p.foto} className="size-12" />
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-[15px] font-bold text-foreground">{p.artista}</span>
                    <span className="block break-words text-[12px] text-texto-secundario">{linha}</span>
                  </span>
                  <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-texto-secundario" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
