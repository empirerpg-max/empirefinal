/**
 * Zoom na batida e o telao do palco.
 *
 * O dono pediu os dois backdrops "como se a camera tivesse pego do telao da
 * performance". Dois tratamentos foram testados em quadro e servem a isso:
 *
 *  - CHEIO: o backdrop ocupa a tela, passado por uma grade de pixel de LED,
 *    vinheta, contraste e grao. Fica com cara de painel filmado.
 *  - ATRAS: o backdrop entra por tras da imagem ao vivo, em screen a 42%. O
 *    musico continua nitido na frente e o telao aparece no fundo escuro.
 *
 * Um terceiro foi testado e descartado: compor o backdrop atras da silhueta com
 * mascara de luminancia. Os planos de contraluz deste material sao escuros
 * demais, a mascara nao preserva nada e o backdrop toma conta do quadro.
 */
import type { Corte } from "../montar";
import { PLANOS } from "./catalogo";
import { DUR_MUSICA } from "./montar";
import ritmo from "../dados/annibal-ritmo.json";

/**
 * Amplitude maxima do zoom.
 *
 * Seis por cento sobre uma rampa de dois segundos e quase subliminar, que e o
 * efeito que se quer: dar vida a um plano repetido sem que a repeticao se
 * anuncie. Um pulso dessa amplitude a cada batida, a 99,38 BPM, seria tremor.
 */
export const ZOOM_MAX = 1.06;
/** Teto do telao, somando os dois tratamentos. */
export const TETO_TELAO = 1 / 6;
/** Duracao de cada backdrop. Os dois tem o mesmo tamanho. */
export const DUR_BACKDROP = 4.011;

export type Modo = "nenhum" | "cheio" | "atras";

/**
 * A rampa de zoom de um corte, como cadeia de filtros.
 *
 * O recorte e que anda; a escala devolve o quadro ao tamanho de saida. Nunca
 * abaixo de 1,0: uma rampa que descesse mostraria a borda do quadro.
 *
 * O sentido alterna pelo INDICE do corte, que por isso e argumento: derivar o
 * sentido do instante nao alterna de verdade, porque as duracoes sao multiplas
 * da mesma grade e a paridade se repete. Qual corte abre e qual fecha nao
 * importa para o olho, mas alternar importa: uma peca inteira fechando o
 * enquadramento le como um aperto que nunca alivia.
 */
export function zoomDe(k: number): [number, number] {
  return k % 2 === 0 ? [1, ZOOM_MAX] : [ZOOM_MAX, 1];
}

export function rampaZoom(c: Corte, fps: number, k = 0): string {
  const [de, para] = zoomDe(k);
  const z = `(${de.toFixed(3)}+(${para.toFixed(3)}-${de.toFixed(3)})*min(t/${c.dur.toFixed(3)}\\,1))`;
  // O zoom tem de ser um `scale` com eval=frame, nao um `crop` com a rampa em
  // w/h: `crop` avalia w e h UMA VEZ, na configuracao do filtro — so x e y sao
  // por quadro. A primeira versao escrevia a rampa em w/h e entregava um
  // recorte FIXO de 6% nos cortes pares e nenhum nos impares, o que nao e zoom,
  // e um salto de enquadramento entre cortes. Contar os quadros de saida nao
  // via a diferenca; so `ffmpeg -v verbose`, que imprime o tamanho configurado.
  // Aqui a imagem cresce por quadro e o crop central devolve o quadro cheio.
  return `scale=w='ceil(1920*${z}/2)*2':h=-2:eval=frame:in_range=tv:out_range=tv,` +
    `crop=1920:1080:(iw-1920)/2:(ih-1080)/2,setsar=1`;
}

/**
 * Um modo de telao por corte.
 *
 * O cheio cai nas viradas de secao, onde um corte seco para o painel le como
 * decisao de direcao. O atras preenche o meio das secoes, e so em plano escuro:
 * num plano claro o screen a 42% lava a imagem em vez de aparecer no fundo.
 *
 * O teto e duro, nao um alvo: assim que a soma chega a um sexto da peca, para
 * de atribuir. Oito segundos de backdrop espalhados por quatro minutos cansam
 * antes do que parece.
 */
/** Cortes seguidos com telao, no maximo. */
const CORRIDA = 3;
/** Folga do orcamento corrente, para o telao nao ficar refem do arredondamento. */
const FOLGA = 4;

export function modoTelao(cortes: Corte[]): Modo[] {
  const escuro = (i: number) => PLANOS.find((p) => p.i === i)!.cor === "escuro";
  const naVirada = (t: number) => ritmo.secoes.some((s) => Math.abs(s - t) < 0.7);
  const total = cortes.reduce((s, c) => s + c.dur, 0);
  const out: Modo[] = [];
  let soma = 0;
  let corrida = 0;
  for (const c of cortes) {
    // O orcamento e CORRENTE, nao global: ate aqui o telao so pode ter gasto a
    // fatia proporcional do teto. Com um teto global ele gastava tudo nos
    // primeiros 43 s, porque os planos escuros estao todos no comeco da peca —
    // 14 cortes seguidos de backdrop, o "excesso" que o dono pediu para evitar.
    const orcamento = Math.min(
      ((c.t + c.dur) / total) * TETO_TELAO * total + FOLGA,
      TETO_TELAO * total,
    );
    const cabe = soma + c.dur <= orcamento + 1e-9 && corrida < CORRIDA;
    const m: Modo = !cabe ? "nenhum" : naVirada(c.t) ? "cheio" : escuro(c.plano) ? "atras" : "nenhum";
    if (m !== "nenhum") { soma += c.dur; corrida++; } else corrida = 0;
    out.push(m);
  }
  return out;
}

