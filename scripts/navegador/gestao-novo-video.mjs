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
  '/api/empire-play/musicas': [],
  '/api/gestao/musicas-em-chart': { success: true, data: [] },
  '/api/editar': { success: true, data: [] },
};

const MARCA = '[data-tela="novo-video"]';
const MARCA_MUSICA = '[data-tela="nova-musica"]';
const base = BASE_PADRAO;
await conferirServidorNoDist(base);
const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
const falhas = [];
let oks = 0;

async function abrir(tema, versao, url, dados = DADOS) {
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

await browser.close();
if (falhas.length) {
  console.log(`\n${falhas.length} FALHA(S):`);
  for (const f of falhas) console.log(`  - ${f}`);
  process.exit(1);
}
console.log(`\nTUDO OK: ${oks} verificações — a tela nova só aparece onde deve e a seção O vídeo funciona, nos dois temas.`);
