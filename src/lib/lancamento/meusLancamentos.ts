// Regras puras da tela "Meus lançamentos" do Beta (fase 2+3, Task 18). As leituras e rotas são as do `EditModal`
// (`/api/editar`, `/api/gestao/faixas-pendentes`, `/api/gestao/faixa/publicar`); aqui só as decisões sem rede.
import { normalizeNome } from "@/lib/api";

export type CategoriaEdicao = "musicas" | "videos" | "albuns";
export type AbaMeusLancamentos = CategoriaEdicao | "presave";

export const ABAS_MEUS_LANCAMENTOS: { id: AbaMeusLancamentos; rotulo: string; inv?: string }[] = [
  { id: "musicas", rotulo: "Músicas" },
  { id: "videos", rotulo: "Vídeos" },
  { id: "albuns", rotulo: "Álbuns" },
  { id: "presave", rotulo: "Pre-save", inv: "ED-lista-4" },
];

/** Tipos de single ao publicar uma faixa pendente (a mesma lista do `EditModal`). */
export const TIPOS_SINGLE_PUBLICAR = [
  "LEAD SINGLE",
  "TRACKLIST ALBUM",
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
] as const;
export const TIPO_SINGLE_PADRAO = "LEAD SINGLE";

export type ItemEdicao = { id: string; titulo: string; artista: string; rowIndex: number; capaUrl?: string };

/** Busca por título: sem diferenciar maiúscula (como o `EditModal`). */
export function filtrarPorTitulo<T extends { titulo: string }>(itens: readonly T[], busca: string): T[] {
  const q = busca.trim().toLowerCase();
  return q ? itens.filter((i) => i.titulo.toLowerCase().includes(q)) : [...itens];
}

/** "Lançamentos Encontrados (N)" ou, com busca, "(N de M)". */
export function rotuloEncontrados(filtrados: number, total: number, busca: string): string {
  return `Lançamentos Encontrados (${filtrados}${busca.trim() ? ` de ${total}` : ""})`;
}

export type PerfilJogador = { artistName?: string; associatedArtists?: string[] } | null | undefined;

/** Artistas que o jogador pode editar: os vinculados a ele (sem repetir, sem vazio). Admin escolhe qualquer um (campo livre). */
export function artistasDoJogador(perfil: PerfilJogador): string[] {
  const vistos = new Set<string>();
  const lista: string[] = [];
  for (const a of [perfil?.artistName, ...(perfil?.associatedArtists ?? [])]) {
    const nome = (a ?? "").trim();
    const chave = normalizeNome(nome);
    if (!nome || vistos.has(chave)) continue;
    vistos.add(chave);
    lista.push(nome);
  }
  return lista;
}

export type AlbumAntigoLista = { id: string; artista: string; titulo: string; capa_url?: string; totalFaixas?: number };

/** Material antigo (álbuns legados) do artista escolhido; nome comparado sem acento nem maiúscula. */
export function albunsAntigosDoArtista<T extends { artista: string }>(todos: readonly T[], artista: string): T[] {
  const chave = normalizeNome(artista);
  return chave ? todos.filter((a) => normalizeNome(a.artista) === chave) : [];
}

export type FaixaPendente = {
  musicaRowIndex: number;
  titulo: string;
  album: string;
  tipoSingleAtual?: string;
  audioUrl?: string;
  capaUrl?: string;
  codigoUnico?: string;
};

/** Faixa que sai como single (tipo ≠ TRACKLIST ALBUM) precisa de foco, a não ser que ele já esteja travado. */
export function exigeFoco(tipoSingle: string, focoTravado: string | null): boolean {
  return tipoSingle !== "TRACKLIST ALBUM" && !focoTravado;
}

/** Texto do erro de validação ao publicar, ou `null` se pode enviar. */
export function erroAoPublicar(tipoSingle: string, foco: string, focoTravado: string | null): string | null {
  return exigeFoco(tipoSingle, focoTravado) && !foco ? "Escolha o foco do lançamento." : null;
}

/** Corpo do `POST /api/gestao/faixa/publicar` (o mesmo que o `EditModal` manda). */
export function corpoPublicar(faixa: Pick<FaixaPendente, "musicaRowIndex" | "titulo" | "codigoUnico">, nomeJogador: string, tipoSingle: string) {
  return { musicaRowIndex: faixa.musicaRowIndex, titulo: faixa.titulo, codigoUnico: faixa.codigoUnico, nomeJogador: nomeJogador || "Jogador", tipoSingle: tipoSingle || TIPO_SINGLE_PADRAO };
}
