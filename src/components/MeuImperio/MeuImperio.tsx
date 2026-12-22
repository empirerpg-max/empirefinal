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
  Library,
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
  ListChecks,
} from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { motion } from "motion/react";
import { useQuery } from "@tanstack/react-query";
import { opcoesConsulta } from "@/lib/consultas";
import { useMovimento } from "@/hooks/useMovimento";
import { useAbertasAgora } from "@/hooks/useDadosInicio";
import { api, type NivelJogador } from "@/lib/api";
import type { TgUser } from "@/lib/telegram";
import type { LoginResult } from "@/components/LoginScreen";
import { sairDoApp } from "./sair";
import { useIsAdmin } from "@/hooks/useJogador";
import { BUILD_ID } from "@/lib/pwa";
import { Cabecalho, CartaoNivelBeta } from "./Cabecalho";
import { MeusArtistas } from "./MeusArtistas";
import type { AbaBiblioteca } from "./Biblioteca";
import { CamposEntrarComo, type Impersonacao } from "./AdminBloco";
import { Grupo, LinhaImperio } from "./Grupo";


const GESTAO = "/empire-play/gestao";

/**
 * Linhas de apoio dinâmicas do protótipo, só com leituras que o app já faz em
 * outras telas (nenhum endpoint novo, nenhum POST): leilão em andamento
 * (/market/leilao) e, pelas mesmas consultas (e cache) do Início do Beta
 * (useAbertasAgora), indicação e votação abertas (status "aberto" calculado
 * no servidor como nos popups diários; a votação com o número de categorias)
 * e o nome do festival com inscrição aberta (FESTIVAL_NOME).
 */
