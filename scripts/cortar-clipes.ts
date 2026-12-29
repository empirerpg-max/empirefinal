// Puxa do catálogo só o trecho de cada clipe da premiação e deixa pronto para o
// vídeo: sem tarja preta, volume igualado e com uma imagem parada para a
// caixinha. O que já foi cortado com os mesmos números é pulado.
//
// Uso: bun scripts/cortar-clipes.ts [--refazer]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { CLIPES, duraDoClipe, PALCO, TRECHOS, type Clipe } from "../video/src/categoria/clipes";

const PASTA = new URL("../video/public/categorias/", import.meta.url).pathname;
const REGISTRO = `${PASTA}cortes.json`;
const TELAS = new URL("../video/src/categoria/clipes-cortados.json", import.meta.url).pathname;
const MIDIA = "https://tanstack-start-app.empirerpg-forum.workers.dev/api/media/video?id=";
// A cor do clipe como luz: borrado até sobrar só a mancha, com um grão fino para
// o degradê não riscar em faixas.
const LUZ = "scale=48:27,gblur=sigma=5,scale=1280:720:flags=bicubic,gblur=sigma=40,noise=alls=3:allf=t";
const pecas: Record<string, Clipe> = { ...CLIPES, ...Object.fromEntries(Object.entries(TRECHOS).map(([n, t]) => [n, { ...CLIPES[t.clipe]!, de: t.de, foto: t.foto, lados: t.lados, fotos: t.fotos ?? CLIPES[t.clipe]!.fotos }])), ...PALCO };
const refazer = process.argv.includes("--refazer");
mkdirSync(PASTA, { recursive: true });
const ler = (p: string) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : {});
const feitos: Record<string, string> = ler(REGISTRO);
const telas: Record<string, { w: number; h: number; de?: number }> = ler(TELAS);

async function ff(...args: string[]): Promise<string> {
  const p = Bun.spawn(["ffmpeg", "-nostdin", "-y", ...args], { stderr: "pipe", stdout: "ignore" });
  const err = await new Response(p.stderr).text();
  if ((await p.exited) !== 0) throw new Error(err.slice(-500));
  return err;
}

/**
 * O segundo mais forte da música, para quem não tem `de`: o trecho mais alto do
 * miolo do clipe, começando num corte de cena para não abrir no meio de um gesto.
 */
