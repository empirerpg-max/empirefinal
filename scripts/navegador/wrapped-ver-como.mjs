// "Ver como" (Wrapped): passa por TODAS as telas de um ou mais artistas, em quatro
// tamanhos de tela, e confere que nada passa da área da cena, que nada fica
// embaixo do rodapé e que os tracinhos do topo batem com o número de telas.
//
// Uso: bun run build && bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799
//      node scripts/navegador/wrapped-ver-como.mjs                (artista de exemplo, o caso mais cheio)
//      DADOS=anos.json ARTISTAS=TED,EVA node scripts/navegador/wrapped-ver-como.mjs
// O servidor é simulado; nada sai para a rede.
import { mkdirSync, readFileSync } from 'node:fs';
import { carregarPlaywright, BASE_PADRAO } from './comum.mjs';

const SAIDA = process.env.SAIDA || 'capturas/wrapped/ver-como';
const ORIGEM = new URL(BASE_PADRAO).origin;
const capa = 'https://drive.google.com/uc?id=capadeexemplo000000000000000';
const nomes = ['Hasta La Vista (Feat. Marco)', 'Bussola [From the film "Non Abbiam Bisogno di Parole"]', 'nostalgic_traveller2.mp3 (feat. Rayna)', 'Prize of the Year', 'Se Der Certo Hoje'];
const obra = (i) => ({ titulo: `Perpétua Puerto - ${nomes[i % 5]}`, valor: 3.17e9 / (i + 1), pos: i + 1, semanas: 47, melhor: 1, capa, quando: '11/02' });
const DO_LADO = ['musica', 'album', 'video', 'spotify', 'apple', 'streaming-estreia', 'spotify-estreia', 'apple-estreia', 'youtube-estreia', 'melhor-semana'];
const cheio = {
  chave: 'EXEMPLO', rotulo: 'Perpétua Puerto', foto: capa,
  top: [0, 1, 2, 3, 4].map(obra), albuns: [1, 2, 0, 4, 3].map(obra),
  maiores: [
    ...['musica-do-ano', 'spotify-volume', 'apple-volume', 'digital-volume', 'youtube-volume', 'album-volume', 'streaming-estreia', 'semana-do-ano'].map((c, i) => ({ ...obra(i), categoria: c, medida: 'volume' })),
    ...['a', 'b'].flatMap((l) => DO_LADO.map((c, i) => ({ ...obra(i), categoria: `lado-${l}-${c}`, medida: 'volume' }))),
  ],
  colocacoes: ['artista-do-ano', 'apple-artista', 'a', 'b', 'c', 'd', 'lado-a-artista'].map((c, i) => ({ categoria: c, rotulo: `Artista do Apple Music no Ano ${i}`, medida: 'posicao', pos: 20 + i, valor: 9, recorte: { rotulo: 'Masculino', pos: 12 } })),
  totais: { SPOTIFY: 12.57e9 }, hot: { musicas: 47, semanas: 1294, top10: 80, numero1: 9, melhor: 1 },
  primeira: { titulo: obra(1).titulo, capa, quando: '07/01', posicao: 100 }, mes: { mes: 9, valor: 3.15e9, titulo: obra(1).titulo },
  parcerias: [0, 1, 2, 3, 4].map((i) => ({ nome: ['Hayley Wonderwall', 'tainted / ratchet', 'Rayna', 'Karol Morris', 'TheDarkInside'][i], musicas: 5 - i, titulo: obra(i).titulo, capa, foto: null })),
  vizinho: { rotulo: 'Hayley Wonderwall', pos: 2, valor: 3450, meu: 4090, foto: null },
  anos: [2025, 2024, 2023, 2022, 2021].map((a, i) => ({ ...obra(i), ano: String(a) })),
};
const lista = process.env.DADOS ? JSON.parse(readFileSync(process.env.DADOS, 'utf8')) : [cheio];
// PARTE=1/3 roda um terço dos artistas, para dividir em processos.
const [parte, partes] = (process.env.PARTE || '1/1').split('/').map(Number);
const pedidos = process.env.ARTISTAS?.split(',');
const artistas = pedidos ? lista.filter((a) => pedidos.includes(a.chave)) : lista.filter((_, i) => i % partes === parte - 1);
const beta = { success: true, modo: 'todos', podeVer: true, podeVoltar: true, versao: 'beta', boasVindasVistas: true };

mkdirSync(SAIDA, { recursive: true });
const { chromium } = await carregarPlaywright();
const navegador = await chromium.launch({ args: ['--no-sandbox'] });
const falhas = [];
const TELAS = [[390, 844], [360, 640], [1280, 720], /* com o player embaixo */ [360, 560]];

