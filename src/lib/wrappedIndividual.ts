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
}

export interface LinhaCena {
  titulo: string;
  nota: string;
  capa: string;
}

export type Cena = { id: string; acento: FamiliaAcento } & (
  | { tipo: "carta"; aba: string; metricas: MetricaCarta[] }
  | { tipo: "numero"; titulo: string; numero: string; frase: string }
  | { tipo: "obra"; titulo: string; nome: string; credito: string | null; capa: string; metricas: MetricaCarta[] }
  | { tipo: "lista"; titulo: string; /** Plataformas não são ranking: sem número. */ numerada: boolean; linhas: LinhaCena[] }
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

/** Quantas colocações cabem numa tela de celular sem rolar. */
const COLOCACOES = 6;

export function cenasDoArtista(a: AnoDoArtista): Cena[] {
  const maior = (id: string) => a.maiores.find((m) => m.categoria === id);
  const lugar = (id: string) => a.colocacoes.find((c) => c.categoria === id);
  const cenas: Cena[] = [];

  const doAno = lugar("artista-do-ano");
  const melhorLugar = [...a.colocacoes].filter((c) => c.pos).sort((x, y) => x.pos! - y.pos!)[0];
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
  const colocacoes = a.colocacoes
    .filter((c) => c.pos)
    .sort((x, y) => x.pos! - y.pos!)
    .slice(0, COLOCACOES)
    .map((c) => ({ rotulo: c.rotulo, pos: c.pos!, recorte: c.recorte ? `${c.recorte.pos}º em ${c.recorte.rotulo}` : null }));
  if (colocacoes.length) {
    cenas.push({ id: "colocacoes", tipo: "colocacoes", acento: "violeta", titulo: "Minhas colocações", linhas: colocacoes });
  }
  return cenas;
}