async function escolherTrecho(video: string, dura: number): Promise<number> {
  const [som, cenas] = await Promise.all([
    ff("-i", video, "-vn", "-af", "ebur128", "-f", "null", "-"),
    ff("-skip_frame", "nokey", "-i", video, "-an", "-vf", "scale=160:-2,signalstats,metadata=print", "-f", "null", "-"),
  ]);
  const alto = [...som.matchAll(/t:\s*([\d.]+).*?S:\s*(-?[\d.]+|nan)/g)].map((m) => [Number(m[1]), Number(m[2]) || -70] as const);
  const luz = [...cenas.matchAll(/pts_time:([\d.]+)[\s\S]*?YAVG=([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const);
  const fim = alto.at(-1)?.[0] ?? dura;
  const media = (l: ReadonlyArray<readonly [number, number]>, de: number) => {
    const d = l.filter(([t]) => t >= de && t < de + dura);
    return d.length ? d.reduce((s, [, v]) => s + v, 0) / d.length : 0;
  };
  let melhor = { de: Math.max(0, fim / 3), nota: -Infinity };
  // Fora o começo e o fim: é onde moram cartela, silêncio e crédito.
  for (const [t] of luz) {
    if (t < fim * 0.2 || t + dura > fim * 0.85) continue;
    const nota = media(alto, t) - Math.max(0, 45 - media(luz, t)) * 0.2;
    if (nota > melhor.nota) melhor = { de: t, nota };
  }
  return Math.round(melhor.de * 100) / 100;
}

async function baixar(id: string, para: string) {
  const baixa = Bun.spawn(["curl", "-sSf", "--retry", "3", "-o", para, MIDIA + id]);
  if ((await baixa.exited) !== 0) throw new Error(`não baixou ${id}`);
}

/**
 * Um clipe feito da música e das fotos oficiais, para quem não tem arquivo de
 * clipe. Cada foto anda devagar, para dentro e para fora, na metade dela do
 * trecho. Antes do trecho a tela fica preta: esse pedaço é cortado fora.
 */
async function dasFotos(fotos: Array<{ id: string; corte: string }>, musica: string, fim: number, dura: number) {
  const cada = Math.round((dura * 30) / fotos.length);
  const nomes = fotos.map((_, i) => `${musica}.foto${i}`);
  await Promise.all(fotos.map((f, i) => baixar(f.id, nomes[i]!)));
  const zoom = (i: number) => (i % 2 ? `1.12-0.09*on/${cada}` : `1.02+0.09*on/${cada}`);
  const filtro = fotos
    .map((f, i) => `[${i + 1}]crop=${f.corte},scale=5760:3240:flags=lanczos,zoompan=z='${zoom(i)}':x='(iw-iw/zoom)/2':y='(ih-ih/zoom)*0.4':d=${cada}:s=1920x1080:fps=30,setsar=1,format=yuv420p[f${i}]`)
    .join(";");
  const junta = `${fotos.map((_, i) => `[f${i}]`).join("")}concat=n=${fotos.length},tpad=start_duration=${fim - dura}:color=black[v]`;
  await ff("-v", "error", "-i", musica, ...nomes.flatMap((n) => ["-i", n]), "-filter_complex", `${filtro};${junta}`,
    "-map", "[v]", "-map", "0:a", "-t", String(fim), "-c:v", "libx264", "-preset", "veryfast", "-crf", "14", "-c:a", "aac", "-b:a", "256k", "-f", "mp4", `${musica}.montado`);
  await ff("-v", "error", "-i", `${musica}.montado`, "-c", "copy", musica);
  await Promise.all([...nomes, `${musica}.montado`].map((n) => Bun.file(n).delete()));
}

/** A foto da caixinha e a luz da sala, que sai dela. */
async function fotografar(nome: string, segundo: number) {
  await ff("-v", "error", "-ss", String(segundo), "-i", `${PASTA}${nome}.mp4`, "-frames:v", "1", "-vf", "scale=720:-2", `${PASTA}${nome}.jpg`);
  await ff("-v", "error", "-i", `${PASTA}${nome}.jpg`, "-vf", LUZ, "-q:v", "2", `${PASTA}${nome}-luz.jpg`);
}

async function cortar(nome: string) {
  const { id, de: marcado, legenda = 0, lados = 0, foto = 4, clarear, planos } = pecas[nome]!;
  // Sobra 1,5 s: o clipe continua tocando enquanto a caixa dele sai de cena.
  const dura = duraDoClipe(nome) + 1.5;
  const marca = `${id}@${marcado ?? "auto"}+${dura}${legenda ? `-legenda${legenda}` : ""}${lados ? `-lados${lados}` : ""}${clarear ? `-claro${clarear}` : ""}${planos ? `-planos${planos.map((p) => `${p.aos}:${p.de}`)}` : ""}`;
  if (!refazer && feitos[nome] === marca && existsSync(`${PASTA}${nome}.mp4`)) {
    // Trocar só a foto não pede para cortar o clipe de novo.
    if (pecas[nome]!.foto !== undefined) await fotografar(nome, foto);
    return `pulado   ${nome}`;
  }
  const bruto = `${PASTA}${nome}.bruto.mp4`;
  // Baixa inteiro e corta aqui. Cortar pela rede levava minutos: o ffmpeg pula
  // entre som e imagem, e cada pulo é um pedido novo. Inteiro leva segundos.
  const inteiro = `${tmpdir()}/clipe-${nome}.mp4`;
  await baixar(id, inteiro);
  const de = marcado ?? (await escolherTrecho(inteiro, dura));
  if (pecas[nome]!.fotos) await dasFotos(pecas[nome]!.fotos!, inteiro, de + dura, dura);
  // Imagem em pedaços do mesmo clipe, som corrido: cada plano é uma entrada só de vídeo.
  const imagens = [{ aos: 0, de }, ...(planos ?? [])];
  const menor = "scale='min(1920,iw)':-2"; // Clipe em 4K só pesaria: a caixa na tela tem 1.480 px.
  await ff("-v", "error", "-ss", String(de), "-t", String(dura), "-i", inteiro,
    ...(planos ? imagens.flatMap((p, i) => ["-ss", String(p.de), "-t", String((imagens[i + 1]?.aos ?? dura) - p.aos), "-i", inteiro]) : []),
    ...(planos
      ? ["-filter_complex", `${imagens.map((_, i) => `[${i + 1}:v]fps=30,${menor},setsar=1[p${i}]`).join(";")};${imagens.map((_, i) => `[p${i}]`).join("")}concat=n=${imagens.length}[v]`, "-map", "[v]", "-map", "0:a"]
      : ["-r", "30", "-vf", menor]),
    "-t", String(dura),
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-c:a", "aac", "-b:a", "192k", bruto);
  await Bun.file(inteiro).delete();
  // A tarja é a maior área com imagem ao longo do trecho inteiro, não de um
  // quadro só: uma cena escura sozinha pareceria tarja.
  const log = await ff("-i", bruto, "-vf", "cropdetect=24:2:0", "-an", "-f", "null", "-");
  const corte = [...log.matchAll(/crop=(\d+):(\d+):(\d+):(\d+)/g)].pop()!;
  const [, larga, inteira, esquerda, y] = corte.map(Number);
  const [w, x] = [larga! - 2 * lados, esquerda! + lados];
  const h = Math.floor((inteira! * (1 - legenda)) / 2) * 2;
  await ff("-v", "error", "-i", bruto, "-vf", `crop=${w}:${h}:${x}:${y}${clarear ? `,eq=gamma=${clarear}:contrast=1.12:saturation=1.15` : ""}`, "-af", "loudnorm=I=-16:TP=-1.5",
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-pix_fmt", "yuv420p", "-g", "15",
    "-c:a", "aac", "-ar", "48000", "-b:a", "192k", "-movflags", "+faststart", `${PASTA}${nome}.mp4`);
  await fotografar(nome, foto);
  await Bun.file(bruto).delete();
  feitos[nome] = marca;
  telas[nome] = { w, h, de };
  // Grava a cada clipe: se um demorar ou cair, os outros não se perdem.
  writeFileSync(REGISTRO, JSON.stringify(feitos, null, 2));
  writeFileSync(TELAS, JSON.stringify(telas, null, 2) + "\n");
  return `cortado  ${nome}  ${w}x${h}  de ${de}s`;
}

// Quatro por vez: cada clipe tem centenas de MB e o corte usa o processador todo.
const fila = Object.keys(pecas);
let falhou = false;
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let nome = fila.shift(); nome; nome = fila.shift())
      try {
        console.log(await cortar(nome));
      } catch (e) {
        falhou = true;
        console.log(`FALHOU   ${nome}: ${e}`);
      }
  }),
);
if (falhou) process.exit(1);
