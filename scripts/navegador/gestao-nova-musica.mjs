// Fase 8, entrega 1: a tela "Nova música" do Beta.
//
// Prova três coisas que nenhuma catraca de código vê:
//   1. no Beta, /empire-play/gestao?tab=musica abre a tela NOVA;
//   2. na versão anterior, a mesma URL abre a tela de HOJE (a nova nem existe lá);
//   3. no Beta, todo o resto da Gestão continua sendo a tela de hoje — vídeo, álbum, o
//      painel de entrada e os atalhos ?acao= do Criar não são desta entrega, e mandá-los
//      para a tela nova quebraria o menu Criar.
//
// Roda nos dois temas: tela do Beta nasce nos dois, e um erro de JavaScript que só
// aparecesse no claro passaria batido se o roteiro só olhasse o escuro.
import { BASE_PADRAO, abrirPagina, carregarPlaywright, conferirServidorNoDist, DADOS_PADRAO } from './comum.mjs';

const ARTISTA = 'Artista Teste';
const DADOS = {
  ...DADOS_PADRAO,
  '/api/artistas/meus-nomes': { success: true, data: [ARTISTA] },
  // Sem artista vinculado a Gestão só diz "Vincule um artista" e nada do formulário aparece.
  '/api/user/me': { success: true, data: { artistName: ARTISTA, associatedArtists: [ARTISTA] } },
  // Função: o roteiro troca o catálogo e a falha por cena (Tarefa 5).
  '/api/empire-play/musicas': () => CATALOGO,
  '/api/gestao/musicas-em-chart': { success: true, data: [] },
  '/api/editar': { success: true, data: [] },
};

const CATALOGO = [{ id: 'm1', title: 'Anti Hero', artist: ARTISTA }];
const MARCA = '[data-tela="nova-musica"]';
const base = BASE_PADRAO;
await conferirServidorNoDist(base);
const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
const falhas = [];
let oks = 0;

async function olhar({ tema, versao, url, esperaNova, nota }) {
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
  await page.goto(base + url, { waitUntil: 'domcontentloaded' });

  let achou = false;
  if (esperaNova) {
    achou = await page.locator(MARCA).waitFor({ timeout: 20000 }).then(() => true, () => false);
  } else {
    // Para o caso NEGATIVO não dá para esperar: esperar algo que não vem só gasta o tempo
    // limite. Espera a tela de hoje aparecer e SÓ ENTÃO confere que a marca nova não está lá.
    await page.waitForTimeout(4000);
    achou = (await page.locator(MARCA).count()) > 0;
  }

  const rotulo = `${tema.padEnd(6)} ${versao.padEnd(8)} ${url}`;
  if (achou === esperaNova) {
    oks++;
    console.log(`OK   ${rotulo}  ${nota}`);
  } else {
    falhas.push(`${rotulo}: esperava ${esperaNova ? 'a tela NOVA' : 'a tela de HOJE'} e veio ${achou ? 'a NOVA' : 'a de HOJE'} (${nota})`);
  }
  if (errosDeConsole.length) falhas.push(`${rotulo}: erro de JavaScript na página — ${errosDeConsole[0]}`);
  await ctx.close();
}

for (const tema of ['escuro', 'claro']) {
  await olhar({ tema, versao: 'beta', url: '/empire-play/gestao?tab=musica', esperaNova: true, nota: 'a tela nova do Beta' });
  await olhar({ tema, versao: 'anterior', url: '/empire-play/gestao?tab=musica', esperaNova: false, nota: 'versão anterior: a tela de hoje' });
  await olhar({ tema, versao: 'beta', url: '/empire-play/gestao?tab=video', esperaNova: false, nota: 'vídeo não é desta entrega' });
  await olhar({ tema, versao: 'beta', url: '/empire-play/gestao?tab=album', esperaNova: false, nota: 'álbum não é desta entrega' });
  await olhar({ tema, versao: 'beta', url: '/empire-play/gestao', esperaNova: false, nota: 'o painel de entrada fica como está' });
  await olhar({ tema, versao: 'beta', url: '/empire-play/gestao?acao=editar', esperaNova: false, nota: 'atalho do Criar abre a tela de hoje' });
}

