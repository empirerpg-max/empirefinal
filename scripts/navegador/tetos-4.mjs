// Teto de pedidos de rede do Empire Social (fase 4, Entrega E1, Task 7).
//
//   node scripts/navegador/tetos-4.mjs            → mede cada cenário de tetos-4.json no app (BASE, padrão :8799) e reprova acima do teto
//   node scripts/navegador/tetos-4.mjs --gravar   → remede a versão ANTERIOR (BASE_ANTERIOR, padrão :8798, a base de antes da fase 4: /home/user/base-fase4 em 4fbfbf8)
//                                                   e reescreve pedidosBase e teto
//
// Molde: tetos-2-3.mjs. Cenários:
//   /social                       abrir o Social (feed paginado)
//   /social#rolar-3-paginas       abrir e rolar o feed por 3 páginas: o que a rolagem pede são as PÁGINAS, nunca de novo
//                                 o que a abertura já pediu (armadilha I2 da 2+3: uso repetido)
//   /social/perfil/<artista>      perfil do artista (hoje a página do artista, que lista os posts dele)
// `teto` = pedidos da tela de hoje + 2 (+ `paginas` no cenário de rolagem: 1 pedido por página é o desenho, não custo à toa).
// Telas com `desdeTask` maior que a task entregue (progresso-4.json) ainda não são conferidas.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregarPlaywright, abrirPagina, BASE_PADRAO } from './comum.mjs';
import { DADOS_MEDIR } from './medir-pedidos.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const ARQ = process.env.TETOS_4_ARQ || join(AQUI, 'tetos-4.json'); // TETOS_4_ARQ: só a prova do mecanismo (tetos-4.test.ts)
const tetos = JSON.parse(readFileSync(ARQ, 'utf8'));
const taskEntregue = JSON.parse(readFileSync(join(AQUI, 'progresso-4.json'), 'utf8')).taskEntregue;
const BASE_ANTERIOR = process.env.BASE_ANTERIOR || 'http://localhost:8798';

/** Pedidos da casca do app (iguais em qualquer tela): não entram na conta da tela (mesma lista do medir-pedidos). */
const CASCA = /^\/api\/(beta\/estado|auth\/heartbeat|notificacoes|[a-z/]*popup-status)$/;
const TOTAL_POSTS = 100;
const POSTS = Array.from({ length: TOTAL_POSTS }, (_, i) => ({
  id: `p${i + 1}`, tipo: 'Instagram', subtipo: 'Feed', autor: 'Artista Teste', handle: 'artista.teste', texto: `Post ${i + 1} do feed de teste`,
  analytics: { likes: i % 7, comments: i % 3, shares: 0, likedBy: [] },
  data: new Date(Date.UTC(2026, 10, 30, 12) - i * 3_600_000).toISOString(), telegram_id: 'outro',
}));

/** `/api/social/posts`: sem `limite` o array inteiro (servidor de hoje); com `limite` a página `{ itens, proximoCursor }`. */
function postsSimulados(req) {
  if (req.method() !== 'GET') return { success: true };
  const u = new URL(req.url());
  const limite = Number(u.searchParams.get('limite')) || 0;
  const autor = u.searchParams.get('autor');
  const lista = autor ? POSTS.filter((p) => p.autor === autor) : POSTS;
  if (!limite) return lista;
  const ini = Number(u.searchParams.get('cursor')) || 0;
  const fim = Math.min(ini + limite, lista.length);
  return { itens: lista.slice(ini, fim), proximoCursor: fim < lista.length ? String(fim) : null };
}

async function medirSocial(browser, { url, versao, base, paginas = 0 }) {
  const { page, ctx } = await abrirPagina(browser, {
    largura: 390, altura: 844, perfil: 'jogador', beta: { modo: 'todos', versao }, base,
    dados: { ...DADOS_MEDIR, '/api/social/posts': postsSimulados },
  });
  const rotas = [];
  let ultimo = Date.now();
  page.on('request', (req) => {
    const u = new URL(req.url());
    if (!u.pathname.startsWith('/api/') || u.pathname.startsWith('/api/uso')) return;
    ultimo = Date.now();
    if (CASCA.test(u.pathname)) return;
    rotas.push(u.pathname + u.search);
  });
  const quieto = async () => { const limite = Date.now() + 25000; while (Date.now() - ultimo < 2000 && Date.now() < limite) await page.waitForTimeout(250); };
  if (versao === 'beta') { await page.goto(base + '/notificacoes'); await page.waitForTimeout(1500); rotas.length = 0; ultimo = Date.now(); }
  await page.goto(base + url);
  await quieto();
  const abertura = rotas.length;
  for (let i = 0; i < paginas; i++) {
    // Rola até o fim do que está na tela (o feed pede a próxima página perto do fim) e espera ela chegar.
    await page.evaluate(() => { for (const el of [document.scrollingElement, ...document.querySelectorAll('main, [data-scroll], .overflow-y-auto')]) if (el) el.scrollTop = el.scrollHeight; });
    await page.waitForTimeout(1500);
  }
  await quieto();
  await ctx.close();
  return { total: rotas.length, abertura, aposRolar: rotas.length - abertura, rotas };
}

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
let falhou = 0;
try {
  if (process.argv.includes('--gravar')) {
    for (const [nome, t] of Object.entries(tetos)) {
      if (nome.startsWith('_')) continue;
      const r = await medirSocial(browser, { url: t.urlBase || t.url, versao: 'anterior', base: BASE_ANTERIOR, paginas: t.paginas || 0 });
      t.pedidosBase = r.total; t.teto = r.total + 2 + (t.paginas || 0);
      console.log(`${nome}: base ${r.total} (abertura ${r.abertura}) → teto ${t.teto}`);
    }
    writeFileSync(ARQ, JSON.stringify(tetos, null, 2) + '\n');
  } else {
    let n = 0;
    for (const [nome, t] of Object.entries(tetos)) {
      if (nome.startsWith('_') || t.desdeTask > taskEntregue) continue;
      const r = await medirSocial(browser, { url: t.url, versao: 'beta', base: BASE_PADRAO, paginas: t.paginas || 0 });
      n++;
      const ok = r.total <= t.teto;
      console.log(`${ok ? 'OK   ' : 'FALHA'} ${nome}: ${r.total} pedidos (abertura ${r.abertura} + rolagem ${r.aposRolar}; teto ${t.teto}, hoje ${t.pedidosBase})`);
      if (!ok) { falhou++; console.log('      ' + r.rotas.join('\n      ')); }
    }
    console.log(`tetos 4: ${n} cenários conferidos, ${falhou} acima do teto`);
  }
} finally { await browser.close(); }
process.exit(falhou ? 1 : 0);
