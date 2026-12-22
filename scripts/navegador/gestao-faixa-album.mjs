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
//   6. enquanto o perfil não chega, a região da lista se diz carregando (`aria-busy`; na lista, e não
//      na raiz, para o leitor de tela não esconder a tela inteira): ainda não se sabe o artista,
//      então "nenhuma faixa" seria espera disfarçada de "não tem nada".
//
// E o passo 1, escolher a faixa:
//   7. uma linha por faixa pendente, com título, álbum e o selo "Pendente"; a busca acha por álbum
//      e por título;
//   8. leitura que falha (perfil ou lista) vira recado de erro com "Tentar de novo", nunca "nenhuma
//      faixa"; vazio de verdade e busca sem resultado têm cada um o seu texto;
//   9. duas faixas de mesmo título são duas linhas, e a escolha guarda a linha da planilha certa;
//      trocar de artista derruba a escolha; do passo 2, um voltar leva à lista e outro sai da tela.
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
const LISTA = `${MARCA} [data-regiao="faixas"]`;
const ESCOLHIDA = `${MARCA} [data-bloco="faixa-selecionada"]`;
const VAZIO = 'Nenhuma faixa de álbum pendente pra esse artista.';
const SEM_RESULTADO = 'Nada encontrado com esse termo.';

const OUTRO = 'Outro Artista';
const faixa = (musicaRowIndex, titulo, album) => ({
  musicaRowIndex, titulo, album, tipoSingleAtual: '', tipoMusicaAtual: '', audioUrl: '', capaUrl: '', letra: '', participantes: [], codigoUnico: '',
});
// Duas "Track 1" em álbuns diferentes: a tela tem de andar pela linha da planilha, nunca pelo título.
const FAIXAS = {
  [ARTISTA]: [faixa(7, 'Track 1', 'Álbum Um'), faixa(12, 'Track 1', 'Álbum Dois'), faixa(15, 'Coração Aceso', 'Noites')],
  [OUTRO]: [faixa(30, 'Outra Canção', 'Disco do Outro')],
};
const URL_FAIXA = '/empire-play/gestao?acao=faixa-album';
// Com faixas e com dois artistas vinculados (o seletor de artista só existe com mais de um).
const DADOS_LISTA = {
  ...DADOS,
  '/api/user/me': { success: true, data: { artistName: ARTISTA, associatedArtists: [ARTISTA, OUTRO] } },
  '/api/gestao/faixas-pendentes': (req) => ({ success: true, data: FAIXAS[new URL(req.url()).searchParams.get('artista')] ?? [] }),
};
const base = BASE_PADRAO;
await conferirServidorNoDist(base);
const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
const falhas = [];
let oks = 0;

