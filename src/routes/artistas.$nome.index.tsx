import { SalvarSoNoBeta } from "@/components/Catalogo/beta/BotaoSalvar";
import { useVoltarSeguro } from "@/hooks/useVoltarSeguro";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  forwardRef,
  useImperativeHandle,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  ChevronLeft,
  ChevronRight,
  Mic2,
  Film,
  Disc3,
  Wallet,
  Trophy,
  Briefcase,
  X,
  Loader2,
  Building2,
  FileX,
  FileText,
  TrendingUp,
  Lock,
  User,
  Music,
  Video,
  Users2,
  Instagram,
  Star,
  Sparkles,
  Play,
  Image as ImageIcon,
  Camera,
  Globe,
  Check,
  RefreshCw,
} from "lucide-react";
import { useTelegramUser } from "@/lib/telegram";
import { isAdminLogin } from "@/components/LoginScreen";
import { listarPaisesFoco } from "@/lib/focoMusica";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import {
  api,
  fmtEC,
  fmtMoney,
  driveImg,
  lerPerfilArtista,
  salvarPerfilArtista,
  listarGenerosArtistas,
  atualizarArtistasDaPlanilha,
  type Artist,
  type AlbumPayload,
  type Projeto,
  type NivelJogador,
  type ArtistaPerfil,
} from "@/lib/api";
import { SmartImg } from "@/components/SmartImg";
import { AwardBadge } from "@/components/AwardBadge";
import { useImageCrop } from "@/hooks/use-image-crop";
import { getHOFProfile, type HOFProfile } from "@/lib/charts";
import { notify } from "@/lib/notify";
import { useEmpirePlayer } from "@/components/EmpirePlay/PlayerContext";
import { toPlayableTrack, toPlayableVideo } from "@/components/EmpirePlay/mappers";
import { renderRichText } from "@/lib/richText";
import { RichTextToolbar } from "@/components/EmpirePlay/RichTextToolbar";
import { useDragScroll } from "@/hooks/useDragScroll";
import { StickyScrollArrowLeft, StickyScrollArrowRight } from "@/components/StickyScrollArrows";

export const Route = createFileRoute("/artistas/$nome/")({
  // ?aba=gestao abre direto na aba Gestão (ex.: aviso "Complete o perfil" da Gestão do jogador).
  validateSearch: (s: Record<string, unknown>): { aba?: "gestao" } => ({
    aba: s.aba === "gestao" ? "gestao" : undefined,
  }),
  component: ArtistDashboard,
});

type TabId = "geral" | "discografia" | "musicas" | "videos" | "charts" | "awards" | "tours" | "social" | "gestao";

// Um único item de discografia, seja qual for a fonte (álbum próprio via
// Gestao, publicado no catálogo Empire Play, ou legado/antigo) — mostrados
// juntos, sem separação por origem, e contados como um só total.
interface DiscoItem {
  key: string;
  titulo: string;
  capa_url?: string;
  kind: "catalogo" | "legado";
  id: string;
  // ISO (yyyy-mm-dd) quando dá pra resolver a data de lançamento — usado só
  // pra ordenar a lista (mais recente primeiro). Ausente quando o dado de
  // origem não tem data confiável.
  dataIso?: string;
}

