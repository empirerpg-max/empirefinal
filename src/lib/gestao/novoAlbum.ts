// Regras do cadastro de álbum (modo Registrar), copiadas de src/components/EmpirePlay/Gestao.tsx
// (que não pode ser editado). novoAlbum.test.ts confere que as constantes não divergem. Módulo
// puro: sem React, sem fetch, sem DOM. Fiel à tela de hoje, inclusive onde ela parece estranha.

import { fatia } from "@/lib/envioComProgresso";
import type { ExtraMaterialEditorValue } from "@/components/EmpirePlay/ExtraMaterial";
import { ERRO_ENVIO_PADRAO, type Enviador } from "./novaMusica";

// Gestao.tsx ~143: os quatro tipos, nesta ordem.
export const TIPOS_ALBUM = ["EP", "Álbum", "Deluxe", "Edição Especial"];

/** Só nestes tipos aparece o campo "Disco" por faixa (numeração reinicia em 1 a cada disco). */
export const TIPOS_ALBUM_MULTIDISCO = ["Deluxe", "Edição Especial"];

/** A tela de hoje começa em "Álbum" (não em "EP"). */
export const TIPO_INICIAL = "Álbum";

/** Gestao.tsx ~690: `useState<number>(3)`. Mínimo 1 e máximo 30 são os limites do campo de quantidade. */
export const FAIXAS_INICIAL = 3;
export const FAIXAS_MIN = 1;
export const FAIXAS_MAX = 30;

/** Cópia fiel de `TrackConfig` (Gestao.tsx ~69), com os mesmos comentários. */
export interface FaixaAlbum {
  num: number;
  // Faixa existente: "Artista - Título" selecionado na busca de charts.
  // Faixa inédita: título digitado pelo jogador.
  titulo: string;
  inedita: boolean;
  tipoSingle?: string;
  tipoMusica?: string;
  participantes?: string[];
  mediaUrl?: string;
  // Arquivo de áudio local escolhido pelo jogador pra essa faixa (upload
  // direto pro Drive) — alternativa ao link colado em mediaUrl. Só existe
  // em memória até o álbum ser enviado (não é serializado/salvo).
  mediaFile?: File | null;
  letra?: string;
  abrirTopico?: boolean;
  // Estado só de UI — texto digitado na busca antes de selecionar a faixa.
  buscaQuery?: string;
  // Disco dentro do álbum (1, 2, 3...) — só relevante pra "Deluxe"/"Edição
  // Especial" (ver TIPOS_ALBUM_MULTIDISCO); ausente = disco 1.
  disco?: number;
  // Foco (país-alvo) — só pedido quando a faixa sai como single na hora
  // (inédita + tópico próprio + tipo ≠ TRACKLIST ALBUM). Só fica no front:
  // é gravado depois, com o Código único devolvido pelo backend.
  foco?: string;
}

export type FormularioAlbum = {
  artista: string;
  titulo: string;
  tipo: string;
  faixas: FaixaAlbum[];
  /** Arquivo da capa escolhido; o link colado (`capaUrl`) tem prioridade sobre ele. */
  capaFile: File | null;
  capaUrl: string;
  encartes: File[];
  /** Interruptor "álbum retroativo". */
  retroativo: boolean;
  dataRetroativa: string;
  /** "Material Antigo" (botão da landing): na aba Álbum liga o retroativo e traz a própria data. */
  materialAntigo: boolean;
  dataAntiga: string;
  /** Material extra (loja, info, arte); gravado depois, com o Código único devolvido. */
  extra: ExtraMaterialEditorValue;
};

/**
 * Material antigo REAPROVEITA o retroativo (Gestao.tsx ~718: o efeito liga `albumRetroativo` e
 * copia a data). Estas duas funções dão o valor que a tela de hoje realmente usa.
 */
export function ehRetroativo(f: Pick<FormularioAlbum, "retroativo" | "materialAntigo">): boolean {
  return f.retroativo || f.materialAntigo;
}

export function dataEfetiva(
  f: Pick<FormularioAlbum, "materialAntigo" | "dataAntiga" | "dataRetroativa">,
): string {
  return f.materialAntigo ? f.dataAntiga : f.dataRetroativa;
}