async function cena({ tema, versao, url, nome, antes, dados = DADOS }, medir) {
  const { page, ctx } = await abrirPagina(browser, {
    largura: 390, altura: 844, perfil: 'jogador',
    beta: { modo: 'todos', versao }, dados,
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
const linhas = (page) => page.locator(`${LISTA} [data-faixa]`);
const textos = async (loc) => (await loc.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
const sumiu = (loc) => loc.waitFor({ state: 'detached', timeout: 10000 }).then(() => true, () => false);
/**
 * Alvo de toque: o menor lado de cada um dos elementos tem de ter 44 px. Mede o tamanho de layout
 * (`offset*`), que a escala da animação de entrada da folha não encolhe.
 */
async function alvos(loc) {
  const caixas = await loc.evaluateAll((els) => els.map((el) => Math.min(el.offsetWidth, el.offsetHeight)));
  return { ok: caixas.length > 0 && caixas.every((v) => v >= 44), caixas: JSON.stringify(caixas) };
}
const mesmaUrl = (page) => new URL(page.url()).pathname === '/empire-play/gestao' && acaoNaUrl(page) === 'faixa-album';
const botaoArtista = (page) => page.locator(`${MARCA} button[aria-label="Trocar artista"]`);
async function trocarArtista(page, nome) {
  await botaoArtista(page).click();
  await page.locator(`[data-folha="artista"] [data-opcao="${nome}"]`).click();
  await sumiu(page.locator('[data-folha="artista"]'));
}
/** Entra na tela vindo do painel, para haver para onde o "voltar" sair. */
async function abrirPeloPainel(page) {
  await page.goto(base + URL_FAIXA, { waitUntil: 'domcontentloaded' });
  await apareceu(linhas(page).first());
}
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

  await cena({ tema, versao: 'beta', url: '/empire-play/gestao', nome: 'a lista', dados: DADOS_LISTA }, async ({ page, checar }) => {
    await abrirPeloPainel(page);
    const lidas = await textos(linhas(page));
    const esperadas = FAIXAS[ARTISTA];
    checar(lidas.length === 3 && esperadas.every((f, i) => lidas[i].includes(f.titulo) && lidas[i].includes(f.album) && /pendente/i.test(lidas[i])),
      `uma linha por faixa pendente, com título, álbum e o selo "Pendente" — ${JSON.stringify(lidas)}`);
    const t = await alvos(linhas(page));
    checar(t.ok, `linhas com alvo de 44 px — ${t.caixas}`);
    const campo = page.getByLabel('Buscar faixa ou álbum');
    const tc = await alvos(campo);
    checar(tc.ok, `campo de busca com alvo de 44 px — ${tc.caixas}`);
    for (const [termo, por, achada] of [['noites', 'álbum', 'Coração Aceso'], ['coracao', 'título', 'Coração Aceso'], ['dois', 'álbum', 'Álbum Dois']]) {
      await campo.fill(termo);
      const r = await textos(linhas(page));
      checar(r.length === 1 && r[0].includes(achada), `a busca por ${por} ("${termo}") acha — ${JSON.stringify(r)}`);
    }
    await campo.fill('zzz');
    checar(await apareceu(page.getByText(SEM_RESULTADO)) && (await linhas(page).count()) === 0 && (await page.getByText(VAZIO).count()) === 0,
      'busca sem resultado diz que nada foi encontrado (e não que não há faixa)');
    await campo.fill('');

    // Duas "Track 1": escolher a segunda guarda a linha DELA (12), não a da primeira (7).
    await linhas(page).filter({ hasText: 'Álbum Dois' }).click();
    const bloco = page.locator(ESCOLHIDA);
    await apareceu(bloco);
    const linha = await bloco.getAttribute('data-faixa-linha');
    const dito = (await textos(bloco)).join(' ');
    checar(linha === '12' && dito.includes('Track 1') && dito.includes('Álbum Dois') && !dito.includes('Álbum Um'),
      `escolher a segunda "Track 1" guarda a linha dela — linha=${linha}, "${dito}"`);
    checar((await linhas(page).count()) === 0, 'no passo 2 a lista sai da tela');
    const tv = await alvos(page.getByRole('button', { name: 'Escolher outra faixa' }));
    checar(tv.ok, `"Escolher outra faixa" com alvo de 44 px — ${tv.caixas}`);

    await page.goBack();
    checar(await sumiu(bloco) && await apareceu(linhas(page).first()) && mesmaUrl(page),
      `do passo 2, um voltar volta à lista, na mesma URL — ${page.url()}`);
    await page.goBack();
    checar(await sumiu(page.locator(MARCA)), `outro voltar sai da tela — ${page.url()}`);
  });

  // O botão da tela consome a entrada do histórico: depois dele, um voltar já sai da tela.
  await cena({ tema, versao: 'beta', url: '/empire-play/gestao', nome: 'escolher outra', dados: DADOS_LISTA }, async ({ page, checar }) => {
    await abrirPeloPainel(page);
    await linhas(page).first().click();
    await apareceu(page.locator(ESCOLHIDA));
    await page.getByRole('button', { name: 'Escolher outra faixa' }).click();
    checar(await sumiu(page.locator(ESCOLHIDA)) && await apareceu(linhas(page).first()) && mesmaUrl(page), '"Escolher outra faixa" volta à lista');
    await page.waitForTimeout(500);
    await page.goBack();
    checar(await sumiu(page.locator(MARCA)), `e não deixa entrada órfã: um voltar sai da tela — ${page.url()}`);
  });

  await cena({ tema, versao: 'beta', url: '/empire-play/gestao', nome: 'trocar de artista', dados: DADOS_LISTA }, async ({ page, checar }) => {
    await abrirPeloPainel(page);
    const bloco = page.locator(ESCOLHIDA);
    await linhas(page).first().click();
    await apareceu(bloco);
    const ta = await alvos(botaoArtista(page));
    checar(ta.ok, `o botão do artista tem alvo de 44 px — ${ta.caixas}`);

    await botaoArtista(page).click();
    const folha = page.locator('[data-folha="artista"]');
    await apareceu(folha);
    const to = await alvos(folha.locator('[data-opcao]'));
    checar(to.ok, `opções da folha com alvo de 44 px — ${to.caixas}`);
    await page.goBack();
    checar(await sumiu(folha) && (await bloco.count()) === 1, 'com a folha aberta, um voltar fecha só a folha');

    await trocarArtista(page, ARTISTA);
    await page.waitForTimeout(500);
    checar((await bloco.count()) === 1, 'escolher o mesmo artista não derruba a faixa');

    await trocarArtista(page, OUTRO);
    checar(await sumiu(bloco), 'trocar de artista derruba a faixa escolhida');
    await apareceu(linhas(page).first());
    const doOutro = await textos(linhas(page));
    checar(doOutro.length === 1 && doOutro[0].includes('Outra Canção'), `e mostra as faixas do outro — ${JSON.stringify(doOutro)}`);
    await trocarArtista(page, ARTISTA);
    await apareceu(linhas(page).first());
    await page.waitForTimeout(500);
    checar((await bloco.count()) === 0 && (await linhas(page).count()) === 3, 'voltar ao artista anterior não ressuscita a escolha');
    checar(mesmaUrl(page), 'a URL continua a mesma');
    await page.goBack();
    checar(await sumiu(page.locator(MARCA)), `nenhuma entrada órfã: um voltar sai da tela — ${page.url()}`);
  });

  await cena({ tema, versao: 'beta', url: URL_FAIXA, nome: 'vazio de verdade' }, async ({ page, checar }) => {
    checar(await apareceu(page.getByText(VAZIO)), 'sem faixa pendente, diz que não há nenhuma pra esse artista');
    checar((await page.getByRole('alert').count()) === 0 && (await page.getByText(SEM_RESULTADO).count()) === 0, 'sem recado de erro');
    checar((await botaoArtista(page).count()) === 0, 'com um artista só, não há o que trocar');
  });

  // Falha ligada e desligada DE FORA (nunca "só na primeira chamada": a segunda leitura esconderia o defeito).
  for (const [rotaApi, oQue, resposta] of [
    ['**/api/gestao/faixas-pendentes*', 'lista com 500', { status: 500, body: { success: false, error: 'x' } }],
    ['**/api/gestao/faixas-pendentes*', 'lista com success:false', { status: 200, body: { success: false, error: 'x' } }],
    ['**/api/user/me*', 'perfil com 500', { status: 500, body: { success: false, error: 'x' } }],
    ['**/api/user/me*', 'perfil com success:false', { status: 200, body: { success: false, error: 'x' } }],
  ]) {
    const controle = { falhar: true };
    const antes = (page) => page.route(rotaApi, (rota) => (controle.falhar
      ? rota.fulfill({ status: resposta.status, contentType: 'application/json', body: JSON.stringify(resposta.body) })
      : rota.fallback()));
    await cena({ tema, versao: 'beta', url: URL_FAIXA, nome: oQue, antes, dados: DADOS_LISTA }, async ({ page, checar }) => {
      const erro = page.locator(`${LISTA} [role="alert"]`);
      const deNovo = page.locator(`${LISTA}`).getByRole('button', { name: 'Tentar de novo' });
      await page.locator(MARCA).waitFor({ timeout: 20000 });
      const temErro = await apareceu(erro);
      checar(temErro && (await deNovo.count()) === 1, 'vira recado de erro com "Tentar de novo"');
      checar((await page.getByText(VAZIO).count()) === 0 && (await page.getByText(SEM_RESULTADO).count()) === 0, 'e nunca "nenhuma faixa"');
      const t = await alvos(deNovo);
      checar(t.ok, `"Tentar de novo" com alvo de 44 px — ${t.caixas}`);
      await deNovo.click();
      await page.waitForTimeout(800);
      checar((await erro.count()) === 1 && (await page.getByText(VAZIO).count()) === 0, 'tentando de novo com a falha ligada, continua o erro');
      controle.falhar = false;
      await deNovo.click();
      checar(await apareceu(linhas(page).first()) && (await linhas(page).count()) === 3 && (await erro.count()) === 0,
        'desligada a falha, "Tentar de novo" traz a lista');
    });
  }

  // Perfil lento: segura a resposta de /api/user/me e mede a tela no intervalo.
  let soltarPerfil;
  const perfilPreso = new Promise((ok) => { soltarPerfil = ok; });
  const antes = (page) => page.route('**/api/user/me*', async (rota) => { await perfilPreso; await rota.fallback(); });
  await cena({ tema, versao: 'beta', url: URL_FAIXA, nome: 'perfil lento', antes }, async ({ page, checar, pedidos }) => {
    const lista = page.locator(LISTA);
    await apareceu(lista);
    await page.waitForTimeout(1000);
    const durante = await lista.getAttribute('aria-busy').catch(() => null);
    checar(pedidos.some((u) => u.includes('/api/user/me')) && durante === 'true',
      `com o perfil ainda a caminho a lista se diz carregando (aria-busy=${durante})`);
    checar((await page.getByText(VAZIO).count()) === 0 && (await page.locator(MARCA).getAttribute('aria-busy')) === null,
      'enquanto carrega não diz "nenhuma faixa", e a raiz da tela não se marca ocupada');
    soltarPerfil();
    checar(await apareceu(page.locator(`${LISTA}[aria-busy="false"]`)), 'chegados o perfil e as faixas, termina de carregar');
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
