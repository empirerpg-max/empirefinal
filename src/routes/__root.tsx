import {
  Outlet,
  Link,
  createRootRouteWithContext,
  HeadContent,
  Scripts,
  useLocation,
  useRouter,
  useRouterState,
} from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Home,
  Crown,
  Library,
  Disc3,
  ListMusic,
  Menu,
  X,
  User,
  Building2,
  ChevronDown,
  TrendingUp,
  Archive,
  Search,
  HelpCircle,
  Share2,
  Tv,
  Send,
  Target,
  PlayCircle,
  Plus,
  LogOut,
  ShoppingBag,
  RefreshCw,
} from "lucide-react";
import { useEffect, useLayoutEffect, useState } from "react";
import { Toaster, toast } from "sonner";
import { motion, AnimatePresence } from "motion/react";
import { useTelegramUser, haptic, useTelegramBackButton } from "@/lib/telegram";
import { api, driveImg, driveRawImg, type Artist } from "@/lib/api";
import { useServiceWorkerUpdate } from "@/lib/pwa";
import { ajustarRelogio, cabecalhoConfiavel } from "@/lib/semana";
import { iniciarMedicaoUso, usoGlobal } from "@/lib/uso/envio";
import { acaoDaRequisicao, telaDaRota } from "@/lib/uso/coletor";
import { useImageCrop } from "@/hooks/use-image-crop";
import { InstallPrompt } from "@/components/InstallPrompt";
import { NotificationBell } from "@/components/NotificationBell";
import { BuscaRapida } from "@/components/BuscaRapida";
import {
  LoginScreen,
  getStoredLogin,
  clearStoredLogin,
  getStoredSessionToken,
  isImpersonating,
  stopImpersonating,
  type LoginResult,
} from "@/components/LoginScreen";
import { VmaNominationPopup } from "@/components/VmaNominationPopup";
import { FestivalNominationPopup } from "@/components/FestivalNominationPopup";
import { VotacaoReminderPopup } from "@/components/VotacaoReminderPopup";
import { EmpirePlayerProvider, useEmpirePlayer } from "@/components/EmpirePlay/PlayerContext";
import { MusicPlayer } from "@/components/EmpirePlay/MusicPlayer";
import { VideoPlayer } from "@/components/EmpirePlay/VideoPlayer";
import { TvPlayerProvider } from "@/components/EmpireTV/TvPlayerContext";
import { TvMiniPlayer } from "@/components/EmpireTV/TvMiniPlayer";

// useLayoutEffect no navegador; useEffect no servidor (sem aviso de SSR).
const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

const GRAVADORAS = ["King & Queen", "Crown", "Independent"] as const;

