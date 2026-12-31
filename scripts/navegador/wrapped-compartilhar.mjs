// Compartilhar a tela do "Ver como" (Wrapped), nos DOIS temas: a folha abre por
// cima do ano do artista, a aba escolhida é a que se destaca, o PNG sai no
// tamanho certo, Esc e voltar fecham só a folha, e Postar abre o Social do app
// com a imagem no composer. Compartilhar nunca oferece outro aplicativo.
//
// Uso: bun run build && bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799
//      node scripts/navegador/wrapped-compartilhar.mjs
// O servidor é simulado; nada sai para a rede.
import { mkdirSync, readFileSync } from 'node:fs';
import { carregarPlaywright, BASE_PADRAO } from './comum.mjs';
import { DADOS_SOCIAL, PERFIS_SOCIAL, postsSimulados } from './dados-social-4.mjs';

const SAIDA = process.env.SAIDA || 'capturas/wrapped/compartilhar';
const ORIGEM = new URL(BASE_PADRAO).origin;
const obra = { titulo: 'TED - Prize', valor: 1240, pos: 1, semanas: 47, melhor: 1, capa: '' };
const artista = {
  chave: 'TED', rotulo: 'TED', foto: null, top: [obra, { ...obra, titulo: 'TED x BREMM - Only Option' }],
  maiores: [{ ...obra, categoria: 'musica-do-ano', medida: 'posicao' }],
  colocacoes: [{ categoria: 'artista-do-ano', rotulo: 'Artista do Ano', medida: 'posicao', pos: 1, valor: 9, recorte: null }],
  totais: { SPOTIFY: 9e9 }, hot: { musicas: 12, semanas: 300, top10: 80, numero1: 9, melhor: 1 },
};
const beta = { success: true, modo: 'todos', podeVer: true, podeVoltar: true, versao: 'beta', boasVindasVistas: true };
const CARTAO = 'https://drive.google.com/file/d/cartaoWrappedEmpire2026Exemplo01/view';
const respostas = {
  ...DADOS_SOCIAL,
  '/api/social/perfis': PERFIS_SOCIAL.map((x) => ({ ...x, telegramId: x.telegramId === 'jogador-teste' ? '1' : x.telegramId })),
  '/api/user/me': { success: true, data: { artistName: 'Artista Teste', telegramId: '1', playerName: 'A', associatedArtists: ['Artista Teste'] } },
  '/api/artistas/meus-nomes': { data: ['Artista Teste', 'TED'] },
  '/api/gestao/upload': { success: true, data: { fileUrl: CARTAO } },
  '/api/wrapped/artistas': { meus: [{ chave: 'TED', rotulo: 'TED', foto: null }], todos: [] },
  '/api/wrapped/artista': { artista, dono: true },
  '/api/wrapped': {
    ano: 2026, estado: 'pronto', liberada: true, previa: false, apuradoEm: '2026-12-24T20:33:40Z',
    categorias: [{ id: 'musica-do-ano', rotulo: 'Música do Ano', explica: 'x', tipo: 'musica', medida: 'posicao', recortes: [], podio: [{ pos: 1, rotulo: 'TED - Prize', valor: 1240, detalhe: null, foto: null }] }],
  },
};

mkdirSync(SAIDA, { recursive: true });
const { chromium } = await carregarPlaywright();
const navegador = await chromium.launch({ args: ['--no-sandbox'] });
const falhas = [];

