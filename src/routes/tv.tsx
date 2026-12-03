import { createFileRoute } from "@tanstack/react-router";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Send, Radio, Users, Play, ArrowLeft, Calendar, MessageSquare, Info, Archive, ListVideo, Clock, X, Reply, Menu, ChevronLeft, ChevronRight, ImagePlus, Upload, Loader2, VolumeX, Volume2, Minimize2, RefreshCw, Sparkles, Heart, Camera, Plus, Trash2, Star, Square, ShieldCheck, Copy, BarChart3, Repeat } from "lucide-react";
import logoIcon from "@/assets/logo-icon.png";
import { api, driveImg, driveRawImg, resolveImg, type ProgramaTV, type Artist, type RedCarpetPost, type EnquetePayload, type EnqueteTV } from "@/lib/api";
import { SmartImg } from "@/components/SmartImg";
import { getStoredLogin, isAdminLogin } from "@/components/LoginScreen";
import { useTelegramUser } from "@/lib/telegram";
import { useImageCrop } from "@/hooks/use-image-crop";
import { useTvPlayer } from "@/components/EmpireTV/TvPlayerContext";
import { resolveStreamEmbed, kickChannelFromUrl, forceUnmuteIframe, hasUnmutedThisSession } from "@/lib/tvEmbed";
import { estaNoFim, pertoDoTopo, decidirAoChegar } from "@/lib/tvChatRolagem";
import { useArrastarParaResponder } from "@/hooks/useArrastarParaResponder";
import { useBeta } from "@/hooks/useBeta";
import { ALTURA_FILEIRA_PX, ATRIBUTO_ROLAGEM_TELA, ATRIBUTO_TELA_FIXA, fileiraDaRota } from "@/lib/casca/abas";
import { useDragScroll } from "@/hooks/useDragScroll";
import { StickyScrollArrowLeft, StickyScrollArrowRight } from "@/components/StickyScrollArrows";
import { useEnquetesTV, ENQ_PREFIX, ENQRES_PREFIX, type EnquetesTV } from "@/components/EmpireTV/useEnquetesTV";
import { EnquetesPanel, textoVencedor } from "@/components/EmpireTV/EnquetesPanel";
import { EnqueteFaixa } from "@/components/EmpireTV/EnqueteFaixa";
import { PlayerAppHls } from "@/components/EmpireTV/PlayerAppHls";
import { lerPlayerModo, gravarPlayerModo, type TvPlayerModo } from "@/lib/tvPlayerModo";
import { NovaEnqueteSheet, MARCA_NOVA_ENQUETE } from "@/components/EmpireTV/NovaEnqueteSheet";
import { marcarSalaAtiva, salaDaUrl, recargaPendente, aoMudarRecargaPendente, atualizarAgora, DURACAO_AVISO_MS } from "@/lib/salaAtiva";
import { CLASSE_TOQUE } from "@/lib/movimento";
import { SalaBeta, type PecasSala } from "@/components/EmpireTV/beta/SalaBeta";
import { CHAVE_CHAT_SALA, SALA_PARAM, normalizarSalaDaUrl, programaDaSala, textoProximo, canaisKickAoVivo, canalKickAoVivo, mesclarKick, precisaAtualizar, type CanaisKick, type SalaAtual } from "@/lib/tv/salaFixa";


export const Route = createFileRoute("/tv")({
  head: () => ({
    meta: [
      { title: "Empire TV" },
      { name: "description", content: "Empire TV — transmissões ao vivo do Empire." },
    ],
  }),
  // `?sala=ao-vivo`: a sala (fixa, fase 1d) aberta fica no endereço, então
  // qualquer recarga (atualização ou o navegador esvaziando a aba por
  // memória) volta direto pra sala em vez de cair no menu. Links antigos
  // `?sala={id}` também abrem a sala fixa (o endereço é trocado para
  // `?sala=ao-vivo`). O roteador lê `?sala=123` como número (JSON), por isso
  // aceita os dois.
  validateSearch: (search: Record<string, unknown>): { sala?: string } => {
    const v = search.sala;
    if (typeof v === "number" && Number.isFinite(v)) return { sala: String(v) };
    if (typeof v === "string" && v.trim()) return { sala: v.trim() };
    return {};
  },
  component: TvPage,
});

// Entrada da sala no histórico: `?sala=ao-vivo` + a marca `tvSala` no state.
// Entrar pelo menu EMPURRA essa entrada (voltar fecha a sala e mostra o
// menu); vindo do mini player de outra tela, ela SUBSTITUI a entrada /tv
// recém-aberta. As marcas do modo deitado (B4) e do menu da mensagem (B3)
// são empurradas por cima dela com o mesmo endereço.
function urlComSala(id: string | null): string {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set("sala", id);
  else url.searchParams.delete("sala");
  return url.pathname + url.search + url.hash;
}

function empurrarEntradaDaSala(id: string) {
  const atual = window.history.state ?? {};
  const idx = typeof atual.__TSR_index === "number" ? atual.__TSR_index + 1 : 1;
  const key = Math.random().toString(36).slice(2, 10);
  // Chaves do roteador junto: sem elas o TanStack reescreve o state numa
  // recarga e a marca `tvSala` se perderia.
  // `tvSalaEmpurrada`: só a entrada que a PRÓPRIA sala empurrou pode ser
  // desfeita com history.back() (a substituída é a /tv de quem veio de outra
  // tela — voltar dela sairia da Empire TV).
  window.history.pushState({ __TSR_index: idx, key, __TSR_key: key, tvSala: id, tvSalaEmpurrada: true }, "", urlComSala(id));
}

// Troca só o `?sala=` (e a marca) da entrada ATUAL, mantendo o resto do
// state. O roteador escuta pushState/replaceState, então useSearch acompanha.
function trocarSalaNaUrl(id: string | null) {
  if (typeof window === "undefined") return;
  const st = { ...(window.history.state ?? {}) };
  if (id) st.tvSala = id;
  else {
    delete st.tvSala;
    delete st.tvSalaEmpurrada;
  }
  window.history.replaceState(st, "", urlComSala(id));
}

function naRotaTv(): boolean {
  return window.location.pathname.replace(/\/+$/, "") === "/tv";
}

function entradaEmpurradaPelaSala(): boolean {
  return !!window.history.state?.tvSalaEmpurrada;
}

function entradaDeOverlayDaSala(): boolean {
  const st = typeof window !== "undefined" ? window.history.state : null;
  return !!(st?.tvSalaDeitada || st?.tvChatMenu || st?.[MARCA_NOVA_ENQUETE]);
}

// Tira as entradas do modo deitado / menu da mensagem que estejam por cima
// da entrada da sala (cada uma fecha no próprio popstate) e só então segue.
// Se o voltar não responder (~400 ms, ex.: marca no começo do histórico),
// tira as marcas da entrada atual no lugar e segue sem voltar mais.
function voltarAteEntradaDaSala(depois: () => void) {
  if (!entradaDeOverlayDaSala()) {
    depois();
    return;
  }
  let feito = false;
  const onPop = () => {
    if (feito) return;
    feito = true;
    window.clearTimeout(timer);
    window.removeEventListener("popstate", onPop);
    voltarAteEntradaDaSala(depois);
  };
  const timer = window.setTimeout(() => {
    if (feito) return;
    feito = true;
    window.removeEventListener("popstate", onPop);
    const st = { ...(window.history.state ?? {}) };
    delete st.tvSalaDeitada;
    delete st.tvChatMenu;
    delete st[MARCA_NOVA_ENQUETE];
    delete st.tvSalaEmpurrada;
    window.history.replaceState(st, "", window.location.pathname + window.location.search + window.location.hash);
    depois();
  }, 400);
  window.addEventListener("popstate", onPop);
  window.history.back();
}



type Programa = ProgramaTV;

interface ChatMessage {
  id: string;
  user: string;
  userId?: string;
  userPhoto?: string;
  text: string;
  ts: number;
  color: string;
  reply_to?: { id: string; user: string; text: string };
  // Mensagem exibida localmente antes de confirmar no servidor — some/vira
  // definitiva assim que o insert responde (ver sendRaw).
  pending?: boolean;
}

// *negrito* e _itálico_ (estilo Telegram) — renderiza em partes, sem HTML cru.
function renderFormattedText(text: string) {
  const parts = text.split(/(\*[^*\n]+\*|_[^_\n]+_)/g);
  return parts.map((part, i) => {
    if (part.length > 2 && part.startsWith("*") && part.endsWith("*")) {
      return <strong key={i}>{part.slice(1, -1)}</strong>;
    }
    if (part.length > 2 && part.startsWith("_") && part.endsWith("_")) {
      return <em key={i}>{part.slice(1, -1)}</em>;
    }
    return <span key={i}>{part}</span>;
  });
}

// Mensagens de GIF/sticker guardam só um marcador + a URL do Drive no
// campo de texto (sem mudar o schema da tabela de novo). Celulares muitas
// vezes salvam "GIFs" na galeria como vídeo de verdade (mp4/mov) em vez de
// .gif — por isso existe também o prefixo de vídeo (renderiza <video> em
// loop mudo em vez de <img>).
const GIF_PREFIX = "GIF::";
const VIDEO_GIF_PREFIX = "VIDGIF::";

type HomeTab = "home" | "arquivo" | "grade";
type WatchTab = "chat" | "redcarpet" | "enquetes" | "participantes" | "sobre";

// TIPO_EVENTO (Agenda_TV) que habilita a aba Red Carpet na sala — o termo
// usado na planilha é essa única string fixa (as 3 categorias juntas numa
// célula só, não 3 valores separados): "EVENTOS OFICIAIS, PREMIAÇÕES,
// SUPERBOWL". Comparado sem acento/espaço extra/caixa pra não depender de
// digitação exata.
function semAcento(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "");
}
const RED_CARPET_TIPO_EVENTO = semAcento("EVENTOS OFICIAIS, PREMIAÇÕES, SUPERBOWL".toUpperCase());
function temRedCarpet(programa: Programa) {
  const norm = semAcento((programa.tipo_evento || "").trim().toUpperCase()).replace(/\s+/g, " ");
  return norm === RED_CARPET_TIPO_EVENTO;
}

// Prefixo usado na mensagem de sistema do Chat quando um look é publicado no
// Red Carpet — carrega o postId (pra navegar direto até ele) e o nome exato
// da sala (coluna "Programa" da Agenda_TV, ex: "Testes RC"), não um texto
// genérico. Formato: RC_ARRIVAL::postId::Nome do artista::Nome do programa
const RC_ARRIVAL_PREFIX = "RC_ARRIVAL::";

// Insere direto na mesma tabela Supabase que o ChatPanel já escuta em tempo
// real (tv_chat_messages) — não precisa de nenhuma referência ao ChatPanel
// montado, então funciona mesmo publicando a partir da aba Red Carpet. Vai
// com a chave fixa do chat (sala fixa); o look continua no programa atual.
async function sendRedCarpetArrivalMessage(postId: string, artistaNome: string, programaTitulo: string, artistaFoto?: string) {
  try {
    const { supabase } = await import("@/integrations/supabase/client");
    await supabase.from("tv_chat_messages").insert({
      programa_id: CHAVE_CHAT_SALA,
      user_name: artistaNome.slice(0, 60),
      user_id: null,
      user_photo: artistaFoto || null,
      text: `${RC_ARRIVAL_PREFIX}${postId}::${artistaNome}::${programaTitulo}`.slice(0, 500),
      reply_to: null,
    });
  } catch (err) {
    console.warn("[sendRedCarpetArrivalMessage] Falha ao avisar no chat:", err);
  }
}

const NAME_COLORS = [
  "text-rose-400", "text-amber-400", "text-emerald-400", "text-sky-400",
  "text-violet-400", "text-pink-400", "text-orange-400", "text-teal-400",
];

function colorFor(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return NAME_COLORS[h % NAME_COLORS.length];
}

// Teto de mensagens buscadas no histórico inicial e mantidas na lista ao
// vivo do Chat — sem isso, uma sala com muito fluxo (principalmente com
// GIFs em vídeo, que cada um vira um <video> decodificando e tocando em
// loop) acumulava centenas de nós no DOM até travar o app/esquentar o
// aparelho. Ver LazyGifVideo abaixo pra mitigação complementar.
const CHAT_HISTORY_LIMIT = 150;
const MAX_LIVE_MESSAGES = 150;

// Vídeo-GIF que só decodifica/toca quando está perto/dentro da tela —
// antes, TODO vídeo da lista tinha autoPlay+loop incondicional, então uma
// sala com vários GIFs em vídeo mantinha dezenas deles tocando ao mesmo
// tempo, sobrecarregando o aparelho. Fora da tela, além de pausar, SOLTA o
// `src` (removeAttribute + load) pra liberar o vídeo decodificado da
// memória — no iPhone a aba da transmissão era descartada pelo navegador
// (tela cinza/preta) com o iframe da Kick + chat cheio de GIFs. A altura
// atual fica travada enquanto está solto, pra lista não pular.
function LazyGifVideo({ src }: { src: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      el.src = src;
      el.play().catch(() => {});
      return;
    }
    const aoCarregar = () => {
      el.style.height = "";
    };
    el.addEventListener("loadeddata", aoCarregar);
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (el.getAttribute("src") !== src) el.src = src;
          el.play().catch(() => {});
        } else if (el.getAttribute("src")) {
          el.pause();
          const h = el.offsetHeight;
          if (h > 0) el.style.height = `${h}px`;
          el.removeAttribute("src");
          el.load();
        }
      },
      { rootMargin: "200px 0px" },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      el.removeEventListener("loadeddata", aoCarregar);
      el.pause();
      el.removeAttribute("src");
      el.load();
    };
  }, [src]);
  return <video ref={ref} muted loop playsInline preload="metadata" className="w-full h-auto block min-h-[96px]" />;
}

// Recarga adiada pela sala (salaAtiva.ts): depois que o aviso some, fica um
// botão pequeno "Atualizar" na sala até a recarga acontecer.
function BotaoAtualizarPendente({ sobreVideo = false }: { sobreVideo?: boolean }) {
  const [pendente, setPendente] = useState(() => recargaPendente());
  const [avisoSumiu, setAvisoSumiu] = useState(false);
  useEffect(() => aoMudarRecargaPendente(() => setPendente(recargaPendente())), []);
  useEffect(() => {
    if (!pendente) {
      setAvisoSumiu(false);
      return;
    }
    const t = window.setTimeout(() => setAvisoSumiu(true), DURACAO_AVISO_MS);
    return () => window.clearTimeout(t);
  }, [pendente]);
  if (!pendente || !avisoSumiu) return null;
  return (
    <button
      type="button"
      onClick={atualizarAgora}
      className={`min-h-[40px] px-3 min-w-0 shrink-0 max-w-[45%] rounded-full border text-[12px] font-semibold flex items-center gap-1.5 active:scale-95 transition ${
        sobreVideo ? "bg-black/60 backdrop-blur text-white border-white/20" : "bg-primary/15 border-primary/40 text-primary"
      }`}
      aria-label="Nova versão disponível — atualizar agora"
      title="Nova versão disponível — atualizar agora"
    >
      <RefreshCw className="size-3.5 shrink-0" />
      <span className="truncate">Atualizar</span>
    </button>
  );
}

// "DD/MM/YYYY HH:mm" → Date
function parseProgramDate(p: Programa): Date | null {
  const s = (p.data_inicio || `${p.data || ""} ${p.horario || ""}`).trim();
  const m = s.match(/(\d{2})\/(\d{2})\/(\d{4})\s+(\d{1,2}):(\d{2})/);
  if (!m) return null;
  return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), Number(m[4]), Number(m[5]));
}

