// Regras do cadastro de álbum e do "Substituir nos Charts", copiadas de
// src/components/EmpirePlay/Gestao.tsx (que não pode ser editado): TrackConfig (69-93),
// faixaExigeFoco (98-110), TIPOS_ALBUM (147-150), recalcularOrdemPorDisco (156-173), efeito
// da quantidade de faixas (845-862), handleSubmitAlbum (1339-1533) e handleSubstituirAlbum
// (1537-1675). novoAlbum.test.ts confere que não divergem.
//
// Única divergência proposital: com o tipo fora de TIPOS_ALBUM_MULTIDISCO o disco de cada faixa
// é ignorado (ver `aoTrocarTipoAlbum` e `montarPayloadAlbum`). A tela de hoje não limpa o disco
// ao sair de Deluxe para EP e manda a posição por disco de um álbum que não tem discos.

// Gestao.tsx:147-150
export const TIPOS_ALBUM = ["EP", "Álbum", "Deluxe", "Edição Especial"];
export const TIPOS_ALBUM_MULTIDISCO = ["Deluxe", "Edição Especial"];

/** Gestao.tsx:69-93 (`TrackConfig`). */
export type FaixaAlbum = {
  num: number;
  /** Existente: "Artista - Título" escolhido na busca. Inédita: título digitado. */
  titulo: string;
  inedita: boolean;
  tipoSingle?: string;
  tipoMusica?: string;
  participantes?: string[];
  mediaUrl?: string;
  /** Áudio local, alternativa ao link. Só em memória até o envio. */
  mediaFile?: File | null;
  letra?: string;
  abrirTopico?: boolean;
  /** Estado só de tela: texto digitado na busca antes de escolher a faixa. */
  buscaQuery?: string;
  /** Disco (1, 2, 3...) — só vale em tipo multidisco; ausente = disco 1. */
  disco?: number;
  /** País-alvo — só pedido quando a faixa sai como single na hora. Fica só na tela. */
  foco?: string;
};

export type FormularioAlbum = {
  artista: string;
  titulo: string;
  tipo: string;
  capaUrl: string;
  encartesUrls: string[];
  retroativo: boolean;
  /** AAAA-MM-DD; só vale com `retroativo`. */
  dataRetroativo: string;
  faixas: FaixaAlbum[];
};

export type AlbumEscolhido = { topicId: string; artist: string; title: string };

export type FormularioSubstituir = {
  album: AlbumEscolhido | null;
  novaCapaUrl: string;
  /** O que sobrou do encarte atual + o que foi enviado agora (Gestao.tsx:1573-1587). */
  novosEncartesUrls: string[];
  /** Só as faixas novas, que entram no álbum escolhido. */
  faixas: FaixaAlbum[];
};

/** Gestao.tsx:98-110 — faixa que vira single na hora precisa de foco; retroativo nunca. */
export function faixaExigeFoco(f: FaixaAlbum, retroativo = false): boolean {
  return (
    !retroativo &&
    f.inedita &&
    !!f.abrirTopico &&
    (f.tipoSingle || "TRACKLIST ALBUM") !== "TRACKLIST ALBUM"
  );
}

/** Gestao.tsx:156-173 — `num` passa a ser a posição dentro do disco (reinicia em 1 a cada disco). */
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
 * Gestao.tsx:845-862 — mexer na quantidade só tira ou acrescenta faixas do FIM. A faixa que
 * fica é espalhada (`{ ...existing, num: i }`), nunca reconstruída campo a campo: foi assim que
 * a tela perdeu áudio e letra sem aviso.
 */
export function ajustarQuantidade(faixas: FaixaAlbum[], quantas: number): FaixaAlbum[] {
  const atualizadas: FaixaAlbum[] = [];
  for (let i = 1; i <= quantas; i++) {
    const existing = faixas[i - 1];
    atualizadas.push(existing ? { ...existing, num: i } : { num: i, titulo: "", inedita: true });
  }
  return atualizadas;
}

/**
 * Ao trocar o tipo do álbum: se o novo tipo não tem discos (EP, Álbum), todas as faixas voltam
 * ao disco 1 e à lista corrida. Se tem, devolve as mesmas faixas (a mesma referência).
 */
export function aoTrocarTipoAlbum(faixas: FaixaAlbum[], novoTipo: string): FaixaAlbum[] {
  if (TIPOS_ALBUM_MULTIDISCO.includes(novoTipo)) return faixas;
  return recalcularOrdemPorDisco(faixas.map((f) => ({ ...f, disco: 1 })));
}

/**
 * Gestao.tsx:3143-3147 — trocar (ou soltar) o álbum escolhido no "Substituir nos Charts" NÃO mexe
 * nas faixas novas: ninguém perde o que já digitou. Só o álbum muda; o encarte atual acompanha o
 * álbum novo na tela (`useSubstituirAlbum`), pois vem da lista de álbuns, não do formulário.
 */
export function aoTrocarAlbum(f: FormularioSubstituir, album: AlbumEscolhido | null): FormularioSubstituir {
  return { ...f, album };
}

