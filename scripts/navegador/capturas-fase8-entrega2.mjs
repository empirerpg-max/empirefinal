// Capturas lado a lado (versão anterior | Beta) das cinco telas da fase 8, entrega 2 (e a da entrega 1, "Nova música").
//   BASE_ANTES=http://localhost:8796 BASE_DEPOIS=http://localhost:8799 node scripts/navegador/capturas-fase8-entrega2.mjs
// Esquerda: servidor do merge-base, versão ANTERIOR (a Gestão de hoje). Direita: este ramo, Beta, tema escuro.
// Grava em docs/superpowers/capturas/fase-8-entrega-2/<tela>-390.png (as duas lado a lado, com legenda).
import { carregarPlaywright, abrirPagina, DADOS_PADRAO, conferirServidorNoDist } from './comum.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ANTES = process.env.BASE_ANTES || 'http://localhost:8796';
const DEPOIS = process.env.BASE_DEPOIS || 'http://localhost:8799';
const AQUI = dirname(fileURLToPath(import.meta.url));
const SAIDA = join(AQUI, '..', '..', 'docs', 'superpowers', 'capturas', 'fase-8-entrega-2');
const ARTISTA = 'Artista Teste';
const drive = (id) => `https://drive.google.com/file/d/${id}/view`;
const DADOS = {
  ...DADOS_PADRAO,
  '/api/artistas/meus-nomes': { success: true, data: [ARTISTA] },
  '/api/user/me': { success: true, data: { artistName: ARTISTA, associatedArtists: [ARTISTA], playerName: 'João' } },
  '/api/gestao/musicas-em-chart': { success: true, data: [{ label: `${ARTISTA} - Anti Hero`, artist: ARTISTA, title: 'Anti Hero' }] },
  '/api/gestao/meus-albuns': { success: true, data: [
    { topicId: 'T1', label: `${ARTISTA} - Midnights`, artist: ARTISTA, title: 'Midnights', capaUrl: '', encarte: [drive('ENC1AAAAAAAAAAAAAAAAAAAAAAAAAA')], faixas: 12 },
  ] },
  '/api/editar': { success: true, data: [] },
};
const TELAS = [
  { nome: 'nova-musica', titulo: 'Nova música', rota: '/empire-play/gestao?tab=musica' },
  { nome: 'novo-video', titulo: 'Novo vídeo', rota: '/empire-play/gestao?tab=video' },
  { nome: 'novo-album', titulo: 'Novo álbum', rota: '/empire-play/gestao?tab=album' },
  { nome: 'substituir-nos-charts', titulo: 'Substituir nos Charts', rota: '/empire-play/gestao?tab=album&acao=substituir' },
  { nome: 'painel-gestao', titulo: 'Painel de entrada da Gestão', rota: '/empire-play/gestao' },
];

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
const PASTA_ANTES = process.env.PASTA_ANTES || '/home/user/base-main';
for (const [b, pasta] of [[ANTES, PASTA_ANTES], [DEPOIS, process.cwd()]]) {
  const m = await conferirServidorNoDist(b, pasta);
  if (m) { console.error(`SERVIDOR FORA DE DIA (${b}) — ${m}`); await browser.close(); process.exit(2); }
}
mkdirSync(SAIDA, { recursive: true });

async function foto(base, versao, rota) {
  const r = await abrirPagina(browser, { largura: 390, altura: 844, perfil: 'jogador', base, beta: { modo: 'todos', versao }, dados: DADOS });
  try {
    await r.page.goto(base + rota, { waitUntil: 'domcontentloaded' });
    await r.page.waitForSelector('main, [data-tela]', { timeout: 15000 }).catch(() => {});
    await r.page.waitForTimeout(3500);
    return (await r.page.screenshot()).toString('base64');
  } finally { await r.ctx.close(); }
}

for (const t of TELAS) {
  const a = await foto(ANTES, 'anterior', t.rota);
  const d = await foto(DEPOIS, 'beta', t.rota);
  const html = `<body style="margin:0;background:#18181b;font:600 15px system-ui;color:#fafafa"><div style="display:flex;gap:24px;padding:20px">
    <figure style="margin:0"><figcaption style="padding:0 0 10px">Versão anterior — ${t.titulo}</figcaption><img style="display:block;width:390px;border-radius:12px" src="data:image/png;base64,${a}"></figure>
    <figure style="margin:0"><figcaption style="padding:0 0 10px">Beta — ${t.titulo}</figcaption><img style="display:block;width:390px;border-radius:12px" src="data:image/png;base64,${d}"></figure></div></body>`;
  const p = await browser.newPage({ viewport: { width: 860, height: 960 } });
  await p.setContent(html);
  await p.waitForTimeout(300);
  const arq = join(SAIDA, `${t.nome}-390.png`);
  await p.screenshot({ path: arq, fullPage: true });
  await p.close();
  console.log('gravado', arq);
}
await browser.close();