// ---- Tarefa 4: seção "O lançamento" ----------------------------------------------------------
async function secaoLancamento(tema) {
  const { page, ctx } = await abrirPagina(browser, {
    largura: 390, altura: 844, perfil: 'jogador',
    beta: { modo: 'todos', versao: 'beta' }, dados: DADOS,
  });
  if (tema === 'claro') {
    await ctx.addInitScript(() => {
      try { localStorage.setItem('empire_tema', 'claro'); localStorage.setItem('empire_tema_ativo', 'claro'); } catch {}
    });
  }
  const errosDeConsole = [];
  page.on('pageerror', (e) => errosDeConsole.push(String(e)));
  await page.goto(base + '/empire-play/gestao?tab=musica', { waitUntil: 'domcontentloaded' });
  const pre = `${tema.padEnd(6)} O lançamento`;
  const checar = (ok, msg) => { if (ok) { oks++; console.log(`OK   ${pre}  ${msg}`); } else falhas.push(`${pre}: ${msg}`); };
  const tela = page.locator(MARCA);
  await tela.waitFor({ timeout: 20000 }).catch(() => {});
  const linha = (rotulo) => tela.locator('div', { has: page.locator(`small:text-is("${rotulo}")`) }).last();

  // 1. artista do perfil
  const artistaOk = await tela.locator('small:text-is("Artista responsável")').waitFor({ timeout: 8000 }).then(() => true, () => false)
    && (await linha('Artista responsável').innerText().catch(() => '')).includes(ARTISTA);
  checar(artistaOk, 'a linha "Artista responsável" mostra o artista do perfil');

  // 2. tipo de single: folha com 12 opções, escolher AVULSO
  await tela.getByRole('button', { name: 'Editar tipo de single' }).click().catch(() => {});
  const folhaSingle = page.getByRole('dialog', { name: 'Tipo de single' });
  const abriuSingle = await folhaSingle.waitFor({ timeout: 5000 }).then(() => true, () => false);
  const nSingle = abriuSingle ? await folhaSingle.locator('[data-opcao]').count() : 0;
  checar(abriuSingle && nSingle === 12, `folha "Tipo de single" abre com 12 opções (veio ${nSingle})`);
  if (abriuSingle) {
    await folhaSingle.locator('[data-opcao]', { hasText: 'AVULSO' }).first().click().catch(() => {});
    await page.waitForTimeout(600);
  }
  checar((await linha('Tipo de single').innerText().catch(() => '')).includes('AVULSO'), 'escolher "AVULSO" muda a linha');

  // 3. tipo de música: 4 opções
  await tela.getByRole('button', { name: 'Editar tipo de música' }).click().catch(() => {});
  const folhaMusica = page.getByRole('dialog', { name: 'Tipo de música' });
  const abriuMusica = await folhaMusica.waitFor({ timeout: 5000 }).then(() => true, () => false);
  const nMusica = abriuMusica ? await folhaMusica.locator('[data-opcao]').count() : 0;
  checar(abriuMusica && nMusica === 4, `folha "Tipo de música" abre com 4 opções (veio ${nMusica})`);
  if (abriuMusica) {
    await folhaMusica.locator('[data-opcao]', { hasText: 'DUETO' }).first().click().catch(() => {});
    await page.waitForTimeout(600);
  }

  // 4. título com rótulo acessível e a ajuda Certo/Errado
  const campoTitulo = tela.getByRole('textbox', { name: 'Título da música' });
  checar((await campoTitulo.count()) === 1, 'o campo de título tem rótulo acessível');
  const textoTela = await tela.innerText();
  checar(textoTela.includes('Certo:') && textoTela.includes('Errado:'), 'a ajuda "Certo:"/"Errado:" aparece');

  // 5. data real: começa em "definir" e aceita uma data
  checar((await linha('Data real de lançamento').innerText().catch(() => '')).includes('definir'), 'a data real começa em "definir"');
  await tela.getByRole('button', { name: 'Editar data real de lançamento' }).click().catch(() => {});
  const folhaData = page.getByRole('dialog', { name: 'Data real de lançamento' });
  const abriuData = await folhaData.waitFor({ timeout: 5000 }).then(() => true, () => false);
  if (abriuData) {
    await folhaData.locator('input[type="date"]').fill('2020-01-02').catch(() => {});
    await folhaData.getByRole('button', { name: 'Pronto' }).click().catch(() => {});
    await page.waitForTimeout(600);
  }
  checar((await linha('Data real de lançamento').innerText().catch(() => '')).includes('2020'), 'a data escolhida aparece na linha');

  if (errosDeConsole.length) falhas.push(`${pre}: erro de JavaScript na página — ${errosDeConsole[0]}`);
  await ctx.close();
}
for (const tema of ['escuro', 'claro']) await secaoLancamento(tema);

