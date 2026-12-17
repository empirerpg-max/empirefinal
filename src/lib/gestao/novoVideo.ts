// Regras do cadastro de vídeo, copiadas de src/components/EmpirePlay/Gestao.tsx (que não pode
// ser editado). novoVideo.test.ts confere que as constantes não divergem. Módulo puro: sem
// React, sem fetch, sem DOM. Fiel à tela de hoje, inclusive onde ela parece estranha.

import { formatarDataBR } from "@/lib/api";
import type { ExistingTrack } from "./novaMusica";

// Mesmas tags da coluna "Tipo de vídeo" da planilha.
export const CATEGORIAS_VIDEO = [
  "Music Video",
  "Comercial",
  "Live",
  "Video",
  "Dance Video",
  "Lyric Video",
  "Visualizer",
  "Behind the Scenes",
  "Performance",
  "Alternative Video",
  "Alternative Version",
  "Trailer",
  "Outro",
] as const;

/** A tela de hoje começa em "Video", não em "Music Video". */
export const CATEGORIA_INICIAL = "Video";

/** Só nestas categorias aparece o interruptor "Lançar em um programa dessa semana?". */
export const CATEGORIAS_COM_PROGRAMA_EMPIRE_TV = ["Music Video", "Comercial", "Performance"] as const;

/** Music Video é o clipe oficial de UMA música; as outras categorias aceitam até 3. */
export function limiteMusicas(categoria: string): number {
  return categoria === "Music Video" ? 1 : 3;
}

export type FormularioVideo = {
  artista: string;
  titulo: string;
  categoria: string;
  musicas: ExistingTrack[];
  descricao: string;
  participantes: string[];
  capaUrl: string;
  mediaUrl: string;
  materialAntigo: boolean;
  /** Data real de lançamento; só vale com `materialAntigo`. */
  dataAntiga: string;
  /** Interruptor "Lançar em um programa dessa semana?". */
  programa: boolean;
  dataPrograma: string;
};

type EstadoCategoria = Pick<FormularioVideo, "musicas" | "programa" | "dataPrograma">;

/**
 * Os dois efeitos colaterais do `onChange` da categoria (Gestao.tsx ~2461): indo para Music
 * Video corta as músicas para a primeira; indo para categoria sem programa, desliga o
 * interruptor e limpa a data. Sem isso o jogador publicaria por um endpoint que a tela não
 * mostra mais.
 */
export function aoTrocarCategoria(nova: string, atual: EstadoCategoria): EstadoCategoria {
  let { musicas, programa, dataPrograma } = atual;
  if (nova === "Music Video") musicas = musicas.slice(0, 1);
  if (!(CATEGORIAS_COM_PROGRAMA_EMPIRE_TV as readonly string[]).includes(nova)) {
    programa = false;
    dataPrograma = "";
  }
  return { musicas, programa, dataPrograma };
}

/**
 * Mesma ordem e mesmas mensagens de `handleSubmitVideo`. Com o interruptor do programa marcado
 * NENHUMA trava de música vale (nem "pelo menos uma", nem "Music Video só uma"): na tela de hoje
 * as duas moram dentro do mesmo `if (!lancarNoProgramaEmpireTv)`.
 */
export function validarNovoVideo(f: FormularioVideo): string | null {
  if (!f.artista.trim()) return "Selecione ou informe o Artista Responsável.";
  if (!f.titulo.trim()) return "Informe o Título do Vídeo.";
  if (!f.programa) {
    if (f.musicas.length === 0) return "Selecione pelo menos uma Música Vinculada.";
    if (f.categoria === "Music Video" && f.musicas.length > 1) {
      return "Music Video só pode ter uma única Música Vinculada.";
    }
  }
  if (f.materialAntigo && !f.dataAntiga) return "Informe a data real de lançamento do material antigo.";
  if (f.programa && !f.dataPrograma) return "Informe a data do programa da Empire TV.";
  return null;
}

function participantesLimpos(f: FormularioVideo): string[] {
  return f.participantes.filter((p) => p.trim().length > 0);
}

function nomeDaMusica(m: ExistingTrack): string {
  return `${m.artist} - ${m.title}`;
}

/** Itens e aviso do duplo aviso. O título aparece CRU (sem `stripArtistPrefix`), como hoje. */
export function montarResumo(f: FormularioVideo): {
  itens: { label: string; valor: string }[];
  aviso?: string;
} {
  const ps = participantesLimpos(f);
  return {
    itens: [
      { label: "Artista Responsável", valor: f.artista },
      { label: "Título", valor: f.titulo },
      { label: "Categoria", valor: f.categoria },
      {
        label: "Músicas Vinculadas",
        valor:
          f.musicas.length > 0
            ? f.musicas.map(nomeDaMusica).join(", ")
            : "Nenhuma ainda — o Admin precisa escolher antes de publicar",
      },
      ...(ps.length > 0 ? [{ label: "Participantes", valor: ps.join(", ") }] : []),
      ...(f.programa
        ? [{ label: "Programa Empire TV", valor: formatarDataBR(f.dataPrograma) || f.dataPrograma }]
        : []),
    ],
    aviso: f.programa
      ? "Esse vídeo NÃO será publicado agora — fica pendente de aprovação até o Admin da Empire TV liberar o tópico, mantendo sua autoria."
      : f.categoria !== "Music Video"
        ? `Categoria "${f.categoria}" NÃO conta pontos no chart do YouTube — só a categoria "Music Video" dá esse impulso. Se a intenção é pontuar no YouTube, volte e troque a categoria.`
        : undefined,
  };
}

/**
 * Corpo do POST de `publicarVideo` (Gestao.tsx ~1285). Diferenças deliberadas em relação à
 * música, copiadas de hoje: `tituloVideo` vai CRU e não há `jogadorId`.
 * `nomeJogador` = `profile?.playerName || telegramUser?.name || "Jogador"`.
 */
export function montarPayload(
  f: FormularioVideo,
  jogador: { playerName?: string; nomeTelegram?: string },
): Record<string, unknown> {
  return {
    tituloVideo: f.titulo,
    artistaResponsavel: f.artista,
    categoriaVideo: f.categoria,
    musicasVinculadas: f.musicas.map(nomeDaMusica),
    descricao: f.descricao.trim(),
    participantes: participantesLimpos(f),
    capaUrl: f.capaUrl,
    mediaUrl: f.mediaUrl,
    nomeJogador: jogador.playerName || jogador.nomeTelegram || "Jogador",
    ...(f.materialAntigo ? { dataLancamento: f.dataAntiga } : {}),
    ...(f.programa ? { dataPrograma: f.dataPrograma } : {}),
  };
}

export function escolherEndpoint(programa: boolean): string {
  return programa ? "/api/gestao/video-empire-tv-pendente" : "/api/gestao/video";
}

/** As três mensagens de sucesso de hoje; o `warning` do servidor vem junto, não no lugar. */
export function mensagemSucesso(programa: boolean, categoria: string, warning?: string | null): string {
  const base = programa
    ? "Vídeo enviado! Fica pendente até o Admin da Empire TV liberar o tópico."
    : categoria === "Music Video"
      ? "Music Video publicado com sucesso!"
      : "Vídeo publicado com sucesso!";
  return warning ? `${base} ⚠️ ${warning}` : base;
}
