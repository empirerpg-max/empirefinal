// Lista do Fórum no Beta (fase 2+3, Task 12), protótipo `forum()`: busca com botão Filtros, fileira
// `Tudo · Músicas · Vídeos · Álbuns · Não comentei`, tipo de vídeo, linha do tópico com último comentário.
// Tocar numa linha abre o tópico de hoje DENTRO da casca (a página nova do lançamento é a Task 17): o Fórum de hoje
// é montado UMA vez (no 1º tópico) e fica montado; a lista nova fica só escondida enquanto o tópico está aberto (não
// desmonta: busca, categoria, filtros e rolagem voltam como estavam) e, quando ele fecha o tópico (voltar do aparelho
// ou "Voltar para lista"), a lista volta. Abrir outro tópico só troca o `initialItemId` dele: não refaz lista,
// meus-comentários nem premiações a cada tópico.
// Dados: as mesmas listas de hoje + resumo (sem resumo = sem número, nunca "0 comentários").
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "@tanstack/react-router";
import { Check, ChevronRight, MessageSquare, Play, SlidersHorizontal } from "lucide-react";
import { Folha } from "@/components/Beta/Folha";
import { LoadErrorState } from "@/components/LoadErrorState";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { CapaQuadrada, FileiraOpcoes, Quadro } from "@/components/Catalogo/beta/pecas";
import { CLASSE_TOQUE } from "@/lib/movimento";
import {
  FILTRO_VAZIO,
  abaDoTipo,
  artistasDaLista,
  daCategoria,
  filtrarLista,
  filtrosAvancadosAtivos,
  formatarLikes,
  tempoRelativo,
  tiposDeVideo,
  type Categoria,
  type FiltroLista,
  type OrdemLista,
  ORDENS,
  type TopicoLista,
} from "@/lib/forum/lista";
import { refDoLink } from "@/lib/forum/lancamento";
import type { RefLancamento } from "@/lib/forum/topico";
import { useListasForum } from "./useListasForum";

// Página nova do lançamento (Task 16): por enquanto só o link `?id=`; tocar numa linha abre o tópico de hoje até a Task 17.
const PaginaLancamento = lazy(() => import("@/components/Lancamento/beta/PaginaLancamento"));

const ROTULO_TIPO = { musica: "Música", video: "Vídeo", album: "Álbum" } as const;
const ABA_PARA_CATEGORIA: Record<string, Categoria> = { musicas: "musicas", videos: "videos", albuns: "albuns" };
const ROTULO_ABA = { musicas: "Músicas", videos: "Vídeos", albuns: "Álbuns" } as const;

