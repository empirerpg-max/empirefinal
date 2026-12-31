// Regras do cadastro de vídeo, copiadas de src/components/EmpirePlay/Gestao.tsx (que não pode
// ser editado). novoVideo.test.ts confere que as constantes não divergem. Módulo puro: sem
// React, sem fetch, sem DOM. Fiel à tela de hoje, inclusive onde ela parece estranha.

import { formatarDataBR } from "@/lib/api";
import { fatia } from "@/lib/envioComProgresso";
import { contarParagrafos, erroDaPerformanceEmFotos } from "@/lib/lancamento/performanceFotos";
import { ERRO_ENVIO_PADRAO, type Enviador, type ExistingTrack } from "./novaMusica";

// As regras da performance em fotos moram em `src/lib/lancamento/performanceFotos.ts` porque o
// SERVIDOR também as usa (ver o comentário de lá). A tela importa daqui, como sempre.
export {
  CATEGORIA_PERFORMANCE_FOTOS,
  MAX_FOTOS,
  MIN_FOTOS,
  MIN_PARAGRAFOS,
  contarParagrafos,
  ehPerformanceEmFotos,
  erroDaPerformanceEmFotos,
} from "@/lib/lancamento/performanceFotos";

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
  /** Caixinha "Performance em fotos": publica fotos + texto em vez de vídeo. */
  performanceEmFotos: boolean;
  /** URLs das fotos já enviadas, na ordem em que vão aparecer (3 a 10). */
  fotos: string[];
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
  if (f.performanceEmFotos) {
    const erro = erroDaPerformanceEmFotos({ fotos: f.fotos, texto: f.descricao });
    if (erro) return erro;
  }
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
  const paragrafos = contarParagrafos(f.descricao);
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
      ...(f.performanceEmFotos
        ? [
            { label: "Fotos", valor: String(f.fotos.length) },
            { label: "Texto", valor: `${paragrafos} parágrafo${paragrafos === 1 ? "" : "s"}` },
          ]
        : []),
      ...(ps.length > 0 ? [{ label: "Participantes", valor: ps.join(", ") }] : []),
      ...(f.programa
        ? [{ label: "Programa Empire TV", valor: formatarDataBR(f.dataPrograma) || f.dataPrograma }]
        : []),
    ],
    aviso: f.programa
      ? "Esse vídeo NÃO será publicado agora — fica pendente de aprovação até o Admin da Empire TV liberar o tópico, mantendo sua autoria."
      : f.performanceEmFotos
        ? undefined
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
    ...(f.performanceEmFotos ? { fotos: f.fotos } : {}),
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

// ---- Envio dos arquivos (capa e vídeo) -----------------------------------------------------
export type ArquivosVideoParaSubir = {
  capa: File | null;
  media: File | null;
  linkMedia: string;
  artista: string;
  /** Cru, igual ao `tituloVideo` do payload (o vídeo não passa por `stripArtistPrefix`). */
  titulo: string;
};

/** Quem de fato sobe o vídeo direto no Drive (o hook injeta `uploadVideoDireto`); rejeita se falhar. */
export type EnviarVideo = (file: File, nome: string, aoPct: (pct: number) => void) => Promise<string>;

/**
 * Sobe capa e vídeo na ordem de `publicarVideo` (Gestao.tsx ~1250): capa na pasta `video`, depois
 * o vídeo por `uploadVideoDireto`. Arquivo de vídeo vence o link colado. Se a capa falha, o vídeo
 * NÃO é enviado. `videoEnviadoAgora` é a URL do vídeo que subiu agora (`null` se só colou link ou
 * se o envio falhou): a tela chama `descartarVideoEnviado` com ela se a publicação falhar depois.
 * Com dois arquivos a barra é uma só (capa = 1ª metade, vídeo = 2ª) e só anda para a frente.
 */
export async function subirArquivosVideo(
  a: ArquivosVideoParaSubir,
  enviar: Enviador,
  enviarVideo: EnviarVideo,
  aoAndar?: (e: { rotulo: string; pct: number; gravando: boolean }) => void,
): Promise<
  | { capaUrl: string; mediaUrl: string; videoEnviadoAgora: string | null }
  | { erro: string; videoEnviadoAgora?: null }
