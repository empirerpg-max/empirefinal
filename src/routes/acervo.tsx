import { createFileRoute, Link } from "@tanstack/react-router";
import { useBeta } from "@/hooks/useBeta";
import { useCarimboCriar } from "@/hooks/useCarimboCriar";
import { useEffect, useRef, useState, type Dispatch, type SetStateAction, type ReactNode } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Archive,
  BookOpen,
  MessageSquareText,
  Plus,
  X,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ImageIcon,
  Trash2,
  BookOpenText,
  Crown,
  Award,
  ListOrdered,
  Sparkle,
  Tags,
  CalendarDays,
  Users,
  Search,
  TrendingUp,
  Newspaper,
  Heart,
  MessageCircle,
  ExternalLink,
  Send,
  Trophy,
} from "lucide-react";
import { api, resolveImg, driveImg, fmtMoney, type Artist } from "@/lib/api";
import { SmartImg } from "@/components/SmartImg";
import { useTelegramUser, haptic } from "@/lib/telegram";
import { getStoredLogin, ehAdminPorIdLegado } from "@/components/LoginScreen";
import { useImageCrop } from "@/hooks/use-image-crop";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import { ScrollRow } from "@/components/ScrollRow";
import { classePilula, IndicadorPilula, RotuloPilula } from "@/components/Casca/FileiraSecao";
import { AbaNews } from "@/components/Social/beta/AbaNews";
import { ABAS_IMPRENSA, abaImprensaDaUrl, idInternoDaAba } from "@/lib/social/imprensa";

// Transição de "capa vira detalhe" (mesmo mecanismo do card de notícia no
// Social — layoutId + AnimatePresence) e o stagger de entrada do conteúdo
// (título, meta, texto, botão) inspirados no CodePen de referência do
// usuário, adaptados ao tema escuro do app.
const STAGGER_DELAYS = [0, 0.08, 0.16, 0.24];

// Páginas de revista aceitam 2 formatos dentro do mesmo array de strings
// (zero mudança de schema): uma URL de imagem normal, ou uma página de
// texto editorial, marcada com o prefixo abaixo + JSON. `parseJsonArray`
// no backend é tolerante a qualquer conteúdo de string, então isso nunca
// exige migração — cada leitor decide como renderizar.
const TXT_PAGE_PREFIX = "TXT::";

type TextoPagina = { titulo: string; corpo: string };

function isTextoPagina(pagina: string): boolean {
  return typeof pagina === "string" && pagina.startsWith(TXT_PAGE_PREFIX);
}

function parseTextoPagina(pagina: string): TextoPagina {
  try {
    const parsed = JSON.parse(pagina.slice(TXT_PAGE_PREFIX.length));
    return { titulo: String(parsed.titulo || ""), corpo: String(parsed.corpo || "") };
  } catch {
    return { titulo: "", corpo: "" };
  }
}

function encodeTextoPagina(t: TextoPagina): string {
  return TXT_PAGE_PREFIX + JSON.stringify(t);
}

export const Route = createFileRoute("/acervo")({
  // Atalho do "Criar" da casca: aba inicial (Revistas é a de hoje).
  // Beta: as 6 abas da Imprensa (News, Revistas, ...) e `postId` (matéria de News do sino/Início). A versão anterior só
  // reconhece revistas/entrevistas (ver `aba` em AcervoPage), como sempre.
  validateSearch: (s: Record<string, unknown>): { aba?: string; postId?: string } => ({
    aba: typeof s.aba === "string" && s.aba ? s.aba : undefined,
    postId: s.postId ? String(s.postId) : undefined,
  }),
  component: AcervoPage,
});

type Revista = {
  id: string;
  artista: string;
  titulo: string;
  capa?: string;
  paginas: string[];
  data: string;
  telegram_id?: string;
  musicas?: string[];
};

type MetacriticItem = {
  id: string;
  tipo: "musicas" | "albuns";
  titulo: string;
  artista: string;
  artistaPrincipal: string;
  artistaFotoUrl: string | null;
  capaUrl: string | null;
  nota: number;
  genero: string | null;
  releaseDateIso: string | null;
};

type PitchforkEdicao = {
  tipo: "BEST_NEW_TRACK" | "TOP_ARTIST";
  periodoId: string;
  curtidas: number;
  curtidoPorMim: boolean;
  comentarios: number;
  titulo: string;
  artista: string;
  capaUrl: string | null;
  nota: number | null;
  texto: string;
  linkTipo: string | null;
  linkId: string | null;
  geradoEm: string | null;
};

type Pergunta = { pergunta: string; resposta: string };

type Entrevista = {
  id: string;
  artista: string;
  titulo: string;
  capa?: string;
  perguntas: Pergunta[];
  data: string;
  telegram_id?: string;
  musicas?: string[];
};

async function uploadToDrive(file: File): Promise<string | null> {
  try {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("fileName", file.name);
    formData.append("folderType", "acervo");
    const res = await fetch("/api/gestao/upload", { method: "POST", body: formData });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.success && data?.data?.fileUrl) return data.data.fileUrl as string;
  } catch (err) {
    console.error("Erro no upload:", err);
  }
  return null;
}

