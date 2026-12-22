// Leituras do Início do Beta (Pra fazer hoje, Abertas agora, Ao vivo). Só
// leituras que o app já faz em outras telas, cada uma numa consulta própria
// (uma fonte que falha não derruba as outras: vira `null`). Nenhuma repete
// sozinha (sem refetchInterval): catálogo = 5 min de cache, Ao vivo = 30 s e
// só ao abrir/voltar à tela. Nunca chama os /popup-status (marcam o popup
// diário como exibido).
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type Artist, type ProgramaTV } from "@/lib/api";
import { opcoesConsulta } from "@/lib/consultas";
import { pendenciasPerfil } from "@/lib/artistas/pendenciasPerfil";
import { programaAoVivo, type AoVivo } from "@/lib/inicio/aoVivo";
import type { EntradaPraFazer } from "@/lib/inicio/praFazer";

const CATALOGO = { ...opcoesConsulta("catalogo"), retry: false } as const;
const AO_VIVO = { ...opcoesConsulta("aoVivo"), retry: false } as const;

/** Chave de cache do Início: ["inicio", fonte, jogadorId]. */
export const chaveInicio = (fonte: string, jogadorId: string | null) => ["inicio", fonte, jogadorId] as const;

async function lerJson(url: string): Promise<unknown[]> {
  const res = await fetch(url);
  const j = await res.json();
  if (!res.ok || j?.success === false || !Array.isArray(j?.data)) throw new Error(`Falha em ${url}`);
  return j.data;
}

/**
 * A grade da TV do cache do Início ("Ao vivo" + Próximos eventos). Também lida
 * pela tela Notificações do Beta (cartão "Ao vivo · … começou na Empire TV"):
 * mesma chave e mesmo cache de 30 s, sem repetir sozinha, então vindo do Início
 * nada é lido de novo. `sala` = o "no ar" decidido pelo servidor.
 */
export function opcoesGradeTV(jogadorId: string | null) {
  return {
    queryKey: chaveInicio("aoVivo", jogadorId),
    queryFn: async () => {
      const r = await api.listarProgramasTVComKick();
      if (!r.ok) throw new Error("Grade da TV indisponível");
      return { aoVivo: programaAoVivo(r.programas, r.kick, r.sala), programas: r.programas, sala: r.sala };
    },
    ...AO_VIVO,
  };
}

type Abertas = Pick<EntradaPraFazer, "indicar" | "votacao" | "festival">;

/** Indicação, votação e inscrição em festival abertas agora (Para você e Meu Império). */
export function useAbertasAgora(jogadorId: string | null): Abertas {
  return useAbertasAgoraComEstado(jogadorId).abertas;
}

/**
 * As mesmas leituras (e cache) de `useAbertasAgora`, com o estado delas
 * (Início › Premiações): `carregando` = alguma das três (indicar, votação,
 * festival) ainda lendo; `erro` = alguma falhou. A contagem de indicações e
 * de categorias é só apoio da linha: a falha dela não conta.
 */
export function useAbertasAgoraComEstado(jogadorId: string | null): {
  abertas: Abertas;
  carregando: boolean;
  erro: boolean;
  recarregar(): void;
} {
  const indicar = useQuery({
    queryKey: chaveInicio("indicar", jogadorId),
    queryFn: async () =>
      (await api.listarPremiacoesIndicar({ lancarErro: true })).find((a) => a.status === "aberto") ?? null,
    ...CATALOGO,
  });
  const awardIndicar = indicar.data?.id;
  const minhas = useQuery({
    queryKey: [...chaveInicio("minhasIndicacoes", jogadorId), awardIndicar],
    queryFn: async () => (await api.listarMinhasIndicacoes(awardIndicar!, jogadorId!)).length,
    enabled: !!awardIndicar && !!jogadorId,
    ...CATALOGO,
  });

  const votacao = useQuery({
    queryKey: chaveInicio("votacao", jogadorId),
    queryFn: async () =>
      (await api.listarPremiacoesVotacao({ lancarErro: true })).find((a) => a.status === "aberto") ?? null,
    ...CATALOGO,
  });
  const awardVotacao = votacao.data?.id;
  const categorias = useQuery({
    queryKey: [...chaveInicio("categoriasVotacao", jogadorId), awardVotacao],
    queryFn: async () => (await api.listarCategoriasVotacao(awardVotacao!))?.categorias.length ?? null,
    enabled: !!awardVotacao,
    ...CATALOGO,
  });

  const festival = useQuery({
    queryKey: chaveInicio("festival", jogadorId),
    queryFn: () => api.getFestivalInscricao(jogadorId!, { lancarErro: true }),
    enabled: !!jogadorId,
    ...CATALOGO,
  });

  const i = indicar.data;
  const v = votacao.data;
  const f = festival.data;
  const fontes = [indicar, votacao, festival];
  return {
    abertas: {
      indicar: i ? { premiacao: i.premiacao, encerramento: i.encerramento, minhas: minhas.data ?? null } : null,
      votacao: v ? { premiacao: v.premiacao, encerramento: v.encerramento, categorias: categorias.data ?? null } : null,
      // `nome` vem do servidor (FESTIVAL_NOME); servidor antigo sem o campo cai no mesmo texto.
      festival: f?.status === "aberto" ? { nome: f.nome || "Festivais", prazo: f.deadlineLabel } : null,
    },
    carregando: fontes.some((q) => q.isLoading),
    erro: fontes.some((q) => q.isError),
    recarregar: () => fontes.forEach((q) => q.isError && void q.refetch()),
  };
}

