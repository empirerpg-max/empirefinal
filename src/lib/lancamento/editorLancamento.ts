// Regras puras do editor de lançamento do Beta (fase 2+3, Task 19). O editor chama as MESMAS rotas, com o MESMO corpo,
// que o `EditModal` de hoje (`PUT /api/editar`, `POST /api/gestao/album-faixas/reordenar`, `/api/gestao/album/substituir`,
// `/api/gestao/faixa-letra`); aqui ficam só as decisões e os corpos, sem rede, para os testes poderem comparar.
// EDIÇÃO CHARTS: o app só escreve A:Q e nunca apaga linha (CLAUDE.md). Nenhum corpo daqui leva coluna, intervalo ou
// "apagar": quem escreve na planilha é o backend, que já respeita isso; `corpoSalvarEdicao` só manda as chaves abaixo.
import { normalizeNome } from "@/lib/api";

export type CategoriaEditor = "musicas" | "videos" | "albuns";

/** Item da lista de `GET /api/editar` (o mesmo `ReleaseItem` do `EditModal`). */
export type ItemParaEditar = {
  id: string;
  rowIndex: number;
  tipo: CategoriaEditor;
  titulo: string;
  artista: string;
  descricao?: string;
  capaUrl?: string;
  fields?: Record<string, string>;
  codigoUnico?: string;
  dataLancamentoRaw?: string;
};

export type FaixaDoAlbum = {
  musicaRowIndex: number;
  titulo: string;
  ordem: number;
  disco?: number;
  audioUrl: string;
  letra?: string;
  letraSincronizada?: string;
  pendente?: boolean;
  codigoUnico?: string;
};

