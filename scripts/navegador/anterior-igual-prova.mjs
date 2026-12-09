// Prova que o anterior-igual.mjs pega o que deve: sobe servidores estáticos temporários (nada do app) e roda o
// anterior-igual de verdade contra eles.
//   igual                          → IGUAL  (saída 0)
//   CSS 1 px diferente             → DIFERE (saída 1)
//   diferença grande só em parte das cargas (só a 1ª carga do DEPOIS é diferente, as outras iguais; HTML igual)
//                                  → DIFERE (saída 1): a recaptura só vale para ruído pequeno (até 50 px), senão
//                                    uma diferença intermitente real passava como "ruído de pintura".
//   ruído pequeno (só a 1ª carga do DEPOIS difere, em 4 px)
//                                  → IGUAL com "captura repetida" (o caso real: 9 px de borda em /artistas)
//   diferença PEQUENA em TODA carga (4 px, HTML igual) → DIFERE pelo controle: as 4 capturas dão 4 px, e aí o
//                                    mesmo servidor contra ele mesmo dá 0 px, o que prova que não é rasterização.
//                                    É o caso que o controle não pode mascarar.
//   node scripts/navegador/anterior-igual-prova.mjs
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
// A página é a MESMA em todos os servidores (HTML igual): um script pede `/regra` ao próprio servidor e, se vier uma regra de
// CSS, insere pelo CSSOM (não aparece no outerHTML). Assim a prova isola só os pixels.
const pagina = (css) => `<!doctype html><html><head><meta charset="utf-8"><title>Prova</title><style>body{margin:0;background:#111;color:#eee;font:16px sans-serif}.caixa{padding:20px;height:300px}${css}</style></head><body><div class="caixa">Tela de prova</div><script>fetch('/regra').then((r)=>r.text()).then((t)=>{if(t)document.styleSheets[0].insertRule(t)})</script></body></html>`;
const BASE = pagina('');
const MUDA = pagina('.caixa{padding:21px}');
const GRANDE = '.caixa{background:#a00}';
const PEQUENO = 'body::before{content:"";position:absolute;left:0;top:0;width:2px;height:2px;background:red}';

/** `html` = a página; `regra(n)` = a regra de CSS que a n-ésima carga recebe ('' = nenhuma). */
function servidor(html, regra = () => '') {
  let n = 0;
  const s = createServer((req, res) => {
    const caminho = req.url.split('?')[0];
    if (caminho === '/regra') { res.setHeader('content-type', 'text/plain'); return res.end(regra(++n)); }
    res.setHeader('content-type', 'text/html; charset=utf-8');
    res.end(caminho === '/' ? html : '');
  });
  return new Promise((ok) => s.listen(0, '127.0.0.1', () => ok({ s, url: `http://localhost:${s.address().port}` })));
}
// Assíncrono de propósito: os servidores estão neste processo e precisam responder enquanto o anterior-igual roda.
const rodar = (antes, depois) => new Promise((ok) => {
  const f = spawn('node', [join(AQUI, 'anterior-igual.mjs')], { env: { ...process.env, ANTES: antes, DEPOIS: depois, ROTAS: '/', LARGURAS: '390' } });
  let texto = '';
  f.stdout.on('data', (d) => { texto += d; });
  f.stderr.on('data', (d) => { texto += d; });
  f.on('close', (saida) => ok({ saida, texto }));
});

const falhas = [];
const confere = (cond, m) => { console.log(cond ? 'PASS' : 'FAIL', m); if (!cond) falhas.push(m); };

const a = await servidor(BASE);
const b = await servidor(BASE);
const c = await servidor(MUDA);
// Só a 1ª carga de cada servidor (as seguintes saem limpas): a diferença aparece em parte das cargas.
const inter = await servidor(BASE, (n) => (n === 1 ? GRANDE : ''));
const ruido = await servidor(BASE, (n) => (n === 1 ? PEQUENO : ''));
// Pequena, mas em TODA carga: nem a recaptura nem o controle podem absolvê-la.
const pequenaSempre = await servidor(BASE, () => PEQUENO);
try {
  let r = await rodar(a.url, b.url);
  confere(r.saida === 0 && /IGUAL/.test(r.texto) && !/DIFERE/.test(r.texto), `igual → IGUAL\n${r.texto}`);
  r = await rodar(a.url, c.url);
  confere(r.saida === 1 && /DIFERE/.test(r.texto), `CSS diferente → DIFERE\n${r.texto}`);
  r = await rodar(a.url, inter.url);
  confere(r.saida === 1 && /DIFERE/.test(r.texto) && !/ruído de pintura/.test(r.texto), `diferença grande em parte das cargas → DIFERE (sem recaptura)\n${r.texto}`);
  r = await rodar(a.url, ruido.url);
  confere(r.saida === 0 && /ruído de pintura/.test(r.texto), `ruído de 4 px → IGUAL com captura repetida\n${r.texto}`);
  r = await rodar(a.url, pequenaSempre.url);
  confere(r.saida === 1 && /DIFERE/.test(r.texto) && /diferença real/.test(r.texto),
    `diferença pequena em TODA carga → DIFERE (o controle do mesmo servidor dá 0 px)\n${r.texto}`);
} finally {
  for (const x of [a, b, c, inter, ruido, pequenaSempre]) x.s.close();
}
console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\nprova do anterior-igual: tudo conferido');
process.exit(falhas.length ? 1 : 0);
