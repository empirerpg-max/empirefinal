// Vê EM TELA o que o jogador recebe ao tentar postar numa rede sem perfil nela
// (portão de 31/12/2026, socialController "Postar numa rede exige ter perfil").
//
// O servidor já tem teste de unidade; o que faltava era provar o outro lado: o
// aviso aparece, traz o botão "Criar perfil" e ele LEVA para /social/perfis com
// artista e rede certos. Aqui o 409 é simulado, porque o que está sob exame é a
// tela — o 409 de verdade está coberto em scripts/social-postar-exige-perfil.test.ts.
//
// Uso: node scripts/navegador/social-perfil-exigido.mjs [--checar]
import { carregarPlaywright, abrirPagina, BASE_PADRAO } from './comum.mjs';

const ARTISTA = 'TED';
// Twitter e não TikTok: o TikTok exige mídia, e "LANÇAR AGORA" fica
// desabilitado só com texto — nunca chegaria ao portão. O que está sob exame é
// a recusa por falta de perfil, não a regra de mídia.
const REDE_SEM_PERFIL = 'Twitter';
const CHECAR = process.argv.includes('--checar');

const DADOS = {
  '/api/artistas/meus-nomes': { data: [ARTISTA] },
  // Só Instagram: é o caso do TED em produção.
  '/api/social/perfis': [{ telegramId: 'jogador-teste', artista: ARTISTA, rede: 'Instagram', handle: '@ted', foto: '' }],
  '/api/social/posts': (req) =>
    req.method() === 'GET'
      ? { itens: [], proximoCursor: null }
      : {
          ok: false,
          error: `Crie o perfil de ${ARTISTA} no ${REDE_SEM_PERFIL} antes de postar nessa rede.`,
          precisaCriarPerfil: { artista: ARTISTA, rede: REDE_SEM_PERFIL },
        },
  '/api/social/news': [],
  '/api/social/stories': [],
};

const veredictos = [];
const rec = (nome, ok, obs = '') => {
  veredictos.push({ nome, ok, obs });
  console.log(`${ok ? 'OK   ' : 'FALHA'} ${nome}${obs ? ` — ${obs}` : ''}`);
};

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
try {
  // Nos DOIS temas: peça nova nasce funcionando no claro também (regra do dono).
  for (const [largura, tema] of [[390, 'escuro'], [1300, 'escuro'], [390, 'claro']]) {
    const { page, erros } = await abrirPagina(browser, {
      largura,
      perfil: 'jogador',
      beta: { modo: 'todos', versao: 'beta' },
      dados: DADOS,
    });
    if (tema === 'claro') {
      await page.context().addInitScript(() => {
        localStorage.setItem('empire_tema', 'claro');
        localStorage.setItem('empire_tema_ativo', 'claro');
      });
    }

    // `goto` e não `irNoApp`: a página ainda está em about:blank, e pushState
    // dali levanta SecurityError. O `?novo=` some na navegação, então o
    // compositor abre pelo botão da própria tela — que é o caminho do jogador.
    await page.goto(`${BASE_PADRAO}/social`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2800);
    await page.getByRole('button', { name: /criar post/i }).first().click().catch(() => {});
    await page.waitForTimeout(1500);
    // O compositor abre escolhendo a REDE primeiro ("selecione onde o hype vai
    // rolar"), antes de qualquer texto — por isso a rede vem antes do textarea.
    const escolheRede = await page.getByText(/selecione onde o hype vai rolar/i).isVisible().catch(() => false);
    rec(`${largura} ${tema}: compositor abre na escolha da rede`, escolheRede);
    if (!escolheRede) {
      await page.screenshot({ path: `capturas/social-perfil-exigido-${largura}-${tema}-sem-compositor.png` });
      continue;
    }
    // O selo "sem perfil" na própria escolha: o aviso chega ANTES de escrever.
    const selo = await page.getByText(/sem perfil/i).first().isVisible().catch(() => false);
    rec(`${largura} ${tema}: a rede sem perfil vem marcada já na escolha`, selo);
    await page.screenshot({ path: `capturas/social-perfil-exigido-${largura}-${tema}-escolha.png` });

    // Escolhe a rede SEM perfil, escreve e tenta publicar.
    // Sem âncora: o rótulo vem em caixa alta e com espaços em volta, então
    // `^TikTok$` não casa com o texto real do elemento.
    await page.getByText(new RegExp(REDE_SEM_PERFIL, 'i')).first().click().catch(() => {});
    await page.waitForTimeout(1200);
    const campo = page.getByRole('textbox').first();
    const temCampo = await campo.isVisible().catch(() => false);
    rec(`${largura} ${tema}: escolhida a rede, o campo de texto aparece`, temCampo);
    if (!temCampo) {
      await page.screenshot({ path: `capturas/social-perfil-exigido-${largura}-${tema}-sem-campo.png` });
      continue;
    }
    await campo.fill('testando o portao');
    const publicar = page.getByRole('button', { name: /lançar agora/i }).first();
    if (await publicar.isVisible().catch(() => false)) await publicar.click().catch(() => {});
    await page.waitForTimeout(1800);

    const aviso = await page
      .getByText(new RegExp(`Crie o perfil de ${ARTISTA} no ${REDE_SEM_PERFIL}`, 'i'))
      .first()
      .isVisible()
      .catch(() => false);
    rec(`${largura} ${tema}: o aviso aparece em tela`, aviso);
    const botao = page.getByRole('button', { name: /criar perfil/i }).first();
    const temBotao = await botao.isVisible().catch(() => false);
    rec(`${largura} ${tema}: o aviso traz o botão "Criar perfil"`, temBotao);
    await page.screenshot({ path: `capturas/social-perfil-exigido-${largura}-${tema}.png` });

    if (temBotao) {
      await botao.click();
      await page.waitForTimeout(1500);
      const u = new URL(page.url());
      const certo =
        u.pathname === '/social/perfis' &&
        u.searchParams.get('artista') === ARTISTA &&
        u.searchParams.get('rede') === REDE_SEM_PERFIL;
      rec(`${largura} ${tema}: o botão leva a /social/perfis com artista e rede`, certo, u.pathname + u.search);
      await page.screenshot({ path: `capturas/social-perfil-exigido-${largura}-${tema}-destino.png` });
    }
    rec(`${largura} ${tema}: sem erro de console`, erros.length === 0, erros.slice(0, 2).join(' | '));
    await page.context().close();
  }
} finally {
  await browser.close();
}

const falhas = veredictos.filter((v) => !v.ok);
console.log(`\n${veredictos.length - falhas.length}/${veredictos.length} veredictos OK`);
if (CHECAR && falhas.length) process.exit(1);
