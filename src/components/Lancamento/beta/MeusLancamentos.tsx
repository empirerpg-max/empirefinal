// /meus-lancamentos no Beta (fase 2+3, Task 18), protótipo "Meus lançamentos": artista + `Músicas · Vídeos · Álbuns · Pre-save`.
// A lista lê o mesmo que o `EditModal` (`/api/editar?artist=&tipo=`); faixa de álbum pendente (sem tópico) mostra "Publicar"
// (`/api/gestao/faixas-pendentes` + `POST /api/gestao/faixa/publicar`); "Editar" abre o `EditorLancamento` por cima, como
// camada (hoje no visual novo: `EditorLancamento`, Task 19, abre direto no item tocado). Material antigo (álbum legado): editar e excluir na tela de hoje dele.
// Jogador comum só enxerga os próprios artistas (os vinculados a ele); admin também escreve outro artista.
import { lazy, Suspense, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Pencil, Rocket } from "lucide-react";
import { CampoBusca, CapaQuadrada, EsqueletoLinhas, FileiraOpcoes, Aviso, TituloTela } from "@/components/Catalogo/beta/pecas";
import { LoadErrorState } from "@/components/LoadErrorState";
import { useIsAdmin, useJogador } from "@/hooks/useJogador";
import { api } from "@/lib/api";
import { opcoesConsulta } from "@/lib/consultas";
import {
  ABAS_MEUS_LANCAMENTOS,
  albunsAntigosDoArtista,
  artistasDoJogador,
  filtrarPorTitulo,
  rotuloEncontrados,
  type AbaMeusLancamentos,
  type CategoriaEdicao,
  type FaixaPendente,
  type ItemEdicao,
} from "@/lib/lancamento/meusLancamentos";
import type { ItemParaEditar } from "@/lib/lancamento/editorLancamento";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { haptic } from "@/lib/telegram";
import { FolhaPublicarFaixa } from "./FolhaPublicarFaixa";

const EditorLancamento = lazy(() => import("./EditorLancamento"));

const AbaPreSave = lazy(() => import("./AbaPreSave"));
const CONSULTA = { ...opcoesConsulta("catalogo"), retry: false } as const;
const BOTAO_BASE = `flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-bold ${CLASSE_TOQUE}`;
const BOTAO_LINHA = `${BOTAO_BASE} bg-superficie-2`;
const BOTAO_PRINCIPAL = `${BOTAO_BASE} bg-destaque text-background`;

async function lerLista(artista: string, tipo: CategoriaEdicao): Promise<ItemParaEditar[]> {
  const r = await fetch(`/api/editar?${new URLSearchParams({ artist: artista, tipo })}`);
  const j = r.ok ? await r.json().catch(() => null) : null;
  if (!j?.success) throw new Error(j?.error || "Não foi possível buscar lançamentos.");
  return j.data || [];
}
async function lerPendentes(artista: string): Promise<FaixaPendente[]> {
  const r = await fetch(`/api/gestao/faixas-pendentes?artista=${encodeURIComponent(artista)}`);
  const j = r.ok ? await r.json().catch(() => null) : null;
  if (!j?.success || !Array.isArray(j.data)) throw new Error("Faixas pendentes indisponíveis");
  return j.data;
}
async function lerPerfil(id: string): Promise<{ artistName?: string; associatedArtists?: string[] } | null> {
  const r = await fetch(`/api/user/me?telegram_id=${encodeURIComponent(id)}`, { headers: { "x-telegram-id": id } });
  if (!r.ok) throw new Error("Não foi possível carregar o seu perfil.");
  const j = await r.json().catch(() => null);
  return j?.success && j.data ? j.data : null;
}

function Linha({ capa, titulo, apoio, selo, children }: { capa?: string | null; titulo: string; apoio: string; selo?: string; children: React.ReactNode }) {
  return (
    <li data-linha-edicao className="mx-4 flex min-w-0 items-center gap-3 rounded-2xl bg-superficie-1 p-3">
      <CapaQuadrada capa={capa} titulo={titulo} className="size-12 rounded-xl" tamanho={150} />
      <span className="min-w-0 flex-1 text-left">
        <b className="block break-words text-[14.5px] font-bold leading-snug [overflow-wrap:anywhere]">{titulo}</b>
        <small className="block break-words text-[12.5px] text-texto-secundario [overflow-wrap:anywhere]">{apoio}</small>
        {selo && <span className="mt-1 inline-block rounded bg-superficie-2 px-1.5 py-px text-[10.5px] font-black uppercase tracking-wide text-texto-secundario">{selo}</span>}
      </span>
      {children}
    </li>
  );
}

