// Fase 8, entrega 2: o painel de entrada da Gestão no Beta (`/empire-play/gestao`, sem `tab` e sem `acao`).
//
// Prova o que nenhuma catraca de código vê:
//   1. o desvio: no Beta o painel é a tela NOVA (marca gestao-inicio) e some o painel de hoje; a versão anterior e
//      `?acao=editar` abrem a Gestão de hoje; e, fechado o editor de `?acao=editar`, a Gestão CONTINUA (não vira o painel);
//   2. os dois blocos preservados: o aviso de perfil (e SÓ quando falta nacionalidade/estilo) e os Spotlight Banners;
//   3. os 3 atalhos NAVEGAM e abrem a tela nova da aba (é o buraco que esta entrega fecha), levando o `?nome=` adiante;
//   4. "Editar meus lançamentos" vai para /meus-lancamentos;
//   5. nome acessível, alvo de toque medido por elementFromPoint (o elemento que recebe o toque), layout largo.
// Roda nos dois temas. Saída: "TUDO OK: N verificações" ou "N FALHA(S)" (exit 1).
import { BASE_PADRAO, abrirPagina, carregarPlaywright, conferirServidorNoDist, DADOS_PADRAO } from './comum.mjs';
import { conferirNomesAcessiveis } from './nomes-acessiveis.mjs';
import { conferirLayoutLargo } from './layout-largo.mjs';
import { dadosDaTela } from './dados-editor-2-3.mjs';

const ARTISTA = 'Artista Teste';
const BANNER = { id: 'b1', artista: ARTISTA, titulo: 'Banner do Teste', plataforma: 'SPOTIFY', imagemUrl: '', dataExpira: '2026-12-30T00:00:00Z', ativo: true };
const PERFIL_COMPLETO = { success: true, data: { nome: ARTISTA, pais: 'Brasil', generoPrincipal: 'Pop' } };
const dadosCom = (extra = {}) => ({ ...DADOS_PADRAO, ...dadosDaTela([]), ...extra });
const DADOS = dadosCom();
const PAINEL = '[data-tela="gestao-inicio"]';
const base = BASE_PADRAO;
const motivo = await conferirServidorNoDist(base);
if (motivo) { console.log(`FALHA: ${motivo}`); process.exit(1); }
const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
const falhas = [];
let oks = 0;
function checador(pre) {
  return (ok, msg) => { if (ok) { oks++; console.log(`OK   ${pre}  ${msg}`); } else { falhas.push(`${pre}: ${msg}`); console.log(`FALHA ${pre}  ${msg}`); } };
}

async function abrir(tema, { url = '/empire-play/gestao', versao = 'beta', largura = 390, dados = DADOS, esperar = PAINEL } = {}) {
  const { page, ctx } = await abrirPagina(browser, { largura, altura: 844, perfil: 'jogador', beta: { modo: 'todos', versao }, dados });
  if (tema === 'claro') {
    await ctx.addInitScript(() => { try { localStorage.setItem('empire_tema', 'claro'); localStorage.setItem('empire_tema_ativo', 'claro'); } catch {} });
  }
  const erros = [];
  page.on('pageerror', (e) => erros.push(String(e)));
  await page.goto(base + url, { waitUntil: 'domcontentloaded' });
  if (esperar) await page.locator(esperar).waitFor({ timeout: 20000 }).catch(() => {});
  return { page, ctx, erros, tela: page.locator(esperar || PAINEL) };
}
const hojeVisivel = (page) => page.locator('h2', { hasText: /^\s*Gestão\s*$/ }).first().waitFor({ timeout: 20000 }).then(() => true, () => false);

// ---- 1. o desvio -----------------------------------------------------------------------------
async function desvio(tema) {
  const casos = [
    { versao: 'beta', url: '/empire-play/gestao', painel: true, nota: 'painel de entrada' },
    { versao: 'beta', url: '/empire-play/gestao?nome=Artista%20Teste', painel: true, nota: 'painel de entrada com ?nome=' },
    { versao: 'anterior', url: '/empire-play/gestao', painel: false, nota: 'versão anterior: o painel de hoje' },
    { versao: 'beta', url: '/empire-play/gestao?acao=editar', painel: false, nota: 'atalho do Criar (editar): a tela de hoje' },
  ];
  for (const c of casos) {
    const checar = checador(`${tema.padEnd(6)} ${c.versao.padEnd(8)} ${c.url}`);
    const { page, ctx, erros } = await abrir(tema, { url: c.url, versao: c.versao, esperar: c.painel ? PAINEL : null });
    if (!c.painel) {
      const veio = await hojeVisivel(page);
      checar(veio, `${c.nota}: a tela de hoje carregou (título "Gestão" da Gestao.tsx)`);
      await page.waitForTimeout(500);
    } else {
      checar((await page.locator('h2', { hasText: /^\s*Gestão\s*$/ }).count()) === 0 && !(await page.locator('body').innerText()).includes('Central do gravador'), `${c.nota}: o painel de hoje NÃO está (sem "Central do gravador")`);
    }
    checar((await page.locator(PAINEL).count()) === (c.painel ? 1 : 0), `${c.nota}: ${c.painel ? 'veio a tela NOVA' : 'a tela nova NÃO está'}`);
    checar(erros.length === 0, `sem erro de JavaScript${erros.length ? ' — ' + erros[0] : ''}`);
    await ctx.close();
  }
  // o buraco: ?acao=editar → fechar o editor → a Gestão CONTINUA, não vira o painel debaixo do jogador
  const checar = checador(`${tema.padEnd(6)} editar → fechar`);
  const { page, ctx } = await abrir(tema, { url: '/empire-play/gestao?acao=editar', esperar: null });
  await page.getByText(/editar lançamentos/i).first().waitFor({ timeout: 20000 }).catch(() => {});
  await page.goBack();
  await page.waitForTimeout(3000);
  checar(!new URL(page.url()).searchParams.has('acao'), `o ?acao= saiu da URL (${page.url().replace(base, '')})`);
  checar((await page.locator(PAINEL).count()) === 0, 'fechado o editor, o painel NOVO não assume (a Gestão continua)');
  await ctx.close();
}