// Mesmas listas do `EditModal` (TIPOS_SINGLE_FAIXA / TIPOS_MUSICA_FAIXA).
export const TIPOS_SINGLE_FAIXA = [
  "TRACKLIST ALBUM",
  "LEAD SINGLE",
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
export const TIPOS_MUSICA_FAIXA = ["SOLO", "PARCERIA", "DUETO", "CONJUNTO"] as const;

export const categoriaDoTipo = (tipo: "musica" | "video" | "album"): CategoriaEditor => (tipo === "musica" ? "musicas" : tipo === "video" ? "videos" : "albuns");

/** Encarte guardado como "url1, url2" na planilha → lista (sem vazios). */
export function encarteDoCampo(campo: string | undefined): string[] {
  return campo ? campo.split(",").map((u) => u.trim()).filter(Boolean) : [];
}

/** Troca a imagem `i` com a vizinha (`-1` = para trás, `1` = para frente); fora do limite devolve a mesma lista. */
export function moverEncarte(lista: readonly string[], i: number, direcao: -1 | 1): string[] {
  const j = i + direcao;
  if (i < 0 || i >= lista.length || j < 0 || j >= lista.length) return [...lista];
  const prox = [...lista];
  [prox[i], prox[j]] = [prox[j], prox[i]];
  return prox;
}

export const removerDoEncarte = (lista: readonly string[], i: number): string[] => lista.filter((_, k) => k !== i);

/** Ordem em sequência (1, 2, 3...) conforme a posição, como o `EditModal` faz depois de mexer. */
export const reindexar = (faixas: readonly FaixaDoAlbum[]): FaixaDoAlbum[] => faixas.map((f, i) => ({ ...f, ordem: i + 1 }));

/** ▲▼: troca com a vizinha e reindexa. `null` = fora do limite (nada a gravar). */
export function moverFaixa(faixas: readonly FaixaDoAlbum[], idx: number, direcao: -1 | 1): FaixaDoAlbum[] | null {
  const alvo = idx + direcao;
  if (idx < 0 || idx >= faixas.length || alvo < 0 || alvo >= faixas.length) return null;
  const prox = [...faixas];
  [prox[idx], prox[alvo]] = [prox[alvo], prox[idx]];
  return reindexar(prox);
}

/** Posição digitada: leva a faixa para lá num pulo só. `null` = valor inválido ou mesma posição. */
export function definirPosicao(faixas: readonly FaixaDoAlbum[], idx: number, digitado: string): FaixaDoAlbum[] | null {
  const posicao = parseInt(digitado, 10);
  if (!posicao || posicao < 1) return null;
  const alvo = Math.min(posicao, faixas.length) - 1;
  if (alvo === idx) return null;
  const prox = [...faixas];
  const [faixa] = prox.splice(idx, 1);
  prox.splice(alvo, 0, faixa);
  return reindexar(prox);
}

/** Corpo do `POST /api/gestao/album-faixas/reordenar`. */
export const corpoReordenar = (topicId: string, faixas: readonly FaixaDoAlbum[]) => ({
  topicId,
  ordens: faixas.map((f) => ({ musicaRowIndex: f.musicaRowIndex, ordem: f.ordem, titulo: f.titulo })),
});

/** Cabeçalho "Disco N" só quando o álbum tem mais de um disco (mesma regra do `EditModal`). */
export function cabecalhoDeDisco(faixas: readonly FaixaDoAlbum[], idx: number): number | null {
  const disco = (f: FaixaDoAlbum) => (f.disco && f.disco > 0 ? f.disco : 1);
  const atual = disco(faixas[idx]);
  const variosDiscos = faixas.some((f) => disco(f) !== atual);
  return variosDiscos && (idx === 0 || atual !== disco(faixas[idx - 1])) ? atual : null;
}

export type EntradaSalvar = {
  categoria: CategoriaEditor;
  item: Pick<ItemParaEditar, "rowIndex" | "titulo" | "capaUrl" | "codigoUnico" | "fields">;
  titulo: string;
  descricao: string;
  artista: string;
  letra: string;
  audioUrl?: string;
  encarte?: string[];
  capaBase64?: string;
  capaMimeType?: string;
};

/** Corpo do `PUT /api/editar` — chave por chave o mesmo do `EditModal` (até a ordem das chaves). */
export function corpoSalvarEdicao(e: EntradaSalvar) {
  return {
    tipo: e.categoria,
    rowIndex: e.item.rowIndex,
    titulo: e.titulo.trim(),
    oldTitulo: e.item.titulo,
    descricao: e.descricao.trim(),
    artista: e.artista,
    oldCapaUrl: e.item.capaUrl,
    // Identidade do que a tela mostrou: o servidor só grava se a linha ainda for desse lançamento (linhaCerta.ts).
    ...(e.item.codigoUnico ? { codigoUnico: e.item.codigoUnico } : {}),
    ...(e.item.fields?.topicId ? { topicId: e.item.fields.topicId } : {}),
    ...(e.encarte ? { encarte: e.encarte } : {}),
    capaBase64: e.capaBase64,
    capaMimeType: e.capaMimeType,
    ...(e.categoria === "musicas" ? { letra: e.letra } : {}),
    ...(e.audioUrl ? { audioUrl: e.audioUrl } : {}),
  };
}

/** Áudio da música: arquivo enviado vence; senão o link novo (só se mudou). */
export function audioParaGravar(categoria: CategoriaEditor, urlDoUpload: string | null, campo: string, urlAtual: string | undefined): string | undefined {
  if (categoria !== "musicas") return undefined;
  if (urlDoUpload) return urlDoUpload;
  const novo = campo.trim();
  return novo && novo !== urlAtual ? novo : undefined;
}

/** Nome do arquivo de áudio de uma faixa nova / encarte (iguais aos do `EditModal`). */
export const nomeAudioFaixaNova = (artista: string, titulo: string, agora: number) => `AUDIO_${artista || "faixa"}_${titulo}_${agora}`;
export const nomeImagemEncarte = (i: number, artista: string, titulo: string, agora: number) => `ENCARTE_${i + 1}_${artista}_${titulo.trim()}_${agora}.jpg`;

export type NovaFaixa = {
  inedita: boolean;
  titulo: string;
  tipoSingle: string;
  tipoMusica: string;
  participantes: string;
  mediaUrl: string;
  letra: string;
};

/** Texto do erro de "Adicionar faixa" antes de enviar, ou `null`. */
export function erroNovaFaixa(f: Pick<NovaFaixa, "inedita" | "titulo" | "mediaUrl">, temArquivo: boolean): string | null {
  if (f.inedita && !f.titulo.trim()) return "Informe o título da nova faixa.";
  if (f.inedita && !f.mediaUrl.trim() && !temArquivo) return "Envie o arquivo de áudio ou informe o link (Drive/YouTube) da nova faixa.";
  if (!f.inedita && !f.titulo.trim()) return "Selecione a música existente pra adicionar.";
  return null;
}

/** Corpo do `POST /api/gestao/album/substituir` para UMA faixa nova (a que o `EditModal` manda). */
export function corpoAdicionarFaixa(topicId: string, numero: number, f: NovaFaixa, mediaUrl: string, artista: string) {
  return {
    albumTopicId: topicId,
    novasFaixas: [
      {
        num: numero,
        inedita: f.inedita,
        titulo: f.titulo,
        tipoSingle: f.tipoSingle,
        tipoMusica: f.tipoMusica,
        participantes: f.tipoMusica !== "SOLO" ? f.participantes.split(",").map((p) => p.trim()).filter(Boolean) : [],
        mediaUrl,
        letra: f.letra.trim(),
        abrirTopico: false,
      },
    ],
    nomeJogador: artista || "Jogador",
  };
}

/** Corpo do `POST /api/gestao/faixa-letra`. */
export const corpoFaixaLetra = (faixa: Pick<FaixaDoAlbum, "musicaRowIndex" | "titulo" | "codigoUnico">, letra: string) => ({
  musicaRowIndex: faixa.musicaRowIndex,
  titulo: faixa.titulo,
  codigoUnico: faixa.codigoUnico,
  letra,
});

/** Sincronizar só com áudio e letra completa (a mesma regra do `EditModal`). */
export const podeSincronizar = (audioUrl: string | undefined, letra: string | undefined): boolean => !!audioUrl && !!letra?.trim();

const semPrefixoDoArtista = (titulo: string) => titulo.replace(/^.+?\s[-–—]\s/, "");

/**
 * Acha, na lista de `GET /api/editar`, o lançamento aberto na página do tópico (⋯ Editar lançamento).
 * Código único (música/álbum) → id do tópico → título (com ou sem "Artista - "). `null` se nada bate ou se o título é ambíguo.
 */
export function acharItemParaEditar(
  lista: readonly ItemParaEditar[],
  alvo: { codigoUnico?: string; topicId?: string; titulo?: string },
): ItemParaEditar | null {
  const cod = (alvo.codigoUnico ?? "").trim();
  if (cod) { const r = lista.find((i) => i.codigoUnico === cod); if (r) return r; }
  const top = (alvo.topicId ?? "").trim();
  if (top) { const r = lista.find((i) => i.fields?.topicId === top); if (r) return r; }
  const t = normalizeNome(semPrefixoDoArtista(alvo.titulo ?? ""));
  if (!t) return null;
  const iguais = lista.filter((i) => normalizeNome(semPrefixoDoArtista(i.titulo)) === t);
  return iguais.length === 1 ? iguais[0] : null;
}
