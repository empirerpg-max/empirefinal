import { useEffect, useRef } from "react";
import { createFileRoute, useRouter, useRouterState } from "@tanstack/react-router";
import { Gestao, type TabType } from "@/components/EmpirePlay/Gestao";
import { TelaNovaMusica } from "@/components/Gestao/beta/TelaNovaMusica";
import { TelaNovoVideo } from "@/components/Gestao/beta/TelaNovoVideo";
import { atalhoGestao, buscaSemAcao, lerAcaoGestao, type AcaoGestao, type AtalhoGestao } from "@/lib/casca/criar";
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
  useEffect(() => {
    if (!beta || !acao) return;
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
  }, [beta, acao, entrada, router]);

  // Fase 8, entrega 1 (15/12): no Beta, "Nova música" do Criar abre a tela NOVA; entrega 2
  // (17/12): o mesmo para "Novo vídeo" (?tab=video). Só esses casos — álbum, o painel de
  // entrada (sem `tab`) e todo `?acao=` continuam na Gestão de hoje, que é onde moram os modais dos atalhos do Criar (editar, faixa-album,
  // performance, banners, empiretv) e as outras duas abas. Mandá-los para a tela nova
  // quebraria o menu Criar. A versão anterior nunca chega aqui.
  if (beta && !acao && (tab === "musica" || tab === "video")) {
    return tab === "video" ? <TelaNovoVideo artistaInicial={nome} /> : <TelaNovaMusica artistaInicial={nome} />;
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
