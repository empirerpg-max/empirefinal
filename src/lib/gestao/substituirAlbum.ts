// Regras do modo "Substituir nos Charts" (troca capa/encarte e/ou acrescenta faixas a um álbum
// já lançado), copiadas de src/components/EmpirePlay/Gestao.tsx (que não pode ser editado):
// `handleSubstituirAlbum` (~1537). Módulo puro: sem React, sem fetch, sem DOM. Fiel à tela de
// hoje, inclusive onde ela parece estranha. Espelho de ./novoAlbum, de onde vêm os tipos e
// regras compartilhados.

import { faixaExigeFoco, type FaixaAlbum } from "./novoAlbum";

export { FAIXAS_MAX, ajustarQuantidade } from "./novoAlbum";

/**
 * Gestao.tsx ~726: `useState<number>(0)` e o campo tem min=0. Na substituição a faixa nova é
 * OPCIONAL (dá para trocar só a capa ou só o encarte), diferente do Registrar, que exige 1.
 * O máximo continua o mesmo do Registrar (FAIXAS_MAX = 30).
 */
export const FAIXAS_SUBST_INICIAL = 0;
export const FAIXAS_SUBST_MIN = 0;

/** Cópia fiel de `MeuAlbum` (Gestao.tsx ~138): o álbum já lançado escolhido para substituir. */
export interface AlbumLancado {
  topicId: string;
  label: string;
  artist: string;
  title: string;
  capaUrl: string;
  encarte?: string[];
  /**
   * Quantas faixas o álbum tem HOJE (tracklist própria, `Albuns!M`), ou `null`/ausente quando não
   * se sabe (álbum antigo, sem tracklist). Nunca 0: "não sei" não pode virar "álbum vazio".
   * Serve só para NOMEAR as faixas novas na tela e nas frases — o `num` que vai ao servidor
   * continua 1, 2, 3… (ver `numeroNovaFaixa`).
   */
  faixas?: number | null;
}

/**
 * O número que a pessoa VÊ numa faixa nova: a primeira faixa nova de um álbum que já tem 12 é a
 * #13, não a #1. É o único jeito de calcular esse número — tela, frases de erro e barra de envio
 * usam este mesmo cálculo, para nunca divergirem entre si. NUNCA vai no POST: o servidor recebe
 * `num` 1, 2, 3… como sempre (é ele quem soma à tracklist que já existe).
 */
export function numeroNovaFaixa(num: number, jaTem: number | null | undefined): number {
  return num + (jaTem ?? 0);
}

/** O rótulo da faixa nova, do mesmo cálculo: "Nova faixa #13". */
export function rotuloNovaFaixa(num: number, jaTem: number | null | undefined): string {
  return `Nova faixa #${numeroNovaFaixa(num, jaTem)}`;
}

export type FormularioSubstituicao = {
  album: AlbumLancado | null;
  /** Faixas NOVAS a acrescentar (pode ser vazia). */
  faixas: FaixaAlbum[];
  /** O link colado tem prioridade sobre o arquivo, como no Registrar. */
  capaUrl: string;
  capaFile: File | null;
  /**
   * As imagens do encarte que o jogador deixou ficar. Começa com `album.encarte ?? []` quando
   * ele escolhe o álbum (Gestao.tsx ~730) e encolhe a cada miniatura removida.
   */
  encarteAtual: string[];
  /** Imagens novas escolhidas agora (ainda não enviadas). */
  encartesFiles: File[];
  /**
   * Se o jogador removeu alguma miniatura. Existe porque `encarteAtual` sozinho não distingue
   * "nunca mexeu" (lista igual à original) de "removeu tudo" (lista vazia) quando o álbum não
   * tinha encarte nenhum: ver `encartesFinais`.
   */
  encarteMexido: boolean;
};

/**
 * Mesmas mensagens e mesma ordem de `handleSubstituirAlbum` (Gestao.tsx ~1542-1565). Devolve a
 * PRIMEIRA mensagem de erro, ou null. Primeiro o álbum; depois, por faixa: título, áudio (só
 * inédita) e foco. ATENÇÃO: aqui o texto é "nova faixa #N" (minúsculo), diferente do Registrar
 * ("Faixa #N"). Não existe retroativo na substituição, então `faixaExigeFoco` roda sem o 2º
 * argumento.
 */
export function validarSubstituicao(f: FormularioSubstituicao): string | null {
  if (!f.album) return "Selecione qual álbum você quer substituir.";
  for (const faixa of f.faixas) {
    // O número da frase é o MESMO que a tela mostra (`numeroNovaFaixa`); `faixa.num` segue o do POST.
    const n = numeroNovaFaixa(faixa.num, f.album.faixas);
    if (!faixa.titulo.trim()) {
      return faixa.inedita
        ? `Informe o título da nova faixa #${n}.`
        : `Selecione a música existente da nova faixa #${n}.`;
    }
    if (faixa.inedita && !faixa.mediaUrl?.trim() && !faixa.mediaFile) {
      return `Informe o link do áudio (Drive ou YouTube) ou envie um arquivo pra nova faixa #${n}.`;
    }
    if (faixaExigeFoco(faixa) && !faixa.foco) {
      return `Escolha o foco do lançamento da nova faixa #${n}.`;
    }
  }
  return null;
}

