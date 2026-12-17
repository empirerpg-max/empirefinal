// Regras do cadastro de vídeo, copiadas de src/components/EmpirePlay/Gestao.tsx (que não pode
// ser editado): CATEGORIAS_VIDEO (218-241), handleSubmitVideo (1178-1246) e publicarVideo
// (1248-1340). novoVideo.test.ts confere que não divergem. Nenhuma divergência proposital:
// o corpo e a rota do POST são os de hoje, campo por campo.

import { formatarDataBR } from "@/lib/api";
import { fatia, type Andamento } from "@/lib/envioComProgresso";
import { ERRO_ENVIO_PADRAO, type Enviador } from "@/lib/gestao/novaMusica";
import type { uploadVideoDireto } from "@/lib/uploadVideoDireto";

// Gestao.tsx:218-241
export const CATEGORIAS_VIDEO: string[] = [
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
];

// Gestao.tsx:682 — só estas categorias podem entrar num programa da Empire TV.
export const CATEGORIAS_COM_PROGRAMA_EMPIRE_TV: string[] = ["Music Video", "Comercial", "Performance"];

export type MusicaVinculada = { id: string; artist: string; title: string };

export type FormularioVideo = {
  artista: string;
  titulo: string;
  categoria: string;
  /** Data real de lançamento (AAAA-MM-DD). Vazia = lançamento de hoje. */
  dataAntiga: string;
  /** "Lançar num programa dessa semana". */
  noPrograma: boolean;
  dataPrograma: string;
  musicas: MusicaVinculada[];
  descricao: string;
  participantes: string[];
  capaUrl: string;
  mediaUrl: string;
  /**
   * `materialAntigo` da tela de hoje (Gestao.tsx:714): a caixa marcada. Só a tela de hoje deixa a
   * caixa marcada com a data vazia; no Beta a data preenchida já é a marca, então a tela nova
   * nem precisa mandar este campo. Marcado e sem data, `validarNovoVideo` barra (Gestao.tsx:1207).
   */
  materialAntigo?: boolean;
};

/** Gestao.tsx:675 — Music Video é o clipe oficial de UMA música; as outras aceitam até 3. */
export function maxMusicas(categoria: string): number {
  return categoria === "Music Video" ? 1 : 3;
}

/** O que vem entre parênteses depois de "Música(s) Vinculada(s)" — Gestao.tsx:2518-2525. */
export function rotuloMusicasVinculadas(categoria: string, noPrograma: boolean): string {
  if (noPrograma) return "(opcional — o Admin preenche antes de publicar, se faltar)";
  if (categoria === "Music Video") return "(1 obrigatória)";
  return `(1 a ${maxMusicas(categoria)} obrigatórias)`;
}

/**
 * O que muda no formulário ao escolher outra categoria — Gestao.tsx:2460-2474.
 * - Music Video só aceita 1 música: sobra só a primeira (senão o POST leva mais de uma e o
 *   backend recusa DEPOIS de o vídeo já ter subido).
 * - Categoria que não entra em programa: a caixa e a data do programa são limpas (senão o POST
 *   iria para a fila de pendentes sem data e o vídeo ficaria preso lá).
 */
export function aoTrocarCategoria(f: FormularioVideo, nova: string): Partial<FormularioVideo> {
  const mudou: Partial<FormularioVideo> = { categoria: nova };
  if (nova === "Music Video") mudou.musicas = f.musicas.slice(0, 1);
  if (!CATEGORIAS_COM_PROGRAMA_EMPIRE_TV.includes(nova)) {
    mudou.noPrograma = false;
    mudou.dataPrograma = "";
  }
  return mudou;
}

/** Gestao.tsx:1183-1214 — mesma ordem, mesmas frases. */
export function validarNovoVideo(f: FormularioVideo): string | null {
  if (!f.artista.trim()) return "Selecione ou informe o Artista Responsável.";
  if (!f.titulo.trim()) return "Informe o Título do Vídeo.";
  // Com o programa marcado a música vira opcional: o Admin preenche na tela da Empire TV.
  if (!f.noPrograma) {
    if (f.musicas.length === 0) return "Selecione pelo menos uma Música Vinculada.";
    if (f.categoria === "Music Video" && f.musicas.length > 1) {
      return "Music Video só pode ter uma única Música Vinculada.";
    }
  }
  if (f.materialAntigo && !f.dataAntiga) return "Informe a data real de lançamento do material antigo.";
  if (f.noPrograma && !f.dataPrograma) return "Informe a data do programa da Empire TV.";
  return null;
}

function participantesPreenchidos(f: FormularioVideo): string[] {
  // Sem trim nos que ficam — é o filtro de hoje (Gestao.tsx:1232 e 1289).
  return f.participantes.filter((p) => p.trim().length > 0);
}

