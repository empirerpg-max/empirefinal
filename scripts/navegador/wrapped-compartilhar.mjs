// Compartilhar a tela do "Ver como" (Wrapped), nos DOIS temas: a folha abre por
// cima do ano do artista, a aba escolhida é a que se destaca, o PNG sai no
// tamanho certo, e Esc e voltar fecham só a folha.
//
// Uso: bun run build && bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799
//      node scripts/navegador/wrapped-compartilhar.mjs
// O servidor é simulado; nada sai para a rede.
import { mkdirSync, readFileSync } from 'node:fs';
import { carregarPlaywright, BASE_PADRAO } from './comum.mjs';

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
const respostas = {
  '/api/wrapped/artistas': { meus: [{ chave: 'TED', rotulo: 'TED', foto: null }], todos: [] },
  '/api/wrapped/artista': { artista },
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
    navigator.canShare = () => true;
    navigator.share = async (d) => { window.__enviado = d.files[0].type; };
  }, { t: tema, b: beta });
  await p.route((u) => u.origin !== ORIGEM, (r) => r.abort());
  await p.route('**/api/**', (r) => {
    const { pathname } = new URL(r.request().url());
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
    await p.getByRole('button', { name: /Instagram/ }).waitFor({ timeout: 20000 });
    const [baixado] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Baixar' }).click()]);
    const png = readFileSync(await baixado.path());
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
  await p.getByRole('button', { name: /Instagram/ }).click();
  await p.waitForTimeout(200);
  confere((await p.evaluate(() => window.__enviado)) === 'image/png', 'outros apps recebem a imagem');
  await p.keyboard.press('Escape');
  confere(await fechou(), 'Esc fecha só a folha');
  await abrir();
  await p.goBack();
  confere(await fechou(), 'voltar fecha só a folha');
}));
await navegador.close();
console.log(falhas.length ? `${falhas.length} falha(s)` : 'tudo certo');
process.exit(falhas.length ? 1 : 0);