// ---- Tarefa 5: seção "No chart" ---------------------------------------------------------------
async function abrirTela(tema, extra) {
  const { page, ctx } = await abrirPagina(browser, {
    largura: 390, altura: 844, perfil: 'jogador',
    beta: { modo: 'todos', versao: 'beta' }, dados: DADOS,
  });
  if (tema === 'claro') {
    await ctx.addInitScript(() => {
      try { localStorage.setItem('empire_tema', 'claro'); localStorage.setItem('empire_tema_ativo', 'claro'); } catch {}
    });
  }
  if (extra) await extra(page);
  const errosDeConsole = [];
  page.on('pageerror', (e) => errosDeConsole.push(String(e)));
  await page.goto(base + '/empire-play/gestao?tab=musica', { waitUntil: 'domcontentloaded' });
  await page.locator(MARCA).waitFor({ timeout: 20000 }).catch(() => {});
  return { page, ctx, errosDeConsole };
}

async function secaoChart(tema) {
  const pre = `${tema.padEnd(6)} No chart`;
  const checar = (ok, msg) => { if (ok) { oks++; console.log(`OK   ${pre}  ${msg}`); } else falhas.push(`${pre}: ${msg}`); };

  // --- cartões, foco, busca e duplicata ---
  {
    const { page, ctx, errosDeConsole } = await abrirTela(tema);
    const tela = page.locator(MARCA);
    const cartao = (t) => tela.locator('[data-cartao-chart]', { hasText: t });
    const TITULOS = ['Lançamento Novo', 'Substituir Existente', 'Vincular Comentários'];
    const nCartoes = await Promise.all(TITULOS.map((t) => cartao(t).count()));
    checar(nCartoes.every((n) => n === 1), 'os 3 cartões de "Objetivo no Chart" aparecem com os títulos de hoje');
    const pressionados = async () => (await tela.locator('[data-cartao-chart][aria-pressed="true"]').count());
    checar((await pressionados()) === 1 && (await cartao('Lançamento Novo').getAttribute('aria-pressed', { timeout: 2000 }).catch(() => null)) === 'true', 'começa com só "Lançamento Novo" ativo');

    checar((await tela.locator('small:text-is("Foco do lançamento")').count()) === 1, 'em "Lançamento Novo" aparece "Foco do lançamento"');
    checar((await tela.getByText('Qual música você quer substituir?').count()) === 0, 'em "Lançamento Novo" não aparece a busca de música');

    await cartao('Substituir Existente').click().catch(() => {});
    await page.waitForTimeout(300);
    checar((await tela.locator('small:text-is("Foco do lançamento")').count()) === 0, 'em "Substituir Existente" o foco some');
    checar((await tela.locator('small:text-is("Qual música você quer substituir?")').count()) === 1, 'em "Substituir Existente" aparece "Qual música você quer substituir?"');
    checar((await pressionados()) === 1 && (await cartao('Substituir Existente').getAttribute('aria-pressed', { timeout: 2000 }).catch(() => null)) === 'true', 'só "Substituir Existente" fica ativo');
    await cartao('Vincular Comentários').click().catch(() => {});
    await page.waitForTimeout(300);
    checar((await tela.locator('small:text-is("A qual música lançada os comentários devem valer?")').count()) === 1, 'em "Vincular Comentários" a pergunta muda');

    // escolher o foco numa folha
    await cartao('Lançamento Novo').click().catch(() => {});
    await tela.getByRole('button', { name: 'Editar foco do lançamento' }).click().catch(() => {});
    const folhaFoco = page.getByRole('dialog', { name: 'Foco do lançamento' });
    const abriuFoco = await folhaFoco.waitFor({ timeout: 5000 }).then(() => true, () => false);
    if (abriuFoco) {
      await folhaFoco.getByRole('combobox', { name: 'Foco do lançamento' }).selectOption('GLOBAL').catch(() => {});
      await folhaFoco.getByRole('button', { name: 'Pronto' }).click().catch(() => {});
      await page.waitForTimeout(600);
    }
    checar((await tela.locator('div', { has: page.locator('small:text-is("Foco do lançamento")') }).last().innerText().catch(() => '')).includes('Global'), 'escolher o foco na folha grava na linha');

    // duplicata
    await tela.getByRole('textbox', { name: 'Título da música' }).fill('Anti Hero').catch(() => {});
    const botaoTrocar = tela.getByRole('button', { name: 'Na verdade, é pra substituir essa música' });
    const apareceu = await botaoTrocar.waitFor({ timeout: 5000 }).then(() => true, () => false);
    checar(apareceu && (await tela.innerText()).includes(`${ARTISTA} - Anti Hero`), 'título que já existe no catálogo faz surgir o aviso de duplicata, com a música');
    if (apareceu) await botaoTrocar.click().catch(() => {});
    await page.waitForTimeout(400);
    checar((await cartao('Substituir Existente').getAttribute('aria-pressed', { timeout: 2000 }).catch(() => null)) === 'true', 'o botão do aviso troca a opção para "Substituir Existente"');
    const linhaRef = await tela.locator('div', { has: page.locator('small:text-is("Qual música você quer substituir?")') }).last().innerText().catch(() => '');
    checar(linhaRef.includes(`${ARTISTA} - Anti Hero`), 'e já deixa a música escolhida');
    checar((await botaoTrocar.count()) === 0, 'o aviso some depois de trocar');

    // busca na folha: escolher e trocar
    await tela.getByRole('button', { name: 'Trocar música' }).click().catch(() => {});
    const folhaBusca = page.getByRole('dialog', { name: 'Qual música você quer substituir?' });
    const abriuBusca = await folhaBusca.waitFor({ timeout: 5000 }).then(() => true, () => false);
    checar(abriuBusca && (await folhaBusca.getByRole('textbox', { name: 'Buscar música' }).count()) === 1, 'a folha de busca abre com o campo "Buscar música" rotulado');
    await folhaBusca.getByRole('textbox', { name: 'Buscar música' }).fill('zzzz').catch(() => {});
    checar((await folhaBusca.innerText().catch(() => '')).includes('Nenhuma música encontrada'), 'catálogo lido e sem resultado diz "Nenhuma música encontrada"');
    await folhaBusca.getByRole('textbox', { name: 'Buscar música' }).fill('anti').catch(() => {});
    await folhaBusca.locator('[data-musica]').first().click().catch(() => {});
    await page.waitForTimeout(600);
    checar((await tela.innerText()).includes(`${ARTISTA} - Anti Hero`), 'escolher na busca grava a música referenciada');

    if (errosDeConsole.length) falhas.push(`${pre}: erro de JavaScript na página — ${errosDeConsole[0]}`);
    await ctx.close();
  }

  // --- catálogo que NÃO lê: não pode dizer "Nenhuma música encontrada" ---
  {
    let derrubar = true;
    const { page, ctx, errosDeConsole } = await abrirTela(tema, (pg) =>
      pg.route('**/api/empire-play/musicas*', (r) => (derrubar ? r.abort('connectionfailed') : r.fallback())));
    const tela = page.locator(MARCA);
    await tela.locator('[data-cartao-chart]', { hasText: 'Substituir Existente' }).click().catch(() => {});
    await tela.getByRole('button', { name: 'Escolher música' }).click().catch(() => {});
    const folhaBusca = page.getByRole('dialog', { name: 'Qual música você quer substituir?' });
    await folhaBusca.waitFor({ timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(800);
    const retry = folhaBusca.getByRole('button', { name: 'Tentar novamente' });
    checar((await retry.count()) === 1, 'catálogo que falhou: a busca oferece "Tentar novamente"');
    await folhaBusca.getByRole('textbox', { name: 'Buscar música' }).fill('anti').catch(() => {});
    const texto = await folhaBusca.innerText().catch(() => '');
    checar(texto.includes('Não deu para carregar'), 'catálogo que falhou: a busca diz que não deu para ler');
    checar(!texto.includes('Nenhuma música encontrada'), 'catálogo que falhou: NÃO diz "Nenhuma música encontrada"');
    derrubar = false;
    await retry.click().catch(() => {});
    await page.waitForTimeout(800);
    checar((await folhaBusca.locator('[data-musica]').count()) === 1, 'tentar de novo lê o catálogo e mostra a música');
    if (errosDeConsole.length) falhas.push(`${pre}: erro de JavaScript na página — ${errosDeConsole[0]}`);
    await ctx.close();
  }
}
for (const tema of ['escuro', 'claro']) await secaoChart(tema);

await browser.close();
if (falhas.length) {
  console.log(`\n${falhas.length} FALHA(S):`);
  for (const f of falhas) console.log(`  - ${f}`);
  process.exit(1);
}
console.log(`\nTUDO OK: ${oks} verificações — a tela nova só aparece onde deve e as seções O lançamento e No chart funcionam, nos dois temas.`);
