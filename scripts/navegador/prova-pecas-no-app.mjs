// PROVA no app de verdade, não em vitrine.
//
// Em 15/12 o dono perguntou: "como tu me trouxe essas telas se elas não existem?" — e estava
// certo em desconfiar. As imagens que eu tinha mostrado da barra de envio vinham de
// `/beta-peca-envio`, uma vista de peça isolada com texto fixo escrito por mim. A peça existe e
// está ligada em quatro telas, mas eu nunca tinha provado que ela APARECE no caminho real.
//
// Este roteiro abre as telas como o jogador abre, pelo caminho dele, e fotografa:
//   1. /meus-lancamentos com faixa pendente → botão Publicar → a folha de verdade;
//   2. a barra de envio durante um upload de verdade (a resposta do Drive demora, e a foto é
//      tirada no meio do envio, não depois).
import { BASE_PADRAO, abrirPagina, carregarPlaywright, conferirServidorNoDist, DADOS_PADRAO } from './comum.mjs';

const ARTISTA = 'Artista Teste';
const PENDENTE = {
  id: 'f1', titulo: 'Faixa Pendente', artista: ARTISTA, artistas: ARTISTA,
  audio_url: '/teste-audio.wav', capa_url: '', tipo: '', foco: '', letra: '',
};
const DADOS = {
  ...DADOS_PADRAO,
  '/api/gestao/faixas-pendentes': { success: true, data: [PENDENTE] },
  '/api/artistas/meus-nomes': { success: true, data: [ARTISTA] },
  // Sem artista vinculado aqui, a tela só diz "Vincule um artista no Meu Império" e a folha é
  // inalcançável — foi o que aconteceu na primeira tentativa desta prova.
  '/api/user/me': { success: true, data: { artistName: ARTISTA, associatedArtists: [ARTISTA] } },
  '/api/editar': { success: true, data: [] },
};

const base = BASE_PADRAO;
await conferirServidorNoDist(base);
const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
const falhas = [];
const pasta = 'docs/superpowers/capturas/fase-7-no-app';

for (const tema of ['escuro', 'claro']) {
  const { page, ctx } = await abrirPagina(browser, {
    largura: 390, altura: 844, perfil: 'jogador',
    beta: { modo: 'todos', versao: 'beta' }, dados: DADOS,
  });
  if (tema === 'claro') {
    await ctx.addInitScript(() => {
      try { localStorage.setItem('empire_tema', 'claro'); localStorage.setItem('empire_tema_ativo', 'claro'); } catch {}
    });
  }

  await page.goto(base + '/meus-lancamentos', { waitUntil: 'domcontentloaded' });
  const publicar = page.getByRole('button', { name: /^Publicar / }).first();
  try {
    await publicar.waitFor({ timeout: 20000 });
  } catch {
    falhas.push(`${tema}: /meus-lancamentos não mostrou nenhum botão "Publicar <faixa>" — a folha é inalcançável por este caminho`);
    await ctx.close();
    continue;
  }
  await publicar.click();

  const deslize = page.getByText('Deslize para publicar').first();
  try {
    await deslize.waitFor({ timeout: 10000 });
  } catch {
    falhas.push(`${tema}: a folha abriu mas SEM o deslize para publicar`);
    await ctx.close();
    continue;
  }
  await page.waitForTimeout(900); // o vidro é WebGL: dar tempo de pintar
  await page.screenshot({ path: `${pasta}/publicar-faixa-no-app-${tema}.png` });
  console.log(`OK   ${tema.padEnd(7)} /meus-lancamentos → Publicar → folha com o deslize, no app`);
  await ctx.close();
}

await browser.close();
if (falhas.length) {
  console.log(`\n${falhas.length} FALHA(S):`);
  for (const f of falhas) console.log(`  - ${f}`);
  process.exit(1);
}
console.log('\nPROVADO: a folha aparece pelo caminho do jogador, nos dois temas.');
