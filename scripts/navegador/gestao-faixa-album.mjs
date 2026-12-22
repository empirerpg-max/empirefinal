// Fase 8, entrega 4a: a tela "Lançar faixa de álbum" do Beta.
//
// Prova o desvio por versão, que nenhuma catraca de código vê:
//   1. no Beta, /empire-play/gestao?acao=faixa-album abre a tela NOVA (e não o modal de hoje);
//   2. na versão anterior, a mesma URL abre o modal de HOJE (a nova nem existe lá);
//   3. no Beta, o resto continua como antes: ?tab=musica&acao=faixa-album é a Gestão de hoje na
//      aba de música (e não `TelaNovaMusica`), que apaga o ?acao= para recarregar não reabrir o
//      modal; ?acao=editar e ?acao=performance são a Gestão (que segue apagando o
//      ?acao=), e sem ?acao= é o painel;
//   4. a decisão NÃO troca de tela: a URL continua com ?acao=faixa-album e a marca continua lá
//      1,5 s depois (aprendizado 58: decisão lida de uma URL que o próprio app apaga);
//   5. recarregar reabre a tela (D4);
//   6. enquanto o perfil não chega, a tela se diz carregando (`aria-busy`): ainda não se sabe o
//      artista, então "nenhuma faixa" seria espera disfarçada de "não tem nada".
//
// Roda nos dois temas: tela do Beta nasce nos dois.
import { BASE_PADRAO, abrirPagina, carregarPlaywright, conferirServidorNoDist, DADOS_PADRAO } from './comum.mjs';

const ARTISTA = 'Artista Teste';
const DADOS = {
  ...DADOS_PADRAO,
  '/api/artistas/meus-nomes': { success: true, data: [ARTISTA] },
  // Sem artista vinculado a Gestão só diz "Vincule um artista".
  '/api/user/me': { success: true, data: { artistName: ARTISTA, associatedArtists: [ARTISTA] } },
  '/api/gestao/faixas-pendentes': { success: true, data: [] },
  '/api/gestao/musicas-em-chart': { success: true, data: [] },
  '/api/editar': { success: true, data: [] },
};

const MARCA = '[data-tela="faixa-album"]';
const URL_FAIXA = '/empire-play/gestao?acao=faixa-album';
const base = BASE_PADRAO;
await conferirServidorNoDist(base);
const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
const falhas = [];
let oks = 0;

async function cena({ tema, versao, url, nome, antes }, medir) {
  const { page, ctx } = await abrirPagina(browser, {
    largura: 390, altura: 844, perfil: 'jogador',
    beta: { modo: 'todos', versao }, dados: DADOS,
  });
  if (tema === 'claro') {
    await ctx.addInitScript(() => {
      try { localStorage.setItem('empire_tema', 'claro'); localStorage.setItem('empire_tema_ativo', 'claro'); } catch {}
    });
  }
  const errosDeConsole = [];
  page.on('pageerror', (e) => errosDeConsole.push(String(e)));
  const pedidos = [];
  page.on('request', (r) => pedidos.push(r.url()));
  const pre = `${tema.padEnd(6)} ${versao.padEnd(8)} ${url}  ${nome}:`;
  const checar = (ok, msg) => { if (ok) { oks++; console.log(`OK   ${pre} ${msg}`); } else falhas.push(`${pre} ${msg}`); };
  try {
    await antes?.(page);
    await page.goto(base + url, { waitUntil: 'domcontentloaded' });
    await medir({ page, checar, pedidos });
  } catch (e) {
    falhas.push(`${pre} o roteiro parou — ${String(e).split('\n')[0]}`);
  }
  if (errosDeConsole.length) falhas.push(`${pre} erro de JavaScript na página — ${errosDeConsole[0]}`);
  await ctx.close();
}

const apareceu = (loc) => loc.waitFor({ timeout: 20000 }).then(() => true, () => false);
const acaoNaUrl = (page) => new URL(page.url()).searchParams.get('acao');
const modalDeHoje = (page) => page.locator('h2:text-is("Lançar Faixa de Álbum")');
/** Espera o ?acao= sair da URL (a Gestão aplicou o atalho); só então dá para conferir o que NÃO veio. */
const esperarSemAcao = (page) =>
  page.waitForFunction(() => !new URLSearchParams(location.search).has('acao'), null, { timeout: 20000 }).then(() => true, () => false);

