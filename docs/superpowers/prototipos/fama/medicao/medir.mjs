import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const FREIO = Number(process.env.FREIO || 6);
const SEG = Number(process.env.SEG || 10);

async function medir(q, rotulo) {
  const nav = await chromium.launch({ args: ["--no-sandbox"] });
  const pg = await nav.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
  const cdp = await pg.context().newCDPSession(pg);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: FREIO });
  await cdp.send("Performance.enable");
  await pg.goto("file:///tmp/claude-0/s/733921184496/scratchpad/proto/banco.html" + q);
  await pg.waitForTimeout(2500);
  const pegar = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
  const a = await pegar();
  await pg.waitForTimeout(SEG * 1000);
  const b = await pegar();
  await nav.close();
  const d = (k) => (b[k] ?? 0) - (a[k] ?? 0);
  const dur = d("Timestamp");
  return {
    rotulo,
    "CPU %": +((d("TaskDuration") / dur) * 100).toFixed(2),
    "script ms/s": +((d("ScriptDuration") / dur) * 1000).toFixed(2),
    "estilo ms/s": +((d("RecalcStyleDuration") / dur) * 1000).toFixed(2),
    "recálculos/s": +(d("RecalcStyleCount") / dur).toFixed(1),
    "layouts/s": +(d("LayoutCount") / dur).toFixed(1),
  };
}
const casos = [
  ["?modo=parado", "nada animando"],
  ["?modo=spinner", "spinner CSS (app hoje)"],
  ["?modo=a-transform", "a) só transform nas peças"],
  ["?modo=b-lua", "b) só o traço da lua"],
  ["?modo=c-tudo", "c) os dois (como está)"],
  ["?modo=d-sem-mascara", "d) sem máscara SVG"],
  ["?modo=e-camada", "e) com contain+will-change"],
  ["?modo=f-css", "f) CSS puro, sem JS"],
  ["?modo=g-so-html", "g) transform só no HTML"],
  ["?modo=h-opacity", "h) opacity numa peça SVG"],
  ["?modo=i-dois-svg", "i) 2 SVG + transform no DIV"],
  ["?modo=j-dois-svg-piscar", "j) idem + piscar por opacity"],
];
const linhas = [];
for (const [q, r] of casos) linhas.push(await medir(q, r));
console.log(`freio de CPU ${FREIO}x · ${SEG}s cada
`);
console.table(linhas);