// ------------------------------------------------------------------ linha do tópico
function LinhaTopico({ t, agora, aoAbrir }: { t: TopicoLista; agora: number; aoAbrir: (t: TopicoLista) => void }) {
  const video = t.tipo === "video";
  const likes = video ? formatarLikes(t.notaLikes) : null;
  const tempo = tempoRelativo(t.resumo?.ultimoEm, agora);
  const r = t.resumo;
  const premio = t.premio ? (t.premio.status === "vencedor" ? `Vencedor do ${t.premio.award} ${t.premio.ano}` : `Indicado ao ${t.premio.award} ${t.premio.ano}`) : null;
  return (
    <li className="relative border-b border-linha">
      <button
        type="button"
        data-inv="FO-10"
        aria-label={`Abrir o tópico ${t.titulo}`}
        onClick={() => aoAbrir(t)}
        className={`grid min-h-[44px] w-full min-w-0 grid-cols-[64px_minmax(0,1fr)] items-start gap-3 px-4 py-3.5 text-left hover:bg-superficie-1 ${CLASSE_TOQUE}`}
      >
        <CapaQuadrada capa={t.capa} titulo={t.titulo} className={video ? "h-10 w-16 rounded-[10px]" : "size-16 rounded-[10px]"} tamanho={150} />
        <span className="min-w-0">
          <b data-titulo className="block break-words text-[15px] font-bold leading-snug [overflow-wrap:anywhere]">{t.titulo}</b>
          <span className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] text-texto-secundario">
            <span className="shrink-0 rounded bg-superficie-2 px-1.5 py-px text-[10.5px] font-black uppercase tracking-wide">{ROTULO_TIPO[t.tipo]}</span>
            <span className="inline-flex min-w-0 items-center gap-1 break-words [overflow-wrap:anywhere]">
              {t.artista}
              {t.verificado && <VerifiedBadge className="size-3.5" />}
            </span>
            {likes && <span data-inv="FO-11">👍 {likes}</span>}
            {premio && (
              <span data-inv="FO-13" title={premio} className="min-w-0 break-words [overflow-wrap:anywhere]">
                🏆 {premio}
              </span>
            )}
            {t.presave && <span className="shrink-0 text-destaque">🚀 pre-save</span>}
          </span>
          {r && r.ultimoAutor && r.ultimoTrecho && (
            <span className="mt-1.5 block break-words rounded-lg bg-superficie-1 px-2 py-1.5 text-[12.5px] [overflow-wrap:anywhere]">
              <b>{r.ultimoAutor}:</b> <span className="text-texto-secundario">{r.ultimoTrecho}</span>
            </span>
          )}
          {r && (
            <span className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-1.5 text-[12px] text-texto-secundario">
              <MessageSquare aria-hidden="true" className="size-[13px] shrink-0" />
              <span>
                {r.total} {r.total === 1 ? "comentário" : "comentários"}
                {tempo ? ` · ${tempo}` : ""}
              </span>
            </span>
          )}
          {t.comentei === false && <b className={`${r ? "mt-0.5" : "mt-1.5"} block text-[12px] font-bold text-destaque`}>você ainda não comentou</b>}
          <span data-inv="FO-14" className="mt-1.5 flex min-w-0 items-center justify-between gap-2 text-[11.5px] text-texto-secundario">
            <span className="min-w-0 break-words">{t.lancadoEm ?? ""}</span>
            <span className="inline-flex shrink-0 items-center gap-0.5 font-bold uppercase tracking-wider text-destaque">
              Acessar
              <ChevronRight aria-hidden="true" className="size-3.5 shrink-0" />
            </span>
          </span>
        </span>
      </button>
      {t.comentei === true && (
        <span
          data-inv="FO-12"
          title="Você comentou este tópico"
          role="img"
          aria-label="Você comentou este tópico"
          className="pointer-events-none absolute left-3 top-2.5 grid size-5 place-items-center rounded-full border border-emerald-300/50 bg-emerald-500 shadow-lg"
        >
          <Check aria-hidden="true" className="size-3 text-black" strokeWidth={3} />
        </span>
      )}
      {video && (
        <button
          type="button"
          aria-label={`Reproduzir vídeo ${t.titulo}`}
          data-inv="FO-11"
          onClick={() => aoAbrir(t)}
          className="absolute left-4 top-3.5 grid h-11 w-16 place-items-center"
        >
          <span className="grid size-7 place-items-center rounded-full border border-white/20 bg-red-600/90 shadow-lg shadow-red-600/40">
            <Play aria-hidden="true" className="ml-0.5 size-3.5 fill-white text-white" />
          </span>
        </button>
      )}
    </li>
  );
}

