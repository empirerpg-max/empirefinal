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
  // Pede COM as pendentes (caso Obsession). Função: o roteiro troca o catálogo e a falha por cena (Tarefa 6).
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
// TEMA=escuro ou TEMA=claro roda só um (o roteiro inteiro passa de 9 min; em duas metades dá para paralelizar).
const TEMAS = process.env.TEMA ? [process.env.TEMA] : ['escuro', 'claro'];
const falhas = [];
let oks = 0;
// SECAO=fotos roda só uma seção (o roteiro inteiro passa de 9 min); sem ela roda tudo.
const SO = process.env.SECAO || '';
const rodar = (nome) => !SO || SO === nome;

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

for (const tema of TEMAS) {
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
for (const tema of TEMAS) {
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
    checar((await tela.getByRole('region', { name: 'O vídeo', exact: true }).count()) === 1, 'a seção "O vídeo" existe');
    const publicar = tela.getByRole('button', { name: 'Publicar', exact: true });
    checar((await publicar.count()) === 1 && !(await publicar.isDisabled()), 'o botão Publicar existe e está habilitado');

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
if (rodar('video')) for (const tema of TEMAS) await secaoVideo(tema);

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
if (rodar('programa')) for (const tema of TEMAS) await programaEMusicas(tema);

// ---- Tarefas 7 e 8: participantes, descrição, capa 16:9, arquivo do vídeo e Publicar ----------
const PNG1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const PASTA_CAPTURAS = '/tmp/claude-0/s/253496071027/scratchpad/fase8';
const ID_DRIVE = 'abcdefghijklmnopqrstuvwxyz0123456789';
const LINK_DRIVE = `https://drive.google.com/file/d/${ID_DRIVE}/view?usp=drivesdk`;
const json = (corpo, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
const AVI = { name: 'clipe.avi', mimeType: 'video/avi', buffer: Buffer.from('RIFF1234AVI ') };
const MP4 = { name: 'clipe.mp4', mimeType: 'video/mp4', buffer: Buffer.from('video-de-mentira') };
const CAPA = { name: 'capa.jpg', mimeType: 'image/jpeg', buffer: PNG1 };

/** Rotas do envio: capa (/api/gestao/upload), sessão + PUT do vídeo e o descarte. Tudo gravado em `reg`. */
function rotasDeEnvio(reg, o = {}) {
  return async (pg) => {
    await pg.route('**/api/gestao/upload', async (r) => {
      reg.capas++;
      if (o.atrasoCapa) await new Promise((ok) => setTimeout(ok, o.atrasoCapa));
      // `driveDeVerdade`: link do Drive com id de 33 letras, como o do Drive real. É o que o
      // descarte precisa (`descartarVideoEnviado` tira o id do link); com um link curto ele
      // desiste calado, e aí o teste do descarte não provaria nada.
      const url = o.driveDeVerdade
        ? `https://drive.google.com/file/d/${ID_DRIVE.slice(0, 33)}${reg.capas}/view?usp=drivesdk`
        : 'https://drive/capa.jpg';
      await r.fulfill(json({ success: true, data: { fileUrl: url } }));
    });
    await pg.route('**/api/gestao/video-upload-sessao', (r) => {
      reg.sessoes++;
      if (o.sessaoFalha) return r.fulfill(json({ success: false, error: 'sessão negada' }, 500));
      return r.fulfill(json({ success: true, uploadUrl: `${base}/__falso_put/x` }));
    });
    await pg.route('**/__falso_put/**', (r) => r.fulfill(json({ id: ID_DRIVE })));
    await pg.route('**/api/gestao/video-upload-descartar', (r) => {
      reg.descartes.push(JSON.parse(r.request().postData() || '{}'));
      return r.fulfill(json({ success: true }));
    });
    for (const [rota, chave] of [['**/api/gestao/video', 'video'], ['**/api/gestao/video-empire-tv-pendente', 'pendente']]) {
      await pg.route(rota, async (r) => {
        if (r.request().method() !== 'POST') return r.fallback();
        reg[chave].push(JSON.parse(r.request().postData() || '{}'));
        if (o.atrasoPost) await new Promise((ok) => setTimeout(ok, o.atrasoPost));
        await r.fulfill(o.respostaPost || json({ success: true, data: { codigoUnico: 'EMP001' } }));
      });
    }
  };
}
const novoReg = () => ({ capas: 0, sessoes: 0, descartes: [], video: [], pendente: [] });

async function secaoPublicar(tema) {
  const pre = `${tema.padEnd(6)} Publicar`;
  const checar = (ok, msg) => { if (ok) { oks++; console.log(`OK   ${pre}  ${msg}`); } else falhas.push(`${pre}: ${msg}`); };
  const abrirTela = async (extra) => {
    const r = await abrir(tema, 'beta', '/empire-play/gestao?tab=video', DADOS, extra);
    // A carga fria do servidor local às vezes passa de 20 s; uma segunda tentativa evita falso vermelho.
    const veio = await r.page.locator(MARCA).waitFor({ timeout: 20000 }).then(() => true, () => false);
    if (!veio) {
      await r.page.reload({ waitUntil: 'domcontentloaded' });
      await r.page.locator(MARCA).waitFor({ timeout: 30000 }).catch(() => {});
    }
    await r.page.waitForTimeout(500);
    return { ...r, tela: r.page.locator(MARCA) };
  };
  const tocar = async (loc) => {
    await loc.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await loc.click();
  };
  const publicar = (tela) => tela.getByRole('button', { name: /^Publica(r|ndo…)$/ });
  const folhaConfirmar = (page) => page.getByRole('dialog', { name: 'Confirmar publicação' });
  const abrirResumo = async (page, tela) => {
    await publicar(tela).click().catch(() => {});
    await folhaConfirmar(page).waitFor({ timeout: 5000 }).catch(() => {});
  };
  const confirmar = (page) => folhaConfirmar(page).getByRole('button', { name: 'Publicar agora' }).click().catch(() => {});
  const escolherMusica = async (page, tela, id = 'm1') => {
    await tela.locator('[data-acao="acrescentar-musica"]').click();
    const f = page.getByRole('dialog', { name: 'Músicas vinculadas' });
    await f.waitFor({ timeout: 5000 });
    await f.locator(`[data-musica="${id}"]`).click();
    await page.waitForTimeout(300);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
  };
  const preencher = async (page, tela, titulo = 'Entrevista X') => {
    await tela.getByRole('textbox', { name: 'Título do Vídeo' }).fill(titulo);
    await escolherMusica(page, tela);
  };

  // Cena A — descrição, participantes, capa 16:9 (recorte é camada) e arquivo do vídeo
  {
    const { page, ctx, erros, tela } = await abrirTela();
    const desc = tela.getByRole('textbox', { name: 'Descrição do Vídeo (Opcional)' });
    checar((await desc.count()) === 1, 'a "Descrição do Vídeo (Opcional)" tem rótulo acessível');
    await desc.fill('Uma sinopse.');
    checar((await desc.inputValue()) === 'Uma sinopse.', 'a descrição digitada fica no campo');

    const part = (n) => tela.getByRole('textbox', { name: `Artista participante #${n}` });
    checar((await part(2).count()) === 1 && (await part(3).count()) === 0, 'começa com 1 campo, "Artista participante #2", com nome acessível');
    checar((await tela.getByRole('button', { name: /^Remover artista participante/ }).count()) === 0, 'com 1 só campo não há botão de remover');
    const adicionar = tela.getByRole('button', { name: 'Adicionar participante' });
    for (let i = 0; i < 4; i++) await adicionar.click();
    checar((await part(6).count()) === 1, 'dá para chegar a 5 participantes (#2 a #6)');
    checar((await adicionar.count()) === 0, 'no 5º o botão de adicionar some');
    await part(3).fill('Convidado Três');
    await tela.getByRole('button', { name: 'Remover artista participante #2' }).click();
    checar((await tela.getByRole('textbox', { name: /^Artista participante #/ }).count()) === 4 && (await part(2).inputValue()) === 'Convidado Três', 'remover o #2 deixa 4 campos e o texto do seguinte sobe');
    checar((await adicionar.count()) === 1, 'remover um traz de volta o botão de adicionar');

    // capa: recorte 16:9 abre; voltar fecha só ele
    const envioCapa = tela.getByLabel('Selecionar a capa');
    const usarOriginal = page.getByRole('button', { name: 'Usar original' });
    await envioCapa.setInputFiles(CAPA);
    const abriu = await usarOriginal.waitFor({ timeout: 5000 }).then(() => true, () => false);
    checar(abriu, 'escolher a capa abre o modal de recorte');
    if (abriu) {
      const proporcao = await page.evaluate(() => {
        const a = document.querySelector('[style*="aspect-ratio"]');
        return a ? a.style.aspectRatio.replace(/\s/g, '') : '';
      });
      checar(proporcao === '1280/720', `o recorte é 16:9 (1280/720) e não quadrado (veio "${proporcao}")`);
      await page.screenshot({ path: `${PASTA_CAPTURAS}/recorte-video-${tema}.png` }).catch(() => {});
      const antes = await page.evaluate(() => history.length);
      await page.goBack();
      await page.waitForTimeout(600);
      checar((await usarOriginal.count()) === 0 && (await tela.count()) === 1, 'voltar fecha só o recorte e fica na tela');
      checar((await tela.getByRole('img', { name: 'Capa escolhida' }).count()) === 0, 'cancelar o recorte não grava a capa');
      checar((await page.evaluate(() => history.length)) <= antes, 'sem entrada órfã no histórico depois do voltar');
    }
    await envioCapa.setInputFiles(CAPA);
    checar(await usarOriginal.waitFor({ timeout: 5000 }).then(() => true, () => false), 'depois de cancelar, escolher de novo abre o recorte outra vez');
    await page.getByRole('button', { name: 'Cancelar' }).click();
    await page.waitForTimeout(400);
    checar((await tela.getByRole('img', { name: 'Capa escolhida' }).count()) === 0, 'o botão Cancelar também não grava a capa');
    await envioCapa.setInputFiles(CAPA);
    await usarOriginal.waitFor({ timeout: 5000 }).catch(() => {});
    await usarOriginal.click().catch(() => {});
    await page.waitForTimeout(500);
    const previa = tela.getByRole('img', { name: 'Capa escolhida' });
    checar((await previa.count()) === 1, 'confirmar o recorte mostra a prévia da capa');
    const caixa = await previa.boundingBox().catch(() => null);
    checar(!!caixa && Math.abs(caixa.width / caixa.height - 16 / 9) < 0.05, `a prévia é 16:9 (${caixa ? (caixa.width / caixa.height).toFixed(2) : '?'})`);
    checar((await tela.getByText('Trocar a capa').count()) === 1, 'com a capa escolhida o botão vira "Trocar a capa"');
    await tela.getByLabel('Trocar a capa').setInputFiles(CAPA);
    checar(await usarOriginal.waitFor({ timeout: 5000 }).then(() => true, () => false), 'trocar a capa abre o recorte de novo');
    await usarOriginal.click().catch(() => {});
    await page.waitForTimeout(400);

    // arquivo do vídeo
    // Caso Obsession: AVI não toca no app — recusado na escolha, dizendo o que fazer, e nada fica selecionado.
    await tela.getByLabel('Selecionar o arquivo de vídeo').setInputFiles(AVI);
    checar(await tela.locator('[data-erro="formato-video"]').waitFor({ timeout: 4000 }).then(() => true, () => false)
      && /Converta para MP4/.test(await tela.locator('[data-erro="formato-video"]').innerText())
      && (await tela.getByText('Selecionado: clipe.avi').count()) === 0, 'arquivo AVI é recusado na escolha, com o que fazer');
    await tela.getByLabel('Selecionar o arquivo de vídeo').setInputFiles(MP4);
    checar(await tela.locator('[data-erro="formato-video"]').waitFor({ state: 'detached', timeout: 4000 }).then(() => true, () => false), 'escolher um MP4 depois tira o aviso de formato');
    checar((await tela.innerText()).includes('Selecionado: clipe.mp4'), 'o arquivo de vídeo escolhido aparece como "Selecionado: clipe.mp4"');
    const link = tela.getByRole('textbox', { name: 'Arquivo ou Link do Vídeo (YouTube / Drive)' });
    checar((await link.count()) === 1, 'o campo do link tem rótulo acessível');
    await link.fill('https://youtu.be/xyz');
    await tela.getByRole('button', { name: 'Tirar o arquivo de vídeo' }).click();
    checar(!(await tela.innerText()).includes('Selecionado: clipe.mp4'), '"Tirar o arquivo de vídeo" apaga a seleção');
    checar((await link.inputValue()) === 'https://youtu.be/xyz', 'tirar o arquivo não mexe no link');
    checar((await tela.evaluate((t) => t.scrollWidth <= t.clientWidth + 1)), 'nada estoura a largura da tela');
    checar(erros.length === 0, `sem erro de JavaScript (arquivos)${erros.length ? ' — ' + erros[0] : ''}`);
    await ctx.close();
  }

  // Cena 1 — validação: título vazio não abre o resumo, e o erro aparece junto do botão
  {
    const { page, ctx, erros, tela } = await abrirTela();
    await publicar(tela).click();
    await page.waitForTimeout(400);
    const alerta = await tela.getByRole('alert').innerText().catch(() => '');
    checar(alerta.includes('Informe o Título do Vídeo.'), 'título vazio: Publicar mostra "Informe o Título do Vídeo."');
    checar((await folhaConfirmar(page).count()) === 0, 'título vazio: a folha "Confirmar publicação" não abre');
    await tela.getByRole('textbox', { name: 'Título do Vídeo' }).fill('Algo');
    await publicar(tela).click();
    await page.waitForTimeout(400);
    checar((await tela.getByRole('alert').innerText().catch(() => '')).includes('Selecione pelo menos uma Música Vinculada.'), 'sem música: "Selecione pelo menos uma Música Vinculada."');
    checar(erros.length === 0, `sem erro de JavaScript (validação)${erros.length ? ' — ' + erros[0] : ''}`);
    await ctx.close();
  }

  // Cena 2 — categoria Video, só link: duplo aviso, POST campo a campo no /api/gestao/video, warning, limpeza parcial
  {
    const reg = novoReg();
    const resposta = json({ success: true, warning: 'NAO-DEVE-APARECER', data: { codigoUnico: 'EMP001', warning: 'Tópico sem foto' } });
    const { page, ctx, erros, tela } = await abrirTela(rotasDeEnvio(reg, { respostaPost: resposta }));
    await preencher(page, tela, 'Entrevista X');
    await tela.getByRole('textbox', { name: 'Descrição do Vídeo (Opcional)' }).fill('  Uma sinopse.  ');
    await tela.getByRole('textbox', { name: 'Artista participante #2' }).fill('Convidado');
    // Escape fecha a lista de sugestões do participante, que fica ABERTA por cima do botão
    // "Adicionar participante" logo abaixo (é o que um dedo faz: tocar fora antes de seguir).
    // Mesma peça e mesmo contorno da entrega 1. Registrado como pendência: a lista cobrir o
    // botão seguinte vem de `ArtistaParticipanteInput`, que já está no main, e não desta tela.
    await tela.getByRole('textbox', { name: 'Artista participante #2' }).press('Escape');
    // Clique de verdade, não `dispatchEvent`, mas rolando o botão para o MEIO da tela antes.
    // O Playwright rola o mínimo necessário, o que encosta o botão na borda — e lá ele cai sob o
    // <header> fixo do topo ou a <nav> de abas do rodapé, que interceptam o toque. Rolar ao
    // centro é o que um dedo faz, e mantém a checagem de alcançabilidade do Playwright de pé
    // (`dispatchEvent` a pularia, escondendo um botão que de fato ninguém alcança).
    await tocar(tela.getByRole('button', { name: 'Adicionar participante' }));
    await tocar(tela.getByRole('button', { name: 'Adicionar participante' }));
    await tela.getByRole('textbox', { name: 'Artista participante #4' }).fill('   ');
    await tela.getByRole('textbox', { name: 'Arquivo ou Link do Vídeo (YouTube / Drive)' }).fill('  https://youtu.be/xyz  ');
    await abrirResumo(page, tela);
    const folha = folhaConfirmar(page);
    const txt = await folha.innerText().catch(() => '');
    for (const r of ['Artista Responsável', 'Título', 'Categoria', 'Músicas Vinculadas', 'Participantes']) checar(txt.includes(r), `o resumo mostra "${r}"`);
    checar(txt.includes('Artista Teste - Anti Hero') && txt.includes('Convidado') && txt.includes('Entrevista X'), 'o resumo traz a música, o participante e o título');
    checar(!txt.includes('Programa Empire TV'), 'sem programa, o resumo não tem a linha "Programa Empire TV"');
    const aviso = folha.locator('[data-aviso="confirmar"]');
    checar((await aviso.innerText().catch(() => '')).includes('Categoria "Video" NÃO conta pontos no chart do YouTube'), 'categoria Video: o duplo aviso traz o aviso dos pontos do YouTube');
    checar((await folha.getByRole('button', { name: 'Publicar agora' }).count()) === 1 && (await folha.getByRole('button', { name: 'Voltar e revisar' }).count()) === 1, 'a folha tem "Publicar agora" e "Voltar e revisar"');
    await page.screenshot({ path: `${PASTA_CAPTURAS}/duplo-aviso-${tema}.png` }).catch(() => {});
    // voltar fecha só o duplo aviso
    const n0 = await page.evaluate(() => history.length);
    await page.goBack();
    await page.waitForTimeout(600);
    checar((await folhaConfirmar(page).count()) === 0 && (await tela.count()) === 1, 'voltar fecha só o duplo aviso e fica na tela');
    checar(reg.video.length === 0, 'fechar o duplo aviso não publica nada');
    await abrirResumo(page, tela);
    await folha.getByRole('button', { name: 'Voltar e revisar' }).click();
    await page.waitForTimeout(500);
    checar((await folhaConfirmar(page).count()) === 0 && reg.video.length === 0, '"Voltar e revisar" fecha sem publicar');
    checar((await page.evaluate(() => history.length)) <= n0 + 2, 'sem entrada órfã no histórico');
    await abrirResumo(page, tela);
    await confirmar(page);
    await page.waitForTimeout(1500);
    checar(reg.video.length === 1 && reg.pendente.length === 0, `1 POST, em /api/gestao/video (veio ${reg.video.length} / pendente ${reg.pendente.length})`);
    const { nomeJogador, ...corpo } = reg.video[0] || {};
    const esperado = {
      tituloVideo: 'Entrevista X', artistaResponsavel: 'Artista Teste', categoriaVideo: 'Video',
      musicasVinculadas: ['Artista Teste - Anti Hero'], descricao: 'Uma sinopse.', participantes: ['Convidado'],
      capaUrl: '', mediaUrl: 'https://youtu.be/xyz',
    };
    const chaves = [...new Set([...Object.keys(esperado), ...Object.keys(corpo)])];
    const difs = chaves.filter((k) => JSON.stringify(corpo[k]) !== JSON.stringify(esperado[k]));
    checar(difs.length === 0, `o corpo do POST bate campo a campo${difs.length ? ' — diferem: ' + difs.map((k) => `${k}=${JSON.stringify(corpo[k])}`).join(', ') : ''}`);
    checar(typeof nomeJogador === 'string' && nomeJogador.length > 0, `nomeJogador vai preenchido (${nomeJogador})`);
    checar(!('dataLancamento' in corpo) && !('dataPrograma' in corpo), 'sem material antigo nem programa, nem dataLancamento nem dataPrograma vão no corpo');
    checar(reg.sessoes === 0 && reg.capas === 0, 'só link: nada é enviado ao Drive');
    const ok = await tela.getByRole('status').innerText().catch(() => '');
    checar(ok.includes('Vídeo publicado com sucesso! ⚠️ Tópico sem foto'), `sucesso com o warning do servidor (data.data.warning) junto: "${ok.replace(/\n/g, ' ')}"`);
    checar(!ok.includes('NAO-DEVE-APARECER'), 'o warning de fora de data (data.warning) não é usado');
    // limpeza parcial
    checar((await tela.getByRole('textbox', { name: 'Título do Vídeo' }).inputValue()) === '', 'limpa: o título');
    checar((await tela.locator('[data-musica-escolhida]').count()) === 0, 'limpa: as músicas vinculadas');
    checar((await tela.getByRole('textbox', { name: 'Artista participante #2' }).inputValue()) === '' && (await tela.getByRole('textbox', { name: /^Artista participante #/ }).count()) === 1, 'limpa: os participantes (volta a 1 campo vazio)');
    checar((await tela.innerText()).includes('Artista Teste'), 'NÃO limpa: o artista');
    checar((await tela.innerText()).includes('Video'), 'NÃO limpa: a categoria');
    checar((await tela.getByRole('textbox', { name: 'Descrição do Vídeo (Opcional)' }).inputValue()) === '  Uma sinopse.  ', 'NÃO limpa: a descrição');
    checar((await tela.getByRole('textbox', { name: 'Arquivo ou Link do Vídeo (YouTube / Drive)' }).inputValue()) === '  https://youtu.be/xyz  ', 'NÃO limpa: o link do vídeo');
    checar((await tela.getByRole('alert').count()) === 0, 'sem alerta de erro depois de publicar');
    checar(!(await publicar(tela).isDisabled().catch(() => true)), 'depois de publicar o botão volta');
    checar(erros.length === 0, `sem erro de JavaScript (cena 2)${erros.length ? ' — ' + erros[0] : ''}`);
    await ctx.close();
  }

  // Cena 3 — programa: endpoint pendente, corpo com as duas datas, arquivo vence o link, limpeza do que sobra
  {
    const reg = novoReg();
    const { page, ctx, erros, tela } = await abrirTela(rotasDeEnvio(reg));
    await escolherCategoria(page, tela, 'Comercial');
    await tela.getByRole('switch', { name: 'Material antigo' }).click();
    await tela.getByLabel('Data real de lançamento').fill('2020-01-02');
    await tela.getByRole('switch', { name: INTERRUPTOR }).click();
    await tela.getByLabel('Data do programa').fill('2026-12-20');
    await preencher(page, tela, 'Comercial Y');
    await tela.getByRole('textbox', { name: 'Arquivo ou Link do Vídeo (YouTube / Drive)' }).fill('https://youtu.be/descartado');
    await tela.getByLabel('Selecionar a capa').setInputFiles(CAPA);
    await page.getByRole('button', { name: 'Usar original' }).click();
    await tela.getByLabel('Selecionar o arquivo de vídeo').setInputFiles(MP4);
    await abrirResumo(page, tela);
    const folha = folhaConfirmar(page);
    const txt = await folha.innerText().catch(() => '');
    checar(txt.includes('Programa Empire TV') && txt.includes('20/12/2026'), `com programa, o resumo traz a linha "Programa Empire TV" com a data em formato BR`);
    checar((await folha.locator('[data-aviso="confirmar"]').innerText().catch(() => '')).includes('Esse vídeo NÃO será publicado agora'), 'com programa, o duplo aviso traz o OUTRO texto ("NÃO será publicado agora")');
    checar(!(await folha.innerText()).includes('NÃO conta pontos'), 'com programa, o aviso dos pontos do YouTube não aparece');
    await confirmar(page);
    await page.waitForTimeout(2500);
    checar(reg.pendente.length === 1 && reg.video.length === 0, `1 POST, em /api/gestao/video-empire-tv-pendente (veio ${reg.pendente.length} / video ${reg.video.length})`);
    const { nomeJogador, ...corpo } = reg.pendente[0] || {};
    const esperado = {
      tituloVideo: 'Comercial Y', artistaResponsavel: 'Artista Teste', categoriaVideo: 'Comercial',
      musicasVinculadas: ['Artista Teste - Anti Hero'], descricao: '', participantes: [],
      capaUrl: 'https://drive/capa.jpg', mediaUrl: LINK_DRIVE, dataLancamento: '2020-01-02', dataPrograma: '2026-12-20',
    };
    const chaves = [...new Set([...Object.keys(esperado), ...Object.keys(corpo)])];
    const difs = chaves.filter((k) => JSON.stringify(corpo[k]) !== JSON.stringify(esperado[k]));
    checar(difs.length === 0, `o corpo do POST pendente bate campo a campo${difs.length ? ' — diferem: ' + difs.map((k) => `${k}=${JSON.stringify(corpo[k])}`).join(', ') : ''}`);
    checar(reg.sessoes === 1 && reg.capas === 1, 'a capa subiu e o vídeo abriu 1 sessão de envio direto');
    checar(reg.descartes.length === 0, 'POST ok: nada é descartado');
    checar((await tela.getByRole('status').innerText().catch(() => '')).includes('Vídeo enviado! Fica pendente até o Admin da Empire TV liberar o tópico.'), 'a mensagem de sucesso é a do programa');
    // limpeza parcial (o que sobra)
    checar((await tela.getByRole('textbox', { name: 'Título do Vídeo' }).inputValue()) === '' && (await tela.locator('[data-musica-escolhida]').count()) === 0, 'limpa: título e músicas');
    checar((await tela.getByRole('img', { name: 'Capa escolhida' }).count()) === 0, 'limpa: a capa (arquivo e prévia)');
    checar(!(await tela.innerText()).includes('Selecionado: clipe.mp4'), 'limpa: o arquivo de vídeo');
    checar((await tela.getByRole('switch', { name: INTERRUPTOR }).getAttribute('aria-checked')) === 'false' && (await tela.getByLabel('Data do programa').count()) === 0, 'limpa: o interruptor do programa e a data do programa');
    checar((await tela.getByLabel('Data real de lançamento').inputValue()) === '', 'limpa: a data do material antigo');
    checar((await tela.getByRole('switch', { name: 'Material antigo' }).getAttribute('aria-checked')) === 'true', 'NÃO limpa: o interruptor "Material antigo"');
    checar((await tela.innerText()).includes('Comercial'), 'NÃO limpa: a categoria');
    checar((await tela.getByRole('textbox', { name: 'Arquivo ou Link do Vídeo (YouTube / Drive)' }).inputValue()) === 'https://youtu.be/descartado', 'NÃO limpa: o link do vídeo');
    checar(erros.length === 0, `sem erro de JavaScript (cena 3)${erros.length ? ' — ' + erros[0] : ''}`);
    await ctx.close();
  }

  // Cena 3b — Music Video sem programa: mensagem própria e nenhum aviso de pontos
  {
    const reg = novoReg();
    const { page, ctx, tela } = await abrirTela(rotasDeEnvio(reg));
    await escolherCategoria(page, tela, 'Music Video');
    await preencher(page, tela, 'Clipe Z');
    await abrirResumo(page, tela);
    checar((await folhaConfirmar(page).locator('[data-aviso="confirmar"]').count()) === 0, 'Music Video sem programa: o duplo aviso não tem aviso nenhum');
    await confirmar(page);
    await page.waitForTimeout(1200);
    checar(reg.video.length === 1 && reg.video[0].categoriaVideo === 'Music Video', 'Music Video: 1 POST em /api/gestao/video');
    checar((await tela.getByRole('status').innerText().catch(() => '')).includes('Music Video publicado com sucesso!'), 'a mensagem é "Music Video publicado com sucesso!"');
    await ctx.close();
  }

  // Cena 4 — dois toques, um POST
  {
    const reg = novoReg();
    const { page, ctx, erros, tela } = await abrirTela(rotasDeEnvio(reg, { atrasoPost: 1500 }));
    await preencher(page, tela);
    await abrirResumo(page, tela);
    const agora = folhaConfirmar(page).getByRole('button', { name: 'Publicar agora' });
    await agora.click().catch(() => {});
    await agora.click({ timeout: 800 }).catch(() => {});
    await page.waitForTimeout(300);
    const btn = publicar(tela);
    checar(await btn.isDisabled().catch(() => false), 'o botão Publicar fica desligado enquanto envia');
    checar((await btn.innerText().catch(() => '')).includes('Publicando'), 'o botão diz "Publicando…" enquanto envia');
    await btn.click({ timeout: 800, force: true }).catch(() => {});
    await page.waitForTimeout(2500);
    checar(reg.video.length === 1, `dois toques seguidos mandam 1 POST só (veio ${reg.video.length})`);
    checar(!(await btn.isDisabled().catch(() => true)), 'depois da resposta o botão Publicar volta');
    checar(erros.length === 0, `sem erro de JavaScript (dois toques)${erros.length ? ' — ' + erros[0] : ''}`);
    await ctx.close();
  }

  // Cena 5 — a faixa de envio aparece durante o envio e some no fim.
  // O número no meio do envio NÃO se prova aqui: com o upload segurado por rota do Playwright o navegador
  // não emite xhr.upload.onprogress (0 disparos com 70 bytes e com 8 MB). O número que anda com os bytes
  // está provado em src/lib/envioComProgresso.test.ts e src/lib/gestao/novoVideo.test.ts.
  {
    const reg = novoReg();
    const { page, ctx, erros, tela } = await abrirTela(rotasDeEnvio(reg, { atrasoCapa: 2500 }));
    await tela.getByLabel('Selecionar a capa').setInputFiles(CAPA);
    await page.getByRole('button', { name: 'Usar original' }).click();
    await preencher(page, tela);
    await abrirResumo(page, tela);
    await confirmar(page);
    const vi = [];
    for (let i = 0; i < 8; i++) {
      await page.waitForTimeout(250);
      const t = await page.locator('[data-envio]').innerText().catch(() => null);
      if (t !== null) vi.push(t.replace(/\s+/g, ' '));
    }
    console.log(`     ${pre}  [data-envio] visto: ${JSON.stringify([...new Set(vi)])}`);
    checar(vi.length > 0 && vi.every((t) => /Enviando a capa \d+%/.test(t)), 'durante o envio a faixa [data-envio] aparece com "Enviando a capa" e um número');
    await page.screenshot({ path: `${PASTA_CAPTURAS}/envio-video-${tema}.png` }).catch(() => {});
    await page.waitForTimeout(3000);
    checar(reg.video.length === 1 && reg.video[0].capaUrl === 'https://drive/capa.jpg', 'depois do envio, 1 POST com a capaUrl devolvida');
    checar((await page.locator('[data-envio]').count()) === 0, 'a faixa some no fim');
    checar(erros.length === 0, `sem erro de JavaScript (faixa)${erros.length ? ' — ' + erros[0] : ''}`);
    await ctx.close();
  }

  // Cena 6 — o envio do vídeo falha: NENHUM POST, e a mensagem aparece JUNTO do botão Publicar
  {
    const reg = novoReg();
    const { page, ctx, erros, tela } = await abrirTela(rotasDeEnvio(reg, { sessaoFalha: true }));
    await preencher(page, tela);
    await tela.getByLabel('Selecionar o arquivo de vídeo').setInputFiles(MP4);
    await abrirResumo(page, tela);
    await confirmar(page);
    await page.waitForTimeout(3500);
    checar(reg.video.length === 0 && reg.pendente.length === 0, `envio falhou: zero POST de cadastro (veio ${reg.video.length + reg.pendente.length})`);
    const alertas = await tela.getByRole('alert').allInnerTexts();
    checar(alertas.length === 1 && alertas[0].includes('sessão negada'), `a tela mostra UM erro, com o motivo (${alertas.join(' | ').slice(0, 90)})`);
    const junto = await page.evaluate(() => {
      const a = document.querySelector('[data-tela="novo-video"] [role="alert"]');
      const b = [...document.querySelectorAll('[data-tela="novo-video"] button')].find((x) => /^Publicar$/.test(x.textContent.trim()));
      if (!a || !b) return false;
      const ra = a.getBoundingClientRect(); const rb = b.getBoundingClientRect();
      return a.parentElement === b.parentElement && ra.bottom <= rb.top + 1 && rb.top - ra.bottom < 40;
    });
    checar(junto, 'o erro está no mesmo bloco do botão Publicar, logo acima dele (não perdido em outra seção)');
    checar(await tela.getByRole('alert').isVisible(), 'o erro está visível');
    checar(reg.descartes.length === 0, 'o vídeo nunca subiu: nada para descartar');
    checar(!(await publicar(tela).isDisabled().catch(() => true)), 'depois da falha o botão Publicar volta');
    checar((await tela.getByRole('textbox', { name: 'Título do Vídeo' }).inputValue()) === 'Entrevista X', 'a falha não limpa o formulário');
    await page.screenshot({ path: `${PASTA_CAPTURAS}/erro-envio-${tema}.png` }).catch(() => {});
    checar(erros.length === 0, `sem erro de JavaScript (envio falho)${erros.length ? ' — ' + erros[0] : ''}`);
    await ctx.close();
  }

  // Cena 7 — o POST falha DEPOIS de o vídeo subir: o vídeo vai para a lixeira
  {
    const reg = novoReg();
    const { page, ctx, erros, tela } = await abrirTela(rotasDeEnvio(reg, { respostaPost: json({ success: false, error: 'banco caiu' }, 500) }));
    await preencher(page, tela);
    await tela.getByLabel('Selecionar o arquivo de vídeo').setInputFiles(MP4);
    await abrirResumo(page, tela);
    await confirmar(page);
    await page.waitForTimeout(2500);
    checar(reg.video.length === 1 && reg.sessoes === 1, 'o vídeo subiu e o POST foi tentado');
    checar(reg.descartes.length === 1 && reg.descartes[0].fileId === ID_DRIVE, `POST falhou: o vídeo enviado foi descartado (${JSON.stringify(reg.descartes)})`);
    const alertas = await tela.getByRole('alert').allInnerTexts();
    checar(alertas.length === 1 && alertas[0].includes('banco caiu'), `a mensagem do servidor aparece junto do botão (${alertas.join(' | ').slice(0, 60)})`);
    checar((await tela.getByRole('status').count()) === 0, 'sem mensagem de sucesso');
    checar((await tela.getByRole('textbox', { name: 'Título do Vídeo' }).inputValue()) === 'Entrevista X' && (await tela.innerText()).includes('Selecionado: clipe.mp4'), 'a falha do POST não limpa o formulário (dá para tentar de novo)');
    checar(!(await publicar(tela).isDisabled().catch(() => true)), 'depois da falha o botão Publicar volta');
    checar(erros.length === 0, `sem erro de JavaScript (POST falho)${erros.length ? ' — ' + erros[0] : ''}`);
    await ctx.close();
  }

  // Cena 8 — POST falha com só link: nada subiu, nada a descartar
  {
    const reg = novoReg();
    const { page, ctx, tela } = await abrirTela(rotasDeEnvio(reg, { respostaPost: json({ success: false, error: 'banco caiu' }, 500) }));
    await preencher(page, tela);
    await tela.getByRole('textbox', { name: 'Arquivo ou Link do Vídeo (YouTube / Drive)' }).fill('https://youtu.be/xyz');
    await abrirResumo(page, tela);
    await confirmar(page);
    await page.waitForTimeout(1500);
    checar(reg.video.length === 1 && reg.descartes.length === 0, 'POST falhou com só link: nenhum descarte (o link colado não é um arquivo nosso)');
    checar((await tela.getByRole('alert').innerText().catch(() => '')).includes('banco caiu'), 'a mensagem do servidor aparece');
    await ctx.close();
  }
}
if (rodar('publicar')) for (const tema of TEMAS) await secaoPublicar(tema);

// ---- Performance em fotos (23/12): a caixinha, o campo de fotos e as travas --------------------
async function performanceEmFotos(tema) {
  const pre = `${tema.padEnd(6)} Fotos   `;
  const checar = (ok, msg) => { if (ok) { oks++; console.log(`OK   ${pre}  ${msg}`); } else falhas.push(`${pre}: ${msg}`); };
  const abrirTela = async (extra, largura = 390) => {
    const { page, ctx } = await abrirPagina(browser, {
      largura, altura: 844, perfil: 'jogador', beta: { modo: 'todos', versao: 'beta' }, dados: DADOS,
    });
    if (tema === 'claro') {
      await ctx.addInitScript(() => {
        try { localStorage.setItem('empire_tema', 'claro'); localStorage.setItem('empire_tema_ativo', 'claro'); } catch {}
      });
    }
    if (extra) await extra(page);
    await page.goto(base + '/empire-play/gestao?tab=video', { waitUntil: 'domcontentloaded' });
    const veio = await page.locator(MARCA).waitFor({ timeout: 20000 }).then(() => true, () => false);
    if (!veio) {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.locator(MARCA).waitFor({ timeout: 30000 }).catch(() => {});
    }
    await page.waitForTimeout(500);
    return { page, ctx, tela: page.locator(MARCA) };
  };
  const chave = (tela) => tela.locator('[data-chave="performance-fotos"]');
  const porFotos = async (tela, quantas) => {
    await tela.locator('#novo-video-fotos').setInputFiles(
      Array.from({ length: quantas }, (_, i) => ({ name: `foto${i + 1}.jpg`, mimeType: 'image/jpeg', buffer: PNG1 })),
    );
  };
  const TEXTO5 = 'Primeira linha.\nSegunda linha.\nTerceira linha.\nQuarta linha.\nQuinta linha.';
  const escolherMusica = async (page, tela, id = 'm1') => {
    await tela.locator('[data-acao="acrescentar-musica"]').click();
    const f = page.getByRole('dialog', { name: 'Músicas vinculadas' });
    await f.waitFor({ timeout: 5000 });
    await f.locator(`[data-musica="${id}"]`).click();
    await page.waitForTimeout(300);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
  };

  // Cena A — a caixinha troca a tela e desmarcar devolve a de hoje
  {
    const { page, ctx, tela } = await abrirTela();
    checar((await chave(tela).count()) === 1, 'a caixinha "Performance em fotos" existe na tela');
    checar((await tela.locator('[data-campo="fotos"]').count()) === 0, 'desmarcada: o campo de fotos não aparece');
    await chave(tela).click();
    await page.waitForTimeout(400);
    checar((await tela.locator('[data-campo="fotos"]').count()) === 1, 'marcada: o campo de fotos aparece');
    checar((await tela.getByRole('textbox', { name: /Arquivo ou Link do Vídeo/ }).count()) === 0, 'marcada: o campo de link do vídeo some');
    checar((await tela.locator('[data-bloco="programa"]').count()) === 0, 'marcada: o bloco do programa some');
    checar(!(await tela.innerText()).includes('Categoria / Tipo de Vídeo'), 'marcada: a linha de categoria some');
    await chave(tela).click();
    await page.waitForTimeout(400);
    checar(
      (await tela.locator('[data-campo="fotos"]').count()) === 0
      && (await tela.getByRole('textbox', { name: /Arquivo ou Link do Vídeo/ }).count()) === 1
      && (await tela.innerText()).includes('Categoria / Tipo de Vídeo'),
      'desmarcada de novo: a tela volta a ser a de hoje',
    );
    await ctx.close();
  }

  // Cena B — as travas: 3 fotos, 10 fotos, 5 parágrafos
  {
    const { page, ctx, tela } = await abrirTela();
    await chave(tela).click();
    await page.waitForTimeout(300);
    await tela.getByRole('textbox', { name: 'Título do Vídeo' }).fill('Noite no Teatro');
    await escolherMusica(page, tela);
    await porFotos(tela, 2);
    await page.waitForTimeout(400);
    checar((await tela.locator('[data-foto-previa]').count()) === 2, 'as 2 fotos escolhidas aparecem em prévia');
    await tela.getByRole('button', { name: /^Publica(r|ndo…)$/ }).click();
    await page.waitForTimeout(400);
    const erro1 = await tela.getByRole('alert').innerText().catch(() => '');
    checar(erro1.includes('pelo menos 3 fotos'), `com 2 fotos o erro fala das 3 fotos (veio: ${erro1.slice(0, 60)})`);
    await porFotos(tela, 9);
    await page.waitForTimeout(400);
    checar((await tela.locator('[data-foto-previa]').count()) === 10, 'passar de 10 corta no 10 (2 + 9 = 10)');
    const contador = await tela.locator('[data-contador-fotos]').innerText().catch(() => '');
    checar(contador.includes('10') && contador.includes('de'), `o contador mostra "10 de 10" (veio: ${contador})`);
    await tela.getByRole('button', { name: 'Tirar a foto 1', exact: true }).click();
    await page.waitForTimeout(300);
    checar((await tela.locator('[data-foto-previa]').count()) === 9, 'tirar uma foto deixa 9');
    // texto curto demais
    await tela.getByRole('textbox', { name: /Descrição da performance/ }).fill('Uma linha.\nOutra linha.');
    await tela.getByRole('button', { name: /^Publica(r|ndo…)$/ }).click();
    await page.waitForTimeout(400);
    const erro2 = await tela.getByRole('alert').innerText().catch(() => '');
    checar(erro2.includes('5 parágrafos'), `com 2 parágrafos o erro fala dos 5 (veio: ${erro2.slice(0, 60)})`);
    await ctx.close();
  }

  // Cena C — publica: sobe as fotos, manda a categoria nova e as fotos no POST
  {
    const reg = novoReg();
    const { page, ctx, tela } = await abrirTela(rotasDeEnvio(reg, { driveDeVerdade: true }));
    await chave(tela).click();
    await page.waitForTimeout(300);
    await tela.getByRole('textbox', { name: 'Título do Vídeo' }).fill('Noite no Teatro');
    await escolherMusica(page, tela);
    await porFotos(tela, 3);
    await page.waitForTimeout(400);
    await tela.getByRole('textbox', { name: /Descrição da performance/ }).fill(TEXTO5);
    await tela.getByRole('button', { name: /^Publica(r|ndo…)$/ }).click();
    const folha = page.getByRole('dialog', { name: 'Confirmar publicação' });
    await folha.waitFor({ timeout: 5000 }).catch(() => {});
    const resumo = await folha.innerText().catch(() => '');
    checar(resumo.includes('3') && /Fotos/i.test(resumo), `o resumo mostra as fotos (veio: ${resumo.replace(/\n/g, ' | ').slice(0, 120)})`);
    checar(!/YouTube/i.test(resumo), 'o resumo não fala do chart do YouTube numa performance em fotos');
    await folha.getByRole('button', { name: 'Publicar agora' }).click().catch(() => {});
    await page.waitForTimeout(2000);
    checar(reg.capas === 3, `subiu as 3 fotos pelo /api/gestao/upload (subiu ${reg.capas})`);
    checar(reg.sessoes === 0, 'não abriu sessão de vídeo (não existe vídeo aqui)');
    checar(reg.video.length === 1, `fez 1 POST em /api/gestao/video (fez ${reg.video.length})`);
    const corpo = reg.video[0] || {};
    checar(corpo.categoriaVideo === 'Performance em fotos', `o POST manda a categoria nova (veio: ${corpo.categoriaVideo})`);
    checar(Array.isArray(corpo.fotos) && corpo.fotos.length === 3 && new Set(corpo.fotos).size === 3, `o POST manda as 3 fotos, na ordem e sem repetir (veio: ${JSON.stringify(corpo.fotos)})`);
    checar((corpo.descricao || '').split('\n').filter(Boolean).length === 5, 'o POST manda o texto com os 5 parágrafos');
    checar((await tela.getByRole('status').innerText().catch(() => '')).length > 0, 'a tela avisa que publicou');
    await ctx.close();
  }

  // Cena D — POST falhou: as fotos que subiram agora vão para a lixeira
  {
    const reg = novoReg();
    const { page, ctx, tela } = await abrirTela(rotasDeEnvio(reg, { driveDeVerdade: true, respostaPost: json({ success: false, error: 'banco caiu' }, 500) }));
    await chave(tela).click();
    await page.waitForTimeout(300);
    await tela.getByRole('textbox', { name: 'Título do Vídeo' }).fill('Noite no Teatro');
    await escolherMusica(page, tela);
    await porFotos(tela, 3);
    await page.waitForTimeout(400);
    await tela.getByRole('textbox', { name: /Descrição da performance/ }).fill(TEXTO5);
    await tela.getByRole('button', { name: /^Publica(r|ndo…)$/ }).click();
    const folha = page.getByRole('dialog', { name: 'Confirmar publicação' });
    await folha.waitFor({ timeout: 5000 }).catch(() => {});
    await folha.getByRole('button', { name: 'Publicar agora' }).click().catch(() => {});
    for (let i = 0; i < 40 && reg.descartes.length < 3; i++) await page.waitForTimeout(250);
    checar(reg.capas === 3, `(diagnóstico) as 3 fotos subiram antes do POST (subiu ${reg.capas})`);
    checar(reg.descartes.length === 3, `as 3 fotos órfãs foram descartadas (descartes: ${reg.descartes.length})`);
    checar((await tela.getByRole('alert').innerText().catch(() => '')).includes('banco caiu'), 'a mensagem do servidor aparece');
    await ctx.close();
  }

  // Cena E — 320 px: nada estoura e os alvos de toque continuam de 44 px
  {
    const { page, ctx, tela } = await abrirTela(null, 320);
    await chave(tela).click();
    await page.waitForTimeout(300);
    await porFotos(tela, 3);
    await page.waitForTimeout(500);
    const estourou = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    checar(!estourou, '320 px: a tela não rola na horizontal com o campo de fotos aberto');
    const pequenos = await tela.locator('[data-campo="fotos"] button').evaluateAll((bs) =>
      bs.filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && (r.width < 44 || r.height < 44); }).map((b) => b.getAttribute('aria-label') || b.textContent),
    );
    checar(pequenos.length === 0, `320 px: todo botão do campo de fotos tem 44 px (pequenos: ${JSON.stringify(pequenos)})`);
    await ctx.close();
  }
}
if (rodar('fotos')) for (const tema of TEMAS) await performanceEmFotos(tema);

await browser.close();
if (falhas.length) {
  console.log(`\n${falhas.length} FALHA(S):`);
  for (const f of falhas) console.log(`  - ${f}`);
  process.exit(1);
}
console.log(`\nTUDO OK: ${oks} verificações — a tela nova só aparece onde deve; a seção O vídeo, o interruptor do programa, as músicas vinculadas, os arquivos e o Publicar (duplo aviso, os dois endpoints, descarte, limpeza parcial) funcionam, nos dois temas.`);
