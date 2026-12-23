// Cliente do Wrapped Empire: tipos e as quatro chamadas da tela.
import { authHeaders } from "./api";

export interface PodioWrapped {
  pos: number;
  rotulo: string;
  valor: number;
  detalhe: string | null;
}

export interface RecorteWrapped {
  recorte: string;
  rotulo: string;
}

export interface CategoriaWrapped {
  id: string;
  rotulo: string;
  explica: string;
  tipo: "musica" | "album" | "artista";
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

/**
 * Número do jeito que a cerimônia fala: sem fração (unidade de álbum tem, mas
 * ninguém anuncia "2.185.374 vírgula 139") e abreviado quando é grande.
 */
export function numeroDoPremio(valor: number, tipo: "pontos" | "volume"): string {
  const n = Math.round(valor);
  if (tipo === "pontos" || n < 1_000_000) return n.toLocaleString("pt-BR");
  if (n < 1_000_000_000) return `${(n / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  return `${(n / 1_000_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} bi`;
}

/** O Hot 100 dá pontos; todo o resto dá volume (streams, vendas, views). */
export const medidaDaCategoria = (id: string): "pontos" | "volume" =>
  id === "musica-do-ano" ||
  id === "artista-do-ano" ||
  id === "albuns-distintos" ||
  id === "albuns-permanencia" ||
  id === "hot-obras" ||
  id === "hot-permanencia"
    ? "pontos"
    : "volume";