function validarFaixas(faixas: FaixaAlbum[], retroativo: boolean, rotulo: "Faixa" | "nova faixa", jaTem: number | null = null): string | null {
  for (const f0 of faixas) {
    // O número que a frase diz é o mesmo que a tela mostra (`numeroNovaFaixa`); `faixa.num` fica o do POST.
    const faixa = { ...f0, num: rotulo === "nova faixa" ? numeroNovaFaixa(f0.num, jaTem) : f0.num };
    if (!faixa.titulo.trim()) {
      return faixa.inedita
        ? `Informe o título da ${rotulo} #${faixa.num}.`
        : `Selecione a música existente da ${rotulo} #${faixa.num}.`;
    }
    if (faixa.inedita && !faixa.mediaUrl?.trim() && !faixa.mediaFile) {
      return `Informe o link do áudio (Drive ou YouTube) ou envie um arquivo pra ${rotulo} #${faixa.num}.`;
    }
    if (faixaExigeFoco(faixa, retroativo) && !faixa.foco) {
      return `Escolha o foco do lançamento da ${rotulo} #${faixa.num}.`;
    }
  }
  return null;
}

/** Gestao.tsx:1344-1380 — mesma ordem, mesmas frases. */
export function validarNovoAlbum(f: FormularioAlbum): string | null {
  if (!f.artista.trim()) return "Selecione ou informe o Artista do Álbum.";
  if (!f.titulo.trim()) return "Informe o Título do Álbum.";
  if (f.retroativo && !f.dataRetroativo) return "Informe a data de lançamento do álbum retroativo.";
  return validarFaixas(f.faixas, f.retroativo, "Faixa");
}

/** Gestao.tsx:1537-1560 — frases com "nova faixa". Sem faixa nova é válido (só troca capa/encarte). */
export function validarSubstituir(f: FormularioSubstituir, jaTem: number | null = null): string | null {
  if (!f.album) return "Selecione qual álbum você quer substituir.";
  return validarFaixas(f.faixas, false, "nova faixa", jaTem);
}

function participantesPreenchidos(f: FaixaAlbum): string[] {
  return (f.participantes || []).filter((p) => p.trim());
}

/**
 * Gestao.tsx:1434-1463. As faixas já devem trazer `mediaUrl` (o áudio local sobe antes).
 * Tipo sem discos: o disco de cada faixa é ignorado (ver o topo do arquivo).
 */
export function montarPayloadAlbum(
  f: FormularioAlbum,
  jogador: { nome: string; id: string },
): Record<string, unknown> {
  const faixas = aoTrocarTipoAlbum(f.faixas, f.tipo);
  return {
    tituloAlbum: f.titulo,
    artistaAlbum: f.artista,
    tipoAlbum: f.tipo,
    capaUrl: f.capaUrl,
    encartesUrls: f.encartesUrls,
    nomeJogador: jogador.nome || "Jogador",
    jogadorId: jogador.id,
    faixas: recalcularOrdemPorDisco(faixas).map((x) => ({
      num: x.num,
      disco: x.disco || 1,
      inedita: x.inedita,
      titulo: x.titulo,
      tipoSingle: x.tipoSingle,
      tipoMusica: x.tipoMusica,
      participantes: participantesPreenchidos(x),
      mediaUrl: x.mediaUrl,
      letra: x.letra,
      abrirTopico: x.abrirTopico,
    })),
    ...(f.retroativo ? { dataLancamento: f.dataRetroativo } : {}),
  };
}

/**
 * Rótulo da faixa nova na tela: soma as faixas que o álbum já tem ("Nova faixa #13" num álbum de 12).
 * `jaTem` null = não se sabe quantas são: fica o rótulo de hoje ("#1"), nunca um número inventado.
 * É SÓ rótulo: o `num` que vai no POST continua sendo o índice entre as faixas novas (1, 2, 3…).
 */
export function rotuloNovaFaixa(num: number, jaTem: number | null): string {
  return `Nova faixa #${numeroNovaFaixa(num, jaTem)}`;
}

/** O número do rótulo (e das frases de erro e de envio): o ÚNICO jeito de calculá-lo. Nunca vai no POST. */
export function numeroNovaFaixa(num: number, jaTem: number | null): number {
  return num + (jaTem ?? 0);
}

/** "12 faixas hoje" — ou `null` (a tela omite a linha) quando a contagem é desconhecida. 0 é um zero de verdade. */
export function linhaFaixasHoje(jaTem: number | null): string | null {
  if (jaTem === null) return null;
  return `${jaTem} ${jaTem === 1 ? "faixa" : "faixas"} hoje`;
}

/** Gestao.tsx:1600-1640 — sem disco e sem reordenar: o backend grava sempre no disco 1. */
export function montarPayloadSubstituir(
  f: FormularioSubstituir,
  jogador: { nome: string; id: string },
): Record<string, unknown> {
  return {
    albumTopicId: f.album?.topicId,
    novaCapaUrl: f.novaCapaUrl,
    novosEncartesUrls: f.novosEncartesUrls,
    novasFaixas: f.faixas.map((x) => ({
      num: x.num,
      inedita: x.inedita,
      titulo: x.titulo,
      tipoSingle: x.tipoSingle,
      tipoMusica: x.tipoMusica,
      participantes: participantesPreenchidos(x),
      mediaUrl: x.mediaUrl,
      letra: x.letra,
      abrirTopico: x.abrirTopico,
    })),
    nomeJogador: jogador.nome || "Jogador",
    jogadorId: jogador.id,
  };
}
