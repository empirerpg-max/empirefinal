// Fase 8, entrega 1: a tela "Nova música" do Beta.
//
// Prova três coisas que nenhuma catraca de código vê:
//   1. no Beta, /empire-play/gestao?tab=musica abre a tela NOVA;
//   2. na versão anterior, a mesma URL abre a tela de HOJE (a nova nem existe lá);
//   3. a tela de música não aparece fora de ?tab=musica: vídeo e álbum têm telas próprias (gestao-novo-video.mjs e
//      gestao-novo-album.mjs), e o painel de entrada tem tela própria (gestao-painel.mjs); os atalhos ?acao= do Criar continuam na tela de hoje — mandá-los
//      para a tela nova quebraria o menu Criar.
//
// Roda nos dois temas: tela do Beta nasce nos dois, e um erro de JavaScript que só
// aparecesse no claro passaria batido se o roteiro só olhasse o escuro.
import { Buffer } from 'node:buffer';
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
  await olhar({ tema, versao: 'beta', url: '/empire-play/gestao?tab=video', esperaNova: false, nota: 'vídeo tem tela própria (marca novo-video); a de música não aparece lá' });
  await olhar({ tema, versao: 'beta', url: '/empire-play/gestao?tab=album', esperaNova: false, nota: 'álbum tem tela própria (marca novo-album); a de música não aparece lá' });
  await olhar({ tema, versao: 'beta', url: '/empire-play/gestao', esperaNova: false, nota: 'o painel de entrada tem tela própria (marca gestao-inicio); a de música não aparece lá' });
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

