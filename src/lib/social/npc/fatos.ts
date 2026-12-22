// Fatos reais para os comentários de NPC compararem o artista do post com rivais e amigos (spec de 22/12).
// Puro: a semana dos charts e os seguidores vêm prontos de quem chama.
import { chaveNome, creditosDoTitulo } from "../seguidoresCharts";
import { AMIZADES, RIVALIDADES, type Par } from "./rivalidades";

export interface LinhaDoChart {
  chart: string;
  pos: number;
  titulo: string;
  artistas: string[];
}

export interface LinhaDoChartNaSemana extends LinhaDoChart {
  data: string; // AAAA-MM-DD
}

const MAX_FATOS = 3;
// Um fato de chart por comparação: vale o primeiro em que os dois aparecem.
const ORDEM_DOS_CHARTS = [
  "SPOTIFY",
  "BILLBOARD HOT 100",
  "APPLE MUSIC",
  "YOUTUBE",
  "DIGITAL SALES",
];

function doMapa(pares: Par[], chave: string): string[] {
  return [...pares]
    .sort((x, y) => y.peso - x.peso)
    .flatMap((p) => (chaveNome(p.a) === chave ? [p.b] : chaveNome(p.b) === chave ? [p.a] : []));
}

/** Rivais e amigos do artista no mapa do jogo, os mais fortes primeiro. */
export function vizinhosDe(artista: string): { rivais: string[]; amigos: string[] } {
  const chave = chaveNome(artista);
  return { rivais: doMapa(RIVALIDADES, chave), amigos: doMapa(AMIZADES, chave) };
}

const umaCasa = (n: number) => (Math.floor(n * 10) / 10).toLocaleString("pt-BR");

function porExtenso(n: number): string {
  if (n >= 1_000_000) return `${umaCasa(n / 1_000_000)} ${n < 2_000_000 ? "milhão" : "milhões"}`;
  return n >= 1000 ? `${Math.floor(n / 1000)} mil` : String(n);
}

/** No máximo 3 frases curtas, primeiro as de chart e depois as de seguidores. Nunca inventa número. */
export function fatosDeComparacao(a: {
  artista: string;
  rivais: string[];
  amigos: string[];
  semana: LinhaDoChart[];
  seguidores: Record<string, number>;
}): string[] {
  const posicoes = new Map<string, number>(); // "chart|artista" -> melhor posição
  for (const l of a.semana) {
    const { principais, feats } = creditosDoTitulo(l.titulo, l.artistas);
    for (const nome of [...principais, ...feats]) {
      const k = `${l.chart}|${chaveNome(nome)}`;
      posicoes.set(k, Math.min(l.pos, posicoes.get(k) ?? l.pos));
    }
  }
  const seguidores = new Map<string, number>();
  for (const [nome, n] of Object.entries(a.seguidores))
    seguidores.set(chaveNome(nome), Math.max(n, seguidores.get(chaveNome(nome)) ?? 0));

  const eu = chaveNome(a.artista);
  const dosCharts: string[] = [];
  const dosSeguidores: string[] = [];
  for (const outro of [...a.rivais, ...a.amigos]) {
    const ele = chaveNome(outro);
    const chart = ORDEM_DOS_CHARTS.find(
      (c) => posicoes.has(`${c}|${eu}`) && posicoes.has(`${c}|${ele}`),
    );
    if (chart) {
      const minha = posicoes.get(`${chart}|${eu}`)!;
      const dele = posicoes.get(`${chart}|${ele}`)!;
      // Posição é única no chart: igual quer dizer a mesma música.
      dosCharts.push(
        minha === dele
          ? `${chart} desta semana: ${a.artista} e ${outro} juntos em #${minha}.`
          : `${chart} desta semana: ${a.artista} em #${minha} e ${outro} em #${dele}.`,
      );
    }
    const meus = seguidores.get(eu) ?? 0;
    const dele = seguidores.get(ele) ?? 0;
    if (meus > 0 && dele > 0)
      dosSeguidores.push(
        `No Instagram: ${a.artista} tem ${porExtenso(meus)} seguidores e ${outro}, ${porExtenso(dele)}.`,
      );
  }
  return [...dosCharts, ...dosSeguidores].slice(0, MAX_FATOS);
}

const nomeDaMusica = (titulo: string) => {
  const t = titulo.replace(/ [–—] /g, " - ");
  const i = t.indexOf(" - ");
  return (i < 0 ? t : t.slice(i + 3)).trim();
};
const diaMes = (data: string) => `${data.slice(8, 10)}/${data.slice(5, 7)}`;

/**
 * Até 2 fatos de chart do PRÓPRIO artista nas últimas semanas (posição e movimento desta semana, pico recente,
 * saída do chart ou semanas sem entrar). Munição para o fã comemorar e o hater cobrar com número real.
 * \`datas\` vem da mais nova para a mais velha. Nunca inventa: sem semanas lidas, sem fatos.
 */
export function fatosDoArtista(a: { artista: string; historico: LinhaDoChartNaSemana[]; datas: string[] }): string[] {
  if (!a.datas.length) return [];
  const eu = chaveNome(a.artista);
  // "chart|data" -> melhor posição do artista naquela semana
  const melhor = new Map<string, { pos: number; musica: string }>();
  const daMusica = new Map<string, number>(); // "chart|data|música" -> posição (movimento e pico são da MESMA música)
  for (const l of a.historico) {
    const { principais, feats } = creditosDoTitulo(l.titulo, l.artistas);
    if (![...principais, ...feats].some((n) => chaveNome(n) === eu)) continue;
    const k = `${l.chart}|${l.data}`;
    const musica = nomeDaMusica(l.titulo);
    daMusica.set(`${k}|${musica}`, l.pos);
    if (!melhor.has(k) || l.pos < melhor.get(k)!.pos) melhor.set(k, { pos: l.pos, musica });
  }
  const chart = ORDEM_DOS_CHARTS.find((c) => a.datas.some((d) => melhor.has(`${c}|${d}`)));
  const semanas = a.datas.length;
  if (!chart) return [`Nas últimas ${semanas} semanas, ${a.artista} não entrou em nenhum chart.`];
  const [estaSemana, passada] = a.datas;
  const agora = melhor.get(`${chart}|${estaSemana}`);
  if (!agora) {
    const ultima = a.datas.find((d) => melhor.has(`${chart}|${d}`))!;
    const m = melhor.get(`${chart}|${ultima}`)!;
    return [`${a.artista} está fora do ${chart} desta semana; a última vez foi #${m.pos} com "${m.musica}", na semana de ${diaMes(ultima)}.`];
  }
  const antes = passada ? daMusica.get(`${chart}|${passada}|${agora.musica}`) : undefined;
  const movimento =
    antes === undefined
      ? "entrou nesta semana"
      : antes > agora.pos
        ? `subiu de #${antes}`
        : antes < agora.pos
          ? `caiu de #${antes}`
          : "mesma posição da semana passada";
  const fatos = [`${chart} desta semana: ${a.artista} em #${agora.pos} com "${agora.musica}" (${movimento}).`];
  const pico = a.datas
    .slice(1)
    .map((d) => ({ d, pos: daMusica.get(`${chart}|${d}|${agora.musica}`) }))
    .filter((x): x is { d: string; pos: number } => x.pos !== undefined && x.pos < agora.pos && x.pos !== antes)
    .sort((x, y) => x.pos - y.pos)[0];
  if (pico) fatos.push(`"${agora.musica}" já esteve em #${pico.pos} no ${chart}, em ${diaMes(pico.d)}.`);
  return fatos;
}