/**
 * A cadeia que estende um backdrop ate a duracao pedida.
 *
 * O backdrop 0 e abstrato e sem movimento marcado: faz laco vai-e-volta, que
 * nunca costura porque o fim encontra o fim. O 1 e o rosto, e tem um movimento
 * de camera proprio dentro dos seus quatro segundos — um laco vai-e-volta o
 * faria rebobinar a vista. Ele entra inteiro, uma vez, e pedir mais do que ele
 * tem e erro, nao algo para resolver congelando o ultimo quadro em silencio.
 */
export function lacoBackdrop(dur: number, qual: 0 | 1): string {
  if (qual === 1) {
    if (dur > DUR_BACKDROP + 1e-9)
      throw new Error(`backdrop do rosto tem ${DUR_BACKDROP}s, pedidos ${dur}s`);
    return `trim=duration=${dur.toFixed(3)},setpts=PTS-STARTPTS`;
  }
  // Abaixo do tamanho do arquivo nao ha nada a repetir: aparar basta, e um
  // loop ali so encareceria o grafo.
  if (dur <= DUR_BACKDROP + 1e-9)
    return `trim=duration=${dur.toFixed(3)},setpts=PTS-STARTPTS`;
  const voltas = Math.max(1, Math.ceil(dur / (2 * DUR_BACKDROP)));
  return (
    `split[ida][volta];[volta]reverse[rev];[ida][rev]concat=n=2:v=1:a=0,` +
    `loop=loop=${voltas}:size=${Math.round(2 * DUR_BACKDROP * 24)}:start=0,` +
    `trim=duration=${dur.toFixed(3)},setpts=PTS-STARTPTS`
  );
}

/**
 * A grade de pixel de LED, a vinheta e o grao que fazem o backdrop parecer um
 * painel que a camera pegou, em vez de um arquivo colado por cima.
 *
 * Reduzir para 384x216 com vizinho mais proximo e devolver ao tamanho cheio
 * pelo mesmo caminho e o que cria o pixel grande do LED; a vinheta e o grao
 * poem a camera de volta entre o painel e quem assiste.
 */
const PIXEL_LED = "scale=384:216:flags=neighbor,scale=1920:1080:flags=neighbor,format=gbrp";
const CAMERA = "format=yuv420p,eq=contrast=1.16:saturation=1.1,vignette=PI/4.5,noise=alls=6:allf=t";
/** Quanto o backdrop escurece antes de entrar por tras. */
const ESCURECE_BACKDROP = -0.2;
/** Opacidade do screen no tratamento de tras. */
const OPACIDADE_ATRAS = 0.3;

/**
 * A cadeia de um tratamento de telao.
 *
 * Os rotulos [v] (imagem ao vivo) e [bd] (backdrop) sao de quem chama; a
 * cadeia devolve o resultado sem rotulo, para o render encadear. O sufixo
 * torna unicos TODOS os rotulos, inclusive os internos: dois cortes com telao
 * no mesmo grafo colidiriam, e renomear depois, por regex sobre a cadeia
 * pronta, ja falhou aqui — pegava a definicao e deixava o uso para tras.
 *
 * O `format=gbrp` nos DOIS fluxos antes do blend nao e enfeite: multiply em
 * espaco YUV multiplica a crominancia, e o backdrop de fogo laranja sai
 * verde-limao. Foi assim que a primeira tentativa saiu.
 */
export function filtroTelao(modo: Modo, s = ""): string {
  const [bd, v, g, p, l, d] = ["bd", "v", "g", "p", "l", "d"].map((r) => `[${r}${s}]`);
  if (modo === "cheio")
    return `${bd}format=gbrp${g};${v}${PIXEL_LED}${p};` +
      `${p}${g}blend=all_mode=multiply:all_opacity=0.5${l};${l}${CAMERA}`;
  if (modo === "atras")
    // O backdrop escurece antes de entrar. Medido num plano de contraluz: com
    // screen a 0,42 direto o contraste da imagem cai de 67 para 58; escurecendo
    // o backdrop e baixando para 0,30 ele fica em 63, e o estouro em 0,4%. O
    // 0,42 do desenho original foi calibrado a olho, e o olho estava lendo como
    // "lavado" um feixe branco que ja era do proprio plano.
    // gbrp nos DOIS fluxos, como no cheio: um blend em espaco YUV mistura a
    // crominancia, e o backdrop laranja saia magenta — verde esmagado, azul
    // empurrado. Medido: (124, 53, 100) em vez de (99, 70, 64). E o mesmo bug
    // que a cadeia de cima documenta, na cadeia ao lado.
    return `${bd}eq=brightness=${ESCURECE_BACKDROP},format=gbrp${d};` +
      `${v}format=gbrp${g};` +
      `${g}${d}blend=all_mode=screen:all_opacity=${OPACIDADE_ATRAS},` +
      `format=yuv420p,noise=alls=5:allf=t`;
  return "";
}
