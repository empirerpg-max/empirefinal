import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  Users,
  Calendar as CalendarIcon,
  Star,
  Mic2,
  Loader2,
  Crown,
  Camera,
  MessageCircle,
  Mic,
  PartyPopper,
  Send,
  X,
  ImagePlus,
  Radio,
  Users2,
  Ticket,
  Clapperboard,
  Pencil,
} from "lucide-react";
import { fmtMoney, driveImg } from "@/lib/api";
import { SmartImg } from "@/components/SmartImg";
import { useTelegramUser, haptic } from "@/lib/telegram";
import { useImageCrop } from "@/hooks/use-image-crop";
import { Calendar } from "@/components/ui/calendar";

export const Route = createFileRoute("/tours/$nome")({
  component: TourDetails,
  validateSearch: (search: Record<string, unknown>): { id?: string } => ({
    id: typeof search.id === "string" ? search.id : undefined,
  }),
});

interface TourAcaoDia {
  tipo:
    | "foto"
    | "interacao"
    | "entrevista"
    | "especial"
    | "live"
    | "colab"
    | "sorteio"
    | "bastidores";
  texto: string;
  fotoUrl?: string | null;
  data: string;
  vendidosPct: number;
  automatica?: boolean;
}

interface TourShow {
  numero: number;
  data: string;
  local: string;
  cidade: string;
  categoria: string;
  capacidade: number;
  vendidos: number;
  precoIngresso: number;
  repasseIngresso: number;
  lucroMaximo: number;
  receita: number;
  status: string;
  soldOut: boolean;
  acoes: TourAcaoDia[];
}

interface Tour {
  idUsuario: string;
  artista: string;
  idUnico: string;
  nomeTurne: string;
  porte: string;
  totalShows: number;
  dataInicio: string;
  dataTermino: string;
  agenda: TourShow[];
  arrecadacaoTempoReal: number;
  status: string;
  capaUrl: string;
  metaLucro: number;
  sistemaNovo: boolean;
}

function parseDataBR(value: string): Date | null {
  const m = (value || "").match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const [, d, mo, y] = m;
  return new Date(Number(y), Number(mo) - 1, Number(d));
}

