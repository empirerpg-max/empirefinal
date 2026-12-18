import { useEffect, useRef } from "react";
import { createFileRoute, useRouter, useRouterState } from "@tanstack/react-router";
import { Gestao, type TabType } from "@/components/EmpirePlay/Gestao";
import { TelaGestaoInicio } from "@/components/Gestao/beta/TelaGestaoInicio";
import { TelaNovaMusica } from "@/components/Gestao/beta/TelaNovaMusica";
import { TelaNovoAlbum } from "@/components/Gestao/beta/TelaNovoAlbum";
import { TelaNovoVideo } from "@/components/Gestao/beta/TelaNovoVideo";
import { TelaSubstituirAlbum } from "@/components/Gestao/beta/TelaSubstituirAlbum";
import { atalhoGestao, buscaSemAcao, lerAcaoGestao, type AcaoGestao, type AtalhoGestao } from "@/lib/casca/criar";
import { telaNovaDoCaso, travaAtalho, type TravaAtalho } from "@/lib/casca/telaGestao";
import { useCarimboCriar } from "@/hooks/useCarimboCriar";
import { useBeta } from "@/hooks/useBeta";
import { haCamadaAberta } from "@/hooks/useHistoryOverlay";

export const Route = createFileRoute("/empire-play/gestao/")({
  validateSearch: (s: Record<string, unknown>): { tab?: TabType; nome?: string; acao?: AcaoGestao } => ({
    tab: s.tab === "musica" || s.tab === "video" || s.tab === "album" ? s.tab : undefined,
    nome: s.nome ? String(s.nome) : undefined,
    // Atalhos do "Criar" da casca; valor desconhecido cai no landing de hoje.
    acao: lerAcaoGestao(s.acao),
  }),
  component: EmpirePlayGestao,
});

function EmpirePlayGestao() {
  const { tab, nome, acao } = Route.useSearch();
  const { carimbo, voltouAntes } = useCarimboCriar();
  const beta = useBeta().estado.versao === "beta";
  const router = useRouter();
  // Entrada do histórico atual (a entrada-fantasma do editor não tem `key`).
  const entrada = useRouterState({
    select: (s) => (s.location.state as unknown as Record<string, unknown> | undefined)?.key,
  });
  // Quando a Gestão remonta (estado inicial lido só ao montar): ver
  // `atalhoGestao`. O ?tab= não remonta; no Beta, tirar o ?acao= também não.
  // Voltar para uma entrada mais antiga não remonta (o carimbo só cresce) e
  // fecha os modais de atalho (Faixa de álbum / Performance).
  const atalho = useRef<AtalhoGestao | null>(null);
  atalho.current = atalhoGestao(atalho.current, { acao, carimbo, entrada, beta });

  // Qual tela NOVA o caso pede, calculada uma vez e usada no efeito (abaixo) e no `if` (no fim).
  // A trava segura a Gestão enquanto ela mostra um atalho do Criar, mesmo depois de o efeito tirar o
  // `?acao=` da URL: sem ela, fechar o editor de `?tab=video&acao=editar` trocaria a Gestão pela
  // tela de vídeo debaixo do jogador. Ver `lib/casca/telaGestao`.
  const pedida = telaNovaDoCaso({ beta, tab, acao });
  const trava = useRef<TravaAtalho>(null);
  trava.current = travaAtalho(trava.current, { beta, tela: pedida, acao, geracao: atalho.current.geracao, tab });
  const telaNova = trava.current ? null : pedida;

  // Beta: assim que o atalho foi aplicado (modal aberto ou aba escolhida), o
  // ?acao= sai da URL atual: recarregar não reabre nada. Roda depois do
  // efeito do filho (o editor já empurrou a entrada dele, de forma síncrona)
  // e de novo ao voltar para a entrada de onde o Criar abriu (o ✕/voltar do
  // editor cai nela, ainda com ?acao=). Troca só a URL da entrada atual com o
  // state inteiro dela (a marca da entrada do editor e a `key` do roteador
  // continuam; o roteador ouve o replaceState, como na sala da TV). Um
  // `navigate({ replace: true })` criaria uma `key` nova e a Gestão
  // remontaria (reabrindo o editor). Com camada nova aberta, não troca agora:
  // tenta de novo quando ela fechar (o fechamento sempre assenta num popstate).
  // Com tela nova na tela o `?acao=` FICA: é estado de tela ("Substituir nos Charts", "retroativo"), não
  // de modal; recarregar traz a mesma tela, e tirá-lo trocaria a tela debaixo do jogador.
  useEffect(() => {
    if (!beta || !acao || telaNova) return;
    let t: number | undefined;
    const tirar = () => {
      if (haCamadaAberta()) return false;
      const { href } = router.buildLocation({ to: ".", search: (s: Record<string, unknown>) => buscaSemAcao(s) } as never);
      window.history.replaceState(window.history.state, "", href);
      return true;
    };
    if (tirar()) return;
    // Depois do popstate a camada ainda desmonta (sai do registro no efeito de
    // limpeza): confere algumas vezes, a cada 100 ms, por até 1 s.
    const aoVoltar = () => {
      window.clearTimeout(t);
      let vezes = 0;
      const conferir = () => {
        const aqui = window.location.pathname.replace(/\/+$/, "") === "/empire-play/gestao";
        if (!aqui || !new URLSearchParams(window.location.search).has("acao") || tirar()) {
          window.removeEventListener("popstate", aoVoltar);
          return;
        }
        if (++vezes < 10) t = window.setTimeout(conferir, 100);
      };
      t = window.setTimeout(conferir, 0);
    };
    window.addEventListener("popstate", aoVoltar);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("popstate", aoVoltar);
    };
  }, [beta, acao, entrada, router, telaNova]);

  // Fase 8, entrega 1 (15/12): no Beta, "Nova música" do Criar abre a tela NOVA; entrega 2 (17/12):
  // o mesmo para "Novo vídeo" (?tab=video), "Novo álbum" (?tab=album, ?acao=retroativo) e "Substituir
  // nos Charts" (?tab=album&acao=substituir) e o painel de entrada (sem `tab` e sem `acao`). Os atalhos
  // que moram dentro da Gestão de hoje (editar, faixa-album, performance, banners, empiretv) continuam nela.
  // A versão anterior nunca chega aqui.
  if (telaNova === "painel") return <TelaGestaoInicio nome={nome} />;
  if (telaNova === "video") return <TelaNovoVideo artistaInicial={nome} />;
  if (telaNova === "musica") return <TelaNovaMusica artistaInicial={nome} />;
  // `retroativoInicial` é lido só ao montar, e "Novo álbum" e "Retroativo" são a MESMA tela: sem `key` o Criar
  // › Retroativo (e o Registrar novo, no sentido inverso) mudaria o parâmetro e nada aconteceria. A `key`
  // leva o `?acao=` (que fica na URL: só muda por escolha do jogador) e a geração do atalho (carimbo do Criar).
  if (telaNova === "album") return <TelaNovoAlbum key={`${atalho.current.geracao}-${acao ?? ""}`} artistaInicial={nome} retroativoInicial={acao === "retroativo"} />;
  if (telaNova === "substituir-album") return <TelaSubstituirAlbum artistaInicial={nome} />;

  return (
    <Gestao
      key={atalho.current.geracao}
      initialTab={tab}
      initialArtista={nome}
      initialAcao={acao}
      fecharAtalhos={voltouAntes}
    />
  );
}