// Faixa de álbum que vira single já na publicação precisa de foco.
// Álbum retroativo força todas as faixas a pendentes (sem tópico agora).
export function faixaExigeFoco(f: FaixaAlbum, retroativo = false): boolean {
  return (
    !retroativo &&
    f.inedita &&
    !!f.abrirTopico &&
    (f.tipoSingle || "TRACKLIST ALBUM") !== "TRACKLIST ALBUM"
  );
}

/**
 * Recalcula "num" (posição) de cada faixa pra reiniciar em 1 a cada disco, mantendo a ordem em
 * que o jogador organizou a lista. Álbum normal (todo mundo em disco 1) vira 1..N.
 */
export function recalcularOrdemPorDisco(faixas: FaixaAlbum[]): FaixaAlbum[] {
  const contadores = new Map<number, number>();
  return faixas.map((f) => {
    const disco = f.disco && f.disco > 0 ? f.disco : 1;
    const proximo = (contadores.get(disco) || 0) + 1;
    contadores.set(disco, proximo);
    return { ...f, disco, num: proximo };
  });
}

/**
 * Efeito "quantidade → lista de faixas" (Gestao.tsx ~853). PRESERVA o que já foi preenchido
 * (mediaFile, letra, tudo): só renumera. Antes a lista era recriada do zero e mexer na
 * quantidade apagava áudio e letra de TODAS as faixas, sem aviso — bug real já corrigido na
 * tela de hoje. Subindo, as novas nascem inéditas e vazias; descendo, as últimas saem.
 */
export function ajustarQuantidade(faixas: FaixaAlbum[], n: number): FaixaAlbum[] {
  const atualizada: FaixaAlbum[] = [];
  for (let i = 1; i <= n; i++) {
    const existente = faixas[i - 1];
    atualizada.push(existente ? { ...existente, num: i } : { num: i, titulo: "", inedita: true });
  }
  return atualizada;
}

/**
 * Mesma ordem e mesmas mensagens de `handleSubmitAlbum` (Gestao.tsx ~1352). Devolve a PRIMEIRA
 * mensagem de erro, ou null. (O aviso "Substituir ainda não disponível" é do modo Substituir e
 * não entra aqui.) Por faixa, a ordem é título, áudio (só inédita), foco.
 */
export function validarNovoAlbum(f: FormularioAlbum): string | null {
  if (!f.artista.trim()) return "Selecione ou informe o Artista do Álbum.";
  if (!f.titulo.trim()) return "Informe o Título do Álbum.";
  const retro = ehRetroativo(f);
  if (retro && !dataEfetiva(f)) return "Informe a data de lançamento do álbum retroativo.";
  for (const faixa of f.faixas) {
    if (!faixa.titulo.trim()) {
      return faixa.inedita
        ? `Informe o título da Faixa #${faixa.num}.`
        : `Selecione a música existente da Faixa #${faixa.num}.`;
    }
    if (faixa.inedita && !faixa.mediaUrl?.trim() && !faixa.mediaFile) {
      return `Informe o link do áudio (Drive ou YouTube) ou envie um arquivo pra Faixa #${faixa.num}.`;
    }
    if (faixaExigeFoco(faixa, retro) && !faixa.foco) {
      return `Escolha o foco do lançamento da Faixa #${faixa.num}.`;
    }
  }
  return null;
}

export const AVISO_RETROATIVO =
  "O álbum entra nos charts já na semana correspondente a essa data (em vez de estrear na semana 1), e todas as faixas entram como pendentes — você relança cada uma quando quiser.";

/**
 * Itens e aviso da folha de confirmação (a tela de hoje não tem folha de confirmação para
 * álbum; esta é nova e só apresenta o que já vai no payload). O ÚNICO aviso é o do retroativo.
 * Em tipo multidisco o rótulo traz o disco e a posição DENTRO dele (a mesma numeração que vai
 * ao servidor); nos demais, a posição da lista.
 */
