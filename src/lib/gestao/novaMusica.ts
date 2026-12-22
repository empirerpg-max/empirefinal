// Regras do cadastro de música, copiadas de src/components/EmpirePlay/Gestao.tsx
// (que não pode ser editado). novaMusica.test.ts confere que não divergem.
//
// UMA divergência proposital, decidida pelo dono em 15/12: a normalização de `acharDuplicata`
// troca pontuação por espaço em vez de apagá-la (ver o comentário lá embaixo). Só faz o aviso
// de duplicata aparecer mais; nada passa a barrar o jogador. A tela de hoje fica como está.

import { rotuloFoco } from "@/lib/focoMusica";
import { fatia, type Andamento } from "@/lib/envioComProgresso";

export type ExistingTrack = {
  id: string;
  title: string;
  artist: string;
  capaUrl?: string;
  audioUrl?: string;
};

export const OPCOES_CHART = [
  {
    key: "a",
    value: "a) Registrar essa música em chart",
    title: "Lançamento Novo",
    desc: "Essa música NUNCA foi publicada antes — é a primeira vez que ela entra nos charts.",
  },
  {
    key: "b",
    value: "b) Substituir música no chart",
    title: "Substituir Existente",
    desc: "A música JÁ EXISTE no seu catálogo — isso troca o material dela (áudio, capa, letra), sem duplicar.",
  },
  {
    key: "c",
    value: "c) Os comentários desse tópico devem valer para uma música já lançada",
    title: "Vincular Comentários",
    desc: "Esse tópico é sobre uma música que já existe (ex: lyric video) — só os comentários passam a valer pra ela.",
  },
];

export const TIPOS_SINGLE = [
  "LEAD SINGLE",
  "PRÉ-ALBUM",
  "AVULSO",
  "PÓS-ALBUM",
  "PÓS-ALBUM REMIX",
  "SOUNDTRACK",
  "PROMOCIONAL",
  "TRACKLIST ALBUM",
  "REMIX",
  "PRÉ-ALBUM REMIX",
  "LEAD SINGLE REMIX",
  "INTERLUDE",
];

export const TIPOS_MUSICA = ["SOLO", "PARCERIA", "DUETO", "CONJUNTO"];

export function stripArtistPrefix(nome: string, artista: string): string {
  const trimmedNome = nome.trim();
  const trimmedArtista = artista.trim();
  if (!trimmedArtista) return trimmedNome;
  const prefix = `${trimmedArtista} - `;
  if (trimmedNome.toLowerCase().startsWith(prefix.toLowerCase())) {
    return trimmedNome.slice(prefix.length).trim();
  }
  return trimmedNome;
}