export default function MeusLancamentos() {
  const qc = useQueryClient();
  const { jogador } = useJogador();
  const ehAdmin = useIsAdmin();
  const [aba, setAba] = useState<AbaMeusLancamentos>("musicas");
  const [artistaEscolhido, setArtistaEscolhido] = useState<string | null>(null);
  const [outroArtista, setOutroArtista] = useState("");
  const [busca, setBusca] = useState("");
  const [editando, setEditando] = useState<ItemParaEditar | null>(null);
  const [publicando, setPublicando] = useState<FaixaPendente | null>(null);

  const perfil = useQuery({ queryKey: ["meus-lancamentos", "perfil", jogador?.id ?? null], queryFn: () => lerPerfil(jogador!.id), enabled: !!jogador?.id, ...CONSULTA });
  const artistas = artistasDoJogador(perfil.data);
  const artista = (artistaEscolhido ?? artistas[0] ?? "").trim();
  const categoria = aba === "presave" ? null : aba;

  const lista = useQuery({ queryKey: ["meus-lancamentos", "lista", artista, categoria], queryFn: () => lerLista(artista, categoria!), enabled: !!artista && !!categoria, ...CONSULTA });
  // Pendentes só na aba Músicas; falhar aqui não derruba a lista (some só o "Publicar").
  const pendentes = useQuery({ queryKey: ["meus-lancamentos", "pendentes", artista], queryFn: () => lerPendentes(artista), enabled: !!artista && aba === "musicas", ...CONSULTA });
  const antigos = useQuery({ queryKey: ["meus-lancamentos", "antigos"], queryFn: () => api.listarAlbunsAntigos(), enabled: aba === "albuns", ...CONSULTA });

  const itens = lista.data ?? [];
  // A faixa pendente também vem em `/api/editar` (é uma linha de Musicas como as outras): ela aparece UMA vez, no
  // cartão "Pendente", com Editar (título, capa, letra...) e Publicar. Sem a lista de pendentes, fica na lista comum.
  const linhasPendentes = new Set(aba === "musicas" ? (pendentes.data ?? []).map((f) => f.musicaRowIndex) : []);
  const itemDaLinha = new Map(itens.map((r) => [r.rowIndex, r]));
  const publicados = itens.filter((r) => !linhasPendentes.has(r.rowIndex));
  const filtrados = filtrarPorTitulo(publicados, busca);
  const faixasPendentes = aba === "musicas" ? filtrarPorTitulo(pendentes.data ?? [], busca) : [];
  const materialAntigo = filtrarPorTitulo(albunsAntigosDoArtista(antigos.data ?? [], artista), busca);
  const erroPerfil = !artista && perfil.isError;
  const semArtista = !artista && !perfil.isError && (perfil.isSuccess || !jogador);

  function escolherAba(id: string) {
    haptic.selection();
    setAba(id as AbaMeusLancamentos);
    setBusca("");
  }

  return (
    // Rota própria (fora de /empire-play): a casca não põe respiro lateral aqui, cada bloco já tem o seu (mx-4).
    <main data-tela="meus-lancamentos" data-conteudo-beta="" className="mx-auto w-full min-w-0 max-w-[1100px] pb-6">
      <TituloTela>Meus lançamentos</TituloTela>
      <div data-inv="ED-lista-1" className="space-y-3">
        {artistas.length > 1 && (
          <FileiraOpcoes rotulo="Meu artista" grupo="meus-lancamentos-artista" selecionado={artista} onEscolher={(id) => { setArtistaEscolhido(id); setBusca(""); }} itens={artistas.map((a) => ({ id: a, rotulo: a }))} />
        )}
        {artistas.length === 1 && <p className="mx-4 break-words text-[13px] text-texto-secundario">Artista: <b className="text-foreground">{artista}</b></p>}
        {ehAdmin && (
          <form
            className="mx-4 flex min-w-0 gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (outroArtista.trim()) { setArtistaEscolhido(outroArtista.trim()); setBusca(""); }
            }}
          >
            <input
              type="text"
              value={outroArtista}
              onChange={(e) => setOutroArtista(e.target.value)}
              aria-label="Outro artista (admin)"
              placeholder="Outro artista (admin)"
              className="h-11 min-w-0 flex-1 rounded-full bg-superficie-1 px-4 text-[14px] outline-none placeholder:text-texto-secundario focus:ring-2 focus:ring-destaque/60"
            />
            <button type="submit" className={`${BOTAO_LINHA} px-4`}><span className="truncate">Ver</span></button>
          </form>
        )}
        <FileiraOpcoes rotulo="Categoria" grupo="meus-lancamentos-categoria" selecionado={aba} onEscolher={escolherAba} itens={ABAS_MEUS_LANCAMENTOS.map((a) => ({ id: a.id, rotulo: a.rotulo, inv: a.inv }))} />
      </div>

      {aba === "presave" ? (
        <div className="mt-4">
          <Suspense fallback={<EsqueletoLinhas n={3} />}>
            <AbaPreSave />
          </Suspense>
        </div>
      ) : erroPerfil ? (
        <div className="mx-4 mt-4" data-inv="ED-lista-3">
          <LoadErrorState compacto onRetry={() => void perfil.refetch()} />
        </div>
      ) : semArtista ? (
        <Aviso>{ehAdmin ? "Escolha um artista acima para ver os lançamentos." : "Você ainda não tem artista vinculado. Vincule um artista no Meu Império para editar os seus lançamentos."}</Aviso>
      ) : !artista || lista.isPending ? (
        <div className="mt-4">
          <p data-inv="ED-lista-3" className="mx-4 mb-3 flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider text-texto-secundario">
            <Loader2 aria-hidden="true" className="size-4 shrink-0 animate-spin" />
            Buscando lançamentos no catálogo...
          </p>
          <EsqueletoLinhas n={4} />
        </div>
      ) : lista.isError ? (
        <div className="mx-4 mt-4" data-inv="ED-lista-3">
          <p className="mb-2 break-words text-[13px] text-destructive">{lista.error instanceof Error ? lista.error.message : "Erro ao conectar ao servidor de lançamentos."}</p>
          <LoadErrorState compacto onRetry={() => void lista.refetch()} />
        </div>
      ) : (
        <div className="mt-4 space-y-2">
          {itens.length + faixasPendentes.length + materialAntigo.length === 0 && !busca ? (
            <Aviso inv="ED-lista-3">Nenhum lançamento encontrado. Não encontramos mídias de “{artista}” nesta categoria.</Aviso>
          ) : (
            <>
              <CampoBusca valor={busca} onMudar={setBusca} placeholder="Buscar por título..." rotulo="Buscar por título" inv="ED-lista-3" />
              <p data-inv="ED-lista-2" className="mx-4 break-words text-[12px] font-bold uppercase tracking-wider text-texto-secundario">{rotuloEncontrados(filtrados.length, publicados.length, busca)}</p>
              {filtrados.length + faixasPendentes.length === 0 && materialAntigo.length === 0 && (
                <Aviso>Nenhum lançamento bate com “{busca}”.</Aviso>
              )}
              <ul className="space-y-2">
                {faixasPendentes.map((f) => {
                  const paraEditar = itemDaLinha.get(f.musicaRowIndex);
                  return (
                    <Linha key={`p${f.musicaRowIndex}`} capa={f.capaUrl} titulo={f.titulo} apoio={f.album ? `${artista} • Álbum ${f.album}` : artista} selo="Pendente">
                      <span className="flex min-w-0 shrink-0 flex-col gap-1.5">
                        {paraEditar && (
                          <button type="button" title="Editar esta mídia" aria-label={`Editar ${f.titulo}`} onClick={() => { haptic.selection(); setEditando(paraEditar); }} className={`${BOTAO_LINHA} min-w-0`}>
                            <Pencil aria-hidden="true" className="size-4 shrink-0" />
                            <span className="truncate">Editar</span>
                          </button>
                        )}
                        <button type="button" data-inv="ED-lista-5" aria-label={`Publicar ${f.titulo}`} onClick={() => { haptic.selection(); setPublicando(f); }} className={`${BOTAO_PRINCIPAL} min-w-0`}>
                          <Rocket aria-hidden="true" className="size-4 shrink-0" />
                          <span className="truncate">Publicar</span>
                        </button>
                      </span>
                    </Linha>
                  );
                })}
                {filtrados.map((r) => (
                  <Linha key={r.id} capa={r.capaUrl} titulo={r.titulo} apoio={`${r.artista} • Linha ${r.rowIndex}`}>
                    <button type="button" title="Editar esta mídia" aria-label={`Editar ${r.titulo}`} onClick={() => { haptic.selection(); setEditando(r); }} className={BOTAO_LINHA}>
                      <Pencil aria-hidden="true" className="size-4 shrink-0" />
                      <span className="truncate">Editar</span>
                    </button>
                  </Linha>
                ))}
              </ul>
              {aba === "albuns" && materialAntigo.length > 0 && (
                <section data-inv="ED-lista-6" aria-label="Material antigo" className="space-y-2 pt-3">
                  <h2 className="mx-4 text-[12px] font-bold uppercase tracking-wider text-texto-secundario">Material antigo</h2>
                  <ul className="space-y-2">
                    {materialAntigo.map((a) => (
                      <Linha key={a.id} capa={a.capa_url} titulo={a.titulo} apoio={`${a.artista} • ${a.totalFaixas} faixas`} selo="Álbum antigo">
                        <Link to="/empire-play/gestao/album-antigo" search={{ id: a.id }} aria-label={`Editar ou excluir ${a.titulo}`} className={BOTAO_LINHA}>
                          <Pencil aria-hidden="true" className="size-4 shrink-0" />
                          <span className="truncate">Editar</span>
                        </Link>
                      </Linha>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>
      )}

      {editando && categoria && (
        <Suspense fallback={null}>
          <EditorLancamento
            key={editando.id}
            item={editando}
            categoria={categoria}
            artista={artista}
            aoFechar={() => { setEditando(null); void qc.invalidateQueries({ queryKey: ["meus-lancamentos"] }); }}
          />
        </Suspense>
      )}
      <FolhaPublicarFaixa faixa={publicando} artista={artista} aoFechar={() => setPublicando(null)} />
    </main>
  );
}