export function montarResumo(f: FormularioAlbum): {
  itens: { label: string; valor: string }[];
  aviso?: string;
} {
  const retro = ehRetroativo(f);
  const multidisco = TIPOS_ALBUM_MULTIDISCO.includes(f.tipo);
  const faixas = multidisco ? recalcularOrdemPorDisco(f.faixas) : f.faixas;
  return {
    itens: [
      { label: "Artista do Álbum", valor: f.artista },
      { label: "Título do Álbum", valor: f.titulo },
      { label: "Tipo", valor: f.tipo },
      { label: "Quantidade de faixas", valor: String(f.faixas.length) },
      ...faixas.map((fx) => ({
        label: multidisco ? `Disco ${fx.disco || 1} · Faixa #${fx.num}` : `Faixa #${fx.num}`,
        valor: `${fx.titulo}${fx.inedita ? " (inédita)" : " (existente)"}${
          faixaExigeFoco(fx, retro) ? " (sai como single)" : ""
        }`,
      })),
    ],
    aviso: retro ? AVISO_RETROATIVO : undefined,
  };
}

/**
 * Corpo do POST de `/api/gestao/album` (Gestao.tsx ~1437). A renumeração por disco é aplicada
 * aqui dentro ("num" = posição dentro do disco, como hoje). Título e artista vão CRUS (sem trim).
 * `capaUrl`/`encartesUrls` são os resultados de `subirArquivosAlbum`.
 * `jogadorId` = `telegramUser?.id ? String(id) : ""`; `nomeJogador` encadeia como nas outras abas.
 */
export function montarPayload(
  f: FormularioAlbum,
  jogador: { playerName?: string; nomeTelegram?: string; jogadorId?: string },
  capaUrl = f.capaUrl,
  encartesUrls: string[] = [],
): Record<string, unknown> {
  const retro = ehRetroativo(f);
  return {
    tituloAlbum: f.titulo,
    artistaAlbum: f.artista,
    tipoAlbum: f.tipo,
    capaUrl,
    encartesUrls,
    nomeJogador: jogador.playerName || jogador.nomeTelegram || "Jogador",
    jogadorId: jogador.jogadorId ? String(jogador.jogadorId) : "",
    faixas: recalcularOrdemPorDisco(f.faixas).map((x) => ({
      num: x.num,
      disco: x.disco || 1,
      inedita: x.inedita,
      titulo: x.titulo,
      tipoSingle: x.tipoSingle,
      tipoMusica: x.tipoMusica,
      participantes: (x.participantes || []).filter((p) => p.trim()),
      mediaUrl: x.mediaUrl,
      letra: x.letra,
      abrirTopico: x.abrirTopico,
    })),
    ...(retro ? { dataLancamento: dataEfetiva(f) } : {}),
  };
}

/** As duas frases de sucesso de hoje (Gestao.tsx ~1507), mais o aviso de faixa não gravada. */
export function mensagemSucesso(retroativo: boolean, esperadas: number, gravadas: number): string {
  const faltaram = esperadas - gravadas;
  const avisoFaltaram =
    faltaram > 0
      ? ` ATENÇÃO: ${faltaram} de ${esperadas} faixa(s) inédita(s) não foram gravadas (provável limite da API do Sheets) — confira quais faltaram e tente de novo.`
      : "";
  return (
    (retroativo
      ? "Álbum retroativo publicado! As faixas entraram como pendentes — relance cada uma quando quiser."
      : "Álbum e faixas publicados com sucesso!") + avisoFaltaram
  );
}

// ---- Envio dos arquivos (capa, encartes e áudios) ------------------------------------------
export type ArquivosAlbumParaSubir = {
  capaFile: File | null;
  /** Link colado da capa: tem prioridade — com ele, o arquivo NÃO sobe. */
  capaUrl: string;
  encartes: File[];
  faixas: FaixaAlbum[];
  /** Crus, como no payload. */
  artista: string;
  titulo: string;
  /**
   * Como a faixa se chama na barra de envio, quando não é "Faixa #<num>". O Substituir nos Charts
   * manda "nova faixa #13" num álbum que já tem 12 — o mesmo número que a tela mostra, para a
   * barra não contradizer o rótulo. Padrão: "Faixa #<num>", como no Registrar.
   */
  nomeDaFaixa?: (f: FaixaAlbum) => string;
};

/**
 * Sobe na ordem de `handleSubmitAlbum` (Gestao.tsx ~1374), um arquivo por vez: capa (pasta
 * `musica`, a mesma das capas de música; só se NÃO houver link colado), cada encarte (pasta
 * `album`), e o áudio de cada faixa inédita com arquivo local (pasta `musicaAudio`, nome SEM
 * extensão, como hoje). Sem recorte de imagem: capa de álbum fica fora do editor de recorte
 * por pedido do dono. Se um envio falha, devolve `{ erro }` e NÃO tenta os seguintes.
 * A barra é uma só, dividida em partes iguais entre os arquivos, e só anda para a frente.
 */
