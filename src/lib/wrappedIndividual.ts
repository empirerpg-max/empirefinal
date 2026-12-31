// O roteiro do Wrapped de um artista: quais telas ele tem, em que ordem e com
// que cor. Puro, para o teste garantir que ninguém recebe uma tela vazia.
//
// As telas saem das três cenas que o dono escolheu (docs/wrapped/referencias):
// a carta do artista, a lista com as capas diminuindo e o número gigante.
import type { FamiliaAcento } from "@/components/Wrapped/acentos";
import type { MetricaCarta } from "@/components/Wrapped/CartaWrapped";
import { numeroDoPremio, type MedidaWrapped } from "./wrapped";

interface ObraDoAno {
  titulo: string;
  valor: number;
  pos: number | null;
  semanas: number;
  melhor: number;
  capa: string;
  /** Na estreia e na melhor semana: dd/mm. */
  quando?: string;
}

/** Mesmo formato de `backend/src/services/wrapped/individual.ts`, com a foto. */
export interface AnoDoArtista {
  chave: string;
  rotulo: string;
  foto: string | null;
  top: ObraDoAno[];
  maiores: Array<ObraDoAno & { categoria: string; medida: MedidaWrapped }>;
  colocacoes: Array<{
    categoria: string;
    rotulo: string;
    medida: MedidaWrapped;
    pos: number | null;
    valor: number;
    recorte: { rotulo: string; pos: number } | null;
  }>;
  totais: Record<string, number | undefined>;
  hot: { musicas: number; semanas: number; top10: number; numero1: number; melhor: number } | null;
  // A história (backend/src/services/wrapped/historia.ts). Falta no ano gravado antes de 26/12.
  albuns?: ObraDoAno[];
  primeira?: { titulo: string; capa: string; quando: string; posicao: number } | null;
  mes?: { mes: number; valor: number; titulo: string } | null;
  parcerias?: Array<{ nome: string; musicas: number; titulo: string; capa: string; foto?: string | null }>;
  divididas?: number;
  desde?: string | null;
  vizinho?: { rotulo: string; pos: number; valor: number; meu: number; foto?: string | null } | null;
  anos?: Array<{ ano: string; titulo: string; capa: string; valor: number; melhor: number | null }>;
}

export const inicial = (nome: string): string => (nome.match(/[\p{L}\p{N}]/u)?.[0] ?? "").toUpperCase();

/** Com quatro linhas ou mais, a capa sem número também diminui para caber. */
export const listaCheia = (c: { numerada: boolean; linhas: readonly unknown[] }): boolean => c.numerada || c.linhas.length > 3;

export interface LinhaCena {
  titulo: string;
  nota: string;
  capa: string;
}

export type Cena = { id: string; acento: FamiliaAcento } & (
  | { tipo: "carta"; aba: string; metricas: MetricaCarta[] }
  | { tipo: "numero"; titulo: string; numero: string; frase: string }
  | { tipo: "obra"; titulo: string; nome: string; credito: string | null; capa: string; /** Gente em círculo, obra em quadro. */ redonda?: boolean; metricas: MetricaCarta[] }
  | { tipo: "lista"; titulo: string; /** Plataformas não são ranking: sem número. */ numerada: boolean; redonda?: boolean; linhas: LinhaCena[] }
  | { tipo: "resumo"; titulo: string; capa: string; colunas: Array<{ titulo: string; linhas: string[] }>; metricas: MetricaCarta[] }
  | { tipo: "colocacoes"; titulo: string; linhas: Array<{ rotulo: string; pos: number; recorte: string | null }> }
);

/** "TED - Prize" na tela do TED é só "Prize"; a parceria mantém o crédito. */
export function tituloDaObra(completo: string, artista: string): { titulo: string; credito: string | null } {
  const i = completo.indexOf(" - ");
  if (i < 0) return { titulo: completo, credito: null };
  const credito = completo.slice(0, i).trim();
  return {
    titulo: completo.slice(i + 3).trim(),
    credito: credito.toLowerCase() === artista.toLowerCase() ? null : credito,
  };
}

