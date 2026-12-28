// Os submenus do Wrapped: Geral, Lado A e Lado B, cada um com grupos curtos.
//
// Eram 49 cenas numa lista só, e descer até o fim cansava (pedido do dono, 26/12).
// Toda categoria mora em exatamente um grupo: scripts/wrapped-grupos.test.ts
// quebra se a apuração ganhar uma categoria sem lugar aqui.
import type { FamiliaAcento } from "@/components/Wrapped/acentos";
import type { CategoriaWrapped } from "./wrapped";

export interface GrupoWrapped {
  id: string;
  rotulo: string;
  /** Uma frase: o que este grupo mede. */
  explica: string;
  ids: string[];
}

export interface LadoWrapped {
  id: "geral" | "lado-a" | "lado-b";
  rotulo: string;
  /** O que vai no selo do disco quando o campeão não tem foto. */
  selo: string;
  quando: string;
  explica: string;
  acento: FamiliaAcento;
  grupos: GrupoWrapped[];
}

const doSemestre = (lado: "lado-a" | "lado-b"): GrupoWrapped[] => {
  const ids = (...nomes: string[]) => nomes.map((n) => `${lado}-${n}`);
  return [
    { id: "premios", rotulo: "Grandes prêmios", explica: "Hino, Icon, No Repeat e Parou Tudo: quem foi melhor nos charts, semana a semana.", ids: ids("musica", "artista", "album", "video") },
    { id: "streaming", rotulo: "Streaming", explica: "O que mais tocou no Spotify e no Apple Music, e a maior semana de todas.", ids: ids("spotify", "apple", "melhor-semana") },
    { id: "estouros", rotulo: "Estouros", explica: "Quem já chegou grande: a primeira semana de cada single.", ids: ids("spotify-estreia", "apple-estreia", "youtube-estreia", "streaming-estreia") },
  ];
};

export const LADOS: LadoWrapped[] = [
  {
    id: "geral",
    rotulo: "Geral",
    selo: "E",
    quando: "Janeiro a dezembro",
    explica: "Os prêmios do ano inteiro.",
    acento: "violeta",
    grupos: [
      { id: "premios", rotulo: "Grandes prêmios", explica: "Os maiores do ano: cada semana no chart vale pontos pela posição.", ids: ["musica-do-ano", "artista-do-ano", "album-do-ano", "album-artista", "youtube-video", "artista-revelacao", "parceria-do-ano"] },
      { id: "plataformas", rotulo: "Plataformas", explica: "A mesma conta de pontos, agora dentro de cada plataforma.", ids: ["spotify-musica", "spotify-artista", "apple-musica", "apple-artista", "youtube-artista", "digital-musica", "digital-artista"] },
      { id: "recordes", rotulo: "Mais ouvidos e vendidos", explica: "Aqui a posição não conta: vence quem somou mais streams, views ou vendas.", ids: ["spotify-volume", "apple-volume", "youtube-volume", "digital-volume", "album-volume"] },
      { id: "picos", rotulo: "Estreias e picos", explica: "O que coube em uma semana só: a melhor estreia, o maior pico, o maior salto.", ids: ["semana-do-ano", "cinco-numero-1", "album-semana", "spotify-estreia", "apple-estreia", "youtube-estreia", "streaming-estreia", "maior-salto"] },
      { id: "catalogo", rotulo: "Catálogo", explica: "Quem ocupou mais espaço nos charts, em obras e em semanas.", ids: ["albuns-lancados", "albuns-distintos", "albuns-permanencia", "hot-obras", "hot-permanencia"] },
    ],
  },
  { id: "lado-a", rotulo: "Lado A", selo: "A", quando: "Janeiro a junho", explica: "Só o que aconteceu no primeiro semestre.", acento: "ambar", grupos: doSemestre("lado-a") },
  { id: "lado-b", rotulo: "Lado B", selo: "B", quando: "Julho a dezembro", explica: "Só o que aconteceu no segundo semestre.", acento: "verde", grupos: doSemestre("lado-b") },
];

export interface GrupoMontado extends GrupoWrapped {
  categorias: CategoriaWrapped[];
}

/** Os grupos de um lado com o que a edição trouxe. Sem pódio não aparece: é edição apurada antes de a categoria existir. */
export function montarLado(lado: LadoWrapped, categorias: readonly CategoriaWrapped[]): GrupoMontado[] {
  const por = new Map(categorias.filter((c) => c.podio.length).map((c) => [c.id, c]));
  return lado.grupos
    .map((g) => ({ ...g, categorias: g.ids.flatMap((id) => por.get(id) ?? []) }))
    .filter((g) => g.categorias.length > 0);
}
