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
import { Crown, Library, X, User, Search } from "lucide-react";
import { lazy, Suspense, useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import { Toaster, toast } from "sonner";
import { motion, AnimatePresence } from "motion/react";
import { useTrocaDeTela } from "@/hooks/useTrocaDeTela";
import { useTelegramUser, haptic, useTelegramBackButton } from "@/lib/telegram";
import { api, type Artist } from "@/lib/api";
import { useServiceWorkerUpdate } from "@/lib/pwa";
import { registrarDataServidor } from "@/lib/relogio";
import { iniciarMedicaoUso, usoGlobal } from "@/lib/uso/envio";
import { acaoDaRequisicao, telaDaRota } from "@/lib/uso/coletor";
import { useImageCrop } from "@/hooks/use-image-crop";
import { InstallPrompt } from "@/components/InstallPrompt";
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

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-veu-80 backdrop-blur-md">
      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="w-full max-w-sm bg-card border border-linha rounded-[3rem] p-6 shadow-2xl relative max-h-[85vh] flex flex-col"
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

        <div className="grid grid-cols-2 gap-2 p-1 bg-white/[0.03] border border-linha-2 rounded-2xl mb-4">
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
                className="w-full h-11 bg-superficie-1 border border-linha rounded-2xl pl-10 pr-4 text-sm font-bold uppercase tracking-tighter outline-none focus:border-primary/40"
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
                      className={`w-full flex items-center gap-3 p-3 rounded-2xl border transition-all text-left ${isSel ? "bg-primary/15 border-primary/40" : "bg-white/[0.03] border-linha-2 hover:bg-white/[0.06]"}`}
                    >
                      <div
                        className={`size-5 rounded-md border-2 flex-shrink-0 grid place-items-center transition-all ${isSel ? "bg-primary border-primary" : "border-linha-4"}`}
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
                className="w-full h-12 bg-superficie-1 border border-linha rounded-2xl px-4 text-sm font-bold outline-none focus:border-primary/40"
              />
            </div>
            <div>
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1.5 block">
                Foto do artista
              </label>
              <div className="flex items-center gap-3 bg-superficie-1 border border-linha rounded-2xl p-3">
                <div className="size-14 shrink-0 rounded-xl overflow-hidden bg-superficie-1 border border-linha grid place-items-center">
                  {novoFotoPreview ? (
                    <img src={novoFotoPreview} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <User className="size-5 text-muted-foreground/40" />
                  )}
                </div>
                <label className="flex-1 cursor-pointer px-4 py-2.5 rounded-xl bg-superficie-1 hover:bg-superficie-2 text-center text-[11px] font-black uppercase tracking-widest border border-linha transition">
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
                className="w-full h-12 bg-superficie-1 border border-linha rounded-2xl px-4 text-sm font-bold outline-none focus:border-primary/40 appearance-none"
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
import { useAplicarTema } from "@/hooks/useTema";
import { SCRIPT_TEMA_INICIAL, aplicarTemaNoDocumento } from "@/lib/tema";
import { ESPERA_MAX_POPUPS_MS, mostrarBoasVindas, mostrarFaixa, segurarPopupsDiarios } from "@/lib/beta/regras";
import { BoasVindasBeta } from "@/components/Beta/BoasVindasBeta";
import { EVENTO_VENDO_COMO, mostrarVendoComo, paginaEmpilhada, varsDaCasca, type TamanhoCasca } from "@/lib/casca/abas";
import { useTamanhoCasca } from "@/hooks/useTamanhoCasca";
import { useHistoryOverlay } from "@/hooks/useHistoryOverlay";
import { lerEstadoGuardado } from "@/lib/beta/cliente";
import { jogadorAtual } from "@/lib/jogador";
import { CascaAnterior } from "@/components/Casca/CascaAnterior";
// Só quem está no Beta baixa a casca nova (pedaço separado). O Suspense fica
// só em volta da moldura: o #app-scroll, o <Outlet /> e os players são irmãos
// e nunca remontam na troca de versão.
const carregarCascaBeta = () => import("@/components/Casca/CascaBeta");
const CascaBeta = lazy(() => carregarCascaBeta().then((m) => ({ default: m.CascaBeta })));
// O app só roda no navegador (ssr: false): se o estado guardado do jogador já
// diz Beta, o pedaço começa a baixar junto com este módulo — o 1º desenho não
// fica com faixas vazias em cima/embaixo esperando a moldura. Na versão
// anterior nada é pedido.
if (typeof window !== "undefined") {
  try {
    if (lerEstadoGuardado(jogadorAtual(getStoredLogin())?.id ?? null)?.versao === "beta") void carregarCascaBeta();
  } catch {
    // sem armazenamento: carrega na hora de desenhar (lazy)
  }
}
import { FileiraSecao } from "@/components/Casca/FileiraSecao";
import logoFull from "@/assets/logo-full.png";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Página não encontrada</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          A página que você procura não existe ou mudou de lugar.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Voltar ao Início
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
    <html lang="pt-BR" className="dark" suppressHydrationWarning>
      <head>
        <HeadContent />
        {/* Modo claro: troca dark por tema-claro ANTES da primeira pintura (o app é ssr:false, o HTML do shell
            chega antes do bundle). O <body> ainda não existe aqui: o script o acerta no DOMContentLoaded. */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA_INICIAL }} />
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
      <body className="dark bg-background text-foreground" suppressHydrationWarning>
        {children}
        <Scripts />
      </body>
    </html>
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
      // Hora do servidor (cronômetro da semana): só cabeçalho, sem ler o corpo.
      // Resposta do cache do navegador (max-age) ou com Date velho é ignorada (relogio.ts).
      if (url && url.startsWith("/api/")) {
        registrarDataServidor(res.headers.get("date"), Date.now(), res.headers.get("cache-control"));
      }
      if (res.headers.get("X-Acesso-Revogado") === "1" && getStoredLogin()) forcarLogout();
      contarAcaoDeUso(input, init, res.ok);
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
      <>
        <TemaEscuroSemLogin />
        <LoginScreen
          onSuccess={(user) => {
            setUserManually(user.id, user.nome);
            setLoggedInUser(user);
          }}
        />
      </>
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
function GlobalPersistentPlayers({ tamanho, comBarraAbas }: { tamanho: TamanhoCasca; comBarraAbas: boolean }) {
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
        tamanho={tamanho}
        comBarraAbas={comBarraAbas}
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

/**
 * Beta: avisa a raiz quando entra/sai uma faixa no mini player (só a troca
 * de "tem faixa", não o tempo tocando), para reservar a altura dele embaixo.
 */
function ReservaPlayer({ aoMudar }: { aoMudar: (tem: boolean) => void }) {
  const { currentTrack } = useEmpirePlayer();
  const tem = !!currentTrack;
  useEffect(() => {
    aoMudar(tem);
    return () => aoMudar(false);
  }, [tem, aoMudar]);
  return null;
}

// Sem login não há jogador nem versão: a tela de login é sempre escura e solta a chave do claro
// (o próximo a entrar neste aparelho não herda o tema de quem saiu).
function TemaEscuroSemLogin() {
  useLayoutEffect(() => {
    aplicarTemaNoDocumento("escuro");
  }, []);
  return null;
}

function RootInner() {
  useAplicarTema();
  const { estado: estadoBeta, carregado: betaCarregado, confirmando: betaConfirmando } = useBeta();
  const beta = estadoBeta.versao === "beta";
  // Os popups diários (VMA, votação, festival) nunca aparecem junto com as
  // boas-vindas do Beta (regra em segurarPopupsDiarios): seguram enquanto elas
  // estão na tela ou vão abrir nesta montagem e, para quem o aparelho já diz
  // que vê o Beta, enquanto o estado do servidor não chega (até 1,5 s). O
  // estado deles continua e eles aparecem depois, desenhados como hoje.
  const [boasVindasNaTela, setBoasVindasNaTela] = useState(false);
  // Abriu uma vez nesta montagem do Beta (ela só abre sozinha uma vez por montagem).
  const [boasVindasAbriu, setBoasVindasAbriu] = useState(false);
  useEffect(() => {
    if (!beta) setBoasVindasAbriu(false);
    else if (boasVindasNaTela) setBoasVindasAbriu(true);
  }, [beta, boasVindasNaTela]);
  const [esperaEsgotada, setEsperaEsgotada] = useState(false);
  useEffect(() => {
    if (!betaConfirmando) return;
    const t = window.setTimeout(() => setEsperaEsgotada(true), ESPERA_MAX_POPUPS_MS);
    return () => window.clearTimeout(t);
  }, [betaConfirmando]);
  const segurarPopups = segurarPopupsDiarios({
    estado: estadoBeta,
    confirmando: betaConfirmando,
    esperaEsgotada,
    boasVindasNaTela,
    boasVindasPendente: mostrarBoasVindas(estadoBeta, betaCarregado) && !boasVindasAbriu,
  });
  // Faixa "Versão anterior" (32 px) abaixo do topo: o conteúdo desce junto
  // (varsDaCasca soma a faixa em --casca-topo).
  const comFaixa = mostrarFaixa(estadoBeta);
  // A faixa "Vendo como" avisa quando some sem recarregar: recalcula aqui.
  const [, recalcular] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    window.addEventListener(EVENTO_VENDO_COMO, recalcular);
    return () => window.removeEventListener(EVENTO_VENDO_COMO, recalcular);
  }, []);
  const vendoComo = mostrarVendoComo({ versao: estadoBeta.versao, impersonando: isImpersonating() });
  const raizRef = useRef<HTMLDivElement>(null);
  const tamanho = useTamanhoCasca(raizRef);
  // Beta: faixa no mini player (reserva a altura dele embaixo do conteúdo).
  const [comPlayer, setComPlayer] = useState(false);
  // Geist no <html> enquanto for Beta: folhas e toasts em portal herdam a fonte.
  useEffect(() => {
    if (!beta) return;
    document.documentElement.classList.add("casca-beta");
    return () => document.documentElement.classList.remove("casca-beta");
  }, [beta]);
  // Folhas do Beta (portal no <body>) centralizam sobre o conteúdo: a largura
  // do trilho/barra lateral vai para o <html> (nome próprio, para não mexer no
  // --casca-esquerda de quem está dentro do contêiner).
  useEffect(() => {
    if (!beta) return;
    const el = document.documentElement;
    el.style.setProperty("--casca-folha-esquerda", varsDaCasca(true, tamanho, false, false)["--casca-esquerda"]);
    return () => {
      el.style.removeProperty("--casca-folha-esquerda");
    };
  }, [beta, tamanho]);
  const [showIdModal, setShowIdModal] = useState(false);
  const [showLinkModal, setShowLinkModal] = useState(false);
  // Beta: o modal "Gerenciar Artistas" (Criar › Novo artista; Meu Império ›
  // Gerenciar/Adicionar) é uma camada com entrada própria no histórico —
  // voltar fecha só o modal; fechar pelo ✕ libera a entrada NA HORA (não
  // espera a animação de saída). Versão anterior: sem entrada, como hoje.
  useHistoryOverlay(beta && showLinkModal, () => setShowLinkModal(false));
  const [manualId, setManualId] = useState("");
  const { user, ready, setUserManually } = useTelegramUser();
  const router = useRouter();
  const { pathname } = useLocation();
  // Beta: tela empilhada (Meu Império) tira a barra de baixo do celular.
  const empilhada = beta && paginaEmpilhada(pathname) !== null;
  // Beta: troca de tela com opacidade curta no wrapper do <Outlet/>, quando a
  // rota nova JÁ resolveu (só o estilo; o <Outlet/> nunca remonta). Anterior: nada.
  const conteudoRef = useRef<HTMLDivElement>(null);
  const rotaResolvida = useRouterState({ select: (s) => s.resolvedLocation?.pathname });
  useTrocaDeTela(conteudoRef, beta, rotaResolvida);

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
    // A casca (topo, faixas, navegação) é só a moldura: as duas versões são
    // irmãs do MESMO #app-scroll, então trocar de versão não remonta o
    // <Outlet /> nem os players (spec 6.11). As variáveis --casca-* ficam
    // neste contêiner; os players e o conteúdo leem delas.
    <div
      ref={raizRef}
      className={`h-[100dvh] flex flex-col bg-background overflow-hidden${beta ? " casca-beta" : ""}`}
      style={
        {
          ...varsDaCasca(beta, tamanho, comFaixa, vendoComo, beta && comPlayer, empilhada),
          // Telas fixas do lançamento: no celular cobrem tudo (inset-0, como sempre); no tablet/computador acabam em cima do player.
          "--casca-fixa-baixo": tamanho === "celular" ? "0px" : "var(--casca-tela-baixo)",
        } as React.CSSProperties
      }
    >
      {beta ? (
        <Suspense fallback={null}>
          <CascaBeta tamanho={tamanho} />
        </Suspense>
      ) : (
        <CascaAnterior />
      )}
      {beta && <ReservaPlayer aoMudar={setComPlayer} />}

      {/* Único elemento que rola de verdade — o resto (top bar, bottom nav)
          fica fora dele, então nunca balança com o bounce/rubber-band do
          iOS nem "sobe e desce" durante o arrasto. */}
      <div
        id="app-scroll"
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-contain"
        style={{
          paddingTop: "var(--casca-topo)",
          paddingBottom: "var(--casca-rodape)",
          marginLeft: "var(--casca-esquerda)",
        }}
      >
        {/* Slot 0: fileira da seção do Beta. Fica sempre aqui, mesmo vazia,
            para o <Outlet /> não mudar de posição. */}
        {beta ? <FileiraSecao /> : null}
        <div ref={conteudoRef} className={beta && tamanho === "computador" ? "mx-auto max-w-[1100px]" : undefined}>
          <Outlet />
        </div>
      </div>

      {/* Modais Globais */}
      <AnimatePresence>
        {showIdModal && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-veu-80 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-sm bg-card border border-linha rounded-[3rem] p-8 shadow-2xl relative"
            >
              <button
                onClick={() => setShowIdModal(false)}
                className="absolute top-6 right-6 p-2 rounded-full hover:bg-superficie-1 transition-colors"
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
                    placeholder="DIGITE SEU ID"
                    className="w-full h-20 bg-superficie-1 border-2 border-linha rounded-3xl px-6 font-black text-center text-xl outline-none focus:border-primary/50 transition-all placeholder:text-white/10"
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
                    className="h-16 rounded-[2rem] bg-superficie-1 border border-linha font-black uppercase text-[10px] tracking-widest active:scale-95 transition-all hover:bg-superficie-2"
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

        {showLinkModal && <GlobalLinkModal onClose={() => setShowLinkModal(false)} />}
      </AnimatePresence>

      {vmaPopup && !segurarPopups && (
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

      {votacaoPopup && !segurarPopups && (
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

      {festivalPopup && !segurarPopups && (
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

      {beta && <BoasVindasBeta aoMudarAberto={setBoasVindasNaTela} />}

      <RouteTransitionOverlay />

      <GlobalPersistentPlayers tamanho={tamanho} comBarraAbas={!empilhada} />
      <TvMiniPlayer />
      <InstallPrompt />
      <Toaster position="top-center" richColors closeButton offset={80} />
    </div>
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

