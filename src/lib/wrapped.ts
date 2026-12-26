// Cliente do Wrapped Empire: tipos e as quatro chamadas da tela.
import { authHeaders } from "./api";
import type { AnoDoArtista } from "./wrappedIndividual";

export interface PodioWrapped {
  pos: number;
  rotulo: string;
  valor: number;
  /** Mesmo formato do detalhe de `ItemWrapped`: as duas rotas entregam objeto. */
  detalhe: { nota?: string } | null;
  /** Foto de perfil do artista; null quando o cadastro não tem. */
  foto?: string | null;
}

export interface RecorteWrapped {
  recorte: string;
  rotulo: string;
}

/** Como a categoria ordena, e portanto como o número dela se escreve. */
export type MedidaWrapped = "posicao" | "volume" | "presenca" | "estreia" | "semana" | "salto";

export interface CategoriaWrapped {
  id: string;
  rotulo: string;
  explica: string;
  tipo: "musica" | "album" | "artista";
  medida: MedidaWrapped;
  recortes: RecorteWrapped[];
  podio: PodioWrapped[];
}

export interface EdicaoWrapped {
  ano: number;
  /** "liberado" quando está no ar; "pronto" é prévia de admin; "em-breve" é o que o jogador vê. */
  estado: string;
  liberada: boolean;
  previa?: boolean;
  apuradoEm?: string | null;
  categorias: CategoriaWrapped[];
}

export interface ItemWrapped {
  pos: number;
  chave: string;
  rotulo: string;
  valor: number;
  detalhe: { nota?: string } | null;
  /** Foto de perfil do artista; null quando o cadastro não tem. */
  foto?: string | null;
}

export interface ArtistaWrapped {
  chave: string;
  rotulo: string;
  foto: string | null;
}

export interface ArtistasWrapped {
  /** Os artistas do jogador que entraram nos charts do ano. */
  meus: ArtistaWrapped[];
  /** Só a administração recebe: todos, para conferir. */
  todos: ArtistaWrapped[];
}

async function pedir<T>(caminho: string, corpo?: unknown): Promise<T> {
  const res = await fetch(caminho, {
    method: corpo === undefined ? "GET" : "POST",
    headers: {
      ...authHeaders(),
      ...(corpo === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => null)) as
    | (T & { success?: boolean; error?: string })
    | null;
  if (!res.ok || !json || json.success === false) {
    throw new Error(json?.error || `Falha (${res.status}).`);
  }
  return json;
}

export const wrappedApi = {
  artistas: (ano: number) => pedir<ArtistasWrapped>(`/api/wrapped/artistas?ano=${ano}`),
  artista: (ano: number, chave: string) =>
    pedir<{ artista: AnoDoArtista; /** O artista é de quem pediu: só assim dá para compartilhar. */ dono?: boolean; /** O nome dele no cadastro do jogador, que pode ter outra grafia. */ perfil?: string }>(`/api/wrapped/artista?ano=${ano}&chave=${encodeURIComponent(chave)}`),
  edicao: (ano: number) => pedir<EdicaoWrapped>(`/api/wrapped?ano=${ano}`),
  categoria: (ano: number, id: string, recorte: string, limite?: number) =>
    pedir<{ itens: ItemWrapped[]; categoria: { rotulo: string; explica: string } }>(
      `/api/wrapped/categoria?ano=${ano}&id=${encodeURIComponent(id)}&recorte=${encodeURIComponent(recorte)}${
        limite ? `&limite=${limite}` : ""
      }`,
    ),
  apurar: (ano: number) =>
    pedir<{ gravadas: number; lidas: { d1: number; albuns: number }; recortesVazios: string[] }>(
      "/api/wrapped/admin/apurar",
      { ano },
    ),
  liberar: (ano: number, liberar: boolean) =>
    pedir<{ estado: string }>("/api/wrapped/admin/liberar", { ano, liberar }),
};

/** A edição em cartaz. */
export const ANO_DO_WRAPPED = 2026;

/** Quem encontra a aba Wrapped: o admin sempre, o jogador só depois da liberação. */
export const abaWrappedVisivel = (ehAdmin: boolean, liberada: boolean): boolean => ehAdmin || liberada;

let liberadaPedida: Promise<boolean> | null = null;

/** Pergunta uma vez por visita; sem resposta, a aba continua escondida. */
export function wrappedLiberado(ano: number): Promise<boolean> {
  liberadaPedida ??= wrappedApi.edicao(ano).then(
    (e) => e.liberada,
    () => {
      liberadaPedida = null;
      return false;
    },
  );
  return liberadaPedida;
}

/**
 * Número do jeito que a cerimônia fala. Pontos e contagens saem inteiros; só o
 * volume é abreviado, porque é onde moram os bilhões.
 */
export function numeroDoPremio(valor: number, medida: MedidaWrapped): string {
  const n = Math.round(valor);
  if ((medida === "posicao" || medida === "presenca") || n < 1_000_000) return n.toLocaleString("pt-BR");
  if (n < 1_000_000_000) {
    return `${(n / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  }
  return `${(n / 1_000_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} bi`;
}