function useApoiosImperio(tgId: string) {
  const leilao = useQuery({
    queryKey: ["imperio", "leilao", tgId],
    queryFn: () => api.getLeilaoAtual(tgId),
    enabled: !!tgId,
    ...opcoesConsulta("aoVivo"),
    retry: false,
  });
  const abertas = useAbertasAgora(tgId || null);
  const lei = leilao.data;
  return {
    leilaoAberto: !!lei && !lei.encerrado,
    indicar: abertas.indicar ?? undefined,
    votacao: abertas.votacao ?? undefined,
    festival: abertas.festival?.nome,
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

  // ?biblioteca= (links antigos): a Biblioteca agora mora no Catálogo; troca esta entrada pela lista pedida lá.
  const navigate = useNavigate();
  useEffect(() => {
    if (!biblioteca) return;
    void navigate({ to: "/empire-play/biblioteca", search: { lista: biblioteca === "playlists" ? "minhas" : "salvos" } as never, replace: true });
  }, [biblioteca, navigate]);

  return (
    <div className="pb-24 px-4 pt-4 w-full max-w-[640px] mx-auto min-h-screen min-w-0 space-y-6">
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
          cor="bg-fundo-ceu-500"
          rotulo="Ponto"
          apoio="Distribuir pontos, playlists e tabela de valores"
          to="/ponto"
        />
        <LinhaImperio
          icone={ShoppingBag}
          cor="bg-fundo-esmeralda-500"
          rotulo="Market"
          apoio="Produtos e Spotlight Banner"
          to="/market"
        />
        <LinhaImperio
          icone={Gavel}
          cor="bg-fundo-ambar-500"
          rotulo="Leilão"
          apoio={apoios.leilaoAberto ? "1 leilão em andamento" : undefined}
          to="/market/leilao"
        />
        <LinhaImperio
          icone={Star}
          cor="bg-fundo-roxo-500"
          rotulo="Como ganhar prestígio"
          to="/market/regras"
        />
      </Grupo>

      {/* 5. Estúdio */}
      <Grupo titulo="Estúdio" ordem={3}>
        <LinhaImperio
          icone={PenLine}
          cor="bg-fundo-violeta-600"
          rotulo="Meus lançamentos"
          apoio="Editar músicas, vídeos, álbuns e pre-saves"
          to="/meus-lancamentos"
        />
        <LinhaImperio
          icone={UserCog}
          cor="bg-fundo-fucsia-600"
          rotulo="Configurar meus perfis"
          apoio="Instagram, Twitter e TikTok do seu artista"
          to="/social/perfis"
        />
        {/* MeusSpotlightBanners fica no início da Gestão (Gestao.tsx). */}
        <LinhaImperio
          icone={Image}
          cor="bg-fundo-ceu-500"
          rotulo="Meus Spotlight Banners"
          apoio="Ver e excluir"
          to={GESTAO}
        />
        {performancePendentes > 0 && (
          <LinhaImperio
            icone={Mic2}
            cor="bg-fundo-rosa-500"
            rotulo="Performance Award"
            apoio={`${performancePendentes} ${performancePendentes === 1 ? "pendente" : "pendentes"}`}
            to={GESTAO}
            search={{ acao: "performance" }}
          />
        )}
      </Grupo>

      {/* 6. Biblioteca (decisão do dono, 06/12): a Biblioteca completa mora só no Catálogo; aqui uma linha que leva até ela. */}
      <Grupo titulo="Biblioteca" id="biblioteca" ordem={4}>
        <LinhaImperio icone={Library} cor="bg-fundo-violeta-600" rotulo="Biblioteca" apoio="Playlists, salvos e mais" to="/empire-play/biblioteca" />
      </Grupo>

      {/* 7. Premiações e festivais. Linhas de apoio do protótipo com os dados que o app já tem (abertas agora). */}
      <Grupo titulo="Premiações e festivais" ordem={5}>
        {/* Protótipo: a 1ª linha abre a aba Início › Premiações (empilha: 1 voltar volta aqui). */}
        <LinhaImperio
          icone={Trophy}
          cor="bg-fundo-ambar-500"
          rotulo="Abrir Premiações"
          apoio="Abertas agora, resultados e seus prêmios"
          to="/"
          search={{ aba: "premiacoes" }}
        />
        <LinhaImperio
          icone={Trophy}
          cor="bg-fundo-ambar-500"
          rotulo={apoios.indicar ? `Indicar ao ${apoios.indicar.premiacao}` : "Indicar"}
          apoio={apoios.indicar ? `Aberto até ${apoios.indicar.encerramento}` : undefined}
          to="/premiacoes/indicar"
        />
        <LinhaImperio
          icone={Star}
          cor="bg-fundo-rosado-600"
          rotulo="Votação"
          apoio={
            !apoios.votacao
              ? undefined
              : apoios.votacao.categorias
                ? `${apoios.votacao.categorias} ${apoios.votacao.categorias === 1 ? "categoria" : "categorias"}`
                : `${apoios.votacao.premiacao} · Aberto até ${apoios.votacao.encerramento}`
          }
          to="/premiacoes/votacao"
        />
        <LinhaImperio
          icone={Archive}
          cor="bg-fundo-ardosia-500"
          rotulo="Prêmios já ganhos (retroativo)"
          to="/premiacoes"
        />
        <LinhaImperio
          icone={Ticket}
          cor="bg-fundo-rosa-500"
          rotulo="Inscrição em festival"
          apoio={apoios.festival}
          to="/festivais/inscricao"
        />
      </Grupo>

      {/* 8. Admin (só admin e sem impersonar). Impersonando: "Modo admin" só com o "Voltar a ser admin". */}
      {impersonando ? (
        <Grupo titulo="Modo admin" ordem={6}>
          <LinhaImperio
            icone={UserCog}
            cor="bg-fundo-ambar-500"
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
            <LinhaImperio
              icone={Users}
              cor="bg-fundo-vermelho-700"
              rotulo="Gestão de usuários"
              apoio="Deslogar, bloquear e desbloquear jogadores"
              to="/gestao-usuarios"
            />
            <LinhaImperio
              icone={Activity}
              cor="bg-fundo-ceu-500"
              rotulo="Uso do app"
              apoio="Telas e ações mais usadas na semana"
              to="/uso-do-app"
            />
            <LinhaImperio
              icone={Bug}
              cor="bg-fundo-ambar-500"
              rotulo="Beta test"
              apoio="Chave e reportes do Beta"
              to="/beta-admin"
            />
            <LinhaImperio
              icone={ListChecks}
              cor="bg-fundo-ambar-500"
              rotulo="Registro de álbuns pendente"
              apoio="Linhas que falharam e comentários sem avaliação"
              to="/registro-album-pendente"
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
        {/* Sem jogador não há notificações para mostrar: a linha não abriria nada. */}
        {user?.id ? (
          <LinhaImperio
            icone={Bell}
            cor="bg-fundo-rosado-600"
            rotulo="Notificações"
            apoio="O que receber no celular"
            to="/notificacoes"
          />
        ) : null}
        <LinhaImperio
          icone={Megaphone}
          cor="bg-fundo-ceu-500"
          rotulo="Canais oficiais"
          to="/acesso-rapido"
        />
        <LinhaImperio
          icone={HelpCircle}
          cor="bg-fundo-ardosia-500"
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
