// Capturas do tutorial "Como usar" (public/tutorial/{beta,anterior}/*.webp):
// abre cada tela no app (390 px, dados simulados de comum.mjs, relógio fixo) e
// salva um WebP de 480 px de largura, qualidade 70, cada um até 60 KB.
// Rodar de novo quando uma tela mostrada no tutorial mudar.
//
// Uso (app de pé em BASE, padrão http://localhost:8799):
//   node scripts/navegador/tutorial-capturas.mjs            (todas)
//   SO=criar,beta node scripts/navegador/tutorial-capturas.mjs
//
// Os nomes casam com IMAGENS_TUTORIAL (src/lib/tutorial/atalhos.ts).

import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { carregarPlaywright, abrirPagina, BASE_PADRAO, DADOS_INICIO } from './comum.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const PUBLICO = resolve(AQUI, '../../public/tutorial');
const BASE = BASE_PADRAO;
const SO = (process.env.SO || '').split(',').filter(Boolean);
const LARGURA = 390;
// Proporção das capturas do protótipo (294 × 620).
const ALTURA = 822;
const SAIDA_PX = 480;
const QUALIDADE = 70;
const MAX_KB = 60;

// Dados a mais (por cima de DADOS_INICIO) para Catálogo, Charts › Ao vivo e Fórum › Álbuns não saírem vazios.
const cartao = (id, titulo, subtitulo, aoVivo = false) => ({ id, titulo, subtitulo, capa_url: null, aoVivo });
const faixasAoVivo = (n) => ['Vidro Quebrado · Nova Valente', 'Febre de Maio · Íris Sol', 'Coroa de Papel · Kai Moreau'].slice(0, n)
  .map((x, i) => { const [t, art] = x.split(' · '); return { pos: i + 1, t, titulo: t, art, s: String(900000 - i * 120000) }; });
const DADOS = {
  ...DADOS_INICIO,
  '/api/empire-play/playlists': { success: true, data: {
    destaque: { id: 'ao-vivo:spotify', titulo: 'Top 100 Spotify', musica: 'Nova Valente - Vidro Quebrado', subiu: 3, valor: '912 mil', capa_url: null },
    globais: [cartao('ao-vivo:spotify', 'Top 100 Spotify', 'ao vivo', true), cartao('ao-vivo:apple', 'Top 100 Apple Music', 'ao vivo', true), cartao('ao-vivo:youtube', 'Top 100 YouTube', 'ao vivo', true)],
    paises: { spotify: [cartao('pais:spotify:BRASIL', 'Top 50 Brasil', 'Spotify'), cartao('pais:spotify:EUA', 'Top 50 Estados Unidos', 'Spotify')], apple: [], youtube: [] },
    paradas: [cartao('semana:hot', 'Global 100', 'semana'), cartao('semana:paradas', 'Paradas oficiais', 'semana')],
    generos: [cartao('genero:pop', 'Pop', 'Global 100'), cartao('genero:rap', 'Rap', 'Global 100')],
  } },
  '/api/charts': (req) => (new URL(req.url()).searchParams.get('action') === 'getRealTime'
    ? { spotify: faixasAoVivo(3), apple: faixasAoVivo(3), youtube: faixasAoVivo(3) }
    : DADOS_INICIO['/api/charts']),
  '/api/empire-play/albuns': { success: true, data: [
    { id: 'al1', title: 'Prisma', artist: 'Lumi Ray', releaseDate: '29/11/2026' },
    { id: 'al2', title: 'Ruído Branco', artist: 'Dante Cruz', releaseDate: '30/11/2026' },
    { id: 'al3', title: 'Neon Catedral', artist: 'Nova Valente', releaseDate: '25/11/2026' },
  ] },
};

const BETA = { modo: 'todos', versao: 'beta', boasVindasVistas: true };
const ANTERIOR = { modo: 'todos', versao: 'anterior', boasVindasVistas: true };
const ARTISTA = '/artistas/' + encodeURIComponent('Artista Teste');

