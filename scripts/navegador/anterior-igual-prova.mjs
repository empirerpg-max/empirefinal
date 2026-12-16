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
//   Exceção `seguidores-formula` (R8), caixas marcadas com `data-seguidores` no DEPOIS:
//   (a) número diferente DENTRO da caixa marcada      → IGUAL (saída 0), com "exceção ... usada"
//   (b) a mesma diferença + 1 px de diferença FORA    → DIFERE (saída 1): a exceção não absolve nada fora da caixa
//   (b2) o pixel diferente logo ABAIXO e logo À DIREITA da caixa (onde uma caixa inflada o esconderia) → DIFERE
//   (b') número diferente numa caixa SEM a marca       → DIFERE (saída 1): sem o atributo não há exceção
//   (c) caixa marcada mas nada diferente nela          → IGUAL com AVISO "não ocorreu" (para ninguém esquecer de removê-la)
//   Exceção `ganchos-r24` (R24, aprovada pelo dono em 10/12): no DEPOIS, `data-peca-social` e a classe `toque-44`:
//   (d) só os dois ganchos diferentes                  → IGUAL (saída 0), com "ganchos-r24" usada
//   (e) os ganchos + OUTRA classe diferente            → DIFERE: a exceção só tira os dois ganchos
//   (e') os ganchos + outro atributo diferente         → DIFERE
//   (e'') os ganchos + 1 px de pixel diferente         → DIFERE: o pixel é comparado inteiro
//   (f) o gancho no ANTES e o DEPOIS sem ele           → IGUAL: a exceção vale nos DOIS lados (fase 4b)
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
// Página com a caixa do número: largura fixa (o número mais largo não desloca nada em volta).
const CAIXA_CSS = '.seg{display:inline-block;width:120px;height:24px;overflow:hidden;white-space:nowrap;background:#222;color:#fff}.resto{height:40px}';
const comCaixa = (numero, { marcada = false, css = '' } = {}) =>
  pagina(CAIXA_CSS + css).replace('Tela de prova</div>', `Tela de prova <b class="seg"${marcada ? ' data-seguidores=""' : ''}>${numero}</b></div><div class="resto">resto da tela</div>`);