/**
 * A lista de encartes que vai ao servidor (`novosEncartesUrls`) — e a ÚNICA regra do módulo que
 * o servidor lê de dois jeitos (backend/src/controllers/gestaoController.ts ~3249):
 *
 *  - campo AUSENTE (`undefined`)  → "não mexe no encarte": o que está gravado continua.
 *  - `[]` (array vazio)           → "limpa a coluna do encarte".
 *  - lista com URLs               → grava exatamente esta lista.
 *
 * `undefined` e `[]` significam coisas OPOSTAS e não podem se confundir: trocar um pelo outro
 * num refactor (ex.: "sempre manda a lista", ou `?? []`) apaga o encarte de todo álbum em que o
 * jogador só trocou a capa — sem erro nenhum. Por isso "não mexeu" é decidido por
 * `encarteMexido` + imagens novas, e não por "a lista ficou vazia".
 *
 * `enviadas` = URLs das imagens novas já enviadas (resultado do upload), em ordem.
 * A lista final é o que sobrou das miniaturas + o que foi enviado agora (Gestao.tsx ~1580).
 *
 * DIVERGÊNCIA da tela de hoje, de propósito: hoje o campo vai SEMPRE, mesmo quando o jogador não
 * tocou no encarte — e aí o servidor regrava as mesmas URLs por cima de si mesmas. O resultado
 * gravado é o mesmo; o que muda é uma escrita a menos no Sheets por substituição (quota) e, se um
 * dia a leitura do encarte falhar, deixar de mandar lista vazia por cima do que estava lá.
 */
export function encartesFinais(f: FormularioSubstituicao, enviadas: string[]): string[] | undefined {
  if (!f.encarteMexido && enviadas.length === 0) return undefined;
  return [...f.encarteAtual, ...enviadas];
}

/** Itens e aviso da folha de confirmação, no mesmo formato de `montarResumo` do Registrar. */
export function montarResumoSubstituicao(f: FormularioSubstituicao): {
  itens: { label: string; valor: string }[];
  aviso?: string;
} {
  const novaCapa = !!f.capaUrl.trim() || !!f.capaFile;
  const novas = f.encartesFiles.length;
  const ficam = f.encarteAtual.length;
  return {
    itens: [
      { label: "Álbum", valor: f.album ? f.album.label : "" },
      { label: "Capa", valor: novaCapa ? "Nova capa" : "A mesma" },
      {
        label: "Encarte",
        valor: !f.encarteMexido && novas === 0 ? "O mesmo" : `${ficam + novas} imagem(ns), ${novas} nova(s)`,
      },
      {
        label: "Faixas novas",
        // Sem faixa nova a substituição é legítima (trocar só a capa é o caso mais comum), então
        // isto é informação, não alerta: NÃO vai no `aviso`, que a folha desenha com ícone de
        // perigo (AlertTriangle + text-texto-perigo). Alarme falso ensina a ignorar alarme.
        valor: f.faixas.length === 0 ? "Nenhuma — só a capa e o encarte mudam" : String(f.faixas.length),
      },
      ...f.faixas.map((fx) => ({
        label: `Faixa #${fx.num}`,
        valor: `${fx.titulo}${fx.inedita ? " (inédita)" : " (existente)"}${
          faixaExigeFoco(fx) ? " (sai como single)" : ""
        }`,
      })),
    ],
    // A substituição não tem aviso nenhum: o único da família é o do retroativo, que não existe
    // aqui. O campo fica para a folha não precisar de dois formatos.
    aviso: undefined,
  };
}

/**
 * Corpo do POST de `/api/gestao/album/substituir`, campo a campo como hoje (Gestao.tsx ~1618).
 * `novosEncartesUrls` só entra quando `encartesFinais` não é undefined (ver lá). Aqui NÃO vai
 * `disco`. `capaUrl` é a nova capa já resolvida (link colado ou arquivo enviado; "" = mantém).
 * `encartesUrls` = URLs das imagens novas já enviadas. `jogadorId` e `nomeJogador` como no
 * Registrar (`montarPayload`).
 */
export function montarPayloadSubstituicao(
  f: FormularioSubstituicao,
  jogador: { playerName?: string; nomeTelegram?: string; jogadorId?: string },
  capaUrl: string,
  encartesUrls: string[] = [],
): Record<string, unknown> {
  const encartes = encartesFinais(f, encartesUrls);
  return {
    albumTopicId: f.album?.topicId,
    novaCapaUrl: capaUrl,
    ...(encartes !== undefined ? { novosEncartesUrls: encartes } : {}),
    novasFaixas: f.faixas.map((x) => ({
      num: x.num,
      inedita: x.inedita,
      titulo: x.titulo,
      tipoSingle: x.tipoSingle,
      tipoMusica: x.tipoMusica,
      participantes: (x.participantes || []).filter((p) => p.trim()),
      mediaUrl: x.mediaUrl,
      letra: x.letra,
      abrirTopico: x.abrirTopico,
    })),
    nomeJogador: jogador.playerName || jogador.nomeTelegram || "Jogador",
    jogadorId: jogador.jogadorId ? String(jogador.jogadorId) : "",
  };
}

/** A frase de sucesso de hoje (Gestao.tsx ~1652). */
export function mensagemSucessoSubstituicao(): string {
  return "Álbum atualizado com sucesso!";
}

/**
 * Faixas novas que saem como single e têm foco, no formato que `salvarFocosFaixas` espera
 * (Gestao.tsx ~1645). O disco é SEMPRE 1: a substituição não manda disco ao servidor, que grava
 * tudo no disco 1 — então o casamento com o Código único tem de procurar no disco 1.
 */
export function focosDasNovasFaixas(
  faixas: FaixaAlbum[],
): { num: number; disco: number; titulo: string; foco: string }[] {
  return faixas
    .filter((f) => faixaExigeFoco(f) && f.foco)
    .map((f) => ({ num: f.num, disco: 1, titulo: f.titulo, foco: f.foco || "" }));
}
