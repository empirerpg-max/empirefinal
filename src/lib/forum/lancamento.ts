// Peças puras da página do lançamento no Beta (fase 2+3, Task 16): link → referência, dados da mídia para o
// cabeçalho, "quando" de um comentário e cor/iniciais do nome. Nada aqui chama rede.
import { formatarLikes, tempoRelativo } from "@/lib/forum/lista";
import { parseIdLancamento, type ComentarioTopico, type RefLancamento, type TipoLancamento } from "@/lib/forum/topico";

const TIPO_DA_ABA: Record<string, TipoLancamento> = { musicas: "musica", videos: "video", albuns: "album" };

/** `?tab=&id=` do link → referência do lançamento. Sem aba válida o tipo vem do prefixo do id (`video_…`), senão música. */
export function refDoLink(tab: string | undefined, idBruto: string): RefLancamento {
  const p = parseIdLancamento(idBruto);
  const tipo = (tab && TIPO_DA_ABA[tab]) || p.tipo || "musica";
  return { tipo, id: p.id, origem: p.origem };
}

export type DadosMidia = {
  titulo: string;
  artistas: string;
  artistaPrincipal: string;
  capa: string | null;
  /** Como veio da planilha (BR), só para mostrar. */
  lancamento: string | null;
  faixas: number | null;
  semanasNoChart: number | null;
  /** Nota crua (só vídeo mostra: Likes). */
  nota: string;
  codigoUnico: string | null;
  tipoVideo: string | null;
  /** Link tocável (música/vídeo) ou áudio da 1ª faixa do álbum. */
  link: string | null;
  /** Galeria da "Performance em fotos" (vazia em todo o resto): ocupa o lugar do player. */
  fotos: string[];
  /** Texto da performance (coluna Descrição), em parágrafos. `null` em todo o resto. */
  texto: string | null;
};

/** Mesmos campos que `normalizarItemDoForum` (Forum.tsx) lê da mídia; ausente = `null`/"" (nunca inventa). */
export function dadosDaMidia(m: Record<string, any> | null | undefined, tipo: TipoLancamento): DadosMidia | null {
  if (!m) return null;
  const f = m.fields || {};
  const faixas = Array.isArray(m.tracks) ? m.tracks.length : null;
  return {
    titulo: String(m.title || m.titulo || m.nome_da_musica || m.nome_do_video || "Sem título"),
    artistas: String(m.displayArtists || m.artist || m.artista || m.act_principal || ""),
    artistaPrincipal: String(m.artist || m.artista || m.act_principal || ""),
    capa: m.coverUrl || m.cover || m.capa_url || m.capa_da_musica || m.capa_do_album || m.capa || m.thumb || null,
    lancamento: m.releaseDate || m.data_lancamento || m.data || null,
    faixas: tipo === "album" ? faixas : null,
    semanasNoChart: typeof m.semanasNoChart === "number" && m.semanasNoChart > 0 ? m.semanasNoChart : null,
    nota: String(f.metacritic_medio || f.metacritic || f.likes_medio || f.likes || f.nota || m.metacriticAvg || m.metacritic || m.nota || ""),
    codigoUnico: m.codigoUnico || null,
    tipoVideo: m.category || m.tipo_video || null,
    link: m.audioUrl || m.videoUrl || m.link || m.audio_url || m.drive_url || m.youtube_url || (Array.isArray(m.tracks) && m.tracks[0]?.audioUrl) || null,
    // Só lista de texto vira galeria: qualquer outra coisa (string, número, nulo) é lixo e some.
    fotos: Array.isArray(m.fotos)
      ? m.fotos.map((u: unknown) => (typeof u === "string" ? u.trim() : "")).filter(Boolean)
      : [],
    texto: m.description || m.descricao || null,
  };
}

export const ROTULO_TIPO: Record<TipoLancamento, string> = { musica: "Música", video: "Vídeo", album: "Álbum" };

/** "Álbum · Lançamento: 14/11/2026 · 14 faixas" (partes que não existem somem). */
export function linhaDoTipo(tipo: TipoLancamento, d: Pick<DadosMidia, "lancamento" | "faixas" | "tipoVideo">): string {
  const rotulo = tipo === "video" ? d.tipoVideo || ROTULO_TIPO.video : ROTULO_TIPO[tipo];
  const partes = [rotulo];
  if (d.lancamento) partes.push(`Lançamento: ${d.lancamento}`);
  if (d.faixas) partes.push(`${d.faixas} ${d.faixas === 1 ? "faixa" : "faixas"}`);
  return partes.join(" · ");
}

/** "dd/mm/aaaa hh:mm[:ss]" (planilha) ou ISO → milissegundos; ilegível = null. */
export function msDoComentario(data: string): number | null {
  const s = String(data || "").trim();
  if (!s) return null;
  const br = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ ,T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(s);
  if (br) {
    // Horário de Brasília (UTC-3) como a planilha grava.
    const ms = Date.UTC(+br[3], +br[2] - 1, +br[1], +(br[4] ?? 12) + 3, +(br[5] ?? 0), +(br[6] ?? 0));
    return Number.isFinite(ms) ? ms : null;
  }
  const iso = Date.parse(s);
  return Number.isFinite(iso) ? iso : null;
}

/** "há 5 min"; se a data não dá para ler, mostra o texto como veio. */
export function quandoDoComentario(data: string, agora: number): string {
  const ms = msDoComentario(data);
  if (ms === null) return String(data || "");
  return tempoRelativo(new Date(ms).toISOString(), agora) ?? "";
}

/** Comentário mais recente da lista (pela data; sem data legível, o último que chegou). */
export function ultimoComentario(lista: ComentarioTopico[]): ComentarioTopico | null {
  if (!lista.length) return null;
  let melhor = -1;
  let ms = -Infinity;
  lista.forEach((c, i) => {
    const v = msDoComentario(c.data);
    if (v !== null && v >= ms) {
      ms = v;
      melhor = i;
    }
  });
  return lista[melhor >= 0 ? melhor : lista.length - 1];
}

/** Só comentário da raiz conta no "Comentários · N" do cartão? Hoje o total é a lista inteira (Forum.tsx). */
export const totalDeComentarios = (lista: ComentarioTopico[]): number => lista.length;

/** Texto curto de um comentário para o cartão (sem marcas de negrito/itálico, uma linha). */
export function trechoDoComentario(texto: string, max = 90): string {
  const limpo = String(texto || "").replace(/\*\*|__|\*/g, "").replace(/\s+/g, " ").trim();
  return limpo.length > max ? `${limpo.slice(0, max - 1).trimEnd()}…` : limpo;
}

// Tokens `--nome-cor-N` (styles.css): no escuro são exatamente os 12 hex de sempre; no claro, o mesmo matiz escurecido (AA).
const CORES_NOME = Array.from({ length: 12 }, (_, i) => `var(--nome-cor-${i})`);
/** Cor fixa por nome (mesma ideia do Fórum de hoje). */
export function corDoNome(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h << 5) - h + seed.charCodeAt(i);
    h |= 0;
  }
  return CORES_NOME[Math.abs(h) % CORES_NOME.length];
}

export function iniciaisDe(nome: string): string {
  const limpo = (nome || "?").trim();
  if (!limpo) return "?";
  const partes = limpo.split(/\s+/);
  return ((partes[0]?.[0] || "?") + (partes.length > 1 ? partes[partes.length - 1]?.[0] || "" : "")).toUpperCase();
}

export { formatarLikes };
