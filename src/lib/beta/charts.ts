import type { ChartRow } from "@/lib/charts";

export type Status = "↑" | "↓" | "=" | "NEW";

export type LinhaChart = {
  pos: number;
  posTexto: string;
  capa?: string;
  titulo: string;
  artista: string;
  valor: string;
  valTotal: string;
  st: Status;
};

export type Etiqueta = {
  tipo: "n1" | "estreia" | "subiu" | "mantem" | "caiu";
  texto: string;
};

/** Mesmas expressões de `ChartsGlobalView` (src/routes/charts.tsx). */
export function camposDaLinha(r: ChartRow, categoriaId: string): LinhaChart {
  const posBruta = r.posicao || r.pos || r.p || "-";
  const n = Number(posBruta);
  const stBruto = r.status || r.st || "=";
  const st: Status = stBruto === "↑" || stBruto === "↓" || stBruto === "NEW" ? stBruto : "=";
  return {
    pos: Number.isFinite(n) ? n : 0,
    posTexto: String(posBruta),
    capa: r.capa || r.c || undefined,
    titulo: String(r.musica || r.titulo || r.album || r.tit || r.t || "—"),
    artista: String(r.artista || r.art || r.a || ""),
    valor: String(r.semana || r.streams || r.pontos || r.vendas || r.val || r.s || "0"),
    valTotal: categoriaId === "hot100" ? "" : String(r.valTotal || r.total || r.geral || ""),
    st,
  };
}

/** Formato "Artista - Título" que `ligarFaixa` espera. */
export function tituloDoChart(l: LinhaChart): string {
  return l.artista ? `${l.artista} - ${l.titulo}` : l.titulo;
}

/**
 * Só para mostrar: Spotify/Apple/YouTube trazem o título como "Artista -
 * Música" e o artista já aparece embaixo, então sai do começo (sem
 * diferenciar maiúsculas). Título que é só o prefixo fica como está.
 * Busca, `tituloDoChart`, link e comparações continuam com o título cru.
 */
export function tituloSemArtista(titulo: string, artista: string): string {
  const a = artista.trim();
  if (!a) return titulo;
  const prefixo = `${a} - `.toLowerCase();
  const resto = titulo.slice(prefixo.length).trim();
  return titulo.toLowerCase().startsWith(prefixo) && resto ? resto : titulo;
}

/** `datas` vem da mais nova para a mais antiga. */
export function semanaAnterior(datas: string[], data: string): string | null {
  const idx = datas.indexOf(data);
  if (idx < 0) return null;
  return datas[idx + 1] ?? null;
}

function normalizar(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

const chave = (l: { titulo: string; artista: string }) => `${normalizar(l.titulo)}|${normalizar(l.artista)}`;

/** Menor posição da mesma faixa (título+artista) na lista anterior. */
export function posicaoAnterior(l: LinhaChart, anteriores: LinhaChart[]): number | null {
  const k = chave(l);
  let melhor: number | null = null;
  for (const a of anteriores) {
    if (a.pos <= 0 || chave(a) !== k) continue;
    if (melhor === null || a.pos < melhor) melhor = a.pos;
  }
  return melhor;
}

export function etiquetaMomento(l: LinhaChart, posAnt: number | null): Etiqueta {
  if (l.pos === 1) return { tipo: "n1", texto: "Nº 1" };
  if (l.st === "NEW") return { tipo: "estreia", texto: "Estreia" };
  if (l.st === "↑") {
    return posAnt !== null && posAnt > l.pos
      ? { tipo: "subiu", texto: `Subiu ${posAnt - l.pos}` }
      : { tipo: "subiu", texto: "Subiu" };
  }
  if (l.st === "↓") {
    return posAnt !== null && posAnt < l.pos
      ? { tipo: "caiu", texto: `Caiu ${l.pos - posAnt}` }
      : { tipo: "caiu", texto: "Caiu" };
  }
  return { tipo: "mantem", texto: "Mantém a posição" };
}

export function filaTocavel<T>(itens: (T | null)[]): T[] {
  return itens.filter((i): i is T => i !== null);
}

/** Fisher–Yates; não muda a entrada. */
export function embaralhar<T>(itens: T[], aleatorio: () => number = Math.random): T[] {
  const a = [...itens];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export type AlbumDoForum = { id: string; titulo: string; artista: string };

/** Lista de `/api/empire-play/albuns` → id/título/artista com os mesmos campos do Fórum. */
export function albunsDoForum(lista: unknown[]): AlbumDoForum[] {
  const out: AlbumDoForum[] = [];
  for (const bruto of lista) {
    if (!bruto || typeof bruto !== "object") continue;
    const item = bruto as Record<string, unknown>;
    const id = item.id || item.title || item.titulo;
    if (!id) continue;
    out.push({
      id: String(id),
      titulo: String(item.title || item.titulo || item.nome_do_album || ""),
      artista: String(item.artist || item.artista || item.act_principal || ""),
    });
  }
  return out;
}

/** Id do álbum do Fórum com o mesmo título+artista (normalizados), ou `null`. */
export function acharAlbumNoForum(
  l: Pick<LinhaChart, "titulo" | "artista">,
  albuns: AlbumDoForum[],
): string | null {
  const k = chave(l);
  return albuns.find((a) => chave(a) === k)?.id ?? null;
}