for (const tema of ['escuro', 'claro']) {
  await cena({ tema, versao: 'beta', url: URL_FAIXA, nome: 'a tela nova' }, async ({ page, checar, pedidos }) => {
    const marca = page.locator(MARCA);
    checar(await apareceu(marca), 'abre a tela NOVA');
    const aos0 = { marca: await marca.count(), acao: acaoNaUrl(page) };
    await page.waitForTimeout(1500);
    const aos1500 = { marca: await marca.count(), acao: acaoNaUrl(page) };
    const igual = (m) => m.marca === 1 && m.acao === 'faixa-album';
    checar(igual(aos0) && igual(aos1500),
      `a decisão não troca de tela — aos 0 ms ${JSON.stringify(aos0)}, aos 1500 ms ${JSON.stringify(aos1500)}`);
    checar((await modalDeHoje(page).count()) === 0, 'o modal de hoje não abre junto');
    checar(pedidos.some((u) => u.includes(`/api/gestao/faixas-pendentes?artista=${encodeURIComponent(ARTISTA)}`)),
      'lê as faixas pendentes do artista do perfil');
    checar((await page.evaluate(() => document.documentElement.classList.contains('tema-claro'))) === (tema === 'claro'),
      `está no tema ${tema}`);
    await page.reload({ waitUntil: 'domcontentloaded' });
    checar(await apareceu(marca) && acaoNaUrl(page) === 'faixa-album', 'recarregar reabre a tela');
  });

  // Perfil lento: segura a resposta de /api/user/me e mede a tela no intervalo.
  let soltarPerfil;
  const perfilPreso = new Promise((ok) => { soltarPerfil = ok; });
  const antes = (page) => page.route('**/api/user/me*', async (rota) => { await perfilPreso; await rota.fallback(); });
  await cena({ tema, versao: 'beta', url: URL_FAIXA, nome: 'perfil lento', antes }, async ({ page, checar, pedidos }) => {
    const marca = page.locator(MARCA);
    await apareceu(marca);
    await page.waitForTimeout(1000);
    const durante = await marca.getAttribute('aria-busy');
    checar(pedidos.some((u) => u.includes('/api/user/me')) && durante === 'true',
      `com o perfil ainda a caminho a tela se diz carregando (aria-busy=${durante})`);
    soltarPerfil();
    checar(await apareceu(page.locator(`${MARCA}[aria-busy="false"]`)), 'chegados o perfil e as faixas, termina de carregar');
  });

  await cena({ tema, versao: 'anterior', url: URL_FAIXA, nome: 'versão anterior' }, async ({ page, checar }) => {
    checar(await apareceu(modalDeHoje(page)), 'abre o modal de hoje');
    checar((await page.locator(MARCA).count()) === 0, 'nenhuma marca nova');
  });

  await cena({ tema, versao: 'beta', url: '/empire-play/gestao?tab=musica&acao=faixa-album', nome: 'o tab vence' }, async ({ page, checar }) => {
    // "Objetivo no Chart" só existe na aba de música; o modal de hoje só existe na Gestão de hoje.
    checar(await apareceu(page.getByText('Objetivo no Chart').first()) && await apareceu(modalDeHoje(page)),
      'continua na tela de música de hoje');
    checar((await page.locator(MARCA).count()) === 0, 'nenhuma marca nova');
    // Ali quem abre é um MODAL: o ?acao= tem de sair da URL, senão recarregar o reabre.
    checar(await esperarSemAcao(page), 'o ?acao= sai da URL');
    await page.reload({ waitUntil: 'domcontentloaded' });
    const voltou = await apareceu(page.getByText('Objetivo no Chart').first());
    await page.waitForTimeout(1500);
    checar(voltou && (await modalDeHoje(page).count()) === 0, 'recarregar não reabre o modal');
  });

  // O título do modal que cada atalho abre: sem ele, uma página em branco passaria pelas ausências.
  for (const [acao, titulo] of [['editar', 'h2:text-is("Editar Lançamentos")'], ['performance', 'h3:text-is("Performance Award")']]) {
    await cena({ tema, versao: 'beta', url: `/empire-play/gestao?acao=${acao}`, nome: 'outro atalho' }, async ({ page, checar }) => {
      checar(await esperarSemAcao(page), 'a Gestão aplica o atalho e o ?acao= sai da URL, como antes');
      await page.waitForTimeout(1000);
      checar(await apareceu(page.locator(titulo)), 'abre o modal desse atalho, na Gestão de hoje');
      checar((await page.locator(MARCA).count()) === 0 && (await page.locator('[data-tela="gestao-inicio"]').count()) === 0,
        'continua na Gestão de hoje (nem a tela nova, nem o painel)');
    });
  }

  await cena({ tema, versao: 'beta', url: '/empire-play/gestao', nome: 'sem acao' }, async ({ page, checar }) => {
    checar(await apareceu(page.locator('[data-tela="gestao-inicio"]')), 'abre o painel');
    checar((await page.locator(MARCA).count()) === 0, 'nenhuma marca nova');
  });
}

await browser.close();
console.log(`\n${oks} OK, ${falhas.length} falha(s)`);
if (falhas.length) {
  for (const f of falhas) console.log(`FALHA ${f}`);
  process.exit(1);
}