await Promise.all(['escuro', 'claro'].map(async (tema) => {
  const confere = (ok, oque) => { console.log(`${ok ? 'ok   ' : 'FALHA'} [${tema}] ${oque}`); if (!ok) falhas.push(oque); };
  const p = await navegador.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, acceptDownloads: true });
  p.on('pageerror', (e) => confere(false, `erro na página: ${String(e).slice(0, 160)}`));
  await p.addInitScript(({ t, b }) => {
    localStorage.setItem('empire_tema', t);
    localStorage.setItem('empire_tema_ativo', t);
    localStorage.setItem('empire_session_token', 'x');
    localStorage.setItem('empire_login_user', JSON.stringify({ id: '1', nome: 'A', usuario: 'a', tipoPerfil: 'Admin', fotoPerfil: '', prestigio: '0' }));
    localStorage.setItem('empireBetaEstado:1', JSON.stringify(b));
    // O aparelho até saberia abrir outros apps: a folha não pode oferecer.
    navigator.canShare = () => true;
    navigator.share = async () => { window.__saiuDoApp = true; };
  }, { t: tema, b: beta });
  await p.route((u) => u.origin !== ORIGEM, (r) => r.abort());
  let cartao = null;
  let subiu = 0;
  await p.route('**/api/**', (r) => {
    const { pathname } = new URL(r.request().url());
    if (pathname.startsWith('/api/media/image') && cartao) return r.fulfill({ body: cartao, contentType: 'image/png' });
    if (pathname === '/api/gestao/upload') subiu++;
    if (pathname === '/api/social/posts') return r.fulfill({ json: postsSimulados(r.request()) });
    if (Array.isArray(respostas[pathname])) return r.fulfill({ json: respostas[pathname] });
    return r.fulfill({ json: pathname.startsWith('/api/beta') ? beta : { success: true, ...respostas[pathname] } });
  });
  await p.goto(`${ORIGEM}/empire-play/wrapped`, { waitUntil: 'load', timeout: 40000 });
  await p.locator('section[aria-label="Ver como"] [data-scroll-item] button').first().click({ timeout: 30000 });
  await p.locator('[data-cena=carta]').waitFor();
  const folha = p.locator('[data-compartilhar]');
  const abrir = async () => { await p.getByLabel('Compartilhar esta tela').click(); await folha.waitFor(); };
  const fechou = async () => { await p.waitForTimeout(600); return !(await folha.count()) && (await p.locator('[data-folha=wrapped-artista]').count()) === 1; };

  await abrir();
  for (const [aba, altura] of [['Feed', 1350], ['Stories', 1920]]) {
    await p.getByRole('tab', { name: aba }).click();
    await p.locator('[data-compartilhar] button:not([disabled])', { hasText: 'Baixar' }).waitFor({ timeout: 20000 });
    const [baixado] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Baixar' }).click()]);
    const png = (cartao = readFileSync(await baixado.path()));
    confere(png.readUInt32BE(16) === 1080 && png.readUInt32BE(20) === altura, `${aba}: PNG de 1080 x ${altura}`);
    await p.waitForTimeout(300);
    // A escolhida contrasta com a folha; a outra é só uma superfície.
    const luz = await folha.evaluate((el) => {
      const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      // A superfície é translúcida: pinta o fundo da folha antes, como na tela.
      const l = (...pilha) => {
        for (const e of pilha) { c.fillStyle = getComputedStyle(e).backgroundColor; c.fillRect(0, 0, 1, 1); }
        return c.getImageData(0, 0, 1, 1).data[1];
      };
      const dialogo = el.closest('[role=dialog]');
      const [sim, nao] = ['true', 'false'].map((v) => l(dialogo, el.querySelector(`[role=tab][aria-selected=${v}]`)));
      const fundo = l(dialogo);
      return { sim: Math.abs(sim - fundo), nao: Math.abs(nao - fundo) };
    });
    confere(luz.sim > 100 && luz.sim > luz.nao, `${aba}: a aba escolhida é a que se destaca (${luz.sim} contra ${luz.nao})`);
  }
  await p.screenshot({ path: `${SAIDA}/${tema}.png` });
  const botoes = (await folha.locator('button').allInnerTexts()).map((b) => b.trim());
  confere(botoes.filter((b) => !/Postar como/.test(b)).join() === 'Feed,Stories,Postar,Baixar,Copiar link', `os mesmos botões dos charts (${botoes.join(', ')})`);
  const como = folha.locator('[data-postar-como]');
  confere(/TED$/.test((await como.innerText()).trim()), 'Postar como já vem no artista da tela');
  await como.click();
  await p.locator('ul[aria-label="Quem interage"] button', { hasText: 'Artista Teste' }).click();
  await p.waitForTimeout(500);
  confere((await folha.count()) === 1 && /Artista Teste$/.test((await como.innerText()).trim()), 'trocar o perfil fecha só a lista e muda quem posta');
  await p.keyboard.press('Escape');
  confere(await fechou(), 'Esc fecha só a folha');
  await abrir();
  await p.goBack();
  confere(await fechou(), 'voltar fecha só a folha');

  await abrir();
  await p.getByRole('tab', { name: 'Stories' }).click();
  await p.locator('[data-compartilhar] button:not([disabled])', { hasText: /^Postar$/ }).click({ timeout: 20000 });
  await p.waitForURL(/\/social/, { timeout: 20000 });
  await p.waitForTimeout(2500);
  await p.screenshot({ path: `${SAIDA}/${tema}-social.png` });
  const noComposer = await p.evaluate(() => [...document.images].some((i) => /cartaoWrappedEmpire2026/.test(i.src) && i.naturalWidth > 1));
  confere(subiu === 1 && noComposer, `Postar leva ao Social com a imagem no composer (${subiu} envio)`);
  confere(/TED/.test(await p.locator('[data-interagindo-como]').first().innerText()), 'o Social abre no perfil escolhido');
  // Artista que não é da pessoa: dá para ver, não dá para compartilhar.
  respostas['/api/wrapped/artista'] = { artista, dono: false };
  await p.goto(`${ORIGEM}/empire-play/wrapped`, { waitUntil: 'load' });
  await p.locator('section[aria-label="Ver como"] [data-scroll-item] button').first().click({ timeout: 30000 });
  await p.locator('[data-cena=carta]').waitFor();
  confere(!(await p.getByLabel('Compartilhar esta tela').count()), 'quem não é dono do artista não compartilha');
  confere(!(await p.evaluate(() => window.__saiuDoApp)), 'nada sai do app');
}));
await navegador.close();
console.log(falhas.length ? `${falhas.length} falha(s)` : 'tudo certo');
process.exit(falhas.length ? 1 : 0);