function GlobalLinkModal({ onClose }: { onClose: () => void }) {
  const { user } = useTelegramUser();
  const [tab, setTab] = useState<"link" | "create">("link");
  const [available, setAvailable] = useState<Artist[] | null>(null);
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [linking, setLinking] = useState(false);

  const [novoNome, setNovoNome] = useState("");
  const [novoFotoFile, setNovoFotoFile] = useState<File | null>(null);
  const [novoFotoPreview, setNovoFotoPreview] = useState("");
  const [novoGravadora, setNovoGravadora] = useState("");
  const [creating, setCreating] = useState(false);
  const [uploadingFoto, setUploadingFoto] = useState(false);
  // Foto do artista é exibida em círculo no perfil dele — mesma convenção
  // usada em FotoModal (artistas.$nome.index.tsx).
  const { cropModal: novoFotoCropModal, cropImage: cropNovaFoto } = useImageCrop({
    targetW: 400,
    targetH: 400,
    shape: "circle",
    title: "Editar foto do artista",
  });

  const handleNovoFotoSelect = async (file: File) => {
    const cropped = await cropNovaFoto(file);
    if (!cropped) return;
    setNovoFotoFile(cropped);
    setNovoFotoPreview(URL.createObjectURL(cropped));
  };

  useEffect(() => {
    api.getArtistasSemId().then(setAvailable);
  }, []);

  const filtered = (available || []).filter((a) => a.nome.toLowerCase().includes(q.toLowerCase()));

  const toggle = (nome: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(nome)) next.delete(nome);
      else next.add(nome);
      return next;
    });
  };

  const handleLinkAll = async () => {
    if (!user || user.id === "guest" || selected.size === 0) return;
    setLinking(true);
    let ok = 0,
      fail = 0;
    for (const nome of selected) {
      try {
        const res = await api.vincularArtista(nome, user.id);
        if (res.ok) ok++;
        else fail++;
      } catch {
        fail++;
      }
    }
    setLinking(false);
    if (ok > 0) {
      toast.success(`${ok} artista${ok > 1 ? "s" : ""} vinculado${ok > 1 ? "s" : ""}!`, {
        description: fail > 0 ? `${fail} falharam.` : "Império expandido.",
      });
      setAvailable((prev) => (prev || []).filter((x) => !selected.has(x.nome)));
      setSelected(new Set());
      onClose();
    } else {
      toast.error("Nenhum vínculo concluído");
    }
  };

  const handleCreate = async () => {
    if (!user || user.id === "guest") {
      toast.error("Entre na sua conta primeiro");
      return;
    }
    if (!novoNome.trim() || !novoGravadora.trim()) {
      toast.error("Nome e gravadora são obrigatórios");
      return;
    }
    setCreating(true);
    try {
      let fotoUrl = "";
      if (novoFotoFile) {
        setUploadingFoto(true);
        fotoUrl = await api.uploadArtistPhoto(novoFotoFile);
        setUploadingFoto(false);
        if (!fotoUrl) {
          toast.error("Falha ao enviar a foto — tenta de novo.");
          setCreating(false);
          return;
        }
      }
      const res = await api.criarArtista({
        nome: novoNome.trim(),
        foto: fotoUrl,
        gravadora: novoGravadora.trim(),
        telegram_id: user.id,
      });
      if (res.ok) {
        toast.success("Artista criado!", { description: `${novoNome} entrou no seu plantel.` });
        setNovoNome("");
        setNovoFotoFile(null);
        setNovoFotoPreview("");
        setNovoGravadora("");
        onClose();
      } else {
        toast.error(res.erro || "Falha ao criar");
      }
    } catch {
      toast.error("Erro na conexão");
    } finally {
      setCreating(false);
      setUploadingFoto(false);
    }
  };

  // z-[115]: acima das páginas empilhadas do Beta (Meu Império, z 110) e
  // abaixo dos popups de premiação (z-[120]), como antes.
  return (
    <div role="dialog" aria-modal="true" aria-label="Vincular artista" className="fixed inset-0 z-[115] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="w-full max-w-sm bg-card border border-white/10 rounded-[3rem] p-6 shadow-2xl relative max-h-[85vh] flex flex-col"
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 opacity-50 hover:opacity-100 z-10"
        >
          <X className="size-5" />
        </button>

        <h3 className="text-lg font-black tracking-tighter mb-1 text-center">Gerenciar Artistas</h3>
        <p className="text-[10px] text-muted-foreground uppercase font-black tracking-widest text-center mb-4 opacity-60">
          Vincule existentes ou crie um novo
        </p>

        <div className="grid grid-cols-2 gap-2 p-1 bg-white/[0.03] border border-white/5 rounded-2xl mb-4">
          <button
            onClick={() => setTab("link")}
            className={`py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${tab === "link" ? "bg-primary text-primary-foreground shadow-lg" : "text-muted-foreground"}`}
          >
            Vincular
          </button>
          <button
            onClick={() => setTab("create")}
            className={`py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${tab === "create" ? "bg-primary text-primary-foreground shadow-lg" : "text-muted-foreground"}`}
          >
            Criar Novo
          </button>
        </div>

        {tab === "link" ? (
          <>
            <div className="relative mb-3">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Buscar artista..."
                className="w-full h-11 bg-white/5 border border-white/10 rounded-2xl pl-10 pr-4 text-sm font-bold uppercase tracking-tighter outline-none focus:border-primary/40"
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1 scrollbar-hide py-1 min-h-[200px]">
              {available === null ? (
                <div className="space-y-2">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="h-14 rounded-2xl bg-white/[0.03] animate-pulse" />
                  ))}
                </div>
              ) : filtered.length === 0 ? (
                <div className="text-center py-10 opacity-30">
                  <Library className="size-10 mx-auto mb-2" />
                  <p className="text-[10px] font-black uppercase">Nenhum artista vago</p>
                </div>
              ) : (
                filtered.map((a) => {
                  const isSel = selected.has(a.nome);
                  return (
                    <button
                      key={a.nome}
                      onClick={() => toggle(a.nome)}
                      className={`w-full flex items-center gap-3 p-3 rounded-2xl border transition-all text-left ${isSel ? "bg-primary/15 border-primary/40" : "bg-white/[0.03] border-white/5 hover:bg-white/[0.06]"}`}
                    >
                      <div
                        className={`size-5 rounded-md border-2 flex-shrink-0 grid place-items-center transition-all ${isSel ? "bg-primary border-primary" : "border-white/20"}`}
                      >
                        {isSel && (
                          <span className="text-[10px] font-black text-primary-foreground">✓</span>
                        )}
                      </div>
                      <div className="size-9 rounded-xl bg-primary/10 grid place-items-center font-black text-primary text-xs flex-shrink-0">
                        {a.nome[0]}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-black text-xs truncate uppercase tracking-tight">
                          {a.nome}
                        </p>
                        <p className="text-[10px] text-muted-foreground uppercase font-black opacity-50 truncate">
                          {a.gravadora}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <button
              disabled={selected.size === 0 || linking}
              onClick={handleLinkAll}
              className="mt-4 w-full h-14 rounded-[2rem] bg-primary text-primary-foreground font-black uppercase text-[11px] tracking-[0.2em] active:scale-95 transition-all disabled:opacity-30 disabled:cursor-not-allowed shadow-[0_10px_30px_rgba(var(--primary-rgb),0.3)]"
            >
              {linking
                ? "Vinculando..."
                : selected.size === 0
                  ? "Selecione ao menos um"
                  : `Vincular ${selected.size} artista${selected.size > 1 ? "s" : ""}`}
            </button>
          </>
        ) : (
          <div className="flex-1 overflow-y-auto pr-1 space-y-3">
            <div>
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1.5 block">
                Nome do artista *
              </label>
              <input
                value={novoNome}
                onChange={(e) => setNovoNome(e.target.value)}
                placeholder="Ex: Lana Empire"
                className="w-full h-12 bg-white/5 border border-white/10 rounded-2xl px-4 text-sm font-bold outline-none focus:border-primary/40"
              />
            </div>
            <div>
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1.5 block">
                Foto do artista
              </label>
              <div className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-2xl p-3">
                <div className="size-14 shrink-0 rounded-xl overflow-hidden bg-white/5 border border-white/10 grid place-items-center">
                  {novoFotoPreview ? (
                    <img src={novoFotoPreview} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <User className="size-5 text-muted-foreground/40" />
                  )}
                </div>
                <label className="flex-1 cursor-pointer px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-center text-[11px] font-black uppercase tracking-widest border border-white/10 transition">
                  {novoFotoFile ? "Trocar foto" : "Selecionar foto"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (f) handleNovoFotoSelect(f);
                    }}
                    className="hidden"
                  />
                </label>
              </div>
              <p className="text-[9px] text-muted-foreground/60 mt-1 px-1">
                Opcional. Enviado direto pro Drive quando você criar o artista.
              </p>
            </div>
            <div>
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1.5 block">
                Gravadora *
              </label>
              <select
                value={novoGravadora}
                onChange={(e) => setNovoGravadora(e.target.value)}
                className="w-full h-12 bg-white/5 border border-white/10 rounded-2xl px-4 text-sm font-bold outline-none focus:border-primary/40 appearance-none"
              >
                <option value="" disabled>
                  Selecione a gravadora
                </option>
                {GRAVADORAS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <button
              disabled={creating || !novoNome.trim() || !novoGravadora.trim()}
              onClick={handleCreate}
              className="mt-2 w-full h-14 rounded-[2rem] bg-primary text-primary-foreground font-black uppercase text-[11px] tracking-[0.2em] active:scale-95 transition-all disabled:opacity-30 shadow-[0_10px_30px_rgba(var(--primary-rgb),0.3)]"
            >
              {uploadingFoto ? "Enviando foto..." : creating ? "Criando..." : "Criar Artista"}
            </button>
          </div>
        )}
      </motion.div>
      {novoFotoCropModal}
    </div>
  );
}

import appCss from "../styles.css?url";
import logoIcon from "@/assets/logo-icon.png";
import { BetaProvider, useBeta } from "@/hooks/useBeta";
import { mostrarFaixa, mostrarSelo } from "@/lib/beta/regras";
import { naFileiraInicio } from "@/lib/beta/casca";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import { TEXTO_404, cascaDaVersao, espacosDoConteudo, mostrarVendoComo } from "@/lib/beta/casca-telas";
import { CascaBeta, useCascaBeta } from "@/components/CascaBeta/CascaBeta";
import { FileiraInicio } from "@/components/CascaBeta/FileiraInicio";
import { SeloBeta } from "@/components/Beta/SeloBeta";
import { FaixaVersaoAnterior, ALTURA_FAIXA } from "@/components/Beta/FaixaVersaoAnterior";
import logoFull from "@/assets/logo-full.png";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">{TEXTO_404.titulo}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {TEXTO_404.descricao}
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {TEXTO_404.voltar}
          </Link>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover, interactive-widget=resizes-content" },
      { name: "theme-color", content: "#000000" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "Empire" },
      { title: "Empire Hub" },
      {
        name: "description",
        content: "Gerencie seus artistas, suba nos charts e construa um império musical.",
      },
      { name: "author", content: "Empire RPG" },
      { property: "og:title", content: "Empire Hub" },
      {
        property: "og:description",
        content: "Gerencie seus artistas, suba nos charts e construa um império musical.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Empire Hub" },
      {
        name: "twitter:description",
        content: "Gerencie seus artistas, suba nos charts e construa um império musical.",
      },
      {
        property: "og:image",
        content:
          "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/130c3ca4-e5a2-42b6-b630-b40d622d345c/id-preview-b6ad8193--6634bb87-7b09-47bf-82c3-5047e8bc7caa.lovable.app-1777495380913.png",
      },
      {
        name: "twitter:image",
        content:
          "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/130c3ca4-e5a2-42b6-b630-b40d622d345c/id-preview-b6ad8193--6634bb87-7b09-47bf-82c3-5047e8bc7caa.lovable.app-1777495380913.png",
      },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "icon", type: "image/png", href: logoIcon },
      { rel: "apple-touch-icon", href: "/icons/apple-touch-icon.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Press+Start+2P&family=Poppins:wght@600;700;800&family=Fjalla+One&display=swap",
      },
    ],
    scripts: [{ src: "https://telegram.org/js/telegram-web-app.js" }],
  }),
  ssr: false,
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className="dark">
      <head>
        <HeadContent />
        {/* Roda antes do bundle React carregar — pega falhas que deixariam a tela em branco. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function () {
                function report(message, stack) {
                  try {
                    fetch("/api/log-error", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ message: message, stack: stack, path: location.pathname }),
                      keepalive: true,
                    }).catch(function () {});
                  } catch (e) {}
                }
                window.addEventListener("error", function (event) {
                  report(event.message || "Erro desconhecido antes do carregamento", event.error && event.error.stack);
                });
                window.addEventListener("unhandledrejection", function (event) {
                  var reason = event.reason;
                  report(reason && reason.message ? reason.message : String(reason), reason && reason.stack);
                });
              })();
            `,
          }}
        />
      </head>
      <body className="dark bg-background text-foreground">
        {children}
        <Scripts />
      </body>
    </html>
  );
}

// Botão fixo na barra do topo, em toda tela do app — recarrega a página
// inteira (dados frescos garantidos), pra quem cair numa tela "vazia" (chunk
// desatualizado depois de deploy, engasgo passageiro na leitura da planilha
// etc.) não precisar fechar e abrir o app de novo pra resolver.
function RefreshButton() {
  const [refreshing, setRefreshing] = useState(false);
  return (
    <button
      onClick={() => {
        if (refreshing) return;
        haptic.light();
        setRefreshing(true);
        window.location.reload();
      }}
      aria-label="Recarregar tela"
      title="Recarregar tela"
      className="relative size-9 sm:size-11 grid place-items-center rounded-full border border-white/10 bg-white/[0.04] text-foreground active:scale-95 transition-all hover:bg-white/[0.08] hover:border-primary/30 disabled:opacity-60"
      disabled={refreshing}
    >
      <RefreshCw className={`size-[18px] ${refreshing ? "animate-spin" : ""}`} />
    </button>
  );
}

// Menu fixo do app: Início, Catálogo (ex-Empire Play), Tour, Empire TV,
// Charts, Ponto, Social, Acervo, Perfil, e o botão de Criar (acesso rápido
// à Gestão de lançamentos).
function BottomNav() {
  const { pathname } = useLocation();
  const perfilFoto = getStoredLogin()?.fotoPerfil || "";
  // "sized" → "raw" (proxy autenticado, funciona mesmo com arquivo do
  // Drive não compartilhado publicamente) → "falhou". Mesmo fallback de
  // perfil.tsx/TopicThumbImg/AlbumCoverImg.
  const [fotoStage, setFotoStage] = useState<"sized" | "raw" | "falhou">("sized");
  // Sem isso, uma foto nova (trocada pelo heartbeat ou editada na planilha)
  // ficava presa no estágio da foto ANTERIOR (ex: "falhou") — o cascata
  // sized→raw→falhou só reagia a erro de carregamento, nunca a troca de URL.
  useEffect(() => {
    setFotoStage("sized");
  }, [perfilFoto]);
  const items = [
    { to: "/", label: "Início", icon: Home },
    { to: "/empire-play", label: "Catálogo", icon: PlayCircle },
    { to: "/tours", label: "Tour", icon: Building2 },
    { to: "/tv", label: "Empire TV", icon: Tv },
    { to: "/charts", label: "Charts", icon: TrendingUp },
    { to: "/ponto", label: "Ponto", icon: Target },
    { to: "/social", label: "Social", icon: Share2 },
    { to: "/acervo", label: "Acervo", icon: Archive },
    { to: "/perfil", label: "Perfil", icon: User },
  ];
  return (
    <nav
      className="fixed inset-x-0 z-40 pointer-events-none"
      style={{ bottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
      role="navigation"
      aria-label="Navegação principal"
    >
      <div className="mx-auto w-full max-w-full px-2 pointer-events-auto">
        <div
          className="relative flex items-stretch gap-0.5 rounded-full border border-white/10 bg-white/[0.04] px-1.5 py-1 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.7)] overflow-x-auto scrollbar-hide max-w-full w-fit mx-auto"
          style={{ backdropFilter: "blur(28px) saturate(180%)" }}
        >
          <span className="pointer-events-none absolute inset-0 rounded-full bg-gradient-to-b from-white/[0.06] to-transparent" />
          {items.map((it) => {
            const active = pathname === it.to || (it.to !== "/" && pathname.startsWith(it.to));
            const Icon = it.icon;
            return (
              <Link
                key={it.to}
                to={it.to}
                preload="intent"
                onClick={() => haptic.selection()}
                aria-label={it.label}
                aria-current={active ? "page" : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 h-12 w-14 shrink-0 rounded-full transition-all ${
                  active
                    ? "text-primary-foreground bg-primary shadow-[0_8px_24px_-6px_rgba(var(--primary-rgb),0.7)]"
                    : "text-muted-foreground hover:text-foreground hover:bg-white/5"
                }`}
              >
                {it.to === "/perfil" && perfilFoto && fotoStage !== "falhou" ? (
                  <img
                    src={fotoStage === "raw" ? driveRawImg(perfilFoto) : driveImg(perfilFoto, 60)}
                    alt=""
                    referrerPolicy="no-referrer"
                    onError={() => setFotoStage((s) => (s === "sized" ? "raw" : "falhou"))}
                    className={`size-[18px] rounded-full object-cover ${active ? "ring-2 ring-primary-foreground/80" : "ring-1 ring-white/20"}`}
                  />
                ) : (
                  <Icon className="size-[18px]" strokeWidth={active ? 2.5 : 2} aria-hidden="true" />
                )}
                <span className="text-[9px] font-bold uppercase tracking-tight leading-none">
                  {it.label}
                </span>
              </Link>
            );
          })}
          <Link
            to="/empire-play/gestao"
            preload="intent"
            onClick={() => haptic.selection()}
            aria-label="Criar"
            className="relative flex flex-col items-center justify-center gap-0.5 h-12 w-14 shrink-0 rounded-full bg-primary/15 text-primary hover:bg-primary/25 transition-all"
          >
            <Plus className="size-[18px]" strokeWidth={2.5} aria-hidden="true" />
            <span className="text-[9px] font-bold uppercase tracking-tight leading-none">Criar</span>
          </Link>
        </div>
      </div>
    </nav>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <MedicaoTelaAtual />
      <AuthGate />
    </QueryClientProvider>
  );
}

// Medição de uso: conta a tela atual (id da rota mais funda + aba) sempre que
// ela muda, logado ou não. Não renderiza nada. Só seleciona o nome da tela,
// então só re-renderiza (sozinho) quando a tela muda.
function MedicaoTelaAtual() {
  const tela = useRouterState({
    select: (s) => {
      const ultima = s.matches[s.matches.length - 1];
      return ultima
        ? // Só a search validada pelas rotas (validateSearch): `match.search` e
          // `location.search` trazem também chaves cruas da URL que nenhuma rota aceita.
          telaDaRota(ultima.routeId, (ultima._strictSearch ?? {}) as Record<string, unknown>)
        : "";
    },
  });
  useEffect(() => {
    if (!tela) return;
    try {
      iniciarMedicaoUso().tela(tela);
    } catch {
      // medição nunca quebra o app
    }
  }, [tela]);
  return null;
}

// Medição de uso: conta a ação de uma requisição feita por `window.fetch`
// (método + caminho, já normalizado pelo coletor). Nunca lê o corpo, nunca
// lança erro. O próprio envio (`/api/uso`) é ignorado pelo coletor.
function contarAcaoDeUso(input: RequestInfo | URL, init: RequestInit | undefined, ok: boolean) {
  try {
    const metodo = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.pathname + input.search
          : input instanceof Request
            ? input.url
            : "";
    const alvo = acaoDaRequisicao(metodo, url, ok);
    if (alvo) usoGlobal()?.acao(alvo);
  } catch {
    // ignora
  }
}

// Gate de login pra o app inteiro — o Empire Hub deixou de depender do
// Telegram pra identificar o jogador. Login por usuário/senha (aba
// "Usuários") continua alimentando o mesmo mecanismo de identidade que já
// existia (setUserManually/tg_user_cache), então comentários, Gestão,
// reações etc seguem funcionando sem precisar reescrever cada um deles.
function AuthGate() {
  // Sincroniza o tg_user_cache (mecanismo de identidade usado por Gestão,
  // comentários, reações etc.) já na inicialização, de forma síncrona —
  // ANTES de RootInner montar e seu próprio useTelegramUser() ler o
  // localStorage. Sem isso, um usuário que já estava logado antes
  // (empire_login_user presente, mas tg_user_cache ausente/desatualizado —
  // ex: cache limpo, outra aba, versão antiga do app) nunca tinha o cache
  // recriado a tempo (um useEffect aqui rodaria DEPOIS do efeito interno de
  // RootInner, tarde demais), e o resto do app caía no fallback
  // "guest"/"Artista Independente" mesmo com o login correto.
  const [authUser] = useState<LoginResult | null>(() => {
    const stored = getStoredLogin();
    if (stored) {
      localStorage.setItem(
        "tg_user_cache",
        JSON.stringify({ id: stored.id, name: stored.nome || "Usuário Manual", isTest: true }),
      );
    }
    return stored;
  });
  const [loggedInUser, setLoggedInUser] = useState<LoginResult | null>(authUser);
  const { setUserManually } = useTelegramUser();

  // Sessão retomada do localStorage (não veio de LoginScreen agora) — o
  // prestígio de "login_diario" só era concedido dentro de
  // POST /api/auth/login, que só roda numa autenticação de verdade. Quem
  // abre o app já logado (o caso comum, já que a sessão fica salva) nunca
  // disparava esse crédito de novo em dias seguintes. O heartbeat é
  // idempotente (no máximo 1x/dia por jogador), então é seguro chamar toda
  // vez que o app abre.
  //
  // Deslogar/bloquear pelo admin (tela Gestão de usuários): o app manda o
  // token de sessão em TODA chamada pra /api/ e, se o servidor responder com
  // X-Acesso-Revogado, apaga a sessão salva e volta pra tela de login. Sem
  // nenhuma checagem periódica — só aproveita as chamadas que o app já faz.
  useEffect(() => {
    const forcarLogout = () => {
      // Admin simulando um jogador deslogado/bloqueado: volta pro admin.
      if (isImpersonating() && stopImpersonating()) {
        window.location.reload();
        return;
      }
      clearStoredLogin();
      try {
        localStorage.removeItem("tg_user_cache");
      } catch {
        // ignora
      }
      setLoggedInUser(null);
    };

    const fetchOriginal = window.fetch;
    const fetchComSessao: typeof window.fetch = async (input, init) => {
      let novoInit = init;
      const url = typeof input === "string" ? input : input instanceof URL ? input.pathname : null;
      const token = getStoredSessionToken();
      if (token && url && url.startsWith("/api/")) {
        const headers = new Headers(init?.headers);
        if (!headers.has("Authorization")) headers.set("Authorization", `Bearer ${token}`);
        novoInit = { ...init, headers };
      }
      const res = await fetchOriginal(input, novoInit);
      if (res.headers.get("X-Acesso-Revogado") === "1" && getStoredLogin()) forcarLogout();
      contarAcaoDeUso(input, init, res.ok);
      if (
        url &&
        url.startsWith("/api/") &&
        cabecalhoConfiavel({ cacheControl: res.headers.get("Cache-Control"), age: res.headers.get("Age") })
      ) {
        ajustarRelogio(res.headers.get("Date"), Date.now());
      }
      return res;
    };
    window.fetch = fetchComSessao;

    if (authUser) {
      api
        .authHeartbeat(authUser.id, authUser.usuario)
        .then((resultado) => {
          if (resultado === "revogado") forcarLogout();
          else if (resultado) setLoggedInUser(resultado);
        })
        .catch(() => {});
    }
    return () => {
      if (window.fetch === fetchComSessao) window.fetch = fetchOriginal;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!loggedInUser) {
    return (
      <LoginScreen
        onSuccess={(user) => {
          setUserManually(user.id, user.nome);
          setLoggedInUser(user);
        }}
      />
    );
  }

  return (
    <EmpirePlayerProvider>
      <TvPlayerProvider>
        {/* BetaProvider fica DENTRO dos providers de player: eles não remontam
            quando o estado do Beta muda (trocar de versão não corta o som). */}
        <BetaProvider>
          <RootInner />
        </BetaProvider>
      </TvPlayerProvider>
    </EmpirePlayerProvider>
  );
}

