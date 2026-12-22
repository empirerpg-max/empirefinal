// Links diretos da fase 2+3 (spec 5.1) nas DUAS versões: nenhum link antigo pode quebrar.
//
//   node scripts/navegador/links-2-3.mjs        (BASE padrão :8799)
//
// Para cada link abre a URL com a versão anterior e com o Beta (jogador, 390 px) e confere o caminho
// final (e a search) depois dos desvios, sem erro de página e com a tela desenhada (nada em branco).
// `anterior`/`beta`: caminho+search esperados no fim; omitido = o mesmo da entrada.
import { carregarPlaywright, abrirPagina, BASE_PADRAO } from './comum.mjs';
import { DADOS_MEDIR } from './medir-pedidos.mjs';

const LINKS = [
  // Ficam iguais nas duas versões.
  // `pagina`: no Beta abre a página nova do lançamento (tipo dado); na versão anterior ela nunca aparece (Fórum de hoje).
  { url: '/empire-play/forum?tab=albuns&id=7', pagina: 'album' },
  { url: '/empire-play/forum?tab=musicas&id=abc', pagina: 'musica' },
  { url: '/empire-play/forum?tab=videos&id=abc', pagina: 'video' },
  { url: '/empire-play/forum?tab=albuns&id=abc', pagina: 'album' },
  { url: '/empire-play/forum?tab=musicas&id=nao-existe', pagina: 'musica', naoExiste: true },
  { url: '/album/a1' },
  { url: '/charts?tab=hot100' },
  { url: '/charts' },
  { url: '/empire-play' },
  { url: '/social?postId=p1' },
  { url: '/tours/teste?id=t1' },
  { url: '/artistas?filter=Artista%20Teste' },
  { url: '/artistas' },
  { url: '/empire-play/gestao?nome=Artista%20Teste' },
  { url: '/empire-play/gestao/album-antigo?id=a1' },
  { url: '/acoes/album?nome=Artista%20Teste' },
  { url: '/empire-play/playlists/pl1' },
  { url: '/empire-play/albuns-antigos/a1' },
  // Tela de hoje (anterior) × tela nova (Beta).
  { url: '/empire-play/musicas', beta: '/empire-play/buscar?tipo=musicas' },
  { url: '/empire-play/videos', beta: '/empire-play/buscar?tipo=videos' },
  { url: '/empire-play/albuns', beta: '/empire-play/buscar?tipo=albuns' },
  { url: '/empire-play/albuns-antigos', beta: '/empire-play/buscar?tipo=albuns' },
  { url: '/albuns', beta: '/empire-play/buscar?tipo=albuns' },
  { url: '/empire-play/playlists', beta: '/empire-play/biblioteca' },
  // Rotas novas: a versão anterior cai na tela de hoje equivalente.
  { url: '/empire-play/buscar?tipo=musicas', anterior: '/empire-play/musicas' },
  { url: '/empire-play/buscar?tipo=videos', anterior: '/empire-play/videos' },
  { url: '/empire-play/buscar?tipo=albuns', anterior: '/empire-play/albuns' },
  { url: '/empire-play/buscar?tipo=artistas', anterior: '/artistas' },
  { url: '/empire-play/buscar', anterior: '/empire-play' },
  { url: '/empire-play/buscar?tipo=xyz', anterior: '/empire-play', beta: '/empire-play/buscar?tipo=tudo' },
  { url: '/empire-play/biblioteca', anterior: '/empire-play/playlists' },
  { url: '/empire-play/genero/pop', anterior: '/empire-play' },
  // Álbum antigo não tem tópico no Fórum (outra API): nas duas versões vai para a tela de álbum antigo de hoje.
  { url: '/empire-play/album/antigo-a1', anterior: '/empire-play/albuns-antigos/a1', beta: '/empire-play/albuns-antigos/a1' },
  { url: '/empire-play/album/abc', anterior: '/empire-play/forum?tab=albuns&id=abc', pagina: 'album' },
  { url: '/meus-lancamentos', anterior: '/empire-play' },
];

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
let falhas = 0;
const inv = (id) => console.log(`INV ${id}`);
// Caminho final sem barra no fim + params (valores sem aspas: o fórum regrava id="7").
const partes = (u) => { const x = new URL(u, 'http://x'); return { p: x.pathname.replace(/\/+$/, ''), q: Object.fromEntries([...x.searchParams].map(([k, v]) => [k, v.replace(/^"|"$/g, '')])) }; };
// Confere: mesmo caminho e todo param esperado presente (o app pode acrescentar padrões, ex.: ?filter=all).
const confere = (fim, esp) => { const f = partes(fim), e = partes(esp); return f.p === e.p && Object.entries(e.q).every(([k, v]) => f.q[k] === v); };
try {
  for (const versao of ['anterior', 'beta']) {
    for (const l of LINKS) {
      const { page, ctx, erros } = await abrirPagina(browser, { largura: 390, perfil: 'jogador', beta: { modo: 'todos', versao }, dados: DADOS_MEDIR });
      let motivo = '';
      try {
        await page.goto(BASE_PADRAO + l.url);
        const esperado = l[versao] ?? l.url;
        // Espera o desvio (replace) acontecer.
        const t0 = Date.now();
        while (!confere(page.url(), esperado) && Date.now() - t0 < 8000) await page.waitForTimeout(200);
        await page.waitForTimeout(800);
        if (!confere(page.url(), esperado)) motivo = `foi parar em ${decodeURI(page.url().replace(BASE_PADRAO, ''))}, esperava ${esperado}`;
        // A tela pode ainda estar hidratando (pedaço lazy): dá até 6 s para desenhar algo.
        const medirTexto = () => page.evaluate(() => document.body.innerText.trim().length + document.querySelectorAll('[data-tela]').length);
        let texto = await medirTexto();
        for (let i = 0; i < 30 && texto === 0; i++) { await page.waitForTimeout(200); texto = await medirTexto(); }
        if (!motivo && texto === 0) motivo = 'tela em branco ' + JSON.stringify(erros.slice(0, 2));
        if (!motivo && l.pagina) {
          const sel = `[data-tela="lancamento"][data-tipo="${l.pagina}"]`;
          if (versao === 'beta') {
            const t1 = Date.now();
            while (!(await page.locator(sel).count()) && Date.now() - t1 < 6000) await page.waitForTimeout(200);
            if (!(await page.locator(sel).count())) motivo = 'a página nova do lançamento não abriu no Beta';
            else if (l.naoExiste && !(await page.getByText('Tópico não encontrado').first().isVisible().catch(() => false))) motivo = 'id inexistente sem "Tópico não encontrado"';
            else if (/\/forum\?/.test(l.url) && l.url.includes('id=abc')) inv('TP-20');
          } else if (await page.locator('[data-tela="lancamento"]').count()) motivo = 'a página nova apareceu na versão anterior';
        }
        const graves = erros.filter((e) => e.startsWith('pageerror'));
        if (!motivo && graves.length) motivo = graves[0];
      } catch (e) { motivo = String(e.message).slice(0, 160); }
      console.log(`${motivo ? 'FALHA' : 'OK   '} [${versao}] ${l.url}${motivo ? '  → ' + motivo : ''}`);
      if (motivo) falhas++;
      await ctx.close();
    }
  }
} finally { await browser.close(); }
console.log(falhas ? `links: ${falhas} falha(s)` : `links: ${LINKS.length * 2} conferidos, todos OK`);
process.exit(falhas ? 1 : 0);
