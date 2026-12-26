// As telas do app que aparecem no vídeo que explica o Wrapped (video/src/explica).
// São telas de verdade, com um artista de exemplo: mostrar um artista do jogo
// entregaria o ano de alguém antes da hora.
//
// Uso: com o build servido em :8799 (ver scripts/navegador/wrapped-compartilhar.mjs)
//      node scripts/explica-telas.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { carregarPlaywright, BASE_PADRAO } from './navegador/comum.mjs';
import { DADOS_SOCIAL } from './navegador/dados-social-4.mjs';

const ORIGEM = new URL(BASE_PADRAO).origin;
const PASTA = 'video/public/explica';
mkdirSync(`${PASTA}/capas`, { recursive: true });

// Capas de mentira: pedaços da própria aurora, cada um numa cor.
const CAPAS = [[0, 60, 40], [118, 620, 0], [205, 900, 160], [290, 300, 200], [48, 760, 90]];
CAPAS.forEach(([giro, x, y], i) =>
  execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-i', 'public/wrapped/aurora.webp', '-vf', `crop=420:420:${x}:${y},scale=600:600,hue=h=${giro}:s=1.15,noise=alls=9:allf=u`, '-frames:v', '1', `${PASTA}/capas/${i}.jpg`]));
execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=0xd9d4ff:s=600x600', '-i', 'video/public/fama/sorrir/024.webp', '-filter_complex', '[1]scale=-1:470[l];[0][l]overlay=(W-w)/2:(H-h)/2+24', '-frames:v', '1', `${PASTA}/capas/5.jpg`]);
const capa = (i) => `https://drive.google.com/uc?id=${'capadeexemplo00000000000000'}${i}`;

const obra = (i, titulo, valor, semanas, melhor, pos) => ({ titulo: `Seu Artista - ${titulo}`, valor, pos, semanas, melhor, capa: capa(i) });
const hit = obra(0, 'Sua maior música', 860, 31, 2, 18);
const lugar = (categoria, rotulo, pos, medida = 'posicao') => ({ categoria, rotulo, medida, pos, valor: 1, recorte: null });
const artista = {
  chave: 'SEU ARTISTA', rotulo: 'Seu Artista', foto: capa(5),
  top: [hit, obra(1, 'Aquele feat', 540, 22, 9), obra(2, 'A do clipe', 410, 17, 14), obra(3, 'A que cresceu', 280, 26, 31), obra(4, 'A surpresa', 150, 8, 40)],
  maiores: [{ ...hit, categoria: 'musica-do-ano', medida: 'posicao' }],
  colocacoes: [lugar('spotify-artista', 'Artista do Spotify no Ano', 14), lugar('artista-do-ano', 'Artista do Ano', 17), lugar('album-artista', 'Artista de Álbuns do Ano', 21), lugar('youtube-artista', 'Artista do YouTube no Ano', 23), lugar('hot-obras', 'Maior Catálogo do Hot 100', 26, 'contagem')],
  totais: { SPOTIFY: 1_284_000_000 }, hot: { musicas: 9, semanas: 104, top10: 12, numero1: 0, melhor: 2 },
};
const beta = { success: true, modo: 'todos', podeVer: true, podeVoltar: true, versao: 'beta', boasVindasVistas: true };
const respostas = {
  ...DADOS_SOCIAL,
  '/api/social/posts': { itens: [], proximoCursor: null },
  '/api/social/perfis': [{ artista: 'Seu Artista', rede: 'Instagram', handle: 'seuartista', bio: '', avatar_url: capa(5), telegramId: '1', seguidores: 10, seguindo: 1 }],
  '/api/artistas/meus-nomes': { data: ['Seu Artista'] },
  '/api/gestao/upload': { success: true, data: { fileUrl: 'https://drive.google.com/file/d/cartaoWrappedEmpire2026Exemplo01/view' } },
  '/api/wrapped/artistas': { meus: [artista, { chave: 'B', rotulo: 'Seu outro artista', foto: capa(2) }, { chave: 'C', rotulo: 'Sua banda', foto: capa(3) }], todos: [] },
  '/api/wrapped/artista': { artista, dono: true },
  '/api/wrapped': {
    ano: 2026, estado: 'pronto', liberada: true, previa: false, apuradoEm: '2026-12-24T20:33:40Z',
    categorias: [{ id: 'musica-do-ano', rotulo: 'Música do Ano', explica: 'A corrida da música no Hot 100.', tipo: 'musica', medida: 'posicao', recortes: [], podio: [] }],
  },
};

const { chromium } = await carregarPlaywright();
const navegador = await chromium.launch({ args: ['--no-sandbox'] });
const p = await navegador.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.5, hasTouch: true, acceptDownloads: true });
await p.addInitScript((b) => {
  localStorage.setItem('empire_session_token', 'x');
  localStorage.setItem('empire_login_user', JSON.stringify({ id: '1', nome: 'Jogador', usuario: 'jogador', tipoPerfil: 'Jogador', fotoPerfil: '', prestigio: '0' }));
  localStorage.setItem('empireBetaEstado:1', JSON.stringify(b));
}, beta);
await p.route((u) => u.origin !== ORIGEM, (r) => r.abort());
await p.route('**/api/**', (r) => {
  const u = new URL(r.request().url());
  if (Array.isArray(respostas[u.pathname])) return r.fulfill({ json: respostas[u.pathname] });
  if (u.pathname === '/api/media/image' && /cartaoWrapped/.test(u.search)) return r.fulfill({ body: readFileSync(`${PASTA}/stories.png`), contentType: 'image/png' });
  if (u.pathname === '/api/media/image') return r.fulfill({ body: readFileSync(`${PASTA}/capas/${u.searchParams.get('id').at(-1)}.jpg`), contentType: 'image/jpeg' });
  return r.fulfill({ json: u.pathname.startsWith('/api/beta') ? beta : { success: true, ...respostas[u.pathname] } });
});
const foto = (nome) => p.screenshot({ path: `${PASTA}/${nome}.jpg`, type: 'jpeg', quality: 93 });