// ------------------------------------------------------------------ folha de filtros
function FolhaFiltros({
  aberto,
  aoFechar,
  filtro,
  mudar,
  artistas,
  total,
}: {
  aberto: boolean;
  aoFechar: () => void;
  filtro: FiltroLista;
  mudar: (p: Partial<FiltroLista>) => void;
  artistas: string[];
  total: number;
}) {
  const ativos = filtrosAvancadosAtivos(filtro);
  const campo = "h-11 w-full min-w-0 rounded-xl bg-folha-2 px-3 text-[14px] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-destaque/60 [color-scheme:dark]";
  return (
    <Folha aberto={aberto} titulo="Filtros" aoFechar={aoFechar} larga movimento="beta" arrastavel>
      {(fechar) => (
        <div className="space-y-3 pb-1">
          <label className="block min-w-0">
            <span className="mb-1 block text-[11px] font-black uppercase tracking-wider text-texto-secundario">Ordenar por</span>
            <select value={filtro.ordem ?? "recentes"} onChange={(e) => mudar({ ordem: e.target.value as OrdemLista })} className={campo}>
              {ORDENS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.rotulo}
                </option>
              ))}
            </select>
          </label>
          <label data-inv="FO-5" className="block min-w-0">
            <span className="mb-1 block text-[11px] font-black uppercase tracking-wider text-texto-secundario">Artista</span>
            <select value={filtro.artista ?? ""} onChange={(e) => mudar({ artista: e.target.value || undefined })} className={campo}>
              <option value="">Todos</option>
              {artistas.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block min-w-0">
              <span className="mb-1 block text-[11px] font-black uppercase tracking-wider text-texto-secundario">Lançado de</span>
              <input type="date" value={filtro.de ?? ""} onChange={(e) => mudar({ de: e.target.value || undefined })} className={campo} />
            </label>
            <label className="block min-w-0">
              <span className="mb-1 block text-[11px] font-black uppercase tracking-wider text-texto-secundario">Até</span>
              <input type="date" value={filtro.ate ?? ""} onChange={(e) => mudar({ ate: e.target.value || undefined })} className={campo} />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              data-inv="FO-7"
              disabled={!ativos}
              onClick={() => mudar({ ordem: "recentes", artista: undefined, de: undefined, ate: undefined, naoComentei: false })}
              className={`min-h-11 min-w-0 rounded-full bg-folha-2 px-3 text-[13.5px] font-extrabold disabled:opacity-40 ${CLASSE_TOQUE}`}
            >
              Limpar filtros
            </button>
            <button type="button" onClick={() => fechar()} className={`min-h-11 min-w-0 rounded-full bg-destaque px-3 text-[13.5px] font-extrabold text-background ${CLASSE_TOQUE}`}>
              Ver {total} {total === 1 ? "tópico" : "tópicos"}
            </button>
          </div>
        </div>
      )}
    </Folha>
  );
}