export function useDadosInicio(jogadorId: string | null): {
  entrada: EntradaPraFazer;
  aoVivo: AoVivo | null;
  carregando: boolean;
  /** Todas as fontes do "Pra fazer hoje" falharam. */
  erro: boolean;
  /** Meus artistas (a mesma leitura das pendências de perfil). */
  meusArtistas: { dados: Artist[] | null; carregando: boolean; erro: boolean };
  /** Grade da TV (a mesma leitura do Ao vivo): `null` = carregando ou falhou. */
  programasTV: { dados: ProgramaTV[] | null; carregando: boolean; erro: boolean };
  recarregar(): void;
} {
  const qc = useQueryClient();
  const comJogador = !!jogadorId;
  const id = encodeURIComponent(jogadorId ?? "");

  const turne = useQuery({
    queryKey: chaveInicio("turne", jogadorId),
    queryFn: async () =>
      ((await lerJson(`/api/turnes/missoes?telegramId=${id}`)) as EntradaPraFazer["turne"] & object).map((m) => ({
        idUnico: m.idUnico,
        artista: m.artista,
        nomeTurne: m.nomeTurne,
        showNumero: m.showNumero,
        cidade: m.cidade,
        hoje: m.hoje,
      })),
    enabled: comJogador,
    ...CATALOGO,
  });
  const presave = useQuery({
    queryKey: chaveInicio("presave", jogadorId),
    queryFn: async () =>
      ((await lerJson(`/api/presave/minhas-campanhas?jogadorId=${id}`)) as EntradaPraFazer["presave"] & object).map(
        (c) => ({
          albumTituloFull: c.albumTituloFull,
          status: c.status,
          missoes: (c.missoes ?? []).map((m) => ({ dia: m.dia, tipo: m.tipo, status: m.status })),
        }),
      ),
    enabled: comJogador,
    ...CATALOGO,
  });
  const performance = useQuery({
    queryKey: chaveInicio("performance", jogadorId),
    queryFn: async () =>
      (await api.listarPendenciasPerformance(jogadorId!)).map((p) => ({ premiacao: p.premiacao, artista: p.artista })),
    enabled: comJogador,
    ...CATALOGO,
  });
  const meusArtistas = useQuery({
    queryKey: chaveInicio("meusArtistas", jogadorId),
    // Estrito: falha da leitura vira erro (o Meu Império, fora daqui, segue tolerante).
    queryFn: () => api.meusArtistas(jogadorId!, undefined, { lancarErro: true }),
    enabled: comJogador,
    ...CATALOGO,
  });
  const nomes = meusArtistas.data?.map((a) => a.nome).filter(Boolean);
  const perfis = useQuery({
    queryKey: [...chaveInicio("perfis", jogadorId), nomes?.join("\u0000")],
    queryFn: () => pendenciasPerfil(nomes!),
    enabled: !!nomes,
    ...CATALOGO,
  });
  const ponto = useQuery({
    queryKey: chaveInicio("ponto", jogadorId),
    queryFn: async () =>
      (await api.listarPontos(jogadorId!)).grupos.map((g) => ({
        musicas: g.musicas.map((m) => ({ categorias: m.categorias ?? {} })),
      })),
    enabled: comJogador,
    ...CATALOGO,
  });
  const abertas = useAbertasAgora(jogadorId);
  // A grade inteira fica no cache: os Próximos eventos do Para você saem dela
  // (sem ler /api/tv/programas duas vezes).
  const tv = useQuery(opcoesGradeTV(jogadorId));

  const principais = [turne, presave, performance, meusArtistas, perfis, ponto];
  // Consultas desligadas (sem jogador, ou esperando outra) não contam para o erro.
  const ligadas = principais.filter((q) => !(q.status === "pending" && q.fetchStatus === "idle"));
  return {
    entrada: {
      turne: turne.data ?? null,
      presave: presave.data ?? null,
      performance: performance.data ?? null,
      perfis: perfis.data ?? null,
      ponto: ponto.data ?? null,
      ...abertas,
    },
    aoVivo: tv.data?.aoVivo ?? null,
    carregando: principais.some((q) => q.isLoading),
    erro: ligadas.length > 0 && ligadas.every((q) => q.isError),
    meusArtistas: {
      dados: meusArtistas.data ?? null,
      carregando: meusArtistas.isLoading,
      erro: meusArtistas.isError,
    },
    programasTV: { dados: tv.data?.programas ?? null, carregando: tv.isLoading, erro: tv.isError },
    recarregar: () => void qc.invalidateQueries({ queryKey: ["inicio"] }),
  };
}