function formatDataBR(date: Date): string {
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function TourDetails() {
  const { nome } = Route.useParams();
  const { id: idUnicoDaBusca } = Route.useSearch();
  const { user } = useTelegramUser();
  const telegramId = user?.id || "";
  const usuario = user?.name || "";

  const [tours, setTours] = useState<Tour[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [acaoAberta, setAcaoAberta] = useState<TourShow | null>(null);
  const [acaoEditando, setAcaoEditando] = useState<TourShow | null>(null);
  const [editandoInfo, setEditandoInfo] = useState(false);

  function reload() {
    fetch(`/api/turnes?artista=${encodeURIComponent(nome)}`)
      .then((r) => r.json())
      .then((res) => {
        if (res?.success) setTours(res.data || []);
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    setLoading(true);
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nome]);

  const tour = useMemo(() => {
    if (!tours || tours.length === 0) return null;
    // Um artista pode ter mais de uma turnê (ex: "Home" antiga + a atual) —
    // sem o id específico, a página sempre caía na última do array,
    // ignorando qual card foi realmente clicado na listagem. Quando o
    // link já vem com o idUnico (ver tours/index.tsx), usa ele; senão
    // mantém o fallback antigo (deep link só com o nome do artista).
    if (idUnicoDaBusca) {
      const exata = tours.find((t) => t.idUnico === idUnicoDaBusca);
      if (exata) return exata;
    }
    const novos = tours.filter((t) => t.sistemaNovo);
    return novos[novos.length - 1] || tours[tours.length - 1];
  }, [tours, idUnicoDaBusca]);

  // Ao chegar aqui a partir de um card da Central de Notícias global (ver
  // tours/index.tsx) ou de uma notícia de turnê em Social > News (ver
  // handleComentarNews em social.tsx), leva direto pro show específico em
  // vez de deixar o jogador no topo (hero + calendário) tendo que rolar
  // manualmente até achar a novidade que ele clicou — e quando o hash aponta
  // pra um show específico (#show-comentar-N), já foca no campo de
  // comentário daquele show, pronto pra digitar.
  useEffect(() => {
    if (!tour || typeof window === "undefined") return;
    const hash = window.location.hash;
    if (hash === "#central-noticias") {
      document.getElementById("central-noticias")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const showMatch = hash.match(/^#show-comentar-(\d+)$/);
    if (showMatch) {
      const el = document.getElementById(`show-comentar-${showMatch[1]}`);
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
      window.setTimeout(() => {
        el?.querySelector<HTMLInputElement>('input[type="text"]')?.focus();
      }, 400);
    }
  }, [tour]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[80vh]">
        <Loader2 className="size-10 animate-spin text-primary" />
        <p className="mt-4 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
          Sincronizando Rota...
        </p>
      </div>
    );
  }

  if (!tour) {
    return (
      <div className="flex flex-col items-center justify-center h-[80vh] p-8 text-center">
        <Mic2 className="size-16 text-muted-foreground/20 mb-4" />
        <h2 className="text-xl font-black uppercase italic tracking-tighter">Turnê não encontrada</h2>
        <p className="text-sm text-muted-foreground mt-2 mb-8 max-w-[240px]">
          Este artista não está em turnê no momento.
        </p>
        <Link
          to="/tours"
          className="px-8 py-4 rounded-3xl bg-primary text-primary-foreground font-black uppercase text-xs tracking-widest"
        >
          Ver todas as turnês
        </Link>
      </div>
    );
  }

  const isDono = telegramId && normalizeId(tour.idUsuario) === normalizeId(telegramId);
  const total = tour.totalShows || tour.agenda.length || 1;
  const soldOuts = tour.agenda.filter((s) => s.soldOut).length;
  const publicoTotal = tour.agenda.reduce((acc, s) => acc + s.vendidos, 0);
  const progress = total > 0 ? (tour.agenda.filter((s) => s.vendidos > 0).length / total) * 100 : 0;

  const showDates = tour.agenda.map((s) => parseDataBR(s.data)).filter((d): d is Date => !!d);
  const hoje = formatDataBR(new Date());
  const showDeHoje = tour.agenda.find((s) => s.data === hoje);

  // Feed: shows com ação de verdade do jogador (não os resolvidos sozinhos
  // pelo sistema por falta de ação), mais recentes primeiro.
  const feed = [...tour.agenda]
    .filter((s) => s.acoes.length > 0 && !s.acoes[0].automatica)
    .sort((a, b) => (parseDataBR(b.data)?.getTime() || 0) - (parseDataBR(a.data)?.getTime() || 0));

  return (
    <main className="flex-1 pb-24 bg-background">
      <div className="relative h-[38vh] min-h-[300px] overflow-hidden">
        {tour.capaUrl ? (
          <SmartImg
            src={tour.capaUrl}
            size={800}
            className="w-full h-full object-cover scale-105 blur-[2px] opacity-40 bg-veu-100"
            alt=""
            fallback={
              <div className="w-full h-full bg-veu-100 flex items-center justify-center opacity-30">
                <Crown className="size-40 text-primary" />
              </div>
            }
          />
        ) : (
          <div className="w-full h-full bg-veu-100 flex items-center justify-center opacity-30">
            <Crown className="size-40 text-primary" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-transparent" />

        <Link
          to="/tours"
          className="absolute top-6 left-6 z-30 size-12 rounded-2xl bg-veu-40 backdrop-blur-xl border border-linha flex items-center justify-center shadow-2xl active:scale-90 transition-transform"
        >
          <ChevronLeft className="size-6" />
        </Link>

        {isDono && (
          <button
            onClick={() => setEditandoInfo(true)}
            title="Editar título/capa da turnê"
            className="absolute top-6 right-6 z-30 size-12 rounded-2xl bg-veu-40 backdrop-blur-xl border border-linha flex items-center justify-center shadow-2xl active:scale-90 transition-transform"
          >
            <Pencil className="size-5" />
          </button>
        )}

        <div className="absolute inset-x-6 bottom-8 z-20">
          <div className="flex flex-col items-center text-center">
            <div className="size-20 rounded-[2.5rem] overflow-hidden border-2 border-primary/30 shadow-2xl mb-4 rotate-[-3deg] bg-veu-100">
              {tour.capaUrl ? (
                <SmartImg src={tour.capaUrl} size={400} className="w-full h-full object-cover" alt={tour.artista} fallback={<Crown className="size-10 m-auto text-primary" />} />
              ) : (
                <Crown className="size-10 m-auto text-primary" />
              )}
            </div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-3 py-1 rounded-full bg-primary/20 text-primary text-[11px] font-black uppercase tracking-widest border border-primary/20">
                {tour.porte}
              </span>
              <span className="text-[10px] font-black text-texto-sobre-midia-40 uppercase tracking-widest italic">
                {tour.artista}
              </span>
            </div>
            <h1 className="text-3xl font-black italic uppercase tracking-tighter leading-none mb-2 drop-shadow-[0_4px_12px_rgba(0,0,0,0.5)]">
              {tour.nomeTurne}
            </h1>
            <div className="mt-2 px-6 py-3 rounded-3xl bg-fundo-esmeralda-500-10 border border-linha-esmeralda-500-20 backdrop-blur-xl flex flex-col items-center">
              <span className="text-[11px] font-black uppercase tracking-[0.2em] text-texto-esmeralda-500-60 mb-1">
                Arrecadação em tempo real
              </span>
              <span className="text-2xl font-black italic tracking-tighter text-texto-esmeralda-400">
                {fmtMoney(tour.arrecadacaoTempoReal)}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="px-6 -mt-6 relative z-30 space-y-6">
        <div className="grid grid-cols-3 gap-3">
          <StatMini icon={<Users className="size-4" />} value={publicoTotal.toLocaleString("pt-BR")} label="Fãs" />
          <StatMini icon={<Star className="size-4" />} value={soldOuts} label="Sold Outs" />
          <StatMini icon={<CalendarIcon className="size-4" />} value={`${total}`} label="Shows" />
        </div>

        {!tour.sistemaNovo && (
          <div className="p-4 rounded-2xl bg-fundo-ambar-500-10 border border-linha-ambar-500-20 text-texto-ambar-300 text-xs font-medium">
            Esta é uma turnê do sistema antigo — fica só como histórico, sem novas ações.
          </div>
        )}

        {tour.sistemaNovo && (
          <>
            <section className="p-5 rounded-[2rem] bg-card border border-linha-2">
              <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground mb-3">
                Calendário da turnê
              </h3>
              <Calendar
                mode="multiple"
                selected={showDates}
                showOutsideDays
                modifiers={{ show: showDates, today: [new Date()] }}
                modifiersClassNames={{ show: "!bg-primary/20 !text-primary font-black rounded-md" }}
                className="mx-auto"
              />
            </section>

            {isDono && showDeHoje && showDeHoje.acoes.length === 0 && (
              <button
                onClick={() => setAcaoAberta(showDeHoje)}
                className="w-full py-4 rounded-3xl bg-primary text-primary-foreground font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 active:scale-[0.98] transition"
              >
                <PartyPopper className="size-5" />
                Fazer a ação de hoje ({showDeHoje.cidade})
              </button>
            )}

            <section>
              <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground mb-4 px-1">
                Itinerário
              </h3>
              <div className="space-y-3">
                {tour.agenda.map((s) => (
                  <ShowRow key={s.numero} show={s} />
                ))}
              </div>
            </section>

            <section id="central-noticias" className="scroll-mt-6">
              <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground mb-4 px-1">
                Central de notícias
              </h3>
              {feed.length === 0 ? (
                <div className="py-16 text-center bg-card rounded-[2rem] border border-dashed border-linha-2">
                  <Camera className="size-10 text-muted-foreground/10 mx-auto mb-3" />
                  <p className="text-xs text-muted-foreground italic">
                    Nenhuma novidade postada ainda. As ações do dia do show aparecem aqui.
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  {feed.map((s) => (
                    <ShowFeedPost
                      key={s.numero}
                      idUnico={tour.idUnico}
                      show={s}
                      telegramId={telegramId}
                      usuario={usuario}
                      isDono={!!isDono}
                      onEditar={() => setAcaoEditando(s)}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {acaoAberta && (
        <TourActionModal
          idUnico={tour.idUnico}
          show={acaoAberta}
          telegramId={telegramId}
          onClose={() => setAcaoAberta(null)}
          onDone={() => {
            setAcaoAberta(null);
            reload();
          }}
        />
      )}

      {acaoEditando && (
        <EditAcaoModal
          idUnico={tour.idUnico}
          show={acaoEditando}
          telegramId={telegramId}
          onClose={() => setAcaoEditando(null)}
          onDone={() => {
            setAcaoEditando(null);
            reload();
          }}
        />
      )}

      {editandoInfo && (
        <EditTourInfoModal
          idUnico={tour.idUnico}
          nomeTurne={tour.nomeTurne}
          capaUrl={tour.capaUrl}
          telegramId={telegramId}
          onClose={() => setEditandoInfo(false)}
          onDone={() => {
            setEditandoInfo(false);
            reload();
          }}
        />
      )}
    </main>
  );
}

function normalizeId(v: string) {
  return String(v || "").trim().toLowerCase();
}

function StatMini({ icon, value, label }: { icon: React.ReactNode; value: React.ReactNode; label: string }) {
  return (
    <div className="flex-1 p-3 rounded-2xl bg-card border border-linha-2 flex flex-col items-center text-center">
      <div className="size-7 rounded-lg bg-superficie-1 grid place-items-center mb-1.5 text-primary">{icon}</div>
      <span className="text-base font-black tracking-tight leading-none mb-0.5">{value}</span>
      <span className="text-[11px] font-black uppercase tracking-widest text-muted-foreground/40">{label}</span>
    </div>
  );
}

function ShowRow({ show }: { show: TourShow }) {
  const pct = show.capacidade > 0 ? Math.min(100, Math.round((show.vendidos / show.capacidade) * 100)) : 0;
  return (
    <div
      className={`p-4 rounded-3xl border transition-all ${
        show.soldOut ? "bg-fundo-ambar-500-5 border-linha-ambar-500-20" : "bg-card border-linha-2"
      }`}
    >
      <div className="flex items-center gap-4">
        <div className="size-14 rounded-2xl flex flex-col items-center justify-center shrink-0 border bg-superficie-1 border-linha-2 text-muted-foreground">
          <span className="text-[10px] font-black uppercase opacity-70">show</span>
          <span className="text-lg font-black tracking-tighter leading-none">{show.numero}</span>
        </div>
        <div className="flex-1 min-w-0">
          <h5 className="font-black text-sm uppercase tracking-tight truncate">{show.local}</h5>
          <p className="text-[10px] font-bold text-muted-foreground uppercase mt-1">
            {show.cidade} · {show.data}
          </p>
        </div>
        <div className="text-right shrink-0">
          {show.soldOut ? (
            <div className="px-2 py-1 bg-fundo-ambar-500-10 border border-linha-ambar-500-20 text-texto-ambar-500 text-[10px] font-black uppercase rounded-lg">
              SOLD OUT
            </div>
          ) : show.acoes.length > 0 ? (
            <span className="text-[10px] font-black text-muted-foreground/60 uppercase">Realizado</span>
          ) : (
            <span className="text-[10px] font-black text-muted-foreground/40 uppercase">Aguardando</span>
          )}
        </div>
      </div>
      <div className="mt-3 space-y-1.5">
        <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          <span>
            {show.vendidos.toLocaleString("pt-BR")} / {show.capacidade.toLocaleString("pt-BR")} fãs
          </span>
          <span>{pct}%</span>
        </div>
        <div className="h-1.5 bg-superficie-1 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              show.soldOut ? "bg-fundo-ambar-500" : "bg-gradient-to-r from-primary/60 to-primary"
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="flex justify-between text-[10px] font-black uppercase tracking-wider pt-1">
          <span className="text-muted-foreground">
            Receita: <span className="text-texto-esmeralda-400">{fmtMoney(show.receita)}</span>
          </span>
        </div>
      </div>
    </div>
  );
}

interface Comentario {
  telegramId: string;
  usuario: string;
  texto: string;
  data: string;
}

function ShowFeedPost({
  idUnico,
  show,
  telegramId,
  usuario,
  isDono,
  onEditar,
}: {
  idUnico: string;
  show: TourShow;
  telegramId: string;
  usuario: string;
  isDono: boolean;
  onEditar: () => void;
}) {
  const [comentarios, setComentarios] = useState<Comentario[] | null>(null);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const ultimaAcao = show.acoes[show.acoes.length - 1];

  function loadComentarios() {
    fetch(`/api/turnes/comentarios?idUnico=${encodeURIComponent(idUnico)}&showNumero=${show.numero}`)
      .then((r) => r.json())
      .then((res) => {
        if (res?.success) setComentarios(res.data || []);
      });
  }

  useEffect(() => {
    loadComentarios();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function enviar() {
    if (!texto.trim() || (!telegramId && !usuario)) return;
    setEnviando(true);
    try {
      const res = await fetch("/api/turnes/comentar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idUnico, showNumero: show.numero, telegramId, usuario, texto: texto.trim() }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        haptic.selection();
        setTexto("");
        loadComentarios();
      }
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div
      id={`show-comentar-${show.numero}`}
      className="rounded-[2rem] bg-card border border-linha-2 overflow-hidden scroll-mt-6"
    >
      {ultimaAcao?.fotoUrl && (
        <SmartImg src={ultimaAcao.fotoUrl} size={800} alt="" className="w-full aspect-video object-cover" />
      )}
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h5 className="font-black text-sm uppercase tracking-tight">{show.local}</h5>
            <p className="text-[10px] font-bold text-muted-foreground uppercase mt-0.5">
              {show.cidade} · {show.data}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {show.soldOut && (
              <div className="px-2 py-1 bg-fundo-ambar-500-10 border border-linha-ambar-500-20 text-texto-ambar-500 text-[10px] font-black uppercase rounded-lg">
                SOLD OUT
              </div>
            )}
            {isDono && (
              <button
                onClick={onEditar}
                title="Editar post"
                className="size-7 rounded-lg bg-superficie-1 border border-linha text-texto-secundario-4 hover:text-texto-principal grid place-items-center transition"
              >
                <Pencil className="size-3.5" />
              </button>
            )}
          </div>
        </div>

        {ultimaAcao && <p className="text-sm text-texto-principal-90 leading-relaxed">{ultimaAcao.texto}</p>}

        <div className="pt-2 border-t border-linha-2 space-y-2">
          {comentarios === null ? (
            <div className="flex justify-center py-2 opacity-40">
              <Loader2 className="size-4 animate-spin" />
            </div>
          ) : (
            comentarios.map((c, i) => (
              <div key={i} className="flex gap-2 text-xs">
                <span className="font-black text-primary shrink-0">{c.usuario || "Fã"}</span>
                <span className="text-texto-principal-70 break-words">{c.texto}</span>
              </div>
            ))
          )}
          <div className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && enviar()}
              placeholder="Comente e ganhe prestígio..."
              className="flex-1 bg-superficie-1 border border-linha rounded-xl px-3 py-2 text-xs text-texto-principal placeholder-neutral-600"
            />
            <button
              onClick={enviar}
              disabled={enviando || !texto.trim()}
              className="p-2 rounded-xl bg-primary text-primary-foreground disabled:opacity-40 transition"
            >
              <Send className="size-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Todos os 8 tipos garantem sold out — a diferença entre eles é só o tipo de
// conteúdo/narrativa que fica registrado na Central de Notícias, pra não
// ficar repetitivo postar sempre a mesma coisa show após show.
const TIPOS_ACAO: {
  tipo: TourAcaoDia["tipo"];
  label: string;
  icon: React.ReactNode;
  precisaFoto: boolean;
}[] = [
  { tipo: "foto", label: "Foto + resumo", icon: <Camera className="size-5" />, precisaFoto: true },
  {
    tipo: "especial",
    label: "Evento especial",
    icon: <PartyPopper className="size-5" />,
    precisaFoto: true,
  },
  {
    tipo: "entrevista",
    label: "Entrevista rápida",
    icon: <Mic className="size-5" />,
    precisaFoto: false,
  },
  {
    tipo: "interacao",
    label: "Interação com fã",
    icon: <MessageCircle className="size-5" />,
    precisaFoto: false,
  },
  { tipo: "live", label: "Live nas redes", icon: <Radio className="size-5" />, precisaFoto: false },
  { tipo: "colab", label: "Colab surpresa", icon: <Users2 className="size-5" />, precisaFoto: true },
  {
    tipo: "sorteio",
    label: "Sorteio de ingressos VIP",
    icon: <Ticket className="size-5" />,
    precisaFoto: false,
  },
  {
    tipo: "bastidores",
    label: "Bastidores",
    icon: <Clapperboard className="size-5" />,
    precisaFoto: true,
  },
];

function TourActionModal({
  idUnico,
  show,
  telegramId,
  onClose,
  onDone,
}: {
  idUnico: string;
  show: TourShow;
  telegramId: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [tipo, setTipo] = useState<TourAcaoDia["tipo"]>("foto");
  const [texto, setTexto] = useState("");
  const [fotoUrl, setFotoUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  // A foto da ação do dia é exibida em aspect-video (16:9) no feed da
  // turnê, não quadrada — o corte precisa bater com isso.
  const { cropModal: fotoCropModal, cropImage: cropFoto } = useImageCrop({
    targetW: 1280,
    targetH: 720,
    shape: "square",
    title: "Editar foto",
  });

  const config = TIPOS_ACAO.find((t) => t.tipo === tipo)!;

  async function handleUploadFoto(file: File) {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("fileName", file.name);
      formData.append("folderType", "turnes");
      const res = await fetch("/api/gestao/upload", { method: "POST", body: formData });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && data?.data?.fileUrl) setFotoUrl(data.data.fileUrl);
      else setErro("Não deu pra enviar a foto.");
    } catch {
      setErro("Não deu pra enviar a foto.");
    } finally {
      setUploading(false);
    }
  }

  async function enviar() {
    if (!texto.trim()) return setErro("Escreva um resumo/texto pra ação.");
    if (config.precisaFoto && !fotoUrl) return setErro("Adicione uma foto pra esse tipo de ação.");
    setErro("");
    setEnviando(true);
    try {
      const res = await fetch("/api/turnes/acao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          telegramId,
          idUnico,
          showNumero: show.numero,
          tipo,
          texto: texto.trim(),
          fotoUrl,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        haptic.selection();
        onDone();
      } else {
        setErro(data?.error || "Não deu pra registrar a ação.");
      }
    } catch {
      setErro("Não deu pra registrar a ação.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[150] bg-fundo-neutro-950-98 backdrop-blur-3xl flex flex-col animate-in slide-in-from-bottom overflow-hidden">
      <div className="p-4 sm:p-6 border-b border-linha flex items-center justify-between bg-fundo-neutro-900-90 shrink-0">
        <div>
          <span className="text-[10px] font-mono font-black uppercase text-primary/80 block">
            Ação de hoje
          </span>
          <h2 className="text-lg font-black text-texto-sobre-midia">
            {show.local} · {show.cidade}
          </h2>
        </div>
        <button
          onClick={onClose}
          className="p-2.5 rounded-full bg-fundo-neutro-800 hover:bg-fundo-neutro-700 text-texto-secundario-4 hover:text-texto-sobre-midia transition"
        >
          <X className="size-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 pb-32">
        <div>
          <p className="text-[11px] font-black uppercase text-texto-secundario-4 mb-1">
            Escolha A ação de hoje
          </p>
          <p className="text-[11px] text-texto-secundario-2 mb-2">
            Qualquer uma garante sold out — escolha só pelo clima que você quer registrar. Só dá pra fazer
            uma, sem voltar atrás depois.
          </p>
          <div className="grid grid-cols-2 gap-2">
            {TIPOS_ACAO.map((t) => (
              <button
                key={t.tipo}
                onClick={() => setTipo(t.tipo)}
                className={`flex flex-col items-center gap-1.5 p-4 rounded-2xl border transition ${
                  tipo === t.tipo
                    ? "bg-primary/10 border-primary/40 text-primary"
                    : "bg-fundo-neutro-900-60 border-linha-2 text-texto-secundario-3"
                }`}
              >
                {t.icon}
                <span className="text-[11px] font-black uppercase text-center leading-tight">
                  {t.label}
                </span>
              </button>
            ))}
          </div>
        </div>

        {config.precisaFoto && (
          <div>
            <p className="text-[11px] font-black uppercase text-texto-secundario-4 mb-2">Foto</p>
            <div className="flex items-center gap-3">
              <div className="size-16 rounded-xl bg-fundo-neutro-900 border border-linha overflow-hidden shrink-0 grid place-items-center">
                {fotoUrl ? (
                  <SmartImg src={fotoUrl} size={200} alt="" className="size-full object-cover" fallback={<ImagePlus className="size-6 text-texto-neutro-600" />} />
                ) : (
                  <ImagePlus className="size-6 text-texto-neutro-600" />
                )}
              </div>
              <label className="px-4 py-2.5 rounded-xl bg-superficie-1 hover:bg-superficie-2 text-texto-principal text-xs font-black uppercase cursor-pointer transition">
                {uploading ? "Enviando..." : "Escolher foto"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploading}
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (!f) return;
                    const cropped = await cropFoto(f);
                    if (cropped) handleUploadFoto(cropped);
                  }}
                />
              </label>
            </div>
          </div>
        )}

        <div>
          <p className="text-[11px] font-black uppercase text-texto-secundario-4 mb-2">Resumo</p>
          <textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            rows={4}
            placeholder="Conte como foi..."
            className="w-full bg-fundo-neutro-900 border border-linha rounded-xl px-3 py-2.5 text-sm text-texto-principal placeholder-neutral-600 resize-none"
          />
        </div>

        <p className="text-[11px] text-texto-secundario-2">
          Ao publicar como <span className="text-texto-sobre-midia font-black">{config.label}</span>, esse show vira{" "}
          <span className="text-primary font-black">sold out</span> na hora — não dá pra voltar atrás.
        </p>

        {erro && <p className="text-xs text-texto-vermelho-400 font-bold">{erro}</p>}
      </div>

      <div className="p-4 sm:p-6 border-t border-linha bg-fundo-neutro-900-90 shrink-0">
        <button
          onClick={enviar}
          disabled={enviando}
          className="w-full py-3.5 rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground font-black text-sm uppercase tracking-wider transition disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {enviando ? <Loader2 className="size-4 animate-spin" /> : null}
          Publicar
        </button>
      </div>
      {fotoCropModal}
    </div>
  );
}

function EditAcaoModal({
  idUnico,
  show,
  telegramId,
  onClose,
  onDone,
}: {
  idUnico: string;
  show: TourShow;
  telegramId: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const ultimaAcao = show.acoes[show.acoes.length - 1];
  const [texto, setTexto] = useState(ultimaAcao?.texto || "");
  const [fotoUrl, setFotoUrl] = useState(ultimaAcao?.fotoUrl || "");
  const [uploading, setUploading] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  // A foto da ação do dia é exibida em aspect-video (16:9) no feed da
  // turnê, não quadrada — o corte precisa bater com isso.
  const { cropModal: fotoCropModal, cropImage: cropFoto } = useImageCrop({
    targetW: 1280,
    targetH: 720,
    shape: "square",
    title: "Editar foto",
  });

  async function handleUploadFoto(file: File) {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("fileName", file.name);
      formData.append("folderType", "turnes");
      const res = await fetch("/api/gestao/upload", { method: "POST", body: formData });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && data?.data?.fileUrl) setFotoUrl(data.data.fileUrl);
      else setErro("Não deu pra enviar a foto.");
    } catch {
      setErro("Não deu pra enviar a foto.");
    } finally {
      setUploading(false);
    }
  }

  async function salvar() {
    if (!texto.trim()) return setErro("Escreva um resumo/texto pra ação.");
    setErro("");
    setEnviando(true);
    try {
      const res = await fetch("/api/turnes/acao/editar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          telegramId,
          idUnico,
          showNumero: show.numero,
          texto: texto.trim(),
          fotoUrl,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        haptic.selection();
        onDone();
      } else {
        setErro(data?.error || "Não deu pra salvar a edição.");
      }
    } catch {
      setErro("Não deu pra salvar a edição.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[150] bg-fundo-neutro-950-98 backdrop-blur-3xl flex flex-col animate-in slide-in-from-bottom overflow-hidden">
      <div className="p-4 sm:p-6 border-b border-linha flex items-center justify-between bg-fundo-neutro-900-90 shrink-0">
        <div>
          <span className="text-[10px] font-mono font-black uppercase text-primary/80 block">
            Editar post
          </span>
          <h2 className="text-lg font-black text-texto-sobre-midia">
            {show.local} · {show.cidade}
          </h2>
        </div>
        <button
          onClick={onClose}
          className="p-2.5 rounded-full bg-fundo-neutro-800 hover:bg-fundo-neutro-700 text-texto-secundario-4 hover:text-texto-sobre-midia transition"
        >
          <X className="size-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 pb-32">
        <div>
          <p className="text-[11px] font-black uppercase text-texto-secundario-4 mb-2">Foto (opcional)</p>
          <div className="flex items-center gap-3">
            <div className="size-16 rounded-xl bg-fundo-neutro-900 border border-linha overflow-hidden shrink-0 grid place-items-center">
              {fotoUrl ? (
                <SmartImg src={fotoUrl} size={200} alt="" className="size-full object-cover" fallback={<ImagePlus className="size-5 text-texto-neutro-600" />} />
              ) : (
                <ImagePlus className="size-5 text-texto-neutro-600" />
              )}
            </div>
            <label className="px-4 py-2 rounded-xl bg-fundo-neutro-800 hover:bg-fundo-neutro-700 text-texto-sobre-midia text-xs font-bold uppercase tracking-wide cursor-pointer transition">
              {uploading ? <Loader2 className="size-4 animate-spin" /> : fotoUrl ? "Trocar" : "Escolher"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={uploading}
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  const cropped = await cropFoto(f);
                  if (cropped) handleUploadFoto(cropped);
                }}
              />
            </label>
          </div>
        </div>

        <div>
          <p className="text-[11px] font-black uppercase text-texto-secundario-4 mb-2">Texto</p>
          <textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            rows={6}
            placeholder="O que rolou nesse show..."
            className="w-full bg-fundo-neutro-900 border border-linha rounded-2xl px-4 py-3 text-sm text-texto-principal placeholder-neutral-600 focus:outline-none focus:border-primary/40 resize-none"
          />
        </div>

        {erro && <p className="text-xs text-destructive">{erro}</p>}
      </div>

      <div className="p-4 sm:p-6 border-t border-linha bg-fundo-neutro-900-90 shrink-0">
        <button
          onClick={salvar}
          disabled={enviando || uploading}
          className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground font-black uppercase tracking-wide text-sm flex items-center justify-center gap-2 disabled:opacity-50 transition"
        >
          {enviando && <Loader2 className="size-4 animate-spin" />}
          Salvar edição
        </button>
      </div>
      {fotoCropModal}
    </div>
  );
}

function EditTourInfoModal({
  idUnico,
  nomeTurne,
  capaUrl: capaUrlAtual,
  telegramId,
  onClose,
  onDone,
}: {
  idUnico: string;
  nomeTurne: string;
  capaUrl: string;
  telegramId: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [nome, setNome] = useState(nomeTurne);
  const [capaUrl, setCapaUrl] = useState(capaUrlAtual);
  const [uploading, setUploading] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  // Card de turnê na listagem exibe a capa em aspect-[16/8.5], não 16:9 —
  // o corte precisa bater com essa proporção exata.
  const { cropModal: capaCropModal, cropImage: cropCapa } = useImageCrop({
    targetW: 1280,
    targetH: 680,
    shape: "square",
    title: "Editar capa da turnê",
  });

  async function handleUploadCapa(file: File) {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("fileName", file.name);
      formData.append("folderType", "turnes");
      const res = await fetch("/api/gestao/upload", { method: "POST", body: formData });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && data?.data?.fileUrl) setCapaUrl(data.data.fileUrl);
      else setErro("Não deu pra enviar a capa.");
    } catch {
      setErro("Não deu pra enviar a capa.");
    } finally {
      setUploading(false);
    }
  }

  async function salvar() {
    if (!nome.trim()) return setErro("Dê um nome pra turnê.");
    setErro("");
    setEnviando(true);
    try {
      const res = await fetch("/api/turnes/editar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          telegramId,
          idUnico,
          nomeTurne: nome.trim(),
          capaUrl,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        haptic.selection();
        onDone();
      } else {
        setErro(data?.error || "Não deu pra salvar as alterações.");
      }
    } catch {
      setErro("Não deu pra salvar as alterações.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[150] bg-fundo-neutro-950-98 backdrop-blur-3xl flex flex-col animate-in slide-in-from-bottom overflow-hidden">
      <div className="p-4 sm:p-6 border-b border-linha flex items-center justify-between bg-fundo-neutro-900-90 shrink-0">
        <div>
          <span className="text-[10px] font-mono font-black uppercase text-primary/80 block">
            Editar turnê
          </span>
          <h2 className="text-lg font-black text-texto-sobre-midia">Título e capa</h2>
        </div>
        <button
          onClick={onClose}
          className="p-2.5 rounded-full bg-fundo-neutro-800 hover:bg-fundo-neutro-700 text-texto-secundario-4 hover:text-texto-sobre-midia transition"
        >
          <X className="size-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 pb-32">
        <div>
          <p className="text-[11px] font-black uppercase text-texto-secundario-4 mb-2">Capa</p>
          <label className="block aspect-video w-full rounded-2xl bg-fundo-neutro-900 border border-linha overflow-hidden cursor-pointer relative">
            {capaUrl ? (
              <SmartImg
                src={capaUrl}
                size={800}
                alt=""
                className="w-full h-full object-cover"
                fallback={
                  <div className="w-full h-full grid place-items-center">
                    <ImagePlus className="size-8 text-texto-neutro-600" />
                  </div>
                }
              />
            ) : (
              <div className="w-full h-full grid place-items-center">
                <ImagePlus className="size-8 text-texto-neutro-600" />
              </div>
            )}
            {uploading && (
              <div className="absolute inset-0 bg-veu-60 grid place-items-center">
                <Loader2 className="size-6 animate-spin text-texto-sobre-midia" />
              </div>
            )}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={uploading}
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                const cropped = await cropCapa(f);
                if (cropped) handleUploadCapa(cropped);
              }}
            />
          </label>
        </div>

        <div>
          <p className="text-[11px] font-black uppercase text-texto-secundario-4 mb-2">Nome da turnê</p>
          <input
            type="text"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            className="w-full bg-fundo-neutro-900 border border-linha rounded-2xl px-4 py-3 text-sm text-texto-principal placeholder-neutral-600 focus:outline-none focus:border-primary/40"
          />
        </div>

        {erro && <p className="text-xs text-destructive">{erro}</p>}
      </div>

      <div className="p-4 sm:p-6 border-t border-linha bg-fundo-neutro-900-90 shrink-0">
        <button
          onClick={salvar}
          disabled={enviando || uploading}
          className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground font-black uppercase tracking-wide text-sm flex items-center justify-center gap-2 disabled:opacity-50 transition"
        >
          {enviando && <Loader2 className="size-4 animate-spin" />}
          Salvar alterações
        </button>
      </div>
      {capaCropModal}
    </div>
  );
}
