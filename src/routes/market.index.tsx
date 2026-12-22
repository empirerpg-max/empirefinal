import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ShoppingBag,
  Info,
  CalendarOff,
  PartyPopper,
  Music,
  Disc3,
  Gavel,
  Timer,
  Clapperboard,
  Megaphone,
  Tv,
  ListMusic,
  Loader2,
  Check,
  Coins,
  Sparkles,
  Radio,
  ImageIcon,
  ChevronDown,
  Disc,
  Search,
} from "lucide-react";
import { useTelegramUser, haptic } from "@/lib/telegram";
import { api, normalizeNome } from "@/lib/api";
import { useImageCrop } from "@/hooks/use-image-crop";
import { toast } from "sonner";

const PLATAFORMAS_BANNER: { valor: "SPOTIFY" | "APPLE MUSIC" | "YOUTUBE"; label: string; preco: number }[] = [
  { valor: "SPOTIFY", label: "Spotify", preco: 100000 },
  { valor: "APPLE MUSIC", label: "Apple Music", preco: 60000 },
  { valor: "YOUTUBE", label: "YouTube", preco: 200000 },
];

const PLATAFORMAS_BOOST: { valor: "SPOTIFY" | "APPLE MUSIC" | "YOUTUBE"; label: string }[] = [
  { valor: "SPOTIFY", label: "Spotify" },
  { valor: "APPLE MUSIC", label: "Apple Music" },
  { valor: "YOUTUBE", label: "YouTube" },
];

export const Route = createFileRoute("/market/")({
  head: () => ({ meta: [{ title: "Empire Market — Empire Hub" }] }),
  component: MarketPage,
});

type MarketItem = {
  id: string;
  nome: string;
  descricao: string;
  moeda: "prestigio" | "ecoin";
  preco: number;
  icone: string;
  pedeDetalhe: boolean;
  detalhePlaceholder: string;
  categoria: string;
  exclusivoGrupo: string;
  tipoEspecial: string;
  plataforma: string;
  destino: string;
  disponivel: boolean;
};

const ICONES: Record<string, React.ReactElement<{ className?: string }>> = {
  week_off: <CalendarOff className="size-6" />,
  aniversario: <PartyPopper className="size-6" />,
  music_boost: <Music className="size-6" />,
  album_boost: <Disc3 className="size-6" />,
  leilao: <Gavel className="size-6" />,
  award_minuto: <Timer className="size-6" />,
  premiere_clipe: <Clapperboard className="size-6" />,
  comercial: <Megaphone className="size-6" />,
  estreia_hits: <Tv className="size-6" />,
  playlist: <ListMusic className="size-6" />,
};

// Fundo em gradiente + cor do ícone de cada item no card do Market — varia
// por tipo só pra dar identidade visual ao card (não é imagem real do
// item, por isso o selo "ARTE"); leilão fica de fora porque ganha um card
// em destaque próprio.
const ITEM_ART: Record<string, { from: string; to: string; stroke: string }> = {
  week_off: { from: "#1e3a5f", to: "transparent", stroke: "#9fc2ff" },
  aniversario: { from: "#4a1f3d", to: "transparent", stroke: "#ff9ad1" },
  music_boost: { from: "#1f4a3a", to: "transparent", stroke: "#9affc9" },
  album_boost: { from: "#1f4a3a", to: "transparent", stroke: "#9affc9" },
  award_minuto: { from: "#4a3a1f", to: "transparent", stroke: "#ffd79a" },
  premiere_clipe: { from: "#3d1f4a", to: "transparent", stroke: "#d79aff" },
  comercial: { from: "#2a1f4a", to: "transparent", stroke: "#b8a9ff" },
  estreia_hits: { from: "#4a3a1f", to: "transparent", stroke: "#ffd79a" },
  playlist: { from: "#1f3a4a", to: "transparent", stroke: "#9adfff" },
};
const ART_PADRAO = { from: "#2a2a2a", to: "transparent", stroke: "currentColor" };

function formatMoeda(valor: number): string {
  return valor.toLocaleString("pt-BR");
}

