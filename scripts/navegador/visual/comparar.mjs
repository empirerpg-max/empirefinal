// Comparador lado a lado: protótipo aprovado × Beta, a 370 × 780 (mesmo método
// do levantamento em docs/superpowers/specs/2026-11-30-visual-prototipo-x-beta.md).
//
// Uso:
//   1. bun run build
//   2. bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799
//   3. node scripts/navegador/visual/comparar.mjs [tela...]
//      (sem tela = todas as do levantamento; opcional BASE=http://localhost:8799)
//
// Grava docs/superpowers/capturas/visual/<tela>-prototipo.png e <tela>-beta.png
// (PNG de 256 cores) e uma página comparar-<data>.html com os pares lado a lado
// na pasta temporária (o caminho sai no fim). Rascunhos (PNG cheio, medidas.json
// do protótipo e do Beta) ficam na mesma pasta temporária.

import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(AQUI, '../../..');
const CAPTURAS = join(RAIZ, 'docs/superpowers/capturas/visual');
const BASE = process.env.BASE || 'http://localhost:8799';

// Telas do levantamento. `proto: false` = só existe do lado do Beta.
const TELAS = [
  { nome: 'casca-topo' }, { nome: 'casca-nav' }, { nome: 'casca-mini-player', proto: false, mini: true },
  { nome: 'criar' }, { nome: 'criar-mais' }, { nome: 'criar-album' }, { nome: 'criar-presave' },
  { nome: 'meu-imperio' }, { nome: 'meu-imperio-atalhos' }, { nome: 'notificacoes' },
  { nome: 'inicio-para-voce' }, { nome: 'inicio-para-voce-2' }, { nome: 'inicio-empire-tv' }, { nome: 'inicio-turnes' }, { nome: 'inicio-premiacoes' },
  { nome: 'charts-ao-vivo' }, { nome: 'charts-global-100' }, { nome: 'charts-paradas' },
  { nome: 'charts-spotify-global' }, { nome: 'charts-spotify-pais' }, { nome: 'charts-spotify-mes' }, { nome: 'charts-albuns' },
  { nome: 'charts-menu' }, { nome: 'charts-compartilhar' }, { nome: 'charts-compartilhar-stories' },
];

const pedidas = process.argv.slice(2);
const desconhecidas = pedidas.filter((n) => !TELAS.some((t) => t.nome === n));
if (desconhecidas.length) {
  console.error(`Tela desconhecida: ${desconhecidas.join(', ')}\nTelas: ${TELAS.map((t) => t.nome).join(' ')}`);
  process.exit(2);
}
const telas = pedidas.length ? TELAS.filter((t) => pedidas.includes(t.nome)) : TELAS;

try { await fetch(BASE, { signal: AbortSignal.timeout(5000) }); }
catch {
  console.error(`Beta fora do ar em ${BASE}. Rode antes: bun run build && bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799`);
  process.exit(2);
}

const agora = new Date();
const data = agora.toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-');
const OUT = join(tmpdir(), 'empire-visual', data);
mkdirSync(OUT, { recursive: true });

function rodar(script, nomes) {
  if (!nomes.length) return;
  console.log(`\n== ${script}: ${nomes.join(' ')}`);
  const r = spawnSync(process.execPath, [join(AQUI, script)], { stdio: 'inherit', env: { ...process.env, OUT, TELAS: nomes.join(','), BASE } });
  if (r.status !== 0) { console.error(`${script} falhou (código ${r.status})`); process.exit(1); }
}
rodar('proto.mjs', telas.filter((t) => t.proto !== false).map((t) => t.nome));
rodar('beta.mjs', telas.filter((t) => !t.mini).map((t) => t.nome));
rodar('beta-mini.mjs', telas.filter((t) => t.mini).map((t) => t.nome));

// PNG de 256 cores (como no levantamento) quando o sharp estiver instalado;
// senão copia o PNG cheio.
let sharp = null;
try { sharp = createRequire(join(RAIZ, 'package.json'))('sharp'); } catch {}
mkdirSync(CAPTURAS, { recursive: true });
async function gravar(origem, destino) {
  if (!existsSync(origem)) { console.error('faltou a captura', origem); return false; }
  if (sharp) await sharp(origem).png({ palette: true, colours: 256, compressionLevel: 9 }).toFile(destino);
  else copyFileSync(origem, destino);
  return true;
}

const pares = [];
for (const t of telas) {
  const prot = t.proto === false ? null : join(CAPTURAS, `${t.nome}-prototipo.png`);
  const beta = join(CAPTURAS, `${t.nome}-beta.png`);
  const okP = prot ? await gravar(join(OUT, 'proto', `${t.nome}.png`), prot) : false;
  const okB = await gravar(join(OUT, 'beta', `${t.nome}.png`), beta);
  pares.push({ nome: t.nome, prot: okP ? prot : null, beta: okB ? beta : null });
}

const img = (arq, rot) => arq ? `<figure><figcaption>${rot}</figcaption><img src="${pathToFileURL(arq).href}?${agora.getTime()}" alt="${rot}"></figure>` : `<figure><figcaption>${rot}</figcaption><div class="vazio">sem captura</div></figure>`;
const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Protótipo × Beta</title><style>
body{margin:0;padding:16px;background:#111;color:#eee;font:14px/1.4 system-ui,sans-serif}
h1{font-size:18px;margin:0 0 4px}p{margin:0 0 16px;color:#999}
section{margin:0 0 28px}h2{font-size:15px;margin:0 0 8px}
.par{display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start}
figure{margin:0}figcaption{font-size:12px;color:#999;margin-bottom:4px}
img{display:block;width:370px;max-width:100%;border:1px solid #333}
.vazio{width:370px;height:120px;display:grid;place-items:center;border:1px dashed #444;color:#666}
</style></head><body>
<h1>Protótipo × Beta (370 × 780)</h1><p>${agora.toLocaleString('pt-BR')} · ${pares.length} tela(s) · rascunhos em ${OUT}</p>
${pares.map((x) => `<section><h2>${x.nome}</h2><div class="par">${img(x.prot, 'Protótipo')}${img(x.beta, 'Beta')}</div></section>`).join('\n')}
</body></html>`;
const pagina = join(OUT, `comparar-${data}.html`);
writeFileSync(pagina, html);

const faltas = pares.filter((x) => !x.beta || (!x.prot && telas.find((t) => t.nome === x.nome).proto !== false));
console.log(`\n${pares.length} par(es) em ${CAPTURAS}`);
console.log(`Lado a lado: ${pagina}`);
if (faltas.length) { console.error(`Faltaram capturas: ${faltas.map((x) => x.nome).join(', ')}`); process.exit(1); }
