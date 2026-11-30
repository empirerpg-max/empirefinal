import { useEffect, useState } from "react";
import {
  Activity,
  Bell,
  Bug,
  Coins,
  Crown,
  Disc3,
  Gavel,
  HelpCircle,
  Image,
  LayoutGrid,
  LogOut,
  Megaphone,
  Mic2,
  Radio,
  ShoppingBag,
  Sparkles,
  Star,
  Ticket,
  Trophy,
  Tv,
  UserCog,
  Users,
  Vote,
} from "lucide-react";
import { api, type NivelJogador } from "@/lib/api";
import type { TgUser } from "@/lib/telegram";
import { clearStoredLogin, type LoginResult } from "@/components/LoginScreen";
import { useIsAdmin } from "@/hooks/useJogador";
import { BUILD_ID } from "@/lib/pwa";
import { EVENTO_ABRIR_NOTIFICACOES } from "@/components/NotificationBell";
import { Cabecalho, CartaoNivel } from "./Cabecalho";
import { MeusArtistas } from "./MeusArtistas";
import { Biblioteca, type AbaBiblioteca } from "./Biblioteca";
import { CamposEntrarComo, type Impersonacao } from "./AdminBloco";
import { Grupo, LinhaImperio } from "./Grupo";

/** "Sair" do /perfil (as duas versões): limpa o login e recarrega. */
export function sairDoApp() {
  clearStoredLogin();
  localStorage.removeItem("tg_user_cache");
  window.location.reload();
}

const GESTAO = "/empire-play/gestao";

/**
 * Meu Império (spec 5.8 + 6.13): o /perfil do Beta, com os mesmos blocos da
 * versão anterior reorganizados em grupos. Só montado no Beta.
 */