function ArtistaSelect({
  artistas,
  value,
  onChange,
  placeholder,
}: {
  artistas: { nome: string; saldoEcoin: number }[];
  value: string;
  onChange: (nome: string) => void;
  placeholder?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const selecionado = artistas.find((a) => a.nome === value);

  return (
    <div className="relative mb-3">
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        className="w-full flex items-center gap-2.5 px-3 py-2.5 bg-superficie-1 border border-linha rounded-2xl text-sm outline-none focus:border-primary/50 transition"
      >
        <span className="flex-1 min-w-0 text-left truncate">
          {selecionado ? `${selecionado.nome} — R$ ${formatMoeda(selecionado.saldoEcoin)}` : placeholder || "Selecione"}
        </span>
        <ChevronDown className={`size-4 text-muted-foreground shrink-0 transition-transform ${aberto ? "rotate-180" : ""}`} />
      </button>

      {aberto && (
        <div className="absolute z-10 top-full left-0 right-0 mt-1.5 max-h-56 overflow-y-auto rounded-2xl border border-linha bg-[#11141c] shadow-xl shadow-veu-40 py-1.5">
          {artistas.map((a) => (
            <button
              key={a.nome}
              type="button"
              onClick={() => {
                onChange(a.nome);
                setAberto(false);
              }}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-superficie-1 transition ${
                a.nome === value ? "bg-primary/10" : ""
              }`}
            >
              <span className="truncate">{a.nome}</span>
              <span className="shrink-0 text-xs text-muted-foreground">R$ {formatMoeda(a.saldoEcoin)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function MusicaSelect({
  opcoes,
  value,
  onChange,
  placeholder,
  vazioLabel,
}: {
  opcoes: string[];
  value: string;
  onChange: (titulo: string) => void;
  placeholder?: string;
  vazioLabel?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState("");
  const opcoesFiltradas = busca.trim()
    ? opcoes.filter((o) => o.toLowerCase().includes(busca.trim().toLowerCase()))
    : opcoes;

  return (
    <div className="relative mb-4">
      <button
        type="button"
        onClick={() => {
          if (opcoes.length === 0) return;
          setBusca("");
          setAberto((v) => !v);
        }}
        disabled={opcoes.length === 0}
        className="w-full flex items-center gap-2.5 px-3 py-2.5 bg-superficie-1 border border-linha rounded-2xl text-sm outline-none focus:border-primary/50 transition disabled:opacity-50"
      >
        <span className="flex-1 min-w-0 text-left truncate">
          {value || (opcoes.length === 0 ? vazioLabel || "Nenhuma música desse artista nos charts" : placeholder || "Selecione")}
        </span>
        <ChevronDown className={`size-4 text-muted-foreground shrink-0 transition-transform ${aberto ? "rotate-180" : ""}`} />
      </button>

      {aberto && opcoes.length > 0 && (
        <div className="absolute z-10 top-full left-0 right-0 mt-1.5 rounded-2xl border border-linha bg-[#11141c] shadow-xl shadow-veu-40 overflow-hidden">
          <div className="p-1.5 border-b border-linha">
            <input
              autoFocus
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar..."
              className="w-full px-2.5 py-2 bg-superficie-1 rounded-xl text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
          <div className="max-h-48 overflow-y-auto py-1.5">
            {opcoesFiltradas.length === 0 && (
              <p className="px-3 py-2 text-xs text-muted-foreground">Nada encontrado.</p>
            )}
            {opcoesFiltradas.map((titulo) => (
            <button
              key={titulo}
              type="button"
              onClick={() => {
                onChange(titulo);
                setAberto(false);
              }}
              className={`w-full px-3 py-2 text-left text-sm truncate hover:bg-superficie-1 transition ${
                titulo === value ? "bg-primary/10" : ""
              }`}
            >
              {titulo}
            </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function MarketPage() {
  const { user } = useTelegramUser();
  const tgId = user?.id || "";
  const navigate = useNavigate();

  const [itens, setItens] = useState<MarketItem[] | null>(null);
  const [saldoPrestigio, setSaldoPrestigio] = useState(0);
  const [artistas, setArtistas] = useState<{ nome: string; saldoEcoin: number }[]>([]);
  const [comprando, setComprando] = useState<MarketItem | null>(null);
  const [detalhe, setDetalhe] = useState("");
  const [artistaSelecionado, setArtistaSelecionado] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [musicasEmChart, setMusicasEmChart] = useState<{ label: string; artist: string; title: string }[]>([]);
  const [albunsEmChart, setAlbunsEmChart] = useState<{ label: string; artist: string; title: string }[]>([]);
  const [boostPlataforma, setBoostPlataforma] = useState<"SPOTIFY" | "APPLE MUSIC" | "YOUTUBE" | "">("");

  const [bannerModalOpen, setBannerModalOpen] = useState(false);
  const [bannerArtista, setBannerArtista] = useState("");
  const [bannerPlataforma, setBannerPlataforma] = useState<"SPOTIFY" | "APPLE MUSIC" | "YOUTUBE" | "">("");
  const [bannerOpcoes, setBannerOpcoes] = useState<
    { titulo: string; topicoId: string; capa: string | null; tipo: string }[]
  >([]);
  const [bannerOpcaoTopicoId, setBannerOpcaoTopicoId] = useState("");
  const [bannerOpcaoAberto, setBannerOpcaoAberto] = useState(false);
  const [bannerOpcaoBusca, setBannerOpcaoBusca] = useState("");
  const [bannerImageFile, setBannerImageFile] = useState<File | null>(null);
  const [bannerImagePreview, setBannerImagePreview] = useState<string | null>(null);
  const [bannerSubmitting, setBannerSubmitting] = useState(false);
  const { cropModal: bannerCropModal, cropImage: cropBannerImage } = useImageCrop({
    targetW: 1200,
    targetH: 400,
    shape: "square",
    title: "Editar banner",
  });

  const load = () => {
    if (!tgId || tgId === "guest") return;
    api.listarMarketProdutos(tgId).then((d) => {
      setItens(d.itens);
      setSaldoPrestigio(d.saldoPrestigio);
      setArtistas(d.artistas);
    });
  };

  useEffect(load, [tgId]);

  const grupos = useMemo(() => {
    if (!itens) return [];
    const ordem: string[] = [];
    const porCategoria = new Map<string, MarketItem[]>();
    for (const item of itens) {
      const chave = item.categoria || "Outros";
      if (!porCategoria.has(chave)) {
        porCategoria.set(chave, []);
        ordem.push(chave);
      }
      porCategoria.get(chave)!.push(item);
    }
    return ordem.map((categoria) => ({ categoria, itens: porCategoria.get(categoria)! }));
  }, [itens]);

  const saldoAtivo = comprando?.moeda === "ecoin" ? artistas.find((a) => a.nome === artistaSelecionado)?.saldoEcoin ?? 0 : saldoPrestigio;

  const musicasDoArtistaSelecionado = useMemo(() => {
    const alvo = artistaSelecionado.trim().toLowerCase();
    return musicasEmChart.filter((m) => m.artist.trim().toLowerCase() === alvo).map((m) => m.title);
  }, [musicasEmChart, artistaSelecionado]);

  const albunsDoArtistaSelecionado = useMemo(() => {
    const alvo = artistaSelecionado.trim().toLowerCase();
    return albunsEmChart.filter((a) => a.artist.trim().toLowerCase() === alvo).map((a) => a.title);
  }, [albunsEmChart, artistaSelecionado]);

  useEffect(() => {
    if (comprando?.id === "music_boost" || comprando?.id === "album_boost") setDetalhe("");
  }, [artistaSelecionado, comprando?.id]);

  const abrirCompra = (item: MarketItem) => {
    if (item.tipoEspecial === "leilao") {
      haptic.selection();
      navigate({ to: "/market/leilao" });
      return;
    }
    if (item.id === "aniversario" && !item.disponivel) {
      haptic.light();
      toast.info("Esse item só fica disponível na semana do seu aniversário.");
      return;
    }
    haptic.selection();
    setDetalhe("");
    setBoostPlataforma("");
    setArtistaSelecionado(item.moeda === "ecoin" ? artistas[0]?.nome || "" : "");
    setComprando(item);
    if (item.id === "music_boost" && musicasEmChart.length === 0) {
      api.listarMusicasEmChart().then(setMusicasEmChart);
    }
    if (item.id === "album_boost" && albunsEmChart.length === 0) {
      api.listarAlbunsEmChart().then(setAlbunsEmChart);
    }
  };

  const abrirBannerModal = () => {
    if (artistas.length === 0) {
      toast.error("Você precisa ter um artista pra divulgar.");
      return;
    }
    haptic.selection();
    setBannerArtista(artistas[0].nome);
    setBannerPlataforma("");
    setBannerOpcaoTopicoId("");
    setBannerOpcaoAberto(false);
    setBannerOpcoes([]);
    setBannerImageFile(null);
    setBannerImagePreview(null);
    setBannerModalOpen(true);
  };

  useEffect(() => {
    if (!bannerModalOpen || !bannerArtista || !tgId) return;
    api.listarBannerOpcoes(tgId, bannerArtista).then(setBannerOpcoes);
    setBannerOpcaoTopicoId("");
    setBannerOpcaoBusca("");
  }, [bannerModalOpen, bannerArtista, tgId]);

  const bannerOpcaoSelecionada = bannerOpcoes.find((o) => o.topicoId === bannerOpcaoTopicoId);
  const bannerOpcoesFiltradas = useMemo(() => {
    const termo = normalizeNome(bannerOpcaoBusca);
    if (!termo) return bannerOpcoes;
    return bannerOpcoes.filter((o) => normalizeNome(o.titulo).includes(termo));
  }, [bannerOpcoes, bannerOpcaoBusca]);
  const bannerPreco = PLATAFORMAS_BANNER.find((p) => p.valor === bannerPlataforma)?.preco ?? 0;
  const bannerSaldoArtista = artistas.find((a) => a.nome === bannerArtista)?.saldoEcoin ?? 0;

  const confirmarCompraBanner = async () => {
    if (bannerSubmitting) return;
    if (!bannerPlataforma || !bannerOpcaoSelecionada || !bannerImageFile) {
      toast.error("Preencha plataforma, música/álbum e a imagem do banner.");
      return;
    }
    if (bannerSaldoArtista < bannerPreco) {
      toast.error("ECoin insuficiente.");
      return;
    }
    setBannerSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("file", bannerImageFile);
      formData.append("fileName", `SPOTLIGHT_${Date.now()}_${bannerImageFile.name}`);
      formData.append("folderType", "socialPosts");
      const uploadRes = await fetch("/api/gestao/upload", { method: "POST", body: formData }).then((r) => r.json());
      if (!uploadRes?.success || !uploadRes?.data?.fileUrl) throw new Error("Falha ao enviar a imagem.");

      const res = await api.comprarBanner({
        telegramId: tgId,
        usuario: user?.name || "",
        artista: bannerArtista,
        plataforma: bannerPlataforma,
        musicaOuAlbum: bannerOpcaoSelecionada.titulo,
        topicoId: bannerOpcaoSelecionada.topicoId,
        imagemUrl: uploadRes.data.fileUrl,
        tab: bannerOpcaoSelecionada.tipo === "albuns" ? "albuns" : "musicas",
      });
      if (res.success) {
        haptic.success();
        toast.success("Spotlight ativado! Seu banner já entrou na fila da home.");
        setBannerModalOpen(false);
        load();
      } else {
        toast.error(res.error || "Não foi possível comprar o banner.");
      }
    } catch (err: any) {
      toast.error(err?.message || "Erro de conexão.");
    } finally {
      setBannerSubmitting(false);
    }
  };

  const confirmarCompra = async () => {
    if (!comprando || submitting) return;
    if (comprando.pedeDetalhe && !detalhe.trim()) return;
    if (comprando.moeda === "ecoin" && !artistaSelecionado) {
      toast.error("Selecione o artista.");
      return;
    }
    if ((comprando.id === "music_boost" || comprando.id === "album_boost") && !boostPlataforma) {
      toast.error("Escolha em qual plataforma impulsionar.");
      return;
    }
    if (saldoAtivo < comprando.preco) {
      toast.error(comprando.moeda === "ecoin" ? "ECoin insuficiente." : "Prestígio insuficiente.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.comprarMarketProduto({
        itemId: comprando.id,
        telegramId: tgId,
        usuario: user?.name || "",
        artista: comprando.moeda === "ecoin" ? artistaSelecionado : undefined,
        detalhe: detalhe.trim(),
        plataforma:
          comprando.id === "music_boost" || comprando.id === "album_boost" ? boostPlataforma : undefined,
      });
      if (res.success) {
        haptic.success();
        toast.success(`${comprando.nome} resgatado!`);
        if (comprando.moeda === "prestigio") {
          setSaldoPrestigio(res.data?.saldoPrestigio ?? saldoPrestigio - comprando.preco);
        } else {
          load();
        }
        setComprando(null);
      } else {
        toast.error(res.error || "Não foi possível comprar.");
      }
    } catch {
      toast.error("Erro de conexão.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pb-24 px-4 pt-6 max-w-md mx-auto min-h-screen relative overflow-x-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[420px] h-[280px] rounded-full bg-primary/15 blur-3xl"
      />

      <header className="relative flex items-center gap-3 mb-5">
        <Link to="/" className="size-9 rounded-full bg-superficie-1 border border-linha grid place-items-center shrink-0">
          <ChevronLeft className="size-5" />
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-black uppercase tracking-tight flex items-center gap-2">
            <ShoppingBag className="size-5 text-primary shrink-0" /> <span className="truncate">Empire Market</span>
          </h1>
          <p className="text-[11px] text-muted-foreground truncate">Troque prestígio e ECoin por vantagens</p>
        </div>
        <Link
          to="/market/regras"
          onClick={() => haptic.selection()}
          aria-label="Entenda os prestígios"
          className="size-9 rounded-full bg-superficie-1 border border-linha grid place-items-center shrink-0 hover:bg-superficie-2 transition"
        >
          <Info className="size-4" />
        </Link>
      </header>

      {/* Hero de saldo */}
      <div className="relative mb-6 p-5 rounded-[28px] bg-gradient-to-br from-primary/15 via-transparent to-transparent border border-primary/25 overflow-hidden">
        <Sparkles className="size-20 absolute -right-3 -top-3 text-primary/25" />
        <p className="relative text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-3 flex items-center gap-1.5">
          <Coins className="size-3.5" /> Seu saldo
        </p>
        <div className="relative flex items-stretch gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-2xl font-black text-primary truncate">{formatMoeda(saldoPrestigio)}</p>
            <p className="text-[11px] text-muted-foreground font-bold mt-0.5">Prestígio</p>
          </div>
          {artistas.length > 0 && (
            <>
              <div className="w-px bg-superficie-2 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-2xl font-black truncate">{formatMoeda(artistas.reduce((s, a) => s + a.saldoEcoin, 0))}</p>
                <p className="text-[11px] text-muted-foreground font-bold mt-0.5 truncate">
                  ECoin ({artistas.length} {artistas.length === 1 ? "artista" : "artistas"})
                </p>
              </div>
            </>
          )}
        </div>
      </div>

      {artistas.length > 0 && (
        <div className="mb-6 p-4 rounded-2xl bg-white/[0.03] border border-linha">
          <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-1">
            <Sparkles className="size-3" /> ECoin por artista
          </p>
          <div className="flex flex-col gap-1.5">
            {artistas.map((a) => (
              <div key={a.nome} className="flex items-center justify-between text-sm gap-2">
                <span className="font-bold truncate min-w-0">{a.nome}</span>
                <span className="font-black text-primary shrink-0">R$ {formatMoeda(a.saldoEcoin)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Categorias — fileira rolável (nunca corta o nome da categoria) */}
      {grupos.length > 1 && (
        <div className="mb-6 flex gap-2 overflow-x-auto -mx-4 px-4" style={{ scrollbarWidth: "none" }}>
          {grupos.map(({ categoria, itens: itensDaCategoria }) => (
            <a
              key={categoria}
              href={`#cat-${categoria}`}
              onClick={() => haptic.selection()}
              className="shrink-0 flex flex-col items-center gap-1.5 min-w-[68px] max-w-[96px] px-2 py-3 rounded-2xl bg-white/[0.03] border border-linha hover:bg-white/[0.06] transition text-center"
            >
              <span className="text-primary shrink-0">{ICONES[itensDaCategoria[0]?.icone] || <ShoppingBag className="size-6" />}</span>
              <span className="text-[9px] font-black uppercase tracking-wide leading-tight">{categoria}</span>
            </a>
          ))}
        </div>
      )}

      {artistas.length > 0 && (
        <button
          onClick={abrirBannerModal}
          className="w-full flex items-center gap-4 p-4 mb-6 rounded-2xl bg-gradient-to-r from-fundo-ambar-500-15 to-primary/10 border border-linha-ambar-400-25 hover:border-linha-ambar-400-40 transition-all text-left"
        >
          <div className="size-12 rounded-xl bg-fundo-ambar-400-20 text-texto-ambar-300 grid place-items-center shrink-0">
            <Radio className="size-6" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-black uppercase tracking-tight">Spotlight Banner</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Banner em destaque na home por 4 dias — comentários vindos dele geram playlist bônus.
            </p>
          </div>
        </button>
      )}

      <div className="space-y-7">
        {itens === null
          ? [1, 2, 3, 4].map((i) => (
              <div key={i} className="grid grid-cols-2 gap-3">
                <div className="aspect-[4/3] rounded-2xl bg-superficie-1 animate-pulse" />
                <div className="aspect-[4/3] rounded-2xl bg-superficie-1 animate-pulse" />
              </div>
            ))
          : grupos.map(({ categoria, itens: itensDaCategoria }) => (
              <div key={categoria} id={`cat-${categoria}`} className="scroll-mt-4">
                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-2.5 px-1">
                  {categoria}
                </p>
                <div className="grid grid-cols-2 gap-3">
                  {itensDaCategoria.map((item) => {
                    const bloqueadoAniversario = item.id === "aniversario" && !item.disponivel;
                    const ehLeilao = item.tipoEspecial === "leilao";
                    const art = ITEM_ART[item.icone] || ART_PADRAO;
                    return (
                      <button
                        key={item.id}
                        onClick={() => abrirCompra(item)}
                        className={`text-left rounded-2xl bg-white/[0.03] border border-linha overflow-hidden transition-all ${
                          ehLeilao ? "col-span-2" : ""
                        } ${bloqueadoAniversario ? "opacity-50" : "hover:bg-white/[0.06]"}`}
                      >
                        <div
                          className={`relative flex items-center justify-center px-1 ${ehLeilao ? "aspect-[21/9]" : "aspect-[4/3]"}`}
                          style={{ background: `linear-gradient(135deg, ${art.from}, ${art.to})` }}
                        >
                          <span style={{ color: art.stroke }}>
                            {ICONES[item.icone]
                              ? React.cloneElement(ICONES[item.icone], {
                                  className: ehLeilao ? "size-9 opacity-90" : "size-7 opacity-90",
                                })
                              : <ShoppingBag className="size-7 opacity-90" />}
                          </span>
                          <span className="absolute top-2 left-2 text-[8px] font-black uppercase tracking-wide text-texto-principal-50 bg-veu-30 px-1.5 py-0.5 rounded-full">
                            Arte
                          </span>
                          {ehLeilao ? (
                            <span className="absolute top-2 right-2 flex items-center gap-1 px-2.5 py-1 rounded-full bg-veu-55 text-texto-principal text-[10px] font-black uppercase">
                              <Gavel className="size-3" /> Leilão
                            </span>
                          ) : bloqueadoAniversario ? (
                            <span className="absolute top-2 right-2 px-2.5 py-1 rounded-full bg-veu-55 text-muted-foreground text-[9px] font-black uppercase">
                              Bloqueado
                            </span>
                          ) : (
                            <span className="absolute bottom-2 left-2 flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary text-primary-foreground text-[10px] font-black">
                              <Coins className="size-3" /> {formatMoeda(item.preco)}
                            </span>
                          )}
                        </div>
                        <div className="p-2.5">
                          <p className="text-[11px] font-black uppercase tracking-tight leading-tight">{item.nome}</p>
                          <p className="text-[9px] text-muted-foreground font-bold mt-0.5 leading-snug">
                            {bloqueadoAniversario ? "Só na semana do seu aniversário" : item.descricao}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
      </div>

      {comprando && (
        <div
          className="fixed inset-0 z-50 bg-veu-70 backdrop-blur-sm grid place-items-end sm:place-items-center p-0 sm:p-4"
          onClick={() => !submitting && setComprando(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-card rounded-t-3xl sm:rounded-3xl p-6 border border-linha"
          >
            <div className="size-12 rounded-xl bg-primary/15 text-primary grid place-items-center mb-3">
              {ICONES[comprando.icone] || <ShoppingBag className="size-6" />}
            </div>
            <h3 className="text-lg font-black uppercase tracking-tight mb-1">{comprando.nome}</h3>
            <p className="text-sm text-muted-foreground mb-4">{comprando.descricao}</p>

            {comprando.moeda === "ecoin" && (
              <ArtistaSelect
                artistas={artistas}
                value={artistaSelecionado}
                onChange={setArtistaSelecionado}
                placeholder="Selecione o artista"
              />
            )}

            {(comprando.id === "music_boost" || comprando.id === "album_boost") && (
              <>
                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1.5">
                  Plataforma
                </p>
                <div className="grid grid-cols-3 gap-1.5 mb-3">
                  {PLATAFORMAS_BOOST.map((p) => (
                    <button
                      key={p.valor}
                      type="button"
                      onClick={() => setBoostPlataforma(p.valor)}
                      className={`py-2.5 px-1 rounded-xl text-[10px] font-black uppercase tracking-wide text-center truncate transition ${
                        boostPlataforma === p.valor
                          ? "bg-primary text-primary-foreground"
                          : "bg-superficie-1 border border-linha text-muted-foreground"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </>
            )}

            {comprando.pedeDetalhe && comprando.id === "music_boost" ? (
              <MusicaSelect
                opcoes={musicasDoArtistaSelecionado}
                value={detalhe}
                onChange={setDetalhe}
                placeholder="Selecione a música"
              />
            ) : comprando.pedeDetalhe && comprando.id === "album_boost" ? (
              <MusicaSelect
                opcoes={albunsDoArtistaSelecionado}
                value={detalhe}
                onChange={setDetalhe}
                placeholder="Selecione o álbum"
                vazioLabel="Nenhum álbum desse artista nos charts"
              />
            ) : (
              comprando.pedeDetalhe && (
                <input
                  type="text"
                  value={detalhe}
                  onChange={(e) => setDetalhe(e.target.value)}
                  placeholder={comprando.detalhePlaceholder}
                  className="w-full mb-4 px-4 py-3 bg-superficie-1 border border-linha rounded-2xl text-sm outline-none focus:border-primary/50 transition"
                />
              )
            )}

            <div className="flex items-center justify-between mb-4 p-3 rounded-xl bg-superficie-1">
              <span className="text-xs font-bold text-muted-foreground">Custo</span>
              <span className="flex items-center gap-1 text-sm font-black text-primary">
                <Coins className="size-4" />
                {comprando.moeda === "ecoin" ? `R$ ${formatMoeda(comprando.preco)}` : formatMoeda(comprando.preco)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setComprando(null)}
                disabled={submitting}
                className="py-3 rounded-full bg-superficie-1 border border-linha font-black text-xs uppercase tracking-wider disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                onClick={confirmarCompra}
                disabled={
                  submitting ||
                  (comprando.pedeDetalhe && !detalhe.trim()) ||
                  (comprando.moeda === "ecoin" && !artistaSelecionado) ||
                  ((comprando.id === "music_boost" || comprando.id === "album_boost") && !boostPlataforma) ||
                  saldoAtivo < comprando.preco
                }
                className="py-3 rounded-full bg-primary text-primary-foreground font-black text-xs uppercase tracking-wider disabled:opacity-40 flex items-center justify-center gap-1.5"
              >
                {submitting ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                Resgatar
              </button>
            </div>
          </div>
        </div>
      )}

      {bannerModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-veu-70 backdrop-blur-sm grid place-items-end sm:place-items-center p-0 sm:p-4"
          onClick={() => !bannerSubmitting && setBannerModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-card rounded-t-3xl sm:rounded-3xl p-6 border border-linha max-h-[90vh] overflow-y-auto"
          >
            <div className="size-12 rounded-xl bg-fundo-ambar-400-20 text-texto-ambar-300 grid place-items-center mb-3">
              <Radio className="size-6" />
            </div>
            <h3 className="text-lg font-black uppercase tracking-tight mb-1">Spotlight Banner</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Destaque o seu single ou álbum por até 4 dias. Ao receber um comentário que veio desse clique, você
              receberá um impulso em sua música em um dos charts escolhidos abaixo.
            </p>

            {artistas.length > 1 && (
              <ArtistaSelect artistas={artistas} value={bannerArtista} onChange={setBannerArtista} />
            )}

            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1.5">Plataforma</p>
            <div className="grid grid-cols-3 gap-1.5 mb-3">
              {PLATAFORMAS_BANNER.map((p) => (
                <button
                  key={p.valor}
                  onClick={() => setBannerPlataforma(p.valor)}
                  className={`py-2.5 px-2 rounded-xl text-[10px] font-black uppercase tracking-wide text-center transition ${
                    bannerPlataforma === p.valor
                      ? "bg-primary text-primary-foreground"
                      : "bg-superficie-1 border border-linha text-muted-foreground"
                  }`}
                >
                  {p.label}
                  <br />
                  R$ {formatMoeda(p.preco)}
                </button>
              ))}
            </div>

            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1.5">
              Música ou álbum
            </p>
            <div className="mb-3">
              <button
                type="button"
                onClick={() => bannerOpcoes.length > 0 && setBannerOpcaoAberto((v) => !v)}
                disabled={bannerOpcoes.length === 0}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 bg-superficie-1 border border-linha rounded-2xl text-sm outline-none focus:border-primary/50 transition disabled:opacity-50"
              >
                <Disc className="size-4 text-muted-foreground shrink-0" />
                <span className="flex-1 min-w-0 text-left truncate">
                  {bannerOpcaoSelecionada
                    ? bannerOpcaoSelecionada.titulo
                    : bannerOpcoes.length === 0
                      ? "Nenhum lançamento com tópico ainda"
                      : "Selecione"}
                </span>
                <ChevronDown
                  className={`size-4 text-muted-foreground shrink-0 transition-transform ${bannerOpcaoAberto ? "rotate-180" : ""}`}
                />
              </button>

              {bannerOpcaoAberto && bannerOpcoes.length > 0 && (
                <div className="mt-1.5 rounded-2xl border border-linha bg-[#11141c] shadow-xl shadow-veu-40 overflow-hidden">
                  <div className="flex items-center gap-2 px-3 py-2 border-b border-linha">
                    <Search className="size-4 text-muted-foreground shrink-0" />
                    <input
                      type="text"
                      value={bannerOpcaoBusca}
                      onChange={(e) => setBannerOpcaoBusca(e.target.value)}
                      placeholder="Pesquisar por nome..."
                      autoFocus
                      className="flex-1 min-w-0 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                    />
                  </div>
                  <div
                    className="max-h-56 overflow-y-auto overscroll-contain py-1.5"
                    style={{ touchAction: "pan-y" }}
                  >
                    {bannerOpcoesFiltradas.length === 0 ? (
                      <p className="px-3 py-3 text-sm text-muted-foreground text-center">
                        Nenhum resultado pra "{bannerOpcaoBusca}"
                      </p>
                    ) : (
                      bannerOpcoesFiltradas.map((o) => (
                        <button
                          key={o.topicoId}
                          type="button"
                          onClick={() => {
                            setBannerOpcaoTopicoId(o.topicoId);
                            setBannerOpcaoAberto(false);
                          }}
                          className={`w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-superficie-1 transition ${
                            o.topicoId === bannerOpcaoTopicoId ? "bg-primary/10" : ""
                          }`}
                        >
                          <Disc className="size-4 text-muted-foreground shrink-0" />
                          <span className="flex-1 min-w-0 truncate text-sm">{o.titulo}</span>
                          {o.tipo === "albuns" && (
                            <span className="shrink-0 text-[9px] font-black uppercase tracking-wide text-muted-foreground bg-superficie-2 px-2 py-0.5 rounded-full">
                              Álbum
                            </span>
                          )}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1.5">
              Imagem do banner (corte 3:1)
            </p>
            <label className="block border-2 border-dashed border-linha-3 rounded-2xl p-4 text-center cursor-pointer hover:border-linha-5 transition mb-4">
              {bannerImagePreview ? (
                <img src={bannerImagePreview} alt="" className="w-full aspect-[3/1] object-cover rounded-xl" />
              ) : (
                <div className="flex flex-col items-center gap-1.5 py-3">
                  <ImageIcon className="size-5 text-muted-foreground" />
                  <p className="text-xs font-bold text-muted-foreground">Toque para enviar a imagem</p>
                </div>
              )}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  const cropped = await cropBannerImage(file);
                  if (!cropped) return;
                  setBannerImageFile(cropped);
                  setBannerImagePreview(URL.createObjectURL(cropped));
                }}
              />
            </label>

            <div className="flex items-center justify-between mb-4 p-3 rounded-xl bg-superficie-1">
              <span className="text-xs font-bold text-muted-foreground">Custo</span>
              <span className="flex items-center gap-1 text-sm font-black text-primary">
                <Coins className="size-4" />
                R$ {formatMoeda(bannerPreco)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setBannerModalOpen(false)}
                disabled={bannerSubmitting}
                className="py-3 rounded-full bg-superficie-1 border border-linha font-black text-xs uppercase tracking-wider disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                onClick={confirmarCompraBanner}
                disabled={
                  bannerSubmitting ||
                  !bannerPlataforma ||
                  !bannerOpcaoSelecionada ||
                  !bannerImageFile ||
                  bannerSaldoArtista < bannerPreco
                }
                className="py-3 rounded-full bg-primary text-primary-foreground font-black text-xs uppercase tracking-wider disabled:opacity-40 flex items-center justify-center gap-1.5"
              >
                {bannerSubmitting ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                Ativar
              </button>
            </div>
          </div>
        </div>
      )}
      {bannerCropModal}
    </div>
  );
}
