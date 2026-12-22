// Catálogo único (spec 5.2): os álbuns lançados como material antigo ficam junto dos outros, com o ano real de
// lançamento e sem selo de "antigo". Regras puras (sem React), testadas em unico.test.ts.

export type AlbumUnico = {
  id: string;
  titulo: string;
  artista: string;
  ano: number | null;
  capa: string | null;
  origem: "atual" | "antigo";
  /** `/empire-play/album/<id>` (página do lançamento no Beta) ou `/empire-play/album/antigo-<id>` (o Beta leva à tela de álbum antigo de hoje: `destinoRota`). */
  rota: string;
  faixas: number;
  /** Data de lançamento em ms (UTC), para ordenar; `null` quando a data não dá para ler. */
  lancadoMs: number | null;
  genero?: string | null;
  /** Data de lançamento como veio (para mostrar no cartão, como hoje). */
  dataTexto?: string | null;
};

export type AlbumAtualEntrada = {
  id: string;
  titulo: string;
  artista: string;
  capa: string | null;
  /** Data de lançamento como veio (ISO, dd/mm/aaaa ou só o ano). */
  data: string | null;
  faixas: number;
  genero?: string | null;
  /** Id do tópico do Fórum (`telegramTopicId`), quando o item tem. */
  topicoId?: string | null;
};
export type AlbumAntigoEntrada = {
  id: string;
  titulo: string;
  artista: string;
  capa_url?: string | null;
  data?: string | null;
  totalFaixas: number;
  genero?: string | null;
};

/** Ano de 1900 a 2099 num texto de data ("2025-05-10", "10/05/2019", "2016"); senão `null`. */
export function anoDe(data: string | null | undefined): number | null {
  const m = /(?:^|[^0-9])((?:19|20)\d{2})(?:[^0-9]|$)/.exec(String(data ?? ""));
  return m ? Number(m[1]) : null;
}

/** Data em ms (UTC) de "aaaa-mm-dd…", "dd/mm/aaaa" ou "aaaa" (1º de janeiro); senão `null`. */
export function dataMs(data: string | null | undefined): number | null {
  const t = String(data ?? "").trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (m) return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(t);
  if (m) return Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  m = /^((?:19|20)\d{2})$/.exec(t);
  if (m) return Date.UTC(Number(m[1]), 0, 1);
  return null;
}

/**
 * Para onde o toque num álbum leva no Beta: o atual abre a página do lançamento (`/empire-play/album/$id`; voltar leva de
 * volta à tela de onde veio); o antigo segue a tela de álbum antigo (outra API, sem tópico no Fórum).
 */
export function destinoDoAlbum(a: Pick<AlbumUnico, "id" | "origem">): { to: string; params?: Record<string, string>; search?: Record<string, string> } {
  return a.origem === "antigo"
    ? { to: "/empire-play/albuns-antigos/$id", params: { id: a.id.replace(/^antigo-/, "") } }
    : { to: "/empire-play/album/$id", params: { id: a.id } };
}

export function juntarAlbuns(atuais: AlbumAtualEntrada[], antigos: AlbumAntigoEntrada[]): AlbumUnico[] {
  const a: AlbumUnico[] = atuais.map((x) => ({
    id: x.id,
    titulo: x.titulo,
    artista: x.artista,
    ano: anoDe(x.data),
    capa: x.capa || null,
    origem: "atual",
    rota: `/empire-play/album/${encodeURIComponent(x.id)}`,
    faixas: x.faixas,
    lancadoMs: dataMs(x.data),
    genero: x.genero ?? null,
    dataTexto: x.data || null,
  }));
  const b: AlbumUnico[] = antigos.map((x) => ({
    id: `antigo-${x.id}`,
    titulo: x.titulo,
    artista: x.artista,
    ano: anoDe(x.data),
    capa: x.capa_url || null,
    origem: "antigo",
    rota: `/empire-play/album/antigo-${encodeURIComponent(x.id)}`,
    faixas: x.totalFaixas,
    lancadoMs: dataMs(x.data),
    genero: x.genero ?? null,
    dataTexto: x.data || null,
  }));
  return [...a, ...b];
}

/** `recentes` = data de lançamento desc; `ano` = ano real desc (empate pela data). Sem data/ano no fim; estável. */
export function ordenarAlbuns(l: AlbumUnico[], modo: "recentes" | "ano"): AlbumUnico[] {
  const chave = (x: AlbumUnico, usarAno: boolean) => (usarAno ? x.ano : x.lancadoMs);
  const dec = (x: number | null, y: number | null) => (x === null ? (y === null ? 0 : 1) : y === null ? -1 : y - x);
  return l
    .map((x, i) => ({ x, i }))
    .sort((p, q) => {
      const c = dec(chave(p.x, modo === "ano"), chave(q.x, modo === "ano")) || (modo === "ano" ? dec(p.x.lancadoMs, q.x.lancadoMs) : 0);
      return c || p.i - q.i;
    })
    .map((p) => p.x);
}