/** Gestao.tsx:1222-1240 — as linhas do duplo aviso. */
export function montarResumoVideo(f: FormularioVideo): { label: string; valor: string }[] {
  const ps = participantesPreenchidos(f);
  return [
    { label: "Artista Responsável", valor: f.artista },
    { label: "Título", valor: f.titulo },
    { label: "Categoria", valor: f.categoria },
    {
      label: "Músicas Vinculadas",
      valor:
        f.musicas.length > 0
          ? f.musicas.map((s) => `${s.artist} - ${s.title}`).join(", ")
          : "Nenhuma ainda — o Admin precisa escolher antes de publicar",
    },
    ...(ps.length > 0 ? [{ label: "Participantes", valor: ps.join(", ") }] : []),
    ...(f.noPrograma
      ? [{ label: "Programa Empire TV", valor: formatarDataBR(f.dataPrograma) || f.dataPrograma }]
      : []),
  ];
}

/** Gestao.tsx:1241-1246 — o texto de aviso do duplo aviso. */
export function avisoVideo(f: FormularioVideo): string | undefined {
  if (f.noPrograma) {
    return "Esse vídeo NÃO será publicado agora — fica pendente de aprovação até o Admin da Empire TV liberar o tópico, mantendo sua autoria.";
  }
  if (f.categoria !== "Music Video") {
    return `Categoria "${f.categoria}" NÃO conta pontos no chart do YouTube — só a categoria "Music Video" dá esse impulso. Se a intenção é pontuar no YouTube, volte e troque a categoria.`;
  }
  return undefined;
}

/** Gestao.tsx:1283-1296 — o corpo do POST, idêntico ao de hoje. */
export function montarPayloadVideo(f: FormularioVideo, jogador: { nome: string }): Record<string, unknown> {
  return {
    tituloVideo: f.titulo,
    artistaResponsavel: f.artista,
    categoriaVideo: f.categoria,
    musicasVinculadas: f.musicas.map((s) => `${s.artist} - ${s.title}`),
    descricao: f.descricao.trim(),
    participantes: participantesPreenchidos(f),
    capaUrl: f.capaUrl,
    mediaUrl: f.mediaUrl,
    nomeJogador: jogador.nome || "Jogador",
    ...(f.dataAntiga ? { dataLancamento: f.dataAntiga } : {}),
    ...(f.noPrograma ? { dataPrograma: f.dataPrograma } : {}),
  };
}

/** Gestao.tsx:1298 */
export function endpointVideo(f: FormularioVideo): string {
  return f.noPrograma ? "/api/gestao/video-empire-tv-pendente" : "/api/gestao/video";
}

// ---- Envio dos arquivos (capa e vídeo) -------------------------------------------------------
export type ArquivosVideo = {
  capa: File | null;
  media: File | null;
  linkMedia: string;
  artista: string;
  titulo: string;
};

/**
 * Sobe a capa e depois o vídeo, na ordem de `publicarVideo` (Gestao.tsx:1248-1282): a capa vai
 * pela rota de upload na pasta de capas (a tela de hoje troca "video" por "musica" antes de
 * mandar, Gestao.tsx:891), o vídeo vai DIRETO ao Drive por `uploadVideoDireto`, que dá a
 * porcentagem. Arquivo de vídeo novo vence o link colado. Se um envio falha, devolve `{ erro }`
 * e NÃO tenta o seguinte. `videoEnviadoAgora` é o link do vídeo que subiu nesta tentativa, para
 * quem chama descartá-lo (`descartarVideoEnviado`) se o cadastro falhar depois.
 * Com dois arquivos a barra é uma só (capa = 1ª metade, vídeo = 2ª) e só anda para a frente.
 */
export async function subirArquivosVideo(
  a: ArquivosVideo,
  enviarCapa: Enviador,
  enviarVideo: typeof uploadVideoDireto,
  aoAndar?: (e: { rotulo: string; pct: number; gravando: boolean }) => void,
): Promise<{ capaUrl: string; mediaUrl: string; videoEnviadoAgora: string | null } | { erro: string }> {
  const total = (a.capa ? 1 : 0) + (a.media ? 1 : 0);
  let indice = 0;
  let capaUrl = "";
  let mediaUrl = a.linkMedia.trim();
  let videoEnviadoAgora: string | null = null;

  if (a.capa) {
    const i = indice++;
    const r = await enviarCapa(a.capa, "musica", `CAPA_VIDEO_${a.artista}_${a.titulo}_${Date.now()}.jpg`, (and) =>
      aoAndar?.({ rotulo: "Enviando a capa", ...fatia(i, total, and) }),
    );
    if (r.url === null) return { erro: r.erro || ERRO_ENVIO_PADRAO };
    capaUrl = r.url;
  }
  if (a.media) {
    const i = indice++;
    try {
      mediaUrl = await enviarVideo(a.media, `VIDEO_${a.artista}_${a.titulo}_${Date.now()}`, (pct) => {
        const and: Andamento = { pct, gravando: false };
        aoAndar?.({ rotulo: "Enviando o vídeo", ...fatia(i, total, and) });
      });
    } catch (err) {
      return { erro: (err instanceof Error && err.message) || "Erro ao publicar vídeo." };
    }
    videoEnviadoAgora = mediaUrl;
  }
  return { capaUrl, mediaUrl, videoEnviadoAgora };
}
