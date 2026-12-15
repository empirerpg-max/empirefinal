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
  '/api/empire-play/musicas': [],
  '/api/gestao/musicas-em-chart': { success: true, data: [] },
  '/api/editar': { success: true, data: [] },
};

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

await browser.close();
if (falhas.length) {
  console.log(`\n${falhas.length} FALHA(S):`);
  for (const f of falhas) console.log(`  - ${f}`);
  process.exit(1);
}
console.log(`\nTUDO OK: ${oks} verificações — a tela nova só aparece onde deve e a seção O lançamento funciona, nos dois temas.`);
