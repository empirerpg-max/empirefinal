import { useEffect, useRef } from "react";
import { createFileRoute, useRouter, useRouterState } from "@tanstack/react-router";
import { Gestao, type TabType } from "@/components/EmpirePlay/Gestao";
import { TelaGestaoInicio } from "@/components/Gestao/beta/TelaGestaoInicio";
import { TelaNovaMusica } from "@/components/Gestao/beta/TelaNovaMusica";
import { TelaNovoVideo } from "@/components/Gestao/beta/TelaNovoVideo";
import { TelaNovoAlbum } from "@/components/Gestao/beta/TelaNovoAlbum";
import { TelaFaixaAlbum } from "@/components/Gestao/beta/TelaFaixaAlbum";
import { atalhoGestao, buscaSemAcao, lerAcaoGestao, type AcaoGestao, type AtalhoGestao } from "@/lib/casca/criar";
import { acaoTemTelaPropria, telaNovaDoCaso, travaAtalho, type TravaAtalho } from "@/lib/casca/telaGestao";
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
  // Qual tela nova a URL pede, e a trava que impede a rota de trocar a Gestão por uma tela nova
  // depois de o `?acao=` sair da URL (ver `lib/casca/telaGestao.ts`).
  const telaPedida = telaNovaDoCaso({ beta, tab, acao });
  const trava = useRef<TravaAtalho>(null);
  trava.current = travaAtalho(trava.current, { beta, tela: telaPedida, acao, geracao: atalho.current.geracao, tab });
  const telaNova = trava.current ? null : telaPedida;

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
  // Exceção: o apagamento existe para MODAL (recarregar não pode reabri-lo). Ação com tela própria
  // (`ACOES_TELA_PROPRIA`, hoje a faixa de álbum) não é modal: o `?acao=` fica, a decisão da tela
  // continua saindo da URL e recarregar reabre a tela. Só sem `?tab=`, a mesma forma da decisão em
  // `telaNovaDoCaso`: com `tab`, quem abre é o modal da Gestão de hoje, e o `?acao=` tem de sair.
  useEffect(() => {
    if (!beta || !acao || (!tab && acaoTemTelaPropria(acao))) return;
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
  }, [beta, tab, acao, entrada, router]);

  // Fase 8: no Beta, "Nova música" (entrega 1, 15/12), "Novo vídeo" (entrega 2, 16/12) e "Novo
  // álbum" (3a, 17/12: Registrar; 3b: Substituir) do Criar abrem as telas NOVAS. Álbum: qualquer
  // `?tab=album`; `acao=retroativo` abre a tela já com o retroativo ligado e `acao=substituir`
  // abre no modo Substituir (os dois modos moram em `TelaNovoAlbum`; o modo é estado da tela,
  // então o `?acao=` sair da URL — o efeito acima o tira com `replaceState` — não muda mais o
  // modo). LIMITE, escrito porque é fácil achar o contrário: isso vale enquanto a rota continuar
  // montada. Quem abre o Substituir, navega para OUTRA rota e volta cai no Registrar, porque o
  // `?acao=` já não está na URL e `modoInicial` volta ao padrão.
  // Entrega 4a: `?acao=faixa-album` sem `tab` abre `TelaFaixaAlbum`.
  // Continuam na Gestão de hoje: o painel de entrada (sem `tab`) e todo outro
  // `?acao=`, que é onde moram os modais dos atalhos do Criar (editar, performance, banners, empiretv). Mandá-los para a tela nova quebraria o menu
  // Criar. A versão anterior nunca chega aqui.
  // Painel de entrada (sem `tab` e sem `acao`): tela nova do Beta. A Gestão de hoje continua
  // atendendo a versão anterior, todo `?acao=` de modal (os atalhos do Criar moram nela) e o
  // tempo em que um desses atalhos está em andamento, mesmo depois de o `?acao=` sair da URL.
  if (telaNova === "faixa-album") return <TelaFaixaAlbum artistaInicial={nome} />;
  if (telaNova === "painel") return <TelaGestaoInicio nome={nome} />;
  if (telaNova === "musica") return <TelaNovaMusica artistaInicial={nome} />;
  if (telaNova === "video") return <TelaNovoVideo artistaInicial={nome} />;
  if (telaNova === "album") {
    return <TelaNovoAlbum artistaInicial={nome} retroativoInicial={acao === "retroativo"} modoInicial={acao === "substituir" ? "substituir" : "registrar"} />;
  }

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
