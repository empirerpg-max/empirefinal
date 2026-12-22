import { Link, useLocation } from "@tanstack/react-router";
import {
  Home,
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
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { haptic } from "@/lib/telegram";
import { NotificationBell } from "@/components/NotificationBell";
import { BuscaRapida } from "@/components/BuscaRapida";
import { clearStoredLogin } from "@/components/LoginScreen";
import { useBeta } from "@/hooks/useBeta";
import { mostrarSelo } from "@/lib/beta/regras";
import { SeloBeta } from "@/components/Beta/SeloBeta";
import { FaixaVersaoAnterior } from "@/components/Beta/FaixaVersaoAnterior";
import logoIcon from "@/assets/logo-icon.png";
import { FotoJogador } from "./FotoJogador";

/**
 * Casca da versão anterior (a de hoje): topo, faixa "Versão anterior", menu ☰
 * e menu de baixo. Só a moldura — o conteúdo (#app-scroll/<Outlet />) e os
 * players ficam na raiz, fora dela, e não remontam na troca de versão.
 * DOM e classes iguais aos de antes da casca nova; o espaço do topo vem de
 * var(--casca-topo), que a raiz define (varsDaCasca).
 */
export function CascaAnterior() {
  const { estado: estadoBeta } = useBeta();
  const comSelo = mostrarSelo(estadoBeta);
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
        <span className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-superficie-3 to-transparent" />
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
            className="relative size-9 sm:size-11 grid place-items-center rounded-full border border-linha bg-white/[0.04] text-foreground active:scale-95 transition-all hover:bg-white/[0.08] hover:border-primary/30"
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
              paddingTop: "var(--casca-topo)",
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

              <div className="pt-8 border-t border-linha-2 space-y-3">
                <Link
                  to="/tutorial"
                  onClick={() => setIsOpen(false)}
                  className="flex items-center gap-4 p-4 rounded-3xl bg-white/[0.02] border border-linha-2 text-muted-foreground hover:text-foreground transition-all"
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
                  className="w-full flex items-center gap-4 p-4 rounded-3xl bg-white/[0.02] border border-linha-2 text-muted-foreground hover:text-texto-vermelho-400 hover:border-linha-vermelho-500-20 transition-all"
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

      <BottomNav />
    </>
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
      className="relative size-9 sm:size-11 grid place-items-center rounded-full border border-linha bg-white/[0.04] text-foreground active:scale-95 transition-all hover:bg-white/[0.08] hover:border-primary/30 disabled:opacity-60"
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
          className="relative flex items-stretch gap-0.5 rounded-full border border-linha bg-white/[0.04] px-1.5 py-1 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.7)] overflow-x-auto scrollbar-hide max-w-full w-fit mx-auto"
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
                    : "text-muted-foreground hover:text-foreground hover:bg-superficie-1"
                }`}
              >
                {it.to === "/perfil" ? (
                  // Foto do jogador (cascata sized→raw→falhou); sem foto, o ícone.
                  <FotoJogador
                    tamanho={60}
                    className={`size-[18px] rounded-full object-cover ${active ? "ring-2 ring-primary-foreground/80" : "ring-1 ring-linha-4"}`}
                    fallback={<Icon className="size-[18px]" strokeWidth={active ? 2.5 : 2} aria-hidden="true" />}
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

function MenuCategory({ title, icon: Icon, items, onClose }: any) {
  // Começa fechado para não sobrecarregar a tela em mobile
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="space-y-2">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between p-4 rounded-3xl bg-white/[0.02] border border-linha-2 text-left group active:scale-[0.98] transition-all"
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
                  className="flex flex-col items-center justify-center gap-2 p-5 rounded-[2rem] bg-card border border-linha-2 hover:border-primary/20 active:scale-95 transition-all text-center group min-h-[90px]"
                >
                  <div className="size-11 rounded-2xl bg-superficie-1 text-muted-foreground group-hover:bg-primary group-hover:text-primary-foreground transition-all grid place-items-center">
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
