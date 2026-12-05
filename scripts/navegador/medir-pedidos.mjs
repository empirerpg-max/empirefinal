// Conta os pedidos de rede `/api/*` que uma tela faz ao abrir (fase 2+3, Task 1).
//
//   node scripts/navegador/medir-pedidos.mjs <URL> <beta|anterior>
//   → { "url": "/charts?tab=hot100", "versao": "anterior", "pedidos": 7, "rotas": ["/api/charts?action=getFilters…", …] }
//
// Espera a rede ficar 2 s quieta (nenhum `/api/*` novo) e imprime UMA linha de JSON.
// Respostas simuladas (as mesmas dos outros roteiros, mais o catálogo e os charts desta fase):
// o NÚMERO de pedidos não depende do conteúdo, só de quantas leituras a tela dispara.
// A conta é só da TELA: os pedidos da casca (estado do Beta, heartbeat, sino, popups) vão em `casca`.
// Variáveis: BASE (padrão :8799), PERFIL (jogador|admin, padrão jogador), LARGURA (padrão 390).
// Os pedidos de segundo plano da medição de uso (`/api/uso*`) não contam: a própria
// `IGNORADOS` do coletor já os trata como ruído e o teto é de leituras de tela.
import { carregarPlaywright, abrirPagina, BASE_PADRAO, DADOS_INICIO, MUSICAS_PLAYER, DADOS_ALBUM } from './comum.mjs';

/** Respostas de catálogo/charts/fórum para a tela abrir "com conteúdo" (como em produção). */
export const DADOS_MEDIR = {
  ...DADOS_INICIO,
  ...DADOS_ALBUM,
  '/api/empire-play/musicas': { success: true, data: MUSICAS_PLAYER.map((m) => ({ ...m, telegramTopicId: m.id })) },
  '/api/empire-play/videos': { success: true, data: [{ id: 'v1', title: 'Clipe Teste', artist: 'Artista Teste', tipo_video: 'Clipe', telegramTopicId: 'v1' }] },
  '/api/empire-play/albuns': { success: true, data: [{ id: 'al1', title: 'Álbum Teste', artist: 'Artista Teste', telegramTopicId: 'al1', tracks: [] }] },
  '/api/albuns-antigos': [{ id: 'a1', titulo: 'Álbum de Teste', artista: 'Artista Teste', capa_url: '', totalFaixas: 2 }],
  '/api/empire-play/playlists': { success: true, data: { destaque: null, globais: [{ id: 'ao-vivo:spotify', titulo: 'Spotify', subtitulo: '', capa_url: null, aoVivo: true }], paises: { spotify: [], apple: [], youtube: [] }, paradas: [], generos: [] } },
  '/api/charts': (req) => {
    const a = new URL(req.url()).searchParams.get('action');
    if (a === 'getFilters') return { dates: ['04/12/2026', '27/11/2026'], styles: [] };
    if (a === 'getChart') return [{ pos: '1', posicao: '1', tit: 'Vidro Quebrado', musica: 'Vidro Quebrado', art: 'Nova Valente', artista: 'Nova Valente', semana: '100', st: 'NEW', pais: 'BRASIL', ordem: '1', val: '100' }];
    if (a === 'getRealTime' || a === 'getRealTimePaises') return { spotify: [{ pos: '1', tit: 'Vidro Quebrado', streams: '1.000' }], apple: [], youtube: [] };
    if (a === 'getMonthlyYears') return ['2026'];
    return {};
  },
  '/api/forum/meus-comentarios': { success: true, data: [] },
};

/** Pedidos da casca do app (iguais em qualquer tela): não entram na conta da tela. */
const CASCA = /^\/api\/(beta\/estado|auth\/heartbeat|notificacoes|[a-z/]*popup-status)$/;

export async function medir(browser, { url, versao, base = BASE_PADRAO, perfil = 'jogador', largura = 390 }) {
  const { page, ctx } = await abrirPagina(browser, {
    largura, altura: 844, perfil, beta: { modo: 'todos', versao }, dados: DADOS_MEDIR, base,
  });
  const rotas = [];
  let casca = 0;
  let ultimo = Date.now();
  page.on('request', (req) => {
    const u = new URL(req.url());
    if (!u.pathname.startsWith('/api/') || u.pathname.startsWith('/api/uso')) return;
    ultimo = Date.now();
    if (CASCA.test(u.pathname)) { casca++; return; }
    rotas.push(u.pathname + u.search);
  });
  await page.goto(base + url);
  const limite = Date.now() + 25000;
  while (Date.now() - ultimo < 2000 && Date.now() < limite) await page.waitForTimeout(250);
  while (Date.now() - ultimo < 2000 && Date.now() < limite) await page.waitForTimeout(250);
  await ctx.close();
  return { url, versao, pedidos: rotas.length, casca, rotas };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [url, versao = 'beta'] = process.argv.slice(2);
  if (!url) { console.error('uso: medir-pedidos.mjs <URL> <beta|anterior>'); process.exit(2); }
  const { chromium } = await carregarPlaywright();
  const browser = await chromium.launch();
  try {
    const r = await medir(browser, { url, versao, perfil: process.env.PERFIL || 'jogador', largura: Number(process.env.LARGURA) || 390 });
    console.log(JSON.stringify(r));
  } finally { await browser.close(); }
}
