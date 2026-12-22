import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import { api } from "@/lib/api";
import { getStoredLogin, isImpersonating } from "@/components/LoginScreen";
import { jogadorAtual } from "@/lib/jogador";
import { useJogador } from "@/hooks/useJogador";
import { opcoesConsulta } from "@/lib/consultas";
import { acaoUsoVoltar, type MotivoVolta, type Versao } from "@/lib/beta/regras";
import {
  ESTADO_SEGURO,
  chaveConsultaEstado,
  dadosTecnicos,
  estadoFinal,
  estadoComVistasNaSessao,
  estadoValido,
  guardarEstado,
  guardarVistasVendoComo,
  estadoInicial,
  lerEstadoGuardado,
  lerVistasVendoComo,
  marcacaoBoasVindas,
  versaoConhecida as calcularVersaoConhecida,
  type EstadoBeta,
} from "@/lib/beta/cliente";
import { instalarErrosRecentes } from "@/lib/beta/errosRecentes";
import { definirVersaoUso, usoGlobal } from "@/lib/uso/envio";
import { telaDaRota } from "@/lib/uso/coletor";

type Reporte = { texto: string; printUrl?: string; incluirTecnico: boolean };

export type BetaContexto = {
  estado: EstadoBeta;
  carregado: boolean;
  /**
   * `estado.versao` já é confiável: o servidor respondeu OU o aparelho já tinha o estado guardado deste jogador
   * (o 1º desenho usa esse). Rotas que não podem desenhar a versão errada esperam por isto, não por `carregado`.
   */
  versaoConhecida: boolean;
  /** Há jogador e o estado do servidor ainda não chegou (o da tela é o guardado/seguro). */
  confirmando: boolean;
  trocarVersao(v: Versao, extra?: { motivo?: MotivoVolta; texto?: string }): Promise<boolean>;
  reportar(r: Reporte): Promise<{ ok: true } | { ok: false; erro: string }>;
  /**
   * Popup de boas-vindas visto: vale na hora (cache e aparelho); o POST vai em seguida.
   * No "Vendo como" só vale na sessão da aba e não manda POST (marcacaoBoasVindas).
   */
  marcarBoasVindas(): Promise<void>;
};

// Fora do provider: estado seguro e funções que não fazem nada.
const FORA: BetaContexto = {
  estado: ESTADO_SEGURO,
  carregado: false,
  versaoConhecida: false,
  confirmando: false,
  trocarVersao: async () => false,
  reportar: async () => ({ ok: false, erro: "Indisponível agora." }),
  marcarBoasVindas: async () => {},
};

const Ctx = createContext<BetaContexto>(FORA);

/**
 * Nome da tela atual: id da rota mais funda + aba validada (igual à medição de uso).
 * Só a search validada (`_strictSearch`), nunca chaves cruas da URL.
 */
export function useTelaAtual(): string {
  return useRouterState({
    select: (s) => {
      const ultima = s.matches[s.matches.length - 1];
      return ultima ? telaDaRota(ultima.routeId, (ultima._strictSearch ?? {}) as Record<string, unknown>) : "";
    },
  });
}

/** Rota atual sem query string. */
function rotaAtual(): string {
  return typeof window === "undefined" ? "/" : window.location.pathname;
}