// ---- Tarefa 6: seções "Quem participa" e "Extras" ---------------------------------------------
async function secaoParticipantes(tema) {
  const pre = `${tema.padEnd(6)} Participantes e extras`;
  const checar = (ok, msg) => { if (ok) { oks++; console.log(`OK   ${pre}  ${msg}`); } else falhas.push(`${pre}: ${msg}`); };
  const { page, ctx, errosDeConsole } = await abrirTela(tema);
  const tela = page.locator(MARCA);
  const campo = (n) => tela.getByRole('textbox', { name: `Artista participante #${n}`, exact: true });
  const camposTodos = () => tela.getByRole('textbox', { name: /^Artista participante #\d+$/ });
  const adicionar = tela.getByRole('button', { name: 'Adicionar participante' });
  const lixeiras = () => tela.getByRole('button', { name: /^Remover artista participante #\d+$/ });

  // Pelo `aria-label` da <section>, não pelo innerText: o título da seção é maiúsculo por CSS
  // (`uppercase`), então innerText devolve "QUEM PARTICIPA" e a comparação por texto falha.
  const secao = (t) => tela.locator(`section[aria-label="${t}"]`);
  const texto0 = await tela.innerText();
  checar((await secao('Quem participa').count()) === 1 && (await secao('Extras').count()) === 1, 'as seções "Quem participa" e "Extras" existem');
  checar(!texto0.includes('Em construção.'), 'nenhuma seção continua em construção');

  checar((await camposTodos().count()) === 1 && (await campo(2).count()) === 1, 'começa com 1 campo, "Artista participante #2"');
  checar((await lixeiras().count()) === 0, 'com um campo só não há lixeira');
  checar((await adicionar.count()) === 1, 'o botão "Adicionar participante" aparece');

  // `ArtistaParticipanteInput` abre a lista de sugestões ao digitar, e ela cobre o botão
  // "Adicionar participante" logo abaixo. Uma pessoa fecha a lista (toca fora, Esc) antes de
  // seguir; o roteiro precisa fazer o mesmo, senão clica na lista e nada acontece.
  const preencher = async (n, v) => {
    await campo(n).fill(v).catch(() => {});
    await page.keyboard.press('Escape').catch(() => {});
    await page.waitForTimeout(150);
  };
  await preencher(2, 'Fulano Teste');
  for (let i = 0; i < 4; i++) await adicionar.click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(300);
  checar((await camposTodos().count()) === 5, 'adicionar quatro vezes chega a 5 campos');
  const nomes = await Promise.all([2, 3, 4, 5, 6].map((n) => campo(n).count()));
  checar(nomes.every((n) => n === 1), 'cada campo tem o nome acessível numerado (#2 a #6)');
  checar((await adicionar.count()) === 0, 'com 5 campos o botão "Adicionar participante" some');
  checar((await campo(2).inputValue().catch(() => '')) === 'Fulano Teste', 'adicionar não apaga o que já foi digitado');
  checar((await lixeiras().count()) === 5, 'com mais de um campo cada linha tem lixeira com nome acessível');

  await preencher(3, 'Segundo');
  await preencher(4, 'Terceiro');
  await tela.getByRole('button', { name: 'Remover artista participante #3', exact: true }).click().catch(() => {});
  await page.waitForTimeout(300);
  checar((await camposTodos().count()) === 4, 'a lixeira tira só aquela linha');
  checar((await campo(3).inputValue().catch(() => '')) === 'Terceiro', 'as linhas de baixo sobem e se renumeram');
  checar((await adicionar.count()) === 1, 'abaixo de 5 campos o botão "Adicionar participante" volta');
  for (let i = 0; i < 3; i++) await lixeiras().first().click().catch(() => {});
  await page.waitForTimeout(300);
  checar((await camposTodos().count()) === 1 && (await lixeiras().count()) === 0, 'removendo até sobrar 1, a lixeira some e o campo fica');

  // letra
  const letra = tela.getByRole('textbox', { name: 'Letra da música (opcional)', exact: true });
  checar((await letra.count()) === 1 && (await letra.evaluate((n) => n.tagName).catch(() => '')) === 'TEXTAREA', 'a letra é uma área de texto rotulada e opcional');
  checar((await letra.getAttribute('placeholder').catch(() => '')) === 'Cole aqui a letra completa da música...', 'a letra tem o placeholder de hoje');
  await letra.fill('linha 1\nlinha 2').catch(() => {});
  checar((await letra.inputValue().catch(() => '')) === 'linha 1\nlinha 2', 'a letra aceita texto');

  // botões do tópico (Shop/Info/Visual)
  const textoFim = await tela.innerText();
  checar(/bot[õo]es do t[óo]pico/i.test(textoFim) && /Shop/i.test(textoFim), 'os botões do tópico (Shop e companhia) aparecem na seção Extras');

  if (errosDeConsole.length) falhas.push(`${pre}: erro de JavaScript na página — ${errosDeConsole[0]}`);
  await ctx.close();
}
for (const tema of ['escuro', 'claro']) await secaoParticipantes(tema);

// ---- Tarefa 7: seção "Arquivos" --------------------------------------------------------------
async function secaoArquivos(tema) {
  const pre = `${tema.padEnd(6)} Arquivos`;
  const checar = (ok, msg) => { if (ok) { oks++; console.log(`OK   ${pre}  ${msg}`); } else falhas.push(`${pre}: ${msg}`); };
  const { page, ctx, errosDeConsole } = await abrirTela(tema);
  const tela = page.locator(MARCA);
  // O título da seção é maiúsculo por CSS: achar pelo aria-label, nunca por innerText.
  checar((await tela.locator('section[aria-label="Arquivos"]').count()) === 1, 'a seção "Arquivos" existe');
  checar(!(await tela.innerText()).includes('Em construção.'), 'nada mais diz "Em construção."');

  const link = tela.getByLabel('Áudio: link do YouTube ou Drive (opcional)', { exact: true });
  checar((await link.count()) === 1, 'o campo de link tem o nome acessível');
  checar((await link.getAttribute('placeholder').catch(() => '')) === 'Cole o Link (YouTube, Google Drive, MP3 URL) ou selecione abaixo', 'o campo de link tem o placeholder de hoje');
  await link.fill('https://youtu.be/abc').catch(() => {});
  checar((await link.inputValue().catch(() => '')) === 'https://youtu.be/abc', 'o campo de link aceita texto');

  const capa = page.getByLabel('Selecionar a capa', { exact: true });
  checar((await capa.count()) === 1, 'o campo de capa tem o nome acessível "Selecionar a capa"');
  checar((await tela.locator('img[alt="Capa escolhida"]').count()) === 0, 'sem capa escolhida não há miniatura');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  await capa.setInputFiles({ name: 'capa.jpg', mimeType: 'image/jpeg', buffer: png }).catch(() => {});
  await page.waitForTimeout(300);
  checar((await tela.locator('img[alt="Capa escolhida"]').count()) === 1, 'escolher a capa mostra a miniatura');

  const audio = page.getByLabel('Selecionar o arquivo de áudio', { exact: true });
  checar((await audio.count()) === 1, 'o campo de áudio tem o nome acessível "Selecionar o arquivo de áudio"');
  await audio.setInputFiles({ name: 'audio.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from([0x49, 0x44, 0x33, 0, 0, 0]) }).catch(() => {});
  await page.waitForTimeout(300);
  checar((await tela.innerText()).includes('Selecionado: audio.mp3'), 'escolher o áudio mostra "Selecionado: audio.mp3"');
  await tela.getByRole('button', { name: 'Tirar o arquivo de áudio', exact: true }).click().catch(() => {});
  await page.waitForTimeout(300);
  checar(!(await tela.innerText()).includes('Selecionado: audio.mp3'), '"Tirar o arquivo de áudio" apaga a seleção');

  checar(errosDeConsole.length === 0, `nenhum erro de JavaScript na página${errosDeConsole.length ? ' — ' + errosDeConsole[0] : ''}`);
  await ctx.close();
}
for (const tema of ['escuro', 'claro']) await secaoArquivos(tema);

// ---- Tarefa 8: Publicar (duplo aviso, POST, trava de dois toques, barra, upload que falha) ----
const PNG1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const PASTA_CAPTURAS = '/tmp/claude-0/s/253496071027/scratchpad/fase8';
const RESPOSTA_OK = { status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { codigoUnico: 'EMP001' } }) };

async function secaoPublicar(tema) {
  const pre = `${tema.padEnd(6)} Publicar`;
  const checar = (ok, msg) => { if (ok) { oks++; console.log(`OK   ${pre}  ${msg}`); } else falhas.push(`${pre}: ${msg}`); };
  const publicar = (tela) => tela.getByRole('button', { name: /^Publica(r|ndo…)$/ });
  const escolherFoco = async (page, tela) => {
    await tela.getByRole('button', { name: 'Editar foco do lançamento' }).click().catch(() => {});
    const folhaFoco = page.getByRole('dialog', { name: 'Foco do lançamento' });
    await folhaFoco.waitFor({ timeout: 5000 }).catch(() => {});
    await folhaFoco.getByRole('combobox', { name: 'Foco do lançamento' }).selectOption('GLOBAL').catch(() => {});
    await folhaFoco.getByRole('button', { name: 'Pronto' }).click().catch(() => {});
    await page.waitForTimeout(600);
  };
  const folhaConfirmar = (page) => page.getByRole('dialog', { name: 'Confirmar publicação' });
  const abrirResumo = async (page, tela) => {
    await publicar(tela).click().catch(() => {});
    await folhaConfirmar(page).waitFor({ timeout: 5000 }).catch(() => {});
  };
  const rotaMusica = (corpos, atraso = 0) => async (pg) => {
    // Gravar o foco depois de criada a música (sem isto o POST cai no servidor local e o aviso de "foco não salvo" aparece).
    await pg.route('**/api/musica-foco', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) }));
    await pg.route('**/api/gestao/musica', async (r) => {
      if (r.request().method() !== 'POST') return r.fallback();
      corpos.push(JSON.parse(r.request().postData() || '{}'));
      if (atraso) await new Promise((ok) => setTimeout(ok, atraso));
      await r.fulfill(RESPOSTA_OK);
    });
  };

  // Cena 1 — validação: título vazio não abre o resumo
  {
    const { page, ctx, errosDeConsole } = await abrirTela(tema);
    const tela = page.locator(MARCA);
    await publicar(tela).click().catch(() => {});
    await page.waitForTimeout(500);
    const alerta = await tela.getByRole('alert').innerText().catch(() => '');
    checar(alerta.includes('Informe o Título da Música.'), 'título vazio: Publicar mostra "Informe o Título da Música."');
    checar((await folhaConfirmar(page).count()) === 0, 'título vazio: a folha "Confirmar publicação" não abre');
    checar(errosDeConsole.length === 0, `cena 1 sem erro de JavaScript${errosDeConsole.length ? ' — ' + errosDeConsole[0] : ''}`);
    await ctx.close();
  }

  // Cena 2 — o resumo e o POST
  {
    const corpos = [];
    const { page, ctx, errosDeConsole } = await abrirTela(tema, rotaMusica(corpos));
    const tela = page.locator(MARCA);
    await tela.getByRole('textbox', { name: 'Título da música' }).fill('Faixa Nova');
    await escolherFoco(page, tela);
    await abrirResumo(page, tela);
    const folha = folhaConfirmar(page);
    const txt = await folha.innerText().catch(() => '');
    const ROTULOS = ['Artista Responsável', 'Título', 'Tipo de Single', 'Tipo de Música', 'Objetivo no Chart', 'Foco do lançamento'];
    checar(ROTULOS.every((r) => txt.includes(r)), `o resumo mostra os 6 rótulos${ROTULOS.every((r) => txt.includes(r)) ? '' : ' — veio: ' + txt.replace(/\n/g, ' | ')}`);
    checar((await folha.getByRole('button', { name: 'Publicar agora' }).count()) === 1 && (await folha.getByRole('button', { name: 'Voltar e revisar' }).count()) === 1, 'a folha tem "Publicar agora" e "Voltar e revisar"');
    await folha.getByRole('button', { name: 'Publicar agora' }).click().catch(() => {});
    await page.waitForTimeout(1500);
    checar(corpos.length === 1, `exatamente 1 POST (veio ${corpos.length})`);
    const { nomeJogador, jogadorId, ...corpo } = corpos[0] || {};
    const esperado = { opcaoChart: 'a) Registrar essa música em chart', tituloMusica: 'Artista Teste - Faixa Nova',
      nomeMusica: 'Faixa Nova', artistaPrincipal: 'Artista Teste', participantes: [],
      tipoSingle: 'LEAD SINGLE', tipoMusica: 'SOLO', capaUrl: '', mediaUrl: '', letra: '', musicaReferencia: '' };
    const chaves = [...new Set([...Object.keys(esperado), ...Object.keys(corpo)])];
    const difs = chaves.filter((k) => JSON.stringify(corpo[k]) !== JSON.stringify(esperado[k]));
    checar(difs.length === 0, `o corpo do POST bate campo a campo${difs.length ? ' — diferem: ' + difs.map((k) => `${k}=${JSON.stringify(corpo[k])}`).join(', ') : ''}`);
    checar(!('dataLancamento' in corpo), 'sem data antiga, "dataLancamento" não vai no corpo');
    checar((await tela.getByRole('status').innerText().catch(() => '')).includes('Lançamento de Música publicado com sucesso!'), 'a mensagem de sucesso aparece');
    checar((await tela.getByRole('textbox', { name: 'Título da música' }).inputValue().catch(() => 'x')) === '', 'o título fica vazio depois de publicar');
    checar((await tela.getByRole('alert').count()) === 0, 'sem alerta de erro depois de publicar');
    checar(errosDeConsole.length === 0, `cena 2 sem erro de JavaScript${errosDeConsole.length ? ' — ' + errosDeConsole[0] : ''}`);
    await ctx.close();
  }

  // Cena 3 — dois toques, um POST
  {
    const corpos = [];
    const { page, ctx, errosDeConsole } = await abrirTela(tema, rotaMusica(corpos, 1500));
    const tela = page.locator(MARCA);
    await tela.getByRole('textbox', { name: 'Título da música' }).fill('Faixa Nova');
    await escolherFoco(page, tela);
    await abrirResumo(page, tela);
    const folha = folhaConfirmar(page);
    // Dois toques REAIS no "Publicar agora", no mesmo instante e com o botão ainda na tela (o `click()` extra em
    // "Publicar" só reabria o resumo e nunca podia mandar um 2º POST — a verificação anterior não conseguia falhar).
    const tocados = await folha.getByRole('button', { name: 'Publicar agora' }).evaluate((el) => { el.click(); el.click(); return el.isConnected; });
    checar(tocados, 'o botão "Publicar agora" ainda estava na tela para o 2º toque');
    await page.waitForTimeout(300);
    const btn = publicar(tela);
    checar(await btn.isDisabled().catch(() => false), 'o botão Publicar fica desligado enquanto envia');
    checar((await btn.innerText().catch(() => '')).includes('Publicando'), 'o botão diz "Publicando…" enquanto envia');
    await page.waitForTimeout(2500);
    checar(corpos.length === 1, `dois toques simultâneos no "Publicar agora" mandam 1 POST só (veio ${corpos.length})`);
    checar(!(await btn.isDisabled().catch(() => true)), 'depois da resposta o botão Publicar volta');
    checar(errosDeConsole.length === 0, `cena 3 sem erro de JavaScript${errosDeConsole.length ? ' — ' + errosDeConsole[0] : ''}`);
    await ctx.close();
  }

  // Cena 4 — a barra durante o envio.
  //
  // LIMITE PROVADO, não suposto: com o upload segurado por uma rota do Playwright, o navegador NÃO emite
  // `xhr.upload.onprogress`, então o número fica em 0% até a resposta chegar. Sonda da Tarefa 8, com os dois
  // tamanhos: 70 bytes -> 0 disparos; 8 MB -> 0 disparos. Não é o arquivo de teste ser pequeno; é a
  // interceptação. Tentar números intermediários aqui seria perseguir um valor que este aparelho não produz.
  //
  // Então esta cena prova o que ESTA TELA precisa: que a barra existe no meio do envio, com o rótulo certo e
  // um número, que some no fim, e que o POST sai com a capaUrl devolvida pelo upload. Que o número ANDA de
  // verdade com os bytes é da peça, e está provado em `src/lib/envioComProgresso.test.ts` ("a barra anda com
  // os bytes que saíram, e 100% já é 'gravando'"), com XHR falso — teste puro, sem navegador.
  {
    const corpos = [];
    const { page, ctx, errosDeConsole } = await abrirTela(tema, async (pg) => {
      await rotaMusica(corpos)(pg);
      await pg.route('**/api/gestao/upload', async (r) => {
        await new Promise((ok) => setTimeout(ok, 2500));
        await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { fileUrl: 'https://drive/capa.jpg' } }) });
      });
    });
    const tela = page.locator(MARCA);
    await page.getByLabel('Selecionar a capa').setInputFiles({ name: 'capa.jpg', mimeType: 'image/jpeg', buffer: PNG1 });
    await tela.getByRole('textbox', { name: 'Título da música' }).fill('Faixa Nova');
    await escolherFoco(page, tela);
    await abrirResumo(page, tela);
    await folhaConfirmar(page).getByRole('button', { name: 'Publicar agora' }).click().catch(() => {});
    const vi = [];
    for (let i = 0; i < 8; i++) {
      await page.waitForTimeout(250);
      const t = await page.locator('[data-envio]').innerText().catch(() => null);
      if (t !== null) vi.push(t.replace(/\s+/g, ' '));
    }
    console.log(`     ${pre}  [data-envio] visto: ${JSON.stringify([...new Set(vi)])}`);
    checar(vi.length > 0 && vi.every((t) => /Enviando a capa \d+%/.test(t)), 'durante o upload a barra [data-envio] aparece com "Enviando a capa" e um número');
    await page.screenshot({ path: `${PASTA_CAPTURAS}/envio-${tema}.png` }).catch(() => {});
    await page.waitForTimeout(3000);
    checar(corpos.length === 1 && corpos[0].capaUrl === 'https://drive/capa.jpg', 'depois do upload, 1 POST com a capaUrl devolvida');
    checar((await page.locator('[data-envio]').count()) === 0, 'a barra some no fim');
    checar(errosDeConsole.length === 0, `cena 4 sem erro de JavaScript${errosDeConsole.length ? ' — ' + errosDeConsole[0] : ''}`);
    await ctx.close();
  }

  // Cena 5 — upload que falha não publica
  {
    const corpos = [];
    const { page, ctx, errosDeConsole } = await abrirTela(tema, async (pg) => {
      await rotaMusica(corpos)(pg);
      await pg.route('**/api/gestao/upload', (r) =>
        r.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ success: false, error: 'deu ruim no Drive' }) }));
    });
    const tela = page.locator(MARCA);
    await page.getByLabel('Selecionar a capa').setInputFiles({ name: 'capa.jpg', mimeType: 'image/jpeg', buffer: PNG1 });
    await tela.getByRole('textbox', { name: 'Título da música' }).fill('Faixa Nova');
    await escolherFoco(page, tela);
    await abrirResumo(page, tela);
    await folhaConfirmar(page).getByRole('button', { name: 'Publicar agora' }).click().catch(() => {});
    await page.waitForTimeout(8000);
    checar(corpos.length === 0, `upload falhou: zero POST em /api/gestao/musica (veio ${corpos.length})`);
    const alerta = await tela.getByRole('alert').allInnerTexts().catch(() => []);
    const junto = alerta.join(' | ');
    checar(junto.includes('deu ruim no Drive') || junto.includes('Não foi possível enviar o arquivo pro Drive'), `a tela mostra o erro de envio (${junto.slice(0, 80)})`);
    checar(!(await publicar(tela).isDisabled().catch(() => true)), 'depois da falha o botão Publicar volta');
    checar(errosDeConsole.length === 0, `cena 5 sem erro de JavaScript${errosDeConsole.length ? ' — ' + errosDeConsole[0] : ''}`);
    await ctx.close();
  }
}
for (const tema of ['escuro', 'claro']) await secaoPublicar(tema);

await browser.close();
if (falhas.length) {
  console.log(`\n${falhas.length} FALHA(S):`);
  for (const f of falhas) console.log(`  - ${f}`);
  process.exit(1);
}
console.log(`\nTUDO OK: ${oks} verificações — a tela nova só aparece onde deve e as seções O lançamento, No chart, Quem participa, Arquivos e Extras e o Publicar (resumo, um POST só, barra, upload que falha) funcionam, nos dois temas.`);