function TvPage() {
  const { watching, floating, open: setWatching, minimize, restore, close: stopWatching, updateWatching, setSalaAoVivo } = useTvPlayer();
  const { sala } = Route.useSearch();
  const [programasRaw, setProgramasRaw] = useState<Programa[]>([]);
  // Sala fixa (fase 1d): programa no ar (ou o próximo), decidido pelo servidor.
  const [salaAtual, setSalaAtual] = useState<SalaAtual | null>(null);
  const [loading, setLoading] = useState(true);
  // true depois da primeira resposta OK da grade (falha de rede não conta:
  // a sala pedida no endereço espera a próxima tentativa).
  const [gradeCarregada, setGradeCarregada] = useState(false);
  const [liveChannels, setLiveChannels] = useState<CanaisKick>({});

  // Recarrega a grade periodicamente — antes buscava só uma vez ao abrir a
  // tela, então marcar uma transmissão como "ao vivo" na planilha (pra
  // canais que não são Kick, cuja checagem abaixo só cobre Kick) só
  // aparecia pra quem desse reload manual na página. Com o polling, todo
  // mundo já vendo a tela do TV pega a mudança sozinho.
  //
  // Um pedido só traz a grade E o "está ao vivo?" da Kick (antes eram dois
  // pedidos a cada 12 s por pessoa). Dentro da sala (vídeo já tocando), a
  // cada 60 s — o limite grátis do Worker é de 100 mil pedidos por dia e a
  // sala só precisa notar mudança de status; na lista da TV, a cada 12 s.
  const naSala = !!watching && !floating;
  useEffect(() => {
    let alive = true;
    const load = () => {
      api.listarProgramasTVComKick()
        .then((r) => {
          if (!alive || !r.ok) return;
          setProgramasRaw(r.programas);
          setSalaAtual((ant) => (JSON.stringify(ant) === JSON.stringify(r.sala) ? ant : r.sala));
          setGradeCarregada(true);
          // Detecta ao vivo direto pela API do Kick (fonte da verdade).
          setLiveChannels(canaisKickAoVivo(r.kick));
        })
        .catch(() => {})
        .finally(() => alive && setLoading(false));
    };
    load();
    const id = setInterval(load, naSala ? 60_000 : 12_000);
    return () => { alive = false; clearInterval(id); };
  }, [naSala]);

  // Mescla: força ao_vivo=true (e tira finalizado) para qualquer programa cujo canal Kick esteja ao vivo agora.
  const programas = useMemo<Programa[]>(() => mesclarKick(programasRaw, liveChannels), [programasRaw, liveChannels]);

  // Programa que a sala fixa mostra agora (no ar ou o próximo).
  const programaSala = useMemo(() => programaDaSala(programas, salaAtual), [programas, salaAtual]);
  const programaSalaRef = useRef(programaSala);
  programaSalaRef.current = programaSala;

  // Presença só com programa no ar (o tracker fica no TvPlayerProvider).
  const salaAoVivo = !!salaAtual?.aoVivo;
  useEffect(() => {
    if (gradeCarregada) setSalaAoVivo(salaAoVivo);
  }, [gradeCarregada, salaAoVivo, setSalaAoVivo]);

  // Mantém o programa em exibição sincronizado: troca para o programa atual
  // da sala quando o servidor muda de programa (o chat não remonta — ele usa
  // a chave fixa) e acompanha o status ao vivo/espectadores.
  useEffect(() => {
    if (!watching) return;
    const updated = programaSala ?? programas.find((p) => p.id === watching.id);
    // Vídeo do player do app: só quando chega pela 1ª vez (ver precisaAtualizar).
    if (updated && precisaAtualizar(watching, updated)) updateWatching(updated);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [programas, programaSala]);

  // Voltar pra /tv com o player minimizado (ex.: veio de outra aba do app
  // enquanto assistia) já restaura a tela cheia, sem precisar tocar na
  // miniatura flutuante primeiro.
  useEffect(() => {
    if (watching && floating) restore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- Sala no endereço (?sala=ao-vivo) ----
  const salaNaTela = watching && !floating ? SALA_PARAM : null;
  const salaNaTelaRef = useRef(salaNaTela);
  salaNaTelaRef.current = salaNaTela;

  // Só a sala em tela cheia adia recargas automáticas (staleChunk/pwa). Com
  // só o mini player em outra tela, a recarga segue normal — uma tela
  // quebrada é pior que perder a miniatura.
  const salaAberta = salaNaTela != null;
  useEffect(() => {
    marcarSalaAtiva(salaAberta);
  }, [salaAberta]);
  useEffect(() => () => marcarSalaAtiva(false), []);

  // A sala apareceu e o endereço ainda não tem o id dela: entrou pelo menu
  // (ou expandiu o mini player aqui mesmo) → EMPURRA a entrada da sala;
  // chegou de outra tela com a sala já aberta (mini player expandido) →
  // SUBSTITUI a entrada /tv que acabou de abrir. Layout effect: roda antes
  // do WatchView empurrar a marca do modo deitado.
  // Endereço com um `?sala=` antigo (`?sala=7`): é a entrada da sala, só
  // troca para `?sala=ao-vivo` (substitui, sem entrada nova).
  const modoEntradaRef = useRef<"push" | "replace">(watching ? "replace" : "push");
  useLayoutEffect(() => {
    if (!salaNaTela) return;
    const modo = modoEntradaRef.current;
    modoEntradaRef.current = "push";
    const naUrl = salaDaUrl(window.location.search);
    if (naUrl === salaNaTela) return;
    if (modo === "push" && !naUrl) empurrarEntradaDaSala(salaNaTela);
    else trocarSalaNaUrl(salaNaTela);
  }, [salaNaTela]);

  // Abre a sala fixa (qualquer id pedido — link antigo, cartão da grade —
  // leva à mesma sala, que mostra o programa atual).
  const abrirSala = (): boolean => {
    if (watching) {
      restore();
      return true;
    }
    const p = programaSalaRef.current;
    if (!p) return false;
    setWatching(p);
    return true;
  };
  const abrirSalaRef = useRef(abrirSala);
  abrirSalaRef.current = abrirSala;

  // Pedido vindo do endereço ao abrir a tela (ex.: depois de uma recarga):
  // entra direto nessa sala assim que a grade carrega, sem entrada nova; se
  // não achar, fica no menu e tira o parâmetro.
  const salaPedidaRef = useRef<string | null>(normalizarSalaDaUrl(sala));
  // Link antigo (`?sala=7`, `?sala=row_12`): o endereço já vira `?sala=ao-vivo`
  // na mesma entrada, antes de a grade chegar.
  useLayoutEffect(() => {
    const naUrl = salaDaUrl(window.location.search);
    if (naUrl && naUrl !== SALA_PARAM) trocarSalaNaUrl(SALA_PARAM);
  }, []);
  useEffect(() => {
    const pedida = salaPedidaRef.current;
    if (!pedida || !gradeCarregada) return;
    salaPedidaRef.current = null;
    if (salaNaTela === pedida) return;
    if (!abrirSala() && !salaNaTela) trocarSalaNaUrl(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gradeCarregada, programas, programaSala]);

  // Voltar/avançar do celular ou navegador:
  // - saiu da entrada da sala (endereço sem o id dela) → fecha a sala e o
  //   menu da Empire TV aparece;
  // - avançou de volta pra entrada de uma sala → reabre essa sala (a
  //   entrada já existe, nada é empurrado de novo).
  // As marcas do modo deitado/menu da mensagem têm o mesmo endereço da sala,
  // então voltar delas não fecha nada aqui (cada uma cuida da sua).
  useEffect(() => {
    const onPop = () => {
      if (!naRotaTv()) return;
      if (entradaDeOverlayDaSala()) return;
      const naUrl = normalizarSalaDaUrl(salaDaUrl(window.location.search));
      const naTela = salaNaTelaRef.current;
      if (naTela && naUrl !== naTela) {
        salaNaTelaRef.current = null;
        if (naUrl && abrirSalaRef.current()) return;
        stopWatching();
        return;
      }
      if (!naTela && naUrl && !salaPedidaRef.current) {
        if (!abrirSalaRef.current()) trocarSalaNaUrl(null);
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Seta/X da própria sala: volta no histórico se a entrada foi empurrada
  // pela sala (igual ao voltar do celular); senão (veio do mini player de
  // outra tela, recarga de link sem a marca) fecha no lugar e troca o
  // endereço pra /tv sem criar entrada.
  const sairDaSala = () => {
    voltarAteEntradaDaSala(() => {
      if (entradaEmpurradaPelaSala()) {
        window.history.back();
      } else {
        salaNaTelaRef.current = null;
        stopWatching();
        trocarSalaNaUrl(null);
      }
    });
  };

  // Minimizar continua mostrando o menu com o mini player; a entrada da
  // sala sai do histórico do mesmo jeito (voltar de novo não reabre nada).
  const minimizarSala = () => {
    voltarAteEntradaDaSala(() => {
      salaNaTelaRef.current = null;
      minimize();
      if (entradaEmpurradaPelaSala()) window.history.back();
      else trocarSalaNaUrl(null);
    });
  };

  // No Beta a fileira do Início (ALTURA_FILEIRA_PX, no #app-scroll) fica acima
  // da tela fixa — só quando ela aparece (com ?sala= a fileira some).
  const buscaTv = Route.useSearch();
  const betaTv = useBeta().estado.versao === "beta";
  const comFileira = betaTv && fileiraDaRota("/tv", buscaTv) === "inicio";
  const alturaFileira = comFileira ? ` + ${ALTURA_FILEIRA_PX}px` : "";
  return (
    <div
      // Beta: esta tela fixa é a própria TV (deslizar entre as abas do Início vale aqui).
      {...(betaTv ? { [ATRIBUTO_TELA_FIXA]: "" } : {})}
      className={`fixed inset-0 bg-background text-foreground overflow-hidden transition-all ${
        watching && !floating ? "z-[70]" : ""
      }`}
      style={
        watching && !floating
          ? undefined
          : { top: `calc(var(--casca-tela-topo)${alturaFileira})`, bottom: "var(--casca-tela-baixo)", left: "var(--casca-esquerda)" }
      }
    >
      {watching && !floating && betaTv ? (
        // Beta (fase 1d, G4): sala nova; a versão anterior segue no WatchView.
        <SalaBeta
          programa={watching}
          sala={salaAtual}
          proximo={salaAtual && !salaAtual.aoVivo && !canalKickAoVivo(watching, liveChannels) ? salaAtual.proximo : null}
          onMinimizar={minimizarSala}
          onSair={sairDaSala}
          pecas={PECAS_SALA}
        />
      ) : watching && !floating ? (
        <WatchView
          programa={watching}
          // "Próximo: …" só sem programa no ar E sem o canal da Kick dele ao
          // vivo; com a Kick no ar o vídeo aparece (sem presença: salaAoVivo).
          proximo={salaAtual && !salaAtual.aoVivo && !canalKickAoVivo(watching, liveChannels) ? salaAtual.proximo : null}
          onBack={sairDaSala}
          onMinimize={minimizarSala}
        />
      ) : (
        // Toda abertura da grade (cartão, "Assistir", trilho do topo) abre a
        // sala fixa. Sem a `sala` do servidor (não deveria acontecer), abre o
        // programa tocado como antes.
        <BrowseView programas={programas} loading={loading} onPlay={(p) => { if (!abrirSala()) setWatching(p); }} />
      )}
    </div>
  );
}


// ---------- BrowseView (home + arquivo + grade) ----------
function BrowseView({ programas, loading, onPlay }: { programas: Programa[]; loading: boolean; onPlay: (p: Programa) => void }) {
  const [tab, setTab] = useState<HomeTab>("home");
  // Beta: tocar na aba Início estando na TV sobe esta área (ela é que rola).
  const beta = useBeta().estado.versao === "beta";

  const aoVivo = useMemo(() => programas.filter((p) => p.ao_vivo), [programas]);
  const agora = Date.now();
  const futuros = useMemo(() => {
    return programas
      .filter((p) => !p.ao_vivo && !p.finalizado)
      .map((p) => ({ p, d: parseProgramDate(p) }))
      .filter((x) => !x.d || x.d.getTime() > agora)
      .sort((a, b) => (a.d?.getTime() || 0) - (b.d?.getTime() || 0))
      .map((x) => x.p);
  }, [programas, agora]);
  const finalizados = useMemo(() => {
    return programas
      .filter((p) => p.finalizado)
      .map((p) => ({ p, d: parseProgramDate(p) }))
      .sort((a, b) => (b.d?.getTime() || 0) - (a.d?.getTime() || 0))
      .map((x) => x.p);
  }, [programas]);

  // por categoria (pra montar as fileiras tipo "catálogo")
  const porCategoria = useMemo(() => {
    const map = new Map<string, Programa[]>();
    for (const p of programas) {
      const k = (p.categoria || "Outros").trim() || "Outros";
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(p);
    }
    return Array.from(map.entries()).filter(([, arr]) => arr.length > 0);
  }, [programas]);

  const featured = aoVivo[0] || futuros[0] || finalizados[0] || programas[0] || null;
  const featuredKind: "live" | "next" | "past" | null = !featured
    ? null
    : aoVivo[0]
    ? "live"
    : futuros[0]
    ? "next"
    : "past";

  const tabs: { id: HomeTab; label: string; icon: typeof MessageSquare }[] = [
    { id: "home", label: "Início", icon: Play },
    { id: "grade", label: "Grade", icon: ListVideo },
    { id: "arquivo", label: "Arquivo", icon: Archive },
  ];

  return (
    <div className="h-full flex">
      {/* Rail lateral estilo Twitch */}
      <TwitchRail tabs={tabs} active={tab} onChange={setTab} aoVivo={aoVivo} onPlay={onPlay} />

      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex-1 overflow-y-auto" {...(beta ? { [ATRIBUTO_ROLAGEM_TELA]: "" } : {})}>
          {tab === "home" && (
            <HomeTabView
              loading={loading}
              featured={featured}
              featuredKind={featuredKind}
              aoVivo={aoVivo}
              futuros={futuros}
              finalizados={finalizados}
              porCategoria={porCategoria}
              onPlay={onPlay}
            />
          )}
          {tab === "grade" && <GradeFull programas={futuros} onPlay={onPlay} loading={loading} />}
          {tab === "arquivo" && <ArquivoFull finalizados={finalizados} loading={loading} />}
        </div>
      </div>
    </div>
  );
}

function TwitchRail({
  tabs, active, onChange, aoVivo, onPlay,
}: {
  tabs: { id: HomeTab; label: string; icon: typeof MessageSquare }[];
  active: HomeTab;
  onChange: (id: HomeTab) => void;
  aoVivo: Programa[];
  onPlay: (p: Programa) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <aside
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => setExpanded(false)}
      className={`h-full shrink-0 border-r border-border/60 bg-background/95 backdrop-blur flex flex-col transition-[width] duration-200 ease-out ${expanded ? "w-56" : "w-14"}`}
    >
      <div className="h-12 flex items-center gap-2 px-3 border-b border-border/60 shrink-0">
        <button
          onClick={() => setExpanded((v) => !v)}
          className="size-8 rounded-md hover:bg-muted flex items-center justify-center shrink-0"
          aria-label={expanded ? "Recolher menu" : "Expandir menu"}
        >
          {expanded ? <X className="size-4" /> : <Menu className="size-4" />}
        </button>
        {expanded && <span className="text-[11px] uppercase tracking-[0.18em] font-black text-muted-foreground truncate">Empire TV</span>}
      </div>

      <nav className="py-2 flex flex-col gap-0.5">
        {tabs.map((t) => {
          const Icon = t.icon;
          const isActive = active === t.id;
          return (
            <button
              key={t.id}
              onClick={() => onChange(t.id)}
              title={t.label}
              className={`mx-1 h-10 rounded-md flex items-center gap-3 px-2.5 text-sm font-semibold transition relative ${
                isActive ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-muted"
              }`}
            >
              {isActive && <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r bg-primary" />}
              <Icon className="size-[18px] shrink-0" />
              {expanded && <span className="truncate">{t.label}</span>}
            </button>
          );
        })}
      </nav>

      {(() => {
        // dedup por canal Kick — uma transmissão = um ícone no rail
        const seen = new Set<string>();
        const uniqueLive: Programa[] = [];
        for (const p of aoVivo) {
          const slug = kickChannelFromUrl(p.stream_url) || `id:${p.id}`;
          if (seen.has(slug)) continue;
          seen.add(slug);
          uniqueLive.push(p);
        }
        if (uniqueLive.length === 0) return null;
        return (
          <div className="mt-3 border-t border-border/60 pt-3 flex-1 overflow-y-auto">
            {expanded && (
              <div className="px-3 mb-2 text-[10px] uppercase tracking-widest font-black text-muted-foreground flex items-center gap-1.5">
                <Radio className="size-3 text-red-400 animate-pulse" /> No ar
              </div>
            )}
            <div className="flex flex-col gap-0.5">
              {uniqueLive.slice(0, 8).map((p) => (
                <button
                  key={p.id}
                  onClick={() => onPlay(p)}
                  title={p.titulo}
                  className="mx-1 h-10 rounded-md flex items-center gap-3 px-1.5 hover:bg-muted text-left transition"
                >
                  <div className="size-7 rounded-full overflow-hidden bg-muted shrink-0 grid place-items-center">
                    {p.cover ? (
                      <img src={resolveImg(p.cover)} alt={p.titulo} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <Radio className="size-3 text-muted-foreground" />
                    )}
                  </div>
                  {expanded && (
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold truncate">{p.titulo}</div>
                      <div className="text-[10px] text-red-400 flex items-center gap-1"><span className="size-1.5 rounded-full bg-red-500 animate-pulse" /> ao vivo</div>
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>
        );
      })()}
    </aside>
  );
}

function HomeTabView({
  loading, featured, featuredKind, aoVivo, futuros, finalizados, porCategoria, onPlay,
}: {
  loading: boolean;
  featured: Programa | null;
  featuredKind: "live" | "next" | "past" | null;
  aoVivo: Programa[];
  futuros: Programa[];
  finalizados: Programa[];
  porCategoria: Array<[string, Programa[]]>;
  onPlay: (p: Programa) => void;
}) {
  if (loading && !featured) {
    return <div className="h-full flex items-center justify-center text-sm text-muted-foreground p-10">Carregando catálogo...</div>;
  }
  if (!featured) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-sm text-muted-foreground p-10 text-center gap-2">
        <span>O catálogo ainda não chegou.</span>
        <span className="text-xs">Verifique se o Apps Script foi republicado com a ação <code>listar_programas_tv</code>.</span>
      </div>
    );
  }

  const badge =
    featuredKind === "live"
      ? { cls: "bg-red-500/20 text-red-400", icon: <Radio className="size-3 animate-pulse" />, label: "AO VIVO" }
      : featuredKind === "next"
      ? { cls: "bg-amber-500/20 text-amber-400", icon: <Clock className="size-3" />, label: "PRÓXIMA ATRAÇÃO" }
      : { cls: "bg-zinc-500/20 text-zinc-300", icon: <Archive className="size-3" />, label: "EM CATÁLOGO" };

  return (
    <>
      <div className="relative w-full h-[55vh] min-h-[320px] overflow-hidden">
        {featured.cover ? (
          <img src={resolveImg(featured.cover)} alt={featured.titulo} className="absolute inset-0 w-full h-full object-cover" referrerPolicy="no-referrer" />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-primary/30 to-muted" />
        )}
        {/* Antes essas duas camadas se somavam (blend de opacidade) e no
            canto inferior esquerdo — onde fica todo o texto — ficava quase
            opaco, escondendo o banner quase inteiro. Uma só, mais suave,
            ainda garante legibilidade do texto sem tapar a imagem. */}
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/35 to-transparent" />
        <div className="relative h-full flex flex-col justify-end p-6 max-w-2xl">
          <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-bold w-fit mb-2 ${badge.cls}`}>
            {badge.icon} {badge.label}
          </span>
          <h1 className="text-4xl sm:text-5xl font-black tracking-tight">{featured.titulo}</h1>
          {featured.subtitulo && <p className="mt-2 text-sm sm:text-base text-muted-foreground max-w-xl">{featured.subtitulo}</p>}
          <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
            {featured.categoria && <span>{featured.categoria}</span>}
            {featured.data_inicio && (<><span>•</span><span className="flex items-center gap-1"><Calendar className="size-3" /> {featured.data_inicio}</span></>)}
          </div>
          {featuredKind !== "next" && (
            <div className="mt-5 flex items-center gap-3">
              <button onClick={() => onPlay(featured)} className="h-11 px-6 rounded-md bg-primary text-primary-foreground font-bold text-sm flex items-center gap-2 hover:bg-primary/90 transition">
                <Play className="size-4 fill-current" /> {featuredKind === "live" ? "Assistir agora" : "Assistir"}
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="px-4 py-6 space-y-8">
        {aoVivo.length > 0 && <ProgramRow title="No ar agora" programas={aoVivo} onPlay={onPlay} />}
        {futuros.length > 0 && <ProgramRow title="Em breve" programas={futuros} onPlay={onPlay} showSchedule />}
        {finalizados.length > 0 && <ProgramRow title="Já passou" programas={finalizados} onPlay={onPlay} showSchedule />}
        {porCategoria.map(([cat, arr]) => (
          <ProgramRow key={cat} title={cat} programas={arr} onPlay={onPlay} />
        ))}
      </div>
    </>
  );
}

function ProgramRow({ title, programas, onPlay, showSchedule, emptyText }: {
  title: string; programas: Programa[]; onPlay: (p: Programa) => void; showSchedule?: boolean; emptyText?: string;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const updateArrows = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateArrows();
    const el = scrollerRef.current;
    if (!el) return;
    el.addEventListener("scroll", updateArrows, { passive: true });
    const ro = new ResizeObserver(updateArrows);
    ro.observe(el);
    return () => { el.removeEventListener("scroll", updateArrows); ro.disconnect(); };
  }, [updateArrows, programas.length]);

  const scrollBy = (dir: 1 | -1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.round(el.clientWidth * 0.85), behavior: "smooth" });
  };

  return (
    <section>
      <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-3">{title}</h2>
      {programas.length === 0 ? (
        <div className="text-xs text-muted-foreground italic">{emptyText || "Em breve."}</div>
      ) : (
        <div className="relative group/row -mx-1">
          {/* fades nas bordas */}
          <div className={`pointer-events-none absolute top-0 bottom-2 left-0 w-10 bg-gradient-to-r from-background to-transparent z-10 transition-opacity ${canLeft ? "opacity-100" : "opacity-0"}`} />
          <div className={`pointer-events-none absolute top-0 bottom-2 right-0 w-10 bg-gradient-to-l from-background to-transparent z-10 transition-opacity ${canRight ? "opacity-100" : "opacity-0"}`} />

          {/* seta esquerda */}
          <button
            type="button"
            onClick={() => scrollBy(-1)}
            aria-label="Anterior"
            className={`hidden sm:flex absolute left-1 top-1/2 -translate-y-1/2 z-20 size-9 rounded-full items-center justify-center border border-white/10 bg-background/60 backdrop-blur-md text-foreground shadow-lg transition-all ${canLeft ? "opacity-0 group-hover/row:opacity-100" : "opacity-0 pointer-events-none"} hover:bg-background/80 hover:scale-105`}
          >
            <ChevronLeft className="size-5" />
          </button>
          {/* seta direita */}
          <button
            type="button"
            onClick={() => scrollBy(1)}
            aria-label="Próximo"
            className={`hidden sm:flex absolute right-1 top-1/2 -translate-y-1/2 z-20 size-9 rounded-full items-center justify-center border border-white/10 bg-background/60 backdrop-blur-md text-foreground shadow-lg transition-all ${canRight ? "opacity-0 group-hover/row:opacity-100" : "opacity-0 pointer-events-none"} hover:bg-background/80 hover:scale-105`}
          >
            <ChevronRight className="size-5" />
          </button>

          <div
            ref={scrollerRef}
            className="flex gap-3 overflow-x-auto pb-2 px-1 snap-x scroll-smooth [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            {programas.map((p) => (
              <button key={p.id} onClick={() => onPlay(p)} className="snap-start shrink-0 w-64 group text-left">
                <div className="relative aspect-video rounded-md overflow-hidden bg-muted">
                  {p.cover ? (
                    <img src={resolveImg(p.cover)} alt={p.titulo} className="w-full h-full object-cover group-hover:scale-105 transition-transform" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-primary/20 to-muted" />
                  )}
                  {p.ao_vivo && (
                    <span className="absolute top-2 left-2 flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-500 text-white text-[10px] font-bold">
                      <Radio className="size-2.5" /> LIVE
                    </span>
                  )}
                  {showSchedule && p.data_inicio && (
                    <span className="absolute top-2 right-2 flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/60 text-white text-[10px] font-semibold">
                      <Calendar className="size-2.5" /> {p.data_inicio}
                    </span>
                  )}
                </div>
                <div className="mt-2 text-sm font-semibold truncate">{p.titulo}</div>
                <div className="text-xs text-muted-foreground truncate">{p.categoria}</div>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function GradeFull({ programas, onPlay, loading }: { programas: Programa[]; onPlay: (p: Programa) => void; loading: boolean }) {
  if (loading && programas.length === 0) return <div className="p-6 text-sm text-muted-foreground">Carregando...</div>;
  if (programas.length === 0) return <div className="p-6 text-sm text-muted-foreground italic">Sem programas agendados.</div>;
  return (
    <div className="p-4 space-y-2">
      <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-2">Grade — próximas atrações</h2>
      {programas.map((p) => (
        <button key={p.id} onClick={() => onPlay(p)} className="w-full flex gap-3 p-2 rounded-md hover:bg-muted text-left">
          <div className="w-28 aspect-video rounded overflow-hidden bg-muted shrink-0">
            {p.cover && <img src={resolveImg(p.cover)} alt={p.titulo} className="w-full h-full object-cover" referrerPolicy="no-referrer" />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold truncate">{p.titulo}</div>
            <div className="text-xs text-muted-foreground truncate">{p.subtitulo || p.categoria}</div>
            <div className="text-[11px] text-muted-foreground mt-1 flex items-center gap-1">
              <Calendar className="size-3" /> {p.data_inicio}
            </div>
          </div>
        </button>
      ))}
    </div>
  );
}

function ArquivoFull({ finalizados, loading }: { finalizados: Programa[]; loading: boolean }) {
  // Sem contagem de mensagens por programa: o chat é um só (sala fixa, fase 1d).
  if (loading && finalizados.length === 0) return <div className="p-6 text-sm text-muted-foreground">Carregando...</div>;
  if (finalizados.length === 0) return <div className="p-6 text-sm text-muted-foreground italic">Sem transmissões finalizadas.</div>;
  return (
    <div className="p-4 space-y-2">
      <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-2">Arquivo — transmissões passadas</h2>
      {finalizados.map((p) => (
        <div key={p.id} className="flex gap-3 p-2 rounded-md hover:bg-muted">
          <div className="w-28 aspect-video rounded overflow-hidden bg-muted shrink-0">
            {p.cover && <img src={resolveImg(p.cover)} alt={p.titulo} className="w-full h-full object-cover" referrerPolicy="no-referrer" />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold truncate">{p.titulo}</div>
            <div className="text-xs text-muted-foreground truncate">{p.subtitulo || p.categoria}</div>
            <div className="text-[11px] text-muted-foreground mt-1 flex items-center gap-2 flex-wrap">
              <span className="flex items-center gap-1"><Calendar className="size-3" /> {p.data_inicio}</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// O layout mobile/desktop usava só CSS (lg:hidden / hidden lg:flex) pra
// alternar os dois blocos — só que os dois ficavam MONTADOS no DOM ao
// mesmo tempo (um só "hidden" via CSS), e cada um tinha seu próprio
// {player}, ou seja, DOIS iframes da transmissão tocando ao mesmo tempo.
// No iOS isso passava despercebido (o navegador geralmente pausa mídia de
// iframe escondido), mas no Android os dois continuam tocando — daí o
// áudio duplicado. Aqui a gente decide via JS qual bloco existe de fato,
// garantindo um único player montado por vez. Hoje a WatchView vai além:
// é UMA árvore só nos três modos (celular em pé, celular deitado, tela larga)
// e só as classes mudam — assim girar o celular não recria o iframe (a
// transmissão não recarrega nem volta a ficar muda).
function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(query);
    setMatches(mq.matches);
    const onChange = () => setMatches(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [query]);
  return matches;
}

// Acompanha window.visualViewport (altura visível de verdade + quanto a
// página foi "panada" pra cima) — usado pra manter vídeo/cabeçalho
// realmente visíveis quando o teclado abre no iOS Safari. position:fixed/
// absolute sozinhos não bastam: no iOS, focar um campo às vezes PANA a
// página (desloca tudo pra cima, inclusive elementos fixed) em vez de
// encolher a viewport, e como visualViewport.height/offsetTop refletem
// exatamente a área visível a qualquer momento, corrigir com base neles
// funciona nos dois comportamentos (resize OU pan), sem adivinhar qual
// o navegador vai escolher.
function useVisualViewport() {
  const [vv, setVv] = useState<{ height: number; offsetTop: number } | null>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => setVv({ height: viewport.height, offsetTop: viewport.offsetTop });
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, []);
  return vv;
}

// ---------- WatchView (chat + participantes + sobre) ----------
function WatchView({ programa, proximo, onBack, onMinimize }: {
  programa: Programa;
  /** Sala fixa sem nada no ar: o próximo programa (no lugar do vídeo). null = há programa no ar. */
  proximo: SalaAtual["proximo"];
  onBack: () => void;
  onMinimize: () => void;
}) {
  // Identidade vem só do login próprio (aba Usuários) — sem depender do
  // Telegram pra nada.
  const login = getStoredLogin();
  const myId = login?.id;
  const myName = login?.nome;
  const vv = useVisualViewport();
  const [tab, setTab] = useState<WatchTab>("chat");
  const tabBarScroll = useDragScroll<HTMLDivElement>();

  // Três modos de layout, decididos por media query (nada de API de rotação):
  // - "deitado": celular na horizontal — vídeo ocupa a tela e o chat vira uma
  //   coluna à direita (38%), sem abas;
  // - "largo": área com 760 px ou mais (tablet deitado, computador) — vídeo,
  //   faixa e abas à esquerda; chat fixo numa coluna à direita;
  // - celular em pé (padrão): vídeo 16:9 no topo, faixa fina, abas e chat.
  const deitadoMq = useMediaQuery("(orientation: landscape) and (max-height: 500px)");
  const largoMq = useMediaQuery("(min-width: 760px)");
  // Voltar do celular sai do modo deitado antes de sair da sala (regra
  // "voltar = tela anterior"): entrar nele empurra uma entrada própria no
  // histórico; o voltar a tira e a sala passa a mostrar o layout normal
  // mesmo com o celular ainda deitado, até ele ser girado de novo.
  const [deitadoDispensado, setDeitadoDispensado] = useState(false);
  useEffect(() => {
    if (!deitadoMq) setDeitadoDispensado(false);
  }, [deitadoMq]);
  const deitado = deitadoMq && !deitadoDispensado;
  const largo = largoMq && !deitado;
  useEffect(() => {
    if (!deitado) return;
    let ativo = true;
    let empurrado = false;
    const empurrar = () => {
      if (!ativo) return;
      window.history.pushState({ tvSalaDeitada: true }, "");
      empurrado = true;
    };
    // Girou com o menu de uma mensagem aberto: fecha o menu primeiro (tira a
    // entrada dele) e só então empurra a do modo deitado — assim não fica
    // entrada órfã do menu embaixo da nossa. O ChatPanel fecha o menu no
    // mesmo popstate, porque a entrada atual deixa de ser a dele.
    const depoisDoMenu = () => {
      window.removeEventListener("popstate", depoisDoMenu);
      empurrar();
    };
    if (window.history.state?.tvChatMenu) {
      window.addEventListener("popstate", depoisDoMenu);
      window.history.back();
    } else {
      empurrar();
    }
    const onPop = () => {
      if (empurrado && !window.history.state?.tvSalaDeitada) setDeitadoDispensado(true);
    };
    window.addEventListener("popstate", onPop);
    return () => {
      ativo = false;
      window.removeEventListener("popstate", depoisDoMenu);
      window.removeEventListener("popstate", onPop);
      // Saiu do modo deitado sem ser pelo voltar (girou o celular, minimizou,
      // fechou a sala): tira a entrada para não deixar entrada órfã.
      if (window.history.state?.tvSalaDeitada) window.history.back();
      // Folha "Nova enquete" aberta por cima: a entrada do modo deitado fica
      // embaixo dela; é tirada quando a folha fechar (efeito abaixo).
      else if (window.history.state?.[MARCA_NOVA_ENQUETE]) deitadoOrfaoRef.current = true;
    };
  }, [deitado]);
  const deitadoOrfaoRef = useRef(false);
  const deitadoAtualRef = useRef(deitado);
  deitadoAtualRef.current = deitado;
  useEffect(() => {
    const onPop = () => {
      if (!deitadoOrfaoRef.current) return;
      if (window.history.state?.[MARCA_NOVA_ENQUETE]) return;
      deitadoOrfaoRef.current = false;
      if (window.history.state?.tvSalaDeitada && !deitadoAtualRef.current) window.history.back();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // A presença é contada pelo PresencaTVTracker (montado no TvPlayerProvider),
  // que vale tanto pra sala quanto pro mini player — nada de heartbeat aqui.

  // GET /api/tv/presenca alimenta o círculo "Sua participação" (linha do
  // próprio jogador = o % que vai ser creditado) e a aba Participantes. Fora
  // da aba, pede SÓ a linha do jogador (1 linha lida no D1 por minuto, em vez
  // da sala inteira por pessoa — com 200 pessoas isso estourava o limite
  // diário do D1); com a aba aberta, a sala toda a cada 60 s.
  const [presencaRows, setPresencaRows] = useState<PresencaRow[]>([]);
  const [presencaCarregando, setPresencaCarregando] = useState(true);
  const participantesAberto = tab === "participantes";
  const presencaAtiva = !!myId || participantesAberto;
  useEffect(() => {
    setPresencaRows([]);
    setPresencaCarregando(true);
  }, [programa.id]);
  useEffect(() => {
    if (!presencaAtiva) return;
    let alive = true;
    const load = () => {
      api.listarPresencaTV(programa.id, participantesAberto ? undefined : String(myId))
        .then((r) => { if (alive) setPresencaRows(r); })
        .catch(() => {})
        .finally(() => { if (alive) setPresencaCarregando(false); });
    };
    load();
    // 60 s nos dois casos: a lista completa lê uma linha por pessoa da sala.
    const t = setInterval(load, 60_000);
    return () => { alive = false; clearInterval(t); };
  }, [programa.id, presencaAtiva, participantesAberto]);
  const meuPct = useMemo(() => {
    if (!myId || presencaCarregando) return null;
    const minha = presencaRows.find((r) => r.telegram_id === String(myId));
    return minha ? Math.max(0, Math.min(100, Math.round(minha.percentual))) : 0;
  }, [presencaRows, presencaCarregando, myId]);

  const isAdmin = isAdminLogin(login);

  // Red Carpet sempre logo ao lado de Chat — só existe quando o TIPO_EVENTO
  // da sala está na lista (Eventos Oficiais/Premiações/Superbowl).
  const tabs: { id: WatchTab; label: string; icon: typeof MessageSquare }[] = [
    { id: "chat", label: "Chat", icon: MessageSquare },
    ...(temRedCarpet(programa) ? [{ id: "redcarpet" as WatchTab, label: "Red Carpet", icon: Sparkles }] : []),
    { id: "enquetes", label: "Enquetes", icon: BarChart3 },
    { id: "participantes", label: "Participantes", icon: Users },
    { id: "sobre", label: "Sobre", icon: Info },
  ];

  // postId destacado quando a pessoa clica no aviso "chegou ao Programa" no
  // Chat — RedCarpetPanel usa isso pra rolar/realçar o look em questão.
  const [highlightPostId, setHighlightPostId] = useState<string | null>(null);
  // Sala fixa: o programa muda sozinho; o novo sem Red Carpet volta ao Chat.
  const comRedCarpet = temRedCarpet(programa);
  useEffect(() => {
    if (!comRedCarpet) setTab((t) => (t === "redcarpet" ? "chat" : t));
  }, [comRedCarpet]);
  // Aviso antigo (de outro programa, ou programa sem Red Carpet): não faz nada.
  const openRedCarpetPost = (postId: string, nomePrograma?: string) => {
    if (!comRedCarpet || (nomePrograma && nomePrograma !== programa.titulo)) return;
    setHighlightPostId(postId);
    setTab("redcarpet");
  };

  // Enquetes do chat: uma lista só para a aba, a faixa do topo do chat e os
  // avisos. Atualiza a cada 5 s só com a aba Enquetes ou a faixa expandida
  // na tela; fora disso, quando chega aviso ENQ::/ENQRES:: no chat.
  const [faixaEnqExpandida, setFaixaEnqExpandida] = useState(false);
  const chatNaTela = deitado || largo || tab === "chat";
  const enquetes = useEnquetesTV(programa.id, (tab === "enquetes" && !deitado) || (faixaEnqExpandida && chatNaTela));
  const [destaqueEnquete, setDestaqueEnquete] = useState<string | null>(null);
  const [novaEnqueteAberta, setNovaEnqueteAberta] = useState(false);
  // Aviso do chat tocado: abre a aba Enquetes com a enquete em destaque (no
  // modo deitado não há abas, então sai dele primeiro).
  const abrirEnquete = useCallback((id: string) => {
    setDestaqueEnquete(id);
    if (deitado) setDeitadoDispensado(true);
    setTab("enquetes");
  }, [deitado]);
  const abrirNovaEnquete = useCallback(() => setNovaEnqueteAberta(true), []);

  // O navegador força o autoplay como mudo até haver uma interação real do
  // usuário — como o player é um iframe de outro domínio (Kick/YouTube),
  // não dá pra ativar o som via código nosso sem essa interação acontecer
  // dentro dele. forceUnmuteIframe (lib/tvEmbed) recria o NÓ do iframe de
  // forma síncrona dentro do próprio clique — só trocar o "src" do mesmo
  // elemento parou de bastar em navegadores recentes pra esse tipo de
  // navegação cross-origin (endurecimento anti-abuso), então o botão tinha
  // parado de funcionar de verdade mesmo clicando nele.
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [unmutedOnce, setUnmutedOnce] = useState(false);
  const handleUnmute = () => {
    const el = iframeRef.current;
    if (!el) return;
    setUnmutedOnce(true);
    iframeRef.current = forceUnmuteIframe(el);
  };
  // Sala fixa: trocar de programa no mesmo canal não recria o player — só
  // uma transmissão (canal) diferente volta a pedir o toque do som.
  useEffect(() => {
    setUnmutedOnce(false);
  }, [programa.stream_url]);

  // Player do app (HLS da Kick, som com um toque) x player embutido da Kick.
  // O link do vídeo fica guardado depois da 1ª checagem, pra uma checagem
  // falha no meio não derrubar o player; falha do player do app nesta sala
  // volta pra Kick sozinho (até trocar de sala ou tocar em "Player do app").
  const [playerModo, setPlayerModo] = useState<TvPlayerModo>("app");
  useEffect(() => setPlayerModo(lerPlayerModo()), []);
  const [hlsUrl, setHlsUrl] = useState<string | null>(null);
  const [hlsFalhou, setHlsFalhou] = useState(false);
  // Transmissão (canal) nova: começa do vídeo dela (o efeito de kick_hls
  // abaixo não roda de novo se o link for o mesmo).
  useEffect(() => {
    setHlsUrl(programa.kick_hls || null);
    setHlsFalhou(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [programa.stream_url]);
  useEffect(() => {
    if (programa.kick_hls) setHlsUrl(programa.kick_hls);
  }, [programa.kick_hls]);
  const usarPlayerApp = !proximo && !!hlsUrl && !!programa.ao_vivo && playerModo === "app" && !hlsFalhou;
  const trocarPlayer = (modo: TvPlayerModo) => {
    gravarPlayerModo(modo);
    setPlayerModo(modo);
    setHlsFalhou(false);
  };
  const botaoTrocarPlayer = (modo: TvPlayerModo) => (
    <button
      type="button"
      onClick={() => trocarPlayer(modo)}
      className="size-10 shrink-0 flex items-center justify-center text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] active:scale-90 transition"
      aria-label={modo === "kick" ? "Usar o player da Kick" : "Usar o player do app"}
      title={modo === "kick" ? "Usar o player da Kick" : "Usar o player do app"}
    >
      <Repeat className="size-[18px] shrink-0" />
    </button>
  );

  // Controles do vídeo: aparecem ao entrar e a cada toque/movimento no vídeo
  // e somem depois de 3,5 s, para o vídeo ficar limpo. Só no player do app:
  // o toque no player da Kick (outro site) não chega ao app, então lá os
  // poucos ícones ficam sempre à vista.
  const [controlesTocados, setControlesTocados] = useState(true);
  const timerControlesRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mostrarControles = useCallback(() => {
    setControlesTocados(true);
    if (timerControlesRef.current) clearTimeout(timerControlesRef.current);
    timerControlesRef.current = setTimeout(() => setControlesTocados(false), 3_500);
  }, []);
  useEffect(() => {
    mostrarControles();
    return () => {
      if (timerControlesRef.current) clearTimeout(timerControlesRef.current);
    };
  }, [programa.id, usarPlayerApp, mostrarControles]);
  const controlesVisiveis = !usarPlayerApp || controlesTocados;

  const player = (() => {
    // Sala fixa sem nada no ar: no lugar do vídeo, o próximo programa.
    if (proximo) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-center px-4">
          <span className="text-sm text-foreground font-semibold">{textoProximo(proximo)}</span>
        </div>
      );
    }
    if (usarPlayerApp && hlsUrl) {
      return (
        <PlayerAppHls
          src={hlsUrl}
          titulo={programa.titulo}
          onFalha={(motivo) => {
            console.warn("[tv] player do app falhou:", motivo);
            setHlsFalhou(true);
            toast("O player do app falhou — voltando para o player da Kick.");
          }}
          acoes={botaoTrocarPlayer("kick")}
          controlesVisiveis={controlesVisiveis}
        />
      );
    }
    const embed = resolveStreamEmbed(programa.stream_url, !!programa.ao_vivo);
    if (embed) {
      return (
        <div className="relative w-full h-full">
          <iframe
            ref={iframeRef}
            src={embed}
            title={programa.titulo}
            className="w-full h-full border-0 block"
            allow="autoplay; camera; microphone; fullscreen; encrypted-media; picture-in-picture"
            allowFullScreen
          />
          {/* O botão de som fica no canto de CIMA: os ~56 px de baixo são a
              barra de controles do próprio player da Kick (com o botão de
              mudo) e nada nosso pode cobrir essa faixa.
              Depois do primeiro toque bem-sucedido nesta sessão, troca o aviso
              grande por um ícone discreto — cada transmissão nova ainda exige
              um toque de verdade (é o navegador quem exige, não dá pra
              pular), mas não precisa mais do aviso chamativo repetido. */}
          <div className="absolute top-1 right-1 z-10 flex items-center max-w-[70%] min-w-0">
          {hlsUrl && programa.ao_vivo && botaoTrocarPlayer("app")}
          <button
            type="button"
            onClick={handleUnmute}
            className={
              unmutedOnce || hasUnmutedThisSession()
                ? "size-10 shrink-0 flex items-center justify-center text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] active:scale-90 transition"
                : "min-w-0 h-10 px-1 flex items-center active:scale-95 transition"
            }
            aria-label="Ativar som"
          >
            {unmutedOnce ? (
              <Volume2 className="size-[18px] shrink-0" />
            ) : hasUnmutedThisSession() ? (
              <VolumeX className="size-[18px] shrink-0" />
            ) : (
              <span className="min-w-0 h-8 flex items-center gap-1.5 px-3 rounded-full bg-black/45 backdrop-blur-sm text-white text-xs font-semibold">
                <VolumeX className="size-3.5 shrink-0" />
                <span className="truncate">Toque para ativar o som</span>
              </span>
            )}
          </button>
          </div>
        </div>
      );
    }
    const hasKick = !!programa.stream_url && /kick\.com/.test(programa.stream_url);
    const waiting = hasKick && !programa.ao_vivo;
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-center px-4">
        {waiting ? (
          <>
            <div className="size-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
            <span className="text-sm text-foreground font-semibold">Aguardando início da transmissão</span>
            <span className="text-xs text-muted-foreground">O player será ativado quando o canal estiver ao vivo.</span>
          </>
        ) : (
          <span className="text-xs text-muted-foreground">Sem vídeo.</span>
        )}
      </div>
    );
  })();

  // Controles por cima do vídeo, só no canto de CIMA (a faixa de baixo é da
  // barra de controles da Kick — ver o botão de som acima).
  const videoTopo = (
    <>
      {/* Sombra suave no topo, só com os controles à vista (dá contraste aos
          ícones sem círculos escuros por cima do vídeo). */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 h-16 z-[5] bg-gradient-to-b from-black/55 to-transparent transition-opacity duration-300 ${
          controlesVisiveis ? "opacity-100" : "opacity-0"
        }`}
      />
      <div
        className={`absolute top-1 left-1 z-10 flex items-center min-w-0 transition-opacity duration-300 ${
          controlesVisiveis ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        <button onClick={onBack} className="size-10 shrink-0 flex items-center justify-center text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] active:scale-90 transition" aria-label="Voltar" title="Voltar">
          <ArrowLeft className="size-[18px] shrink-0" />
        </button>
        <button onClick={onMinimize} className="size-10 shrink-0 flex items-center justify-center text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] active:scale-90 transition" aria-label="Minimizar (continua tocando)" title="Minimizar — continua tocando">
          <Minimize2 className="size-[18px] shrink-0" />
        </button>
        {programa.ao_vivo && !proximo && (
          <span className="ml-1 flex items-center gap-1 text-white text-[10px] font-bold tracking-wide shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
            <span className="size-1.5 rounded-full bg-red-500 animate-pulse shrink-0" aria-hidden="true" /> AO VIVO
          </span>
        )}
      </div>
      {deitado && (
        <div className="absolute top-1 left-[88px] z-10 min-w-0">
          <BotaoAtualizarPendente sobreVideo />
        </div>
      )}
    </>
  );

  // Faixa fina logo abaixo do vídeo: título (toque = Sobre), quantos estão
  // assistindo e o círculo da participação.
  const espectadores = programa.ao_vivo && !proximo && programa.espectadores > 0 ? programa.espectadores : null;
  const faixa = (
    <div className="flex items-center gap-2 px-2 py-1 shrink-0 min-w-0 border-b border-border/60">
      <button
        type="button"
        onClick={() => setTab("sobre")}
        className="flex-1 min-w-0 px-1 py-0.5 text-left rounded-md hover:bg-muted/50 transition"
        title={programa.titulo}
      >
        <span className="block truncate text-sm font-semibold leading-tight">{programa.titulo}</span>
        <span className="flex items-center gap-1 min-w-0 text-[11px] text-muted-foreground leading-tight">
          <Users className="size-3 shrink-0" />
          <span className="truncate">
            {espectadores != null ? `${espectadores.toLocaleString("pt-BR")} assistindo · Sobre` : "Sobre a transmissão"}
          </span>
        </span>
      </button>
      <BotaoAtualizarPendente />
      {myId && <ParticipacaoCirculo pct={meuPct} onClick={() => setTab("participantes")} />}
    </div>
  );

  const tabBar = (
    <div
      ref={tabBarScroll.ref}
      className="flex items-center gap-1 px-2 h-9 border-b border-border shrink-0 overflow-x-auto cursor-grab active:cursor-grabbing select-none"
    >
      <StickyScrollArrowLeft show={tabBarScroll.canScrollLeft} onClick={() => tabBarScroll.scrollByAmount(-1)} />
      <StickyScrollArrowRight show={tabBarScroll.canScrollRight} onClick={() => tabBarScroll.scrollByAmount(1)} />
      {/* Na tela larga o chat já fica sempre na coluna da direita, então a
          aba "Chat" sai da fileira: as outras abrem à esquerda. Sem nenhuma
          aberta, a esquerda mostra o "Sobre" (nada de área vazia). */}
      {tabs.filter((t) => !largo || t.id !== "chat").map((t) => {
        const Icon = t.icon;
        const active = tab === t.id || (largo && tab === "chat" && t.id === "sobre");
        return (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`relative shrink-0 h-7 px-2.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition active:scale-95 ${
              active
                ? "text-primary-foreground shadow-[0_4px_14px_-4px_var(--primary)]"
                : "text-muted-foreground border border-white/10 bg-white/[0.03] backdrop-blur-md hover:bg-white/[0.06]"
            }`}
          >
            {active && <span className="absolute inset-0 rounded-md bg-gradient-to-br from-primary via-primary to-fuchsia-500/80" aria-hidden="true" />}
            <Icon className="relative z-10 size-3.5 shrink-0" /> <span className="relative z-10 whitespace-nowrap">{t.label}</span>
          </button>
        );
      })}
    </div>
  );

  // Conteúdo das abas que não são o chat (no celular em pé substitui o chat;
  // na tela larga aparece à esquerda, com o chat continuando à direita).
  // Na tela larga, sem aba aberta (tab "chat"), mostra o "Sobre".
  const abaEsquerda: WatchTab = tab === "chat" && largo ? "sobre" : tab;
  const painelAba =
    abaEsquerda === "chat" ? null : (
      <div className="flex-1 min-h-0 flex flex-col">
        {abaEsquerda === "redcarpet" && (
          <RedCarpetPanel programa={programa} highlightPostId={highlightPostId} onHighlightConsumed={() => setHighlightPostId(null)} />
        )}
        {abaEsquerda === "enquetes" && (
          <EnquetesPanel
            programaId={programa.id}
            lista={enquetes.lista}
            carregado={enquetes.carregado}
            isAdmin={isAdmin}
            onMudou={enquetes.recarregar}
            onNova={abrirNovaEnquete}
            destaqueId={destaqueEnquete}
            onDestaqueConsumido={() => setDestaqueEnquete(null)}
          />
        )}
        {abaEsquerda === "participantes" && <ParticipantesPanel rows={presencaRows} loading={presencaCarregando} />}
        {abaEsquerda === "sobre" && <SobrePanel programa={programa} />}
      </div>
    );
  const mostraChat = deitado || largo || tab === "chat";

  // Altura do vídeo no celular em pé: 16:9 da largura + a área do entalhe.
  const alturaVideoMobile = "calc(env(safe-area-inset-top) + 100vw * 9 / 16)";
  const modo = deitado ? "deitado" : largo ? "largo" : "mobile";

  // UMA árvore só para os três modos (só classes/estilos mudam), para o
  // iframe e o chat não serem recriados ao girar o celular.
  //
  // Celular em pé: vídeo e o resto ficam em "position: absolute" (não itens
  // normais de flex) com "top" calculado — de propósito, não é só estética.
  // Como itens comuns de flex, quando o Safari rola pra revelar o campo de
  // digitar acima do teclado, ele rola a COLUNA INTEIRA (arrastando o vídeo
  // pra fora da tela junto). "absolute" tira o vídeo de qualquer fluxo/scroll
  // ancestral — só quem pode rolar é o scroller interno do ChatPanel. E a
  // altura vem de window.visualViewport (área REALMENTE visível, já sem o
  // teclado): ao digitar, encolhe o chat, nunca o vídeo.
  //
  // Tela larga: grade de duas colunas; a parte de baixo vira "display:
  // contents" e os filhos dela entram direto na grade. O vídeo tem altura
  // máxima para a faixa e as abas caberem; o chat ocupa a altura toda da
  // coluna da direita e nunca é empurrado para fora da tela.
  return (
    <div
      className={
        modo === "largo"
          ? "relative h-full min-h-0 overflow-hidden bg-background grid grid-cols-[minmax(0,1fr)_clamp(320px,34%,400px)] grid-rows-[auto_auto_auto_auto_minmax(0,1fr)]"
          : modo === "deitado"
            ? "relative overflow-hidden bg-black flex"
            : "relative overflow-hidden bg-background"
      }
      style={
        modo === "largo"
          ? undefined
          : {
              height: vv ? vv.height : "100%",
              transform: vv?.offsetTop ? `translateY(${vv.offsetTop}px)` : undefined,
              // Celular deitado: controles e coluna do chat fora do entalhe.
              ...(modo === "deitado"
                ? { paddingLeft: "env(safe-area-inset-left)", paddingRight: "env(safe-area-inset-right)" }
                : {}),
            }
      }
    >
      <div
        className={
          modo === "largo"
            ? "col-start-1 row-start-1 w-full bg-black"
            : modo === "deitado"
              ? "relative flex-1 min-w-0 h-full bg-black"
              : "absolute top-0 inset-x-0 z-20 bg-black"
        }
        style={modo === "mobile" ? { paddingTop: "env(safe-area-inset-top)" } : undefined}
      >
        <div
          className={modo === "deitado" ? "relative w-full h-full" : "relative w-full mx-auto"}
          style={
            modo === "deitado"
              ? undefined
              : modo === "largo"
                ? { aspectRatio: "16 / 9", maxHeight: "calc(100dvh - 200px)" }
                : { aspectRatio: "16 / 9" }
          }
        >
          <div
            className="absolute inset-0"
            onPointerDown={mostrarControles}
            onFocusCapture={mostrarControles}
            onPointerMove={(e) => {
              if (e.pointerType === "mouse") mostrarControles();
            }}
          >
            {player}
            {videoTopo}
          </div>
        </div>
      </div>
      <div
        className={
          modo === "mobile" ? "absolute inset-x-0 bottom-0 flex flex-col" : "contents"
        }
        style={modo === "mobile" ? { top: alturaVideoMobile } : undefined}
      >
        {modo !== "deitado" && <div className={modo === "largo" ? "col-start-1 row-start-2 min-w-0" : "min-w-0"}>{faixa}</div>}
        {modo !== "deitado" && isAdmin && (
          <div className={modo === "largo" ? "col-start-1 row-start-3 min-w-0" : "min-w-0"}>
            <AdminEventoBar programaId={programa.id} />
          </div>
        )}
        {modo !== "deitado" && <div className={modo === "largo" ? "col-start-1 row-start-4 min-w-0" : "min-w-0"}>{tabBar}</div>}
        {modo !== "deitado" && painelAba && (
          <div className={modo === "largo" ? "col-start-1 row-start-5 min-h-0 min-w-0 flex flex-col overflow-hidden" : "flex-1 min-h-0 flex flex-col"}>
            {painelAba}
          </div>
        )}
        {mostraChat && (
          <div
            className={
              modo === "largo"
                ? "col-start-2 row-start-1 row-span-5 min-h-0 min-w-0 flex flex-col border-l border-border bg-card/30"
                : modo === "deitado"
                  ? "dark w-[38%] shrink-0 h-full min-h-0 flex flex-col bg-black/55 text-foreground border-l border-white/10"
                  : "flex-1 min-h-0 flex flex-col"
            }
          >
            <ChatPanel
              programaId={programa.id}
              onOpenRedCarpetPost={openRedCarpetPost}
              enquetes={enquetes}
              isAdmin={isAdmin}
              onAbrirEnquete={abrirEnquete}
              onNovaEnquete={isAdmin ? abrirNovaEnquete : undefined}
              onFaixaEnqueteExpandida={setFaixaEnqExpandida}
            />
          </div>
        )}
      </div>
      {novaEnqueteAberta && isAdmin && (
        <NovaEnqueteSheet
          programaId={programa.id}
          onClose={() => setNovaEnqueteAberta(false)}
          onPublicada={() => void enquetes.recarregar()}
        />
      )}
    </div>
  );
}

// ---------- Chat (realtime via Lovable Cloud) ----------
// Linha de mensagem do chat: compacta, com gesto de arrastar (responder) e
// toque longo (menu). Fica compacta para todos; as próprias ganham fundo sutil.
function LinhaMensagem({ id, className, onResponder, onMenu, children }: {
  id: string;
  className?: string;
  onResponder: () => void;
  onMenu: (pos: { x: number; y: number }) => void;
  children: React.ReactNode;
}) {
  const g = useArrastarParaResponder(onResponder, onMenu);
  return (
    <div
      id={id}
      {...g.handlers}
      style={g.style}
      className={`group flex items-start gap-2 rounded-lg px-1.5 py-1 -mx-1 ${className ?? ""}`}
    >
      <div
        className="flex items-start gap-2 flex-1 min-w-0"
        style={{ transform: g.deslocamento ? `translateX(${g.deslocamento}px)` : undefined, transition: g.ativo ? "none" : "transform 150ms ease-out" }}
      >
        {children}
      </div>
    </div>
  );
}

// Ações de uma linha do chat. O ChatPanel passa SEMPRE o mesmo objeto (ver
// `acoesMensagem`), que chama a versão mais recente de cada função — assim a
// linha (memo) só renderiza de novo quando a própria mensagem muda, e não a
// cada mensagem nova que chega (antes, as ~150 linhas rodavam a cada uma).
type AcoesMensagem = {
  responder: (m: ChatMessage) => void;
  menu: (m: ChatMessage, pos: { x: number; y: number }) => void;
  irPara: (id: string) => void;
  abrirRedCarpet: (postId: string, nomePrograma?: string) => void;
  abrirEnquete: (id: string) => void;
};

const MensagemChat = memo(function MensagemChat({ m, own, enq, acoes }: {
  m: ChatMessage;
  own: boolean;
  /** Aviso de enquete (ENQ::/ENQRES::) já validado pelo ChatPanel. */
  enq?: EnqueteTV;
  acoes: AcoesMensagem;
}) {
  // Aviso de chegada no Red Carpet — pill centralizada e clicável
  // que leva direto ao look publicado, em vez de bolha de chat comum.
  if (m.text.startsWith(RC_ARRIVAL_PREFIX)) {
    const partes = m.text.slice(RC_ARRIVAL_PREFIX.length).split("::");
    const [postId, nomeArtista, nomePrograma] = [partes[0] || "", partes[1] || m.user, partes[2] || ""];
    return (
      <div className="flex justify-center py-1">
        <button
          type="button"
          onClick={() => acoes.abrirRedCarpet(postId, nomePrograma)}
          className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-fuchsia-500/10 border border-fuchsia-500/30 text-[11px] font-semibold text-fuchsia-300 hover:bg-fuchsia-500/20 active:scale-95 transition"
        >
          <Sparkles className="size-3" />
          <span className="text-foreground">{nomeArtista}</span> chegou ao{nomePrograma ? ` ${nomePrograma}` : " Programa"}
        </button>
      </div>
    );
  }
  // Avisos de enquete: uma linha só, toque abre a aba Enquetes com
  // ela em destaque. Enquete fora da lista (id desconhecido) some.
  // (ChatPanel já filtrou: só do bot "empire-tv" e enquete conhecida.)
  if (enq) {
    const fechou = m.text.startsWith(ENQRES_PREFIX);
    return (
      <div className="flex justify-center py-1 min-w-0">
        <button
          type="button"
          onClick={() => acoes.abrirEnquete(enq.id)}
          className={`max-w-[calc(100%-1rem)] min-w-0 flex items-center px-3 py-1.5 rounded-full border text-[11.5px] font-semibold active:scale-95 transition ${
            fechou
              ? "bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20"
              : "bg-primary/10 border-primary/30 text-primary hover:bg-primary/20"
          }`}
        >
          <span className="block min-w-0 truncate">
            {fechou ? (
              enq.aberta ? (
                <>🏁 Enquete encerrada · Ver resultado</>
              ) : (
                <>🏁 Enquete encerrada: <b className="text-foreground">{textoVencedor(enq)}</b> · Ver resultado</>
              )
            ) : (
              <>📊 Enquete aberta: <b className="text-foreground">{enq.pergunta}</b> · Votar</>
            )}
          </span>
        </button>
      </div>
    );
  }
  const ehMidia = m.text.startsWith(GIF_PREFIX) || m.text.startsWith(VIDEO_GIF_PREFIX);
  return (
    <LinhaMensagem
      id={`tvmsg-${m.id}`}
      className={`${own ? "bg-primary/5" : ""} ${m.pending ? "opacity-50" : ""}`}
      onResponder={() => acoes.responder(m)}
      onMenu={(pos) => acoes.menu(m, pos)}
    >
      <div className="size-6 rounded-full overflow-hidden shrink-0 bg-muted grid place-items-center mt-0.5">
        {m.userPhoto ? (
          <SmartImg
            src={m.userPhoto}
            alt=""
            className="w-full h-full object-cover"
            fallback={<span className={`text-[9px] font-black ${m.color}`}>{m.user.slice(0, 1).toUpperCase()}</span>}
          />
        ) : (
          <span className={`text-[9px] font-black ${m.color}`}>{m.user.slice(0, 1).toUpperCase()}</span>
        )}
      </div>

      <div className="flex-1 min-w-0 leading-snug break-words">
        {m.reply_to && (
          <button
            type="button"
            onClick={() => acoes.irPara(m.reply_to!.id)}
            className="block w-full min-w-0 text-left mb-0.5 pl-2 py-0.5 border-l-2 border-primary/60 text-[11px] rounded-r bg-black/10 hover:bg-black/20 transition-colors truncate"
          >
            <span className="font-semibold text-primary/80">{m.reply_to.user}</span>
            <span className="text-muted-foreground">: {m.reply_to.text.startsWith(GIF_PREFIX) || m.reply_to.text.startsWith(VIDEO_GIF_PREFIX) ? "GIF/figurinha" : m.reply_to.text}</span>
          </button>
        )}
        {ehMidia ? (
          <>
            <span className={`block text-[13px] font-bold ${m.color}`}>{m.user}</span>
            <div className="rounded-2xl overflow-hidden bg-muted/40 min-h-[96px] min-w-[96px] max-w-[180px] mt-0.5">
              {m.text.startsWith(VIDEO_GIF_PREFIX) ? (
                <LazyGifVideo src={m.text.slice(VIDEO_GIF_PREFIX.length)} />
              ) : (
                <img
                  src={m.text.slice(GIF_PREFIX.length)}
                  alt="GIF"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-auto block"
                />
              )}
            </div>
          </>
        ) : (
          <span className="text-[13px]">
            <span className={`font-bold ${m.color}`}>{m.user}</span>{" "}
            <span className="text-foreground">{renderFormattedText(m.text)}</span>
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={() => acoes.responder(m)}
        className="hidden lg:grid size-6 place-items-center rounded-full opacity-0 group-hover:opacity-100 focus:opacity-100 text-muted-foreground hover:text-primary transition shrink-0"
        aria-label="Responder"
      >
        <Reply className="inline size-3.5" />
      </button>
    </LinhaMensagem>
  );
});

function ChatPanel({
  programaId,
  onOpenRedCarpetPost,
  enquetes,
  isAdmin,
  onAbrirEnquete,
  onNovaEnquete,
  onFaixaEnqueteExpandida,
}: {
  programaId: string;
  onOpenRedCarpetPost: (postId: string, nomePrograma?: string) => void;
  enquetes: EnquetesTV;
  isAdmin: boolean;
  onAbrirEnquete: (id: string) => void;
  onNovaEnquete?: () => void;
  onFaixaEnqueteExpandida: (expandida: boolean) => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [sending, setSending] = useState(false);
  const [gifPickerOpen, setGifPickerOpen] = useState(false);
  const [gifPickerTab, setGifPickerTab] = useState<"usados" | "recentes">("usados");
  const [gifs, setGifs] = useState<Array<{ id: string; name: string; url: string; isVideo?: boolean; usos?: number }> | null>(null);
  const [uploadingGif, setUploadingGif] = useState(false);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const gifFileRef = useRef<HTMLInputElement>(null);
  // Identidade vem só do login próprio (aba Usuários) — sem Telegram.
  const login = getStoredLogin();
  const displayName = login?.nome || "Anônimo";
  const myId = login?.id;
  const myPhoto = login?.fotoPerfil || "";

  // "Carregar mensagens mais antigas" — explícito (botão), não infinito
  // automático, justamente pra pessoa saber que aquele clique dispara um
  // carregamento. Não sofre o teto MAX_LIVE_MESSAGES (esse só poda o
  // crescimento orgânico do lado ao vivo); aqui é a pessoa pedindo histórico
  // de propósito.
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMoreHistory, setHasMoreHistory] = useState(true);
  // Falha ao buscar as anteriores: o botão do topo vira "Tentar de novo" e o
  // carregamento automático ao rolar para de insistir até a pessoa tocar.
  const [erroAnteriores, setErroAnteriores] = useState(false);
  const OLDER_PAGE_SIZE = 60;
  const justLoadedOlderRef = useRef(false);
  const loadingOlderRef = useRef(false);

  // Rolagem do chat: quem está lendo mensagens antigas não é puxado pro fim.
  // `noFimRef` é medido no onScroll (e de novo logo antes de aplicar uma
  // mensagem nova), SEMPRE antes do DOM crescer. `rolarAoFimRef` é o recado
  // pro efeito de auto-scroll: só rola quando alguém marcou isso.
  const [novas, setNovas] = useState(0);
  const noFimRef = useRef(true);
  const rolarAoFimRef = useRef(false);
  const primeiraCargaRef = useRef(true);
  const messagesRef = useRef<ChatMessage[]>([]);
  messagesRef.current = messages;
  const restaurarAlturaRef = useRef<number | null>(null);
  const listaRef = useRef<HTMLDivElement>(null);
  // Identidade lida via ref no handler realtime (nunca fica velha).
  const idRef = useRef({ myId, displayName });
  idRef.current = { myId, displayName };
  // Aviso de enquete (ENQ::/ENQRES::) chegando ao vivo: busca a lista de novo.
  const recarregarEnquetesRef = useRef(enquetes.recarregar);
  recarregarEnquetesRef.current = enquetes.recarregar;
  const enquetePorId = useMemo(() => new Map(enquetes.lista.map((e) => [e.id, e])), [enquetes.lista]);
  const enqueteAberta = enquetes.lista.find((e) => e.aberta) ?? null;

  // Histórico inicial + subscrição realtime — celular em segundo plano
  // (troca de app, tela apagada) costuma derrubar o websocket em silêncio,
  // sem disparar nenhum evento de erro; o app só reconectava se a pessoa
  // saísse e voltasse pro chat (remontando o componente do zero). Agora,
  // sempre que a aba volta a ficar visível, refaz a busca do histórico
  // (pra recuperar o que passou enquanto a conexão estava morta) e recria
  // a subscrição — sem precisar sair de lugar nenhum.
  useEffect(() => {
    let alive = true;
    let channel: any = null;
    primeiraCargaRef.current = true;
    noFimRef.current = true;
    setNovas(0);

    const fetchHistory = async () => {
      const { supabase } = await import("@/integrations/supabase/client");
      // `order(ascending: true).limit(300)` pegava sempre as 300 mensagens
      // MAIS ANTIGAS do programa — depois que um show ao vivo passava desse
      // total, toda mensagem nova sumia de quem recarregava/voltava pro chat
      // (fetchHistory roda de novo a cada visibilitychange). Busca as mais
      // RECENTES (ordem decrescente) e desfaz a ordem só na exibição.
      //
      // Baixado de 300 pra CHAT_HISTORY_LIMIT: em sala cheia com muitos GIFs
      // em vídeo, 300 mensagens montadas de uma vez no DOM (cada GIF-vídeo
      // virando um <video> decodificando) era o principal motivo de celular
      // esquentar/app fechar sozinho — ver bug reportado de "alto fluxo +
      // GIF sobrecarrega". Some isso à janela de vídeos pausados fora de
      // tela (mais abaixo) e ao teto de mensagens vivas (MAX_LIVE_MESSAGES).
      const { data } = await supabase
        .from("tv_chat_messages")
        .select("id,user_name,user_id,user_photo,text,reply_to,created_at")
        .eq("programa_id", CHAVE_CHAT_SALA)
        .order("created_at", { ascending: false })
        .limit(CHAT_HISTORY_LIMIT);
      if (!alive || !data) return;
      setHasMoreHistory(data.length === CHAT_HISTORY_LIMIT);
      // Carregar a sala sempre leva ao fim; recarga em segundo plano (aba
      // voltou a ficar visível) só rola se a pessoa já estava no fim.
      const elH = scrollerRef.current;
      if (primeiraCargaRef.current || noFimRef.current || (elH && estaNoFim(elH))) {
        rolarAoFimRef.current = true;
        setNovas(0);
      }
      primeiraCargaRef.current = false;
      setMessages(
        data
          .slice()
          .reverse()
          .map((r: any) => ({
            id: r.id,
            user: r.user_name,
            userId: r.user_id || undefined,
            userPhoto: r.user_photo || undefined,
            text: r.text,
            ts: new Date(r.created_at).getTime(),
            color: colorFor(r.user_name),
            reply_to: r.reply_to || undefined,
          }))
      );
    };

    const openChannel = async () => {
      const { supabase } = await import("@/integrations/supabase/client");
      if (channel) {
        supabase.removeChannel(channel);
        channel = null;
      }
      if (!alive) return;
      channel = supabase
        .channel(`tv_chat_${CHAVE_CHAT_SALA}_${Date.now()}`)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "tv_chat_messages", filter: `programa_id=eq.${CHAVE_CHAT_SALA}` },
          (payload: any) => {
            const r = payload.new;
            if (
              r?.user_id === "empire-tv" &&
              typeof r?.text === "string" &&
              (r.text.startsWith(ENQ_PREFIX) || r.text.startsWith(ENQRES_PREFIX))
            ) {
              void recarregarEnquetesRef.current();
            }
            // Decide ANTES de o DOM crescer com a mensagem nova.
            if (!messagesRef.current.some((m) => m.id === r.id)) {
              // Intenção do usuário (ref), não distância ao vivo: mídia que
              // cresce depois de carregar não deve fazer quem acompanha ao
              // vivo parecer "lendo".
              const noFim = noFimRef.current;
              const { myId: mid, displayName: dn } = idRef.current;
              const minha = mid ? r.user_id === mid : r.user_name === dn;
              const d = decidirAoChegar(noFim, minha, 0);
              if (d.rolar) {
                rolarAoFimRef.current = true;
                setNovas(0);
              } else {
                setNovas((n) => decidirAoChegar(false, false, n).novas);
              }
            }
            setMessages((prev) => {
              if (prev.some((m) => m.id === r.id)) return prev;
              const next = [
                ...prev,
                {
                  id: r.id,
                  user: r.user_name,
                  userId: r.user_id || undefined,
                  userPhoto: r.user_photo || undefined,
                  text: r.text,
                  ts: new Date(r.created_at).getTime(),
                  color: colorFor(r.user_name),
                  reply_to: r.reply_to || undefined,
                },
              ];
              // Poda só acontece com a pessoa no fim (ver efeito `podar`).
              // Numa transmissão longa e movimentada, essa lista cresceria pra
              // sempre (nunca era podada) — cada mensagem nova virando mais um
              // nó no DOM (e, se for GIF-vídeo, mais um <video> decodificando)
              // até travar o app. Mantém só a janela mais recente.
              return noFimRef.current && next.length > MAX_LIVE_MESSAGES ? next.slice(next.length - MAX_LIVE_MESSAGES) : next;
            });
          }
        )
        .subscribe();
    };

    setMessages([]);
    fetchHistory();
    openChannel();

    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      fetchHistory();
      openChannel();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", onVisible);
      (async () => {
        if (!channel) return;
        const { supabase } = await import("@/integrations/supabase/client");
        supabase.removeChannel(channel);
      })();
    };
    // Chave fixa do chat (sala fixa): o programa mudar não refaz a busca nem
    // a subscrição — as mensagens continuam na tela.
  }, []);

  const loadOlderMessages = async () => {
    if (loadingOlder || loadingOlderRef.current || !hasMoreHistory || messages.length === 0) return;
    loadingOlderRef.current = true;
    setLoadingOlder(true);
    setErroAnteriores(false);
    try {
      const oldestIso = new Date(messages[0].ts).toISOString();
      const { supabase } = await import("@/integrations/supabase/client");
      const { data, error } = await supabase
        .from("tv_chat_messages")
        .select("id,user_name,user_id,user_photo,text,reply_to,created_at")
        .eq("programa_id", CHAVE_CHAT_SALA)
        .lt("created_at", oldestIso)
        .order("created_at", { ascending: false })
        .limit(OLDER_PAGE_SIZE);
      if (error) throw error;

      const mais = (data || []).map((r: any) => ({
        id: r.id,
        user: r.user_name,
        userId: r.user_id || undefined,
        userPhoto: r.user_photo || undefined,
        text: r.text,
        ts: new Date(r.created_at).getTime(),
        color: colorFor(r.user_name),
        reply_to: r.reply_to || undefined,
      }));
      setHasMoreHistory(mais.length === OLDER_PAGE_SIZE);
      if (mais.length > 0) {
        justLoadedOlderRef.current = true;
        restaurarAlturaRef.current = scrollerRef.current?.scrollHeight ?? null;
        setMessages((prev) => {
          const existentes = new Set(prev.map((m) => m.id));
          return [...mais.reverse().filter((m) => !existentes.has(m.id)), ...prev];
        });
      }
    } catch {
      setErroAnteriores(true);
    } finally {
      loadingOlderRef.current = false;
      setLoadingOlder(false);
    }
  };

  // auto-scroll — pulado quando a mudança em `messages` veio de mensagens
  // antigas (loadOlderMessages cuida da própria posição de scroll, e antigas
  // nunca contam como "novas"). Fora isso, só rola quando quem aplicou a
  // mudança marcou `rolarAoFimRef` (estava no fim, mensagem própria, carga
  // inicial) — quem está lendo mais acima não é puxado.
  useEffect(() => {
    if (justLoadedOlderRef.current) {
      justLoadedOlderRef.current = false;
      return;
    }
    if (!rolarAoFimRef.current) return;
    rolarAoFimRef.current = false;
    const el = scrollerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
      noFimRef.current = true;
    }
  }, [messages]);

  // Mantém a posição de leitura ao prepender antigas: ajusta no commit
  // (antes da pintura), sem depender de timing de requestAnimationFrame.
  useLayoutEffect(() => {
    const antes = restaurarAlturaRef.current;
    if (antes === null) return;
    restaurarAlturaRef.current = null;
    const el = scrollerRef.current;
    if (el) el.scrollTop = el.scrollHeight - antes;
  }, [messages]);

  // Poda de memória só com a pessoa no fim (nunca tira conteúdo de quem lê).
  // As que saem da memória continuam no servidor: volta a haver "anteriores"
  // (botão do topo / rolar ao topo trazem de volta).
  const podar = () => {
    if (messagesRef.current.length <= MAX_LIVE_MESSAGES) return;
    setHasMoreHistory(true);
    setMessages((prev) => (prev.length > MAX_LIVE_MESSAGES ? prev.slice(prev.length - MAX_LIVE_MESSAGES) : prev));
  };
  useEffect(() => {
    if (noFimRef.current && messages.length > MAX_LIVE_MESSAGES && !loadingOlderRef.current) podar();
  }, [messages]);

  // Mídia (GIF/vídeo) cresce depois de carregar, sem evento de scroll: se a
  // pessoa estava no fim, reancora no fim.
  useEffect(() => {
    const lista = listaRef.current;
    const el = scrollerRef.current;
    if (!lista || !el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (noFimRef.current) el.scrollTop = el.scrollHeight;
    });
    ro.observe(lista);
    // A faixa da enquete (fora da lista) expandindo/recolhendo muda a altura
    // do próprio scroller: quem estava no fim continua no fim.
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const onScrollChat = () => {
    const el = scrollerRef.current;
    if (!el) return;
    const noFim = estaNoFim(el);
    noFimRef.current = noFim;
    if (noFim) {
      setNovas((n) => (n === 0 ? n : 0));
      if (messagesRef.current.length > MAX_LIVE_MESSAGES && !loadingOlderRef.current) podar();
    }
    if (pertoDoTopo(el.scrollTop) && hasMoreHistory && !loadingOlder && !erroAnteriores) loadOlderMessages();
  };

  const irParaFim = () => {
    const el = scrollerRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    setNovas(0);
  };

  const startReply = (m: ChatMessage) => {
    setReplyTo(m);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  // Menu da mensagem (toque longo / botão direito): Responder e Copiar texto.
  // Entra no histórico: voltar fecha só o menu (regra "voltar = tela anterior").
  const [menuMsg, setMenuMsg] = useState<{ m: ChatMessage; x: number; y: number } | null>(null);
  // Com o menu já aberto, um 2º disparo (ex.: timer + contextmenu nativo) é ignorado.
  const abrirMenu = (m: ChatMessage, pos: { x: number; y: number }) =>
    setMenuMsg((atual) => atual ?? { m, ...pos });
  const menuAberto = !!menuMsg;
  useEffect(() => {
    if (!menuAberto) return;
    window.history.pushState({ tvChatMenu: true }, "");
    const onPop = () => {
      if (!window.history.state?.tvChatMenu) setMenuMsg(null);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [menuAberto]);
  const fecharMenu = () => {
    if (window.history.state?.tvChatMenu) window.history.back();
    else setMenuMsg(null);
  };
  const copiarMensagem = async (m: ChatMessage) => {
    const texto = m.text.startsWith(GIF_PREFIX) || m.text.startsWith(VIDEO_GIF_PREFIX) ? m.text.replace(/^[A-Z_]+::/, "") : m.text;
    try {
      await navigator.clipboard.writeText(texto);
      toast.success("Texto copiado");
    } catch {
      toast.error("Não foi possível copiar");
    }
  };

  const sendRaw = async (rawText: string) => {
    const payload = {
      programa_id: CHAVE_CHAT_SALA,
      user_name: displayName.slice(0, 60),
      user_id: myId || null,
      user_photo: myPhoto || null,
      text: rawText.slice(0, 500),
      reply_to: replyTo ? { id: replyTo.id, user: replyTo.user, text: replyTo.text.slice(0, 80) } : null,
    };
    setReplyTo(null);

    // Mostra a mensagem na hora (otimista), sem esperar o round-trip do
    // realtime — antes disso, se o canal tivesse caído em silêncio (ex:
    // celular em segundo plano durante o show), o remetente nunca via a
    // própria mensagem aparecer, achava que não tinha ido e digitava tudo
    // de novo (causa raiz do "mensagem sumiu"/"travou" relatado ontem).
    const tempId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    rolarAoFimRef.current = true; // mensagem própria sempre leva ao fim
    setNovas(0);
    setMessages((prev) => [
      ...prev,
      {
        id: tempId,
        user: payload.user_name,
        userId: payload.user_id || undefined,
        userPhoto: payload.user_photo || undefined,
        text: payload.text,
        ts: Date.now(),
        color: colorFor(payload.user_name),
        reply_to: payload.reply_to || undefined,
        pending: true,
      },
    ]);

    const { supabase } = await import("@/integrations/supabase/client");
    const { data, error } = await supabase
      .from("tv_chat_messages")
      .insert(payload)
      .select("id,created_at")
      .single();

    if (error || !data) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      throw error || new Error("Falha ao enviar mensagem.");
    }

    // Troca o id temporário pelo definitivo assim que o servidor confirma —
    // se o evento realtime da própria mensagem já tiver chegado antes (com
    // o id real), só descarta a bolha otimista em vez de duplicar.
    setMessages((prev) => {
      const jaChegouPeloRealtime = prev.some((m) => m.id === data.id && m.id !== tempId);
      if (jaChegouPeloRealtime) return prev.filter((m) => m.id !== tempId);
      return prev.map((m) =>
        m.id === tempId ? { ...m, id: data.id, ts: new Date(data.created_at).getTime(), pending: false } : m,
      );
    });
  };

  const send = async () => {
    const t = text.trim();
    if (!t || sending) return;
    setSending(true);
    setText("");
    try {
      await sendRaw(t);
    } catch {
      // restaura texto se falhar
      setText(t);
    } finally {
      setSending(false);
    }
  };

  const openGifPicker = async () => {
    setGifPickerOpen(true);
    if (gifs !== null) return;
    try {
      const res = await fetch("/api/empire-tv/gifs");
      const json = await res.json().catch(() => null);
      setGifs(Array.isArray(json?.data) ? json.data : []);
    } catch {
      setGifs([]);
    }
  };

  const sendGif = async (url: string, isVideo?: boolean, fileId?: string) => {
    setGifPickerOpen(false);
    setSending(true);
    try {
      await sendRaw(`${isVideo ? VIDEO_GIF_PREFIX : GIF_PREFIX}${url}`);
      // Conta uso de verdade (não só quando o seletor é aberto) — base do
      // ranking "Mais usados". Fire-and-forget: nunca atrasa nem bloqueia o
      // envio da mensagem por causa da contagem.
      const id = fileId || url.match(/[?&]id=([\w-]+)/)?.[1];
      if (id) {
        // Atualiza o contador local na hora (otimista) — sem isso, a lista
        // já carregada na memória (gifs !== null evita reconsultar a API
        // toda vez que o seletor reabre) nunca refletia o novo uso, e dois
        // envios seguidos do mesmo GIF não mudavam a ordem em "Mais usados"
        // até a aba ser fechada/reaberta de verdade (confirmado ao vivo).
        setGifs((prev) =>
          prev ? prev.map((g) => (g.id === id ? { ...g, usos: (g.usos || 0) + 1 } : g)) : prev,
        );
        fetch("/api/empire-tv/gifs/usar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fileId: id }),
        }).catch(() => {});
      }
    } finally {
      setSending(false);
    }
  };

  const uploadGif = async (file: File) => {
    if (uploadingGif) return;
    setUploadingGif(true);
    try {
      const isVideo = file.type.startsWith("video/");
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const res = await fetch("/api/gestao/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type || "image/gif",
          base64Data,
          folderType: "tvChatGifs",
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false) {
        console.error("[uploadGif] Falha no upload:", json?.error || res.status);
        return;
      }
      const driveUrl = json?.data?.fileUrl;
      const match = typeof driveUrl === "string" ? driveUrl.match(/\/d\/([\w-]+)/) : null;
      // Proxy autenticado (não o link direto do Drive, que não é hotlinkável
      // e faz o GIF aparecer como link quebrado pra alguns jogadores).
      const thumbUrl = match ? `/api/media/image?id=${match[1]}` : driveUrl;
      if (thumbUrl) {
        setGifs((prev) => [
          { id: match?.[1] || String(Date.now()), name: file.name, url: thumbUrl, isVideo },
          ...(prev || []),
        ]);
        await sendGif(thumbUrl, isVideo);
      }
    } catch (err) {
      console.error("[uploadGif] Erro:", err);
    } finally {
      setUploadingGif(false);
    }
  };

  // Envolve o texto selecionado no campo com o marcador de formatação
  // (*negrito* / _itálico_) — se nada estiver selecionado, insere o par de
  // marcadores no cursor pra o jogador digitar entre eles.
  const wrapSelection = (marker: string) => {
    const el = inputRef.current;
    if (!el) return;
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const before = text.slice(0, start);
    const middle = text.slice(start, end);
    const after = text.slice(end);
    const next = `${before}${marker}${middle}${marker}${after}`;
    setText(next);
    setTimeout(() => {
      el.focus();
      const cursor = middle ? start + marker.length + middle.length + marker.length : start + marker.length;
      el.setSelectionRange(cursor, cursor);
    }, 0);
  };

  const scrollToMsg = (id: string) => {
    const el = document.getElementById(`tvmsg-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("ring-1", "ring-primary");
      setTimeout(() => el.classList.remove("ring-1", "ring-primary"), 1200);
    }
  };

  const acoesAtuais = useRef<AcoesMensagem | null>(null);
  acoesAtuais.current = {
    responder: startReply,
    menu: abrirMenu,
    irPara: scrollToMsg,
    abrirRedCarpet: onOpenRedCarpetPost,
    abrirEnquete: onAbrirEnquete,
  };
  const acoesMensagem = useMemo<AcoesMensagem>(
    () => ({
      responder: (m) => acoesAtuais.current!.responder(m),
      menu: (m, pos) => acoesAtuais.current!.menu(m, pos),
      irPara: (id) => acoesAtuais.current!.irPara(id),
      abrirRedCarpet: (postId, nomePrograma) => acoesAtuais.current!.abrirRedCarpet(postId, nomePrograma),
      abrirEnquete: (id) => acoesAtuais.current!.abrirEnquete(id),
    }),
    [],
  );

  return (
    <>
      {enqueteAberta && (
        <EnqueteFaixa
          enquete={enqueteAberta}
          programaId={programaId}
          isAdmin={isAdmin}
          onMudou={enquetes.recarregar}
          onExpandidaChange={onFaixaEnqueteExpandida}
        />
      )}
    {/* Tudo (mensagens + campo de digitar) vive dentro do MESMO container
        rolável. Isso é o que faz o teclado do celular se comportar direito:
        o navegador só consegue rolar internamente pra revelar o campo em
        vez de arrastar a tela inteira (e o vídeo) quando o campo focado
        fica fora de qualquer ancestral rolável. */}
    <div ref={scrollerRef} onScroll={onScrollChat} className="flex-1 overflow-y-auto min-h-0 flex flex-col">
      <div ref={listaRef} className="flex-1 px-3 py-3 space-y-2 text-sm">
        {messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-muted-foreground text-xs text-center px-6">
            Seja o primeiro a comentar.
          </div>
        ) : (
          <>
            {loadingOlder ? (
              <div className="flex justify-center pb-1 text-[11px] text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin" />
              </div>
            ) : hasMoreHistory ? (
              // Além do carregamento automático ao rolar: pra quem prefere
              // tocar, sala com poucas mensagens (sem rolagem) e quando a
              // busca falhou.
              <div className="flex justify-center pb-1 min-w-0">
                <button
                  type="button"
                  onClick={() => loadOlderMessages()}
                  className="min-h-[40px] px-3 max-w-full min-w-0 rounded-full text-[12px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted/50 active:scale-95 transition"
                >
                  <span className="block truncate">
                    {erroAnteriores ? "Tentar de novo" : "↑ Ver mensagens anteriores"}
                  </span>
                </button>
              </div>
            ) : null}
            {messages.map((m) => {
              // Avisos de enquete: só os do bot "empire-tv" e de enquete
              // conhecida aparecem (o mesmo texto de outra pessoa some).
              if (m.text.startsWith(ENQ_PREFIX) || m.text.startsWith(ENQRES_PREFIX)) {
                if (m.userId !== "empire-tv") return null;
                const fechou = m.text.startsWith(ENQRES_PREFIX);
                const enq = enquetePorId.get(m.text.slice(fechou ? ENQRES_PREFIX.length : ENQ_PREFIX.length).trim());
                if (!enq) return null;
                return <MensagemChat key={m.id} m={m} own={false} enq={enq} acoes={acoesMensagem} />;
              }
              const own = myId ? m.userId === myId : m.user === displayName;
              return <MensagemChat key={m.id} m={m} own={own} acoes={acoesMensagem} />;
            })}
          </>
        )}
      </div>

      {menuMsg && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[200]" onClick={fecharMenu} onContextMenu={(e) => { e.preventDefault(); fecharMenu(); }}>
          <div
            role="menu"
            className="absolute w-44 rounded-xl border border-border bg-popover text-popover-foreground shadow-xl overflow-hidden"
            style={{
              left: Math.max(8, Math.min(menuMsg.x - 88, window.innerWidth - 184)),
              top: Math.max(8, Math.min(menuMsg.y - 8, window.innerHeight - 100)),
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              role="menuitem"
              className="w-full min-w-0 flex items-center gap-2 px-3 py-2.5 text-sm text-left active:bg-muted hover:bg-muted"
              onClick={() => { const m = menuMsg.m; fecharMenu(); startReply(m); }}
            >
              <Reply className="size-4 shrink-0" />
              <span className="truncate">Responder</span>
            </button>
            <button
              type="button"
              role="menuitem"
              className="w-full min-w-0 flex items-center gap-2 px-3 py-2.5 text-sm text-left active:bg-muted hover:bg-muted"
              onClick={() => { const m = menuMsg.m; fecharMenu(); void copiarMensagem(m); }}
            >
              <Copy className="size-4 shrink-0" />
              <span className="truncate">Copiar texto</span>
            </button>
          </div>
        </div>,
        document.body,
      )}

      {/* Grudado no fundo do MESMO scroller das mensagens (não fora dele) —
          é isso que dá ao Safari um ancestral rolável válido pra revelar o
          campo sem precisar deslizar a página/vídeo inteiros. */}
      <div className="sticky bottom-0 bg-background">
      {novas > 0 && (
        <button
          type="button"
          onClick={irParaFim}
          className="absolute bottom-full right-3 mb-2 min-h-[40px] px-3 max-w-[calc(100%-1.5rem)] rounded-full bg-primary text-primary-foreground text-xs font-bold shadow-lg active:scale-95 transition"
        >
          <span className="block truncate">↓ {novas} {novas === 1 ? "nova" : "novas"}</span>
        </button>
      )}
      {replyTo && (
        <div className="flex items-start gap-2 px-3 py-1.5 border-t border-border bg-muted/40 text-[11px]">
          <Reply className="size-3 mt-0.5 text-primary shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="text-muted-foreground">Respondendo a <span className={`font-semibold ${colorFor(replyTo.user)}`}>{replyTo.user}</span></div>
            <div className="truncate text-foreground/80">{replyTo.text.startsWith(GIF_PREFIX) || replyTo.text.startsWith(VIDEO_GIF_PREFIX) ? "GIF/figurinha" : replyTo.text}</div>
          </div>
          <button type="button" onClick={() => setReplyTo(null)} className="shrink-0 hover:text-foreground text-muted-foreground" aria-label="Cancelar resposta">
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {gifPickerOpen && (
        <div className="border-t border-border bg-background/95 p-2 max-h-52 overflow-y-auto">
          <div className="flex items-center justify-between px-1 pb-2">
            <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
              GIFs e stickers — de todo mundo
            </span>
            <button type="button" onClick={() => setGifPickerOpen(false)} className="text-muted-foreground hover:text-foreground" aria-label="Fechar">
              <X className="size-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-1 px-1 pb-2">
            <button
              type="button"
              onClick={() => setGifPickerTab("usados")}
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide transition ${
                gifPickerTab === "usados" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
              }`}
            >
              Mais usados
            </button>
            <button
              type="button"
              onClick={() => setGifPickerTab("recentes")}
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide transition ${
                gifPickerTab === "recentes" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
              }`}
            >
              Recentes
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={() => gifFileRef.current?.click()}
              disabled={uploadingGif}
              className="aspect-square rounded-md border border-dashed border-border flex flex-col items-center justify-center gap-1 text-muted-foreground hover:text-primary hover:border-primary/50 transition disabled:opacity-50"
              title="Enviar novo GIF/sticker (fica disponível pra todo mundo)"
            >
              {uploadingGif ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
              <span className="text-[9px] font-semibold">Enviar</span>
            </button>
            <input
              ref={gifFileRef}
              type="file"
              accept="image/gif,image/png,image/jpeg,image/webp,video/mp4,video/quicktime,video/webm"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) uploadGif(file);
                e.target.value = "";
              }}
            />
            {gifs === null ? (
              <div className="col-span-3 flex items-center justify-center text-xs text-muted-foreground">
                <Loader2 className="size-4 animate-spin" />
              </div>
            ) : gifs.length === 0 ? (
              <div className="col-span-3 flex items-center text-[11px] text-muted-foreground px-2">
                Nenhum GIF enviado ainda — seja o primeiro.
              </div>
            ) : (
              // "Mais usados" (padrão) ordena pelo contador real de envios —
              // "Recentes" mantém a ordem natural da API (createdTime desc),
              // garantindo que um upload novo (ainda com 0 usos) sempre
              // apareça pra todo mundo em vez de afundar no fim da lista.
              (gifPickerTab === "usados"
                ? [...gifs].sort((a, b) => (b.usos || 0) - (a.usos || 0))
                : gifs
              ).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => sendGif(g.url, g.isVideo, g.id)}
                  className="aspect-square rounded-md overflow-hidden bg-muted hover:ring-2 hover:ring-primary transition"
                  title={g.name}
                >
                  {g.isVideo ? (
                    <video src={g.url} muted loop playsInline className="w-full h-full object-cover" />
                  ) : (
                    <img src={g.url} alt={g.name} loading="lazy" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}

      <form
        onSubmit={(e) => { e.preventDefault(); send(); }}
        className="flex items-center gap-1.5 px-3 py-2 border-t border-border bg-background"
      >
        <button
          type="button"
          onClick={() => wrapSelection("*")}
          title="Negrito (*texto*)"
          className="size-8 shrink-0 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted font-black text-sm grid place-items-center"
        >
          B
        </button>
        <button
          type="button"
          onClick={() => wrapSelection("_")}
          title="Itálico (_texto_)"
          className="size-8 shrink-0 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted italic font-bold text-sm grid place-items-center"
        >
          I
        </button>
        <button
          type="button"
          onClick={() => (gifPickerOpen ? setGifPickerOpen(false) : openGifPicker())}
          title="GIF / sticker"
          className={`size-8 shrink-0 rounded-md grid place-items-center transition ${gifPickerOpen ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-muted"}`}
        >
          <ImagePlus className="size-4" />
        </button>
        {onNovaEnquete && (
          <button
            type="button"
            onClick={onNovaEnquete}
            title="Nova enquete (admin)"
            aria-label="Nova enquete"
            className="size-8 shrink-0 rounded-md grid place-items-center text-[15px] hover:bg-muted transition"
          >
            📊
          </button>
        )}
        <input
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={replyTo ? `Responder a ${replyTo.user}...` : "Mandar mensagem"}
          maxLength={300}
          className="flex-1 h-9 px-3 rounded-md bg-muted text-base outline-none focus:ring-1 focus:ring-primary placeholder:text-muted-foreground min-w-0"
        />
        <button
          type="submit"
          disabled={!text.trim()}
          className="h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-semibold flex items-center gap-1 disabled:opacity-40 shrink-0"
        >
          <Send className="size-4" />
        </button>
      </form>
      </div>
    </div>
    </>
  );
}

// (A enquete antiga cadastrada à mão na planilha — EnqueteBanner — foi
// desligada: as enquetes do chat a substituem. Ela consultava a planilha a
// cada 20 s por pessoa na sala.)

// ---------- Red Carpet ----------
function RedCarpetCarousel({ fotos }: { fotos: string[] }) {
  const [idx, setIdx] = useState(0);
  const [expanded, setExpanded] = useState(false);
  if (fotos.length === 0) return null;
  const go = (delta: number) => setIdx((i) => Math.max(0, Math.min(fotos.length - 1, i + delta)));
  return (
    <div className="relative aspect-[4/5] bg-black">
      {/* Foto como background-image (não <img>) — evita o selo nativo
          "Visual Look Up" que o Safari/iOS sobrepõe automaticamente em
          <img> com uma pessoa/objeto reconhecível na cena. */}
      <button
        type="button"
        onClick={() => setExpanded(true)}
        aria-label={`Ver foto do look ${idx + 1} de ${fotos.length} em tela cheia`}
        className="block w-full h-full bg-center bg-cover"
        style={{ backgroundImage: `url(${driveRawImg(fotos[idx])})` }}
      />
      {fotos.length > 1 && (
        <>
          {idx > 0 && (
            <button
              type="button"
              onClick={() => go(-1)}
              className="absolute left-2 top-1/2 -translate-y-1/2 size-7 rounded-full bg-black/45 backdrop-blur grid place-items-center text-white"
              aria-label="Foto anterior"
            >
              <ChevronLeft className="size-4" />
            </button>
          )}
          {idx < fotos.length - 1 && (
            <button
              type="button"
              onClick={() => go(1)}
              className="absolute right-2 top-1/2 -translate-y-1/2 size-7 rounded-full bg-black/45 backdrop-blur grid place-items-center text-white"
              aria-label="Próxima foto"
            >
              <ChevronRight className="size-4" />
            </button>
          )}
          <div className="absolute bottom-2.5 left-0 right-0 flex justify-center gap-1">
            {fotos.map((_, i) => (
              <span key={i} className={`h-1 rounded-full transition-all ${i === idx ? "w-3.5 bg-white" : "w-1 bg-white/40"}`} />
            ))}
          </div>
        </>
      )}

      {expanded && (
        <div className="fixed inset-0 z-[60] bg-black/95 flex items-center justify-center" onClick={() => setExpanded(false)}>
          {/* Botão de fechar afastado do topo por env(safe-area-inset-top) —
              mesma correção já aplicada no expandir de capa de álbum
              (Forum.tsx) e na Revista (acervo.tsx): sem isso, colide com o
              notch/status bar e só dá pra sair arrastando pra baixo. */}
          <button
            type="button"
            onClick={() => setExpanded(false)}
            className="absolute right-4 z-20 size-9 rounded-full bg-black/60 backdrop-blur grid place-items-center text-white"
            style={{ top: "calc(env(safe-area-inset-top) + 16px)" }}
            aria-label="Fechar"
          >
            <X className="size-5" />
          </button>
          <div
            role="img"
            aria-label={`Foto do look ${idx + 1} de ${fotos.length}`}
            className="w-full h-full bg-center bg-contain bg-no-repeat"
            style={{ backgroundImage: `url(${driveRawImg(fotos[idx])})` }}
            onClick={(e) => e.stopPropagation()}
          />
          {fotos.length > 1 && (
            <>
              {idx > 0 && (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); go(-1); }}
                  className="absolute left-3 top-1/2 -translate-y-1/2 size-10 rounded-full bg-black/50 backdrop-blur grid place-items-center text-white"
                  aria-label="Foto anterior"
                >
                  <ChevronLeft className="size-5" />
                </button>
              )}
              {idx < fotos.length - 1 && (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); go(1); }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 size-10 rounded-full bg-black/50 backdrop-blur grid place-items-center text-white"
                  aria-label="Próxima foto"
                >
                  <ChevronRight className="size-5" />
                </button>
              )}
              <div className="absolute bottom-6 left-0 right-0 flex justify-center gap-1.5">
                {fotos.map((_, i) => (
                  <span key={i} className={`h-1.5 rounded-full transition-all ${i === idx ? "w-5 bg-white" : "w-1.5 bg-white/40"}`} />
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function RedCarpetComposer({
  programa,
  artists,
  onClose,
  onPosted,
}: {
  programa: Programa;
  artists: Artist[];
  onClose: () => void;
  onPosted: (post: RedCarpetPost) => void;
}) {
  const login = getStoredLogin();
  const [artista, setArtista] = useState<Artist | null>(artists[0] || null);
  const artistasScroll = useDragScroll<HTMLDivElement>();
  const [fotos, setFotos] = useState<string[]>([]);
  const [legenda, setLegenda] = useState("");
  const [uploading, setUploading] = useState(false);
  const [posting, setPosting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  // O carrossel do red carpet exibe as fotos em aspect-[4/5] (retrato),
  // não quadrado — ver RedCarpetCarousel.
  const { cropModal: fotoCropModal, cropImage: cropFoto } = useImageCrop({
    targetW: 960,
    targetH: 1200,
    shape: "square",
    title: "Editar foto",
  });

  const addFotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const restantes = Math.max(0, 4 - fotos.length);
    const escolhidas = Array.from(files).slice(0, restantes);
    if (escolhidas.length === 0) return;
    setUploading(true);
    try {
      for (const original of escolhidas) {
        // Recorte restaurado (2026-10-28): a causa real do travamento era a
        // FileList esvaziada antes de ler (ver onChange do input abaixo),
        // não o modal de recorte em si — removê-lo foi só um corte de
        // escopo temporário pra destravar rápido durante o evento ao vivo.
        // Com os arquivos agora chegando aqui de verdade (snapshot já
        // tirado no onChange), cropFoto() volta a funcionar normalmente.
        const cropped = await cropFoto(original);
        if (!cropped) continue; // pulou essa foto
        const file = cropped;
        const formData = new FormData();
        formData.append("file", file);
        formData.append("fileName", file.name);
        formData.append("folderType", "redCarpet");
        // BUG REAL de UI (2026-10-28, reportado como "Red Carpet não
        // funciona"): quando o upload falhava (rede, erro do servidor,
        // arquivo rejeitado), nada acontecia aqui — sem foto adicionada,
        // sem NENHUM aviso. Quem tentava postar via tv a via só o quadrado
        // tracejado vazio de novo, sem pista nenhuma do motivo, e o botão
        // "Publicar" continuava travado (exige fotos.length > 0) sem
        // explicação. Agora todo erro real vira um alert com o motivo.
        let res: Response;
        try {
          res = await fetch("/api/gestao/upload", { method: "POST", body: formData });
        } catch (networkErr) {
          console.error("[RedCarpetComposer] Erro de rede no upload:", networkErr);
          alert("Não deu pra enviar a foto (falha de rede). Tente de novo.");
          continue;
        }
        const data = await res.json().catch(() => null);
        if (res.ok && data?.success && data?.data?.fileUrl) {
          setFotos((prev) => [...prev, data.data.fileUrl as string]);
        } else {
          console.error("[RedCarpetComposer] Upload falhou:", res.status, data);
          alert(data?.error || `Não deu pra enviar a foto (erro ${res.status}). Tente de novo.`);
        }
      }
    } catch (err) {
      console.error("[RedCarpetComposer] Erro no upload:", err);
      alert("Não deu pra enviar a foto. Tente de novo.");
    } finally {
      setUploading(false);
    }
  };

  const publicar = async () => {
    if (!artista || fotos.length === 0 || posting) return;
    setPosting(true);
    try {
      const res = await api.postarRedCarpet({
        programaId: programa.id,
        artista: artista.nome,
        artistaFoto: artista.foto,
        fotos,
        legenda: legenda.trim(),
        telegramId: login?.id || "",
      });
      if (res.success && res.data) {
        sendRedCarpetArrivalMessage(res.data.id, artista.nome, programa.titulo, artista.foto);
        onPosted(res.data);
      } else {
        alert(res.error || "Não deu pra publicar. Tente de novo.");
      }
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-background flex flex-col" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <div className="flex items-center gap-2 px-3 h-12 border-b border-border shrink-0">
        <button onClick={onClose} className="size-8 rounded-full hover:bg-muted flex items-center justify-center" aria-label="Fechar">
          <X className="size-4" />
        </button>
        <div className="flex-1 text-sm font-bold">Postar no Red Carpet</div>
        <button
          onClick={publicar}
          disabled={!artista || fotos.length === 0 || posting}
          className="px-3.5 h-8 rounded-full bg-gradient-to-br from-primary via-primary to-fuchsia-500/80 text-primary-foreground text-xs font-bold disabled:opacity-40 flex items-center gap-1.5"
        >
          {posting ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
          Publicar
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {artists.length > 1 && (
          <div>
            <div className="text-[10.5px] font-bold uppercase tracking-wide text-muted-foreground mb-2">Postando como</div>
            <div
              ref={artistasScroll.ref}
              className="flex gap-2 overflow-x-auto pb-1 cursor-grab active:cursor-grabbing select-none"
            >
              <StickyScrollArrowLeft show={artistasScroll.canScrollLeft} onClick={() => artistasScroll.scrollByAmount(-1)} />
              <StickyScrollArrowRight show={artistasScroll.canScrollRight} onClick={() => artistasScroll.scrollByAmount(1)} />
              {artists.map((a) => (
                <button
                  key={a.nome}
                  onClick={() => setArtista(a)}
                  className={`flex items-center gap-2 pl-1 pr-3 h-9 rounded-full border shrink-0 ${
                    artista?.nome === a.nome ? "border-primary bg-primary/10" : "border-border"
                  }`}
                >
                  <div className="size-7 rounded-full overflow-hidden bg-muted shrink-0">
                    {a.foto && <img src={driveRawImg(a.foto)} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />}
                  </div>
                  <span className="text-xs font-semibold">{a.nome}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <div className="text-[10.5px] font-bold uppercase tracking-wide text-muted-foreground mb-2">Fotos (até 4)</div>
          <div className="grid grid-cols-4 gap-2">
            {fotos.map((f, i) => (
              <div key={i} className="relative aspect-square rounded-lg overflow-hidden bg-muted">
                <img src={driveRawImg(f)} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                <button
                  type="button"
                  onClick={() => setFotos((prev) => prev.filter((_, idx) => idx !== i))}
                  className="absolute top-1 right-1 size-5 rounded-full bg-black/70 grid place-items-center"
                  aria-label="Remover foto"
                >
                  <X className="size-3 text-white" />
                </button>
              </div>
            ))}
            {fotos.length < 4 && (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="aspect-square rounded-lg border-2 border-dashed border-border grid place-items-center text-muted-foreground disabled:opacity-50"
              >
                {uploading ? <Loader2 className="size-5 animate-spin" /> : <Camera className="size-5" />}
              </button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            // BUG REAL (2026-10-28, achado via vídeo de reprodução em iOS E
            // desktop — mesmo comportamento silencioso nos dois): `e.target.
            // files` é uma FileList AO VIVO, presa ao estado interno do
            // próprio <input>. Resetar `e.target.value = ""` ANTES de
            // addFotos() ler esses arquivos limpa essa lista na hora em
            // vários navegadores — o `Array.from(files)` lá dentro já
            // enxergava 0 arquivos, então a função retornava de cara sem
            // fazer nada: sem spinner, sem rede, sem erro, sem foto. Tira um
            // SNAPSHOT de verdade (array) primeiro, só reseta o input
            // depois — agora os arquivos escolhidos sobrevivem ao reset.
            onChange={(e) => {
              const snapshot = e.target.files ? Array.from(e.target.files) : [];
              e.target.value = "";
              if (snapshot.length > 0) {
                const dt = new DataTransfer();
                snapshot.forEach((f) => dt.items.add(f));
                addFotos(dt.files);
              }
            }}
          />
        </div>

        <div>
          <div className="text-[10.5px] font-bold uppercase tracking-wide text-muted-foreground mb-2">Legenda</div>
          <textarea
            value={legenda}
            onChange={(e) => setLegenda(e.target.value)}
            placeholder="Escreva uma legenda para o tapete vermelho..."
            className="w-full h-20 resize-none rounded-xl border border-border bg-muted/30 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
            maxLength={280}
          />
        </div>
      </div>
      {fotoCropModal}
    </div>
  );
}

function RedCarpetPanel({
  programa,
  highlightPostId,
  onHighlightConsumed,
}: {
  programa: Programa;
  highlightPostId: string | null;
  onHighlightConsumed: () => void;
}) {
  const login = getStoredLogin();
  // Exibição dos artistas copiada direto do Social (ver social.tsx,
  // loadContext): mesma fonte de identidade (useTelegramUser), mesma
  // chamada (api.meusArtistas). O Red Carpet usava getStoredLogin() aqui,
  // uma fonte de id DIFERENTE da que o Social usa — pra um jogador cujo
  // login salvo não bate 1:1 com o id em ARTISTAS, os artistas sumiam só
  // no Red Carpet, mesmo aparecendo certinho no Social. Sem mistério:
  // mesma lógica, mesmo resultado nos dois lugares.
  const { user: tgUser } = useTelegramUser();
  const storiesStripScroll = useDragScroll<HTMLDivElement>();
  const [posts, setPosts] = useState<RedCarpetPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [myArtists, setMyArtists] = useState<Artist[]>([]);
  const [composerOpen, setComposerOpen] = useState(false);
  const [likedLocally, setLikedLocally] = useState<Set<string>>(new Set());
  const postRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [view, setView] = useState<"feed" | "ranking">("feed");
  const [ranking, setRanking] = useState<RedCarpetPost[]>([]);
  const [rankingLoading, setRankingLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    const data = await api.listarRedCarpet(programa.id);
    setPosts(data);
    setLoading(false);
  };

  useEffect(() => {
    load();
    const tgId = tgUser?.id || "";
    if (tgId) api.meusArtistas(tgId, login?.usuario).then(setMyArtists);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [programa.id, tgUser?.id]);

  useEffect(() => {
    if (!highlightPostId || posts.length === 0) return;
    const el = postRefs.current[highlightPostId];
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("ring-2", "ring-fuchsia-500");
      setTimeout(() => el.classList.remove("ring-2", "ring-fuchsia-500"), 1600);
    }
    onHighlightConsumed();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlightPostId, posts]);

  useEffect(() => {
    if (view !== "ranking") return;
    setRankingLoading(true);
    api.rankingRedCarpet(programa.id).then((data) => {
      setRanking(data);
      setRankingLoading(false);
    });
  }, [view, programa.id]);

  const curtir = async (post: RedCarpetPost) => {
    if (likedLocally.has(post.id) || post.telegramId === login?.id) return;
    setLikedLocally((prev) => new Set(prev).add(post.id));
    setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, likes: p.likes + 1 } : p)));
    const res = await api.curtirRedCarpet(post.id, login?.id || "");
    if (!res.success) {
      // Reverte se o backend recusou (ex: tentou curtir o próprio look).
      setLikedLocally((prev) => {
        const next = new Set(prev);
        next.delete(post.id);
        return next;
      });
      setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, likes: Math.max(0, p.likes - 1) } : p)));
    }
  };

  const excluir = async (post: RedCarpetPost) => {
    if (!login?.id || post.telegramId !== login.id) return;
    if (!confirm("Excluir essa publicação do Red Carpet?")) return;
    setPosts((prev) => prev.filter((p) => p.id !== post.id));
    await api.deletarRedCarpet(post.id, login.id);
  };

  // Artistas distintos que já postaram nesta sala — rail no topo, igual ao
  // menu Social. "Você" sempre aparece primeiro pra abrir o composer.
  const artistasNoFeed = Array.from(new Map(posts.map((p) => [p.artista, p.artistaFoto])).entries());

  return (
    <div className="flex-1 overflow-y-auto min-h-0">
      <div className="flex items-center gap-1.5 px-3 pt-3">
        <button
          type="button"
          onClick={() => setView("feed")}
          className={`h-7 px-3 rounded-full text-[11px] font-bold transition ${
            view === "feed" ? "bg-gradient-to-br from-primary via-primary to-fuchsia-500/80 text-primary-foreground" : "text-muted-foreground border border-border"
          }`}
        >
          Feed
        </button>
        <button
          type="button"
          onClick={() => setView("ranking")}
          className={`h-7 px-3 rounded-full text-[11px] font-bold transition flex items-center gap-1 ${
            view === "ranking" ? "bg-gradient-to-br from-primary via-primary to-fuchsia-500/80 text-primary-foreground" : "text-muted-foreground border border-border"
          }`}
        >
          🏆 Ranking
        </button>
      </div>

      {view === "ranking" ? (
        <div className="px-3 py-3">
          <div className="mb-3 px-3 py-2.5 rounded-xl bg-fuchsia-500/10 border border-fuchsia-500/25 text-[11px] text-fuchsia-300">
            Ranking dos looks mais curtidos nesta sala — base do prêmio <b className="text-foreground">Gary Lake Fashion Carpet</b>.
          </div>
          {rankingLoading ? (
            <div className="py-8 text-center text-xs text-muted-foreground">Carregando ranking...</div>
          ) : ranking.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">Nenhum look curtido ainda.</div>
          ) : (
            <div className="space-y-2">
              {ranking.map((post, i) => (
                <div key={post.id} className="flex items-center gap-3 rounded-xl border border-border bg-card p-2">
                  <div className="w-6 text-center font-mono text-xs font-bold text-muted-foreground shrink-0">
                    {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : i + 1}
                  </div>
                  <div className="size-12 rounded-lg overflow-hidden bg-muted shrink-0">
                    {post.fotos[0] && (
                      <div
                        role="img"
                        aria-label={`Look de ${post.artista}`}
                        className="w-full h-full bg-center bg-cover"
                        style={{ backgroundImage: `url(${driveRawImg(post.fotos[0])})` }}
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold truncate">{post.artista}</div>
                    {post.legenda && <div className="text-[10.5px] text-muted-foreground truncate">{post.legenda}</div>}
                  </div>
                  <div className="flex items-center gap-1 text-fuchsia-400 shrink-0">
                    <Heart className="size-3.5 fill-fuchsia-400" />
                    <span className="text-xs font-mono font-bold">{post.likes}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
      <div
        ref={storiesStripScroll.ref}
        className="flex gap-3 px-3 py-3 overflow-x-auto cursor-grab active:cursor-grabbing select-none"
      >
        <StickyScrollArrowLeft show={storiesStripScroll.canScrollLeft} onClick={() => storiesStripScroll.scrollByAmount(-1)} />
        <StickyScrollArrowRight show={storiesStripScroll.canScrollRight} onClick={() => storiesStripScroll.scrollByAmount(1)} />
        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          disabled={myArtists.length === 0}
          className="flex flex-col items-center gap-1 w-14 shrink-0 disabled:opacity-40"
        >
          <div className="size-12 rounded-full border-2 border-dashed border-primary/50 grid place-items-center text-primary">
            <Plus className="size-5" />
          </div>
          <span className="text-[9.5px] text-muted-foreground truncate w-full text-center">Você</span>
        </button>
        {artistasNoFeed.map(([nome, foto]) => (
          <div key={nome} className="flex flex-col items-center gap-1 w-14 shrink-0">
            <div className="size-12 rounded-full p-0.5 bg-gradient-to-br from-primary via-primary to-fuchsia-500/80">
              <div className="size-full rounded-full overflow-hidden bg-muted border-2 border-background">
                {foto && <img src={driveRawImg(foto)} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />}
              </div>
            </div>
            <span className="text-[9.5px] text-muted-foreground truncate w-full text-center">{nome}</span>
          </div>
        ))}
      </div>

      {myArtists.length === 0 && (
        <div className="mx-3 mb-3 px-3 py-2 rounded-lg bg-muted/40 text-[11px] text-muted-foreground">
          Você precisa ter um artista pra postar no Red Carpet.
        </div>
      )}

      {loading ? (
        <div className="px-3 py-8 text-center text-xs text-muted-foreground">Carregando o tapete vermelho...</div>
      ) : posts.length === 0 ? (
        <div className="px-3 py-10 text-center text-xs text-muted-foreground">
          Ninguém chegou ao Red Carpet ainda. Seja o primeiro a postar seu look.
        </div>
      ) : (
        <div className="px-3 pb-4 space-y-3">
          {posts.map((post) => (
            <div
              key={post.id}
              ref={(el) => { postRefs.current[post.id] = el; }}
              className="rounded-2xl overflow-hidden border border-border bg-card transition-shadow"
            >
              <div className="flex items-center gap-2 px-3 py-2.5">
                <div className="size-8 rounded-full overflow-hidden bg-muted shrink-0">
                  {post.artistaFoto && (
                    <img src={driveRawImg(post.artistaFoto)} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold truncate">{post.artista}</div>
                  <div className="text-[10px] text-muted-foreground">
                    {new Date(post.data).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                  </div>
                </div>
                {post.telegramId === login?.id && (
                  <button
                    type="button"
                    onClick={() => excluir(post)}
                    className="size-7 rounded-full grid place-items-center text-muted-foreground hover:text-red-400 active:scale-90 transition shrink-0"
                    aria-label="Excluir publicação"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                )}
              </div>

              <RedCarpetCarousel fotos={post.fotos} />

              <div className="flex items-center gap-1.5 px-3 pt-2 text-muted-foreground">
                {post.telegramId === login?.id ? (
                  <Heart className="size-[18px] opacity-30" />
                ) : (
                  <button
                    type="button"
                    onClick={() => curtir(post)}
                    className={`flex items-center gap-1 active:scale-90 transition ${likedLocally.has(post.id) ? "text-fuchsia-500" : ""}`}
                    aria-label="Curtir look"
                  >
                    <Heart className={`size-[18px] ${likedLocally.has(post.id) ? "fill-fuchsia-500" : ""}`} />
                  </button>
                )}
                <span className="text-[11px] font-mono">{post.likes}</span>
              </div>

              {post.legenda && (
                <div className="px-3 pt-1 pb-3 text-xs">
                  <span className="font-bold mr-1">{post.artista}</span>
                  {post.legenda}
                </div>
              )}
              {!post.legenda && <div className="pb-2" />}
            </div>
          ))}
        </div>
      )}
        </>
      )}

      {composerOpen && (
        <RedCarpetComposer
          programa={programa}
          artists={myArtists}
          onClose={() => setComposerOpen(false)}
          onPosted={(post) => {
            setPosts((prev) => [post, ...prev]);
            setComposerOpen(false);
          }}
        />
      )}
    </div>
  );
}

// ---------- Participantes ----------
type PresencaRow = { telegram_id: string; nome: string; watched_seconds: number; percentual: number };

function ParticipantesPanel({ rows, loading }: { rows: PresencaRow[]; loading: boolean }) {
  const sorted = useMemo(
    () => [...rows].sort((a, b) => b.percentual - a.percentual || b.watched_seconds - a.watched_seconds),
    [rows],
  );

  return (
    <div className="flex-1 overflow-y-auto p-3">
      {loading && rows.length === 0 ? (
        <div className="text-xs text-muted-foreground">Carregando...</div>
      ) : sorted.length === 0 ? (
        <div className="text-xs text-muted-foreground italic">Ninguém registrado ainda.</div>
      ) : (
        <ul className="space-y-1.5">
          {sorted.map((p) => (
            <li key={p.telegram_id} className="flex items-center justify-between text-sm">
              <span className={`min-w-0 font-semibold truncate ${colorFor(p.nome)}`}>{p.nome}</span>
              {/* % do servidor = o que vai ser creditado (0% também); minutos só como informação. */}
              <span className="flex items-baseline gap-1.5 shrink-0 ml-2 tabular-nums">
                <span className="text-[10px] text-muted-foreground/70">{fmtMin(p.watched_seconds)}</span>
                <span className="text-xs font-semibold text-foreground">{`${Math.round(p.percentual)}%`}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Círculo pequeno com a % de participação do próprio jogador; toque abre Participantes.
 * `variante="beta"`: a pílula do protótipo (`.tvPart`: anel de 24 px + "62%"), só na sala do Beta.
 */
function ParticipacaoCirculo({ pct, onClick, variante }: { pct: number | null; onClick: (e: React.MouseEvent<HTMLButtonElement>) => void; variante?: "beta" }) {
  if (variante === "beta") {
    const v = pct ?? 0;
    return (
      <button
        type="button"
        onClick={onClick}
        // 36 px visíveis (protótipo `.tvPart`), 44 px de toque (::after 4 px acima e abaixo).
        className={`relative flex min-h-9 min-w-0 shrink-0 items-center gap-1.5 rounded-full bg-superficie-1 py-1 pl-1 pr-2.5 text-[12.5px] font-extrabold after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] ${CLASSE_TOQUE}`}
        aria-label={pct == null ? "Sua participação" : `Sua participação: ${v}%`}
        title={pct == null ? "Sua participação" : `Sua participação: ${v}%`}
      >
        <span
          aria-hidden="true"
          className="size-6 shrink-0 rounded-full"
          style={{
            background: `conic-gradient(var(--alta) ${v}%, var(--linha) 0)`,
            WebkitMask: "radial-gradient(circle, transparent 7px, #000 8px)",
            mask: "radial-gradient(circle, transparent 7px, #000 8px)",
          }}
        />
        <span className="truncate tabular-nums">{pct == null ? "–" : `${v}%`}</span>
      </button>
    );
  }
  const r = 13;
  const c = 2 * Math.PI * r;
  const v = pct ?? 0;
  const cor = v >= 90 ? "text-emerald-400" : v >= 50 ? "text-amber-400" : "text-primary";
  return (
    <button
      type="button"
      onClick={onClick}
      className="relative size-8 min-w-0 shrink-0 px-1 rounded-full hover:bg-muted flex items-center justify-center active:scale-95 transition"
      aria-label={pct == null ? "Sua participação" : `Sua participação: ${v}%`}
      title={pct == null ? "Sua participação" : `Sua participação: ${v}%`}
    >
      <svg viewBox="0 0 32 32" className="absolute inset-0 size-8 -rotate-90 shrink-0" aria-hidden="true">
        <circle cx="16" cy="16" r={r} fill="none" strokeWidth="2.5" className="stroke-muted" />
        <circle
          cx="16"
          cy="16"
          r={r}
          fill="none"
          strokeWidth="2.5"
          strokeLinecap="round"
          stroke="currentColor"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v / 100)}
          className={`${cor} transition-[stroke-dashoffset] duration-500`}
        />
      </svg>
      <span className="relative truncate text-[9px] font-bold tabular-nums leading-none">
        {pct == null ? "–" : `${v}%`}
      </span>
    </button>
  );
}

/**
 * Faixa só para admin: marca o início e o término reais da transmissão.
 * `variante="beta"`: o desenho do protótipo (`.tvAdmin`), só na sala do Beta —
 * mesma lógica (confirmações, estado guardado no servidor, erros).
 */
function AdminEventoBar({ programaId, variante }: { programaId: string; variante?: "beta" }) {
  const [enviando, setEnviando] = useState<"inicio" | "fim" | null>(null);
  const [estado, setEstado] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  // Início/Término já gravados no servidor (carregado ao abrir, pra não
  // perder o estado depois de recarregar).
  const [marcados, setMarcados] = useState<{ inicioTs?: number; fimTs?: number }>({});

  const hora = (ts?: number) =>
    ts ? new Date(ts).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";

  useEffect(() => {
    setEstado(null);
    setMarcados({});
    let vivo = true;
    void api.estadoEventoAdminTV(programaId).then((r) => {
      if (!vivo || !r) return;
      setMarcados(r);
      if (r.fimTs) setEstado({ tipo: "ok", texto: `Término marcado às ${hora(r.fimTs)}` });
      else if (r.inicioTs) setEstado({ tipo: "ok", texto: `Início marcado às ${hora(r.inicioTs)}` });
    });
    return () => {
      vivo = false;
    };
  }, [programaId]);

  const disparar = async (acao: "inicio" | "fim") => {
    if (enviando) return;
    if (
      acao === "inicio" &&
      !window.confirm(
        marcados.fimTs
          ? "O TÉRMINO já foi marcado. Marcar o INÍCIO agora mesmo assim?"
          : marcados.inicioTs
            ? `O início já foi marcado às ${hora(marcados.inicioTs)}. Marcar de novo com o horário de agora?`
            : "Marcar o INÍCIO do evento agora?",
      )
    ) {
      return;
    }
    if (
      acao === "fim" &&
      !window.confirm("Marcar o TÉRMINO do evento agora? A participação de todos será calculada até este momento.")
    ) {
      return;
    }
    setEnviando(acao);
    const r = await api.eventoAdminTV(programaId, acao);
    setEnviando(null);
    if (!r.ok) {
      setEstado({ tipo: "erro", texto: r.erro || "Não foi possível registrar." });
    } else if (acao === "inicio") {
      setMarcados((m) => ({ ...m, inicioTs: r.inicioTs }));
      setEstado({ tipo: "ok", texto: `Início marcado às ${hora(r.inicioTs)}` });
    } else {
      setMarcados((m) => ({ ...m, fimTs: r.fimTs }));
      // Crédito sai no próximo cron (até ~15 min) — processamento {0,0} aqui não é falha.
      setEstado({ tipo: "ok", texto: "Encerrado — a participação será creditada em alguns minutos" });
    }
  };

  if (variante === "beta") {
    // Protótipo: "Só admin" · situação (corta com "…") · ▶ Início do evento · ■ Término.
    const situacao =
      estado?.tipo === "erro"
        ? estado.texto
        : marcados.fimTs
          ? `Encerrado ${hora(marcados.fimTs)} · crédito em alguns minutos`
          : marcados.inicioTs
            ? `🔴 Desde ${hora(marcados.inicioTs)}`
            : "Não começou";
    const btnBeta =
      // 36 px visíveis (protótipo `.tvAdminBtn`), 44 px de toque (::after 4 px acima e abaixo; a barra tem 6 px de folga).
      `relative shrink-0 min-w-0 min-h-9 px-2.5 rounded-full text-[11.5px] font-extrabold text-white flex items-center gap-1 whitespace-nowrap after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] disabled:opacity-60 disabled:pointer-events-none ${CLASSE_TOQUE}`;
    return (
      <div data-admin-evento="" className="flex items-center gap-1.5 px-3 py-1.5 shrink-0 min-w-0 border-b border-linha bg-amber-500/[0.08] overflow-x-auto [scrollbar-width:none]">
        <span className="shrink-0 rounded-full bg-amber-500 px-[7px] py-0.5 text-[10px] font-black text-[#111]">Só admin</span>
        <span role="status" className={`flex-1 min-w-0 truncate text-[11.5px] ${estado?.tipo === "erro" ? "text-queda" : "text-texto-secundario"}`}>
          {situacao}
        </span>
        <button type="button" onClick={() => disparar("inicio")} disabled={!!enviando} className={`${btnBeta} bg-emerald-700`}>
          {enviando === "inicio" ? <Loader2 className="size-3 shrink-0 animate-spin" /> : <span aria-hidden="true" className="shrink-0">▶</span>}
          <span className="truncate">Início do evento</span>
        </button>
        <button type="button" onClick={() => disparar("fim")} disabled={!!enviando} className={`${btnBeta} bg-red-500`}>
          {enviando === "fim" ? <Loader2 className="size-3 shrink-0 animate-spin" /> : <span aria-hidden="true" className="shrink-0">■</span>}
          <span className="truncate">Término</span>
        </button>
      </div>
    );
  }

  const btn =
    "min-w-0 shrink-0 h-7 px-2.5 rounded-md text-[11px] font-semibold flex items-center gap-1 border transition active:scale-95 disabled:opacity-50 disabled:pointer-events-none";
  return (
    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 px-2 py-1 border-b border-border bg-amber-500/5 shrink-0 min-w-0">
      <span className="flex items-center gap-1 shrink-0 text-[10px] font-bold uppercase tracking-wide text-amber-400">
        <ShieldCheck className="size-3 shrink-0" /> Só admin
      </span>
      <button
        type="button"
        onClick={() => disparar("inicio")}
        disabled={!!enviando}
        className={`${btn} border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10`}
      >
        {enviando === "inicio" ? <Loader2 className="size-3 shrink-0 animate-spin" /> : <Play className="size-3 shrink-0" />}
        <span className="truncate">Início do evento</span>
      </button>
      <button
        type="button"
        onClick={() => disparar("fim")}
        disabled={!!enviando}
        className={`${btn} border-red-500/40 text-red-400 hover:bg-red-500/10`}
      >
        {enviando === "fim" ? <Loader2 className="size-3 shrink-0 animate-spin" /> : <Square className="size-3 shrink-0" />}
        <span className="truncate">Término</span>
      </button>
      {estado && (
        <span
          role="status"
          className={`basis-full min-w-0 text-[10px] leading-tight ${estado.tipo === "erro" ? "text-red-400" : "text-muted-foreground"}`}
        >
          {estado.texto}
        </span>
      )}
    </div>
  );
}

function fmtMin(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}min` : `${s}s`;
}

// ---------- Sobre ----------
// `semTitulo`: sala do Beta (o título já está na folha).
function SobrePanel({ programa, semTitulo = false }: { programa: Programa; semTitulo?: boolean }) {
  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-3 text-sm">
      {!semTitulo && <h3 className="text-base font-bold">{programa.titulo}</h3>}
      {programa.categoria && (
        <div className="text-xs uppercase tracking-wider text-muted-foreground">{programa.categoria}</div>
      )}
      {programa.subtitulo && <p className="text-muted-foreground">{programa.subtitulo}</p>}
      <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
        {programa.ao_vivo && (
          <span className="flex items-center gap-1 px-2 py-1 rounded bg-red-500/15 text-red-400 font-bold">
            <Radio className="size-3 animate-pulse" /> AO VIVO
          </span>
        )}
        {programa.data_inicio && (
          <span className="flex items-center gap-1 px-2 py-1 rounded bg-muted">
            <Calendar className="size-3" /> {programa.data_inicio}
          </span>
        )}
        {programa.buff && (
          <span className="px-2 py-1 rounded bg-muted">Buff: {programa.buff}</span>
        )}
      </div>
    </div>
  );
}

// Peças da sala da versão anterior que a sala do Beta reaproveita sem mudar
// o desenho (ver `PecasSala` em components/EmpireTV/beta/SalaBeta.tsx).
const PECAS_SALA: PecasSala = {
  RedCarpetPanel,
  ParticipantesPanel,
  SobrePanel,
  AdminEventoBar,
  ParticipacaoCirculo,
  BotaoAtualizarPendente,
  temRedCarpet,
  LazyGifVideo,
  textoFormatado: renderFormattedText,
  corDoNome: colorFor,
};