function AcervoPage() {
  const beta = useBeta().estado.versao === "beta";
  // Matéria de News aberta pelo `?postId=`: o id fica guardado AQUI (acima da aba) para não reabrir ao trocar de aba e voltar.
  const postIdConsumido = useRef<string | null>(null);
  const { user } = useTelegramUser();
  // Login via usuário/senha (fora do Telegram) guarda o telegram_id
  // histórico em localStorage — sem isso, quem entra pelo navegador (não
  // pelo Telegram) nunca tinha user?.id preenchido, e a tela achava que o
  // jogador não tinha nenhum artista vinculado mesmo tendo (mesmo padrão já
  // usado em /perfil).
  const tgId = (typeof window !== "undefined" ? localStorage.getItem("empire_tg_id") : null) || user?.id || "";
  const { aba: abaBruta, postId } = Route.useSearch();
  // Beta: News é a aba de entrada; a versão anterior só reconhece revistas/entrevistas, como sempre.
  const aba = beta ? idInternoDaAba(abaImprensaDaUrl({ aba: abaBruta })) : abaBruta === "revistas" || abaBruta === "entrevistas" ? abaBruta : undefined;
  const [tabEstado, setTab] = useState<"news" | "revistas" | "entrevistas" | "forbes" | "metacritic" | "pitchfork">(
    aba || "revistas",
  );
  // A troca de versão não remonta a tela: a anterior nunca mostra a aba News.
  const tab = !beta && tabEstado === "news" ? "revistas" : tabEstado;
  // "?aba=" mudando com a página aberta, ou o mesmo item do Criar tocado de
  // novo (carimbo novo, ex.: "Revista" depois de trocar de aba aqui): só as trocas.
  const { carimbo } = useCarimboCriar();
  const abaAnterior = useRef({ aba, carimbo });
  useEffect(() => {
    const antes = abaAnterior.current;
    if (antes.aba === aba && antes.carimbo === carimbo) return;
    abaAnterior.current = { aba, carimbo };
    setTab(aba || "revistas");
  }, [aba, carimbo]);
  const [revistas, setRevistas] = useState<Revista[]>([]);
  const [entrevistas, setEntrevistas] = useState<Entrevista[]>([]);
  const [forbes, setForbes] = useState<Artist[] | null>(null);
  const [metacritic, setMetacritic] = useState<{ semanaId: string | null; itens: MetacriticItem[] } | null>(null);
  const [pitchfork, setPitchfork] = useState<PitchforkEdicao[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [myArtists, setMyArtists] = useState<any[]>([]);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedRevista, setSelectedRevista] = useState<Revista | null>(null);
  const [editingRevista, setEditingRevista] = useState<Revista | null>(null);
  const [selectedEntrevista, setSelectedEntrevista] = useState<Entrevista | null>(null);

  const card = "rounded-[1.75rem] bg-superficie-1 border border-linha transition-all";
  // Cartão que se toca (abre revista/entrevista/música): borda de controle, 3:1 no claro.
  const cardControle = "rounded-[1.75rem] bg-superficie-1 border border-linha-controle transition-all";
  const inputCls =
    "w-full bg-superficie-1 border border-linha rounded-2xl p-3.5 text-base font-medium focus:outline-none focus:border-primary/50 transition-colors placeholder:text-muted-foreground/60";

  async function loadAll() {
    setLoading(true);
    const [r, e] = await Promise.all([api.listarRevistasAcervo(), api.listarEntrevistasAcervo()]);
    setRevistas(r);
    setEntrevistas(e);
    setLoading(false);
  }

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (tab !== "forbes" || forbes !== null) return;
    api.listarTodos().then((artists) => {
      const ranked = artists
        .filter((a) => a.fortuna_total !== null)
        .sort((a, b) => (b.fortuna_total || 0) - (a.fortuna_total || 0));
      setForbes(ranked);
    });
  }, [tab, forbes]);

  useEffect(() => {
    if (tab !== "metacritic" || metacritic !== null) return;
    api.listarMetacriticAcervo().then((r) => setMetacritic({ semanaId: r.semanaId, itens: r.itens }));
  }, [tab, metacritic]);

  useEffect(() => {
    if (tab !== "pitchfork" || pitchfork !== null) return;
    api.listarPitchfork(getStoredLogin()?.id || "").then((r) => setPitchfork(r.edicoes));
  }, [tab, pitchfork]);

  useEffect(() => {
    if (!tgId || tgId === "guest") return;
    api.meusArtistas(tgId).then(setMyArtists).catch(() => setMyArtists([]));
  }, [tgId]);

  return (
    <div className="flex-1 bg-background min-h-dvh pb-32" data-tela={beta ? "imprensa" : undefined}>
      {/* max-w trava o conteudo em telas largas (desktop) — sem isso o grid
          de 2 colunas esticava a ponto da capa da revista ocupar quase a
          tela inteira, porque nada limitava a largura do container. */}
      <div className="max-w-3xl mx-auto" data-conteudo-beta={beta ? "" : undefined}>
      <div className="px-4 pt-6 pb-4">
        <div className="flex items-center gap-2 mb-1">
          <Archive className="size-5 text-primary" />
          <h1 className="text-xl font-black uppercase tracking-tight">{beta ? "Imprensa" : "Acervo"}</h1>
        </div>
        <p className="text-xs text-muted-foreground font-medium">
          Entrevistas e edições de revista dos artistas do Empire.
        </p>
      </div>

      {beta ? (
        <BarraImprensaBeta
          tab={tab}
          aoEscolher={(id) => {
            haptic.selection();
            setTab(id);
          }}
        />
      ) : (
      <div className="px-4 flex flex-wrap gap-2 mb-5">
        <button
          onClick={() => {
            haptic.selection();
            setTab("revistas");
          }}
          className={`relative shrink-0 px-4 py-2.5 rounded-2xl font-black text-xs uppercase flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
            tab === "revistas"
              ? "text-primary-foreground shadow-[0_4px_18px_-4px_var(--primary)]"
              : "text-muted-foreground border border-linha bg-white/[0.03] backdrop-blur-md hover:bg-white/[0.06]"
          }`}
        >
          {tab === "revistas" && <span className="absolute inset-0 rounded-2xl bg-gradient-to-br from-primary via-primary to-fundo-fucsia-500-80" aria-hidden="true" />}
          <BookOpen className="relative z-10 size-3.5" /> <span className="relative z-10">Revistas</span>
        </button>
        <button
          onClick={() => {
            haptic.selection();
            setTab("entrevistas");
          }}
          className={`relative shrink-0 px-4 py-2.5 rounded-2xl font-black text-xs uppercase flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
            tab === "entrevistas"
              ? "text-primary-foreground shadow-[0_4px_18px_-4px_var(--primary)]"
              : "text-muted-foreground border border-linha bg-white/[0.03] backdrop-blur-md hover:bg-white/[0.06]"
          }`}
        >
          {tab === "entrevistas" && <span className="absolute inset-0 rounded-2xl bg-gradient-to-br from-primary via-primary to-fundo-fucsia-500-80" aria-hidden="true" />}
          <MessageSquareText className="relative z-10 size-3.5" /> <span className="relative z-10">Entrevistas</span>
        </button>
        <button
          onClick={() => {
            haptic.selection();
            setTab("forbes");
          }}
          className={`relative shrink-0 px-4 py-2.5 rounded-2xl font-black text-xs uppercase flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
            tab === "forbes"
              ? "text-primary-foreground shadow-[0_4px_18px_-4px_var(--primary)]"
              : "text-muted-foreground border border-linha bg-white/[0.03] backdrop-blur-md hover:bg-white/[0.06]"
          }`}
        >
          {tab === "forbes" && <span className="absolute inset-0 rounded-2xl bg-gradient-to-br from-primary via-primary to-fundo-fucsia-500-80" aria-hidden="true" />}
          <Crown className="relative z-10 size-3.5" /> <span className="relative z-10">Forbes</span>
        </button>
        <button
          onClick={() => {
            haptic.selection();
            setTab("metacritic");
          }}
          className={`relative shrink-0 px-4 py-2.5 rounded-2xl font-black text-xs uppercase flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
            tab === "metacritic"
              ? "text-primary-foreground shadow-[0_4px_18px_-4px_var(--primary)]"
              : "text-muted-foreground border border-linha bg-white/[0.03] backdrop-blur-md hover:bg-white/[0.06]"
          }`}
        >
          {tab === "metacritic" && <span className="absolute inset-0 rounded-2xl bg-gradient-to-br from-primary via-primary to-fundo-fucsia-500-80" aria-hidden="true" />}
          <Award className="relative z-10 size-3.5" /> <span className="relative z-10">Metacritic</span>
        </button>
        <button
          onClick={() => {
            haptic.selection();
            setTab("pitchfork");
          }}
          className={`relative shrink-0 px-4 py-2.5 rounded-2xl font-black text-xs uppercase flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
            tab === "pitchfork"
              ? "text-primary-foreground shadow-[0_4px_18px_-4px_var(--primary)]"
              : "text-muted-foreground border border-linha bg-white/[0.03] backdrop-blur-md hover:bg-white/[0.06]"
          }`}
        >
          {tab === "pitchfork" && <span className="absolute inset-0 rounded-2xl bg-gradient-to-br from-primary via-primary to-fundo-fucsia-500-80" aria-hidden="true" />}
          <Newspaper className="relative z-10 size-3.5" /> <span className="relative z-10">Empirefork</span>
        </button>
        <Link
          to="/awards"
          onClick={() => haptic.selection()}
          className="relative shrink-0 px-4 py-2.5 rounded-2xl font-black text-xs uppercase flex items-center justify-center gap-1.5 transition-all active:scale-95 text-muted-foreground border border-linha bg-white/[0.03] backdrop-blur-md hover:bg-white/[0.06]"
        >
          <Trophy className="size-3.5" /> <span>Awards</span>
        </Link>
      </div>
      )}

      <div className="px-4">
        {tab === "news" ? (
          <AbaNews postId={postId === postIdConsumido.current ? undefined : postId} aoConsumirPostId={(id) => { postIdConsumido.current = id; }} />
        ) : tab === "forbes" ? (
          forbes === null ? (
            <div className="flex flex-col items-center justify-center p-20 gap-4">
              <Loader2 className="size-8 text-primary animate-spin" />
            </div>
          ) : forbes.length === 0 ? (
            <EmptyState text="Nenhum artista com Fortuna Total preenchida ainda." />
          ) : (
            <div className="grid gap-2">
              {forbes.map((a, idx) => (
                <div key={a.nome} className={`${card} p-3.5 flex items-center gap-3`}>
                  <span
                    className={`w-7 shrink-0 text-center text-sm font-black ${
                      idx === 0 ? "text-texto-ambar-400" : idx === 1 ? "text-texto-ardosia-300" : idx === 2 ? "text-texto-ambar-700" : "text-muted-foreground"
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <div className="size-11 shrink-0 rounded-xl overflow-hidden bg-secondary">
                    {a.foto && (
                      <SmartImg src={a.foto} size={150} alt="" className="w-full h-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold leading-snug truncate">{a.nome}</p>
                    <p className="text-[10px] text-muted-foreground font-medium">{a.gravadora}</p>
                  </div>
                  <p className="text-sm font-black text-primary shrink-0">{fmtMoney(a.fortuna_total || 0)}</p>
                </div>
              ))}
            </div>
          )
        ) : tab === "metacritic" ? (
          // Só o Beta ganha o embrulho (gancho do alvo de 44 px): na versão anterior o DOM é o da base, sem nó novo.
          beta ? (
            <div data-peca-social="imprensa-antiga" className={classeModal(true)}>
              <MetacriticTab metacritic={metacritic} card={cardControle} />
            </div>
          ) : (
            <MetacriticTab metacritic={metacritic} card={cardControle} />
          )
        ) : tab === "pitchfork" ? (
          // Só o Beta ganha o embrulho (gancho do alvo de 44 px): na versão anterior o DOM é o da base, sem nó novo.
          beta ? (
            <div data-peca-social="imprensa-antiga" className={classeModal(true)}>
              <PitchforkTab edicoes={pitchfork} />
            </div>
          ) : (
            <PitchforkTab edicoes={pitchfork} />
          )
        ) : loading ? (
          <div className="flex flex-col items-center justify-center p-20 gap-4">
            <Loader2 className="size-8 text-primary animate-spin" />
          </div>
        ) : tab === "revistas" ? (
          revistas.length === 0 ? (
            <EmptyState text="Nenhuma revista publicada ainda." />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {revistas.map((r) => (
                <motion.button
                  key={r.id}
                  layoutId={`revista-card-${r.id}`}
                  onClick={() => {
                    haptic.selection();
                    setSelectedRevista(r);
                  }}
                  className={`${cardControle} overflow-hidden text-left active:scale-95`}
                >
                  <motion.div layoutId={`revista-cover-${r.id}`} className="aspect-[3/4] bg-secondary">
                    {r.capa && (
                      <img
                        src={resolveImg(r.capa)}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                        loading="lazy"
                      />
                    )}
                  </motion.div>
                  <div className="p-2.5">
                    <p className="text-[10px] font-black uppercase text-primary truncate">{r.artista}</p>
                    <p className="text-xs font-bold leading-snug line-clamp-2">{r.titulo}</p>
                    <p className="text-[10px] text-muted-foreground font-medium mt-1">{r.paginas.length} páginas</p>
                  </div>
                </motion.button>
              ))}
            </div>
          )
        ) : entrevistas.length === 0 ? (
          <EmptyState text="Nenhuma entrevista publicada ainda." />
        ) : (
          <div className="grid gap-3">
            {entrevistas.map((e) => (
              <motion.button
                key={e.id}
                layoutId={`entrevista-card-${e.id}`}
                onClick={() => {
                  haptic.selection();
                  setSelectedEntrevista(e);
                }}
                className={`${cardControle} p-3.5 flex items-center gap-3 text-left active:scale-95`}
              >
                <motion.div layoutId={`entrevista-cover-${e.id}`} className="size-14 shrink-0 rounded-xl overflow-hidden bg-secondary">
                  {e.capa && (
                    <img src={resolveImg(e.capa)} className="w-full h-full object-cover" referrerPolicy="no-referrer" loading="lazy" />
                  )}
                </motion.div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-black uppercase text-primary truncate">{e.artista}</p>
                  <p className="text-sm font-bold leading-snug line-clamp-2">{e.titulo}</p>
                  <p className="text-[10px] text-muted-foreground font-medium mt-0.5">
                    {e.perguntas.length} pergunta{e.perguntas.length === 1 ? "" : "s"}
                  </p>
                </div>
              </motion.button>
            ))}
          </div>
        )}
      </div>
      </div>

      {tab !== "news" && tab !== "forbes" && tab !== "metacritic" && tab !== "pitchfork" && (
        <button
          onClick={() => {
            haptic.light();
            setIsCreateOpen(true);
          }}
          className={`fixed ${beta ? "" : "bottom-24 "}right-5 size-14 rounded-full bg-primary text-primary-foreground grid place-items-center shadow-2xl active:scale-90 transition-transform z-40`}
          // Beta: acima da barra de abas e do player (variáveis da casca).
          style={beta ? { bottom: "calc(var(--casca-acima-player, var(--casca-baixo)) + 1rem)" } : undefined}
        >
          <Plus className="size-6" />
        </button>
      )}

      {selectedRevista && (
        <RevistaViewer
          revista={selectedRevista}
          tgId={tgId}
          beta={beta}
          onClose={() => setSelectedRevista(null)}
          onEdit={() => {
            setEditingRevista(selectedRevista);
            setSelectedRevista(null);
          }}
        />
      )}
      {selectedEntrevista && (
        <EntrevistaViewer entrevista={selectedEntrevista} beta={beta} onClose={() => setSelectedEntrevista(null)} />
      )}
      {isCreateOpen && tab !== "news" && tab !== "forbes" && tab !== "metacritic" && tab !== "pitchfork" && (
        <CreateModal
          tab={tab}
          myArtists={myArtists}
          inputCls={inputCls}
          tgId={tgId}
          beta={beta}
          onClose={() => setIsCreateOpen(false)}
          onCreated={() => {
            setIsCreateOpen(false);
            loadAll();
          }}
        />
      )}
      {editingRevista && (
        <CreateModal
          tab="revistas"
          myArtists={myArtists}
          inputCls={inputCls}
          tgId={tgId}
          editing={editingRevista}
          beta={beta}
          onClose={() => setEditingRevista(null)}
          onCreated={() => {
            setEditingRevista(null);
            loadAll();
          }}
        />
      )}
    </div>
  );
}

/**
 * Fileira da Imprensa no Beta: as 6 abas em uma fileira rolável (texto sempre inteiro, nunca "…"), mais o atalho
 * para as Awards que a tela de hoje já tinha (é um link, não uma aba).
 */
function BarraImprensaBeta({ tab, aoEscolher }: { tab: string; aoEscolher: (id: ReturnType<typeof idInternoDaAba>) => void }) {
  const selecionada = ABAS_IMPRENSA.find((a) => idInternoDaAba(a) === tab) ?? "News";
  return (
    <ScrollRow rotulo="Imprensa" selecionado={selecionada} className="mb-4">
      {ABAS_IMPRENSA.map((a, i) => (
        <div key={a} data-scroll-item={a} className={`shrink-0 pr-2 ${i === 0 ? "pl-4" : ""}`}>
          <button type="button" aria-pressed={a === selecionada} onClick={() => aoEscolher(idInternoDaAba(a))} className={classePilula(a === selecionada)}>
            <IndicadorPilula ativa={a === selecionada} grupo="imprensa-abas" />
            <RotuloPilula>{a}</RotuloPilula>
          </button>
        </div>
      ))}
      <div data-scroll-item="Awards" className="shrink-0 pr-4">
        <Link to="/awards" onClick={() => haptic.selection()} className={classePilula(false)}>
          <RotuloPilula>Awards</RotuloPilula>
        </Link>
      </div>
    </ScrollRow>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="w-full p-8 rounded-[1.75rem] bg-card/50 border-2 border-dashed border-primary/20 flex flex-col items-center text-center min-h-40 gap-2 mt-6">
      <Archive className="size-8 text-primary/60" />
      <p className="text-sm font-black uppercase tracking-tight">Vazio por aqui</p>
      <p className="text-[11px] font-medium text-muted-foreground leading-snug max-w-[16rem]">{text}</p>
    </div>
  );
}

// Cor da nota — mesma escala semântica já usada em ScoreBadge (≥75 verde,
// ≥50 amarelo, <50 vermelho), só que aqui vira o "quadrado colorido plano"
// que é a assinatura visual do Metacritic de verdade, adaptado pro tema
// escuro do app (fundo sólido + texto preto, igual a referência, em vez de
// pill translúcida).
function metacriticScoreColor(nota: number): string {
  if (nota >= 75) return "bg-fundo-esmeralda-400";
  if (nota >= 50) return "bg-fundo-ambar-400";
  return "bg-fundo-rosado-500";
}

function metacriticAno(iso: string | null): string | null {
  if (!iso) return null;
  const ano = iso.slice(0, 4);
  return /^\d{4}$/.test(ano) ? ano : null;
}

// Card usado nas 3 visões em grade (Recentes / Por Estilo / Por Ano) —
// capa + faixa colorida no topo (força/fraqueza da nota, tipo o destaque
// das capas de "New and Notable" do Metacritic real) + selo de nota no
// canto, quadrado e chapado (não pill), + tag Música/Álbum sempre visível
// (pedido explícito: álbum também precisa aparecer, não só música).
function MetacriticGridCard({ item }: { item: MetacriticItem }) {
  const ano = metacriticAno(item.releaseDateIso);
  return (
    <Link
      to="/empire-play/forum"
      search={{ tab: item.tipo, id: item.id }}
      onClick={() => haptic.selection()}
      className="group block rounded-2xl overflow-hidden bg-superficie-1 border border-linha-controle active:scale-[0.97] transition-transform"
    >
      <div className={`h-1 w-full ${metacriticScoreColor(item.nota)}`} aria-hidden="true" />
      <div className="aspect-square w-full bg-secondary relative">
        {item.capaUrl && (
          <img
            src={resolveImg(item.capaUrl)}
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
            loading="lazy"
          />
        )}
        {/* Selo menor no celular (era fixo em 2.25rem/h-9) — em grids de 3
            colunas numa tela estreita, esse tamanho fixo sobrava pouco
            espaço dentro da capa e o selo ficava espremido/cortado contra a
            borda. Volta ao tamanho original a partir de sm. */}
        <span
          className={`absolute bottom-1 right-1 sm:bottom-2 sm:right-2 min-w-[1.75rem] h-7 sm:min-w-[2.25rem] sm:h-9 px-1 sm:px-1.5 rounded-md sm:rounded-lg grid place-items-center text-black text-xs sm:text-sm font-black shadow-lg leading-none ${metacriticScoreColor(item.nota)}`}
        >
          {item.nota.toFixed(0)}
        </span>
      </div>
      <div className="p-2 sm:p-2.5 space-y-1">
        <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap">
          <span className="text-[8px] sm:text-[9px] font-black uppercase tracking-wide text-primary px-1 sm:px-1.5 py-0.5 rounded bg-primary/15">
            {item.tipo === "albuns" ? "Álbum" : "Música"}
          </span>
          {ano && <span className="text-[8px] sm:text-[9px] font-bold text-muted-foreground">{ano}</span>}
        </div>
        <p className="text-[11px] sm:text-xs font-bold leading-snug truncate">{item.titulo}</p>
        <p className="text-[9px] sm:text-[10px] text-muted-foreground font-medium truncate">{item.artista}</p>
      </div>
    </Link>
  );
}

// Cabeçalho de seção editorial (grande/itálico/black, com régua embaixo) —
// mesma linguagem tipográfica já usada nos títulos do app, inspirado no
// sublinhado do "New and Notable" do Metacritic real.
function MetacriticSectionHeader({ children }: { children: string }) {
  return (
    <div className="pb-2 border-b-2 border-linha">
      <h3 className="text-lg font-black italic uppercase tracking-tight text-texto-principal">{children}</h3>
    </div>
  );
}

// "Empirefork" — inspirado direto na referência que o usuário trouxe
// (pitchfork.com/reviews/best/tracks + o selo preto/vermelho "Best New
// Track"), mas simples de propósito: sem geração ao vivo, só lê o que o
// Apps Script já deixou pronto na aba "Pitchfork" (ver pitchforkController.ts
// no backend). Dois blocos fixos por edição: Best New Track (cálculo
// simples, sem IA) e Top Artist (matéria escrita por IA, gerada dentro da
// própria planilha).
function PitchforkTab({ edicoes }: { edicoes: PitchforkEdicao[] | null }) {
  if (edicoes === null) {
    return (
      <div className="flex flex-col items-center justify-center p-20 gap-4">
        <Loader2 className="size-8 text-primary animate-spin" />
      </div>
    );
  }
  if (edicoes.length === 0) {
    return <EmptyState text="Nenhuma edição do Empirefork publicada ainda." />;
  }

  const bestNewTrack = edicoes.find((e) => e.tipo === "BEST_NEW_TRACK");
  const topArtist = edicoes.find((e) => e.tipo === "TOP_ARTIST");
  const periodoId = bestNewTrack?.periodoId || topArtist?.periodoId || "";

  return (
    <div className="space-y-7">
      <div className="space-y-1 py-2">
        <p className="text-4xl font-black italic tracking-tighter text-texto-principal leading-none">Empirefork</p>
        {periodoId && (
          <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-muted-foreground">
            Edição · {periodoId}
          </p>
        )}
      </div>

      {bestNewTrack && (
        <PitchforkBestNewTrackCard edicao={bestNewTrack} />
      )}

      {topArtist && <PitchforkTopArtistCard edicao={topArtist} />}

      <PitchforkArquivo />
    </div>
  );
}

const MES_NOMES = [
  "Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez",
];

function formatarMes(mes: string): string {
  const [ano, mm] = mes.split("-");
  const idx = Number(mm) - 1;
  return `${MES_NOMES[idx] || mm} ${ano}`;
}

// Arquivo — edições anteriores, organizadas por mês/ano, crescendo à
// medida que novas edições vão sendo geradas (uma aba "Arquivo AAAA-MM"
// por mês na planilha, nunca sobrescrita).
function PitchforkArquivo() {
  const [meses, setMeses] = useState<string[] | null>(null);
  const [mesSelecionado, setMesSelecionado] = useState<string | null>(null);
  const [edicoesPorMes, setEdicoesPorMes] = useState<Record<string, PitchforkEdicao[]>>({});

  useEffect(() => {
    api.pitchforkMeses().then((r) => setMeses(r.meses));
  }, []);

  async function selecionarMes(mes: string) {
    haptic.selection();
    const proximo = mesSelecionado === mes ? null : mes;
    setMesSelecionado(proximo);
    if (proximo && !edicoesPorMes[proximo]) {
      const r = await api.pitchforkArquivo(proximo, getStoredLogin()?.id || "");
      setEdicoesPorMes((prev) => ({ ...prev, [proximo]: r.edicoes }));
    }
  }

  if (meses === null || meses.length === 0) return null;

  return (
    <div className="space-y-4 pt-2">
      <div className="flex items-center gap-2">
        <Archive className="size-4 text-muted-foreground" />
        <p className="text-xs font-black uppercase tracking-[0.2em] text-muted-foreground">Edições anteriores</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {meses.map((mes) => (
          <button
            key={mes}
            onClick={() => selecionarMes(mes)}
            className={`shrink-0 px-3.5 py-2 rounded-full text-[11px] font-black uppercase tracking-wide transition-all active:scale-95 ${
              mesSelecionado === mes
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground border border-linha bg-white/[0.03] backdrop-blur-md hover:bg-white/[0.06]"
            }`}
          >
            {formatarMes(mes)}
          </button>
        ))}
      </div>

      {mesSelecionado && (
        <div className="space-y-5 pt-1">
          {!edicoesPorMes[mesSelecionado] ? (
            <div className="flex justify-center py-8">
              <Loader2 className="size-6 text-primary animate-spin" />
            </div>
          ) : edicoesPorMes[mesSelecionado].length === 0 ? (
            <p className="text-xs text-muted-foreground font-medium text-center py-4">
              Nenhuma edição registrada nesse mês.
            </p>
          ) : (
            edicoesPorMes[mesSelecionado].map((e, i) =>
              e.tipo === "BEST_NEW_TRACK" ? (
                <PitchforkBestNewTrackCard key={`${e.tipo}-${i}`} edicao={e} />
              ) : (
                <PitchforkTopArtistCard key={`${e.tipo}-${i}`} edicao={e} />
              ),
            )
          )}
        </div>
      )}
    </div>
  );
}

// Classe de vidro (glass) — mesmo tratamento visual dos chips de tab
// (backdrop-blur + borda translúcida), usado nos botões "Ver música"/"Ver
// artista" pra "sair" do card sem competir com like/comentário.
const GLASS_CTA_CLS =
  "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[11px] font-black uppercase tracking-wide text-texto-principal bg-superficie-2 border border-linha-controle-4 backdrop-blur-md active:scale-95 transition-transform hover:bg-superficie-3";

function PitchforkActionsBar({
  edicao,
  comentarios,
  setComentarios,
  aberto,
  setAberto,
}: {
  edicao: PitchforkEdicao;
  comentarios: Record<string, { id: string; nome: string; fotoPerfil: string | null; comentario: string; data: string }[]>;
  setComentarios: Dispatch<SetStateAction<typeof comentarios>>;
  aberto: boolean;
  setAberto: (v: boolean) => void;
}) {
  const chave = `${edicao.tipo}::${edicao.periodoId}`;
  const [curtidas, setCurtidas] = useState(edicao.curtidas);
  const [curtido, setCurtido] = useState(edicao.curtidoPorMim);
  const [totalComentarios, setTotalComentarios] = useState(edicao.comentarios);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const login = getStoredLogin();
  const beta = useBeta().estado.versao === "beta";

  async function curtir() {
    if (!login?.id) return;
    haptic.selection();
    const estadoAnterior = { curtido, curtidas };
    setCurtido((c) => !c);
    setCurtidas((n) => (curtido ? n - 1 : n + 1));
    const r = await api.pitchforkCurtir(edicao.tipo, edicao.periodoId, login.id);
    if (r.success && typeof r.curtidas === "number") {
      setCurtidas(r.curtidas);
      setCurtido(!!r.curtidoPorMim);
    } else {
      // Backend não confirmou — desfaz o otimismo, senão o botão mente.
      setCurtido(estadoAnterior.curtido);
      setCurtidas(estadoAnterior.curtidas);
    }
  }

  async function abrirComentarios() {
    const proximo = !aberto;
    setAberto(proximo);
    if (proximo && !comentarios[chave]) {
      const r = await api.pitchforkComentarios(edicao.tipo, edicao.periodoId);
      setComentarios((prev) => ({ ...prev, [chave]: r.comentarios }));
    }
  }

  async function enviarComentario() {
    const valor = texto.trim();
    if (!valor || !login?.id || enviando) return;
    setEnviando(true);
    haptic.selection();
    const r = await api.pitchforkComentar(edicao.tipo, edicao.periodoId, login.id, login.nome, valor);
    setEnviando(false);
    if (r.success) {
      setTexto("");
      setTotalComentarios((n) => n + 1);
      const atualizados = await api.pitchforkComentarios(edicao.tipo, edicao.periodoId);
      setComentarios((prev) => ({ ...prev, [chave]: atualizados.comentarios }));
    }
  }

  return (
    <div data-peca-social="empirefork-comentarios" className={classeModal(beta)} onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center gap-2 px-4 pb-3 pt-2">
        <button
          onClick={curtir}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black bg-white/[0.06] border border-linha-controle active:scale-95 transition-transform"
        >
          <Heart className={`size-3.5 ${curtido ? "fill-icone-vermelho-500 text-texto-vermelho-500" : "text-muted-foreground"}`} strokeWidth={2.5} />
          <span className={curtido ? "text-texto-vermelho-500" : "text-muted-foreground"}>{curtidas}</span>
        </button>
        <button
          onClick={abrirComentarios}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black bg-white/[0.06] border border-linha-controle active:scale-95 transition-transform"
        >
          <MessageCircle className="size-3.5 text-muted-foreground" strokeWidth={2.5} />
          <span className="text-muted-foreground">{totalComentarios}</span>
        </button>
      </div>

      {aberto && (
        <div className="px-4 pb-4 space-y-3 border-t border-linha pt-3">
          {!comentarios[chave] ? (
            <div className="flex justify-center py-3">
              <Loader2 className="size-4 text-primary animate-spin" />
            </div>
          ) : comentarios[chave].length === 0 ? (
            <p className="text-xs text-muted-foreground font-medium text-center py-2">
              Nenhum comentário ainda — seja o primeiro.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-64 overflow-y-auto">
              {comentarios[chave].map((c) => (
                <div key={c.id} className="flex gap-2">
                  <div className="size-7 shrink-0 rounded-full overflow-hidden bg-secondary">
                    {c.fotoPerfil && (
                      <SmartImg src={c.fotoPerfil} size={80} alt="" className="w-full h-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 bg-white/[0.04] rounded-2xl rounded-tl-sm px-3 py-2">
                    <p className="text-[11px] font-black text-texto-principal">{c.nome}</p>
                    <p className="text-xs text-texto-secundario-3 leading-snug break-words">{c.comentario}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {login?.id && (
            <div className="flex items-center gap-2 pt-1">
              <input
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && enviarComentario()}
                placeholder="Comente essa matéria..."
                className={`flex-1 bg-superficie-1 border border-linha rounded-full px-3.5 py-2 text-xs font-medium focus:outline-none focus:border-primary/50 placeholder:text-muted-foreground/50${beta ? " min-h-11" : ""}`}
              />
              <button
                onClick={enviarComentario}
                disabled={!texto.trim() || enviando}
                className="shrink-0 size-8 rounded-full bg-primary flex items-center justify-center disabled:opacity-40 active:scale-95 transition-transform"
              >
                {enviando ? <Loader2 className="size-3.5 animate-spin text-primary-foreground" /> : <Send className="size-3.5 text-primary-foreground" strokeWidth={2.5} />}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PitchforkBestNewTrackCard({ edicao }: { edicao: PitchforkEdicao }) {
  const [comentarios, setComentarios] = useState<Record<string, { id: string; nome: string; fotoPerfil: string | null; comentario: string; data: string }[]>>({});
  const [aberto, setAberto] = useState(false);

  return (
    <div className="relative rounded-[1.75rem] overflow-hidden bg-cartao-edicao border border-linha">
      {/* Triângulo de canto — o mesmo tratamento gráfico do selo real da
          Pitchfork, adaptado pro vermelho já usado no resto do app pra
          "destaque"/urgência. */}
      <div
        className="absolute top-0 right-0 size-16 bg-fundo-vermelho-500"
        style={{ clipPath: "polygon(100% 0, 0 0, 100% 100%)" }}
        aria-hidden="true"
      />
      <div className="p-4 pb-3">
        <div className="flex items-center gap-1.5">
          <TrendingUp className="size-4 text-texto-vermelho-500" strokeWidth={2.5} />
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-texto-vermelho-500">Best New Track</p>
        </div>
      </div>

      <div className="px-4 flex gap-3 items-center">
        <div className="size-14 shrink-0 rounded-lg overflow-hidden bg-secondary">
          {edicao.capaUrl && (
            <img src={resolveImg(edicao.capaUrl)} className="w-full h-full object-cover" referrerPolicy="no-referrer" loading="lazy" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xl font-black text-texto-principal leading-[1.05] tracking-tight">{edicao.titulo}</p>
          <p className="text-xs text-texto-secundario-4 font-bold uppercase tracking-wide truncate mt-0.5">{edicao.artista}</p>
        </div>
        {edicao.nota !== null && (
          <div className="shrink-0 text-center">
            <p className="text-2xl font-black text-texto-vermelho-500 leading-none">{edicao.nota.toFixed(0)}</p>
            <p className="text-[8px] font-bold uppercase text-texto-secundario-2 tracking-wide">Metacritic</p>
          </div>
        )}
      </div>

      {edicao.texto && (
        <p className="px-4 pt-3 text-sm text-texto-secundario-3 leading-relaxed italic">"{edicao.texto.replace(/^"|"$/g, "")}"</p>
      )}

      <div className="px-4 pt-3">
        <Link
          to="/empire-play/forum"
          search={{ tab: edicao.linkTipo || "musicas", id: edicao.linkId || "" }}
          onClick={() => haptic.selection()}
          className={GLASS_CTA_CLS}
        >
          Ver música <ExternalLink className="size-3" strokeWidth={2.5} />
        </Link>
      </div>

      <PitchforkActionsBar edicao={edicao} comentarios={comentarios} setComentarios={setComentarios} aberto={aberto} setAberto={setAberto} />
    </div>
  );
}

function PitchforkTopArtistCard({ edicao }: { edicao: PitchforkEdicao }) {
  const [comentarios, setComentarios] = useState<Record<string, { id: string; nome: string; fotoPerfil: string | null; comentario: string; data: string }[]>>({});
  const [aberto, setAberto] = useState(false);

  const blocos = edicao.texto.split(/\n\s*\n/).filter((p) => p.trim());
  const manchete = blocos[0] || edicao.artista;
  const corpo = blocos.slice(1);

  return (
    <div className="relative rounded-[1.75rem] overflow-hidden bg-white/[0.04] border border-linha">
      <div className="absolute top-0 left-0 w-1.5 h-20 bg-primary" aria-hidden="true" />
      <div className="p-4 pb-3 flex items-center gap-3">
        <div className="size-11 shrink-0 rounded-full overflow-hidden bg-secondary border-2 border-primary/50">
          {edicao.capaUrl && (
            <SmartImg src={edicao.capaUrl} size={150} alt="" className="w-full h-full object-cover" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-black uppercase tracking-[0.25em] text-primary">Top Artist</p>
          <p className="text-sm font-bold text-texto-principal truncate">{edicao.artista}</p>
        </div>
        {edicao.nota !== null && (
          <div className="shrink-0 text-right">
            <p className="text-base font-black text-primary leading-none">{edicao.nota.toLocaleString("pt-BR")}</p>
            <p className="text-[8px] font-bold uppercase text-texto-secundario-2 tracking-wide">pts em charts</p>
          </div>
        )}
      </div>

      <div className="px-4">
        <p className="text-2xl font-black uppercase leading-[1.05] tracking-tight text-texto-principal text-balance">{manchete}</p>
        {corpo.length > 0 && (
          <div className="mt-3 space-y-3">
            {corpo.map((paragrafo, i) => (
              <p key={i} className="text-sm text-texto-secundario-3 leading-relaxed">
                {paragrafo}
              </p>
            ))}
          </div>
        )}
      </div>

      <div className="px-4 pt-3">
        <Link
          to="/artistas/$nome"
          params={{ nome: edicao.artista }}
          onClick={() => haptic.selection()}
          className={GLASS_CTA_CLS}
        >
          Ver artista <ExternalLink className="size-3" strokeWidth={2.5} />
        </Link>
      </div>

      <PitchforkActionsBar edicao={edicao} comentarios={comentarios} setComentarios={setComentarios} aberto={aberto} setAberto={setAberto} />
    </div>
  );
}

function MetacriticTab({
  metacritic,
  card,
}: {
  metacritic: { semanaId: string | null; itens: MetacriticItem[] } | null;
  card: string;
}) {
  const [view, setView] = useState<"destaques" | "ranking" | "recentes" | "estilo" | "ano" | "artistas">(
    "destaques",
  );
  const [rankingTipo, setRankingTipo] = useState<"musicas" | "albuns">("musicas");
  // Filtro por artista — pedido do usuário, separado da guia "Artistas"
  // (aquela é o ranking médio por artista; este filtro só recorta os
  // materiais individuais das guias Ranking/Recentes/Estilo/Ano pra um
  // artista só). Não afeta Destaques (visão geral) nem Artistas.
  const [artistaFiltro, setArtistaFiltro] = useState<string>("");
  const [artistaDropdownAberto, setArtistaDropdownAberto] = useState(false);
  const [buscaArtistaFiltro, setBuscaArtistaFiltro] = useState("");

  if (metacritic === null) {
    return (
      <div className="flex flex-col items-center justify-center p-20 gap-4">
        <Loader2 className="size-8 text-primary animate-spin" />
      </div>
    );
  }
  if (metacritic.itens.length === 0) {
    return <EmptyState text="Nenhuma nota do Metacritic registrada ainda." />;
  }

  // Filtra vazio — algumas linhas antigas de Musicas/Albuns têm nota mas
  // "ACT PRINCIPAL" em branco; sem isso viravam um artista fantasma "" no
  // topo do ranking de Artistas (foto/nome em branco, reportado pelo
  // usuário). `|| ""` também protege contra um snapshot ainda em cache no
  // KV, gerado por uma versão anterior do código sem esse campo — sem
  // isso, um `undefined.trim()` derrubava a aba inteira (também já
  // reportado): nunca confiar que dado vindo de fora tem o formato certo.
  const artistasDisponiveis = [
    ...new Set(metacritic.itens.map((i) => i.artistaPrincipal || "").filter((nome) => nome.trim())),
  ].sort((a, b) => a.localeCompare(b));

  const itensFiltrados = artistaFiltro
    ? metacritic.itens.filter((i) => i.artistaPrincipal === artistaFiltro)
    : metacritic.itens;

  // Música e álbum NUNCA se misturam no mesmo ranking (pedido do usuário) —
  // toda visão em lista/grade separa os dois, nunca mostra os dois juntos
  // competindo pela mesma posição.
  const musicasGlobais = metacritic.itens.filter((i) => i.tipo === "musicas");
  const albunsGlobais = metacritic.itens.filter((i) => i.tipo === "albuns");
  const musicas = itensFiltrados.filter((i) => i.tipo === "musicas");
  const albuns = itensFiltrados.filter((i) => i.tipo === "albuns");

  const top3 = (lista: MetacriticItem[]) => [...lista].sort((a, b) => b.nota - a.nota).slice(0, 3);

  const SEIS_MESES_MS = 1000 * 60 * 60 * 24 * 30 * 6;
  const corteRecente = Date.now() - SEIS_MESES_MS;
  const dentroDosUltimosSeisMeses = (i: MetacriticItem) =>
    !!i.releaseDateIso && new Date(i.releaseDateIso).getTime() >= corteRecente;

  const top3Musica = top3(musicasGlobais);
  const top3Album = top3(albunsGlobais);
  const top3RecentesMusica = top3(musicasGlobais.filter(dentroDosUltimosSeisMeses));
  const top3RecentesAlbum = top3(albunsGlobais.filter(dentroDosUltimosSeisMeses));

  const porNota = [...(rankingTipo === "musicas" ? musicas : albuns)].sort((a, b) => b.nota - a.nota);

  const porData = [...itensFiltrados]
    .filter((i) => i.releaseDateIso)
    .sort((a, b) => (b.releaseDateIso || "").localeCompare(a.releaseDateIso || ""));

  const gruposEstilo = new Map<string, MetacriticItem[]>();
  for (const item of itensFiltrados) {
    const chave = item.genero || "Sem estilo definido";
    if (!gruposEstilo.has(chave)) gruposEstilo.set(chave, []);
    gruposEstilo.get(chave)!.push(item);
  }
  const estilosOrdenados = [...gruposEstilo.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([nome, itens]) => [nome, itens.sort((a, b) => b.nota - a.nota)] as const);

  const gruposAno = new Map<string, MetacriticItem[]>();
  for (const item of itensFiltrados) {
    const chave = metacriticAno(item.releaseDateIso) || "Sem data";
    if (!gruposAno.has(chave)) gruposAno.set(chave, []);
    gruposAno.get(chave)!.push(item);
  }
  const anosOrdenados = [...gruposAno.entries()]
    .sort((a, b) => (b[0] === "Sem data" ? -1 : a[0] === "Sem data" ? 1 : b[0].localeCompare(a[0])))
    .map(([nome, itens]) => [nome, itens.sort((a, b) => b.nota - a.nota)] as const);

  // Ranking de ARTISTAS (não de materiais) — média de todas as notas
  // recebidas por cada artista (música + álbum juntos), com a foto de
  // perfil dele. Pedido do usuário.
  const gruposArtista = new Map<string, MetacriticItem[]>();
  for (const item of metacritic.itens) {
    if (!(item.artistaPrincipal || "").trim()) continue;
    if (!gruposArtista.has(item.artistaPrincipal)) gruposArtista.set(item.artistaPrincipal, []);
    gruposArtista.get(item.artistaPrincipal)!.push(item);
  }
  const artistasRankeados = [...gruposArtista.entries()]
    .map(([nome, itens]) => ({
      nome,
      fotoUrl: itens.find((i) => i.artistaFotoUrl)?.artistaFotoUrl || null,
      media: itens.reduce((soma, i) => soma + i.nota, 0) / itens.length,
      total: itens.length,
    }))
    .sort((a, b) => b.media - a.media);

  const views: { key: typeof view; label: string; icon: typeof ListOrdered }[] = [
    { key: "destaques", label: "Destaques", icon: Award },
    { key: "ranking", label: "Ranking", icon: ListOrdered },
    { key: "artistas", label: "Artistas", icon: Users },
    { key: "recentes", label: "Recentes", icon: Sparkle },
    { key: "estilo", label: "Estilo", icon: Tags },
    { key: "ano", label: "Ano", icon: CalendarDays },
  ];

  // Reaproveitada nos 4 blocos de "Destaques" e disponível pro Ranking —
  // fileira horizontal de até 3 cards, mesmo estilo dos outros lugares.
  const TrioGrid = ({ itens }: { itens: MetacriticItem[] }) =>
    itens.length === 0 ? (
      <p className="text-xs text-muted-foreground italic px-1">Nada por aqui ainda.</p>
    ) : (
      // gap menor no celular (era gap-3 fixo) — em tela estreita, 3 cards
      // lado a lado com esse respiro sobrava pouco espaço pra cada um,
      // apertando o selo de nota (absolute, largura mínima fixa) contra a
      // borda da capa.
      <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
        {itens.map((item) => (
          <MetacriticGridCard key={item.id} item={item} />
        ))}
      </div>
    );

  return (
    <div className="space-y-5">
      <div>
        {/* Atualização é semanal de propósito (não em tempo real) — pra
            ninguém conseguir inferir "quem deu nota pra quem" vendo o
            ranking mudar assim que um comentário é postado. */}
        <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide px-1 mb-3">
          Ranking atualizado semanalmente · músicas e álbuns
        </p>
        {/* flex-wrap (não mais rolagem escondida) — todo botão fica sempre
            visível, quebrando pra segunda linha em tela estreita, em vez de
            cortar/depender de rolar pra ver o resto. */}
        <div className="flex flex-wrap gap-2">
          {views.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => {
                haptic.selection();
                setView(key);
              }}
              className={`relative px-3 py-2 rounded-xl font-black text-[10px] uppercase flex items-center gap-1.5 whitespace-nowrap transition-all active:scale-95 ${
                view === key
                  ? "text-primary-foreground shadow-[0_4px_14px_-4px_var(--primary)]"
                  : "text-muted-foreground border border-linha-controle bg-white/[0.03] backdrop-blur-md hover:bg-white/[0.06]"
              }`}
            >
              {view === key && (
                <span className="absolute inset-0 rounded-xl bg-gradient-to-br from-primary via-primary to-fundo-fucsia-500-80" aria-hidden="true" />
              )}
              <Icon className="relative z-10 size-3.5 shrink-0" /> <span className="relative z-10">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Filtro por artista — só faz sentido nas guias de material
          (Ranking/Recentes/Estilo/Ano); Destaques e Artistas são visões
          gerais e ficam de fora dele. Dropdown de botões de verdade (não
          <select> nativo) com busca, mesmo padrão já usado em outras buscas
          do app (ex: participantes em Gestão). */}
      {view !== "destaques" && view !== "artistas" && artistasDisponiveis.length > 0 && (
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              haptic.selection();
              setArtistaDropdownAberto((v) => !v);
              setBuscaArtistaFiltro("");
            }}
            className={`w-full flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition ${
              artistaFiltro
                ? "border-primary/40 bg-primary/10 text-texto-principal"
                : "border-linha-controle bg-white/[0.03] text-muted-foreground"
            }`}
          >
            <Search className="size-3.5 shrink-0" />
            <span className="flex-1 text-left truncate">{artistaFiltro || "Todos os artistas"}</span>
            {artistaFiltro && (
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  haptic.selection();
                  setArtistaFiltro("");
                }}
                className="shrink-0 rounded-full p-0.5 hover:bg-superficie-2"
              >
                <X className="size-3.5" />
              </span>
            )}
          </button>

          {artistaDropdownAberto && (
            <div className="absolute z-20 mt-1.5 w-full max-h-72 overflow-y-auto rounded-xl border border-linha bg-fundo-neutro-900 shadow-2xl">
              <div className="p-2 sticky top-0 bg-fundo-neutro-900 border-b border-linha-2">
                <input
                  autoFocus
                  value={buscaArtistaFiltro}
                  onChange={(e) => setBuscaArtistaFiltro(e.target.value)}
                  placeholder="Buscar artista..."
                  className="w-full bg-superficie-1 border border-linha rounded-lg px-3 py-2 text-xs text-texto-principal placeholder-muted-foreground focus:border-primary focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  haptic.selection();
                  setArtistaFiltro("");
                  setArtistaDropdownAberto(false);
                }}
                className={`w-full text-left px-3.5 py-2.5 text-xs font-bold hover:bg-superficie-1 transition ${
                  !artistaFiltro ? "text-primary" : "text-texto-principal"
                }`}
              >
                Todos os artistas
              </button>
              {artistasDisponiveis
                .filter((nome) => nome.toLowerCase().includes(buscaArtistaFiltro.trim().toLowerCase()))
                .map((nome) => (
                  <button
                    type="button"
                    key={nome}
                    onClick={() => {
                      haptic.selection();
                      setArtistaFiltro(nome);
                      setArtistaDropdownAberto(false);
                    }}
                    className={`w-full text-left px-3.5 py-2.5 text-xs font-bold hover:bg-superficie-1 transition border-t border-linha-2 ${
                      artistaFiltro === nome ? "text-primary" : "text-texto-principal"
                    }`}
                  >
                    {nome}
                  </button>
                ))}
            </div>
          )}
        </div>
      )}

      {view === "destaques" && (
        <div className="space-y-6">
          <div className="space-y-3">
            <MetacriticSectionHeader>Top 3 Música</MetacriticSectionHeader>
            <TrioGrid itens={top3Musica} />
          </div>
          <div className="space-y-3">
            <MetacriticSectionHeader>Top 3 Álbum</MetacriticSectionHeader>
            <TrioGrid itens={top3Album} />
          </div>
          <div className="space-y-3">
            <MetacriticSectionHeader>Top 3 Recentes · Música</MetacriticSectionHeader>
            <p className="text-[10px] text-muted-foreground -mt-2 px-1">Lançamentos dos últimos 6 meses</p>
            <TrioGrid itens={top3RecentesMusica} />
          </div>
          <div className="space-y-3">
            <MetacriticSectionHeader>Top 3 Recentes · Álbum</MetacriticSectionHeader>
            <p className="text-[10px] text-muted-foreground -mt-2 px-1">Lançamentos dos últimos 6 meses</p>
            <TrioGrid itens={top3RecentesAlbum} />
          </div>
        </div>
      )}

      {view === "ranking" && (
        <div className="space-y-3">
          {/* Toggle Música/Álbum — os dois nunca aparecem misturados no
              ranking geral (pedido do usuário). */}
          <div className="flex gap-2">
            {(["musicas", "albuns"] as const).map((t) => (
              <button
                key={t}
                onClick={() => {
                  haptic.selection();
                  setRankingTipo(t);
                }}
                className={`flex-1 py-2 rounded-xl font-black text-[11px] uppercase transition-all active:scale-95 ${
                  rankingTipo === t
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground border border-linha bg-white/[0.03]"
                }`}
              >
                {t === "musicas" ? "Música" : "Álbum"}
              </button>
            ))}
          </div>
          <div className="grid gap-2">
          {porNota.map((item, idx) => (
            <Link
              key={item.id}
              to="/empire-play/forum"
              search={{ tab: item.tipo, id: item.id }}
              onClick={() => haptic.selection()}
              className={`${card} p-3.5 flex items-center gap-3 active:scale-95`}
            >
              <span
                className={`w-7 shrink-0 text-center text-sm font-black ${
                  idx === 0
                    ? "text-texto-ambar-400"
                    : idx === 1
                      ? "text-texto-ardosia-300"
                      : idx === 2
                        ? "text-texto-ambar-700"
                        : "text-muted-foreground"
                }`}
              >
                {idx + 1}
              </span>
              <div className="size-11 shrink-0 rounded-xl overflow-hidden bg-secondary">
                {item.capaUrl && (
                  <img
                    src={resolveImg(item.capaUrl)}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                    loading="lazy"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-[9px] font-black uppercase tracking-wide text-primary px-1.5 py-0.5 rounded bg-primary/15 shrink-0">
                    {item.tipo === "albuns" ? "Álbum" : "Música"}
                  </span>
                  <p className="text-sm font-bold leading-snug truncate">{item.titulo}</p>
                </div>
                <p className="text-[10px] text-muted-foreground font-medium truncate">{item.artista}</p>
              </div>
              <span
                className={`shrink-0 min-w-[2rem] h-8 px-1.5 rounded-lg grid place-items-center text-black text-sm font-black leading-none ${metacriticScoreColor(item.nota)}`}
              >
                {item.nota.toFixed(0)}
              </span>
            </Link>
          ))}
          </div>
        </div>
      )}

      {view === "recentes" && (
        <div className="space-y-3">
          {porData.length === 0 ? (
            <EmptyState text="Nenhum item com data de lançamento cadastrada ainda." />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {porData.map((item) => (
                <MetacriticGridCard key={item.id} item={item} />
              ))}
            </div>
          )}
        </div>
      )}

      {view === "estilo" && (
        <div className="space-y-6">
          {estilosOrdenados.map(([estilo, itens]) => (
            <div key={estilo} className="space-y-3">
              <MetacriticSectionHeader>{estilo}</MetacriticSectionHeader>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {itens.map((item) => (
                  <MetacriticGridCard key={item.id} item={item} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {view === "ano" && (
        <div className="space-y-6">
          {anosOrdenados.map(([ano, itens]) => (
            <div key={ano} className="space-y-3">
              <MetacriticSectionHeader>{ano}</MetacriticSectionHeader>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {itens.map((item) => (
                  <MetacriticGridCard key={item.id} item={item} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {view === "artistas" && (
        <div className="space-y-2">
          <p className="text-[10px] text-muted-foreground font-medium px-1">
            Média de todas as notas recebidas (música + álbum). Toque num artista pra ver só os materiais dele no Ranking.
          </p>
          {artistasRankeados.map(({ nome, fotoUrl, media, total }, idx) => (
            <button
              key={nome}
              onClick={() => {
                haptic.selection();
                setArtistaFiltro(nome);
                setView("ranking");
              }}
              className={`${card} w-full p-3.5 flex items-center gap-3 text-left active:scale-95`}
            >
              <span
                className={`w-7 shrink-0 text-center text-sm font-black ${
                  idx === 0
                    ? "text-texto-ambar-400"
                    : idx === 1
                      ? "text-texto-ardosia-300"
                      : idx === 2
                        ? "text-texto-ambar-700"
                        : "text-muted-foreground"
                }`}
              >
                {idx + 1}
              </span>
              <div className="size-11 shrink-0 rounded-full overflow-hidden bg-secondary">
                {fotoUrl && (
                  <SmartImg src={fotoUrl} size={150} alt="" className="w-full h-full object-cover" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold leading-snug truncate">{nome}</p>
                <p className="text-[10px] text-muted-foreground font-medium">
                  {total} material{total === 1 ? "" : "is"} avaliado{total === 1 ? "" : "s"}
                </p>
              </div>
              <span
                className={`shrink-0 min-w-[2rem] h-8 px-1.5 rounded-lg grid place-items-center text-black text-sm font-black leading-none ${metacriticScoreColor(media)}`}
              >
                {media.toFixed(0)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Classes dos modais da Imprensa (Task 17, R14): `toque-44` (alvo efetivo de 44 px, invisível, nas DUAS versões) e,
 * só no Beta, `peca-visual-beta` (cores em hex que a auditoria mede, texto que quebra em vez de cortar com "…").
 */
const classeModal = (beta: boolean) => `toque-44${beta ? " peca-visual-beta" : ""}`;

/** Camada por cima (modal sem componente próprio de folha): entrada própria no histórico; `fechar` é o do X. */
function CamadaComVoltar({ aoFechar, children }: { aoFechar: () => void; children: (fechar: () => void) => ReactNode }) {
  const { fechar } = useHistoryOverlay(true, aoFechar);
  return <>{children(() => fechar())}</>;
}

// Abre em duas etapas, igual o CodePen de referência (grid → detalhe com
// capa grande + botão "play" → só aí o conteúdo de verdade): capa expande
// (layoutId compartilhado com o card do grid) numa hero com título/artista
// por cima e um botão "Ler revista"; ao tocar nele entra no leitor
// página-a-página.
function RevistaViewer({
  revista,
  tgId,
  beta,
  onClose,
  onEdit,
}: {
  revista: Revista;
  tgId: string;
  beta: boolean;
  onClose: () => void;
  onEdit: () => void;
}) {
  const [lendo, setLendo] = useState(false);
  // Duas camadas: a revista e, por cima, o leitor página a página (o voltar fecha o leitor e mostra a capa de novo).
  const { fechar } = useHistoryOverlay(true, onClose);
  const leitor = useHistoryOverlay(lendo, () => setLendo(false));
  const [page, setPage] = useState(0);
  const total = revista.paginas.length;
  // Dono da revista ou admin pelo id antigo: o servidor ainda só aceita o id
  // antigo aqui; unificar junto com o backend (decisão pendente do usuário).
  const souDono =
    !!tgId &&
    !!revista.telegram_id &&
    (String(revista.telegram_id) === String(tgId) || ehAdminPorIdLegado(String(tgId)));
  const paginaAtual = revista.paginas[page] || "";
  const textoAtual = isTextoPagina(paginaAtual) ? parseTextoPagina(paginaAtual) : null;

  return (
    <motion.div
      layoutId={`revista-card-${revista.id}`}
      data-peca-social="revista"
      className={`${classeModal(beta)} fixed inset-0 z-[100] bg-veu-100 flex flex-col overflow-hidden`}
    >
      {souDono && !lendo && (
        <button
          onClick={() => {
            haptic.light();
            onEdit();
          }}
          className="absolute left-4 z-20 px-3.5 h-9 rounded-full bg-veu-50 border border-linha-sobre-midia flex items-center gap-1.5 active:scale-90"
          style={{ top: "calc(env(safe-area-inset-top) + 16px)" }}
        >
          <span className="text-[11px] font-black uppercase tracking-wide text-texto-sobre-midia">Editar</span>
        </button>
      )}
      <button
        aria-label={lendo ? "Voltar para a capa" : "Fechar revista"}
        onClick={lendo ? () => leitor.fechar() : () => fechar()}
        className="absolute right-4 z-20 size-9 rounded-full bg-veu-50 border border-linha-sobre-midia grid place-items-center active:scale-90"
        style={{ top: "calc(env(safe-area-inset-top) + 16px)" }}
      >
        <X className="size-4 text-texto-sobre-midia" />
      </button>

      {!lendo ? (
        <>
          <motion.div layoutId={`revista-cover-${revista.id}`} className="relative flex-1 bg-secondary">
            {revista.capa && (
              <img src={resolveImg(revista.capa)} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-veu-100 via-veu-40 to-transparent" />
            {/* selo editorial no topo — mesma linguagem "número da edição" de capa de revista */}
            <div className="absolute top-4 left-4 px-3 py-1 rounded-full bg-veu-50 border border-linha-sobre-midia backdrop-blur-md">
              <span className="text-[9px] font-black uppercase tracking-[0.2em] text-texto-sobre-midia-70">Edição Empire</span>
            </div>
          </motion.div>
          <motion.div
            initial="hidden"
            animate="visible"
            className="absolute inset-x-0 bottom-0 p-6 max-w-xl mx-auto sm:pb-10"
          >
            {[
              <p key="a" className="text-[11px] font-black uppercase text-primary tracking-[0.2em]">{revista.artista}</p>,
              <h2 key="b" className="text-3xl sm:text-4xl font-black leading-[0.95] tracking-tight text-texto-sobre-midia mb-1.5">{revista.titulo}</h2>,
              <p key="c" className="text-xs text-texto-sobre-midia-60 font-medium mb-5">
                {total} páginas{revista.musicas?.length ? ` · Sobre: ${revista.musicas.join(", ")}` : ""}
              </p>,
              <button
                key="d"
                onClick={() => {
                  haptic.light();
                  setLendo(true);
                  setPage(0);
                }}
                className={`inline-flex items-center gap-2 px-5 py-3 rounded-full ${beta ? "bg-primary" : "bg-gradient-to-r from-primary to-fundo-fucsia-600"} text-primary-foreground text-xs font-black uppercase tracking-wide shadow-lg active:scale-95 transition-transform`}
              >
                <BookOpenText className="size-4" /> Ler revista
              </button>,
            ].map((el, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: STAGGER_DELAYS[i] + 0.1, duration: 0.4 }}
              >
                {el}
              </motion.div>
            ))}
          </motion.div>
        </>
      ) : (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex-1 flex flex-col overflow-hidden"
        >
          <div className="flex-1 relative overflow-hidden mx-auto w-full max-w-2xl">
            {textoAtual ? (
              <div className="w-full h-full overflow-y-auto bg-gradient-to-b from-fundo-zinco-950 to-veu-100 px-7 py-12 sm:px-12 flex flex-col">
                <span className="text-[9px] font-black uppercase tracking-[0.3em] text-primary mb-3">
                  {revista.artista}
                </span>
                <h3 className="text-2xl sm:text-3xl font-black leading-[1.05] tracking-tight text-texto-sobre-midia mb-3 text-balance">
                  {textoAtual.titulo}
                </h3>
                <div className="flex items-center gap-2 mb-6">
                  <span className="h-px w-8 bg-primary/60" />
                  <span className="text-[10px] font-bold uppercase tracking-widest text-texto-sobre-midia-40">
                    {new Date(revista.data).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" })}
                  </span>
                </div>
                <p className="text-[15px] leading-relaxed text-texto-sobre-midia-suave whitespace-pre-line font-medium">
                  {textoAtual.corpo}
                </p>
              </div>
            ) : (
              <img
                src={resolveImg(paginaAtual)}
                className="w-full h-full object-contain"
                referrerPolicy="no-referrer"
              />
            )}
            {page > 0 && (
              <button
                aria-label="Página anterior"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="absolute left-2 top-1/2 -translate-y-1/2 size-10 rounded-full bg-veu-50 grid place-items-center active:scale-90"
              >
                <ChevronLeft className="size-5 text-texto-sobre-midia" />
              </button>
            )}
            {page < total - 1 && (
              <button
                aria-label="Próxima página"
                onClick={() => setPage((p) => Math.min(total - 1, p + 1))}
                className="absolute right-2 top-1/2 -translate-y-1/2 size-10 rounded-full bg-veu-50 grid place-items-center active:scale-90"
              >
                <ChevronRight className="size-5 text-texto-sobre-midia" />
              </button>
            )}
          </div>
          <div className="p-4 shrink-0 flex justify-center">
            <span className="px-4 py-1.5 rounded-full bg-white/[0.06] border border-linha-sobre-midia backdrop-blur-md text-[11px] font-black uppercase tracking-widest text-texto-sobre-midia-suave">
              Página <span className="text-primary">{page + 1}</span> / {total}
            </span>
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}

function EntrevistaViewer({ entrevista, beta, onClose }: { entrevista: Entrevista; beta: boolean; onClose: () => void }) {
  const { fechar } = useHistoryOverlay(true, onClose);
  const blocos = [
    <div key="head" className="min-w-0">
      <p className="text-[10px] font-black uppercase text-primary truncate">{entrevista.artista}</p>
      <h2 className="text-lg font-black leading-tight">{entrevista.titulo}</h2>
      {entrevista.musicas?.length ? (
        <p className="text-[10px] text-muted-foreground font-medium mt-1">Sobre: {entrevista.musicas.join(", ")}</p>
      ) : null}
    </div>,
    ...entrevista.perguntas.map((p, i) => (
      <div key={`p-${i}`}>
        <p className="text-sm font-black text-primary mb-1">{p.pergunta}</p>
        <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">{p.resposta}</p>
      </div>
    )),
  ];

  return (
    <div data-peca-social="entrevista" className={`${classeModal(beta)} fixed inset-0 z-[100] bg-veu-80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-6`}>
      <motion.div
        layoutId={`entrevista-card-${entrevista.id}`}
        className="bg-card border-t sm:border border-linha rounded-t-[1.75rem] sm:rounded-[1.75rem] max-w-lg w-full max-h-[90dvh] overflow-y-auto"
      >
        {entrevista.capa && (
          <motion.img
            layoutId={`entrevista-cover-${entrevista.id}`}
            src={resolveImg(entrevista.capa)}
            className="w-full aspect-video object-cover"
            referrerPolicy="no-referrer"
          />
        )}
        <div className="p-6">
          <div className="flex justify-between items-start mb-4 gap-3">
            {blocos[0]}
            <button aria-label="Fechar entrevista" onClick={() => fechar()} className="size-9 shrink-0 rounded-full bg-superficie-1 border border-linha grid place-items-center active:scale-90">
              <X className="size-4" />
            </button>
          </div>
          <div className="space-y-5">
            {blocos.slice(1).map((el, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.1 + Math.min(i, 3) * 0.08, duration: 0.4 }}
              >
                {el}
              </motion.div>
            ))}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function CreateModal({
  tab,
  myArtists,
  inputCls,
  tgId,
  editing,
  beta,
  onClose,
  onCreated,
}: {
  tab: "revistas" | "entrevistas";
  myArtists: any[];
  inputCls: string;
  tgId: string;
  editing?: Revista | null;
  beta: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const { fechar } = useHistoryOverlay(true, onClose);
  const [artista, setArtista] = useState(editing?.artista || myArtists[0]?.nome || "");
  const [titulo, setTitulo] = useState(editing?.titulo || "");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Revista: páginas (a primeira também vira a capa da listagem)
  const [paginas, setPaginas] = useState<string[]>(editing?.paginas || []);
  const [uploadingPagina, setUploadingPagina] = useState(false);
  const [textoModal, setTextoModal] = useState<{ titulo: string; corpo: string; idx?: number } | null>(null);

  // Entrevista: capa opcional + perguntas/respostas
  const [capa, setCapa] = useState("");
  const [uploadingCapa, setUploadingCapa] = useState(false);
  const [perguntas, setPerguntas] = useState<Pergunta[]>([{ pergunta: "", resposta: "" }]);

  const { cropModal: paginaCropModal, cropImage: cropPagina } = useImageCrop({
    targetW: 900,
    targetH: 1200,
    shape: "square",
    title: "Editar página",
  }, beta);
  const { cropModal: capaCropModal, cropImage: cropCapa } = useImageCrop({
    targetW: 1200,
    targetH: 675,
    shape: "square",
    title: "Editar capa",
  }, beta);

  // Toda publicação (revista ou entrevista) precisa estar vinculada a pelo
  // menos 1 música do chart do artista — vira registro em REGISTRO ao
  // publicar. Mesma fonte já usada em Editar Lançamentos (aba Pontos).
  const [musicasChart, setMusicasChart] = useState<{ label: string; artist: string }[]>([]);
  const [loadingMusicas, setLoadingMusicas] = useState(true);
  const [musicasSelecionadas, setMusicasSelecionadas] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetch("/api/gestao/musicas-em-chart")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.data)) setMusicasChart(data.data);
      })
      .catch(() => {})
      .finally(() => setLoadingMusicas(false));
  }, []);

  const musicasDoArtista = musicasChart.filter(
    (m) => m.artist.trim().toLowerCase() === artista.trim().toLowerCase(),
  );

  // Troca de artista invalida a seleção anterior (era de outro artista).
  useEffect(() => {
    setMusicasSelecionadas(new Set());
  }, [artista]);

  function toggleMusica(label: string) {
    setMusicasSelecionadas((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  }

  async function handleSubmit() {
    if (!artista || !titulo.trim() || submitting) return;
    setErrorMsg(null);

    if (editing) {
      if (paginas.length === 0) {
        setErrorMsg("Envie pelo menos 1 página.");
        return;
      }
      setSubmitting(true);
      const res = await api.editarRevistaAcervo({ id: editing.id, titulo: titulo.trim(), paginas }, tgId);
      setSubmitting(false);
      if (res.ok) {
        haptic.success();
        onCreated();
      } else {
        setErrorMsg(res.error || "Erro ao salvar as alterações.");
      }
      return;
    }

    if (musicasSelecionadas.size === 0) {
      setErrorMsg("Selecione ao menos 1 música do chart pra essa publicação.");
      return;
    }
    const musicas = Array.from(musicasSelecionadas);

    if (tab === "revistas") {
      if (paginas.length === 0) {
        setErrorMsg("Envie pelo menos 1 página.");
        return;
      }
      setSubmitting(true);
      const res = await api.criarRevistaAcervo({ artista, titulo: titulo.trim(), paginas, musicas }, tgId);
      setSubmitting(false);
      if (res.ok) {
        haptic.success();
        onCreated();
      } else {
        setErrorMsg(res.error || "Erro ao publicar a revista.");
      }
      return;
    }

    const perguntasValidas = perguntas.filter((p) => p.pergunta.trim() && p.resposta.trim());
    if (perguntasValidas.length === 0) {
      setErrorMsg("Preencha pelo menos 1 pergunta e resposta.");
      return;
    }
    setSubmitting(true);
    const res = await api.criarEntrevistaAcervo(
      { artista, titulo: titulo.trim(), capa, perguntas: perguntasValidas, musicas },
      tgId,
    );
    setSubmitting(false);
    if (res.ok) {
      haptic.success();
      onCreated();
    } else {
      setErrorMsg(res.error || "Erro ao publicar a entrevista.");
    }
  }

  return (
    <div data-peca-social="criar-acervo" className={`${classeModal(beta)} fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-6 bg-veu-70 backdrop-blur-sm`}>
      <div className="bg-card border-t sm:border border-linha rounded-t-[1.75rem] sm:rounded-[1.75rem] p-5 sm:p-6 max-w-md w-full shadow-2xl max-h-[90dvh] overflow-y-auto">
        <div className="flex justify-between items-center mb-6 gap-3">
          <h2 className="min-w-0 break-words text-xl font-black uppercase">
            {editing ? "Editar revista" : `Nova ${tab === "revistas" ? "revista" : "entrevista"}`}
          </h2>
          <button aria-label="Fechar" onClick={() => fechar()} className="size-9 shrink-0 rounded-full bg-superficie-1 border border-linha grid place-items-center active:scale-90">
            <X className="size-4" />
          </button>
        </div>

        <div className="grid gap-4">
          <div className="space-y-1.5">
            <p className="text-[10px] font-black uppercase text-muted-foreground">Artista</p>
            {editing ? (
              <p className={inputCls + " flex items-center opacity-70"}>{artista}</p>
            ) : myArtists.length > 0 ? (
              <select value={artista} onChange={(e) => setArtista(e.target.value)} className={inputCls}>
                {myArtists.map((a) => (
                  <option key={a.nome} value={a.nome}>
                    {a.nome}
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-xs text-muted-foreground">Você precisa ter um artista pra publicar.</p>
            )}
          </div>

          {!editing && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-black uppercase text-muted-foreground">
                Sobre qual música (ou músicas) do chart?
              </p>
              <p className={`text-[10px] ${beta ? "text-muted-foreground" : "text-muted-foreground/70"} font-medium -mt-1 mb-1`}>
                Obrigatório — vira registro no chart pra cada música marcada.
              </p>
              {loadingMusicas ? (
                <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
                  <Loader2 className="size-3.5 animate-spin" /> Carregando músicas do chart...
                </div>
              ) : musicasDoArtista.length === 0 ? (
                <p className="text-xs text-muted-foreground italic py-2">
                  Nenhuma música de {artista || "seu artista"} no chart ainda.
                </p>
              ) : (
                <div className="max-h-40 overflow-y-auto rounded-2xl border border-linha bg-superficie-1 divide-y divide-linha-2">
                  {musicasDoArtista.map((m) => {
                    const checked = musicasSelecionadas.has(m.label);
                    return (
                      <label
                        key={m.label}
                        className="flex items-center gap-2.5 px-3.5 py-2.5 cursor-pointer active:bg-superficie-1"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleMusica(m.label)}
                          className="size-4 accent-primary shrink-0"
                        />
                        <span className="text-sm font-medium truncate">{m.label}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <p className="text-[10px] font-black uppercase text-muted-foreground">Título</p>
            <input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Título da edição" className={inputCls} />
          </div>

          {tab === "revistas" ? (
            <div className="space-y-1.5">
              <p className="text-[10px] font-black uppercase text-muted-foreground">
                Páginas ({paginas.length})
              </p>
              {paginas.length > 0 && (
                <div className="grid grid-cols-4 gap-2">
                  {paginas.map((url, i) => {
                    const txt = isTextoPagina(url) ? parseTextoPagina(url) : null;
                    return (
                      <div key={i} className="relative aspect-[3/4] rounded-lg overflow-hidden bg-secondary">
                        {txt ? (
                          <button
                            onClick={() => setTextoModal({ ...txt, idx: i })}
                            className="w-full h-full flex flex-col justify-center p-1.5 bg-gradient-to-b from-fundo-zinco-800 to-veu-100 text-left"
                          >
                            <span className="text-[7px] font-black text-primary uppercase tracking-wide">Texto</span>
                            <span className="text-[9px] font-bold text-texto-sobre-midia leading-tight line-clamp-3 mt-0.5">
                              {txt.titulo || "Sem título"}
                            </span>
                          </button>
                        ) : (
                          <img src={resolveImg(url)} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        )}
                        <button
                          aria-label={`Remover a página ${i + 1}`}
                          onClick={() => setPaginas((prev) => prev.filter((_, idx) => idx !== i))}
                          className="toque-44-canto absolute top-1 right-1 size-5 rounded-full bg-veu-70 grid place-items-center"
                        >
                          <X className="size-3 text-texto-sobre-midia" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <label
                  className={
                    inputCls +
                    " flex items-center justify-center gap-2 cursor-pointer text-center " +
                    (uploadingPagina ? "opacity-60 pointer-events-none" : "")
                  }
                >
                  <ImageIcon className="size-4" />
                  {uploadingPagina ? "Enviando..." : "+ Imagem"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      const cropped = await cropPagina(file);
                      if (!cropped) return;
                      setUploadingPagina(true);
                      const url = await uploadToDrive(cropped);
                      if (url) setPaginas((prev) => [...prev, url]);
                      setUploadingPagina(false);
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setTextoModal({ titulo: "", corpo: "" })}
                  className={inputCls + " flex items-center justify-center gap-2"}
                >
                  <BookOpenText className="size-4" />+ Texto
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <p className="text-[10px] font-black uppercase text-muted-foreground">Capa (opcional)</p>
                {capa && (
                  <div className="w-full aspect-video rounded-xl overflow-hidden bg-secondary">
                    <img src={resolveImg(capa)} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  </div>
                )}
                <label
                  className={
                    inputCls +
                    " flex items-center justify-center gap-2 cursor-pointer text-center " +
                    (uploadingCapa ? "opacity-60 pointer-events-none" : "")
                  }
                >
                  <ImageIcon className="size-4" />
                  {uploadingCapa ? "Enviando..." : capa ? "Trocar capa" : "Selecionar capa"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      const cropped = await cropCapa(file);
                      if (!cropped) return;
                      setUploadingCapa(true);
                      const url = await uploadToDrive(cropped);
                      if (url) setCapa(url);
                      setUploadingCapa(false);
                    }}
                  />
                </label>
              </div>

              <div className="space-y-3">
                <p className="text-[10px] font-black uppercase text-muted-foreground">Perguntas e respostas</p>
                {perguntas.map((p, i) => (
                  <div key={i} className="space-y-2 p-3 rounded-2xl bg-superficie-1 border border-linha">
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] font-black uppercase text-muted-foreground">#{i + 1}</p>
                      {perguntas.length > 1 && (
                        <button
                          onClick={() => setPerguntas((prev) => prev.filter((_, idx) => idx !== i))}
                          className="text-muted-foreground active:scale-90"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      )}
                    </div>
                    <input
                      value={p.pergunta}
                      onChange={(e) =>
                        setPerguntas((prev) => prev.map((x, idx) => (idx === i ? { ...x, pergunta: e.target.value } : x)))
                      }
                      placeholder="Pergunta"
                      className={inputCls}
                    />
                    <textarea
                      value={p.resposta}
                      onChange={(e) =>
                        setPerguntas((prev) => prev.map((x, idx) => (idx === i ? { ...x, resposta: e.target.value } : x)))
                      }
                      placeholder="Resposta"
                      className={inputCls + " h-20 resize-none"}
                    />
                  </div>
                ))}
                <button
                  onClick={() => setPerguntas((prev) => [...prev, { pergunta: "", resposta: "" }])}
                  className="w-full py-3 rounded-2xl border border-dashed border-linha-3 text-xs font-black uppercase text-muted-foreground active:scale-95"
                >
                  + Adicionar pergunta
                </button>
              </div>
            </>
          )}

          {errorMsg && <p className={`text-xs font-bold ${beta ? "text-destructive" : "text-texto-vermelho-400"}`}>{errorMsg}</p>}

          <button
            onClick={handleSubmit}
            disabled={submitting || !artista || !titulo.trim() || (!editing && musicasSelecionadas.size === 0)}
            className="mt-2 p-4 min-h-14 bg-primary text-primary-foreground rounded-2xl font-black uppercase tracking-wide flex items-center justify-center gap-3 active:scale-95 transition-transform disabled:opacity-50"
          >
            {submitting ? "Salvando..." : editing ? "Salvar alterações" : "Publicar"}
          </button>
        </div>
      </div>
      {paginaCropModal}
      {capaCropModal}
      {textoModal && (
        <CamadaComVoltar aoFechar={() => setTextoModal(null)}>
          {(fecharTexto) => (
        <div data-peca-social="texto-pagina" className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-0 sm:p-6 bg-veu-80 backdrop-blur-sm">
          <div className="bg-card border-t sm:border border-linha rounded-t-[1.75rem] sm:rounded-[1.75rem] p-5 sm:p-6 max-w-md w-full shadow-2xl max-h-[90dvh] overflow-y-auto">
            <div className="flex justify-between items-center mb-5">
              <h3 className="text-lg font-black uppercase">Página de texto</h3>
              <button aria-label="Fechar" onClick={() => fecharTexto()} className="size-9 shrink-0 rounded-full bg-superficie-1 border border-linha grid place-items-center active:scale-90">
                <X className="size-4" />
              </button>
            </div>
            <div className="grid gap-4">
              <div className="space-y-1.5">
                <p className="text-[10px] font-black uppercase text-muted-foreground">Título</p>
                <input
                  value={textoModal.titulo}
                  onChange={(e) => setTextoModal({ ...textoModal, titulo: e.target.value })}
                  placeholder="Manchete da página"
                  className={inputCls}
                />
              </div>
              <div className="space-y-1.5">
                <p className="text-[10px] font-black uppercase text-muted-foreground">Texto</p>
                <textarea
                  value={textoModal.corpo}
                  onChange={(e) => setTextoModal({ ...textoModal, corpo: e.target.value })}
                  placeholder="Escreva o texto dessa página..."
                  className={inputCls + " h-40 resize-none"}
                />
              </div>
              <button
                onClick={() => {
                  if (!textoModal.titulo.trim() && !textoModal.corpo.trim()) {
                    fecharTexto();
                    return;
                  }
                  const encoded = encodeTextoPagina({ titulo: textoModal.titulo.trim(), corpo: textoModal.corpo.trim() });
                  setPaginas((prev) => {
                    if (textoModal.idx !== undefined) {
                      const next = [...prev];
                      next[textoModal.idx] = encoded;
                      return next;
                    }
                    return [...prev, encoded];
                  });
                  fecharTexto();
                }}
                className="p-4 min-h-14 bg-primary text-primary-foreground rounded-2xl font-black uppercase tracking-wide active:scale-95 transition-transform"
              >
                Salvar página
              </button>
            </div>
          </div>
        </div>
          )}
        </CamadaComVoltar>
      )}
    </div>
  );
}