function normalizar(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    // Pontuação vira ESPAÇO, não vazio (decisão do dono, 15/12). Apagando-a, "Anti-Hero"
    // virava "antihero" e nunca casava com "Anti Hero" do catálogo — o aviso não aparecia
    // no caso que ele existe para pegar. O aviso é informativo: nada aqui barra ninguém.
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function acharDuplicata(
  opcaoChart: string,
  titulo: string,
  artista: string,
  catalogo: ExistingTrack[],
): ExistingTrack | null {
  if (opcaoChart !== OPCOES_CHART[0].value) return null;
  const tituloNorm = normalizar(titulo);
  if (tituloNorm.length < 3) return null;
  const artistaNorm = artista.trim().toLowerCase();
  return (
    catalogo.find((s) => {
      if (!artistaNorm || s.artist?.toLowerCase() !== artistaNorm) return false;
      const existenteNorm = s.title ? normalizar(s.title) : "";
      if (!existenteNorm) return false;
      return (
        existenteNorm === tituloNorm ||
        existenteNorm.includes(tituloNorm) ||
        tituloNorm.includes(existenteNorm)
      );
    }) || null
  );
}

export type FormularioMusica = {
  artista: string;
  titulo: string;
  tipoSingle: string;
  tipoMusica: string;
  opcaoChart: string;
  foco: string;
  referencia: ExistingTrack | null;
  participantes: string[];
  letra: string;
  dataAntiga: string;
  capaUrl: string;
  mediaUrl: string;
};

export function exigeFoco(opcaoChart: string): boolean {
  return opcaoChart === OPCOES_CHART[0].value;
}

export function validarNovaMusica(f: FormularioMusica): string | null {
  if (!f.artista.trim()) return "Selecione ou informe o Artista Responsável.";
  if (!f.titulo.trim()) return "Informe o Título da Música.";
  if (!exigeFoco(f.opcaoChart) && !f.referencia) {
    return "Selecione qual música existente essa opção se refere.";
  }
  if (exigeFoco(f.opcaoChart) && !f.foco) return "Escolha o foco do lançamento.";
  return null;
}

function participantesLimpos(f: FormularioMusica): string[] {
  return f.participantes.map((p) => p.trim()).filter((p) => p.length > 0);
}

export function montarResumo(f: FormularioMusica): { label: string; valor: string }[] {
  const opcao = OPCOES_CHART.find((o) => o.value === f.opcaoChart);
  const ps = participantesLimpos(f);
  return [
    { label: "Artista Responsável", valor: f.artista },
    { label: "Título", valor: `${f.artista} - ${stripArtistPrefix(f.titulo, f.artista)}` },
    { label: "Tipo de Single", valor: f.tipoSingle },
    { label: "Tipo de Música", valor: f.tipoMusica },
    { label: "Objetivo no Chart", valor: opcao?.title || f.opcaoChart },
    ...(exigeFoco(f.opcaoChart) ? [{ label: "Foco do lançamento", valor: rotuloFoco(f.foco) }] : []),
    ...(f.referencia
      ? [{ label: "Música Referenciada", valor: `${f.referencia.artist} - ${f.referencia.title}` }]
      : []),
    ...(ps.length > 0 ? [{ label: "Participantes", valor: ps.join(", ") }] : []),
  ];
}

export function montarPayload(
  f: FormularioMusica,
  jogador: { nome: string; id: string },
): Record<string, unknown> {
  const nomeLimpo = stripArtistPrefix(f.titulo, f.artista);
  return {
    opcaoChart: f.opcaoChart,
    tituloMusica: `${f.artista} - ${nomeLimpo}`,
    nomeMusica: nomeLimpo,
    artistaPrincipal: f.artista,
    participantes: participantesLimpos(f),
    tipoSingle: f.tipoSingle,
    tipoMusica: f.tipoMusica,
    capaUrl: f.capaUrl,
    mediaUrl: f.mediaUrl,
    letra: f.letra.trim(),
    nomeJogador: jogador.nome,
    jogadorId: jogador.id,
    musicaReferencia: f.referencia ? `${f.referencia.artist} - ${f.referencia.title}` : "",
    ...(f.dataAntiga ? { dataLancamento: f.dataAntiga } : {}),
  };
}

// ---- Envio dos arquivos (capa e áudio) -----------------------------------------------------
export type ArquivosParaSubir = {
  capa: File | null;
  media: File | null;
  linkMedia: string;
  artista: string;
  /** Já limpo por `stripArtistPrefix`. */
  nomeMusica: string;
  referencia: ExistingTrack | null;
};

/** Quem de fato manda o arquivo (o hook injeta `enviarParaDrive`); aqui só a orquestração. */
export type Enviador = (
  file: File,
  pasta: string,
  nome: string,
  aoAndar: (a: Andamento) => void,
) => Promise<{ url: string | null; erro: string | null }>;

export const ERRO_ENVIO_PADRAO =
  "Não foi possível enviar o arquivo pro Drive (tentativas esgotadas). Tente novamente — se o arquivo for grande, uma conexão mais estável pode ajudar.";

/**
 * Sobe capa e áudio na ordem da tela de hoje (`publicarMusica`, Gestao.tsx ~1064): a capa nova
 * vai pra pasta `musica`, o áudio novo pra `musicaAudio`. Sem arquivo novo, a capa fica a da
 * referência e o áudio é o link colado (ou o da referência). Com arquivo de áudio novo, ele
 * vence o link. Se um envio falha, devolve `{ erro }` e NÃO tenta o seguinte.
 * Com dois arquivos a barra é uma só (capa = 1ª metade, áudio = 2ª) e só anda para a frente.
 */
export async function subirArquivos(
  a: ArquivosParaSubir,
  enviar: Enviador,
  aoAndar?: (e: { rotulo: string; pct: number; gravando: boolean }) => void,
): Promise<{ capaUrl: string; mediaUrl: string } | { erro: string }> {
  const total = (a.capa ? 1 : 0) + (a.media ? 1 : 0);
  let indice = 0;
  let capaUrl = a.referencia?.capaUrl || "";
  let mediaUrl = a.linkMedia.trim() || a.referencia?.audioUrl || "";

  if (a.capa) {
    const i = indice++;
    const r = await enviar(a.capa, "musica", `CAPA_${a.artista}_${a.nomeMusica}_${Date.now()}.jpg`, (and) =>
      aoAndar?.({ rotulo: "Enviando a capa", ...fatia(i, total, and) }),
    );
    if (r.url === null) return { erro: r.erro || ERRO_ENVIO_PADRAO };
    capaUrl = r.url;
  }
  if (a.media) {
    const i = indice++;
    const r = await enviar(a.media, "musicaAudio", `AUDIO_${a.artista}_${a.nomeMusica}_${Date.now()}`, (and) =>
      aoAndar?.({ rotulo: "Enviando o áudio", ...fatia(i, total, and) }),
    );
    if (r.url === null) return { erro: r.erro || ERRO_ENVIO_PADRAO };
    mediaUrl = r.url;
  }
  return { capaUrl, mediaUrl };
}
