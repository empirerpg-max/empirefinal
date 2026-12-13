import { createFileRoute, Link } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState } from "react";
import { ChevronRight, Crown, Trophy, Ticket, LogOut } from "lucide-react";
import { useTelegramUser, haptic } from "@/lib/telegram";
import { api, type NivelJogador } from "@/lib/api";
import { getStoredLogin, isAdminLogin } from "@/components/LoginScreen";
import { BUILD_ID } from "@/lib/pwa";
import { useImageCrop } from "@/hooks/use-image-crop";
import { useBeta } from "@/hooks/useBeta";
import { Cabecalho } from "@/components/MeuImperio/Cabecalho";
import { MeusArtistas } from "@/components/MeuImperio/MeusArtistas";
import { Biblioteca } from "@/components/MeuImperio/Biblioteca";
import { AdminBloco, useImpersonacao } from "@/components/MeuImperio/AdminBloco";
import { sairDoApp } from "@/components/MeuImperio/sair";
import { EntradaEmpilhada } from "@/components/Casca/EntradaEmpilhada";

// Meu Império é só do Beta: pedaço separado, baixado só por quem está nele.
const MeuImperio = lazy(() => import("@/components/MeuImperio/MeuImperio").then((m) => ({ default: m.MeuImperio })));

/** Enquanto o Meu Império carrega: o esqueleto da página (cabeçalho, nível e grupos). */
function EsqueletoMeuImperio() {
  return (
    <div aria-hidden="true" className="pb-24 px-4 pt-4 w-full max-w-[640px] mx-auto min-h-screen min-w-0 space-y-6">
      <div className="flex items-center gap-3.5 pt-3">
        <div className="size-16 shrink-0 rounded-full bg-superficie-1 animate-pulse" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="h-5 w-40 max-w-full rounded-md bg-superficie-1 animate-pulse" />
          <div className="h-3.5 w-28 max-w-full rounded-md bg-superficie-1 animate-pulse" />
        </div>
      </div>
      <div className="h-[92px] rounded-[18px] bg-superficie-1 animate-pulse" />
      {[3, 3, 2].map((n, i) => (
        <div key={i} className="space-y-3.5">
          <div className="h-5 w-32 rounded-md bg-superficie-1 animate-pulse" />
          <div className="rounded-[18px] bg-superficie-1 animate-pulse" style={{ height: n * 54 }} />
        </div>
      ))}
    </div>
  );
}

export const Route = createFileRoute("/perfil")({
  // ?biblioteca= vem dos atalhos "Sua biblioteca" da barra lateral do Beta:
  // escolhe a aba inicial da Biblioteca (Salvos / Minhas playlists).
  validateSearch: (s: Record<string, unknown>): { biblioteca?: "salvos" | "playlists" } => ({
    biblioteca: s.biblioteca === "salvos" || s.biblioteca === "playlists" ? s.biblioteca : undefined,
  }),
  component: Perfil,
});