const semanas = (n: number): string => `${n} ${n === 1 ? "semana" : "semanas"}`;
const inteiro = (n: number): string => n.toLocaleString("pt-BR");

const PLATAFORMAS = [
  ["spotify-volume", "no Spotify"],
  ["apple-volume", "no Apple Music"],
  ["digital-volume", "em Digital Sales"],
] as const;

/** As categorias de cada lado, com o nome curto: o título da tela já diz o lado. */
const DO_LADO = [
  ["musica", "Hino"],
  ["artista", "Icon"],
  ["album", "No Repeat"],
  ["video", "Parou Tudo"],
  ["spotify", "Chiclete"],
  ["apple", "Crush"],
  ["streaming-estreia", "Estouro Geral"],
  ["spotify-estreia", "Estouro no Spotify"],
  ["apple-estreia", "Estouro no Apple Music"],
  ["youtube-estreia", "Estouro no YouTube"],
  ["melhor-semana", "Melhor Semana"],
] as const;

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** O jeito que o artista teve de fazer o ano, do mais raro para o mais comum. */
export function statusDoArtista(a: AnoDoArtista): { nome: string; frase: string } | null {
  if (!a.hot || !a.anos) return null;
  const { musicas, semanas: noHot, top10, numero1 } = a.hot;
  const feitas = a.divididas ?? 0;
  const estreia = a.maiores.find((m) => m.categoria === "streaming-estreia");
  if (numero1 >= 3) return { nome: "Topo", frase: `Passei ${numero1} semanas em nº 1 no Hot 100.` };
  if (!a.anos.length) return { nome: "Revelação", frase: "Foi o meu primeiro ano nos charts do Empire." };
  if (musicas >= 20) return { nome: "Catálogo", frase: `Coloquei ${musicas} músicas diferentes no Hot 100.` };
  if (feitas >= 4) return { nome: "Parceria", frase: `Dividi ${feitas} músicas com outros artistas no ano.` };
  if (estreia?.pos && estreia.pos <= 20) return { nome: "Estouro", frase: `Tive a ${estreia.pos}ª maior estreia de single do ano em streaming.` };
  if (noHot >= 60) return { nome: "Maratona", frase: `Somei ${noHot} semanas no Hot 100.` };
  if (a.anos.length >= 5) return { nome: "Raiz", frase: `Estou nos charts do Empire desde ${a.desde ?? a.anos.at(-1)!.ano}.` };
  if (top10) return { nome: "Em alta", frase: `Cheguei ao top 10 do Hot 100 ${top10 === 1 ? "por uma semana" : `em ${top10} semanas`}.` };
  return { nome: "Presença", frase: `Marquei presença no Hot 100 por ${semanas(noHot)}.` };
}

const ACENTOS: readonly FamiliaAcento[] = ["coral", "verde", "ambar", "violeta"];

/** Quantas colocações cabem numa tela de celular sem rolar. */
const COLOCACOES = 6;