export async function subirArquivosAlbum(
  a: ArquivosAlbumParaSubir,
  enviar: Enviador,
  aoAndar?: (e: { rotulo: string; pct: number; gravando: boolean }) => void,
): Promise<{ capaUrl: string; encartesUrls: string[]; faixas: FaixaAlbum[] } | { erro: string }> {
  let capaUrl = a.capaUrl.trim();
  const subirCapa = !capaUrl && !!a.capaFile;
  const audios = a.faixas.filter((f) => f.inedita && f.mediaFile);
  const total = (subirCapa ? 1 : 0) + a.encartes.length + audios.length;
  let indice = 0;
  let maior = 0;
  const avisar = (rotulo: string, e: { pct: number; gravando: boolean }) => {
    maior = Math.max(maior, e.pct);
    aoAndar?.({ rotulo, pct: maior, gravando: e.gravando });
  };

  if (subirCapa && a.capaFile) {
    const i = indice++;
    const r = await enviar(a.capaFile, "musica", `CAPA_ALBUM_${a.artista}_${a.titulo}_${Date.now()}.jpg`, (and) =>
      avisar("Enviando a capa", fatia(i, total, and)),
    );
    if (r.url === null) return { erro: r.erro || ERRO_ENVIO_PADRAO };
    capaUrl = r.url;
  }

  const encartesUrls: string[] = [];
  for (let k = 0; k < a.encartes.length; k++) {
    const i = indice++;
    const r = await enviar(a.encartes[k], "album", `ENCARTE_${k + 1}_${a.artista}_${a.titulo}_${Date.now()}.jpg`, (and) =>
      avisar(`Enviando o encarte ${k + 1} de ${a.encartes.length}`, fatia(i, total, and)),
    );
    if (r.url === null) return { erro: r.erro || ERRO_ENVIO_PADRAO };
    encartesUrls.push(r.url);
  }

  const faixas: FaixaAlbum[] = [];
  for (const f of a.faixas) {
    if (f.inedita && f.mediaFile) {
      const i = indice++;
      const r = await enviar(f.mediaFile, "musicaAudio", `AUDIO_${a.artista}_${f.titulo}_${Date.now()}`, (and) =>
        avisar(`Enviando o áudio da ${a.nomeDaFaixa ? a.nomeDaFaixa(f) : `Faixa #${f.num}`}`, fatia(i, total, and)),
      );
      if (r.url === null) return { erro: r.erro || ERRO_ENVIO_PADRAO };
      faixas.push({ ...f, mediaUrl: r.url });
    } else {
      faixas.push(f);
    }
  }
  return { capaUrl, encartesUrls, faixas };
}

// ---- Foco das faixas (casamento com o Código único devolvido) --------------------------------
export type CodigoFaixaInedita = { num: number; disco?: number; titulo: string; codigoUnico: string };

/**
 * A parte pura de `salvarFocosFaixas` (Gestao.tsx ~112): casa cada faixa enviada com o Código
 * único devolvido pelo backend por `num` + `disco` (ausente = 1) + `titulo`, exatamente como
 * foram enviados. Sem efeito de rede: quem chama grava o foco de cada `casadas` e conta como
 * falha cada uma que não gravar MAIS as `semCodigo` (que hoje também contam como falha).
 */
export function casarFocosFaixas(
  enviadas: { num: number; disco: number; titulo: string; foco: string }[],
  codigos: CodigoFaixaInedita[] | undefined,
): { casadas: { codigoUnico: string; foco: string }[]; semCodigo: number } {
  const casadas: { codigoUnico: string; foco: string }[] = [];
  let semCodigo = 0;
  for (const f of enviadas) {
    const achado = (codigos || []).find(
      (c) => c.num === f.num && (c.disco || 1) === f.disco && c.titulo === f.titulo,
    );
    if (achado) casadas.push({ codigoUnico: achado.codigoUnico, foco: f.foco });
    else semCodigo++;
  }
  return { casadas, semCodigo };
}