const GANCHOS = BASE.replace('<div class="caixa">', '<div data-peca-social="composer" class="toque-44 caixa">');
const GANCHOS_E_CLASSE = BASE.replace('<div class="caixa">', '<div data-peca-social="composer" class="toque-44 caixa extra">');
const GANCHOS_E_ATRIBUTO = BASE.replace('<div class="caixa">', '<div data-peca-social="composer" data-outro="1" class="toque-44 caixa">');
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
// Exceção seguidores-formula: o ANTES nunca tem o atributo (é o app de hoje); o DEPOIS tem nas caixas marcadas.
const segAntes = await servidor(comCaixa('1.234'));
const segDepoisMarcada = await servidor(comCaixa('29.460', { marcada: true }));
// 1 px FORA da caixa, só de pixel (a regra entra pelo CSSOM, o HTML fica igual): é a exceção que tem de reprovar sozinha.
const segDepoisMarcadaMaisFora = await servidor(comCaixa('29.460', { marcada: true }), () => '.resto{background:linear-gradient(red,red) 0 0/2px 2px no-repeat}');
// Idem, mas o pixel cai logo ABAIXO da caixa (dentro da largura dela) e logo À DIREITA (dentro da altura dela): uma caixa que
// crescesse só na altura, ou só na largura, esconderia a diferença real dentro da exceção — cada direção tem a sua prova.
const PONTO = (l, t) => `body::after{content:"";position:absolute;left:${l}px;top:${t}px;width:2px;height:2px;background:red}`;
const segPixelAbaixo = await servidor(comCaixa('29.460', { marcada: true }), () => PONTO(150, 70));
const segPixelADireita = await servidor(comCaixa('29.460', { marcada: true }), () => PONTO(300, 30));
// Diferença FRACA: nenhum canal muda mais que 30/255. É o que a rasterização por software do Chrome sem tela
// produz na borda de um desenho — o caso real foi o logo em `empire_play_forum-1300-admin`, 218 px com diferença
// máxima de canal 23 e média 5,7, recortes idênticos a olho. Em TODA carga (a regra não tem contador), então nem a
// recaptura nem o controle a absolvem: quem tem de decidir é a magnitude.
const VEU = (lado) => `body::after{content:"";position:absolute;left:0;top:0;width:${lado}px;height:${lado}px;background:rgba(255,255,255,0.06)}`;
const fracoPequeno = await servidor(BASE, () => VEU(20));
const fracoGrande = await servidor(BASE, () => VEU(80));
const g = await servidor(GANCHOS);
const gClasse = await servidor(GANCHOS_E_CLASSE);
const gAtributo = await servidor(GANCHOS_E_ATRIBUTO);
const gPixel = await servidor(GANCHOS, () => PONTO(5, 5));
const segDepoisSemMarca = await servidor(comCaixa('29.460'));
const segDepoisIgualMarcada = await servidor(comCaixa('1.234', { marcada: true }));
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
  // ---- magnitude: diferença fraca de área pequena é ruído de pintura; de área grande, não
  r = await rodar(a.url, fracoPequeno.url);
  confere(r.saida === 0 && /IGUAL/.test(r.texto), `(g) diferença FRACA (canal < 30) em área pequena → IGUAL\n${r.texto}`);
  r = await rodar(a.url, fracoGrande.url);
  confere(r.saida === 1 && /DIFERE/.test(r.texto), `(h) a MESMA diferença fraca em área grande → DIFERE\n${r.texto}`);
  // ---- exceção seguidores-formula (R8), nos dois sentidos
  r = await rodar(segAntes.url, segDepoisMarcada.url);
  confere(r.saida === 0 && /IGUAL/.test(r.texto) && /seguidores-formula" usada/.test(r.texto) && !/AVISO/.test(r.texto),
    `(a) número diferente DENTRO da caixa [data-seguidores] → IGUAL, exceção usada\n${r.texto}`);
  r = await rodar(segAntes.url, segDepoisMarcadaMaisFora.url);
  confere(r.saida === 1 && /DIFERE/.test(r.texto), `(b) 1 px de diferença FORA da caixa, mesmo com a exceção → DIFERE\n${r.texto}`);
  r = await rodar(segAntes.url, segPixelAbaixo.url);
  confere(r.saida === 1 && /DIFERE/.test(r.texto), `(b2) pixel diferente logo ABAIXO da caixa (caixa que cresce na altura) → DIFERE\n${r.texto}`);
  r = await rodar(segAntes.url, segPixelADireita.url);
  confere(r.saida === 1 && /DIFERE/.test(r.texto), `(b2) pixel diferente logo À DIREITA da caixa (caixa que cresce na largura) → DIFERE\n${r.texto}`);
  r = await rodar(segAntes.url, segDepoisSemMarca.url);
  confere(r.saida === 1 && /DIFERE/.test(r.texto), `(b') mesma diferença SEM o atributo data-seguidores → DIFERE\n${r.texto}`);
  r = await rodar(segAntes.url, segDepoisIgualMarcada.url);
  confere(r.saida === 0 && /IGUAL/.test(r.texto) && /AVISO exceção "seguidores-formula" não ocorreu/.test(r.texto),
    `(c) caixa marcada sem diferença nenhuma → IGUAL com AVISO de que a exceção não ocorreu\n${r.texto}`);
  // ---- exceção ganchos-r24 (R24, aprovada pelo dono em 10/12)
  r = await rodar(a.url, g.url);
  confere(r.saida === 0 && /IGUAL/.test(r.texto) && /ganchos-r24" usada/.test(r.texto), `(d) só os ganchos data-peca-social e toque-44 diferentes → IGUAL, exceção usada\n${r.texto}`);
  r = await rodar(a.url, gClasse.url);
  confere(r.saida === 1 && /DIFERE/.test(r.texto), `(e) ganchos + outra classe → DIFERE\n${r.texto}`);
  r = await rodar(a.url, gAtributo.url);
  confere(r.saida === 1 && /DIFERE/.test(r.texto), `(e') ganchos + outro atributo → DIFERE\n${r.texto}`);
  r = await rodar(a.url, gPixel.url);
  confere(r.saida === 1 && /DIFERE/.test(r.texto), `(e'') ganchos + 1 px de pixel diferente → DIFERE\n${r.texto}`);
  // (f) Este caso exigia DIFERE enquanto a exceção só tirava os ganchos do DEPOIS. A fase 4b passou a tirá-los dos
  // DOIS lados de propósito (com uma base que já tem os ganchos, o ANTES ficava com eles e a etapa reprovava por causa
  // da própria exceção, não do código). Então o certo agora é IGUAL, com a exceção registrada — e é isso que se prova.
  r = await rodar(g.url, a.url);
  confere(r.saida === 0 && /IGUAL/.test(r.texto) && /ganchos-r24" usada/.test(r.texto),
    `(f) o gancho no ANTES (e não no DEPOIS) → IGUAL: a exceção vale nos DOIS lados\n${r.texto}`);
} finally {
  for (const x of [fracoPequeno, fracoGrande, g, gClasse, gAtributo, gPixel, a, b, c, inter, ruido, pequenaSempre, segAntes, segDepoisMarcada, segDepoisMarcadaMaisFora, segPixelAbaixo, segPixelADireita, segDepoisSemMarca, segDepoisIgualMarcada]) x.s.close();
}
console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\nprova do anterior-igual: tudo conferido');
process.exit(falhas.length ? 1 : 0);
