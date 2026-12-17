// Fase 8, entrega 2: a tela "Novo vídeo" do Beta.
//
// Prova o que nenhuma catraca de código vê:
//   1. no Beta, /empire-play/gestao?tab=video abre a tela NOVA;
//   2. na versão anterior, a mesma URL abre a tela de HOJE (a nova nem existe lá);
//   3. a tela nova não vaza: nem em ?tab=musica, ?tab=album ou sem tab, nem com ?acao=;
//   4. a seção "O vídeo" (material antigo, artista, título, categoria) funciona.
//
// Roda nos dois temas: um erro que só aparecesse no claro passaria batido se o roteiro só
// olhasse o escuro.
import { BASE_PADRAO, abrirPagina, carregarPlaywright, conferirServidorNoDist, DADOS_PADRAO } from './comum.mjs';

const ARTISTA = 'Artista Teste';
const OUTRO = 'Outro Artista';
const CATEGORIAS = [
  'Music Video', 'Comercial', 'Live', 'Video', 'Dance Video', 'Lyric Video', 'Visualizer',
  'Behind the Scenes', 'Performance', 'Alternative Video', 'Alternative Version', 'Trailer', 'Outro',
];
const DADOS = {
  ...DADOS_PADRAO,
  '/api/artistas/meus-nomes': { success: true, data: [ARTISTA] },
  // Sem artista vinculado a Gestão só diz "Vincule um artista" e nada do formulário aparece.
  '/api/user/me': { success: true, data: { artistName: ARTISTA, associatedArtists: [ARTISTA, OUTRO] } },
  // Função: o roteiro troca o catálogo e a falha por cena (Tarefa 6).
  '/api/empire-play/musicas': () => CATALOGO,
  '/api/gestao/musicas-em-chart': { success: true, data: [] },
  '/api/editar': { success: true, data: [] },
};

const CATALOGO = [
  { id: 'm1', title: 'Anti Hero', artist: ARTISTA },
  { id: 'm2', title: 'Lavender Haze', artist: ARTISTA },
  { id: 'm3', title: 'Karma', artist: OUTRO },
  { id: 'm4', title: 'Bejeweled', artist: ARTISTA },
  { id: 'm5', title: 'De Outro Dono', artist: 'Estranho' },
];
const COM_PROGRAMA = ['Music Video', 'Comercial', 'Performance'];
const MARCA = '[data-tela="novo-video"]';
const MARCA_MUSICA = '[data-tela="nova-musica"]';
const base = BASE_PADRAO;
await conferirServidorNoDist(base);
const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
const falhas = [];
let oks = 0;

async function abrir(tema, versao, url, dados = DADOS, antes = null) {
  const { page, ctx } = await abrirPagina(browser, {
    largura: 390, altura: 844, perfil: 'jogador',
    beta: { modo: 'todos', versao }, dados,
  });
  if (tema === 'claro') {
    await ctx.addInitScript(() => {
      try { localStorage.setItem('empire_tema', 'claro'); localStorage.setItem('empire_tema_ativo', 'claro'); } catch {}
    });
  }
  const erros = [];
  page.on('pageerror', (e) => erros.push(String(e)));
  if (antes) await antes(page);
  await page.goto(base + url, { waitUntil: 'domcontentloaded' });
  return { page, ctx, erros };
}

// ---- Desvio: onde a tela nova aparece e onde NÃO ---------------------------------------------
async function olhar({ tema, versao, url, esperaNova, nota }) {
  const { page, ctx, erros } = await abrir(tema, versao, url);
  let achou;
  if (esperaNova) {
    achou = await page.locator(MARCA).waitFor({ timeout: 20000 }).then(() => true, () => false);
  } else {
    // Caso NEGATIVO: esperar algo que não vem só gasta o tempo limite. Dá tempo da tela de hoje
    // aparecer e SÓ ENTÃO confere que a marca nova não está lá.
    await page.waitForTimeout(4000);
    achou = (await page.locator(MARCA).count()) > 0;
  }
  const rotulo = `${tema.padEnd(6)} ${versao.padEnd(8)} ${url}`;
  if (achou === esperaNova) {
    oks++;
    console.log(`OK   ${rotulo}  ${nota}`);
  } else {
    falhas.push(`${rotulo}: esperava ${esperaNova ? 'a tela NOVA' : 'NÃO a tela nova'} e veio ${achou ? 'a NOVA' : 'outra'} (${nota})`);
  }
  if (erros.length) falhas.push(`${rotulo}: erro de JavaScript na página — ${erros[0]}`);
  await ctx.close();
}