// ------------------------------------------------------------------ lista
function ListaForum({ categoriaInicial, aoAbrir }: { categoriaInicial: Categoria; aoAbrir: (t: TopicoLista) => void }) {
  const dados = useListasForum();
  const [f, setF] = useState<FiltroLista>({ ...FILTRO_VAZIO, categoria: categoriaInicial });
  const [filtros, setFiltros] = useState(false);
  const mudar = (p: Partial<FiltroLista>) => setF((a) => ({ ...a, ...p }));
  const agora = Date.now();

  const daAba = daCategoria(dados.lista, f.categoria);
  const tipos = tiposDeVideo(dados.lista);
  const visiveis = filtrarLista(dados.lista, f);
  const avancado = filtrosAvancadosAtivos(f);
  const ativos = avancado || !!f.texto.trim() || f.categoria !== "tudo" || !!f.tipoVideo;
  const selecionado = f.naoComentei ? "nao" : f.categoria;

  const escolher = (id: string) => {
    if (id === "nao") setF((a) => ({ ...a, categoria: "tudo", naoComentei: true, tipoVideo: undefined, artista: undefined }));
    // Trocar de aba recomeça o filtro de artista e o tipo de vídeo (a lista é outra).
    else setF((a) => ({ ...a, categoria: id as Categoria, naoComentei: false, tipoVideo: undefined, artista: undefined }));
  };

  return (
    <>
      <div className="mx-4 mb-3 flex min-w-0 items-center rounded-full bg-superficie-1 text-texto-secundario focus-within:ring-2 focus-within:ring-destaque/60">
        <label className="flex h-11 min-w-0 flex-1 items-center gap-2 pl-3.5">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[17px] shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="text"
            data-inv="FO-3"
            aria-label="Pesquisar tópicos"
            value={f.texto}
            onChange={(e) => mudar({ texto: e.target.value })}
            placeholder="Pesquisar tópicos"
            autoComplete="off"
            enterKeyHint="search"
            className="h-11 min-w-0 flex-1 bg-transparent text-[14px] text-foreground outline-none placeholder:text-texto-secundario"
          />
        </label>
        <button
          type="button"
          data-inv="FO-4"
          aria-label={avancado ? "Filtros: ordem, artista e datas (há filtro ativo)" : "Filtros: ordem, artista e datas"}
          onClick={() => setFiltros(true)}
          className="relative grid size-11 shrink-0 place-items-center rounded-full hover:text-foreground"
        >
          <SlidersHorizontal aria-hidden="true" className="size-[18px]" />
          {avancado && <span aria-hidden="true" className="absolute right-2.5 top-2.5 size-2 rounded-full bg-destaque" />}
        </button>
      </div>

      <FileiraOpcoes
        rotulo="Categorias do Fórum"
        grupo="forum-categoria"
        selecionado={selecionado}
        onEscolher={escolher}
        itens={[
          { id: "tudo", rotulo: "Tudo" },
          { id: "musicas", rotulo: "Músicas", inv: "FO-2" },
          { id: "videos", rotulo: "Vídeos" },
          { id: "albuns", rotulo: "Álbuns" },
          { id: "nao", rotulo: "Não comentei", inv: "FO-6", desabilitado: dados.semMeusComentarios },
        ]}
      />
      {dados.avisoMeusComentarios && (
        <p className="mx-4 mt-2 break-words text-[12px] text-texto-secundario">Não deu para saber o que você já comentou; “Não comentei” fica desligado por enquanto.</p>
      )}
      {f.categoria === "videos" && tipos.length > 1 && (
        <FileiraOpcoes
          rotulo="Tipo de vídeo"
          grupo="forum-tipo-video"
          selecionado={f.tipoVideo ?? "Todos"}
          onEscolher={(id) => mudar({ tipoVideo: id === "Todos" ? undefined : id })}
          className="mt-2"
          itens={tipos.map((t, i) => ({ id: t, rotulo: t, inv: i === 0 ? "FO-8" : undefined }))}
        />
      )}

      {dados.faltando.length > 0 && (
        <div className="mx-4 mt-3 flex min-w-0 items-center justify-between gap-3 rounded-2xl bg-superficie-1 px-3 py-2 text-[12.5px]">
          <span className="min-w-0 break-words">Não deu para carregar {dados.faltando.map((a) => ROTULO_ABA[a]).join(" e ")}.</span>
          <button type="button" onClick={dados.tentarDeNovo} className={`min-h-11 shrink-0 px-2 font-bold text-destaque ${CLASSE_TOQUE}`}>
            Tentar novamente
          </button>
        </div>
      )}

      <div className="mt-2 border-t border-linha">
        {dados.carregando ? (
          <div data-inv="FO-9" data-estado="carregando" aria-busy="true">
            <p className="sr-only">Carregando tópicos da comunidade...</p>
            {[1, 2, 3, 4].map((i) => (
              <div key={i} aria-hidden="true" className="grid grid-cols-[64px_minmax(0,1fr)] gap-3 px-4 py-3.5">
                <div className="h-16 animate-pulse rounded-[10px] bg-superficie-1" />
                <div className="grid gap-2">
                  <div className="h-3.5 w-[70%] animate-pulse rounded bg-superficie-1" />
                  <div className="h-3 w-[45%] animate-pulse rounded bg-superficie-1" />
                  <div className="h-6 animate-pulse rounded bg-superficie-1" />
                </div>
              </div>
            ))}
          </div>
        ) : dados.erro ? (
          <div className="mx-4 mt-4">
            <LoadErrorState onRetry={dados.tentarDeNovo} />
            <p className="mt-2 text-center text-[12.5px] text-texto-secundario">Confira sua conexão. Seus filtros continuam salvos.</p>
          </div>
        ) : visiveis.length === 0 ? (
          <div className="mx-4 mt-5 rounded-2xl bg-superficie-1 px-4 py-6 text-center">
            <b data-inv="FO-9" className="block break-words">Nenhum tópico encontrado para esta categoria.</b>
            <p className="mt-1.5 break-words text-[12.5px] text-texto-secundario">Tente outra categoria ou limpe os filtros.</p>
            {ativos && (
              <button
                type="button"
                onClick={() => setF({ ...FILTRO_VAZIO })}
                className={`mt-3 min-h-11 min-w-0 rounded-full bg-folha-2 px-4 text-[13.5px] font-extrabold ${CLASSE_TOQUE}`}
              >
                Limpar filtros
              </button>
            )}
          </div>
        ) : (
          <ul>
            {visiveis.map((t) => (
              <LinhaTopico key={`${t.chave}|${t.id}`} t={t} agora={agora} aoAbrir={aoAbrir} />
            ))}
          </ul>
        )}
      </div>

      <FolhaFiltros aberto={filtros} aoFechar={() => setFiltros(false)} filtro={f} mudar={mudar} artistas={artistasDaLista(daAba)} total={visiveis.length} />
    </>
  );
}


