// Regras de "Lançar faixa de álbum", copiadas de src/components/EmpirePlay/LancarFaixaAlbumModal.tsx
// (que não pode ser editado). faixaAlbum.test.ts confere que as listas e os campos do POST não
// divergem. Sem React e sem navegador, no mesmo formato de novaMusica.ts.

import { fatia } from "@/lib/envioComProgresso";
import { rotuloFoco } from "@/lib/focoMusica";
import { ERRO_ENVIO_PADRAO, type Enviador } from "./novaMusica";

// Os tipos de música são os mesmos 4, na mesma ordem, da Nova música: reexportar em vez de
// copiar evita que as duas listas se separem sem ninguém ver.
export { TIPOS_MUSICA as TIPOS_MUSICA_FAIXA } from "./novaMusica";

// Lista própria, NÃO é a TIPOS_SINGLE da Nova música: os valores são os mesmos, mas aqui
// TRACKLIST ALBUM vem em primeiro (faixa de álbum), como no modal de hoje.
export const TIPOS_SINGLE_FAIXA: readonly string[] = [
  "TRACKLIST ALBUM",
  "LEAD SINGLE",
  "PRÉ-ALBUM",
  "AVULSO",
  "PÓS-ALBUM",
  "PÓS-ALBUM REMIX",
  "SOUNDTRACK",
  "PROMOCIONAL",
  "REMIX",
  "PRÉ-ALBUM REMIX",
  "LEAD SINGLE REMIX",
  "INTERLUDE",
];

const MAX_PARTICIPANTES = 5;

export type FaixaPendente = {
  musicaRowIndex: number;
  titulo: string;
  album: string;
  tipoSingleAtual: string;
  tipoMusicaAtual: string;
  audioUrl: string;
  capaUrl: string;
  letra: string;
  participantes: string[];
  codigoUnico: string;
};

export type FormularioFaixa = {
  artista: string;
  faixa: FaixaPendente | null;
  tipoSingle: string;
  tipoMusica: string;
  participantes: string[];
  letra: string;
  foco: string;
  focoTravado: string | null;
  capa: File | null;
  audio: File | null;
  linkAudio: string;
};

function semAcento(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function filtrarFaixas(faixas: readonly FaixaPendente[], busca: string): FaixaPendente[] {
  const q = semAcento(busca.trim());
  return faixas.filter((f) => semAcento(f.titulo).includes(q) || semAcento(f.album).includes(q));
}

/** Faixa que sai como single precisa de foco, a não ser que já tenha um salvo. */
export function exigeFoco(tipoSingle: string, focoTravado: string | null): boolean {
  return tipoSingle !== "TRACKLIST ALBUM" && !focoTravado;
}

export function validarFaixaAlbum(f: FormularioFaixa): string | null {
  if (!f.faixa) return "Escolha a faixa.";
  if (exigeFoco(f.tipoSingle, f.focoTravado) && !f.foco) return "Escolha o foco do lançamento.";
  return null;
}

/** SOLO não manda ninguém, mesmo que os campos tenham sido preenchidos antes da troca. */
function participantesDoPost(f: FormularioFaixa): string[] {
  if (f.tipoMusica === "SOLO") return [];
  return f.participantes.filter((p) => p.trim()).slice(0, MAX_PARTICIPANTES);
}

/**
 * O corpo do POST de `/api/gestao/faixa/publicar`. `capaUrl` e `audioUrl` só entram quando há
 * valor novo: o backend mantém o que estava quando o campo não vem, e `""` apagaria.
 * `urls` são as dos arquivos enviados; sem arquivo de áudio, vale o link, se for outro.
 * A faixa é identificada por `musicaRowIndex` (dois álbuns podem ter títulos iguais).
 */
export function montarPayload(
  f: FormularioFaixa,
  nomeJogador: string,
  jogadorId: string,
  urls: { capaUrl?: string; audioUrl?: string },
): Record<string, unknown> {
  if (!f.faixa) throw new Error("Escolha a faixa.");
  const link = f.linkAudio.trim();
  const linkNovo = !f.audio && link !== f.faixa.audioUrl ? link : "";
  const audioUrl = urls.audioUrl || linkNovo;
  return {
    musicaRowIndex: f.faixa.musicaRowIndex,
    nomeJogador,
    jogadorId,
    tipoSingle: f.tipoSingle,
    tipoMusica: f.tipoMusica,
    participantes: participantesDoPost(f),
    letra: f.letra,
    ...(urls.capaUrl ? { capaUrl: urls.capaUrl } : {}),
    ...(audioUrl ? { audioUrl } : {}),
  };
}

export function montarResumo(f: FormularioFaixa): { label: string; valor: string }[] {
  if (!f.faixa) throw new Error("Escolha a faixa.");
  const foco = f.tipoSingle === "TRACKLIST ALBUM" ? "" : f.focoTravado || f.foco;
  const ps = participantesDoPost(f);
  return [
    { label: "Faixa", valor: f.faixa.titulo },
    { label: "Álbum", valor: f.faixa.album },
    { label: "Artista", valor: f.artista },
    { label: "Tipo de Single", valor: f.tipoSingle },
    { label: "Tipo de Música", valor: f.tipoMusica },
    ...(foco ? [{ label: "Foco do lançamento", valor: rotuloFoco(foco) }] : []),
    ...(ps.length > 0 ? [{ label: "Participantes", valor: ps.join(", ") }] : []),
  ];
}

/**
 * Sobe capa (pasta `musica`) e áudio (`musicaAudio`) com os nomes da tela de hoje. Devolve só as
 * URLs do que foi enviado; o link colado é assunto de `montarPayload`. Se um envio falha,
 * devolve `{ erro }` e NÃO tenta o seguinte. Com dois arquivos a barra é uma só.
 */
export async function subirArquivosFaixa(
  f: FormularioFaixa,
  enviar: Enviador,
  aoAndar?: (e: { rotulo: string; pct: number; gravando: boolean }) => void,
): Promise<{ capaUrl?: string; audioUrl?: string } | { erro: string }> {
  if (!f.faixa) return { erro: "Escolha a faixa." };
  const total = (f.capa ? 1 : 0) + (f.audio ? 1 : 0);
  let indice = 0;
  const urls: { capaUrl?: string; audioUrl?: string } = {};

  if (f.capa) {
    const i = indice++;
    const r = await enviar(
      f.capa,
      "musica",
      `CAPA_${f.artista}_${f.faixa.titulo}_${Date.now()}.jpg`,
      (and) => aoAndar?.({ rotulo: "Enviando a capa", ...fatia(i, total, and) }),
    );
    if (r.url === null) return { erro: r.erro || ERRO_ENVIO_PADRAO };
    urls.capaUrl = r.url;
  }
  if (f.audio) {
    const i = indice++;
    const r = await enviar(
      f.audio,
      "musicaAudio",
      `AUDIO_${f.artista}_${f.faixa.titulo}_${Date.now()}`,
      (and) => aoAndar?.({ rotulo: "Enviando o áudio", ...fatia(i, total, and) }),
    );
    if (r.url === null) return { erro: r.erro || ERRO_ENVIO_PADRAO };
    urls.audioUrl = r.url;
  }
  return urls;
}
