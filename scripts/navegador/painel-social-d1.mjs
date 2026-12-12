// Painel de admin da virada do Social (PainelSocialD1, na Gestão → aba Empire TV).
// A virada tem ordem obrigatória (carregar → contadores → ligar) e o servidor recusa quem
// pula um passo; o painel tem de recusar ANTES do clique, dizendo o motivo, e nunca cortar
// o texto de um botão. Cenários: virgem, carregado, com contadores, ligado.
// Uso: node scripts/navegador/painel-social-d1.mjs      (BASE padrão :8799, precisa do build atual)
import { carregarPlaywright, abrirPagina, BASE_PADRAO } from './comum.mjs';

// A Gestão abre no seletor de ação; a aba Empire TV (onde o painel mora) vem de um clique.
const ROTA = '/empire-play/gestao';

const zeros = { posts: 0, comentarios: 0, perfis: 0, news: 0, banners: 0, curtidas: 0, totalLikes: 0 };
const semContadores = { perfis: 0, posts: 0, curtidas: 0, comentarios: 0, reposts: 0 };

const CENARIOS = {
  virgem: { estado: 'off', noD1: zeros, contadores: semContadores },
  carregado: {
    estado: 'off',
    noD1: { ...zeros, posts: 120, comentarios: 300, perfis: 40, curtidas: 900, totalLikes: 900 },
    contadores: semContadores,
  },
  comContadores: {
    estado: 'off',
    noD1: { ...zeros, posts: 120, comentarios: 300, perfis: 40, curtidas: 900, totalLikes: 900 },
    contadores: { ...semContadores, perfis: 40, posts: 120 },
  },
  ligado: {
    estado: 'on',
    noD1: { ...zeros, posts: 120, comentarios: 300, perfis: 40, curtidas: 900, totalLikes: 900 },
    contadores: { ...semContadores, perfis: 40, posts: 120 },
  },
};

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
let falhas = 0;
const confere = (ok, msg) => { console.log(`${ok ? 'OK   ' : 'FALHA'} ${msg}`); if (!ok) falhas++; };

/** Abre a Gestão com o status do Social simulado; devolve a página e o que foi chamado. */
async function abrir(cenario, { largura = 420 } = {}) {
  const chamadas = [];
  const { page, ctx } = await abrirPagina(browser, {
    largura,
    altura: 900,
    perfil: 'admin',
    beta: { modo: 'desligado', versao: 'anterior' },
    dados: {
      '/api/admin/social-d1/status': (req) => {
        if (req.method() === 'GET') return { success: true, data: CENARIOS[cenario] };
        return { success: true };
      },
      '/api/admin/social-d1/migrar': () => { chamadas.push('migrar'); return { success: true, mensagem: 'Social carregado no D1: 120 post(s).' }; },
      '/api/admin/social-d1/contadores': () => { chamadas.push('contadores'); return { success: true, mensagem: 'Contadores montados para 40 perfil(is).' }; },
      '/api/admin/social-d1/ligar': () => { chamadas.push('ligar'); return { success: true, mensagem: 'Social lendo do D1 (120 post(s)).' }; },
      '/api/admin/social-d1/desligar': () => { chamadas.push('desligar'); return { success: true, mensagem: 'Social voltou a ler da planilha.' }; },
    },
  });
  await page.goto(BASE_PADRAO + ROTA, { waitUntil: 'domcontentloaded' });
  await page.locator('button', { hasText: /^Empire TV$/ }).first().click({ timeout: 15000 });
  await page.locator('h3', { hasText: 'Empire Social no D1' }).waitFor({ timeout: 15000 });
  await page.waitForTimeout(400);
  return { page, ctx, chamadas };
}

/** Estado de cada botão do painel: rótulo, se dá para clicar e o motivo exibido embaixo. */
const lerBotoes = (page) =>
  page.evaluate(() => {
    const h3 = [...document.querySelectorAll('h3')].find((e) => e.textContent.includes('Empire Social no D1'));
    const painel = h3.closest('div').parentElement;
    return [...painel.querySelectorAll('button')]
      .filter((b) => !/Atualizar/.test(b.textContent))
      .map((b) => {
        const span = b.querySelector('span');
        const motivo = b.parentElement.querySelector('p');
        return {
          rotulo: span.textContent.trim(),
          ligado: !b.disabled,
          motivo: motivo ? motivo.textContent.trim() : null,
          // texto cortado = o span não cabe no próprio span (truncate com "...")
          cortado: span.scrollWidth > span.clientWidth + 1,
        };
      });
  });

const porRotulo = (bs, parte) => bs.find((b) => b.rotulo.includes(parte));