/**
 * O `?id=` que está NA BARRA agora. O Fórum de hoje mexe na URL com `replace` e com o `pushState` do `useBackClose`,
 * e nesse caso o estado do roteador fica para trás da barra (a rota não vê o id); por isso lê `window.location`
 * depois de cada evento de histórico do roteador e a cada voltar do aparelho. `inicial` vale até o 1º evento (e no servidor).
 */
function useIdDaUrl(inicial: string | undefined): string | undefined {
  const router = useRouter();
  const [id, setId] = useState(inicial);
  useEffect(() => {
    const ler = () => setId(new URLSearchParams(window.location.search).get("id") || undefined);
    const depois = () => setTimeout(ler, 0);
    const desinscrever = router.history.subscribe(depois);
    window.addEventListener("popstate", depois);
    return () => {
      desinscrever();
      window.removeEventListener("popstate", depois);
    };
  }, [router]);
  return id;
}

// ------------------------------------------------------------------ tela
/**
 * `idNaUrl` = o `?id=` de agora da rota; `renderTopico` monta o Fórum de hoje já no tópico (`id` indefinido = tópico fechado,
 * o Fórum segue montado e escondido). O Fórum de hoje reescreve
 * a URL sozinho (limpa o id ao montar, põe o do tópico ao abrir, limpa ao fechar): a fase só avança nessa ordem, e
 * quando o id some depois de ter aparecido o tópico foi fechado e a lista volta.
 */