export function cenasDoArtista(a: AnoDoArtista, ano = 2026): Cena[] {
  const maior = (id: string) => a.maiores.find((m) => m.categoria === id);
  const lugar = (id: string) => a.colocacoes.find((c) => c.categoria === id);
  const cenas: Cena[] = [];

  const doAno = lugar("artista-do-ano");
  const doAnoInteiro = a.colocacoes.filter((c) => c.pos && !c.categoria.startsWith("lado-"));
  const melhorLugar = [...doAnoInteiro].sort((x, y) => x.pos! - y.pos!)[0];
  cenas.push({
    id: "carta",
    tipo: "carta",
    acento: "violeta",
    aba: doAno?.pos ? `${doAno.pos}º artista do ano` : "Empire",
    // Rótulo curto: no celular de 360 px os dois precisam caber lado a lado.
    metricas: a.hot
      ? [
          { rotulo: a.hot.musicas === 1 ? "Música" : "Músicas", valor: inteiro(a.hot.musicas) },
          { rotulo: "Melhor posição", valor: `nº ${a.hot.melhor}` },
        ]
      : melhorLugar
        ? [{ rotulo: "Melhor colocação", valor: `${melhorLugar.pos}º` }]
        : [],
  });

  if (a.primeira) {
    const t = tituloDaObra(a.primeira.titulo, a.rotulo);
    cenas.push({
      id: "primeira",
      tipo: "obra",
      acento: "ambar",
      titulo: "Comecei o ano com",
      nome: t.titulo,
      credito: t.credito,
      capa: a.primeira.capa,
      metricas: [
        { rotulo: "Semana", valor: a.primeira.quando },
        { rotulo: "No Hot 100", valor: `nº ${a.primeira.posicao}` },
      ],
    });
  }
  const streams = a.totais.SPOTIFY;
  if (streams) {
    const l = lugar("spotify-artista");
    cenas.push({
      id: "streams",
      tipo: "numero",
      acento: "verde",
      titulo: "Meus streams no Spotify",
      numero: numeroDoPremio(streams, "volume"),
      frase: l?.pos ? `Fiquei em ${l.pos}º lugar entre os artistas do Spotify no ano.` : "Somando todas as minhas músicas no ano.",
    });
  }

  const obra = (id: string, titulo: string, acento: FamiliaAcento, o: ObraDoAno, metricas: MetricaCarta[]): void => {
    const t = tituloDaObra(o.titulo, a.rotulo);
    cenas.push({ id, tipo: "obra", acento, titulo, nome: t.titulo, credito: t.credito, capa: o.capa, metricas });
  };
  const lugarGeral = (o: ObraDoAno): MetricaCarta[] => (o.pos ? [{ rotulo: "No geral", valor: `${o.pos}º` }] : []);

  const musica = maior("musica-do-ano");
  if (musica) {
    obra("maior-musica", "Minha maior música", "coral", musica, [
      { rotulo: "Pontos no Hot 100", valor: inteiro(musica.valor) },
      { rotulo: "Semanas", valor: inteiro(musica.semanas) },
      ...lugarGeral(musica),
    ]);
  }
  if (a.top.length > 1) {
    cenas.push({
      id: "top",
      tipo: "lista",
      acento: "ambar",
      titulo: "Minhas maiores músicas",
      numerada: true,
      linhas: a.top.map((o) => {
        const t = tituloDaObra(o.titulo, a.rotulo);
        return { titulo: t.titulo, nota: t.credito ?? `${semanas(o.semanas)}, melhor posição nº\u00a0${o.melhor}`, capa: o.capa };
      }),
    });
  }
  const estreia = maior("streaming-estreia");
  if (estreia) {
    obra("estreia", "Minha maior estreia", "verde", estreia, [
      { rotulo: "Streams", valor: numeroDoPremio(estreia.valor, "estreia") },
      ...(estreia.quando ? [{ rotulo: "Semana", valor: estreia.quando }] : []),
      ...lugarGeral(estreia),
    ]);
  }
  const semana = maior("semana-do-ano");
  if (semana) {
    const lugarDela = semana.pos === 1 ? " Foi a maior semana do ano." : semana.pos ? ` Foi a ${semana.pos}ª maior semana do ano.` : "";
    cenas.push({
      id: "semana",
      tipo: "numero",
      acento: "coral",
      titulo: "Minha melhor semana",
      numero: numeroDoPremio(semana.valor, "semana"),
      frase: `Streams de ${tituloDaObra(semana.titulo, a.rotulo).titulo} na semana de ${semana.quando}, com Spotify e Apple Music somados.${lugarDela}`,
    });
  }
  if (a.mes) {
    const mes = MESES[a.mes.mes - 1]!;
    cenas.push({
      id: "mes",
      tipo: "numero",
      acento: "ambar",
      titulo: "Meu maior mês",
      numero: mes[0]!.toUpperCase() + mes.slice(1),
      frase: `${numeroDoPremio(a.mes.valor, "volume")} de streams no Spotify, com ${tituloDaObra(a.mes.titulo, a.rotulo).titulo} na frente.`,
    });
  }
  const clipe = maior("youtube-volume");
  if (clipe) {
    obra("clipe", "Meu maior clipe", "violeta", clipe, [
      { rotulo: "Views", valor: numeroDoPremio(clipe.valor, "volume") },
      { rotulo: "Semanas", valor: inteiro(clipe.semanas) },
      ...lugarGeral(clipe),
    ]);
  }
  const album = maior("album-volume");
  if (album) {
    obra("album", "Meu maior álbum", "coral", album, [
      { rotulo: "Vendas", valor: numeroDoPremio(album.valor, "volume") },
      { rotulo: "Semanas", valor: inteiro(album.semanas) },
      ...lugarGeral(album),
    ]);
  }
  if (a.albuns && a.albuns.length > 1) {
    cenas.push({
      id: "albuns",
      tipo: "lista",
      acento: "ambar",
      titulo: "Meus maiores álbuns",
      numerada: true,
      linhas: a.albuns.map((o) => ({ titulo: tituloDaObra(o.titulo, a.rotulo).titulo, nota: `${numeroDoPremio(o.valor, "volume")} em vendas`, capa: o.capa })),
    });
  }
  const recordes = PLATAFORMAS.flatMap(([id, onde]) => {
    const o = maior(id);
    return o
      ? [{ titulo: `${numeroDoPremio(o.valor, "volume")} ${onde}`, nota: tituloDaObra(o.titulo, a.rotulo).titulo, capa: o.capa }]
      : [];
  });
  if (recordes.length > 1) {
    cenas.push({ id: "recordes", tipo: "lista", acento: "verde", titulo: "Meus recordes por plataforma", numerada: false, linhas: recordes });
  }
  if (a.hot) {
    const { numero1, top10, melhor } = a.hot;
    cenas.push({
      id: "hot",
      tipo: "numero",
      acento: "ambar",
      titulo: "Minhas semanas no Hot 100",
      numero: inteiro(a.hot.semanas),
      frase: numero1
        ? `${inteiro(top10)} no top 10 e ${inteiro(numero1)} em nº 1, somando todas as minhas músicas.`
        : top10
          ? `${inteiro(top10)} no top 10, somando todas as minhas músicas.`
          : `Minha melhor posição foi nº ${melhor}.`,
    });
  }
  const parcerias = a.parcerias ?? [];
  const musicaCom = (t: string) => tituloDaObra(t, a.rotulo).titulo;
  if (parcerias.length === 1) {
    const [p] = parcerias;
    cenas.push({
      id: "parcerias",
      tipo: "obra",
      acento: "coral",
      titulo: "Minha parceria do ano",
      nome: p!.nome,
      credito: p!.musicas === 1 ? `Em ${musicaCom(p!.titulo)}` : `A maior foi ${musicaCom(p!.titulo)}`,
      capa: p!.foto || p!.capa,
      redonda: true,
      metricas: p!.musicas > 1 ? [{ rotulo: "Músicas", valor: inteiro(p!.musicas) }] : [],
    });
  } else if (parcerias.length) {
    cenas.push({
      id: "parcerias",
      tipo: "lista",
      acento: "coral",
      titulo: "Com quem eu dividi música",
      numerada: false,
      redonda: true,
      linhas: parcerias.map((p) => ({
        titulo: p.nome,
        nota: p.musicas === 1 ? musicaCom(p.titulo) : `${p.musicas} músicas, a maior foi ${musicaCom(p.titulo)}`,
        capa: p.foto || p.capa,
      })),
    });
  }
  if (a.vizinho) {
    const v = a.vizinho;
    const longe = Math.abs(v.valor - v.meu);
    cenas.push({
      id: "vizinho",
      tipo: "obra",
      acento: "verde",
      titulo: "Meu vizinho de chart",
      nome: v.rotulo,
      credito: longe ? `Só ${inteiro(longe)} pontos separam a gente no Artista do Ano` : "Empatamos em pontos no Artista do Ano",
      capa: v.foto ?? "",
      redonda: true,
      metricas: [
        { rotulo: "Meus pontos", valor: inteiro(v.meu) },
        { rotulo: "Do vizinho", valor: inteiro(v.valor) },
      ],
    });
  }
  const status = statusDoArtista(a);
  if (status) cenas.push({ id: "status", tipo: "numero", acento: "violeta", titulo: `Meu status em ${ano}`, numero: status.nome, frase: status.frase });
  if (a.anos?.length) {
    cenas.push({
      id: "anos",
      tipo: "lista",
      acento: "ambar",
      titulo: a.anos.length === 1 ? `Antes de ${ano}` : "Meus outros anos",
      numerada: false,
      linhas: a.anos.map((o) => ({
        titulo: `${o.ano}: ${musicaCom(o.titulo)}`,
        nota: [o.valor > 0 && `${numeroDoPremio(o.valor, "volume")} no Spotify`, o.melhor && `nº\u00a0${o.melhor} no Hot 100`].filter(Boolean).join(", "),
        capa: o.capa,
      })),
    });
  }
  for (const [lado, titulo, acento] of [
    ["a", "Meu Lado A, de janeiro a junho", "coral"],
    ["b", "Meu Lado B, de julho a dezembro", "verde"],
  ] as const) {
    const linhas = DO_LADO.flatMap(([id, rotulo]) => {
      const cat = `lado-${lado}-${id}`;
      const o = maior(cat);
      const c = lugar(cat);
      if (o?.pos) return [{ rotulo, pos: o.pos, recorte: tituloDaObra(o.titulo, a.rotulo).titulo }];
      return c?.pos ? [{ rotulo, pos: c.pos, recorte: c.recorte ? `${c.recorte.pos}º em ${c.recorte.rotulo}` : null }] : [];
    })
      .sort((x, y) => x.pos - y.pos)
      .slice(0, COLOCACOES);
    if (linhas.length) cenas.push({ id: `lado-${lado}`, tipo: "colocacoes", acento, titulo, linhas });
  }
  const colocacoes = [...doAnoInteiro]
    .sort((x, y) => x.pos! - y.pos!)
    .slice(0, COLOCACOES)
    .map((c) => ({ rotulo: c.rotulo, pos: c.pos!, recorte: c.recorte ? `${c.recorte.pos}º em ${c.recorte.rotulo}` : null }));
  if (colocacoes.length) {
    cenas.push({ id: "colocacoes", tipo: "colocacoes", acento: "violeta", titulo: "Minhas colocações", linhas: colocacoes });
  }
  if (a.hot && a.anos) {
    // Sem os parênteses: na coluna estreita o "(feat. …)" quebraria em três linhas.
    const curto = (t: string) => tituloDaObra(t, a.rotulo).titulo.replace(/\s*[([].*$/, "") || tituloDaObra(t, a.rotulo).titulo;
    const colunas = [
      { titulo: a.top.length > 1 ? "Maiores músicas" : "Maior música", linhas: a.top.map((o) => curto(o.titulo)) },
      a.albuns?.length
        ? { titulo: a.albuns.length > 1 ? "Maiores álbuns" : "Maior álbum", linhas: a.albuns.map((o) => curto(o.titulo)) }
        : { titulo: "Parcerias", linhas: parcerias.map((p) => p.nome) },
    ].filter((c) => c.linhas.length);
    cenas.push({
      id: "resumo",
      tipo: "resumo",
      acento: "ambar",
      titulo: "Meu ano em uma tela",
      capa: a.foto || a.top[0]?.capa || "",
      colunas,
      metricas: [
        ...(streams ? [{ rotulo: "Streams no Spotify", valor: numeroDoPremio(streams, "volume") }] : []),
        { rotulo: "Semanas no Hot 100", valor: inteiro(a.hot.semanas) },
        { rotulo: "Melhor posição", valor: `nº ${a.hot.melhor}` },
      ],
    });
  }
  // Telas que faltam podem deixar duas iguais lado a lado: a segunda troca de cor.
  cenas.forEach((c, i) => {
    if (c.acento === cenas[i - 1]?.acento) c.acento = ACENTOS.find((x) => x !== cenas[i - 1]!.acento && x !== cenas[i + 1]?.acento)!;
  });
  return cenas;
}
