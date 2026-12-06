// Cruza a linha de um chart com o catálogo de músicas pelo título, do mesmo jeito que o servidor faz para o
// painel Ao vivo: reaproveita `normalizarTitulo` e `buscarNoCatalogo` de backend/src/services/chartsD1/artistas.ts
// (sem mudar o original; o arquivo só importa tipos, então entra no pacote da tela sem arrastar nada).
import {
  buscarNoCatalogo,
  normalizarTitulo,
  type MusicaCatalogo,
} from "../../../backend/src/services/chartsD1/artistas";

/** Item de `/api/empire-play/musicas` (só o que o cruzamento lê). */
export interface ItemCatalogo {
  title?: string;
  artist?: string;
  audioUrl?: string | null;
  [campo: string]: unknown;
}

export interface IndiceCatalogo<T extends ItemCatalogo = ItemCatalogo> {
  mapa: Map<string, MusicaCatalogo>;
  itens: T[];
}

/**
 * Índice igual ao `indexarCatalogo` do servidor: duas chaves por música ("Artista - Título" e só "Título"),
 * a faixa de single vence a de álbum quando as chaves batem. `codigoUnico` guarda aqui o índice do item.
 */
export function indexarCatalogoDoApp<T extends ItemCatalogo>(itens: T[]): IndiceCatalogo<T> {
  const mapa = new Map<string, MusicaCatalogo>();
  itens.forEach((it, i) => {
    const titulo = String(it.title ?? "").trim();
    const artista = String(it.artist ?? "").trim();
    if (!titulo) return;
    for (const chave of [normalizarTitulo(`${artista} - ${titulo}`), normalizarTitulo(titulo)]) {
      if (!chave || mapa.has(chave)) continue;
      mapa.set(chave, { chave, codigoUnico: String(i), artistas: artista ? [artista] : [], capa: "", genero: "", ehFaixaDeAlbum: false });
    }
  });
  return { mapa, itens };
}

/** Item do catálogo da linha do chart (`tit` costuma vir "Artista - Título"; `art` só entra como segunda chance). */
export function acharNoCatalogo<T extends ItemCatalogo>(catalogo: IndiceCatalogo<T>, tit: string, art = ""): T | null {
  const m = buscarNoCatalogo(tit, catalogo.mapa) ?? (art ? buscarNoCatalogo(`${art} - ${tit}`, catalogo.mapa) : undefined);
  return m ? (catalogo.itens[Number(m.codigoUnico)] ?? null) : null;
}
