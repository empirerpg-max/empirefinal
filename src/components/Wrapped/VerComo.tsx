// "Ver como": o jogador escolhe um artista dele e abre o ano desse artista.
//
// A administração também escolhe qualquer um, para conferir antes de liberar.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Search } from "lucide-react";
import { ScrollRow } from "@/components/ScrollRow";
import { SmartImg } from "@/components/SmartImg";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import { haptic } from "@/lib/telegram";
import { wrappedApi, type ArtistaWrapped, type ArtistasWrapped } from "@/lib/wrapped";
import { AnoDoArtista } from "./AnoDoArtista";

const semAcento = (s: string): string => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

function Retrato({ artista, aoTocar }: { artista: ArtistaWrapped; aoTocar: () => void }) {
  return (
    <button
      type="button"
      onClick={() => {
        haptic.selection();
        aoTocar();
      }}
      className="flex w-full min-w-0 flex-col items-center gap-2 px-1 text-center"
    >
      <span className="relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-full bg-superficie-2 text-2xl font-black text-texto-secundario">
        {artista.rotulo.charAt(0).toUpperCase()}
        {artista.foto && <SmartImg src={artista.foto} alt="" size={240} className="absolute inset-0 size-full object-cover" />}
      </span>
      <span className="w-full text-xs font-bold leading-tight text-texto-principal [overflow-wrap:anywhere]">{artista.rotulo}</span>
    </button>
  );
}

function TodosOsArtistas({
  artistas,
  aoEscolher,
  aoFechar,
}: {
  artistas: ArtistaWrapped[];
  aoEscolher: (chave: string) => void;
  aoFechar: () => void;
}) {
  const { fechar } = useHistoryOverlay(true, aoFechar);
  const [busca, setBusca] = useState("");
  const achados = artistas.filter((a) => semAcento(a.rotulo).includes(semAcento(busca.trim())));
  if (typeof document === "undefined") return null;
  return createPortal(
    <section
      data-folha="wrapped-todos"
      aria-label="Ver como qualquer artista"
      className="fixed inset-0 z-[130] overflow-y-auto overscroll-contain bg-background"
    >
      <div
        className="mx-auto max-w-3xl px-4"
        style={{
          paddingTop: "calc(env(safe-area-inset-top) + 0.75rem)",
          paddingBottom: "calc(env(safe-area-inset-bottom) + 2rem)",
        }}
      >
        <div className="mb-4 flex items-center gap-3">
          <button
            type="button"
            aria-label="Voltar"
            onClick={() => {
              haptic.selection();
              fechar();
            }}
            className="grid size-11 shrink-0 place-items-center rounded-full bg-superficie-2 text-texto-principal"
          >
            <ArrowLeft className="size-5" />
          </button>
          <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full bg-superficie-2 px-4">
            <Search className="size-4 shrink-0 text-texto-secundario" />
            <input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar artista"
              className="min-w-0 flex-1 bg-transparent text-base text-texto-principal outline-none placeholder:text-texto-secundario"
            />
          </label>
        </div>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-x-2 gap-y-5">
          {achados.map((a) => (
            <li key={a.chave} className="min-w-0">
              <Retrato artista={a} aoTocar={() => aoEscolher(a.chave)} />
            </li>
          ))}
        </ul>
        {!achados.length && <p className="py-10 text-center text-sm text-texto-secundario">Nenhum artista com esse nome.</p>}
      </div>
    </section>,
    document.body,
  );
}

export function VerComo({ ano, admin, apuradoEm }: { ano: number; admin: boolean; apuradoEm?: string | null }) {
  const [lista, setLista] = useState<ArtistasWrapped | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [aberto, setAberto] = useState<string | null>(null);
  const [todos, setTodos] = useState(false);

  // Reapurar refaz o ano de cada artista: `apuradoEm` novo pede a lista de novo.
  useEffect(() => {
    let vivo = true;
    setFalhou(false);
    wrappedApi.artistas(ano).then(
      (r) => vivo && setLista(r),
      () => vivo && setFalhou(true),
    );
    return () => {
      vivo = false;
    };
  }, [ano, apuradoEm]);

  if (!lista && !falhou) return null;
  const meus = lista?.meus ?? [];
  const aviso = falhou
    ? "Não consegui carregar os seus artistas agora."
    : meus.length
      ? null
      : admin && !lista?.todos.length
        ? `Toque em Apurar ${ano} para montar o ano de cada artista.`
        : `Nenhum artista seu entrou nos charts de ${ano}.`;

  return (
    <section className="mb-6" aria-label="Ver como">
      <h2 className="text-lg font-black tracking-[-0.02em] text-texto-principal">Ver como</h2>
      <p className="mb-4 text-sm text-texto-secundario">{aviso ?? "Escolha um artista e veja o ano dele."}</p>
      {meus.length > 0 && (
        <ScrollRow rotulo="Seus artistas">
          {meus.map((a) => (
            <div key={a.chave} data-scroll-item={a.chave} className="mr-3 w-24 shrink-0 last:mr-0">
              <Retrato artista={a} aoTocar={() => setAberto(a.chave)} />
            </div>
          ))}
        </ScrollRow>
      )}
      {!!lista?.todos.length && (
        <button
          type="button"
          onClick={() => {
            haptic.selection();
            setTodos(true);
          }}
          className="mt-4 min-h-11 min-w-0 rounded-full bg-superficie-2 px-4 text-sm font-bold text-texto-principal hover:bg-superficie-3"
        >
          Ver como qualquer artista
        </button>
      )}
      {todos && lista && <TodosOsArtistas artistas={lista.todos} aoEscolher={setAberto} aoFechar={() => setTodos(false)} />}
      {aberto && <AnoDoArtista ano={ano} chave={aberto} aoFechar={() => setAberto(null)} />}
    </section>
  );
}