export function BetaProvider({ children }: { children: ReactNode }) {
  const telaAtual = useTelaAtual();
  const qc = useQueryClient();
  // Só monta com login (AuthGate): o id do login guardado já vale no 1º desenho.
  const [idInicial] = useState<string | null>(() => jogadorAtual(getStoredLogin())?.id ?? null);
  const { jogador } = useJogador();
  const jogadorId = jogador?.id ?? idInicial;
  const chave = chaveConsultaEstado(jogadorId);
  // Primeiro desenho já com o estado guardado do jogador (app é ssr:false, leitura síncrona).
  const [guardado] = useState<EstadoBeta>(() => {
    const e = estadoInicial(idInicial);
    definirVersaoUso(e.versao);
    return e;
  });
  // O aparelho tinha o estado deste jogador guardado ao abrir? (então `guardado` é o dele, não o estado seguro)
  const [temGuardado] = useState(() => !!lerEstadoGuardado(idInicial));
  // Sem jogador: não consulta e fica no estado seguro.
  const lido = !!jogadorId;

  useEffect(() => {
    instalarErrosRecentes();
  }, []);

  const consulta = useQuery({
    queryKey: chave,
    queryFn: async () => {
      const e = estadoValido(await api.betaEstado());
      if (!e) throw new Error("Estado do Beta inválido.");
      return e;
    },
    enabled: lido,
    retry: 1,
    ...opcoesConsulta("catalogo"), // muda raramente: 5 min, sem refazer ao voltar para a aba
  });

  const doServidor = consulta.data ?? null;
  useEffect(() => {
    if (!doServidor) return;
    guardarEstado(doServidor, jogadorId);
    definirVersaoUso(doServidor.versao);
  }, [doServidor, jogadorId]);

  // Boas-vindas marcadas nesta sessão (por jogador): uma releitura do estado
  // com o POST ainda em voo, ou que falhou, não reabre o popup. No "Vendo como"
  // a marca também vem da sessão da aba (sobrevive a recarregar).
  const [vistasNaSessao, setVistasNaSessao] = useState<string | null>(() => (isImpersonating() ? lerVistasVendoComo() : null));
  const final = jogadorId ? estadoFinal(doServidor, jogadorId === idInicial ? guardado : null) : ESTADO_SEGURO;
  const estado = useMemo(
    () => estadoComVistasNaSessao(final, vistasNaSessao, jogadorId),
    [final, vistasNaSessao, jogadorId],
  );
  const carregado = lido && !consulta.isPending;
  const confirmando = lido && consulta.isPending;
  const jaConhecida = calcularVersaoConhecida({ carregado, guardado: temGuardado, mesmoJogador: jogadorId === idInicial });

  const trocarVersao = useCallback<BetaContexto["trocarVersao"]>(
    async (v, extra) => {
      const tela = telaAtual;
      const rota = rotaAtual();
      try {
        await api.betaEscolher({ versao: v, motivo: extra?.motivo, texto: extra?.texto, tela, rota });
      } catch {
        return false;
      }
      // Sem recarregar a página: o player continua tocando.
      const atual = qc.getQueryData<EstadoBeta>(chaveConsultaEstado(jogadorId)) ?? lerEstadoGuardado(jogadorId) ?? ESTADO_SEGURO;
      const novo: EstadoBeta = { ...atual, versao: v };
      qc.setQueryData(chaveConsultaEstado(jogadorId), novo);
      guardarEstado(novo, jogadorId);
      definirVersaoUso(v);
      if (v === "anterior") usoGlobal()?.acao(acaoUsoVoltar(extra?.motivo));
      return true;
    },
    [qc, telaAtual, jogadorId],
  );

  const reportar = useCallback<BetaContexto["reportar"]>(
    async (r) => {
      const tela = telaAtual;
      const rota = rotaAtual();
      try {
        await api.betaReportar({
          texto: r.texto,
          tela,
          rota,
          versao: estado.versao,
          printUrl: r.printUrl,
          tecnico: r.incluirTecnico ? dadosTecnicos({ versao: estado.versao, rota }) : undefined,
        });
        return { ok: true as const };
      } catch (err) {
        return { ok: false as const, erro: err instanceof Error ? err.message : "Não deu para enviar." };
      }
    },
    [estado.versao, telaAtual],
  );

  const marcarBoasVindas = useCallback<BetaContexto["marcarBoasVindas"]>(async () => {
    if (!jogadorId) return;
    setVistasNaSessao(jogadorId);
    // Admin "vendo como": não marca o jogador visto (nem no servidor nem no aparelho).
    if (marcacaoBoasVindas(isImpersonating()) === "sessao") {
      guardarVistasVendoComo(jogadorId);
      return;
    }
    const chaveJ = chaveConsultaEstado(jogadorId);
    const atual = qc.getQueryData<EstadoBeta>(chaveJ) ?? lerEstadoGuardado(jogadorId);
    if (atual) {
      const novo: EstadoBeta = { ...atual, boasVindasVistas: true };
      qc.setQueryData(chaveJ, novo);
      guardarEstado(novo, jogadorId);
    }
    try {
      await api.betaBoasVindas();
    } catch {
      // Falhou: nesta sessão o popup não volta (vistasNaSessao); na próxima abertura o servidor decide.
    }
  }, [qc, jogadorId]);

  const valor = useMemo<BetaContexto>(
    () => ({ estado, carregado, versaoConhecida: jaConhecida, confirmando, trocarVersao, reportar, marcarBoasVindas }),
    [estado, carregado, jaConhecida, confirmando, trocarVersao, reportar, marcarBoasVindas],
  );
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useBeta(): BetaContexto {
  return useContext(Ctx);
}
