// Regras de "Lançar faixa de álbum", copiadas de src/components/EmpirePlay/LancarFaixaAlbumModal.tsx
// (que não pode ser editado). faixaAlbum.test.ts confere que as listas e os campos do POST não
// divergem. Sem React e sem navegador, no mesmo formato de novaMusica.ts.

import { rotuloFoco } from "@/lib/focoMusica";
import { subirArquivos, type Enviador } from "./novaMusica";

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

export const MAX_PARTICIPANTES = 5;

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

/** Os campos do passo 2 ao escolher a faixa: o que ela já tem, ou os padrões do modal de hoje. */
export function valoresDaFaixa(f: FaixaPendente) {
  return {
    tipoSingle: f.tipoSingleAtual || "LEAD SINGLE",
    tipoMusica: f.tipoMusicaAtual || "SOLO",
    participantes: f.participantes.length > 0 ? [...f.participantes] : [""],
  };
}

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

/** O link do campo, quando vai no POST: sem arquivo e diferente do que a faixa já tem (o campo vem preenchido com ele). */
function linkNovo(f: FormularioFaixa): string {
  const link = f.linkAudio.trim();
  return !f.audio && link !== f.faixa?.audioUrl ? link : "";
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
  const audioUrl = urls.audioUrl || linkNovo(f);
  return {
    musicaRowIndex: f.faixa.musicaRowIndex,
    // Quem é a faixa que a tela mostrou: o servidor confere com a linha e recusa (409) sem isto
    // (`linhaCerta.ts`). Vão como vieram da lista, igual ao modal: Código único vazio vai "" e o
    // título responde sozinho.
    titulo: f.faixa.titulo,
    codigoUnico: f.faixa.codigoUnico,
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
    { label: "Capa", valor: f.capa ? "Nova capa" : f.faixa.capaUrl ? "A mesma" : "Nenhuma" },
    { label: "Áudio", valor: f.audio ? "Arquivo novo" : linkNovo(f) ? "Link novo" : f.faixa.audioUrl ? "O mesmo" : "Nenhum" },
    ...(ps.length > 0 ? [{ label: "Participantes", valor: ps.join(", ") }] : []),
  ];
}

/**
 * O envio é o mesmo da Nova música (`subirArquivos`: pastas, nomes, barra única, erro). Aqui só
 * muda o que se pede a ele e o nome do que volta. Sem referência e sem link, voltam apenas as
 * URLs do que foi enviado agora: a capa que a faixa já tem não é reenviada nem repetida, e o
 * link colado é assunto de `montarPayload`. O título vai cru no nome do arquivo, como no modal.
 */
export async function subirArquivosFaixa(
  f: FormularioFaixa,
  enviar: Enviador,
  aoAndar?: (e: { rotulo: string; pct: number; gravando: boolean }) => void,
): Promise<{ capaUrl?: string; audioUrl?: string } | { erro: string }> {
  if (!f.faixa) return { erro: "Escolha a faixa." };
  const r = await subirArquivos(
    {
      capa: f.capa,
      media: f.audio,
      linkMedia: "",
      artista: f.artista,
      nomeMusica: f.faixa.titulo,
      referencia: null,
    },
    enviar,
    aoAndar,
  );
  if ("erro" in r) return r;
  return {
    ...(r.capaUrl ? { capaUrl: r.capaUrl } : {}),
    ...(r.mediaUrl ? { audioUrl: r.mediaUrl } : {}),
  };
}

/**
 * O que a tela diz depois de publicar. A faixa JÁ foi publicada: o que falhou depois (foco, botões
 * do tópico, ressalva do servidor) vira aviso ao lado do sucesso, nunca silêncio nem "erro ao
 * lançar". `null` em `focoSalvo`/`extraSalvo`: aquela gravação não era para acontecer. Sem Código
 * único na resposta, quem chama manda `false` para o que havia a gravar.
 */
export function mensagemPosPublicacao(r: {
  codigoUnico: string;
  aviso?: string;
  focoSalvo: boolean | null;
  extraSalvo: boolean | null;
}): { sucesso: string; aviso: string | null } {
  const avisos = [
    r.focoSalvo === false ? "Música registrada, mas o foco não foi salvo. Defina na edição." : "",
    r.extraSalvo === false ? "Música registrada, mas os botões do tópico não foram salvos. Defina na edição." : "",
    r.aviso ?? "",
  ].filter(Boolean);
  return { sucesso: "Faixa lançada com sucesso!", aviso: avisos.join(" ") || null };
}