export default function ForumBeta({
  tab,
  idNaUrl: idDaRota,
  renderTopico,
}: {
  tab?: string;
  idNaUrl?: string;
  renderTopico: (aba: string, id: string | undefined) => ReactNode;
}) {
  const router = useRouter();
  const idNaUrl = useIdDaUrl(idDaRota);
  // Link direto (`?id=`: notificação, player, busca) abre a página nova do lançamento por cima da lista.
  const [lanc, setLanc] = useState<RefLancamento | null>(() => (idDaRota ? refDoLink(tab, idDaRota) : null));
  const [listaMontada, setListaMontada] = useState(!lanc);
  useEffect(() => {
    if (!lanc) setListaMontada(true);
  }, [lanc]);
  // Ao fechar a página (voltar, seta ou ação de admin) a camada dela já saiu do histórico: tira o `?id=` da barra
  // (sem ele, abrir um tópico da lista esperaria um id antigo sumir).
  const fecharLancamento = () => {
    const aba = lanc ? abaDoTipo(lanc.tipo) : tab;
    setLanc(null);
    void router.navigate({ to: "/empire-play/forum", search: { tab: aba, id: undefined } as never, replace: true });
  };
  const [topico, setTopico] = useState<{ aba: string; id: string } | null>(null);
  // 0 = esperando o Fórum de hoje limpar o id da URL ao montar · 1 = esperando ele pôr o id do tópico · 2 = tópico aberto.
  const fase = useRef<0 | 1 | 2>(1);
  // Houve "voltar" do aparelho desde que o tópico abriu? (Então a entrada que o Fórum de hoje empurrou já saiu.)
  const voltouDoAparelho = useRef(false);
  useEffect(() => {
    if (!topico) return;
    const marcar = () => {
      voltouDoAparelho.current = true;
    };
    window.addEventListener("popstate", marcar);
    return () => window.removeEventListener("popstate", marcar);
  }, [topico]);
  useEffect(() => {
    if (!topico) return;
    if (fase.current === 0) {
      if (!idNaUrl) fase.current = 1;
    } else if (fase.current === 1) {
      if (idNaUrl) fase.current = 2;
    } else if (!idNaUrl) {
      // Fechou pelo "Voltar para lista" (ou a ação de admin): o Fórum de hoje deixa para trás a entrada de histórico que
      // empurrou ao abrir o tópico (o roteador apaga a marca dela) e um "voltar" a mais não faria nada visível.
      // Sai dela aqui; pelo voltar do aparelho ela já saiu.
      if (!voltouDoAparelho.current && !(window.history.state as { __backClose?: boolean } | null)?.__backClose) window.history.back();
      setTopico(null);
    }
  }, [idNaUrl, topico]);

  // Fórum de hoje já montado? (a partir do 1º tópico aberto; nunca desmonta, para não refazer as leituras.)
  const [forumMontado, setForumMontado] = useState(!!topico);
  const [ultimaAba, setUltimaAba] = useState(topico?.aba ?? "musicas");
  // Rolagem da lista ao abrir um tópico (a lista fica escondida, mas a página encolhe e o navegador perde o ponto).
  const rolagem = useRef(0);
  const elRolagem = () => document.getElementById("app-scroll");
  const abrir = (t: TopicoLista) => {
    fase.current = idNaUrl ? 0 : 1;
    voltouDoAparelho.current = false;
    rolagem.current = elRolagem()?.scrollTop ?? 0;
    setForumMontado(true);
    setUltimaAba(abaDoTipo(t.tipo));
    setTopico({ aba: abaDoTipo(t.tipo), id: t.id });
  };
  // Volta para a lista: devolve a rolagem de antes de abrir o tópico.
  const tinhaTopico = useRef(!!topico);
  useEffect(() => {
    if (topico) {
      tinhaTopico.current = true;
      return;
    }
    if (!tinhaTopico.current) return;
    tinhaTopico.current = false;
    const y = rolagem.current;
    const el = elRolagem();
    if (!el || !y) return;
    el.scrollTo({ top: y, behavior: "instant" as ScrollBehavior });
    // O Fórum de hoje pode rolar a página ao fechar o tópico: reafirma no quadro seguinte.
    const r = requestAnimationFrame(() => el.scrollTo({ top: y, behavior: "instant" as ScrollBehavior }));
    return () => cancelAnimationFrame(r);
  }, [topico]);

  return (
    <>
      {/* `contents` (sem caixa própria) quando visível: o desenho da lista é o mesmo de antes. */}
      {listaMontada && (
      <div className={topico || lanc ? "hidden" : "contents"} aria-hidden={topico || lanc ? true : undefined}>
        <Quadro tela="forum">
          <header data-inv="FO-1" className="mx-4 mb-3 mt-1.5 min-w-0">
            <p className="mb-1 inline-flex items-center gap-1.5 text-[10.5px] font-black uppercase tracking-widest text-destaque">
              <MessageSquare aria-hidden="true" className="size-3 shrink-0" />
              Comunidade Empire Hub
            </p>
            <h1 className="min-w-0 break-words font-['Fjalla_One'] text-[30px] font-black uppercase italic leading-[1.05] tracking-[-0.02em]">Fórum</h1>
            <p className="mt-1 break-words text-[13px] text-texto-secundario">Onde os jogadores discutem cada lançamento. Comente o catálogo dos artistas.</p>
          </header>
          <ListaForum categoriaInicial={tab && ABA_PARA_CATEGORIA[tab] ? ABA_PARA_CATEGORIA[tab] : "tudo"} aoAbrir={abrir} />
        </Quadro>
      </div>
      )}
      {lanc && (
        <Suspense fallback={null}>
          <PaginaLancamento lancamento={lanc} aoFechar={fecharLancamento} />
        </Suspense>
      )}
      {forumMontado && (
        <div data-tela="forum-topico" className={topico ? undefined : "hidden"} aria-hidden={topico ? undefined : true}>
          {renderTopico(topico?.aba ?? ultimaAba, topico?.id)}
        </div>
      )}
    </>
  );
}