for (const tema of ['escuro', 'claro']) {
  await olhar({ tema, versao: 'beta', url: '/empire-play/gestao?tab=video', esperaNova: true, nota: 'a tela nova do Beta' });
  await olhar({ tema, versao: 'anterior', url: '/empire-play/gestao?tab=video', esperaNova: false, nota: 'versão anterior: a tela de hoje' });
  await olhar({ tema, versao: 'beta', url: '/empire-play/gestao?tab=musica', esperaNova: false, nota: 'música é a outra tela' });
  await olhar({ tema, versao: 'beta', url: '/empire-play/gestao?tab=album', esperaNova: false, nota: 'álbum não é desta entrega' });
  await olhar({ tema, versao: 'beta', url: '/empire-play/gestao', esperaNova: false, nota: 'o painel de entrada fica como está' });
  // Os atalhos reais do Criar: `?acao=` (com ou sem `tab`). Observação: `?tab=video&acao=…` NÃO
  // existe no menu e não é testado — no Beta o `?acao=` sai da URL logo depois de aplicado, e
  // sem ele `tab=video` cai na tela nova (mesma situação de `?tab=musica&acao=…` da entrega 1).
  await olhar({ tema, versao: 'beta', url: '/empire-play/gestao?tab=album&acao=substituir', esperaNova: false, nota: 'atalho "Substituir nos Charts" abre a tela de hoje' });
  await olhar({ tema, versao: 'beta', url: '/empire-play/gestao?acao=editar', esperaNova: false, nota: 'atalho do Criar abre a tela de hoje' });
}

// A tela de MÚSICA continua sendo a de música (a nova de vídeo não a roubou).
for (const tema of ['escuro', 'claro']) {
  const { page, ctx } = await abrir(tema, 'beta', '/empire-play/gestao?tab=musica');
  const musica = await page.locator(MARCA_MUSICA).waitFor({ timeout: 20000 }).then(() => true, () => false);
  const video = (await page.locator(MARCA).count()) > 0;
  if (musica && !video) { oks++; console.log(`OK   ${tema.padEnd(6)} ?tab=musica segue com a tela Nova música`); }
  else falhas.push(`${tema}: ?tab=musica devia abrir só a Nova música (música=${musica}, vídeo=${video})`);
  await ctx.close();
}

