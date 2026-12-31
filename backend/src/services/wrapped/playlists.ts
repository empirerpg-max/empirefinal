/**
 * As playlists do Wrapped, para a aba Wrapped do Catálogo.
 *
 * Duas regras mandam aqui:
 *
 * 1. **Playlist só existe depois que o dono libera.** Enquanto
 *    `wrapped_edicao.estado` não for `liberado`, nada aparece no índice e
 *    `montarPlaylist` devolve `null` — a edição pode ser reapurada quantas vezes
 *    for preciso sem vazar resultado antes da cerimônia.
 * 2. **Só categoria de obra que toca.** Artista não é faixa, e álbum não tem
 *    áudio no catálogo: as playlists saem das categorias de música e vídeo.
 */
import { consultar } from "../chartsD1/repo";
import type { D1DatabaseLike } from "../catalogoDbService";
import { CATEGORIAS, rotuloDoRecorte, type Categoria } from "./categorias";
import { lerCategoria, lerEdicao, type LinhaGravada } from "./edicao";

/** Artista não é faixa; álbum não tem áudio no catálogo. */
export function ehCategoriaTocavel(cat: Categoria): boolean {
  return cat.tipo === "musica";
}

export const CATEGORIAS_TOCAVEIS: readonly Categoria[] = CATEGORIAS.filter(ehCategoriaTocavel);

export interface AlvoWrapped {
  ano: number;
  categoria: string;
  recorte: string;
}

export interface FaixaWrapped {
  pos: number;
  /** Título como está no chart ("TED - Prize of the Year"), para ligar ao catálogo. */
  titulo: string;
  valor: string;
}

export interface CategoriaWrappedPlaylist extends AlvoWrapped {
  titulo: string;
  subtitulo: string;
  faixas: FaixaWrapped[];
}

/**
 * O número do jeito que a faixa mostra. Pontos e contagens saem inteiros; só o
 * volume é abreviado, porque é onde moram os bilhões.
 */
export function valorDaFaixa(valor: number, medida: Categoria["medida"]): string {
  const n = Math.round(valor);
  if (medida === "salto") return `${n} ${n === 1 ? "posição" : "posições"}`;
  if (medida !== "volume" && medida !== "estreia" && medida !== "semana") return `${n.toLocaleString("pt-BR")} pts`;
  if (n < 1_000_000) return n.toLocaleString("pt-BR");
  if (n < 1_000_000_000) {
    return `${(n / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  }
  return `${(n / 1_000_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} bi`;
}

const subtitulo = (ano: number, recorte: string): string =>
  recorte === "geral" ? `Wrapped ${ano}` : `Wrapped ${ano} · ${rotuloDoRecorte(recorte)}`;

function montar(cat: Categoria, alvo: AlvoWrapped, linhas: readonly LinhaGravada[]): CategoriaWrappedPlaylist {
  return {
    ...alvo,
    titulo: cat.rotulo,
    subtitulo: subtitulo(alvo.ano, alvo.recorte),
    faixas: linhas.map((l) => ({ pos: l.pos, titulo: l.rotulo, valor: valorDaFaixa(l.valor, cat.medida) })),
  };
}

/** `true` só quando o dono já liberou a edição daquele ano. */
export async function edicaoLiberada(db: D1DatabaseLike | undefined, ano: number): Promise<boolean> {
  if (!db) return false;
  const e = await lerEdicao(db, ano);
  return e?.estado === "liberado";
}

/**
 * As playlists do índice: **uma por categoria tocável, só do recorte geral**, com
 * a faixa de cima (é o que o cartão mostra). Vazio enquanto a edição não estiver
 * liberada.
 *
 * Por que só o geral: cada categoria tem até dez recortes (geral, três sexos,
 * seis gêneros), e o título do cartão é o nome da categoria — nove categorias
 * tocáveis dariam noventa cartões, quase todos repetindo "Música do Ano" na mesma
 * prateleira. Os recortes continuam existindo e tocáveis: quem abre a categoria
 * na aba Wrapped escolhe o recorte e toca a partir dali.
 */
export async function carregarIndiceWrapped(
  db: D1DatabaseLike | undefined,
  ano: number,
): Promise<CategoriaWrappedPlaylist[]> {
  if (!(await edicaoLiberada(db, ano)) || !db) return [];
  const linhas = await consultar<LinhaGravada>(
    db,
    `SELECT categoria, recorte, pos, tipo, chave, rotulo, valor, detalhe
       FROM wrapped_resultado
      WHERE ano = ? AND pos = 1 AND recorte = 'geral'
      ORDER BY categoria`,
    ano,
  );
  const saida: CategoriaWrappedPlaylist[] = [];
  // A ordem do catálogo manda: é a mesma da aba Wrapped.
  for (const cat of CATEGORIAS_TOCAVEIS) {
    for (const l of linhas.filter((x) => x.categoria === cat.id)) {
      saida.push(montar(cat, { ano, categoria: cat.id, recorte: l.recorte }, [l]));
    }
  }
  return saida;
}

/** As faixas de uma playlist. `null` quando a edição não está liberada ou a categoria não toca. */
export async function carregarFaixasWrapped(
  db: D1DatabaseLike | undefined,
  alvo: AlvoWrapped,
): Promise<CategoriaWrappedPlaylist | null> {
  const cat = CATEGORIAS_TOCAVEIS.find((c) => c.id === alvo.categoria);
  if (!cat) return null;
  if (!(await edicaoLiberada(db, alvo.ano)) || !db) return null;
  const linhas = await lerCategoria(db, alvo.ano, alvo.categoria, alvo.recorte, 100);
  return linhas.length ? montar(cat, alvo, linhas) : null;
}