await Promise.all(TELAS.map(async ([width, height]) => {
  const p = await navegador.newPage({ viewport: { width, height }, reducedMotion: 'reduce', deviceScaleFactor: process.env.FOTOS === '2' ? 2 : 1 });
  p.on('pageerror', (e) => falhas.push(`${width}x${height}: ${String(e).slice(0, 160)}`));
  await p.addInitScript((b) => {
    localStorage.setItem('empire_session_token', 'x');
    localStorage.setItem('empire_login_user', JSON.stringify({ id: '1', nome: 'A', usuario: 'a', tipoPerfil: 'Admin', fotoPerfil: '', prestigio: '0' }));
    localStorage.setItem('empireBetaEstado:1', JSON.stringify(b));
  }, beta);
  await p.route((u) => u.origin !== ORIGEM, (r) => r.abort());
  await p.route('**/api/**', (r) => {
    const u = new URL(r.request().url());
    if (u.pathname.startsWith('/api/media')) return r.fulfill({ body: readFileSync('public/wrapped/aurora.webp'), contentType: 'image/webp' });
    if (u.pathname === '/api/wrapped/artistas') return r.fulfill({ json: { success: true, meus: artistas.map((a) => ({ chave: a.chave, rotulo: a.rotulo, foto: null })), todos: [] } });
    if (u.pathname === '/api/wrapped/artista') return r.fulfill({ json: { success: true, dono: true, artista: artistas.find((a) => a.chave === u.searchParams.get('chave')) } });
    if (u.pathname === '/api/wrapped') return r.fulfill({ json: { success: true, ano: 2026, estado: 'pronto', liberada: true, previa: false, apuradoEm: 'x', categorias: [{ id: 'musica-do-ano', rotulo: 'Música do Ano', explica: 'x', tipo: 'musica', medida: 'posicao', recortes: [], podio: [{ pos: 1, rotulo: 'TED - Prize', valor: 1240, detalhe: null, foto: null }] }] } });
    return r.fulfill({ json: u.pathname.startsWith('/api/beta') ? beta : { success: true } });
  });
  await p.goto(`${ORIGEM}/empire-play/wrapped`, { waitUntil: 'load', timeout: 40000 });
  for (const [n, a] of artistas.entries()) {
    await p.locator('section[aria-label="Ver como"] [data-scroll-item] button').nth(n).click({ timeout: 30000 });
    const tracos = p.locator('[data-folha=wrapped-artista] header [aria-hidden] > span');
    await tracos.first().waitFor();
    const total = await tracos.count();
    for (let i = 0; i < total; i++) {
      await p.waitForTimeout(process.env.FOTOS ? 260 : 60);
      const r = await p.evaluate(() => {
        const cena = document.querySelector('[data-cena]');
        const area = cena.parentElement.getBoundingClientRect();
        const fora = [];
        for (const el of cena.querySelectorAll('p, h2, span, img')) {
          const c = el.getBoundingClientRect();
          if (c.width < 1 || el.closest('.wrapped-carta, [data-carta]')) continue;
          if (c.top < area.top - 1 || c.bottom > area.bottom + 1 || c.left < area.left - 1 || c.right > area.right + 1) fora.push((el.textContent || el.tagName).slice(0, 40));
          if ((el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 4) && getComputedStyle(el).overflow === 'hidden') fora.push(`cortado: ${el.textContent.slice(0, 40)}`);
        }
        return { id: cena.dataset.cena, quantas: document.querySelectorAll('[data-cena]').length, fora };
      });
      if (r.fora.length) falhas.push(`${width}x${height} ${a.rotulo} ${r.id}: ${r.fora.slice(0, 3).join(' | ')}`);
      if (process.env.FOTOS) await p.screenshot({ path: `${SAIDA}/${a.chave.replace(/\W+/g, '-')}-${width}-${String(i).padStart(2, '0')}-${r.id}.png` });
      await p.keyboard.press('ArrowRight');
      // Só mede a próxima depois que ela é a única na tela.
      if (i < total - 1) await p.waitForFunction((id) => { const c = document.querySelectorAll('[data-cena]'); return c.length === 1 && c[0].dataset.cena !== id; }, r.id, { timeout: 5000 });
    }
    await p.keyboard.press('Escape');
    await p.locator('[data-folha=wrapped-artista]').waitFor({ state: 'detached' });
  }
}));
await navegador.close();
console.log(falhas.length ? `${falhas.join('\n')}\n${falhas.length} falha(s)` : `tudo certo: ${artistas.length} artista(s), ${TELAS.length} tamanhos`);
process.exit(falhas.length ? 1 : 0);