// ---- Tarefa 4: seção "O vídeo" ---------------------------------------------------------------
async function secaoVideo(tema) {
  const pre = `${tema.padEnd(6)} O vídeo`;
  const checar = (ok, msg) => { if (ok) { oks++; console.log(`OK   ${pre}  ${msg}`); } else falhas.push(`${pre}: ${msg}`); };

  {
    const { page, ctx, erros } = await abrir(tema, 'beta', '/empire-play/gestao?tab=video');
    const tela = page.locator(MARCA);
    await tela.waitFor({ timeout: 20000 }).catch(() => {});
    const linha = (rotulo) => tela.locator('div', { has: page.locator(`small:text-is("${rotulo}")`) }).last();
    checar((await tela.getByRole('heading', { name: 'Novo vídeo' }).count()) === 1, 'o título da tela é "Novo vídeo"');
    checar((await tela.getByRole('region', { name: 'O vídeo' }).count()) === 1, 'a seção "O vídeo" existe');
    const publicar = tela.getByRole('button', { name: 'Publicar', exact: true });
    checar((await publicar.count()) === 1 && (await publicar.isDisabled()), 'o botão Publicar existe e está desabilitado (entra na Tarefa 8)');

    // 1. material antigo
    const chave = tela.getByRole('switch', { name: 'Material antigo' });
    checar((await chave.count()) === 1, 'o interruptor "Material antigo" tem nome acessível');
    checar((await chave.getAttribute('aria-checked')) === 'false', 'começa desmarcado');
    checar((await tela.locator('input[type="date"]').count()) === 0, 'desmarcado: "Data real de lançamento" não aparece');
    await chave.click();
    await page.waitForTimeout(200);
    checar((await chave.getAttribute('aria-checked')) === 'true', 'tocar marca o interruptor');
    const data = tela.getByLabel('Data real de lançamento');
    checar((await data.count()) === 1, 'marcado: aparece o campo "Data real de lançamento" com rótulo');
    // "Hoje" é o do relógio da PÁGINA (o roteiro fixa a data), não o do Node.
    const hoje = await page.evaluate(() => new Date().toISOString().slice(0, 10));
    checar((await data.getAttribute('max')) === hoje, `a data tem max de hoje (${hoje})`);
    await data.fill('2020-01-02');
    checar((await data.inputValue()) === '2020-01-02', 'a data digitada fica no campo');
    await chave.click();
    await page.waitForTimeout(200);
    checar((await tela.locator('input[type="date"]').count()) === 0, 'desmarcar de novo esconde a data');

    // 2. artista (dois vinculados → folha)
    checar((await linha('Artista Responsável').innerText().catch(() => '')).includes(ARTISTA), 'a linha "Artista Responsável" mostra o artista do perfil');
    await tela.getByRole('button', { name: 'Editar artista responsável' }).click().catch(() => {});
    const folhaArt = page.getByRole('dialog', { name: 'Artista Responsável' });
    const abriuArt = await folhaArt.waitFor({ timeout: 5000 }).then(() => true, () => false);
    const nArt = abriuArt ? await folhaArt.locator('[data-opcao]').count() : 0;
    checar(abriuArt && nArt === 2, `a folha do artista lista os 2 vinculados (veio ${nArt})`);
    if (abriuArt) {
      await folhaArt.locator('[data-opcao]', { hasText: OUTRO }).first().click().catch(() => {});
      await page.waitForTimeout(600);
    }
    checar((await linha('Artista Responsável').innerText().catch(() => '')).includes(OUTRO), 'escolher outro artista muda a linha');

    // 3. título
    const titulo = tela.getByRole('textbox', { name: 'Título do Vídeo' });
    checar((await titulo.count()) === 1, 'o campo "Título do Vídeo" tem rótulo acessível');
    await titulo.fill('Entrevista X');
    checar((await titulo.inputValue()) === 'Entrevista X', 'o título digitado fica no campo');
    const texto = await tela.innerText();
    checar(texto.includes('Certo:') && texto.includes('Entrevista Exclusiva'), 'a ajuda "Certo:" aparece');
    checar(!texto.includes('Errado:'), 'sem "Errado:" — a tela de hoje não tem no vídeo');

    // 4. categoria
    checar((await linha('Categoria / Tipo de Vídeo').innerText().catch(() => '')).includes('Video'), 'a categoria começa em "Video"');
    await tela.getByRole('button', { name: 'Editar categoria / tipo de vídeo' }).click().catch(() => {});
    const folhaCat = page.getByRole('dialog', { name: 'Categoria / Tipo de Vídeo' });
    const abriuCat = await folhaCat.waitFor({ timeout: 5000 }).then(() => true, () => false);
    const opcoes = abriuCat ? await folhaCat.locator('[data-opcao]').evaluateAll((els) => els.map((x) => x.getAttribute('data-opcao'))) : [];
    checar(abriuCat && JSON.stringify(opcoes) === JSON.stringify(CATEGORIAS), `a folha tem as 13 categorias, na ordem de hoje (veio ${opcoes.length})`);
    const marcada = abriuCat ? await folhaCat.locator('[data-opcao][aria-pressed="true"]').allInnerTexts() : [];
    checar(marcada.length === 1 && marcada[0] === 'Video', 'só "Video" aparece marcada ao abrir');
    if (abriuCat) {
      await folhaCat.locator('[data-opcao="Music Video"]').click().catch(() => {});
      await page.waitForTimeout(600);
    }
    checar((await linha('Categoria / Tipo de Vídeo').innerText().catch(() => '')).includes('Music Video'), 'escolher "Music Video" muda a linha');
    checar((await page.getByRole('dialog', { name: 'Categoria / Tipo de Vídeo' }).count()) === 0, 'escolher fecha a folha');
    // categoria longa não escapa do botão/linha
    const larg = await tela.evaluate((t) => t.scrollWidth <= t.clientWidth + 1);
    checar(larg, 'nada estoura a largura da tela');
    checar(erros.length === 0, `sem erro de JavaScript${erros.length ? ' — ' + erros[0] : ''}`);
    await ctx.close();
  }

  // artista sem vínculo → texto livre
  {
    const semVinculo = { ...DADOS, '/api/user/me': { success: true, data: { artistName: '', associatedArtists: [] } } };
    const { page, ctx, erros } = await abrir(tema, 'beta', '/empire-play/gestao?tab=video', semVinculo);
    const tela = page.locator(MARCA);
    await tela.waitFor({ timeout: 20000 }).catch(() => {});
    const campo = tela.getByRole('textbox', { name: 'Artista Responsável' });
    const achou = await campo.waitFor({ timeout: 8000 }).then(() => true, () => false);
    checar(achou, 'sem artista vinculado, "Artista Responsável" vira campo de texto livre com rótulo');
    if (achou) {
      await campo.fill('Alguém Livre');
      checar((await campo.inputValue()) === 'Alguém Livre', 'o texto livre fica no campo');
    }
    checar((await tela.getByRole('button', { name: 'Editar artista responsável' }).count()) === 0, 'sem vínculo não há botão de folha');
    checar(erros.length === 0, `sem erro de JavaScript (sem vínculo)${erros.length ? ' — ' + erros[0] : ''}`);
    await ctx.close();
  }
}
for (const tema of ['escuro', 'claro']) await secaoVideo(tema);