> {
  const total = (a.capa ? 1 : 0) + (a.media ? 1 : 0);
  let indice = 0;
  let maior = 0;
  const avisar = (rotulo: string, e: { pct: number; gravando: boolean }) => {
    maior = Math.max(maior, e.pct);
    aoAndar?.({ rotulo, pct: maior, gravando: e.gravando });
  };
  let capaUrl = "";
  let mediaUrl = a.linkMedia.trim();
  let videoEnviadoAgora: string | null = null;

  if (a.capa) {
    const i = indice++;
    const r = await enviar(a.capa, "video", `CAPA_VIDEO_${a.artista}_${a.titulo}_${Date.now()}.jpg`, (and) =>
      avisar("Enviando a capa", fatia(i, total, and)),
    );
    if (r.url === null) return { erro: r.erro || ERRO_ENVIO_PADRAO };
    capaUrl = r.url;
  }
  if (a.media) {
    const i = indice++;
    try {
      mediaUrl = await enviarVideo(a.media, `VIDEO_${a.artista}_${a.titulo}_${Date.now()}`, (pct) =>
        avisar("Enviando o vídeo", fatia(i, total, { pct, gravando: false })),
      );
    } catch (e) {
      return { erro: (e instanceof Error && e.message) || ERRO_ENVIO_PADRAO, videoEnviadoAgora: null };
    }
    videoEnviadoAgora = mediaUrl;
  }
  return { capaUrl, mediaUrl, videoEnviadoAgora };
}

// ---- Envio das fotos da performance --------------------------------------------------------
export type FotosParaSubir = {
  /** Na ordem em que vão aparecer na galeria. */
  fotos: File[];
  /** Capa própria; sem ela, o servidor usa a primeira foto. */
  capa: File | null;
  artista: string;
  /** Cru, igual ao `tituloVideo` do payload. */
  titulo: string;
};

/**
 * Sobe a capa (se houver) e as fotos, todas na pasta `video`, na ordem. Barra única e só pra
 * frente, como `subirArquivosVideo`. Se um envio falha, PARA ali e devolve em `enviadasAgora`
 * tudo o que subiu nesta tentativa (capa inclusive) — é lixo no Drive, e quem chama manda
 * descartar, igual ao `videoEnviadoAgora` de hoje.
 */
export async function subirFotosPerformance(
  a: FotosParaSubir,
  enviar: Enviador,
  aoAndar?: (e: { rotulo: string; pct: number; gravando: boolean }) => void,
): Promise<{ capaUrl: string; fotosUrls: string[] } | { erro: string; enviadasAgora: string[] }> {
  const total = (a.capa ? 1 : 0) + a.fotos.length;
  const ts = Date.now();
  let indice = 0;
  let maior = 0;
  const avisar = (rotulo: string, e: { pct: number; gravando: boolean }) => {
    maior = Math.max(maior, e.pct);
    aoAndar?.({ rotulo, pct: maior, gravando: e.gravando });
  };
  const enviadasAgora: string[] = [];
  const fotosUrls: string[] = [];
  let capaUrl = "";

  if (a.capa) {
    const i = indice++;
    const r = await enviar(a.capa, "video", `CAPA_VIDEO_${a.artista}_${a.titulo}_${ts}.jpg`, (and) =>
      avisar("Enviando a capa", fatia(i, total, and)),
    );
    if (r.url === null) return { erro: r.erro || ERRO_ENVIO_PADRAO, enviadasAgora };
    capaUrl = r.url;
    enviadasAgora.push(r.url);
  }
  for (const [n, foto] of a.fotos.entries()) {
    const i = indice++;
    const r = await enviar(foto, "video", `FOTO_PERF_${a.artista}_${a.titulo}_${n + 1}_${ts}.jpg`, (and) =>
      avisar(`Enviando a foto ${n + 1} de ${a.fotos.length}`, fatia(i, total, and)),
    );
    if (r.url === null) return { erro: r.erro || ERRO_ENVIO_PADRAO, enviadasAgora };
    fotosUrls.push(r.url);
    enviadasAgora.push(r.url);
  }
  return { capaUrl, fotosUrls };
}