export function MeuImperio({
  login,
  setLogin,
  user,
  nivel,
  cropImage,
  tgId,
  biblioteca,
  imp,
}: {
  login: LoginResult | null;
  setLogin: (l: LoginResult) => void;
  user: TgUser | null;
  nivel: NivelJogador | null;
  cropImage: (file: File) => Promise<File | null>;
  tgId: string;
  biblioteca?: AbaBiblioteca;
  imp: Impersonacao;
}) {
  const isAdmin = useIsAdmin();
  const { impersonando } = imp;
  const [entrarComoAberto, setEntrarComoAberto] = useState(false);

  // Performance Award só quando há pendência — mesma checagem da Gestão
  // (Gestao.tsx: listarPendenciasPerformance com o id do login).
  const loginTgId = login?.id || (user?.id && user.id !== "guest" ? String(user.id) : "");
  const [temPerformancePendente, setTemPerformancePendente] = useState(false);
  useEffect(() => {
    if (!loginTgId) return;
    api
      .listarPendenciasPerformance(loginTgId)
      .then((data) => setTemPerformancePendente(data.length > 0))
      .catch(() => setTemPerformancePendente(false));
  }, [loginTgId]);

  // ?biblioteca= (atalhos da barra lateral): leva até o grupo Biblioteca.
  useEffect(() => {
    if (!biblioteca) return;
    const id = requestAnimationFrame(() =>
      document.getElementById("biblioteca")?.scrollIntoView({ block: "start" }),
    );
    return () => cancelAnimationFrame(id);
  }, [biblioteca]);

  const abrirNotificacoes = () => window.dispatchEvent(new CustomEvent(EVENTO_ABRIR_NOTIFICACOES));

  return (
    <div className="pb-24 px-4 pt-6 w-full max-w-[640px] mx-auto min-h-screen min-w-0 space-y-6">
      {/* 1. Cabeçalho (o de hoje): foto, nome, tipo, aniversário, Editar */}
      <Cabecalho
        login={login}
        setLogin={setLogin}
        user={user}
        nivel={nivel}
        cropImage={cropImage}
        mostrarNivel={false}
        variante="beta"
      />

      {/* 2. Nível e prestígio. `ordem` = posição na tela: os grupos entram em cascata (6.23). */}
      <Grupo titulo="Nível e prestígio" ordem={0}>
        {nivel?.nivelAtual && (
          <CartaoNivel nivel={nivel} className="w-full min-w-0 flex items-center gap-3 p-4" />
        )}
        <LinhaImperio icone={Sparkles} rotulo="Como ganhar prestígio" to="/market/regras" />
      </Grupo>

      {/* 3. Meus artistas + Gerenciar */}
      <MeusArtistas user={user} variante="beta" />

      {/* 4. Economia (6.13: logo depois de Meus artistas) */}
      <Grupo titulo="Economia" ordem={2}>
        <LinhaImperio icone={Coins} rotulo="Ponto" to="/ponto" />
        <LinhaImperio icone={ShoppingBag} rotulo="Market" to="/market" />
        <LinhaImperio icone={Gavel} rotulo="Leilão" to="/market/leilao" />
      </Grupo>

      {/* 5. Estúdio */}
      <Grupo titulo="Estúdio" ordem={3}>
        <LinhaImperio
          icone={Disc3}
          rotulo="Meus lançamentos"
          to={GESTAO}
          search={{ acao: "editar" }}
        />
        {/* MeusSpotlightBanners fica no início da Gestão (Gestao.tsx). */}
        <LinhaImperio icone={Radio} rotulo="Meus Spotlight Banners" to={GESTAO} />
        {temPerformancePendente && (
          <LinhaImperio
            icone={Mic2}
            rotulo="Performance Award"
            to={GESTAO}
            search={{ acao: "performance" }}
            destaque
          />
        )}
      </Grupo>

      {/* 6. Premiações e festivais */}
      <Grupo titulo="Premiações e festivais" ordem={4}>
        <LinhaImperio icone={Star} rotulo="Indicar" to="/premiacoes/indicar" />
        <LinhaImperio icone={Vote} rotulo="Votação" to="/premiacoes/votacao" />
        <LinhaImperio icone={Trophy} rotulo="Prêmios já ganhos" to="/premiacoes" />
        <LinhaImperio icone={Ticket} rotulo="Inscrição em festival" to="/festivais/inscricao" />
      </Grupo>

      {/* 7. Biblioteca (o bloco de hoje) */}
      <Biblioteca tgId={tgId} inicial={biblioteca} variante="beta" />

      {/* 8. Admin (só admin e sem impersonar). Impersonando: "Modo admin" só com o "Voltar a ser admin". */}
      {impersonando ? (
        <Grupo titulo="Modo admin" ordem={6}>
          <LinhaImperio
            icone={UserCog}
            rotulo={`Vendo como "${login?.usuario ?? ""}" — Voltar a ser admin`}
            onClick={imp.handleVoltarAdmin}
            destaque
          />
        </Grupo>
      ) : (
        isAdmin && (
          <Grupo titulo="Admin" ordem={6}>
            <LinhaImperio
              icone={UserCog}
              rotulo="Entrar como usuário"
              onClick={() => setEntrarComoAberto((v) => !v)}
            />
            {entrarComoAberto && (
              <div className="min-w-0 p-4 space-y-2.5">
                <CamposEntrarComo imp={imp} />
              </div>
            )}
            <LinhaImperio icone={Users} rotulo="Gestão de usuários" to="/gestao-usuarios" />
            <LinhaImperio icone={Activity} rotulo="Uso do app" to="/uso-do-app" />
            <LinhaImperio icone={Bug} rotulo="Beta test" to="/beta-admin" />
            <LinhaImperio icone={Image} rotulo="Banners" to={GESTAO} search={{ acao: "banners" }} />
            <LinhaImperio
              icone={Tv}
              rotulo="Programação da Empire TV"
              to={GESTAO}
              search={{ acao: "empiretv" }}
            />
            <LinhaImperio
              icone={LayoutGrid}
              rotulo="Painel do catálogo"
              to={GESTAO}
              search={{ acao: "empiretv" }}
            />
          </Grupo>
        )
      )}

      {/* 9. App */}
      <Grupo titulo="App" ordem={7}>
        <LinhaImperio icone={Bell} rotulo="Notificações" onClick={abrirNotificacoes} />
        <LinhaImperio icone={HelpCircle} rotulo="Como usar" to="/tutorial" />
        <LinhaImperio icone={Megaphone} rotulo="Canais oficiais" to="/acesso-rapido" />
        <LinhaImperio
          icone={Crown}
          rotulo="Todos os Artistas do Empire"
          to="/artistas"
          search={{ filter: "all" }}
        />
        <LinhaImperio icone={LogOut} rotulo="Sair" onClick={sairDoApp} />
      </Grupo>

      <p className="text-center text-[10px] font-mono text-texto-secundario">build {BUILD_ID}</p>
    </div>
  );
}