// ---- 2. os dois blocos preservados ----------------------------------------------------------
async function blocos(tema) {
  const checar = checador(`${tema.padEnd(6)} blocos`);
  const { page, ctx, tela } = await abrir(tema, { dados: dadosCom({ '/api/market/banners/meus': { success: true, data: [BANNER] } }) });
  await tela.getByText('Complete o perfil de Artista Teste', { exact: false }).waitFor({ timeout: 10000 }).catch(() => {});
  const txt = await tela.innerText();
  checar(txt.includes('Complete o perfil de Artista Teste: nacionalidade / estilo'), 'artista sem nacionalidade nem estilo: o aviso de perfil aparece, com o que falta');
  await tela.getByText(/meus spotlight banners/i).waitFor({ timeout: 10000 }).catch(() => {});
  const txt2 = await tela.innerText();
  checar(/meus spotlight banners/i.test(txt2) && txt2.includes('Banner do Teste'), 'a lista de Spotlight Banners (do jogador) aparece, com o banner');
  checar(txt2.includes('Cadastre músicas, vídeos, music videos e álbuns'), 'o texto de ajuda de hoje, palavra por palavra');
  await ctx.close();
  // controle negativo: com o perfil completo e sem banner, nenhum dos dois blocos aparece
  const n = await abrir(tema, { dados: dadosCom({ '/api/artistas/perfil': PERFIL_COMPLETO, '/api/market/banners/meus': { success: true, data: [] } }) });
  await n.page.waitForTimeout(2500);
  const t = await n.tela.innerText();
  checar(!t.includes('Complete o perfil') && !/meus spotlight banners/i.test(t), 'controle: perfil completo e sem banner → nenhum dos dois blocos aparece');
  await n.ctx.close();
}

// ---- 3. os atalhos navegam e abrem a tela nova ----------------------------------------------------
async function atalhos(tema) {
  for (const [rotulo, tab, marca] of [['Nova música', 'musica', '[data-tela="nova-musica"]'], ['Novo vídeo', 'video', '[data-tela="novo-video"]'], ['Novo álbum', 'album', '[data-tela="novo-album"]']]) {
    const checar = checador(`${tema.padEnd(6)} atalho ${rotulo}`);
    const { page, ctx, tela } = await abrir(tema);
    await tela.locator(`[data-atalho="${tab}"]`).click();
    await page.locator(marca).waitFor({ timeout: 20000 }).catch(() => {});
    checar(new URL(page.url()).searchParams.get('tab') === tab, `a URL foi para ?tab=${tab} (${page.url().replace(base, '')})`);
    checar((await page.locator(marca).count()) === 1 && (await page.locator(PAINEL).count()) === 0, `e a tela NOVA abriu (${marca}), o painel saiu`);
    await page.goBack();
    await page.locator(PAINEL).waitFor({ timeout: 10000 }).catch(() => {});
    checar((await page.locator(PAINEL).count()) === 1 && (await page.locator(marca).count()) === 0, 'voltar leva de volta ao painel (uma tela só)');
    await ctx.close();
  }
  // o ?nome= segue adiante: um nome que NÃO é o do perfil, para não passar por acaso
  const checar = checador(`${tema.padEnd(6)} atalho com ?nome=`);
  const { page, ctx, tela } = await abrir(tema, { url: '/empire-play/gestao?nome=Outro%20Artista' });
  await tela.locator('[data-atalho="video"]').click();
  await page.locator('[data-tela="novo-video"]').waitFor({ timeout: 20000 }).catch(() => {});
  checar(new URL(page.url()).searchParams.get('nome') === 'Outro Artista', `o ?nome= foi junto na URL (${page.url().replace(base, '')})`);
  await page.waitForTimeout(1500);
  const v = await page.locator('[data-tela="novo-video"]').innerText();
  checar(v.includes('Outro Artista') && !/Artista responsável\s*\n?\s*Artista Teste/.test(v), 'e a tela nova abre com esse artista (não o do perfil)');
  await ctx.close();
}