// Os blocos ficam em src/components/MeuImperio/ (Cabecalho, MeusArtistas,
// Biblioteca, AdminBloco). A versão anterior monta os blocos na ordem de
// hoje; o Beta monta o MeuImperio (spec 5.8 + 6.13) com os mesmos blocos.
function Perfil() {
  const { user } = useTelegramUser();
  const { estado } = useBeta();
  const { biblioteca } = Route.useSearch();
  const [login, setLogin] = useState(getStoredLogin());
  const [premiacoesAberta, setPremiacoesAberta] = useState(false);
  const [festivaisAberta, setFestivaisAberta] = useState(false);
  // Quem vê o bloco de admin: critério único isAdminLogin (LoginScreen.tsx),
  // com o id já resolvido pela tela.
  const loginTgIdPerfil = user?.id?.toString() || login?.id || "";
  const isAdminUser = isAdminLogin(login, loginTgIdPerfil);
  const imp = useImpersonacao();
  const [nivel, setNivel] = useState<NivelJogador | null>(null);
  const { cropModal, cropImage } = useImageCrop({ targetW: 512, targetH: 512, shape: "circle", title: "Editar foto de perfil" });

  const tgId = (typeof window !== "undefined" ? localStorage.getItem("empire_tg_id") : null) || user?.id || "";

  useEffect(() => {
    if (!login?.usuario && !tgId) return;
    api.meuNivel({ telegramId: tgId || undefined, usuario: login?.usuario }).then(setNivel);
  }, [tgId, login?.usuario]);

  if (estado.versao === "beta") {
    return (
      <>
        {/* Tela empilhada: entra da direita (o esqueleto também); o recorte de foto fica fora. */}
        <EntradaEmpilhada>
        <Suspense fallback={<EsqueletoMeuImperio />}>
        <MeuImperio
          login={login}
          setLogin={setLogin}
          user={user}
          nivel={nivel}
          cropImage={cropImage}
          tgId={String(tgId)}
          biblioteca={biblioteca}
          imp={imp}
        />
        </Suspense>
        </EntradaEmpilhada>
        {cropModal}
      </>
    );
  }

  return (
    <div className="pb-24 px-4 pt-6 max-w-md mx-auto min-h-screen">
      <Cabecalho login={login} setLogin={setLogin} user={user} nivel={nivel} cropImage={cropImage} />

      <MeusArtistas user={user} />

      <Biblioteca tgId={String(tgId)} inicial={biblioteca} />

      <section className="space-y-2">
        <button
          type="button"
          onClick={() => {
            haptic.selection();
            setPremiacoesAberta((v) => !v);
          }}
          className="w-full flex items-center gap-4 p-4 rounded-2xl bg-white/[0.02] border border-linha-2 hover:bg-white/[0.06] transition-all"
        >
          <Trophy className="size-5 text-primary" />
          <span className="flex-1 font-black uppercase text-xs tracking-widest text-left">Premiações</span>
          <ChevronRight className={`size-4 text-muted-foreground transition-transform ${premiacoesAberta ? "rotate-90" : ""}`} />
        </button>
        {premiacoesAberta && (
          <div className="pl-3 space-y-1.5">
            <Link
              to="/premiacoes"
              onClick={() => haptic.selection()}
              className="flex items-center gap-3 p-3.5 rounded-xl bg-white/[0.02] border border-linha-2 hover:bg-white/[0.06] transition-all"
            >
              <span className="flex-1 font-bold text-xs">Retroativo</span>
              <ChevronRight className="size-3.5 text-muted-foreground" />
            </Link>
            <Link
              to="/premiacoes/indicar"
              onClick={() => haptic.selection()}
              className="flex items-center gap-3 p-3.5 rounded-xl bg-white/[0.02] border border-linha-2 hover:bg-white/[0.06] transition-all"
            >
              <span className="flex-1 font-bold text-xs">Indicar</span>
              <ChevronRight className="size-3.5 text-muted-foreground" />
            </Link>
            <Link
              to="/premiacoes/votacao"
              onClick={() => haptic.selection()}
              className="flex items-center gap-3 p-3.5 rounded-xl bg-white/[0.02] border border-linha-2 hover:bg-white/[0.06] transition-all"
            >
              <span className="flex-1 font-bold text-xs">Votação</span>
              <ChevronRight className="size-3.5 text-muted-foreground" />
            </Link>
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            haptic.selection();
            setFestivaisAberta((v) => !v);
          }}
          className="w-full flex items-center gap-4 p-4 rounded-2xl bg-white/[0.02] border border-linha-2 hover:bg-white/[0.06] transition-all"
        >
          <Ticket className="size-5 text-primary" />
          <span className="flex-1 font-black uppercase text-xs tracking-widest text-left">Festivais</span>
          <ChevronRight className={`size-4 text-muted-foreground transition-transform ${festivaisAberta ? "rotate-90" : ""}`} />
        </button>
        {festivaisAberta && (
          <div className="pl-3 space-y-1.5">
            <Link
              to="/festivais/inscricao"
              onClick={() => haptic.selection()}
              className="flex items-center gap-3 p-3.5 rounded-xl bg-white/[0.02] border border-linha-2 hover:bg-white/[0.06] transition-all"
            >
              <span className="flex-1 font-bold text-xs">Inscrição</span>
              <ChevronRight className="size-3.5 text-muted-foreground" />
            </Link>
          </div>
        )}
        <Link
          to="/artistas"
          search={{ filter: "all" }}
          onClick={() => haptic.selection()}
          className="flex items-center gap-4 p-4 rounded-2xl bg-white/[0.02] border border-linha-2 hover:bg-white/[0.06] transition-all"
        >
          <Crown className="size-5 text-primary" />
          <span className="flex-1 font-black uppercase text-xs tracking-widest">
            Todos os Artistas do Empire
          </span>
          <ChevronRight className="size-4 text-muted-foreground" />
        </Link>
        <AdminBloco imp={imp} isAdminUser={isAdminUser} login={login} />
        <button
          onClick={sairDoApp}
          className="w-full flex items-center gap-4 p-4 rounded-2xl bg-white/[0.02] border border-linha-2 text-muted-foreground hover:text-texto-vermelho-400 hover:border-linha-vermelho-500-20 transition-all"
        >
          <LogOut className="size-5" />
          <span className="font-black uppercase text-xs tracking-widest">Sair</span>
        </button>
      </section>

      <p className="mt-6 text-center text-[10px] font-mono text-muted-foreground/40">
        build {BUILD_ID}
      </p>
      {cropModal}
    </div>
  );
}