await p.goto(`${ORIGEM}/empire-play/wrapped`, { waitUntil: 'load', timeout: 40000 });
const secao = p.locator('section[aria-label="Ver como"]');
await secao.waitFor({ timeout: 30000 });
await p.waitForTimeout(1500);
await foto('vercomo');
const alvo = await secao.locator('[data-scroll-item] button').first().boundingBox();
console.log('toque em', Math.round(alvo.x + alvo.width / 2), Math.round(alvo.y + 40));
await secao.locator('[data-scroll-item] button').first().click();
let antes = '';
for (;;) {
  const cena = p.locator(`[data-cena]:not([data-cena="${antes}"])`);
  await cena.waitFor();
  await p.waitForTimeout(1700);
  antes = await cena.getAttribute('data-cena');
  await foto(`cena-${antes}`);
  if (antes === 'streams') {
    await p.getByLabel('Compartilhar esta tela').click();
    await p.getByRole('tab', { name: 'Stories' }).click();
    await p.locator('[data-compartilhar] button:not([disabled])', { hasText: /^Postar$/ }).waitFor();
    await p.waitForTimeout(700);
    await foto('folha');
    const postar = await p.getByRole('button', { name: 'Postar', exact: true }).boundingBox();
    console.log('Postar em', Math.round(postar.x + postar.width / 2), Math.round(postar.y + postar.height / 2), 'prévia', JSON.stringify(await p.locator('[data-cartao-canvas]').boundingBox()));
    const [d] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Baixar' }).click()]);
    await d.saveAs(`${PASTA}/stories.png`);
    await p.keyboard.press('Escape');
    await p.waitForTimeout(700);
  }
  const proxima = p.getByLabel('Próxima cena');
  if (!(await proxima.isEnabled())) break;
  await proxima.click({ position: { x: 40, y: 500 } });
}
// O fim do caminho: Postar abre o Social do app com a imagem pronta.
await p.getByLabel('Compartilhar esta tela').click();
await p.getByRole('tab', { name: 'Stories' }).click();
await p.locator('[data-compartilhar] button:not([disabled])', { hasText: /^Postar$/ }).click();
await p.waitForURL(/\/social/);
await p.waitForTimeout(2500);
await foto('composer');
await navegador.close();