async function editar(tema) {
  const checar = checador(`${tema.padEnd(6)} editar`);
  const { page, ctx, tela } = await abrir(tema);
  await tela.getByRole('link', { name: 'Editar meus lançamentos' }).click();
  await page.waitForURL('**/meus-lancamentos', { timeout: 15000 }).catch(() => {});
  checar(new URL(page.url()).pathname === '/meus-lancamentos', `"Editar meus lançamentos" vai para /meus-lancamentos (${page.url().replace(base, '')})`);
  await ctx.close();
}

// ---- 5. nomes, toque, layout --------------------------------------------------------------------------
async function medidas(tema) {
  const checar = checador(`${tema.padEnd(6)} Medidas`);
  const { page, ctx, tela } = await abrir(tema);
  await tela.getByText('Complete o perfil').waitFor({ timeout: 10000 }).catch(() => {});
  const n = await conferirNomesAcessiveis(page, { tela: 'gestao-inicio', raiz: PAINEL });
  checar(n.campos.length === 0 && n.botoes.length === 0, `0 campo e 0 botão sem nome acessível${n.campos.concat(n.botoes).length ? ' — ' + n.campos.concat(n.botoes).join(' | ') : ''}`);
  // O alvo é o ELEMENTO que recebe o toque (elementFromPoint no centro), não o que parece o botão.
  const alvos = await page.evaluate((marca) => {
    const out = [];
    const raiz = document.querySelector(marca);
    const meus = [...raiz.querySelectorAll('[data-atalho], a[href="/meus-lancamentos"], a[href^="/artistas/"]')];
    for (const el of meus) {
      el.scrollIntoView({ inline: 'center', block: 'center' });
      const r = el.getBoundingClientRect();
      const topo = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      const alvo = topo?.closest('a,button,[role=button]');
      const a = alvo ? alvo.getBoundingClientRect() : { width: 0, height: 0 };
      out.push({ nome: (el.textContent || '').trim(), recebe: alvo === el, h: Math.round(a.height * 10) / 10, w: Math.round(a.width * 10) / 10 });
    }
    return out;
  }, PAINEL);
  checar(alvos.length === 5, `os 5 controles medidos (3 atalhos + Editar + Completar do aviso): ${alvos.length}`);
  const ruins = alvos.filter((a) => !a.recebe || a.h < 43.5 || a.w < 43.5);
  checar(ruins.length === 0, `o elemento que recebe o toque tem ≥ 44×44 em todos${ruins.length ? ' — abaixo: ' + ruins.map((a) => `${a.nome} ${a.w}×${a.h}${a.recebe ? '' : ' (outro elemento recebe)'}`).join(' | ') : ''}`);
  await ctx.close();
  // Com um banner, o bloco preservado entra na tela: o que ele tem de pequeno/sem nome é dele (INFO), não desta tela.
  const b = await abrir(tema, { dados: dadosCom({ '/api/market/banners/meus': { success: true, data: [BANNER] } }) });
  await b.tela.getByText('Banner do Teste').waitFor({ timeout: 10000 }).catch(() => {});
  const nb = await conferirNomesAcessiveis(b.page, { tela: 'gestao-inicio', raiz: PAINEL });
  console.log(`INFO ${tema} com banner (bloco preservado, sem alterar): ${nb.campos.length} campo(s) e ${nb.botoes.length} botão(ões) sem nome${nb.botoes.length ? ' — ' + nb.botoes.join(' | ') : ''}`);
  await b.ctx.close();
}

async function layoutLargo(tema) {
  const checar = checador(`${tema.padEnd(6)} Layout largo`);
  const { page, ctx } = await abrir(tema, { largura: 768 });
  for (const w of [768, 1300, 1893]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(700);
    const ps = await conferirLayoutLargo(page, { tela: PAINEL });
    checar(ps.length === 0, `${w}px: conteúdo e lateral no lugar${ps.length ? ' — ' + ps.join(' | ') : ''}`);
  }
  await ctx.close();
}

const TEMAS = (process.env.TEMAS || 'escuro,claro').split(',');
const CENAS = { desvio, blocos, atalhos, editar, medidas, layoutLargo };
const SO = (process.env.SO || '').split(',').filter(Boolean);
for (const tema of TEMAS) {
  for (const [nome, fn] of Object.entries(CENAS)) if (!SO.length || SO.includes(nome)) await fn(tema);
}

await browser.close();
if (falhas.length) {
  console.log(`\n${falhas.length} FALHA(S):`);
  for (const f of falhas) console.log(`  - ${f}`);
  process.exit(1);
}
console.log(`\nTUDO OK: ${oks} verificações — o painel novo só aparece no Beta sem tab nem acao, a Gestão com atalho não vira painel, os dois blocos preservados aparecem (e somem quando não há o que mostrar), os 3 atalhos abrem a tela nova levando o ?nome=, "Editar meus lançamentos" vai para /meus-lancamentos, e nomes, toque e layout largo estão certos, nos dois temas.`);