for (const [cenario, esperado] of Object.entries({
  // só o passo da vez pode estar clicável
  virgem: { ligados: ['1.'], motivo: /Carregue as abas/ },
  carregado: { ligados: ['1.', '2.'], motivo: /contadores/ },
  comContadores: { ligados: ['1.', '2.', '3.'], motivo: null },
  ligado: { ligados: ['Desligar'], motivo: /Desligue a leitura/ },
})) {
  const { page, ctx } = await abrir(cenario);
  const bs = await lerBotoes(page);
  confere(bs.length === 4, `${cenario}: os 4 botões aparecem (vi ${bs.length})`);

  const ligados = bs.filter((b) => b.ligado).map((b) => b.rotulo);
  const esperadosLigados = bs.filter((b) => esperado.ligados.some((p) => b.rotulo.includes(p))).map((b) => b.rotulo);
  confere(
    JSON.stringify(ligados.sort()) === JSON.stringify(esperadosLigados.sort()),
    `${cenario}: clicáveis = ${JSON.stringify(esperadosLigados.sort())} (vi ${JSON.stringify(ligados.sort())})`,
  );

  const bloqueados = bs.filter((b) => !b.ligado);
  confere(bloqueados.every((b) => b.motivo && b.motivo.length > 10), `${cenario}: todo botão bloqueado diz o motivo`);
  if (esperado.motivo) {
    confere(bloqueados.some((b) => esperado.motivo.test(b.motivo)), `${cenario}: o motivo esperado ${esperado.motivo} aparece`);
  }

  confere(bs.every((b) => !b.cortado), `${cenario}: nenhum rótulo de botão cortado em 420 px`);
  confere(page.erros.length === 0, `${cenario}: sem erro de console (${page.erros.slice(0, 2).join(' | ')})`);
  await ctx.close();
}

// Clicar no passo da vez chama a rota daquele passo, e só ela.
for (const [cenario, parte, rota] of [
  ['virgem', '1.', 'migrar'],
  ['carregado', '2.', 'contadores'],
  ['comContadores', '3.', 'ligar'],
  ['ligado', 'Desligar', 'desligar'],
]) {
  const { page, ctx, chamadas } = await abrir(cenario);
  const bs = await lerBotoes(page);
  const alvo = porRotulo(bs, parte);
  await page.locator('button', { hasText: alvo.rotulo }).first().click();
  await page.waitForTimeout(600);
  confere(JSON.stringify(chamadas) === JSON.stringify([rota]), `${cenario}: clicar em "${alvo.rotulo}" chamou só ${rota} (vi ${JSON.stringify(chamadas)})`);
  const texto = await page.locator('h3', { hasText: 'Empire Social no D1' }).locator('xpath=../..').innerText();
  confere(/post|Contadores|planilha/i.test(texto), `${cenario}: a resposta do servidor aparece na tela`);
  await ctx.close();
}

// Carga que NÃO confere: a mensagem manda ver as duplicadas, então as linhas repetidas
// têm de aparecer na tela (foi o que aconteceu de verdade em 12/12, com 8 linhas repetidas).
{
  const chamadas = [];
  const { page, ctx } = await abrirPagina(browser, {
    largura: 420, altura: 900, perfil: 'admin', beta: { modo: 'desligado', versao: 'anterior' },
    dados: {
      '/api/admin/social-d1/status': () => ({ success: true, data: CENARIOS.virgem }),
      '/api/admin/social-d1/migrar': () => {
        chamadas.push('migrar');
        return {
          success: false,
          mensagem: "Contagem NÃO confere — não ligue a leitura pelo D1. Veja 'duplicadas' e 'noD1' e investigue antes.",
          data: {
            posts: 534, comentarios: 656, perfis: 116, news: 94, banners: 0, curtidas: 2161, totalLikes: 2337,
            noD1: { posts: 526, comentarios: 656, perfis: 116, news: 94, banners: 0, curtidas: 2161, totalLikes: 2337 },
            duplicadas: { posts: [527, 528, 529], perfis: [], news: [], banners: [] },
            ignoradas: [], conferido: false,
          },
        };
      },
    },
  });
  await page.goto(BASE_PADRAO + ROTA, { waitUntil: 'domcontentloaded' });
  await page.locator('button', { hasText: /^Empire TV$/ }).first().click({ timeout: 15000 });
  await page.locator('h3', { hasText: 'Empire Social no D1' }).waitFor({ timeout: 15000 });
  await page.locator('button', { hasText: '1. Carregar no D1' }).first().click();
  await page.waitForTimeout(600);
  const texto = await page.locator('h3', { hasText: 'Empire Social no D1' }).locator('xpath=../..').innerText();
  confere(/NÃO confere/.test(texto), 'carga que não confere: a recusa aparece na tela');
  confere(/posts, 534 na planilha × 526 no D1/.test(texto), 'carga que não confere: os dois números aparecem');
  confere(/SOCIAL_POSTS .*527, 528, 529/.test(texto), 'carga que não confere: as linhas repetidas aparecem');
  await ctx.close();
}

// Telas estreitas: o painel não pode estourar a largura (o texto do resumo é longo).
{
  const { page, ctx } = await abrir('comContadores', { largura: 320 });
  const estourou = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  confere(!estourou, '320 px: o painel não cria rolagem lateral');
  const bs = await lerBotoes(page);
  confere(bs.every((b) => !b.cortado), '320 px: nenhum rótulo de botão cortado');
  await ctx.close();
}

await browser.close();
console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo OK');
process.exit(falhas ? 1 : 0);