/** Folha Criar pelo ＋ do topo. */
const abrirCriar = async (page) => {
  await page.click('header button[aria-label="Criar"]');
  await page.waitForSelector('[role=dialog][aria-label="Criar"]');
};
/** Folha do selo BETA pelo topo. */
const abrirSelo = async (page) => {
  await page.click('button[aria-label="Beta test: abrir opções"]');
  await page.waitForSelector('[role=dialog][aria-label="Você está no Beta test"]');
};

/** @type {{ versao: 'beta'|'anterior', nome: string, caminho: string, passos?: (page: any) => Promise<void> }[]} */
const CAPTURAS = [
  { versao: 'beta', nome: 'inicio', caminho: '/' },
  { versao: 'beta', nome: 'imperio', caminho: '/perfil' },
  { versao: 'beta', nome: 'artista', caminho: ARTISTA },
  { versao: 'beta', nome: 'criar', caminho: '/', passos: abrirCriar },
  { versao: 'beta', nome: 'editar', caminho: '/empire-play/gestao?acao=editar' },
  { versao: 'beta', nome: 'catalogo', caminho: '/empire-play' },
  { versao: 'beta', nome: 'lanc-album', caminho: '/empire-play/forum?tab=albuns' },
  { versao: 'beta', nome: 'charts', caminho: '/charts' },
  { versao: 'beta', nome: 'social', caminho: '/social' },
  { versao: 'beta', nome: 'premiacoes', caminho: '/?aba=premiacoes' },
  { versao: 'beta', nome: 'beta', caminho: '/', passos: abrirSelo },
  { versao: 'anterior', nome: 'org', caminho: '/' },
  { versao: 'anterior', nome: 'perfil', caminho: '/perfil' },
  { versao: 'anterior', nome: 'artistas', caminho: ARTISTA },
  { versao: 'anterior', nome: 'gestao', caminho: '/empire-play/gestao' },
  { versao: 'anterior', nome: 'forum', caminho: '/empire-play/forum' },
];

async function carregarSharp() {
  try { return (await import('sharp')).default; }
  catch { const g = execSync('npm root -g').toString().trim(); return createRequire(join(g, 'noop.js'))('sharp'); }
}

const sharp = await carregarSharp();
const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
let falhou = false;
for (const c of CAPTURAS) {
  if (SO.length && !SO.includes(c.nome)) continue;
  const { page, ctx, erros } = await abrirPagina(browser, {
    largura: LARGURA, altura: ALTURA, dsf: SAIDA_PX / LARGURA, perfil: 'jogador',
    beta: c.versao === 'beta' ? BETA : ANTERIOR, base: BASE, dados: DADOS,
  });
  await page.goto(BASE + c.caminho);
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(2200);
  if (c.passos) { await c.passos(page); await page.waitForTimeout(800); }
  const png = await page.screenshot({ animations: 'disabled' });
  await ctx.close();
  const pasta = join(PUBLICO, c.versao);
  mkdirSync(pasta, { recursive: true });
  const arquivo = join(pasta, `${c.nome}.webp`);
  const info = await sharp(png).resize({ width: SAIDA_PX }).webp({ quality: QUALIDADE }).toFile(arquivo);
  const kb = info.size / 1024;
  const ok = kb <= MAX_KB;
  if (!ok) falhou = true;
  console.log(ok ? 'ok ' : 'GRANDE', `${c.versao}/${c.nome}.webp`, `${info.width}x${info.height}`, `${kb.toFixed(1)} KB`, erros.length ? `erros: ${erros.join(' | ').slice(0, 200)}` : '');
}
await browser.close();

let total = 0;
for (const v of ['beta', 'anterior']) {
  const pasta = join(PUBLICO, v);
  for (const f of readdirSync(pasta)) total += statSync(join(pasta, f)).size;
}
console.log(`total em public/tutorial: ${(total / 1024).toFixed(1)} KB${total >= 1024 * 1024 ? ' (passou de 1 MB!)' : ''}`);
process.exit(falhou || total >= 1024 * 1024 ? 1 : 0);