// ---- Tarefas 5 e 6: interruptor do programa e músicas vinculadas -----------------------------
async function escolherCategoria(page, tela, nome) {
  await tela.getByRole('button', { name: 'Editar categoria / tipo de vídeo' }).click();
  const f = page.getByRole('dialog', { name: 'Categoria / Tipo de Vídeo' });
  await f.waitFor({ timeout: 5000 });
  await f.locator(`[data-opcao="${nome}"]`).click();
  await page.waitForTimeout(500);
}
const INTERRUPTOR = 'Lançar em um programa dessa semana?';

async function programaEMusicas(tema) {
  const pre = `${tema.padEnd(6)} Programa/Músicas`;
  const checar = (ok, msg) => { if (ok) { oks++; console.log(`OK   ${pre}  ${msg}`); } else falhas.push(`${pre}: ${msg}`); };

  // --- Tarefa 5: o interruptor só nas 3 categorias com programa ---
  {
    const { page, ctx, erros } = await abrir(tema, 'beta', '/empire-play/gestao?tab=video');
    const tela = page.locator(MARCA);
    await tela.waitFor({ timeout: 20000 }).catch(() => {});
    const chave = tela.getByRole('switch', { name: INTERRUPTOR });
    for (const cat of CATEGORIAS) {
      await escolherCategoria(page, tela, cat);
      const n = await chave.count();
      const deve = COM_PROGRAMA.includes(cat);
      checar(n === (deve ? 1 : 0), `"${cat}": o interruptor do programa ${deve ? 'aparece' : 'NÃO aparece'}`);
    }
    await escolherCategoria(page, tela, 'Comercial');
    checar((await chave.getAttribute('aria-checked')) === 'false', 'Comercial: o interruptor começa desmarcado');
    checar((await tela.getByLabel('Data do programa').count()) === 0, 'desmarcado: "Data do programa" não aparece');
    await chave.click();
    await page.waitForTimeout(200);
    const dp = tela.getByLabel('Data do programa');
    checar((await chave.getAttribute('aria-checked')) === 'true' && (await dp.count()) === 1, 'marcar mostra a "Data do programa" com rótulo');
    checar((await tela.innerText()).includes('fica pendente até o Admin da Empire TV aprovar'), 'marcado: o texto explicativo de hoje aparece');
    await dp.fill('2026-12-20');
    checar((await dp.inputValue()) === '2026-12-20', 'a data do programa fica no campo');
    checar((await tela.innerText()).includes('Opcional — o Admin preenche'), 'com o interruptor, a dica das músicas vira "Opcional"');
    // trocar para Live: some com tudo
    await escolherCategoria(page, tela, 'Live');
    checar((await chave.count()) === 0 && (await tela.getByLabel('Data do programa').count()) === 0, 'Comercial → Live: some o interruptor e a data');
    checar(!(await tela.innerText()).includes('Opcional — o Admin preenche'), 'Comercial → Live: a dica volta a ser de músicas obrigatórias');
    // volta: tudo limpo
    await escolherCategoria(page, tela, 'Comercial');
    checar((await chave.getAttribute('aria-checked')) === 'false', 'voltar a Comercial: o interruptor está desligado');
    await chave.click();
    await page.waitForTimeout(200);
    checar((await tela.getByLabel('Data do programa').inputValue()) === '', 'voltar a Comercial e religar: a data veio limpa');
    checar((await tela.evaluate((t) => t.scrollWidth <= t.clientWidth + 1)), 'nada estoura a largura da tela');
    checar(erros.length === 0, `sem erro de JavaScript (programa)${erros.length ? ' — ' + erros[0] : ''}`);
    await ctx.close();
  }

  // --- Tarefa 6: músicas vinculadas ---
  {
    const { page, ctx, erros } = await abrir(tema, 'beta', '/empire-play/gestao?tab=video');
    const tela = page.locator(MARCA);
    await tela.waitFor({ timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(500);
    const lista = tela.locator('[data-musica-escolhida]');
    const acrescentar = tela.locator('[data-acao="acrescentar-musica"]');
    const folha = page.getByRole('dialog', { name: 'Músicas vinculadas' });
    const abrirFolha = async () => { await acrescentar.click(); await folha.waitFor({ timeout: 5000 }); };
    checar((await tela.innerText()).includes('1 a 3 obrigatórias'), 'categoria Video: a dica diz "1 a 3 obrigatórias"');
    await abrirFolha();
    const ids = await folha.locator('[data-musica]').evaluateAll((els) => els.map((x) => x.getAttribute('data-musica')));
    checar(JSON.stringify(ids) === JSON.stringify(['m1', 'm2', 'm3', 'm4']), `a folha lista só as músicas dos artistas do jogador (veio ${ids})`);
    await folha.locator('[data-musica="m1"]').click();
    await page.waitForTimeout(300);
    checar((await folha.count()) === 1, 'tocar numa música NÃO fecha a folha (antes do limite)');
    checar((await lista.count()) === 1, 'a música tocada entra na lista da tela');
    const m1 = folha.locator('[data-musica="m1"]');
    checar((await m1.getAttribute('aria-pressed')) === 'true' && (await m1.getAttribute('aria-disabled')) === 'true' && (await m1.innerText()).includes('Escolhida'), 'a música já escolhida aparece marcada ("Escolhida") e travada na folha (aria-disabled)');
    await m1.click({ force: true }).catch(() => {});
    await page.waitForTimeout(300);
    checar((await lista.count()) === 1, 'tocar de novo na já escolhida não a repete');
    await folha.locator('[data-musica="m2"]').click();
    await page.waitForTimeout(300);
    checar((await folha.count()) === 1 && (await lista.count()) === 2, 'segunda música: lista com 2 e a folha segue aberta');
    await folha.locator('[data-musica="m3"]').click();
    await page.waitForTimeout(600);
    checar((await lista.count()) === 3, 'terceira música: lista com 3');
    checar((await folha.count()) === 0, 'no limite a folha fecha');
    checar((await acrescentar.count()) === 0, 'no limite o botão de acrescentar SOME');
    // cada item com botão de tirar com nome
    const tirar = tela.getByRole('button', { name: 'Tirar Artista Teste - Anti Hero' });
    checar((await tirar.count()) === 1 && (await tirar.innerText()).includes('Tirar'), 'cada item tem botão "Tirar" com nome e texto');
    checar(!(await tela.innerText()).includes('as outras foram tiradas'), 'sem corte, sem aviso');
    // trocar para Music Video com 3: fica 1, com aviso
    await escolherCategoria(page, tela, 'Music Video');
    checar((await lista.count()) === 1 && (await lista.first().getAttribute('data-musica-escolhida')) === 'm1', 'trocar para Music Video com 3 deixa só a primeira');
    const aviso = tela.locator('[data-aviso="corte"]');
    checar((await aviso.count()) === 1 && (await aviso.innerText()).includes('Music Video aceita uma música só — as outras foram tiradas.'), 'o corte vem COM o aviso à vista');
    checar((await acrescentar.count()) === 0, 'Music Video com 1 música: sem botão de acrescentar');
    checar((await tela.innerText()).includes('1 obrigatória'), 'Music Video: a dica diz "1 obrigatória"');
    // tirar a música apaga o aviso e o botão volta
    await tela.getByRole('button', { name: 'Tirar Artista Teste - Anti Hero' }).click();
    await page.waitForTimeout(300);
    checar((await lista.count()) === 0 && (await acrescentar.count()) === 1, 'tirar a música: lista vazia e o botão de acrescentar volta');
    checar((await aviso.count()) === 0, 'tirar a música: o aviso do corte some');
    // Music Video com 1: aceita uma só
    await abrirFolha();
    await folha.locator('[data-musica="m4"]').click();
    await page.waitForTimeout(600);
    checar((await lista.count()) === 1 && (await folha.count()) === 0 && (await acrescentar.count()) === 0, 'Music Video: uma música enche o limite, fecha a folha e some o botão');
    // trocar de volta não corta, sem aviso
    await escolherCategoria(page, tela, 'Live');
    checar((await lista.count()) === 1 && (await aviso.count()) === 0 && (await acrescentar.count()) === 1, 'Music Video → Live: mantém a música, sem aviso, e o botão volta');
    // 2 músicas → Music Video corta para a 1ª
    await abrirFolha();
    await folha.locator('[data-musica="m1"]').click();
    await page.waitForTimeout(300);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    checar((await lista.count()) === 2 && (await folha.count()) === 0, 'Esc fecha a folha e mantém as 2 escolhidas');
    await escolherCategoria(page, tela, 'Music Video');
    checar((await lista.count()) === 1 && (await aviso.count()) === 1, 'trocar para Music Video com 2 também corta e avisa');
    // voltar do celular fecha só a folha (sem entrada órfã)
    await tela.getByRole('button', { name: 'Tirar Artista Teste - Anti Hero' }).click().catch(() => {});
    await tela.getByRole('button', { name: /^Tirar / }).first().click().catch(() => {});
    const antes = await page.evaluate(() => history.length);
    await abrirFolha();
    await page.goBack();
    await page.waitForTimeout(600);
    checar((await folha.count()) === 0 && (await tela.count()) === 1, 'voltar fecha só a folha de músicas e fica na tela');
    checar((await page.evaluate(() => history.length)) <= antes + 1, 'sem entrada órfã no histórico');
    checar((await tela.evaluate((t) => t.scrollWidth <= t.clientWidth + 1)), 'nada estoura a largura da tela (músicas)');
    checar(erros.length === 0, `sem erro de JavaScript (músicas)${erros.length ? ' — ' + erros[0] : ''}`);
    await ctx.close();
  }

  // --- catálogo que NÃO lê: não pode dizer "Nenhuma música encontrada" ---
  {
    let derrubar = true;
    const { page, ctx, erros } = await abrir(tema, 'beta', '/empire-play/gestao?tab=video', DADOS,
      (pg) => pg.route('**/api/empire-play/musicas*', (r) => (derrubar ? r.abort('connectionfailed') : r.fallback())));
    const tela = page.locator(MARCA);
    await tela.waitFor({ timeout: 20000 }).catch(() => {});
    await tela.locator('[data-acao="acrescentar-musica"]').click().catch(() => {});
    const folha = page.getByRole('dialog', { name: 'Músicas vinculadas' });
    await folha.waitFor({ timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(800);
    const retry = folha.getByRole('button', { name: 'Tentar novamente' });
    checar((await retry.count()) === 1, 'catálogo que falhou: a busca oferece "Tentar novamente"');
    await folha.getByRole('textbox', { name: 'Buscar música' }).fill('anti').catch(() => {});
    const texto = await folha.innerText().catch(() => '');
    checar(texto.includes('Não deu para carregar'), 'catálogo que falhou: a busca diz que não deu para ler');
    checar(!texto.includes('Nenhuma música encontrada'), 'catálogo que falhou: NÃO diz "Nenhuma música encontrada"');
    derrubar = false;
    await retry.click().catch(() => {});
    await page.waitForTimeout(800);
    checar((await folha.locator('[data-musica]').count()) === 1, 'tentar de novo lê o catálogo e mostra a música');
    // catálogo lido e busca sem resultado: aí sim "Nenhuma música encontrada"
    await folha.getByRole('textbox', { name: 'Buscar música' }).fill('zzzz');
    checar((await folha.innerText()).includes('Nenhuma música encontrada'), 'catálogo lido e sem resultado diz "Nenhuma música encontrada"');
    checar(erros.length === 0, `sem erro de JavaScript (catálogo)${erros.length ? ' — ' + erros[0] : ''}`);
    await ctx.close();
  }
}
for (const tema of ['escuro', 'claro']) await programaEMusicas(tema);

await browser.close();
if (falhas.length) {
  console.log(`\n${falhas.length} FALHA(S):`);
  for (const f of falhas) console.log(`  - ${f}`);
  process.exit(1);
}
console.log(`\nTUDO OK: ${oks} verificações — a tela nova só aparece onde deve; a seção O vídeo, o interruptor do programa e as músicas vinculadas funcionam, nos dois temas.`);
