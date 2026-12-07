// Cruza a linha de um chart com o catálogo de músicas pelo título, do mesmo jeito que o servidor faz para o
// painel Ao vivo: reaproveita `normalizarTitulo` e `buscarNoCatalogo` de backend/src/services/chartsD1/artistas.ts
// (sem mudar o original; o arquivo só importa tipos, então entra no pacote da tela sem arrastar nada).
import {
  buscarNoCatalogo,
  chaveMusica,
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
  /** Título exato (só caixa, acento e espaço; mantém parênteses): distingue "X" de "X (Live …)". */
  exato: Map<string, number>;
  itens: T[];
}

/** Título com parênteses que não são só "feat." — ao vivo, remix, versão… (não é a faixa oficial do chart). */
const ehVersao = (titulo: string) => /\((?!\s*(feat|ft)\b)[^)]*\)/i.test(titulo);

/**
 * Índice igual ao `indexarCatalogo` do servidor: duas chaves por música ("Artista - Título" e só "Título"),
 * a faixa de single vence a de álbum quando as chaves batem. `codigoUnico` guarda aqui o índice do item.
 * Regra do dono: versões (ao vivo, remix) podem dividir o código único com a oficial, mas o chart é da oficial —
 * por isso, quando a chave sem parênteses colide, a versão sem parênteses vence, e o título exato é tentado antes.
 */
export function indexarCatalogoDoApp<T extends ItemCatalogo>(itens: T[]): IndiceCatalogo<T> {
  const mapa = new Map<string, MusicaCatalogo>();
  const exato = new Map<string, number>();
  itens.forEach((it, i) => {
    const titulo = String(it.title ?? "").trim();
    const artista = String(it.artist ?? "").trim();
    if (!titulo) return;
    for (const chave of [chaveMusica(`${artista} - ${titulo}`), chaveMusica(titulo)]) {
      if (chave && !exato.has(chave)) exato.set(chave, i);
    }
    for (const chave of [normalizarTitulo(`${artista} - ${titulo}`), normalizarTitulo(titulo)]) {
      if (!chave) continue;
      const atual = mapa.get(chave);
      if (atual && !(ehVersao(String(itens[Number(atual.codigoUnico)]?.title ?? "")) && !ehVersao(titulo))) continue;
      mapa.set(chave, { chave, codigoUnico: String(i), artistas: artista ? [artista] : [], capa: "", genero: "", ehFaixaDeAlbum: false });
    }
  });
  return { mapa, exato, itens };
}

/** Item do catálogo da linha do chart (`tit` costuma vir "Artista - Título"; `art` só entra como segunda chance). */
export function acharNoCatalogo<T extends ItemCatalogo>(catalogo: IndiceCatalogo<T>, tit: string, art = ""): T | null {
  const partes = tit.split(" - ");
  const exatos = [tit, partes.length > 1 ? partes.slice(1).join(" - ") : "", art ? `${art} - ${tit}` : ""];
  for (const t of exatos) {
    const i = t ? catalogo.exato.get(chaveMusica(t)) : undefined;
    if (i !== undefined) return catalogo.itens[i] ?? null;
  }
  const m = buscarNoCatalogo(tit, catalogo.mapa) ?? (art ? buscarNoCatalogo(`${art} - ${tit}`, catalogo.mapa) : undefined);
  return m ? (catalogo.itens[Number(m.codigoUnico)] ?? null) : null;
}
