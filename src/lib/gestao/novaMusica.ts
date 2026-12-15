// Regras do cadastro de música, copiadas de src/components/EmpirePlay/Gestao.tsx
// (que não pode ser editado). novaMusica.test.ts confere que não divergem.
//
// UMA divergência proposital, decidida pelo dono em 15/12: a normalização de `acharDuplicata`
// troca pontuação por espaço em vez de apagá-la (ver o comentário lá embaixo). Só faz o aviso
// de duplicata aparecer mais; nada passa a barrar o jogador. A tela de hoje fica como está.

import { rotuloFoco } from "@/lib/focoMusica";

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
