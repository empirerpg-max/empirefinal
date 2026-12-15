// Regras do cadastro de música, copiadas de src/components/EmpirePlay/Gestao.tsx
// (que não pode ser editado). novaMusica.test.ts confere que não divergem.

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
    .replace(/[^a-z0-9 ]/g, "")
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
