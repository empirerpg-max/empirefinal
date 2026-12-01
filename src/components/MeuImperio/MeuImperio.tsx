import { useEffect, useState } from "react";
import {
  Activity,
  Archive,
  PenLine,
  Target,
  Bell,
  Bug,
  Crown,
  Gavel,
  HelpCircle,
  Image,
  LayoutGrid,
  LogOut,
  Megaphone,
  Mic2,
  ShoppingBag,
  Star,
  Ticket,
  Trophy,
  Tv,
  UserCog,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import { useQuery } from "@tanstack/react-query";
import { opcoesConsulta } from "@/lib/consultas";
import { useMovimento } from "@/hooks/useMovimento";
import { api, type NivelJogador } from "@/lib/api";
import type { TgUser } from "@/lib/telegram";
import type { LoginResult } from "@/components/LoginScreen";
import { sairDoApp } from "./sair";
import { useIsAdmin } from "@/hooks/useJogador";
import { BUILD_ID } from "@/lib/pwa";
import { EVENTO_ABRIR_NOTIFICACOES } from "@/components/NotificationBell";
import { Cabecalho, CartaoNivelBeta } from "./Cabecalho";
import { MeusArtistas } from "./MeusArtistas";
import { Biblioteca, type AbaBiblioteca } from "./Biblioteca";
import { CamposEntrarComo, type Impersonacao } from "./AdminBloco";
import { Grupo, LinhaImperio } from "./Grupo";


const GESTAO = "/empire-play/gestao";

/**
 * Linhas de apoio dinâmicas do protótipo, só com leituras que o app já faz em
 * outras telas (nenhum endpoint novo, nenhum POST): leilão em andamento
 * (/market/leilao), indicação e votação abertas (as mesmas listas das telas
 * Indicar/Votação, status "aberto" calculado no servidor como nos popups
 * diários) e o prazo da inscrição em festival. Cache curto do React Query.
 * O nome do festival e o nº de categorias da votação não vêm sem chamadas
 * novas: ficam de fora.
 */
function useApoiosImperio(tgId: string) {
  const opcoes = { ...opcoesConsulta("aoVivo"), retry: false } as const;
  const leilao = useQuery({
    queryKey: ["imperio", "leilao", tgId],
    queryFn: () => api.getLeilaoAtual(tgId),
    enabled: !!tgId,
    ...opcoes,
  });
  const indicar = useQuery({ queryKey: ["imperio", "indicar"], queryFn: () => api.listarPremiacoesIndicar(), ...opcoes });
  const votacao = useQuery({ queryKey: ["imperio", "votacao"], queryFn: () => api.listarPremiacoesVotacao(), ...opcoes });
  const festival = useQuery({
    queryKey: ["imperio", "festival", tgId],
    queryFn: () => api.getFestivalInscricao(tgId),
    enabled: !!tgId,
    ...opcoes,
  });
  const lei = leilao.data;
  return {
    leilaoAberto: !!lei && !lei.encerrado,
    indicar: indicar.data?.find((a) => a.status === "aberto"),
    votacao: votacao.data?.find((a) => a.status === "aberto"),
    festival: festival.data?.status === "aberto" ? festival.data.deadlineLabel : undefined,
  };
}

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
  // O cartão de nível entra primeiro na cascata dos grupos (6.23).
  const entradaNivel = useMovimento().item(0);
  const { impersonando } = imp;
  const [entrarComoAberto, setEntrarComoAberto] = useState(false);

  // Performance Award só quando há pendência — mesma checagem da Gestão
  // (Gestao.tsx: listarPendenciasPerformance com o id do login).
  const loginTgId = login?.id || (user?.id && user.id !== "guest" ? String(user.id) : "");
  const [performancePendentes, setPerformancePendentes] = useState(0);
  useEffect(() => {
    if (!loginTgId) return;
    api
      .listarPendenciasPerformance(loginTgId)
      .then((data) => setPerformancePendentes(data.length))
      .catch(() => setPerformancePendentes(0));
  }, [loginTgId]);
  const apoios = useApoiosImperio(loginTgId);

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
    <div data-casca-foco className="pb-24 px-4 pt-4 w-full max-w-[640px] mx-auto min-h-screen min-w-0 space-y-6">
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

      {/* 2. Nível e prestígio: o cartão do protótipo (o "Como ganhar prestígio" fica em Economia, como no protótipo). */}
      {nivel?.nivelAtual && (
        <motion.section
          initial={entradaNivel.initial as any}
          animate={entradaNivel.animate as any}
          aria-label="Nível e prestígio"
          className="min-w-0"
        >
          <CartaoNivelBeta nivel={nivel} />
        </motion.section>
      )}

      {/* 3. Meus artistas + Gerenciar. `ordem` = posição na tela: os grupos entram em cascata (6.23). */}
      <MeusArtistas user={user} variante="beta" />

      {/* 4. Economia (6.13: logo depois de Meus artistas). Cores e linhas de apoio do protótipo. */}
      <Grupo titulo="Economia" ordem={2}>
        <LinhaImperio
          icone={Target}
          cor="bg-sky-500"
          rotulo="Ponto"
          apoio="Distribuir pontos, playlists e tabela de valores"
          to="/ponto"
        />
        <LinhaImperio
          icone={ShoppingBag}
          cor="bg-emerald-500"
          rotulo="Market"
          apoio="Produtos e Spotlight Banner"
          to="/market"
        />
        <LinhaImperio
          icone={Gavel}
          cor="bg-amber-500"
          rotulo="Leilão"
          apoio={apoios.leilaoAberto ? "1 leilão em andamento" : undefined}
          to="/market/leilao"
        />
        <LinhaImperio
          icone={Star}
          cor="bg-purple-500"
          rotulo="Como ganhar prestígio"
          to="/market/regras"
        />
      </Grupo>

      {/* 5. Estúdio */}
      <Grupo titulo="Estúdio" ordem={3}>
        <LinhaImperio
          icone={PenLine}
          cor="bg-violet-600"
          rotulo="Meus lançamentos"
          apoio="Editar músicas, vídeos, álbuns e pre-saves"
          to={GESTAO}
          search={{ acao: "editar" }}
        />
        {/* MeusSpotlightBanners fica no início da Gestão (Gestao.tsx). */}
        <LinhaImperio
          icone={Image}
          cor="bg-sky-500"
          rotulo="Meus Spotlight Banners"
          apoio="Ver e excluir"
          to={GESTAO}
        />
        {performancePendentes > 0 && (
          <LinhaImperio
            icone={Mic2}
            cor="bg-pink-500"
            rotulo="Performance Award"
            apoio={`${performancePendentes} ${performancePendentes === 1 ? "pendente" : "pendentes"}`}
            to={GESTAO}
            search={{ acao: "performance" }}
          />
        )}
      </Grupo>

      {/* 6. Biblioteca (protótipo: depois do Estúdio): Salvos e Minhas playlists, cada uma abre a lista de hoje numa folha */}
      <Biblioteca tgId={tgId} inicial={biblioteca} variante="beta" />

      {/* 7. Premiações e festivais. Linhas de apoio do protótipo com os dados que o app já tem (abertas agora). */}
      <Grupo titulo="Premiações e festivais" ordem={5}>
        <LinhaImperio
          icone={Trophy}
          cor="bg-amber-500"
          rotulo={apoios.indicar ? `Indicar ao ${apoios.indicar.premiacao}` : "Indicar"}
          apoio={apoios.indicar ? `Aberto até ${apoios.indicar.encerramento}` : undefined}
          to="/premiacoes/indicar"
        />
        <LinhaImperio
          icone={Star}
          cor="bg-rose-600"
          rotulo="Votação"
          apoio={apoios.votacao ? `${apoios.votacao.premiacao} · Aberto até ${apoios.votacao.encerramento}` : undefined}
          to="/premiacoes/votacao"
        />
        <LinhaImperio
          icone={Archive}
          cor="bg-slate-500"
          rotulo="Prêmios já ganhos (retroativo)"
          to="/premiacoes"
        />
        <LinhaImperio
          icone={Ticket}
          cor="bg-pink-500"
          rotulo="Inscrição em festival"
          apoio={apoios.festival ? `Aberto até ${apoios.festival}` : undefined}
          to="/festivais/inscricao"
        />
      </Grupo>

      {/* 8. Admin (só admin e sem impersonar). Impersonando: "Modo admin" só com o "Voltar a ser admin". */}
      {impersonando ? (
        <Grupo titulo="Modo admin" ordem={6}>
          <LinhaImperio
            icone={UserCog}
            cor="bg-amber-500"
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
              expandido={entrarComoAberto}
            />
            {entrarComoAberto && (
              <div className="min-w-0 p-3.5">
                <CamposEntrarComo imp={imp} variante="beta" />
              </div>
            )}
            <LinhaImperio
              icone={Users}
              cor="bg-red-700"
              rotulo="Gestão de usuários"
              apoio="Deslogar, bloquear e desbloquear jogadores"
              to="/gestao-usuarios"
            />
            <LinhaImperio
              icone={Activity}
              cor="bg-sky-500"
              rotulo="Uso do app"
              apoio="Telas e ações mais usadas na semana"
              to="/uso-do-app"
            />
            <LinhaImperio
              icone={Bug}
              cor="bg-amber-500"
              rotulo="Beta test"
              apoio="Chave e reportes do Beta"
              to="/beta-admin"
            />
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
        <LinhaImperio
          icone={Bell}
          cor="bg-rose-600"
          rotulo="Notificações"
          apoio="O que receber no celular"
          onClick={abrirNotificacoes}
        />
        <LinhaImperio
          icone={Megaphone}
          cor="bg-sky-500"
          rotulo="Canais oficiais"
          to="/acesso-rapido"
        />
        <LinhaImperio
          icone={HelpCircle}
          cor="bg-slate-500"
          rotulo="Como usar (tutorial)"
          apoio="Beta test e versão anterior"
          to="/tutorial"
        />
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