// Players montados na raiz do app (fora de qualquer rota-filha) — trocar de
// menu (Início, Catálogo, Charts etc.) nunca desmonta o player, então a
// reprodução de áudio/vídeo continua em qualquer tela, não só dentro do
// Catálogo.
function GlobalPersistentPlayers() {
  const {
    currentTrack,
    activePlaylist,
    currentVideo,
    activeVideoList,
    closeTrack,
    closeVideo,
    setCurrentTrack,
    playVideo,
  } = useEmpirePlayer();

  return (
    <>
      <MusicPlayer
        currentTrack={currentTrack}
        playlist={activePlaylist}
        onClose={closeTrack}
        onTrackChange={setCurrentTrack}
      />
      <VideoPlayer
        video={currentVideo}
        relatedVideos={activeVideoList}
        onClose={closeVideo}
        onSelectVideo={(v) => playVideo(v, activeVideoList)}
      />
    </>
  );
}

function RootInner() {
  const { estado: estadoBeta } = useBeta();
  const comFaixa = mostrarFaixa(estadoBeta);
  const comSelo = mostrarSelo(estadoBeta);
  const casca = cascaDaVersao(estadoBeta.versao);
  const cascaBeta = useCascaBeta();
  const { pathname } = useLocation();
  // Espaços do #app-scroll vêm da casca ativa. Na anterior são os de hoje
  // (faixa "Versão anterior" de 32 px abaixo do topo: o conteúdo desce junto).
  const espacos = espacosDoConteudo({
    casca,
    tamanho: cascaBeta.tamanho,
    vendoComo: mostrarVendoComo(isImpersonating()),
    comFileira: naFileiraInicio(pathname),
    comFaixa,
    alturaFaixa: ALTURA_FAIXA,
    tocando: cascaBeta.tocando,
  });
  const alturaTopo = espacos.paddingTop;
  const [showIdModal, setShowIdModal] = useState(false);
  const [showLinkModal, setShowLinkModal] = useState(false);
  // No Beta o modal de vínculo é uma camada por cima do Meu Império: voltar fecha só ele.
  // Na anterior não empurra entrada (fechar só põe false, como hoje).
  const { fechar: fecharLinkModal } = useHistoryOverlay(
    casca === "beta" && showLinkModal,
    () => setShowLinkModal(false),
  );
  const [manualId, setManualId] = useState("");
  const { user, ready, setUserManually } = useTelegramUser();
  const router = useRouter();

  // Antes de pintar: evita piscar Inter → Geist ao abrir no Beta.
  useIsomorphicLayoutEffect(() => {
    document.documentElement.dataset.versao = estadoBeta.versao;
  }, [estadoBeta.versao]);

  useEffect(() => {
    (window as any).setShowIdModal = setShowIdModal;
    (window as any).setShowLinkModal = setShowLinkModal;
  }, []);

  // Popup diário lembrando de indicar pro VMA — checarPopupVma já decide
  // no backend se deve aparecer (1x/dia, nunca mais se o jogador marcou
  // "já indiquei") e marca como "exibido hoje" na mesma chamada.
  const [vmaPopup, setVmaPopup] = useState<{
    id: string;
    premiacao: string;
    capaUrl: string;
    encerramento: string;
  } | null>(null);

  // Mesmo mecanismo pro popup de VOTAÇÃO (fase seguinte da mesma
  // premiação) — como as duas fases nunca ficam abertas ao mesmo tempo
  // (ver calcularStatus), encadear depois do VMA em vez de disparar em
  // paralelo é só pra nunca arriscar os dois popups empilhados na tela.
  const [votacaoPopup, setVotacaoPopup] = useState<{
    id: string;
    premiacao: string;
    capaUrl: string;
    encerramento: string;
  } | null>(null);

  useEffect(() => {
    if (!user || user.id === "guest") return;
    api
      .checarPopupVma(user.id)
      .then((res) => {
        if (res.shouldShow && res.award) {
          setVmaPopup(res.award);
          return null;
        }
        return api.checarPopupVotacao(user.id);
      })
      .then((res) => {
        if (res?.shouldShow && res.award) setVotacaoPopup(res.award);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Mesmo mecanismo de popup diário, agora pro período de inscrição dos
  // Festivais (Perfil > Festivais > Inscrição) — encadeado depois dos
  // outros dois pra nunca empilhar 3 popups na tela de uma vez.
  const [festivalPopup, setFestivalPopup] = useState<{
    id: string;
    premiacao: string;
    capaUrl: string;
    encerramento: string;
  } | null>(null);

  useEffect(() => {
    if (!user || user.id === "guest") return;
    api
      .checarPopupFestival(user.id)
      .then((res) => {
        if (res.shouldShow && res.festival) setFestivalPopup(res.festival);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const { updateAvailable, applyUpdate } = useServiceWorkerUpdate();

  useEffect(() => {
    if (!updateAvailable) return;
    toast("Nova versão disponível", {
      description: "Atualize pra ver as últimas mudanças do app.",
      duration: Infinity,
      action: {
        label: "Atualizar",
        onClick: applyUpdate,
      },
    });
  }, [updateAvailable]);

  useEffect(() => {
    const w = window.Telegram?.WebApp;
    if (!w) return;
    const v = (w.version || "0.0").split(".").map(Number);
    if (v[0] * 1000 + (v[1] || 0) < 6001) return;
    try {
      w.setHeaderColor?.("#000000");
      w.setBackgroundColor?.("#000000");
    } catch {}
  }, []);

  const isHome = pathname === "/";
  const handleBack = () => {
    haptic.light();
    router.history.back();
  };
  useTelegramBackButton(!isHome, handleBack);

  useEffect(() => {
    document.getElementById("app-scroll")?.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [pathname]);

  const handleManualIdSubmit = () => {
    if (!manualId.trim()) return;
    setUserManually(manualId.trim(), "Magnata");
    setShowIdModal(false);
    haptic.success();
    toast.success("ID Definido", { description: `Conectado como ${manualId}` });
  };

  return (
    <div className="h-[100dvh] flex flex-col bg-background overflow-hidden">
      {casca === "anterior" ? (
        <CascaAnterior alturaTopo={alturaTopo} comSelo={comSelo} />
      ) : (
        <CascaBeta parte="topo" estado={cascaBeta} />
      )}

      {/* Modais Globais */}
      <AnimatePresence>
        {showIdModal && (
          <div className="fixed inset-0 z-[115] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-sm bg-card border border-white/10 rounded-[3rem] p-8 shadow-2xl relative"
            >
              <button
                onClick={() => setShowIdModal(false)}
                className="absolute top-6 right-6 p-2 rounded-full hover:bg-white/5 transition-colors"
              >
                <X className="size-5 text-muted-foreground" />
              </button>

              <div className="size-16 rounded-3xl bg-primary/10 grid place-items-center mb-6 mx-auto">
                <Crown className="size-8 text-primary" />
              </div>

              <h3 className="text-xl font-black tracking-tighter mb-2 text-center underline decoration-primary decoration-4 underline-offset-4">
                Identidade Imperial
              </h3>
              <p className="text-[11px] text-muted-foreground uppercase font-black tracking-[0.2em] text-center mb-6 px-4 opacity-70">
                Sincronize seu passaporte para acessar seus bens e artistas.
              </p>

              <div className="space-y-4">
                <div className="relative">
                  <input
                    type="text"
                    value={manualId}
                    onChange={(e) => setManualId(e.target.value)}
                    placeholder="Digite seu ID"
                    className="w-full h-20 bg-white/5 border-2 border-white/10 rounded-3xl px-6 font-black text-center text-xl outline-none focus:border-primary/50 transition-all placeholder:text-white/10"
                  />
                  {!manualId && (
                    <span className="absolute left-1/2 -translate-x-1/2 bottom-3 animate-pulse text-[11px] font-black text-primary uppercase">
                      Obrigatório
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button
                    onClick={() => setShowIdModal(false)}
                    className="h-16 rounded-[2rem] bg-white/5 border border-white/10 font-black uppercase text-[10px] tracking-widest active:scale-95 transition-all hover:bg-white/10"
                  >
                    Voltar
                  </button>
                  <button
                    onClick={handleManualIdSubmit}
                    className="h-16 rounded-[2rem] bg-primary text-primary-foreground font-black uppercase text-[10px] tracking-[0.2em] active:scale-95 transition-all shadow-[0_10px_30px_rgba(var(--primary-rgb),0.3)] shadow-primary/20"
                  >
                    Conectar
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}

        {showLinkModal && <GlobalLinkModal onClose={() => fecharLinkModal()} />}
      </AnimatePresence>

      {vmaPopup && (
        <VmaNominationPopup
          award={vmaPopup}
          onIndicarJa={() => {
            setVmaPopup(null);
            // Quem já foi indicar não precisa ver o lembrete de novo — só
            // "me lembrar mais tarde" deve voltar a aparecer no dia seguinte.
            if (user && user.id !== "guest") api.dispensarPopupVma(user.id).catch(() => {});
          }}
          onLembrarMaisTarde={() => setVmaPopup(null)}
          onJaIndiquei={() => {
            setVmaPopup(null);
            if (user && user.id !== "guest") api.dispensarPopupVma(user.id).catch(() => {});
          }}
        />
      )}

      {votacaoPopup && (
        <VotacaoReminderPopup
          award={votacaoPopup}
          onVotarJa={() => {
            setVotacaoPopup(null);
            // Quem já foi votar não precisa ver o lembrete de novo — só
            // "me lembrar mais tarde" deve voltar a aparecer no dia seguinte.
            if (user && user.id !== "guest") api.dispensarPopupVotacao(user.id).catch(() => {});
          }}
          onLembrarMaisTarde={() => setVotacaoPopup(null)}
          onJaVotei={() => {
            setVotacaoPopup(null);
            if (user && user.id !== "guest") api.dispensarPopupVotacao(user.id).catch(() => {});
          }}
        />
      )}

      {festivalPopup && (
        <FestivalNominationPopup
          festival={festivalPopup}
          onInscreverJa={() => {
            setFestivalPopup(null);
            // Quem já foi se inscrever não precisa ver o lembrete de novo —
            // só "me lembrar mais tarde" deve voltar a aparecer no dia
            // seguinte.
            if (user && user.id !== "guest") api.dispensarPopupFestival(user.id).catch(() => {});
          }}
          onLembrarMaisTarde={() => setFestivalPopup(null)}
          onJaInscrevi={() => {
            setFestivalPopup(null);
            if (user && user.id !== "guest") api.dispensarPopupFestival(user.id).catch(() => {});
          }}
        />
      )}

      <RouteTransitionOverlay />

      {/* Único elemento que rola de verdade — o resto (top bar, bottom nav)
          fica fora dele, então nunca balança com o bounce/rubber-band do
          iOS nem "sobe e desce" durante o arrasto. */}
      <div
        id="app-scroll"
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-contain"
        style={espacos}
      >
        {/* Beta: a fileira do Início rola junto com a tela (protótipo). */}
        {casca === "beta" && <FileiraInicio />}
        <Outlet />
      </div>

      <GlobalPersistentPlayers />
      <TvMiniPlayer />
      {casca === "anterior" ? <BottomNav /> : <CascaBeta parte="baixo" estado={cascaBeta} />}
      <InstallPrompt />
      <Toaster position="top-center" richColors closeButton offset={80} />
    </div>
  );
}

// Casca da versão anterior (a de hoje): topo com ☰ e Recarregar, faixa
// "Versão anterior" e o menu ☰. Markup sem mudança; o BottomNav continua no
// mesmo lugar da árvore (depois do conteúdo) no RootInner.
function CascaAnterior({ alturaTopo, comSelo }: { alturaTopo: string; comSelo: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  return (
    <>
      {/* Top Bar */}
      <nav
        className="fixed top-0 inset-x-0 z-[60] flex items-center justify-between px-5 sm:px-6 border-b border-white/[0.06] bg-gradient-to-b from-background/85 via-background/70 to-background/40 pt-[env(safe-area-inset-top)]"
        style={{
          height: "calc(4rem + env(safe-area-inset-top))",
          backdropFilter: "blur(28px) saturate(180%)",
        }}
      >
        <span className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />
        <span className="pointer-events-none absolute inset-x-0 -bottom-px h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent" />

        <div className="flex min-w-0 items-center gap-1">
        <Link
          to="/"
          className="flex items-center gap-2.5 relative"
          onClick={() => haptic.selection()}
        >
          <div className="relative">
            <img
              src={logoIcon}
              alt="Empire"
              className="size-9 rounded-xl object-contain relative z-10"
            />
            <span className="absolute inset-0 rounded-xl bg-primary/40 blur-lg opacity-60" />
          </div>
          <span
            className={`font-black italic uppercase tracking-tighter text-base leading-none whitespace-nowrap max-[359px]:hidden ${comSelo ? "max-[479px]:hidden" : ""}`}
          >
            <span className="bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
              Empire
            </span>
            <span className="text-primary"> Hub</span>
          </span>
        </Link>
        <SeloBeta />
        </div>
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <BuscaRapida />
          <NotificationBell />
          <RefreshButton />
          <button
            onClick={() => {
              haptic.light();
              setIsOpen(!isOpen);
            }}
            aria-label={isOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={isOpen}
            className="relative size-9 sm:size-11 grid place-items-center rounded-full border border-white/10 bg-white/[0.04] text-foreground active:scale-95 transition-all hover:bg-white/[0.08] hover:border-primary/30"
          >
            {isOpen ? <X className="size-5 text-primary" /> : <Menu className="size-5" />}
          </button>
        </div>
      </nav>

      <FaixaVersaoAnterior />

      {/* Hamburger Overlay Menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="fixed inset-0 z-50 bg-background overflow-y-auto overscroll-contain"
            style={{
              paddingTop: alturaTopo,
              paddingBottom: "calc(6rem + env(safe-area-inset-bottom))",
            }}
          >
            <div className="space-y-4 px-4 pt-4">
              <Link
                to="/acesso-rapido"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-4 p-5 rounded-3xl bg-primary/15 border border-primary/30 text-primary hover:bg-primary/20 transition-all"
              >
                <div className="size-11 rounded-2xl bg-primary text-primary-foreground grid place-items-center">
                  <Send className="size-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-black uppercase tracking-widest text-xs">Acesso Rápido</p>
                  <p className="text-[10px] font-bold uppercase tracking-widest opacity-70">
                    Canais oficiais
                  </p>
                </div>
              </Link>

              <MenuCategory
                title="Empire Studio"
                icon={Library}
                items={[
                  {
                    to: "/artistas",
                    search: { filter: "all" },
                    label: "Empire Artists",
                    icon: Library,
                  },
                  { to: "/empire-play/albuns", label: "Discografia", icon: Disc3 },
                  { to: "/empire-play/playlists", label: "Playlists", icon: ListMusic },
                ]}
                onClose={() => setIsOpen(false)}
              />

              <MenuCategory
                title="Negócios"
                icon={ShoppingBag}
                items={[{ to: "/market", label: "Market", icon: ShoppingBag }]}
                onClose={() => setIsOpen(false)}
              />

              <div className="pt-8 border-t border-white/5 space-y-3">
                <Link
                  to="/tutorial"
                  onClick={() => setIsOpen(false)}
                  className="flex items-center gap-4 p-4 rounded-3xl bg-white/[0.02] border border-white/5 text-muted-foreground hover:text-foreground transition-all"
                >
                  <HelpCircle className="size-5" />
                  <span className="font-black uppercase tracking-widest text-[10px]">
                    Guia de Sobrevivência
                  </span>
                </Link>
                <button
                  onClick={() => {
                    clearStoredLogin();
                    localStorage.removeItem("tg_user_cache");
                    window.location.reload();
                  }}
                  className="w-full flex items-center gap-4 p-4 rounded-3xl bg-white/[0.02] border border-white/5 text-muted-foreground hover:text-red-400 hover:border-red-500/20 transition-all"
                >
                  <LogOut className="size-5" />
                  <span className="font-black uppercase tracking-widest text-[10px]">Sair</span>
                </button>
                <p className="text-center text-[9px] font-black uppercase tracking-[0.3em] text-muted-foreground/30 pt-4">
                  Empire Hub · v1.0.0
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function RouteTransitionOverlay() {
  const isLoading = useRouterState({ select: (s) => s.isLoading });
  return (
    <AnimatePresence>
      {isLoading && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-[100] grid place-items-center bg-background/85 backdrop-blur-sm pointer-events-none"
        >
          <motion.img
            src={logoIcon}
            alt=""
            className="size-20 object-contain drop-shadow-[0_0_30px_rgba(var(--primary-rgb),0.5)]"
            animate={{ scale: [1, 1.08, 1], opacity: [0.8, 1, 0.8] }}
            transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function MenuCategory({ title, icon: Icon, items, onClose }: any) {
  // Começa fechado para não sobrecarregar a tela em mobile
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="space-y-2">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between p-4 rounded-3xl bg-white/[0.02] border border-white/5 text-left group active:scale-[0.98] transition-all"
      >
        <div className="flex items-center gap-3">
          <div className="size-8 rounded-xl bg-primary/10 text-primary grid place-items-center">
            <Icon className="size-4" />
          </div>
          <span className="font-black uppercase tracking-widest text-xs group-hover:text-primary transition-colors">
            {title}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold text-muted-foreground/40 uppercase tracking-widest">
            {items.length} itens
          </span>
          <ChevronDown
            className={`size-4 text-muted-foreground transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}
          />
        </div>
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="grid grid-cols-2 gap-2 px-1 pb-1">
              {items.map((it: any, i: number) => (
                <Link
                  key={i}
                  to={it.to}
                  search={it.search}
                  onClick={() => {
                    haptic.selection();
                    onClose();
                  }}
                  className="flex flex-col items-center justify-center gap-2 p-5 rounded-[2rem] bg-card border border-white/5 hover:border-primary/20 active:scale-95 transition-all text-center group min-h-[90px]"
                >
                  <div className="size-11 rounded-2xl bg-white/5 text-muted-foreground group-hover:bg-primary group-hover:text-primary-foreground transition-all grid place-items-center">
                    <it.icon className="size-5" />
                  </div>
                  <span className="font-black uppercase tracking-widest text-[10px] text-muted-foreground/60 group-hover:text-foreground leading-tight">
                    {it.label}
                  </span>
                </Link>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