// Aceita tanto "dd/mm/yyyy" (álbuns antigos/legados) quanto um ISO já pronto
// (yyyy-mm-dd, vindo de /api/empire-play/albuns) — devolve sempre ISO pra
// comparação direta por string.
function paraDataIso(value: string | undefined | null): string | undefined {
  if (!value) return undefined;
  const v = value.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
  const m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    const [, d, mo, y] = m;
    return `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  return undefined;
}

function ArtistDashboard() {
  const voltar = useVoltarSeguro("/empire-play");
  const { nome } = Route.useParams();
  const { aba } = Route.useSearch();
  const { user, ready } = useTelegramUser();
  const [artist, setArtist] = useState<Artist | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  // Admin (mesma regra das outras telas: id histórico ou tipo_de_perfil = Admin)
  // também vê a aba Gestão — nacionalidade liberada e "Atualizar a partir da planilha".
  const [isAdmin] = useState(() => isAdminLogin());
  const podeGestao = isOwner || isAdmin;
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>(aba === "gestao" ? "gestao" : "geral");
  const abasRef = useRef<HTMLElement>(null);
  const abasScroll = useDragScroll<HTMLDivElement>();
  const [modal, setModal] = useState<null | "rescisao" | "foto" | "biografia" | "capa">(null);
  const [discografia, setDiscografia] = useState<DiscoItem[]>([]);
  const [tourData, setTourData] = useState<any>(null);
  const [responsavelNivel, setResponsavelNivel] = useState<NivelJogador | null>(null);
  // Capa (banner) do topo do perfil — separada da foto do artista, editável
  // só pelo dono (ver CapaModal). Cai pra artist.foto quando nenhuma das
  // duas foi definida, pra não ficar sem imagem nenhuma no header. Duas
  // versões porque a área do topo é bem mais larga (~banner) no desktop do
  // que no celular — uma imagem só ficava cortada/esticada numa das duas.
  const [capaPerfilDesktop, setCapaPerfilDesktop] = useState<string>("");
  const [capaPerfilMobile, setCapaPerfilMobile] = useState<string>("");

  // Discografia unificada — junta álbuns próprios (Gestao), catálogo Empire
  // Play e álbuns legados numa lista só, deduplicada por título, pra contar
  // e exibir tudo junto sem separação de origem.
  useEffect(() => {
    let alive = true;
    const normNome = decodeURIComponent(nome || "").trim().toLowerCase();
    const chave = (t: string) => t.trim().toLowerCase();

    Promise.all([
      fetch(`/api/empire-play/albuns`).then((r) => r.json()).catch(() => null),
      api.listarAlbunsAntigos().catch(() => []),
    ]).then(([catalogoRes, legados]) => {
      if (!alive) return;
      const catalogo = Array.isArray(catalogoRes?.data) ? catalogoRes.data : [];
      const catalogoDoArtista = catalogo.filter(
        (a: any) => (a.artist || a.artista || "").trim().toLowerCase() === normNome,
      );
      const legadosDoArtista = legados.filter((a) => a.artista.trim().toLowerCase() === normNome);

      const vistos = new Set<string>();
      const items: DiscoItem[] = [];

      for (const a of catalogoDoArtista) {
        const titulo = a.title || a.titulo || "";
        const k = chave(titulo);
        if (!titulo || vistos.has(k)) continue;
        vistos.add(k);
        items.push({
          key: `c-${a.id}`,
          titulo,
          capa_url: a.coverUrl || a.cover || a.capa_url || a.capa_do_album || a.capa,
          kind: "catalogo",
          id: a.id,
          dataIso: paraDataIso(a.releaseDateIso || a.releaseDate),
        });
      }
      for (const a of legadosDoArtista) {
        const k = chave(a.titulo);
        if (vistos.has(k)) continue;
        vistos.add(k);
        items.push({
          key: `l-${a.id}`,
          titulo: a.titulo,
          capa_url: a.capa_url,
          kind: "legado",
          id: a.id,
          dataIso: paraDataIso(a.data),
        });
      }
      // Antes ficava na ordem crua de chegada (catálogo inteiro, depois
      // todos os legados no final, sem meio-termo) — agora tudo entra numa
      // única ordem por data de lançamento, mais recente primeiro; sem data
      // confiável vai pro final, na ordem em que chegou.
      items.sort((a, b) => {
        if (a.dataIso && b.dataIso) return b.dataIso.localeCompare(a.dataIso);
        if (a.dataIso) return -1;
        if (b.dataIso) return 1;
        return 0;
      });
      setDiscografia(items);
    });
    return () => {
      alive = false;
    };
  }, [nome]);

  useEffect(() => {
    if (!ready) return;
    setLoading(true);

    const safeNome = decodeURIComponent(nome || "")
      .trim()
      .toLowerCase();

    Promise.all([
      // Carrega TODOS os artistas para permitir visualizar qualquer perfil
      api.listarTodos().catch(() => []),
      api.listTours(safeNome).catch(() => []),
      // Carrega artistas do usuário para verificar propriedade
      user && user.id !== "guest" ? api.meusArtistas(user.id).catch(() => []) : Promise.resolve([]),
    ]).then(([allArtists, toursList, myArtists]) => {
      // Encontra o artista na lista completa
      const art = (allArtists as Artist[]).find((a) => a.nome?.trim().toLowerCase() === safeNome) || null;
      setArtist(art);

      // Verifica se o artista pertence ao usuário logado
      const mine = (myArtists as Artist[]).some((a) => a.nome?.trim().toLowerCase() === safeNome);
      setIsOwner(mine);

      // Nível/prestígio fica associado ao jogador responsável, não ao
      // artista — busca o nível de quem é dono, se tiver telegram_id salvo.
      if (art?.telegram_id) {
        api.meuNivel({ telegramId: art.telegram_id }).then(setResponsavelNivel).catch(() => setResponsavelNivel(null));
      }

      // Busca dados de turnê
      const tList = (toursList as any[]).find((t) => t.artista?.trim().toLowerCase() === safeNome);
      if (tList) {
        setTourData({
          titulo: tList.titulo || "The Empire Tour",
          realizados: Number(tList.show_atual || 0),
          total: Number(tList.total_shows || 0),
          status: tList.status || "Em andamento",
        });
      } else if (art && art.tour_info) {
        let info: any = art.tour_info;
        if (typeof info === "string") {
          try {
            info = JSON.parse(
              info
                .trim()
                .replace(/^"+|"+$/g, "")
                .replace(/\\"/g, '"'),
            );
          } catch {
            info = {};
          }
        }
        if (info.titulo) {
          setTourData({
            titulo: info.titulo,
            realizados: Number(info.shows_realizados || info.realizados || 0),
            total: Number(info.qtd || info.shows || 0),
            status: info.status || "Em andamento",
          });
        }
      }

      setLoading(false);

      if (art?.nome) {
        api.getArtistInfo(art.nome).then((info) => {
          if (info?.capa) setCapaPerfilDesktop(info.capa);
          if (info?.capaMobile) setCapaPerfilMobile(info.capaMobile);
        });
      }
    });
  }, [ready, user, nome]);

  const TABS = useMemo(() => {
    const base: { id: TabId; label: string }[] = [
      { id: "geral", label: "Visão Geral" },
      { id: "discografia", label: "Discografia" },
      { id: "musicas", label: "Músicas" },
      { id: "videos", label: "Vídeos" },
      { id: "charts", label: "Charts" },
      { id: "awards", label: "Awards" },
      { id: "tours", label: "Turnês & Projetos" },
      { id: "social", label: "Social" },
    ];
    if (podeGestao) {
      base.push({ id: "gestao", label: "Gestão" });
    }
    return base;
  }, [podeGestao]);

  // Chegou com ?aba=gestao: rola até as abas; sem permissão, volta pra Visão Geral.
  useEffect(() => {
    if (loading || aba !== "gestao") return;
    if (!podeGestao) {
      setActiveTab((t) => (t === "gestao" ? "geral" : t));
      return;
    }
    // Gestão é a última aba: rola a fileira até o fim pra ela aparecer
    // inteira. A seta da esquerda só surge depois da rolagem e alarga a
    // fileira, então rola de novo nos quadros seguintes (o espaçador no fim
    // da fileira impede a seta/gradiente da direita de cobrir a aba).
    const fileira = abasRef.current?.querySelector<HTMLElement>("[data-abas]");
    const rolarAteOFim = () => {
      if (fileira) fileira.scrollLeft = fileira.scrollWidth;
    };
    rolarAteOFim();
    const quadro = requestAnimationFrame(() => requestAnimationFrame(rolarAteOFim));
    const tempo = window.setTimeout(rolarAteOFim, 250);
    abasRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    return () => {
      cancelAnimationFrame(quadro);
      window.clearTimeout(tempo);
    };
  }, [loading, aba, podeGestao]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[80vh]">
        <Loader2 className="size-10 animate-spin text-primary" />
        <p className="mt-4 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
          Sincronizando Artista...
        </p>
      </div>
    );
  }

  if (!artist) {
    return (
      <main className="flex-1 mx-auto w-full max-w-2xl px-4 pt-6">
        <button
          onClick={voltar}
          className="inline-flex items-center gap-1 text-muted-foreground mb-4"
        >
          <ChevronLeft className="size-4" /> Voltar
        </button>
        <div className="py-20 text-center">
          <FileX className="size-12 text-muted-foreground/20 mx-auto mb-4" />
          <p className="font-black uppercase italic tracking-tighter">Artista não encontrado no império.</p>
        </div>
      </main>
    );
  }

  return (
    // Sem isso, em telas largas de desktop o perfil ocupava a largura toda
    // da viewport (sem o max-w-5xl mx-auto que o resto do app usa, ex.
    // empire-play.tsx) — tudo esticado além da resolução buscada, deixando
    // header, avatar e capas de álbum borrados mesmo com driveImg já
    // pedindo alta resolução.
    <main className="flex-1 pb-24 bg-background max-w-5xl mx-auto">
      {/* Visual Header */}
      <div className="relative h-[30vh] min-h-[240px] overflow-hidden">
        {capaPerfilDesktop || capaPerfilMobile ? (
          <>
            {/* Capa própria do artista: o upload já vem recortada no
                Estúdio de Capa (arrastar-pra-posicionar + zoom) no tamanho
                exato dessa área — por isso object-cover simples já basta,
                sem sobrar espaço vazio nem cortar a arte sem querer (quem
                escolhe o enquadramento é o próprio jogador, no upload). */}
            <SmartImg
              src={capaPerfilDesktop || capaPerfilMobile}
              size={1600}
              className="hidden sm:block w-full h-full object-cover"
              alt=""
            />
            <SmartImg
              src={capaPerfilMobile || capaPerfilDesktop}
              size={1200}
              className="sm:hidden w-full h-full object-cover"
              alt=""
            />
            {/* Faixa escura só embaixo, o suficiente pra manter nome/badges
                legíveis por cima de qualquer imagem — sem escurecer a capa
                inteira como no fallback com a foto do artista. */}
            <div className="absolute inset-x-0 bottom-0 h-[45%] bg-gradient-to-t from-background to-transparent" />
          </>
        ) : (
          <>
            <SmartImg
              src={artist.foto}
              size={1600}
              className="w-full h-full object-cover object-top scale-105 opacity-60 transition-opacity duration-700"
              alt=""
            />
            <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-transparent" />
          </>
        )}
        {isOwner && (
          <button
            onClick={() => setModal("capa")}
            className="absolute top-6 right-6 z-30 size-12 rounded-2xl bg-veu-40 backdrop-blur-xl border border-linha flex items-center justify-center shadow-2xl active:scale-90 transition-transform"
            title="Trocar capa do perfil"
          >
            <ImageIcon className="size-5 text-texto-sobre-midia" />
          </button>
        )}

        <button
          onClick={voltar}
          className="absolute top-6 left-6 z-30 size-12 rounded-2xl bg-veu-40 backdrop-blur-xl border border-linha flex items-center justify-center shadow-2xl active:scale-90 transition-transform"
        >
          <ChevronLeft className="size-6 text-texto-sobre-midia" />
        </button>

        {/* Badge: artista de outro jogador */}
        {!isOwner && (
          <div className="absolute top-6 right-6 z-30 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-veu-50 backdrop-blur-xl border border-linha">
            <Lock className="size-3 text-texto-sobre-midia-50" />
            <span className="text-[10px] font-black uppercase tracking-widest text-texto-sobre-midia-50">Visualização</span>
          </div>
        )}

        {/* Info Overlay */}
        <div className="absolute inset-x-6 bottom-6 z-20">
          <div className="flex items-end gap-4">
            <div className="relative shrink-0">
              <div className="size-24 rounded-full overflow-hidden border-2 border-primary/30 shadow-2xl bg-secondary">
                <SmartImg
                  src={artist.foto}
                  size={400}
                  className="w-full h-full object-cover object-top"
                  alt={artist.nome}
                />
              </div>
              {isOwner && (
                <button
                  onClick={() => setModal("foto")}
                  className="absolute -bottom-1 -right-1 size-7 rounded-full bg-primary text-primary-foreground grid place-items-center border-2 border-background active:scale-90 transition-transform"
                  title="Trocar foto do artista"
                >
                  <Camera className="size-3.5" />
                </button>
              )}
            </div>
            <div className="flex-1 min-w-0 pb-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="px-1.5 py-0.5 rounded-full bg-primary/20 text-primary text-[10px] font-black uppercase tracking-widest border border-primary/20 leading-none">
                  {artist.gravadora}
                </span>
                {artist.genero &&
                  !/GMT|\d{4}.*\d{2}:\d{2}|^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)/i.test(String(artist.genero)) && (
                    <span className="text-[11px] font-black text-texto-principal-50 uppercase tracking-widest italic">
                      {artist.genero}
                    </span>
                  )}
              </div>
              <h1 className="text-xl sm:text-2xl font-black italic uppercase tracking-tighter leading-tight mb-1 drop-shadow-xl break-words flex items-center gap-1.5">
                {artist.nome}
                <VerifiedBadge className="size-4 sm:size-5 shrink-0 not-italic" />
              </h1>
              <div className="flex items-center gap-2">
                <div
                  className={`size-1.5 rounded-full ${
                    artist.status === "Livre" ? "bg-primary animate-pulse" : "bg-fundo-amarelo-500"
                  }`}
                />
                <span className="text-[10px] font-black text-texto-sobre-midia-70 uppercase tracking-widest">{artist.status}</span>
              </div>
              <SalvarSoNoBeta item={{ tipo: "artista", ref: artist.nome, titulo: artist.nome, capa: artist.foto || null }} />
            </div>
          </div>
        </div>
      </div>

      <div className="px-6 space-y-6 relative z-20 -mt-2">
        {/* ── Core Stats: Fortuna + Fadiga (sem prestígio — isso é do jogador, ver card do Responsável) ── */}
        {/* Empire Coin (E$C) removido daqui por enquanto, a pedido do usuário. */}
        <div className="grid grid-cols-2 gap-2">
          {artist.fortuna_total !== null && (
            <StatCardV2
              label="Fortuna Total"
              value={fmtMoney(artist.fortuna_total)}
              icon={<Briefcase className="size-3.5" />}
            />
          )}
          {artist.fortuna_vendas !== null && (
            <StatCardV2
              label="Fortuna Vendas"
              value={fmtMoney(artist.fortuna_vendas)}
              icon={<Wallet className="size-3.5" />}
            />
          )}
          {artist.fortuna_turnes !== null && (
            <StatCardV2
              label="Fortuna Turnês"
              value={fmtMoney(artist.fortuna_turnes)}
              icon={<Building2 className="size-3.5" />}
            />
          )}
        </div>

        {/* ── Responsável: prestígio/nível do JOGADOR dono, não do artista ── */}
        {responsavelNivel?.nivelAtual && (
          <div className="p-4 rounded-[1.8rem] bg-superficie-1 backdrop-blur-md border border-linha flex items-center gap-4">
            <div className="size-11 rounded-xl bg-fundo-ambar-500-15 text-texto-ambar-400 grid place-items-center shrink-0">
              <Trophy className="size-5" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/60">
                Responsável — Nível {responsavelNivel.nivelAtual.nivel}
              </div>
              <div className="text-sm font-black truncate">{responsavelNivel.nivelAtual.nome}</div>
            </div>
            <div className="text-xs font-black text-texto-ambar-400 shrink-0">{responsavelNivel.prestigioAtual} pts</div>
          </div>
        )}

        {/* ── Ações rápidas — apenas para o dono do artista ── */}
        {isOwner && (
          <div className="grid grid-cols-3 gap-3">
            <QuickAction icon={<Disc3 className="size-6 text-texto-roxo-400" />} label="Álbum" id="btn-album" to="/empire-play/gestao" params={{ tab: "album", nome: artist.nome }} />
            <QuickAction icon={<Mic2 className="size-6 text-texto-esmeralda-400" />} label="Turnê" id="btn-tour" to="/tours" />
            <QuickAction icon={<Film className="size-6 text-texto-azul-400" />} label="Cinema" id="btn-cinema" to="/acoes/cinema" params={{ nome: artist.nome }} />
          </div>
        )}

        {/* ── Abas do mega perfil ── */}
        <section ref={abasRef} className="scroll-mt-4">
          <div className="relative mb-6">
            <div
              ref={abasScroll.ref}
              data-abas
              className="flex gap-1 p-1 bg-card rounded-[1.5rem] border border-linha-2 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden cursor-grab active:cursor-grabbing select-none"
            >
              <StickyScrollArrowLeft show={abasScroll.canScrollLeft} onClick={() => abasScroll.scrollByAmount(-1)} />
              <StickyScrollArrowRight show={abasScroll.canScrollRight} onClick={() => abasScroll.scrollByAmount(1)} />
              {TABS.map((t) => (
                <TabButton key={t.id} active={activeTab === t.id} onClick={() => setActiveTab(t.id)}>
                  {t.label}
                </TabButton>
              ))}
              {/* Folga no fim: rolada até o fim, a última aba (Gestão) fica
                  inteira, sem a seta/gradiente da direita por cima. */}
              <div aria-hidden="true" className="shrink-0 w-8" />
            </div>
            {/* Sinaliza que há mais abas pra rolar — sem isso não fica óbvio
                que existe mais conteúdo além do que já está visível. */}
            {abasScroll.canScrollRight && (
              <>
                <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 rounded-r-[1.5rem] bg-gradient-to-l from-card to-transparent" />
                <ChevronRight className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 size-4 text-muted-foreground/60" />
              </>
            )}
          </div>
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            {activeTab === "geral" && <GeralTab artist={artist} discografia={discografia} tourData={tourData} />}
            {activeTab === "discografia" && (
              <DiscografiaTab nome={artist.nome} discografia={discografia} isOwner={isOwner} />
            )}
            {activeTab === "musicas" && <MusicasTab nome={artist.nome} />}
            {activeTab === "videos" && <VideosTab nome={artist.nome} />}
            {activeTab === "charts" && <ChartsTab nome={artist.nome} />}
            {activeTab === "awards" && <AwardsTab nome={artist.nome} />}
            {activeTab === "tours" && <ToursProjetosTab nome={artist.nome} tourData={tourData} isOwner={isOwner} />}
            {activeTab === "social" && <SocialTab nome={artist.nome} />}
            {podeGestao && activeTab === "gestao" && (
              <GestaoTab nome={artist.nome} isOwner={isOwner} isAdmin={isAdmin} onAction={setModal} />
            )}
          </div>
        </section>
      </div>

      {isOwner && modal === "rescisao" && <RescisaoModal nome={artist.nome} onClose={() => setModal(null)} />}
      {isOwner && modal === "foto" && (
        <FotoModal nome={artist.nome} onClose={() => setModal(null)} onDone={() => window.location.reload()} />
      )}
      {isOwner && modal === "biografia" && (
        <BiografiaModal nome={artist.nome} onClose={() => setModal(null)} />
      )}
      {isOwner && modal === "capa" && (
        <CapaModal
          nome={artist.nome}
          onClose={() => setModal(null)}
          onDone={(urls) => {
            if (urls.capaUrl) setCapaPerfilDesktop(urls.capaUrl);
            if (urls.capaMobileUrl) setCapaPerfilMobile(urls.capaMobileUrl);
          }}
        />
      )}
    </main>
  );
}

// ---------- Aba: Visão Geral ----------
function GeralTab({ artist, discografia, tourData }: { artist: Artist; discografia: DiscoItem[]; tourData: any }) {
  const [hof, setHof] = useState<HOFProfile | null | undefined>(undefined);
  const [biografia, setBiografia] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getHOFProfile(artist.nome).then((d) => alive && setHof(d));
    api.getArtistInfo(artist.nome).then((info) => alive && setBiografia(info?.biografia || null));
    return () => { alive = false; };
  }, [artist.nome]);

  const n1Total = hof
    ? [hof.n1_hot100, hof.n1_spotify, hof.n1_youtube, hof.n1_bb200]
        .map((v) => Number(v) || 0)
        .reduce((a, b) => a + b, 0)
    : 0;

  return (
    <div className="space-y-4">
      {biografia && (
        <div className="p-4 rounded-2xl bg-white/[0.02] border border-linha-2">
          <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap break-words">
            {renderRichText(biografia)}
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <MiniStat icon={<Disc3 className="size-4" />} label="Álbuns" value={String(discografia.length)} />
        <MiniStat icon={<Users2 className="size-4" />} label="Seguidores" value={String(artist.seguidores || 0)} />
      </div>

      {hof === undefined ? (
        <div className="h-16 rounded-2xl bg-card animate-pulse" />
      ) : hof && n1Total > 0 ? (
        <div className="p-4 rounded-2xl bg-fundo-ambar-500-10 border border-linha-ambar-500-20 flex items-center gap-3">
          <Trophy className="size-6 text-texto-ambar-400 shrink-0" />
          <div>
            <div className="text-sm font-black">{n1Total} #1{n1Total > 1 ? "s" : ""} no Hall of Fame</div>
            <div className="text-xs text-muted-foreground">Veja o detalhe na aba Charts</div>
          </div>
        </div>
      ) : null}

      {tourData ? (
        <div className="p-4 rounded-2xl bg-white/[0.02] border border-linha-2">
          <div className="flex items-center gap-2 mb-1">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
            </span>
            <span className="text-[10px] font-black uppercase tracking-widest text-primary">Turnê em andamento</span>
          </div>
          <p className="text-sm font-bold">{tourData.titulo}</p>
          <p className="text-xs text-muted-foreground">{tourData.realizados}/{tourData.total} shows — {tourData.status}</p>
        </div>
      ) : null}
    </div>
  );
}

function MiniStat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="p-3 rounded-2xl bg-white/[0.02] border border-linha-2 flex items-center gap-2.5">
      <div className="size-8 rounded-lg bg-superficie-1 text-muted-foreground grid place-items-center shrink-0">{icon}</div>
      <div className="min-w-0">
        <div className="text-sm font-black truncate">{value}</div>
        <div className="text-[9px] uppercase tracking-widest text-muted-foreground/60 truncate">{label}</div>
      </div>
    </div>
  );
}

// ---------- Aba: Discografia (só álbuns) ----------
function DiscografiaTab({
  nome,
  discografia,
  isOwner,
}: {
  nome: string;
  discografia: DiscoItem[];
  isOwner: boolean;
}) {
  return (
    <section>
      <div className="flex items-center justify-between mb-4 px-1">
        <h2 className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Discografia</h2>
        {isOwner && (
          <Link to="/empire-play/gestao" search={{ nome }} className="size-9 rounded-xl bg-primary/10 text-primary grid place-items-center active:scale-90 transition-transform">
            <Disc3 className="size-4" />
          </Link>
        )}
      </div>
      {discografia.length === 0 ? (
        <div className="p-8 rounded-[2.5rem] border border-dashed border-linha-2 text-center">
          <p className="text-[10px] text-muted-foreground font-black uppercase tracking-widest italic opacity-40">Nenhum álbum registrado ainda</p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-4">
          {discografia.map((a) => {
            const inner = (
              <>
                <div className="aspect-square rounded-[2rem] overflow-hidden bg-secondary shadow-lg border border-linha-2 grid place-items-center">
                  {a.capa_url ? (
                    <SmartImg src={a.capa_url} size={300} alt={a.titulo} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" fallback={<Disc3 className="size-8 text-muted-foreground" />} />
                  ) : (
                    <Disc3 className="size-8 text-muted-foreground" />
                  )}
                </div>
                <p className="mt-2 text-[10px] font-black uppercase tracking-tight text-center truncate">{a.titulo}</p>
              </>
            );
            if (a.kind === "legado") {
              return (
                <Link key={a.key} to="/empire-play/albuns-antigos/$id" params={{ id: a.id }} className="group">
                  {inner}
                </Link>
              );
            }
            return (
              <Link key={a.key} to="/empire-play/forum" search={{ tab: "albuns", id: a.id }} className="group">
                {inner}
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

// ---------- Aba: Músicas ----------
function MusicasTab({ nome }: { nome: string }) {
  const { playSong } = useEmpirePlayer();
  const [musicas, setMusicas] = useState<any[] | null>(null);

  useEffect(() => {
    let alive = true;
    setMusicas(null);
    fetch(`/api/empire-play/musicas?artist=${encodeURIComponent(nome)}`)
      .then((r) => r.json())
      .catch(() => null)
      .then((m) => alive && setMusicas(Array.isArray(m?.data) ? m.data : []));
    return () => { alive = false; };
  }, [nome]);

  return (
    <section>
      <h2 className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground mb-4 px-1 flex items-center gap-1.5">
        <Music className="size-3.5" /> Músicas no catálogo
      </h2>
      {musicas === null ? (
        <div className="h-14 rounded-2xl bg-card animate-pulse" />
      ) : musicas.length === 0 ? (
        <p className="text-[10px] text-muted-foreground italic px-1">Nenhuma música no catálogo ainda.</p>
      ) : (
        <div className="space-y-1.5">
          {musicas.map((m, i) => {
            return (
              <button
                key={i}
                onClick={() => playSong(toPlayableTrack(m), musicas.map(toPlayableTrack))}
                className="w-full flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.02] border border-linha-2 hover:bg-white/[0.05] transition-colors text-left"
              >
                <div className="size-9 rounded-lg overflow-hidden bg-secondary shrink-0 grid place-items-center">
                  {m.coverUrl ? <SmartImg src={m.coverUrl} alt="" className="w-full h-full object-cover" fallback={<Music className="size-4 text-muted-foreground" />} /> : <Music className="size-4 text-muted-foreground" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium break-words leading-tight">{m.title || m.titulo || "—"}</p>
                  {m.displayArtists && (
                    <p className="text-[11px] text-muted-foreground break-words mt-0.5">{m.displayArtists}</p>
                  )}
                </div>
                <Play className="size-3.5 text-muted-foreground shrink-0" />
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

// Texto relativo tipo "há 3 dias"/"há 2 meses" — mesma linguagem usada no
// estilo YouTube pedido como referência.
function formatarDataRelativa(iso: string | undefined): string | null {
  if (!iso) return null;
  const data = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(data.getTime())) return null;
  const diasPassados = Math.floor((Date.now() - data.getTime()) / (1000 * 60 * 60 * 24));
  if (diasPassados < 0) return null;
  if (diasPassados === 0) return "hoje";
  if (diasPassados === 1) return "há 1 dia";
  if (diasPassados < 30) return `há ${diasPassados} dias`;
  const meses = Math.floor(diasPassados / 30);
  if (meses < 12) return meses === 1 ? "há 1 mês" : `há ${meses} meses`;
  const anos = Math.floor(meses / 12);
  return anos === 1 ? "há 1 ano" : `há ${anos} anos`;
}

// ---------- Aba: Vídeos ----------
function VideosTab({ nome }: { nome: string }) {
  const { playVideo } = useEmpirePlayer();
  const [videos, setVideos] = useState<any[] | null>(null);

  useEffect(() => {
    let alive = true;
    setVideos(null);
    fetch(`/api/empire-play/videos?artist=${encodeURIComponent(nome)}`)
      .then((r) => r.json())
      .catch(() => null)
      .then((v) => alive && setVideos(Array.isArray(v?.data) ? v.data : []));
    return () => { alive = false; };
  }, [nome]);

  // Mais recente primeiro — o backend já devolve ordenado, mas reforça
  // aqui (defensivo) já que era exatamente essa ordem que estava
  // aparecendo errada na tela. Itens sem data ficam por último.
  const videosOrdenados = useMemo(() => {
    if (!videos) return null;
    return [...videos].sort((a, b) => {
      const isoA = a.releaseDateIso || paraDataIso(a.releaseDate);
      const isoB = b.releaseDateIso || paraDataIso(b.releaseDate);
      if (isoA && isoB) return isoB.localeCompare(isoA);
      if (isoA) return -1;
      if (isoB) return 1;
      return 0;
    });
  }, [videos]);

  return (
    <section>
      <h2 className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground mb-4 px-1 flex items-center gap-1.5">
        <Video className="size-3.5" /> Vídeos no catálogo
      </h2>
      {videosOrdenados === null ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <div className="aspect-video rounded-xl bg-card animate-pulse" />
              <div className="h-3 w-4/5 rounded bg-card animate-pulse" />
              <div className="h-2.5 w-1/2 rounded bg-card animate-pulse" />
            </div>
          ))}
        </div>
      ) : videosOrdenados.length === 0 ? (
        <p className="text-[10px] text-muted-foreground italic px-1">Nenhum vídeo no catálogo ainda.</p>
      ) : (
        // Grid estilo YouTube (referência trazida pelo usuário): capa 16:9
        // com duração no canto, título até 2 linhas, artista com selo de
        // verificado, e a data relativa embaixo.
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-5">
          {videosOrdenados.map((v, i) => {
            const dataRelativa = formatarDataRelativa(v.releaseDateIso || paraDataIso(v.releaseDate));
            return (
              <button
                key={i}
                onClick={() => playVideo(toPlayableVideo(v), videosOrdenados.map(toPlayableVideo))}
                className="text-left group"
              >
                <div className="aspect-video rounded-xl overflow-hidden bg-secondary relative">
                  {v.coverUrl ? (
                    <SmartImg
                      src={v.coverUrl}
                      alt=""
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      fallback={<div className="w-full h-full grid place-items-center"><Video className="size-6 text-muted-foreground" /></div>}
                    />
                  ) : (
                    <div className="w-full h-full grid place-items-center"><Video className="size-6 text-muted-foreground" /></div>
                  )}
                  <div className="absolute inset-0 bg-veu-0 group-hover:bg-veu-20 transition-colors grid place-items-center">
                    <Play className="size-8 text-texto-sobre-midia opacity-0 group-hover:opacity-100 transition-opacity drop-shadow-lg" />
                  </div>
                </div>
                <div className="mt-2 flex items-start gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs sm:text-sm font-bold leading-snug line-clamp-2">
                      {v.title || v.titulo || "—"}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-1 flex items-center gap-1 truncate">
                      <span className="truncate">{v.displayArtists || v.artist || nome}</span>
                      <VerifiedBadge className="size-3 shrink-0 not-italic" />
                    </p>
                    {dataRelativa && (
                      <p className="text-[10px] text-muted-foreground/70 mt-0.5">{dataRelativa}</p>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

// ---------- Aba: Charts (Hall of Fame) ----------
function ChartsTab({ nome }: { nome: string }) {
  const [hof, setHof] = useState<HOFProfile | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    setHof(undefined);
    getHOFProfile(nome).then((d) => alive && setHof(d));
    return () => { alive = false; };
  }, [nome]);

  if (hof === undefined) {
    return <div className="h-32 rounded-2xl bg-card animate-pulse" />;
  }
  if (!hof) {
    return (
      <div className="p-8 rounded-[2.5rem] border border-dashed border-linha-2 text-center">
        <Trophy className="size-8 text-muted-foreground/20 mx-auto mb-3" />
        <p className="text-[10px] text-muted-foreground font-black uppercase tracking-widest italic opacity-40">
          Sem posições registradas nos charts ainda
        </p>
      </div>
    );
  }

  const n1s = [
    { label: "Global 100", val: hof.n1_hot100, color: "text-texto-vermelho-400" },
    { label: "Spotify", val: hof.n1_spotify, color: "text-texto-esmeralda-400" },
    { label: "YouTube", val: hof.n1_youtube, color: "text-texto-vermelho-500" },
    { label: "BB 200", val: hof.n1_bb200, color: "text-texto-ambar-400" },
  ].filter((x) => x.val && Number(x.val) !== 0);

  const runs = (hof.runs || [])
    .map((r) => {
      const positions = String(r.v).split("-").map((s) => Number(s.trim())).filter((n) => !isNaN(n) && n > 0);
      const peak = positions.length ? Math.min(...positions) : 999;
      return { title: r.t, peak, weeks: positions.length };
    })
    .sort((a, b) => (a.peak !== b.peak ? a.peak - b.peak : b.weeks - a.weeks));

  const platformSection = (title: string, color: string, items?: { t: string; v: string }[]) => {
    if (!items || !items.length) return null;
    return (
      <div>
        <h3 className={`text-[10px] font-black uppercase tracking-widest mb-2 ${color}`}>{title}</h3>
        <div className="space-y-1.5">
          {items.slice(0, 5).map((it, i) => (
            <div key={i} className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground w-4 text-right shrink-0">{i + 1}</span>
              <span className="flex-1 truncate">{it.t}</span>
              <span className={`text-xs font-bold shrink-0 ${color}`}>{it.v}</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {(hof.country || hof.style) && (
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground px-1">
          {[hof.country, hof.style].filter(Boolean).join(" • ")}
        </p>
      )}

      {n1s.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {n1s.map((x, i) => (
            <div key={i} className="p-3 rounded-2xl bg-white/[0.02] border border-linha-2 text-center">
              <div className={`text-xl font-black ${x.color}`}>{x.val}</div>
              <div className="text-[9px] uppercase tracking-widest text-muted-foreground/60 mt-0.5">{x.label} #1s</div>
            </div>
          ))}
        </div>
      )}

      {runs.length > 0 && (
        <div>
          <h3 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-2 px-1">Chart Runs</h3>
          <div className="space-y-1.5">
            {runs.slice(0, 10).map((r, i) => (
              <div key={i} className="flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.02] border border-linha-2">
                <span className={`text-sm font-black shrink-0 w-8 text-center ${r.peak === 1 ? "text-texto-ambar-400" : "text-muted-foreground"}`}>
                  #{r.peak}
                </span>
                <span className="text-sm flex-1 truncate">{r.title}</span>
                <span className="text-xs text-muted-foreground shrink-0">{r.weeks} sem.</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        {platformSection("Spotify", "text-texto-esmeralda-400", hof.sp)}
        {platformSection("Apple Music", "text-texto-rosado-400", hof.am)}
        {platformSection("YouTube", "text-texto-vermelho-500", hof.yt)}
        {platformSection("Álbuns", "text-texto-ambar-400", hof.alb)}
      </div>
    </div>
  );
}

// ---------- Aba: Turnês & Projetos ----------
function ToursProjetosTab({ nome, tourData, isOwner }: { nome: string; tourData: any; isOwner: boolean }) {
  const [projetos, setProjetos] = useState<Projeto[] | null>(null);

  useEffect(() => {
    let alive = true;
    api.projetos(nome).then((p) => alive && setProjetos(p)).catch(() => alive && setProjetos([]));
    return () => { alive = false; };
  }, [nome]);

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between px-1 mb-3">
          <h3 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Turnê</h3>
          <Link to="/tours" className="text-[10px] font-black text-primary uppercase">Todas Turnês</Link>
        </div>
        {tourData ? (
          <Link to="/tours/$nome" params={{ nome }} className="block p-5 rounded-[2rem] bg-white/[0.03] border border-linha-2 hover:bg-white/[0.06] transition-all">
            <p className="text-sm font-black uppercase tracking-tight mb-1">{tourData.titulo}</p>
            <p className="text-xs text-muted-foreground">{tourData.realizados}/{tourData.total} shows — {tourData.status}</p>
          </Link>
        ) : (
          <div className="p-8 rounded-[2rem] bg-card/40 border border-dashed border-linha text-center">
            <Mic2 className="size-7 text-muted-foreground/10 mx-auto mb-2" />
            <p className="text-[10px] text-muted-foreground uppercase font-black tracking-widest">Sem turnês ativas</p>
          </div>
        )}
      </div>

      <div>
        <div className="flex items-center justify-between px-1 mb-3">
          <h3 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Cinema & TV</h3>
          {isOwner && (
            <Link to="/acoes/cinema" search={{ nome }} className="text-[10px] font-black text-primary uppercase">+ Lançar</Link>
          )}
        </div>
        {projetos === null ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-14 rounded-xl bg-card animate-pulse" />)}
          </div>
        ) : projetos.length === 0 ? (
          <div className="p-8 rounded-[2rem] bg-card/40 border border-dashed border-linha text-center">
            <Briefcase className="size-7 text-muted-foreground/10 mx-auto mb-2" />
            <p className="text-[10px] text-muted-foreground uppercase font-black tracking-widest">Nenhum projeto ainda</p>
          </div>
        ) : (
          <ul className="space-y-2">
            {projetos.map((p, i) => (
              <li key={i} className="p-3 rounded-xl bg-card">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground">{p.tipo}</p>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${p.status === "Em andamento" ? "bg-primary/15 text-primary" : "bg-secondary text-muted-foreground"}`}>
                    {p.status || "—"}
                  </span>
                </div>
                <p className="font-bold mt-1 text-sm">{p.titulo}</p>
                {p.detalhe && <p className="text-xs text-muted-foreground mt-1">{p.detalhe}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

// ---------- Aba: Awards ----------
function AwardsTab({ nome }: { nome: string }) {
  const [dados, setDados] = useState<Awaited<ReturnType<typeof api.getArtistAwards>>["data"] | null | undefined>(
    undefined,
  );

  useEffect(() => {
    let alive = true;
    setDados(undefined);
    api.getArtistAwards(nome).then((res) => {
      if (alive) setDados(res.success ? res.data || null : null);
    });
    return () => {
      alive = false;
    };
  }, [nome]);

  if (dados === undefined) {
    return <div className="h-32 rounded-2xl bg-card animate-pulse" />;
  }
  if (!dados || dados.totalIndicacoes === 0) {
    return (
      <div className="p-8 rounded-[2.5rem] border border-dashed border-linha-2 text-center">
        <Trophy className="size-8 text-muted-foreground/20 mx-auto mb-3" />
        <p className="text-[10px] text-muted-foreground font-black uppercase tracking-widest italic opacity-40">
          Sem indicações registradas ainda
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2">
        <div className="p-4 rounded-2xl bg-white/[0.02] border border-linha-2 text-center">
          <div className="text-2xl font-black text-texto-ambar-400">{dados.totalVencedor}</div>
          <div className="text-[9px] uppercase tracking-widest text-muted-foreground/60 mt-0.5">Vitórias</div>
        </div>
        <div className="p-4 rounded-2xl bg-white/[0.02] border border-linha-2 text-center">
          <div className="text-2xl font-black text-foreground">{dados.totalIndicacoes}</div>
          <div className="text-[9px] uppercase tracking-widest text-muted-foreground/60 mt-0.5">Indicações</div>
        </div>
      </div>

      <div className="space-y-5">
        {dados.porAward.map((a) => {
          const entradas = dados.detalhes
            .filter((d) => d.award === a.award)
            .sort((x, y) => {
              if ((x.status === "vencedor") !== (y.status === "vencedor")) {
                return x.status === "vencedor" ? -1 : 1;
              }
              return (y.ano || "").localeCompare(x.ano || "");
            });
          return (
            <div key={a.award}>
              <div className="flex items-center gap-2.5 mb-2.5 px-1">
                <div className="size-8 shrink-0 rounded-lg bg-fundo-ambar-500-10 grid place-items-center">
                  <Trophy className="size-3.5 text-texto-ambar-400" />
                </div>
                <p className="text-sm font-black">{a.award}</p>
              </div>
              <div className="space-y-2">
                {entradas.map((e, i) => (
                  <div key={i} className="p-3 rounded-xl bg-card space-y-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold truncate">{e.titulo || e.categoria}</p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {e.categoria} · {e.ano}
                      </p>
                    </div>
                    <AwardBadge award={a.award} ano={e.ano} status={e.status} />
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------- Aba: Social ----------
function SocialTab({ nome }: { nome: string }) {
  const [perfis, setPerfis] = useState<any[] | null>(null);
  const [posts, setPosts] = useState<any[]>([]);

  useEffect(() => {
    let alive = true;
    api.listarPerfisSocial().then((list) => {
      if (!alive) return;
      const mine = (list || []).filter((p: any) => (p.artista || "").trim().toLowerCase() === nome.trim().toLowerCase());
      setPerfis(mine);
    }).catch(() => alive && setPerfis([]));
    // Prévia real dos posts do artista — antes a aba só levava pra outra
    // tela pra ver isso; agora já mostra a grade de posts aqui mesmo.
    // O servidor já filtra pelo autor (índice autor+data); o filtro de Story e a ordem seguem aqui, como antes.
    api.listarPostsSocial({ autor: nome }).then((resp) => {
      const itens = (resp as { itens: any[] }).itens;
      if (!alive) return;
      const mine = (itens || [])
        .filter((p: any) => (p.autor || "").trim().toLowerCase() === nome.trim().toLowerCase())
        // Stories não são post permanente — não devem aparecer na grade do
        // feed do artista, só na fileira de destaques da Social.
        .filter((p: any) => !(p.tipo === "Instagram" && p.subtipo === "Story"))
        .sort((a: any, b: any) => new Date(b.data || 0).getTime() - new Date(a.data || 0).getTime());
      setPosts(mine);
    }).catch(() => {});
    return () => { alive = false; };
  }, [nome]);

  if (perfis === null) {
    return <div className="h-20 rounded-2xl bg-card animate-pulse" />;
  }
  if (perfis.length === 0) {
    return (
      <div className="p-8 rounded-[2.5rem] border border-dashed border-linha-2 text-center">
        <Instagram className="size-8 text-muted-foreground/20 mx-auto mb-3" />
        <p className="text-[10px] text-muted-foreground font-black uppercase tracking-widest italic opacity-40">
          Nenhum perfil social vinculado ainda
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {perfis.map((p, i) => {
        const handle = String(p.handle || "").replace(/^@+/, "");
        const postsDaRede = posts.filter((post) => (post.tipo || "").trim().toLowerCase() === (p.rede || "").trim().toLowerCase());
        return (
          <div key={i} className="rounded-2xl bg-white/[0.02] border border-linha-2 overflow-hidden">
            <Link
              to="/social"
              search={{ artist: nome }}
              className="p-4 flex items-center gap-3 hover:bg-white/[0.05] transition-colors"
            >
              <div className="size-11 rounded-full overflow-hidden bg-secondary shrink-0 grid place-items-center">
                {p.avatar_url ? <SmartImg src={p.avatar_url} alt="" className="w-full h-full object-cover" fallback={<User className="size-5 text-muted-foreground" />} /> : <User className="size-5 text-muted-foreground" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-black truncate">{p.rede} — @{handle}</div>
                {p.bio && <div className="text-xs text-muted-foreground truncate">{p.bio}</div>}
              </div>
              <div className="text-right shrink-0">
                <div className="text-sm font-black">{p.seguidores || 0}</div>
                <div className="text-[9px] text-muted-foreground uppercase tracking-widest">seguidores</div>
              </div>
            </Link>

            {postsDaRede.length > 0 && (
              <Link to="/social" search={{ artist: nome }} className="grid grid-cols-3 gap-px bg-background">
                {postsDaRede.slice(0, 6).map((post) => (
                  <div key={post.id} className="aspect-square bg-secondary overflow-hidden">
                    {post.media_url ? (
                      post.media_tipo === "video" ? (
                        <video src={driveImg(post.media_url)} muted className="w-full h-full object-cover" />
                      ) : (
                        <SmartImg
                          src={post.media_url}
                          alt=""
                          className="w-full h-full object-cover"
                          fallback={
                            <div className="w-full h-full grid place-items-center text-[9px] text-muted-foreground/50 p-1 text-center leading-tight">
                              {post.texto?.slice(0, 40) || ""}
                            </div>
                          }
                        />
                      )
                    ) : (
                      <div className="w-full h-full grid place-items-center text-[9px] text-muted-foreground/50 p-1 text-center leading-tight">
                        {post.texto?.slice(0, 40) || ""}
                      </div>
                    )}
                  </div>
                ))}
              </Link>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------- Aba: Gestão (dono) ----------
function GestaoTab({
  nome,
  isOwner,
  isAdmin,
  onAction,
}: {
  nome: string;
  isOwner: boolean;
  isAdmin: boolean;
  onAction: (m: "rescisao" | "foto" | "biografia" | "capa") => void;
}) {
  return (
    <div className="space-y-6">
      <PerfilArtistaGestao nome={nome} isAdmin={isAdmin} />
      {isOwner && (
        <div className="grid grid-cols-2 gap-3">
          <MiniAction label="Trocar Foto" icon={<User />} onClick={() => onAction("foto")} color="text-texto-ceu-400" />
          <MiniAction label="Editar Biografia" icon={<FileText />} onClick={() => onAction("biografia")} color="text-texto-esmeralda-400" />
          <MiniAction label="Capa do Perfil" icon={<ImageIcon />} onClick={() => onAction("capa")} color="text-texto-fucsia-400" />
          <div className="col-span-2 mt-4 space-y-3">
            <h4 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/30 px-1">Administrativo</h4>
            <div className="grid grid-cols-2 gap-3">
              <MiniAction label="Rescindir" icon={<FileX />} onClick={() => onAction("rescisao")} color="text-destructive font-black" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

type Aviso = { tipo: "ok" | "erro"; texto: string } | null;

const SELECT_PERFIL =
  "w-full min-w-0 bg-veu-25 border border-linha rounded-xl px-3 py-2.5 text-sm text-texto-principal focus:border-primary focus:outline-none disabled:opacity-50";
const BOTAO_PRIMARIO =
  "inline-flex items-center justify-center gap-1.5 min-w-0 px-3 py-2.5 rounded-xl bg-primary text-primary-foreground text-[11px] font-black uppercase tracking-wider active:scale-[0.98] transition disabled:opacity-40 disabled:active:scale-100";
const BOTAO_SECUNDARIO =
  "inline-flex items-center justify-center gap-1.5 min-w-0 px-3 py-2.5 rounded-xl bg-superficie-1 border border-linha text-[11px] font-black uppercase tracking-wider text-muted-foreground hover:text-foreground active:scale-[0.98] transition disabled:opacity-40";

function AvisoLinha({ aviso }: { aviso: Aviso }) {
  if (!aviso) return null;
  return (
    <p
      role={aviso.tipo === "erro" ? "alert" : "status"}
      className={`text-[11px] font-bold rounded-lg px-3 py-2 break-words ${
        aviso.tipo === "erro" ? "bg-destructive/10 text-texto-vermelho-400" : "bg-fundo-esmeralda-500-10 text-texto-esmeralda-400"
      }`}
    >
      {aviso.texto}
    </p>
  );
}

// Nacionalidade (travada depois de salva — só admin troca) e estilo principal
// (editável sempre), gravados no espelho D1 via /api/artistas/perfil. Admin
// também tem "Atualizar a partir da planilha" (sobrescreve com a aba ARTISTAS).
// Confirmações ficam na própria tela (sem window.confirm nem overlay).
function PerfilArtistaGestao({ nome, isAdmin }: { nome: string; isAdmin: boolean }) {
  const [perfil, setPerfil] = useState<ArtistaPerfil | null | undefined>(undefined);
  const [erroCarga, setErroCarga] = useState<string | null>(null);
  const [paises, setPaises] = useState<string[]>([]);
  const [erroPaises, setErroPaises] = useState(false);
  const [generos, setGeneros] = useState<string[]>([]);
  const [erroGeneros, setErroGeneros] = useState(false);
  const [paisSel, setPaisSel] = useState("");
  const [generoSel, setGeneroSel] = useState("");
  const [confirmandoPais, setConfirmandoPais] = useState(false);
  const [salvando, setSalvando] = useState<null | "pais" | "genero">(null);
  const [avisoPais, setAvisoPais] = useState<Aviso>(null);
  const [avisoGenero, setAvisoGenero] = useState<Aviso>(null);
  const [confirmandoPlanilha, setConfirmandoPlanilha] = useState(false);
  const [atualizandoPlanilha, setAtualizandoPlanilha] = useState(false);
  const [avisoPlanilha, setAvisoPlanilha] = useState<Aviso>(null);

  const aplicar = (p: ArtistaPerfil | null) => {
    setPerfil(p);
    setPaisSel(p?.pais || "");
    setGeneroSel(p?.generoPrincipal || "");
  };

  useEffect(() => {
    let ativo = true;
    setPerfil(undefined);
    lerPerfilArtista(nome)
      .then((p) => {
        if (!ativo) return;
        setErroCarga(null);
        aplicar(p);
      })
      .catch((e) => {
        if (!ativo) return;
        setErroCarga((e as Error).message);
        setPerfil(null);
      });
    listarPaisesFoco()
      .then((l) => ativo && setPaises(l))
      .catch(() => ativo && setErroPaises(true));
    listarGenerosArtistas()
      .then((l) => ativo && setGeneros(l))
      .catch(() => ativo && setErroGeneros(true));
    return () => {
      ativo = false;
    };
  }, [nome]);

  if (perfil === undefined) {
    return <div className="h-40 rounded-2xl bg-card animate-pulse" />;
  }
  if (!perfil) {
    return (
      <div className="p-4 rounded-2xl bg-white/[0.02] border border-linha-2 text-[11px] text-muted-foreground">
        {erroCarga || "O perfil deste artista ainda não está disponível. Tente de novo em alguns minutos."}
      </div>
    );
  }

  const paisTravado = !!perfil.pais && !isAdmin;
  const opcoesPais = paisSel && !paises.includes(paisSel) ? [paisSel, ...paises] : paises;
  const opcoesGenero = generoSel && !generos.includes(generoSel) ? [generoSel, ...generos] : generos;

  const salvarPais = async () => {
    setSalvando("pais");
    setAvisoPais(null);
    try {
      // Só o país: não mexe no estilo escolhido e ainda não salvo
      const p = await salvarPerfilArtista(nome, { pais: paisSel });
      setPerfil(p);
      setPaisSel(p.pais || "");
      setAvisoPais({ tipo: "ok", texto: "Nacionalidade salva." });
    } catch (e) {
      setAvisoPais({ tipo: "erro", texto: (e as Error).message });
    } finally {
      setSalvando(null);
      setConfirmandoPais(false);
    }
  };

  const salvarGenero = async () => {
    setSalvando("genero");
    setAvisoGenero(null);
    try {
      // Só o estilo: `pais` nunca vai junto (evita o 409 de nacionalidade já definida).
      const p = await salvarPerfilArtista(nome, { generoPrincipal: generoSel });
      setPerfil(p);
      setGeneroSel(p.generoPrincipal || "");
      setAvisoGenero({ tipo: "ok", texto: "Estilo salvo." });
    } catch (e) {
      setAvisoGenero({ tipo: "erro", texto: (e as Error).message });
    } finally {
      setSalvando(null);
    }
  };

  const atualizarDaPlanilha = async () => {
    setAtualizandoPlanilha(true);
    setAvisoPlanilha(null);
    try {
      const r = await atualizarArtistasDaPlanilha(perfil.idUnico);
      const campos = r.flatMap((x) => x.campos);
      const texto = campos.length ? `Atualizado: ${campos.join(", ")}` : "Nada mudou.";
      setAvisoPlanilha({ tipo: "ok", texto });
      setAvisoPais(null);
      setAvisoGenero(null);
      // Recarrega o perfil; se a releitura falhar, mantém os dados na tela
      // (a atualização já valeu) e só avisa, sem trocar a seção por erro.
      try {
        const p = await lerPerfilArtista(nome);
        if (!p) throw new Error("perfil vazio");
        aplicar(p);
      } catch {
        setAvisoPlanilha({ tipo: "ok", texto: `${texto} Não deu para recarregar o perfil agora — abra a página de novo para ver os dados novos.` });
      }
    } catch (e) {
      setAvisoPlanilha({ tipo: "erro", texto: (e as Error).message });
    } finally {
      setAtualizandoPlanilha(false);
      setConfirmandoPlanilha(false);
    }
  };

  return (
    <div className="space-y-3">
      <h4 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/50 px-1">Perfil do artista</h4>

      {/* Nacionalidade */}
      <div className="p-4 rounded-2xl bg-white/[0.02] border border-linha-2 space-y-3 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <Globe className="size-4 text-texto-ceu-400 shrink-0" />
          <span className="text-[11px] font-black uppercase tracking-widest truncate">Nacionalidade</span>
        </div>
        {paisTravado ? (
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-veu-25 border border-linha min-w-0">
              <Lock className="size-3.5 text-muted-foreground shrink-0" />
              <span className="text-sm font-bold truncate">{perfil.pais}</span>
            </div>
            <p className="text-[11px] text-muted-foreground">Para alterar, fale com a administração.</p>
          </div>
        ) : (
          <div className="space-y-2">
            <select
              value={paisSel}
              onChange={(e) => {
                setPaisSel(e.target.value);
                setConfirmandoPais(false);
                setAvisoPais(null);
              }}
              disabled={salvando === "pais"}
              aria-label="Nacionalidade"
              className={SELECT_PERFIL}
            >
              {!paisSel && <option value="">Escolha o país…</option>}
              {opcoesPais.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            {erroPaises && <p className="text-[11px] text-texto-vermelho-400">Não foi possível carregar a lista de países.</p>}
            <p className="text-[11px] text-muted-foreground">
              {isAdmin
                ? "Como admin, você pode trocar a nacionalidade a qualquer momento."
                : "Depois de salva, só a administração pode alterar."}
            </p>
            {confirmandoPais ? (
              <div className="p-3 rounded-xl bg-fundo-ambar-500-10 border border-linha-ambar-500-25 space-y-2">
                <p className="text-[11px] font-bold text-texto-ambar-300 break-words">
                  Salvar {paisSel} como nacionalidade de {nome}? Depois de salva, só a administração pode alterar.
                </p>
                <div className="flex gap-2">
                  <button type="button" onClick={salvarPais} disabled={salvando === "pais"} className={`${BOTAO_PRIMARIO} flex-1`}>
                    {salvando === "pais" ? <Loader2 className="size-3.5 animate-spin shrink-0" /> : <Check className="size-3.5 shrink-0" />}
                    <span className="truncate">Confirmar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmandoPais(false)}
                    disabled={salvando === "pais"}
                    className={`${BOTAO_SECUNDARIO} flex-1`}
                  >
                    <X className="size-3.5 shrink-0" />
                    <span className="truncate">Cancelar</span>
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={!paisSel || paisSel === (perfil.pais || "") || salvando === "pais"}
                onClick={() => (isAdmin ? salvarPais() : setConfirmandoPais(true))}
                className={`${BOTAO_PRIMARIO} w-full`}
              >
                {salvando === "pais" ? <Loader2 className="size-3.5 animate-spin shrink-0" /> : <Globe className="size-3.5 shrink-0" />}
                <span className="truncate">Salvar nacionalidade</span>
              </button>
            )}
          </div>
        )}
        <AvisoLinha aviso={avisoPais} />
      </div>

      {/* Estilo principal */}
      <div className="p-4 rounded-2xl bg-white/[0.02] border border-linha-2 space-y-3 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <Music className="size-4 text-texto-fucsia-400 shrink-0" />
          <span className="text-[11px] font-black uppercase tracking-widest truncate">Estilo principal</span>
        </div>
        <select
          value={generoSel}
          onChange={(e) => {
            setGeneroSel(e.target.value);
            setAvisoGenero(null);
          }}
          disabled={salvando === "genero"}
          aria-label="Estilo principal"
          className={SELECT_PERFIL}
        >
          {!generoSel && <option value="">Escolha o estilo…</option>}
          {opcoesGenero.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
        {erroGeneros && <p className="text-[11px] text-texto-vermelho-400">Não foi possível carregar a lista de estilos.</p>}
        <button
          type="button"
          disabled={!generoSel || generoSel === (perfil.generoPrincipal || "") || salvando === "genero"}
          onClick={salvarGenero}
          className={`${BOTAO_PRIMARIO} w-full`}
        >
          {salvando === "genero" ? <Loader2 className="size-3.5 animate-spin shrink-0" /> : <Check className="size-3.5 shrink-0" />}
          <span className="truncate">Salvar estilo</span>
        </button>
        <AvisoLinha aviso={avisoGenero} />
      </div>

      {/* Admin: sobrescrever com a aba ARTISTAS */}
      {isAdmin && (
        <div className="p-4 rounded-2xl bg-amber-500/[0.04] border border-linha-ambar-500-15 space-y-3 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <RefreshCw className="size-4 text-texto-ambar-400 shrink-0" />
            <span className="text-[11px] font-black uppercase tracking-widest truncate">Admin · Planilha</span>
          </div>
          {confirmandoPlanilha ? (
            <div className="space-y-2">
              <p className="text-[11px] font-bold text-texto-ambar-300 break-words">
                Sobrescrever todos os dados de {nome} (foto, capa, biografia, estilo e país) com o que está na aba ARTISTAS?
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={atualizarDaPlanilha}
                  disabled={atualizandoPlanilha}
                  className={`${BOTAO_PRIMARIO} flex-1`}
                >
                  {atualizandoPlanilha ? <Loader2 className="size-3.5 animate-spin shrink-0" /> : <Check className="size-3.5 shrink-0" />}
                  <span className="truncate">Confirmar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmandoPlanilha(false)}
                  disabled={atualizandoPlanilha}
                  className={`${BOTAO_SECUNDARIO} flex-1`}
                >
                  <X className="size-3.5 shrink-0" />
                  <span className="truncate">Cancelar</span>
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setAvisoPlanilha(null);
                setConfirmandoPlanilha(true);
              }}
              className={`${BOTAO_SECUNDARIO} w-full`}
            >
              <RefreshCw className="size-3.5 shrink-0" />
              <span className="truncate">Atualizar a partir da planilha</span>
            </button>
          )}
          <AvisoLinha aviso={avisoPlanilha} />
        </div>
      )}
    </div>
  );
}

function StatCardV2({ label, value, icon, accent }: any) {
  return (
    <div className={`p-4 rounded-[1.5rem] border transition-all duration-300 shadow-lg ${accent ? "bg-primary/10 border-primary/30 shadow-primary/5" : "bg-superficie-1 backdrop-blur-xl border-linha"}`}>
      <div className="flex items-center gap-2 mb-2 text-muted-foreground/70">
        <div className={`size-7 rounded-lg grid place-items-center ${accent ? "bg-primary/20 text-primary" : "bg-superficie-2 text-texto-principal-50"}`}>{icon}</div>
        <span className="text-[9px] font-black uppercase tracking-[0.15em] truncate">{label}</span>
      </div>
      <p className={`text-base font-black italic tracking-tighter truncate ${accent ? "text-primary" : "text-foreground"}`}>{value}</p>
    </div>
  );
}

function StatCompact({ label, value, max, icon, color, reverse }: any) {
  const percent = Math.min(100, (value / max) * 100);
  return (
    <div className="col-span-2 p-4 rounded-[1.8rem] bg-superficie-1 backdrop-blur-md border border-linha flex items-center gap-4">
      <div className={`size-10 rounded-xl bg-superficie-1 grid place-items-center shadow-inner shrink-0 ${color}`}>{icon}</div>
      <div className="flex-1 min-w-0">
        <div className="flex justify-between items-end mb-2">
          <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/60 truncate mr-1">{label}</span>
          <span className="text-xs font-black tracking-tighter shrink-0">{value} <span className="opacity-30">/ {max}</span></span>
        </div>
        <div className="h-2 bg-superficie-2 rounded-full overflow-hidden p-[1px]">
          <div className={`h-full rounded-full transition-all duration-1000 ${reverse ? (percent > 80 ? "bg-fundo-rosado-500" : "bg-primary") : "bg-primary"}`} style={{ width: `${percent}%` }} />
        </div>
      </div>
    </div>
  );
}

function QuickAction({ icon, label, to, params, id }: any) {
  return (
    <Link id={id} to={to} search={params} className="flex flex-col items-center justify-center gap-3 p-5 rounded-[2rem] bg-superficie-1 backdrop-blur-xl border border-linha transition-all hover:bg-primary/10 hover:border-primary/30 active:scale-95 group shadow-lg">
      <div className="size-14 rounded-[1.5rem] bg-superficie-1 grid place-items-center group-hover:bg-primary/20 transition-all shadow-inner text-muted-foreground group-hover:text-primary group-hover:rotate-12">{icon}</div>
      <span className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground group-hover:text-foreground text-center leading-none">{label}</span>
    </Link>
  );
}

function TabButton({ active, onClick, children }: any) {
  return (
    <button
      onClick={onClick}
      className={`relative shrink-0 px-4 py-3 rounded-[1.3rem] text-[10px] font-black uppercase tracking-[0.15em] transition-all duration-300 active:scale-95 ${
        active
          ? "text-primary-foreground shadow-[0_4px_18px_-4px_var(--primary)] scale-[1.03]"
          : "text-muted-foreground border border-linha bg-white/[0.03] backdrop-blur-md hover:bg-white/[0.06] hover:text-texto-principal-60"
      }`}
    >
      {active && <span className="absolute inset-0 rounded-[1.3rem] bg-gradient-to-br from-primary via-primary to-fundo-fucsia-500-80" aria-hidden="true" />}
      <span className="relative z-10">{children}</span>
    </button>
  );
}

function MiniAction({ label, icon, onClick, to, color }: any) {
  const Content = (
    <>
      <div className={`size-10 rounded-xl bg-superficie-1 grid place-items-center ${color}`}>{icon}</div>
      <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground flex-1 text-center">{label}</span>
    </>
  );
  const cls = "flex items-center gap-3 p-3 rounded-2xl bg-white/[0.02] border border-linha-2 hover:bg-white/[0.05] transition-all active:scale-[0.98]";
  if (to) return <Link to={to} className={cls}>{Content}</Link>;
  return <button onClick={onClick} className={cls}>{Content}</button>;
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div onClick={onClose} className="fixed inset-0 z-50 bg-veu-70 backdrop-blur-sm grid place-items-end sm:place-items-center p-0 sm:p-4">
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-card rounded-t-2xl sm:rounded-2xl p-5 border border-border">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-extrabold">{title}</h3>
          <button onClick={onClose} className="size-8 rounded-full bg-secondary grid place-items-center"><X className="size-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function inputCls() { return "w-full bg-background border border-border rounded-xl px-3 py-3 text-sm mb-2"; }
function btnCls() { return "w-full py-3 rounded-full bg-primary text-primary-foreground font-extrabold uppercase tracking-wider text-sm disabled:opacity-50 inline-flex items-center justify-center gap-2 mt-2"; }

function RescisaoModal({ nome, onClose }: { nome: string; onClose: () => void }) {
  const [destino, setDestino] = useState("Independent"); const [s, setS] = useState(false);
  async function go() { setS(true); const r = await api.rescisao({ nome, destino }); const { ok } = notify(r, { successFallback: "Rescisão processada!" }); setS(false); if (ok) onClose(); }
  return (
    <Modal title="Rescindir Contrato" onClose={onClose}>
      <input value={destino} onChange={(e) => setDestino(e.target.value)} placeholder="Destino" className={inputCls()} />
      <button onClick={go} disabled={s || !destino} className={btnCls()}>{s && <Loader2 className="size-4 animate-spin" />} Confirmar</button>
    </Modal>
  );
}

function FotoModal({ nome, onClose, onDone }: { nome: string; onClose: () => void; onDone: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [s, setS] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  // Foto do artista é exibida em círculo no perfil dele (size-24
  // rounded-full) — a moldura do editor precisa mostrar isso.
  const { cropModal, cropImage } = useImageCrop({ targetW: 512, targetH: 512, shape: "circle", title: "Editar foto do artista" });

  async function pick(f: File | undefined) {
    if (!f) return;
    const cropped = await cropImage(f);
    if (!cropped) return;
    setFile(cropped);
    setPreview(URL.createObjectURL(cropped));
    setErrorMsg(null);
  }

  async function go() {
    if (!file) return;
    setS(true);
    setErrorMsg(null);
    try {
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
          mimeType: file.type || "image/jpeg",
          base64Data,
          folderType: "artistPhotos",
        }),
      });
      const json = await res.json().catch(() => null);
      const fileUrl = json?.data?.fileUrl;
      if (!fileUrl) throw new Error("Falha ao subir a foto.");
      const salvou = await api.setArtistFoto(nome, fileUrl);
      if (!salvou?.success) throw new Error(salvou?.error || "Falha ao salvar a foto.");
      onDone();
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || "Não deu pra trocar a foto agora.");
    } finally {
      setS(false);
    }
  }

  return (
    <Modal title="Trocar foto do artista" onClose={onClose}>
      <p className="text-xs text-muted-foreground mb-3">
        A foto nova já substitui a atual na hora, pra todo mundo ver.
      </p>
      <label className="block mb-3">
        <div className="aspect-square w-32 mx-auto rounded-2xl overflow-hidden bg-secondary border border-linha grid place-items-center">
          {preview ? (
            <img src={preview} alt="" className="w-full h-full object-cover" />
          ) : (
            <User className="size-8 text-muted-foreground" />
          )}
        </div>
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => pick(e.target.files?.[0])}
        />
        <span className="block text-center text-xs font-bold text-primary mt-2 underline">Escolher arquivo</span>
      </label>
      {errorMsg && <p className="text-xs text-destructive mb-2">{errorMsg}</p>}
      <button onClick={go} disabled={s || !file} className={btnCls()}>
        {s && <Loader2 className="size-4 animate-spin" />} Enviar
      </button>
      {cropModal}
    </Modal>
  );
}

function BiografiaModal({ nome, onClose }: { nome: string; onClose: () => void }) {
  const [texto, setTexto] = useState("");
  const [loading, setLoading] = useState(true);
  const [s, setS] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    let alive = true;
    api.getArtistInfo(nome).then((info) => {
      if (alive) {
        setTexto(info?.biografia || "");
        setLoading(false);
      }
    });
    return () => {
      alive = false;
    };
  }, [nome]);

  async function go() {
    setS(true);
    setErrorMsg(null);
    try {
      const res = await api.setArtistBiografia(nome, texto.trim());
      if (!res.success) throw new Error(res.error || "Falha ao salvar biografia.");
      onClose();
      window.location.reload();
    } catch (err: any) {
      setErrorMsg(err?.message || "Não deu pra salvar a biografia agora.");
    } finally {
      setS(false);
    }
  }

  return (
    <Modal title="Editar biografia" onClose={onClose}>
      {loading ? (
        <div className="h-28 rounded-xl bg-secondary animate-pulse" />
      ) : (
        <>
          <RichTextToolbar textareaRef={textareaRef} value={texto} onChange={setTexto} />
          <textarea
            ref={textareaRef}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Conte a história desse artista... (dá pra usar **negrito**, *itálico* e quebras de parágrafo)"
            className="w-full h-40 bg-background border border-border rounded-xl p-3 text-sm resize-none mb-2 focus:outline-none focus:border-primary/50"
          />
        </>
      )}
      {errorMsg && <p className="text-xs text-destructive mb-2">{errorMsg}</p>}
      <button onClick={go} disabled={s || loading} className={btnCls()}>
        {s && <Loader2 className="size-4 animate-spin" />} Salvar
      </button>
    </Modal>
  );
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export interface CapaCropFieldHandle {
  /** Gera o recorte final (no tamanho exato alvo) só se o usuário escolheu uma imagem. */
  getCroppedBlob: () => Promise<Blob | null>;
}

// Recorte com arrastar-pra-posicionar + zoom — igual LinkedIn/Facebook/
// Spotify na hora de trocar a capa: a imagem SEMPRE preenche a área (sem
// sobrar vazio) e o próprio jogador escolhe o que fica dentro do recorte
// (sem cortar a parte errada da arte sem querer).
const CapaCropField = forwardRef<
  CapaCropFieldHandle,
  { label: string; dimensions: string; aspectClass: string; targetW: number; targetH: number }
>(function CapaCropField({ label, dimensions, aspectClass, targetW, targetH }, ref) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [frameSize, setFrameSize] = useState({ w: 0, h: 0 });
  const [rawSrc, setRawSrc] = useState<string | null>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0.5, y: 0.5 });
  const dragRef = useRef<{ startX: number; startY: number; startPos: { x: number; y: number } } | null>(null);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const update = () => setFrameSize({ w: el.clientWidth, h: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  function pick(f: File | undefined) {
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result);
      const img = new Image();
      img.onload = () => {
        setNatural({ w: img.naturalWidth, h: img.naturalHeight });
        setRawSrc(src);
        setZoom(1);
        setPos({ x: 0.5, y: 0.5 });
      };
      img.src = src;
    };
    reader.readAsDataURL(f);
  }

  // Mesma fórmula usada na prévia (com o tamanho real do quadro em tela) e
  // no recorte final (com o tamanho alvo em pixels) — garante que o que a
  // pessoa vê é exatamente o que vira o arquivo enviado.
  function geometry(boxW: number, boxH: number) {
    if (!natural || boxW <= 0 || boxH <= 0) return null;
    const coverScale = Math.max(boxW / natural.w, boxH / natural.h);
    const scale = coverScale * zoom;
    const drawW = natural.w * scale;
    const drawH = natural.h * scale;
    const excessX = Math.max(0, drawW - boxW);
    const excessY = Math.max(0, drawH - boxH);
    return { drawW, drawH, dx: -excessX * pos.x, dy: -excessY * pos.y, excessX, excessY };
  }

  const previewGeo = geometry(frameSize.w, frameSize.h);

  function handlePointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (!previewGeo) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    dragRef.current = { startX: e.clientX, startY: e.clientY, startPos: pos };
  }
  function handlePointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (!dragRef.current || !previewGeo) return;
    const { excessX, excessY } = previewGeo;
    const dxClient = e.clientX - dragRef.current.startX;
    const dyClient = e.clientY - dragRef.current.startY;
    setPos({
      x: excessX > 0 ? clamp01(dragRef.current.startPos.x - dxClient / excessX) : 0.5,
      y: excessY > 0 ? clamp01(dragRef.current.startPos.y - dyClient / excessY) : 0.5,
    });
  }
  function handlePointerUp() {
    dragRef.current = null;
  }

  useImperativeHandle(ref, () => ({
    async getCroppedBlob() {
      if (!natural || !rawSrc) return null;
      const geo = geometry(targetW, targetH);
      if (!geo) return null;
      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Falha ao processar a imagem."));
        img.src = rawSrc;
      });
      ctx.drawImage(img, geo.dx, geo.dy, geo.drawW, geo.drawH);
      return new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), "image/jpeg", 0.92));
    },
  }));

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-xs font-bold text-foreground">{label}</span>
        <span className="text-[10px] text-muted-foreground">Ideal: {dimensions}</span>
      </div>
      {rawSrc && natural ? (
        <>
          <div
            ref={frameRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`relative w-full ${aspectClass} rounded-2xl overflow-hidden bg-secondary border border-linha cursor-grab active:cursor-grabbing touch-none select-none`}
          >
            {previewGeo && (
              <img
                src={rawSrc}
                alt=""
                draggable={false}
                className="absolute max-w-none pointer-events-none"
                style={{
                  width: previewGeo.drawW,
                  height: previewGeo.drawH,
                  left: previewGeo.dx,
                  top: previewGeo.dy,
                }}
              />
            )}
          </div>
          <div className="flex items-center gap-2 mt-2">
            <span className="text-[10px] text-muted-foreground shrink-0">Zoom</span>
            <input
              type="range"
              min={1}
              max={3}
              step={0.01}
              value={zoom}
              onChange={(e) => setZoom(parseFloat(e.target.value))}
              className="flex-1"
            />
          </div>
          <label className="block text-center text-xs font-bold text-primary mt-2 underline cursor-pointer">
            Trocar imagem
            <input type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
          </label>
        </>
      ) : (
        <label className="block">
          <div className={`w-full ${aspectClass} rounded-2xl overflow-hidden bg-secondary border border-linha grid place-items-center`}>
            <ImageIcon className="size-6 text-muted-foreground" />
          </div>
          <input type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
          <span className="block text-center text-xs font-bold text-primary mt-2 underline">Escolher arquivo</span>
        </label>
      )}
    </div>
  );
});

function CapaModal({
  nome,
  onClose,
  onDone,
}: {
  nome: string;
  onClose: () => void;
  onDone: (urls: { capaUrl?: string; capaMobileUrl?: string }) => void;
}) {
  const mobileRef = useRef<CapaCropFieldHandle | null>(null);
  const desktopRef = useRef<CapaCropFieldHandle | null>(null);
  const [s, setS] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function uploadOne(blob: Blob): Promise<string> {
    const base64Data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    const res = await fetch("/api/gestao/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fileName: "capa.jpg",
        mimeType: "image/jpeg",
        base64Data,
        folderType: "artistPhotos",
      }),
    });
    const json = await res.json().catch(() => null);
    const fileUrl = json?.data?.fileUrl;
    if (!fileUrl) throw new Error("Falha ao subir a imagem.");
    return fileUrl;
  }

  async function go() {
    setS(true);
    setErrorMsg(null);
    try {
      const [mobileBlob, desktopBlob] = await Promise.all([
        mobileRef.current?.getCroppedBlob() ?? null,
        desktopRef.current?.getCroppedBlob() ?? null,
      ]);
      if (!mobileBlob && !desktopBlob) {
        setErrorMsg("Escolha ao menos uma imagem.");
        setS(false);
        return;
      }
      const [capaMobileUrl, capaUrl] = await Promise.all([
        mobileBlob ? uploadOne(mobileBlob) : Promise.resolve(undefined),
        desktopBlob ? uploadOne(desktopBlob) : Promise.resolve(undefined),
      ]);
      const salvo = await api.setArtistCapa(nome, capaUrl, capaMobileUrl);
      if (!salvo.success) throw new Error(salvo.error || "Falha ao salvar a capa.");
      onDone({ capaUrl, capaMobileUrl });
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || "Não deu pra trocar a capa agora.");
    } finally {
      setS(false);
    }
  }

  return (
    <Modal title="Capa do perfil" onClose={onClose}>
      <p className="text-xs text-muted-foreground mb-4">
        Imagem de fundo no topo do perfil. Arraste pra posicionar e ajuste o zoom — igual capa de perfil do
        LinkedIn/Facebook/Spotify, a imagem sempre preenche a área, sem sobrar espaço vazio nem cortar sem querer.
        Manda as duas versões (celular e computador mostram essa área com proporções bem diferentes). Sem elas, o
        topo continua mostrando a foto do artista, como hoje.
      </p>
      <div className="space-y-5 mb-4">
        <CapaCropField
          ref={mobileRef}
          label="Versão celular"
          dimensions="1200×750px"
          aspectClass="aspect-[1200/750]"
          targetW={1200}
          targetH={750}
        />
        <CapaCropField
          ref={desktopRef}
          label="Versão computador"
          dimensions="1920×480px"
          aspectClass="aspect-[1920/480]"
          targetW={1920}
          targetH={480}
        />
      </div>
      {errorMsg && <p className="text-xs text-destructive mb-2">{errorMsg}</p>}
      <button onClick={go} disabled={s} className={btnCls()}>
        {s && <Loader2 className="size-4 animate-spin" />} Enviar
      </button>
    </Modal>
  );
}
