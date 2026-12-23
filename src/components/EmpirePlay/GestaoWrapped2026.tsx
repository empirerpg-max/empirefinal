import { useEffect, useState } from "react";
import { Loader2, ExternalLink, Rocket, Music, X, Mic2, Trash2 } from "lucide-react";
import { authHeaders } from "@/lib/api";
import { haptic } from "@/lib/telegram";

interface VideoPendente {
  id: string;
  jogadorId: string;
  jogadorNome: string;
  artista: string;
  categoria: string;
  titulo: string;
  criadoEmISO: string;
  mediaUrl: string;
  capaUrl: string;
  musicasVinculadas: string[];
}

interface MusicaBusca {
  title: string;
  artist: string;
}

// Fila do WRAPPED 2026 (pedido do dono, 23/12/2026) — Performances que o jogador
// enviou com "Guardar para o Wrapped 2026" marcado, dentro da janela que fecha
// segunda 28/12 às 21:00 de Brasília. Nas palavras dele: "é como se o arquivo
// ficasse à espreita pra ser lançado, esperando meu ok com o clique".
//
// Enquanto estão aqui, esses vídeos NÃO existem para o app: nada de tópico, nada
// de catálogo, nada de prestígio, ponto ou bônus. É o clique em "Publicar" que
// cadastra tudo, pela MESMA lógica de sempre (criarVideoNoCatalogo), sempre em
// nome do jogador/artista que enviou, nunca do Admin.
//
// "Descartar" tira da fila sem cadastrar nada (duplicado, arquivo errado,
// teste) e não apaga o arquivo do Drive — por isso pede confirmação em dois
// toques em vez de agir no primeiro.
export function GestaoWrapped2026() {
  const [pendentes, setPendentes] = useState<VideoPendente[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [publicandoId, setPublicandoId] = useState<string | null>(null);
  const [descartandoId, setDescartandoId] = useState<string | null>(null);
  const [confirmandoId, setConfirmandoId] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Música escolhida pelo Admin, por pendente (id -> lista "Artista - Título").
  const [musicasEscolhidas, setMusicasEscolhidas] = useState<Record<string, string[]>>({});
  const [buscaAberta, setBuscaAberta] = useState<string | null>(null);
  const [buscaQuery, setBuscaQuery] = useState("");
  const [buscaResultados, setBuscaResultados] = useState<MusicaBusca[]>([]);
  const [buscando, setBuscando] = useState(false);

  function carregar() {
    setLoading(true);
    setErro(null);
    fetch("/api/gestao/admin/wrapped-2026-pendentes", { headers: authHeaders() })
      .then((r) => r.json())
      .then((data) => {
        if (data?.success) setPendentes(data.data || []);
        else setErro(data?.error || "Erro ao carregar a fila do Wrapped 2026.");
      })
      .catch(() => setErro("Erro ao carregar a fila do Wrapped 2026."))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    carregar();
  }, []);

  useEffect(() => {
    if (!buscaAberta || buscaQuery.trim().length < 2) {
      setBuscaResultados([]);
      return;
    }
    const timer = setTimeout(() => {
      setBuscando(true);
      // `pendentes=1`: material antigo nasce pendente e precisa aparecer aqui
      // pra ser vinculado (caso Obsession, 21/12).
      fetch(`/api/empire-play/musicas?pendentes=1&q=${encodeURIComponent(buscaQuery.trim())}`)
        .then((r) => r.json())
        .then((data) => {
          const lista: any[] = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : [];
          setBuscaResultados(
            lista
              .map((item) => ({ title: item.title || item.titulo || "", artist: item.artist || item.artista || "" }))
              .filter((m) => m.title),
          );
        })
        .catch(() => setBuscaResultados([]))
        .finally(() => setBuscando(false));
    }, 300);
    return () => clearTimeout(timer);
  }, [buscaQuery, buscaAberta]);

  function musicasAtuais(p: VideoPendente): string[] {
    return musicasEscolhidas[p.id] ?? p.musicasVinculadas;
  }

  function adicionarMusica(p: VideoPendente, m: MusicaBusca) {
    const atual = musicasAtuais(p);
    // Performance aceita até 3 músicas vinculadas (só Music Video é limitado a 1).
    if (atual.length >= 3) return;
    const label = `${m.artist} - ${m.title}`;
    if (atual.includes(label)) return;
    setMusicasEscolhidas((prev) => ({ ...prev, [p.id]: [...atual, label] }));
    setBuscaAberta(null);
    setBuscaQuery("");
  }

  function removerMusica(p: VideoPendente, label: string) {
    setMusicasEscolhidas((prev) => ({ ...prev, [p.id]: musicasAtuais(p).filter((m) => m !== label) }));
  }

  async function publicar(p: VideoPendente) {
    haptic.selection();
    setPublicandoId(p.id);
    setErro(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/gestao/admin/wrapped-2026-publicar", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ id: p.id, musicasVinculadas: musicasAtuais(p) }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Erro ao publicar vídeo.");
      setSuccessMsg(`"${data.data.titulo}" publicado com sucesso!`);
      setPendentes((prev) => prev.filter((item) => item.id !== p.id));
    } catch (err: any) {
      setErro(err.message || "Erro ao publicar vídeo.");
    } finally {
      setPublicandoId(null);
    }
  }

  async function descartar(p: VideoPendente) {
    haptic.selection();
    setDescartandoId(p.id);
    setErro(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/gestao/admin/wrapped-2026-descartar", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ id: p.id }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Erro ao descartar vídeo.");
      setSuccessMsg(`"${p.titulo}" saiu da fila — nada foi cadastrado.`);
      setPendentes((prev) => prev.filter((item) => item.id !== p.id));
    } catch (err: any) {
      setErro(err.message || "Erro ao descartar vídeo.");
    } finally {
      setDescartandoId(null);
      setConfirmandoId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex min-w-0 items-center gap-2">
        <Mic2 className="size-5 shrink-0 text-texto-fucsia-400" />
        <h3 className="min-w-0 text-sm font-black uppercase tracking-tight text-texto-principal">
          Fila do Wrapped 2026
        </h3>
      </div>
      <p className="text-[11px] leading-relaxed text-texto-secundario-2">
        Performances enviadas com "Guardar para o Wrapped 2026" marcado — ficam invisíveis pro resto
        do app e NADA é cadastrado (nem pontos, nem bônus) até você publicar aqui. A publicação sai
        sempre em nome do jogador e do artista que enviou, nunca do seu usuário admin.
      </p>

      {successMsg && (
        <div className="rounded-xl border border-linha-esmeralda-500-30 bg-fundo-esmeralda-500-10 px-4 py-3 text-xs font-bold text-texto-esmeralda-300">
          {successMsg}
        </div>
      )}
      {erro && (
        <div className="rounded-xl border border-linha-vermelho-500-30 bg-fundo-vermelho-500-10 px-4 py-3 text-xs font-bold text-texto-vermelho-300">
          {erro}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-10 text-texto-secundario-2">
          <Loader2 className="size-5 animate-spin" />
        </div>
      ) : pendentes.length === 0 ? (
        <div className="py-10 text-center text-xs italic text-texto-secundario-2">
          Nenhuma Performance guardada no momento.
        </div>
      ) : (
        <div className="space-y-3">
          {pendentes.map((p) => {
            const musicas = musicasAtuais(p);
            const podeAdicionar = musicas.length < 3;
            const ocupado = publicandoId === p.id || descartandoId === p.id;
            return (
              <div key={p.id} className="space-y-2.5 rounded-2xl border border-linha bg-fundo-neutro-900-60 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="mb-1.5 inline-block rounded-md bg-fundo-fucsia-500-15 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-texto-fucsia-300">
                      {p.categoria}
                    </span>
                    <h4 className="truncate text-sm font-bold text-texto-principal">{p.titulo}</h4>
                    <p className="truncate text-[11px] text-texto-secundario-4">
                      {p.artista} · enviado por {p.jogadorNome}
                    </p>
                    {p.mediaUrl && (
                      <a
                        href={p.mediaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex min-w-0 items-center gap-1 text-[11px] text-texto-fucsia-300 hover:text-texto-fucsia-200"
                      >
                        <ExternalLink className="size-3 shrink-0" />
                        <span className="min-w-0 truncate">Abrir arquivo do vídeo</span>
                      </a>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => publicar(p)}
                    disabled={ocupado || musicas.length === 0}
                    title={musicas.length === 0 ? "Escolha pelo menos uma música vinculada antes de publicar" : undefined}
                    className="flex min-w-0 shrink-0 items-center gap-1.5 rounded-full bg-fundo-fucsia-500 px-3.5 py-2 text-[11px] font-black uppercase tracking-wider text-sobre-destaque transition hover:bg-fundo-fucsia-400 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {publicandoId === p.id ? (
                      <Loader2 className="size-3.5 shrink-0 animate-spin" />
                    ) : (
                      <Rocket className="size-3.5 shrink-0" />
                    )}
                    <span className="min-w-0 truncate">Publicar</span>
                  </button>
                </div>

                <div className="space-y-1.5 border-t border-linha-2 pt-1">
                  <label className="flex min-w-0 items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-texto-secundario-4">
                    <Music className="size-3 shrink-0 text-texto-esmeralda-400" />
                    Música(s) vinculada(s){" "}
                    {musicas.length === 0 && (
                      <span className="text-texto-ambar-400">— faltando, escolha antes de publicar</span>
                    )}
                  </label>
                  {musicas.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {musicas.map((m) => (
                        <span
                          key={m}
                          className="inline-flex min-w-0 items-center gap-1 rounded-lg border border-linha-esmeralda-500-30 bg-fundo-esmeralda-500-10 px-2 py-1 text-[11px] text-texto-esmeralda-300"
                        >
                          <span className="min-w-0 truncate">{m}</span>
                          <button
                            type="button"
                            aria-label={`Remover ${m}`}
                            onClick={() => removerMusica(p, m)}
                            className="shrink-0 hover:text-texto-principal"
                          >
                            <X className="size-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  {podeAdicionar && (
                    <div className="relative">
                      <input
                        type="text"
                        aria-label={`Buscar música pra vincular em "${p.titulo}"`}
                        value={buscaAberta === p.id ? buscaQuery : ""}
                        onFocus={() => setBuscaAberta(p.id)}
                        onChange={(e) => {
                          setBuscaAberta(p.id);
                          setBuscaQuery(e.target.value);
                        }}
                        placeholder="Buscar música pra vincular..."
                        className="w-full min-w-0 rounded-lg border border-linha bg-folha-2 px-3 py-2 text-xs text-texto-principal placeholder:text-texto-secundario focus:border-linha-esmeralda-500 focus:outline-none"
                      />
                      {buscaAberta === p.id && buscaQuery.trim().length >= 2 && (
                        <div className="absolute z-10 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-linha bg-fundo-neutro-900 shadow-2xl">
                          {buscando ? (
                            <p className="px-3 py-2.5 text-[11px] text-texto-secundario-2">Buscando...</p>
                          ) : buscaResultados.length === 0 ? (
                            <p className="px-3 py-2.5 text-[11px] italic text-texto-secundario-2">
                              Nenhuma música encontrada.
                            </p>
                          ) : (
                            buscaResultados.slice(0, 15).map((m, i) => (
                              <button
                                key={`${m.artist}-${m.title}-${i}`}
                                type="button"
                                onClick={() => adicionarMusica(p, m)}
                                className="w-full border-b border-linha-2 px-3 py-2 text-left text-[11px] text-texto-principal last:border-b-0 hover:bg-fundo-esmeralda-500-10"
                              >
                                <span className="font-bold">{m.artist}</span> - {m.title}
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Descartar em dois toques: o primeiro só pergunta. Tira da fila
                    sem cadastrar nada e sem apagar o arquivo do jogador. */}
                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-linha-2 pt-2">
                  {confirmandoId === p.id ? (
                    <>
                      <span className="min-w-0 flex-1 text-[11px] text-texto-ambar-400">
                        Tirar da fila? O arquivo não é apagado e nada foi cadastrado.
                      </span>
                      <button
                        type="button"
                        onClick={() => setConfirmandoId(null)}
                        className="min-w-0 shrink-0 rounded-full border border-linha px-3 py-1.5 text-[11px] font-bold text-texto-secundario-3 transition hover:text-texto-principal"
                      >
                        <span className="min-w-0 truncate">Cancelar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => descartar(p)}
                        disabled={ocupado}
                        className="flex min-w-0 shrink-0 items-center gap-1.5 rounded-full border border-linha-vermelho-500-30 bg-fundo-vermelho-500-10 px-3 py-1.5 text-[11px] font-black uppercase tracking-wider text-texto-vermelho-300 transition hover:bg-fundo-vermelho-500-20 disabled:opacity-40"
                      >
                        {descartandoId === p.id ? (
                          <Loader2 className="size-3.5 shrink-0 animate-spin" />
                        ) : (
                          <Trash2 className="size-3.5 shrink-0" />
                        )}
                        <span className="min-w-0 truncate">Confirmar descarte</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmandoId(p.id)}
                      disabled={ocupado}
                      className="flex min-w-0 shrink-0 items-center gap-1.5 rounded-full border border-linha px-3 py-1.5 text-[11px] font-bold text-texto-secundario-3 transition hover:text-texto-principal disabled:opacity-40"
                    >
                      <Trash2 className="size-3.5 shrink-0" />
                      <span className="min-w-0 truncate">Descartar</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
