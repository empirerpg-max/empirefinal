// /meus-lancamentos no Beta (fase 2+3, Task 18): as 3 entradas, a lista por categoria (Músicas · Vídeos · Álbuns),
// busca, Publicar uma faixa pendente (POST /api/gestao/faixa/publicar), Editar abre o editor de hoje por cima
// (voltar fecha só ele), material antigo, a aba Pre-save (as ações chamam a rota certa de /api/presave/*) e
// "jogador comum só vê os próprios" (artistas dele, sem campo livre, campanhas pedidas com o id dele).
//
//   node scripts/navegador/meus-lancamentos-2-3.mjs     (BASE padrão :8799; BLOCOS=entradas,lista,publicar,editar,antigo,presave,jogador; FOTOS=pasta)
//
// Cada comportamento conferido imprime `INV <id>` (o inventario-2-3.mjs lê essas linhas do log da etapa).
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { carregarPlaywright, abrirPagina, BASE_PADRAO, confirmarDeslize } from './comum.mjs';
import { DADOS_MEDIR } from './medir-pedidos.mjs';
import { conferirLayoutLargo, LARGURAS_LARGAS } from './layout-largo.mjs';

const BASE = BASE_PADRAO;
const BLOCOS = (process.env.BLOCOS || '').split(',').filter(Boolean);
const FOTOS = process.env.FOTOS || '';
if (FOTOS) mkdirSync(FOTOS, { recursive: true });
const falhas = [];
const inv = (...ids) => ids.forEach((id) => console.log(`INV ${id}`));
const falhou = (m) => { falhas.push(m); console.log(`FALHA ${m}`); };
const confere = (cond, m) => { if (!cond) falhou(m); return !!cond; };
const quer = (b) => !BLOCOS.length || BLOCOS.includes(b);

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();

// ---------------------------------------------------------------- dados simulados (recusam o que a rota real recusaria)
const ITEM = (id, row, tipo, titulo, artista) => ({ id, rowIndex: row, tipo, titulo, artista, capaUrl: '' });
const EDITAR = {
  // A pendente (linha 12) também vem em /api/editar, como na rota real (que lista toda linha de Musicas do artista).
  musicas: { 'Artista Teste': [ITEM('m1', 2, 'musicas', 'Vidro Quebrado', 'Artista Teste'), ITEM('m2', 3, 'musicas', 'Neon Catedral', 'Artista Teste'), ITEM('m4', 12, 'musicas', 'Faixa Pendente', 'Artista Teste')], 'Íris Sol': [ITEM('m3', 4, 'musicas', 'Febre de Maio', 'Íris Sol')] },
  videos: { 'Artista Teste': [ITEM('v1', 2, 'videos', 'Clipe Teste', 'Artista Teste')] },
  albuns: { 'Artista Teste': [ITEM('al1', 2, 'albuns', 'Prisma', 'Artista Teste')] },
};
const PENDENTES = { 'Artista Teste': [{ musicaRowIndex: 12, titulo: 'Faixa Pendente', album: 'Prisma', tipoSingleAtual: 'TRACKLIST ALBUM', audioUrl: '', capaUrl: '', codigoUnico: 'EMP011' }] };
const CAMPANHA_ATIVA = {
  id: 'c1', artista: 'Artista Teste', albumTituloFull: 'Prisma', capaUrl: '', modo: 'missao', tipoAlbum: 'Álbum', duracaoDias: 3, dataLancamento: '2027-01-10', status: 'ativa', acumuladoAtual: 0,
  faixas: [{ num: 1, titulo: 'Faixa Um', inedita: true, revelada: true, instrumental: false, letra: '' }, { num: 2, titulo: 'Faixa Oculta', inedita: true, revelada: false, instrumental: false, letra: '' }],
  missoes: [{ dia: 1, tipo: 'post_anuncio', status: 'completa' }, { dia: 2, tipo: 'entrevista', status: 'pendente' }, { dia: 3, tipo: null, status: 'pendente' }],
  valoresPorDia: [{ dia: 1, valor: 120 }],
};
const CAMPANHA_LANCADA = { ...CAMPANHA_ATIVA, id: 'c2', albumTituloFull: 'Eclipse', modo: 'contagem', status: 'lancada', acumuladoAtual: 900, dataLancamento: '2026-10-01', missoes: [], faixas: [], valoresPorDia: [{ dia: 1, valor: 300 }, { dia: 2, valor: 600 }] };
const ANTIGOS = [
  { id: 'a1', titulo: 'Álbum Legado', artista: 'Artista Teste', capa_url: '', totalFaixas: 2 },
  { id: 'a2', titulo: 'De Outro Artista', artista: 'Nova Valente', capa_url: '', totalFaixas: 3 },
];

/** Respostas do /meus-lancamentos; `posts` junta cada POST (rota + corpo) para conferir a rota certa. */
function dadosDaTela(posts, { editarFalha = false, pendentesFalha = false } = {}) {
  const corpo = (req) => { try { return req.postDataJSON(); } catch { return null; } };
  const post = (rota, resposta) => (req) => {
    if (req.method() === 'POST') { posts.push({ rota, corpo: corpo(req) }); return typeof resposta === 'function' ? resposta(corpo(req)) : resposta; }
    return { success: false, error: 'só POST' };
  };
  return {
    ...DADOS_MEDIR,
    '/api/user/me': { success: true, data: { artistName: 'Artista Teste', telegramId: 'jogador-teste', playerName: 'João', associatedArtists: ['Artista Teste', 'Íris Sol'] } },
    '/api/editar': (req) => {
      if (editarFalha) return { success: false, error: 'Falha simulada ao buscar lançamentos.' };
      const q = new URL(req.url()).searchParams;
      return { success: true, data: EDITAR[q.get('tipo')]?.[q.get('artist')] ?? [] };
    },
    '/api/gestao/faixas-pendentes': (req) => (pendentesFalha ? { success: false } : { success: true, data: PENDENTES[new URL(req.url()).searchParams.get('artista')] ?? [] }),
    '/api/gestao/faixa/publicar': post('publicar', (c) => (c?.musicaRowIndex === 12 && c.tipoSingle ? { success: true, data: { codigoUnico: 'EMP011' } } : { success: false, error: 'corpo recusado' })),
    '/api/musica-foco/paises': { success: true, paises: ['Brasil', 'Estados Unidos', 'GLOBAL'] },
    '/api/musica-foco': (req) => (req.method() === 'POST' ? (posts.push({ rota: 'foco', corpo: corpo(req) }), { success: true }) : { success: true, foco: null, travado: false }),
    '/api/albuns-antigos': ANTIGOS,
    '/api/presave/minhas-campanhas': { success: true, data: [CAMPANHA_ATIVA, CAMPANHA_LANCADA] },
    '/api/presave/campanha': (req) => ({ success: true, data: new URL(req.url()).searchParams.get('id') === 'c2' ? CAMPANHA_LANCADA : CAMPANHA_ATIVA }),
    '/api/presave/leaderboard': (req) => ({ success: true, data: Array.from({ length: Number(new URL(req.url()).searchParams.get('limit')) > 10 ? 12 : 3 }, (_, i) => ({ posicao: i + 1, artista: `Artista ${i + 1}`, totalPreSaves: 5000 - i * 100, campanhas: 1 })) }),
    '/api/presave/cancelar': post('cancelar', { success: true }),
    '/api/presave/recalcular-teto': post('recalcular-teto', { success: false, error: 'Não encontrei esse bug nessa campanha.' }),
    '/api/presave/editar-faixa': post('editar-faixa', { success: true, data: { ...CAMPANHA_ATIVA, faixas: CAMPANHA_ATIVA.faixas.map((f) => (f.num === 1 ? { ...f, titulo: 'Faixa Um (editada)' } : f)) } }),
    '/api/presave/completar-missao': post('completar-missao', { success: true, data: CAMPANHA_ATIVA }),
    '/api/presave/criar': post('criar', { success: true, data: CAMPANHA_ATIVA }),
  };
}

async function abrir(url, { perfil = 'jogador', largura = 390, altura = 844, posts = [], dados = {}, opcoes = {}, versao = 'beta' } = {}) {
  const r = await abrirPagina(browser, { dsf: Number(process.env.DSF) || 1, largura, altura, perfil, beta: { modo: 'todos', versao }, dados: { ...dadosDaTela(posts, opcoes), ...dados }, base: BASE, agora: null });
  r.pedidos = [];
  r.posts = posts;
  r.dialogos = [];
  r.page.on('dialog', (d) => { r.dialogos.push(d.message()); void d.accept(); });
  // Uma visita rápida a uma tela leve grava o estado do Beta no aparelho (sem ele o 1º desenho seria o da versão anterior).
  await r.page.goto(BASE + '/notificacoes');
  await r.page.waitForTimeout(1200);
  // O observador de pedidos entra ANTES do goto da tela (nada é perdido por navegar).
  r.page.on('request', (q) => { const u = new URL(q.url()); if (u.pathname.startsWith('/api/') && !u.pathname.startsWith('/api/uso')) r.pedidos.push(`${q.method()} ${u.pathname}${u.search}`); });
  if (url) {
    await r.page.goto(BASE + url);
    await r.page.waitForLoadState('networkidle').catch(() => {});
    await r.page.waitForTimeout(900);
  }
  return r;
}
const visivel = async (loc, ms = 4000) => { try { await loc.first().waitFor({ state: 'visible', timeout: ms }); return true; } catch { return false; } };
const texto = (page, t, ms) => visivel(page.getByText(t).locator('visible=true'), ms);
const caminho = (page) => { const u = new URL(page.url()); return u.pathname + u.search; };
const voltar = async (page) => { await page.evaluate(() => history.back()); await page.waitForTimeout(900); };
const tela = (page) => page.locator('[data-tela="meus-lancamentos"]');
const aberta = (page) => visivel(tela(page), 7000);
const pilula = (page, grupo, rotulo) => page.getByRole('group', { name: grupo }).getByRole('button', { name: new RegExp(`^${rotulo}$`) }).first();
const categoria = async (page, rotulo) => { await pilula(page, 'Categoria', rotulo).click(); await page.waitForTimeout(700); };
const titulos = (page) => page.locator('[data-linha-edicao] b').allInnerTexts();
const rolagemLateral = (page) => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
const fotografar = async (page, nome) => { if (FOTOS) await page.screenshot({ path: join(FOTOS, `${nome}.png`) }); };
/** Clique que EXIGE o alvo visível (nada de engolir erro): se não aparecer, a checagem falha e o roteiro segue. */
async function clicar(page, loc, quem) {
  if (!(await visivel(loc, 4000))) { falhou(`não achei para tocar: ${quem}`); return false; }
  await loc.first().click(); await page.waitForTimeout(700); return true;
}

try {
  // ---------------------------------------------------------------- as 3 entradas
  if (quer('entradas')) {
    const antesDeFalhas = falhas.length;
    // 1. Criar › Editar meus lançamentos
    const a = await abrir('/empire-play');
    await a.page.click('header button[aria-label="Criar"]');
    await a.page.waitForSelector('[role=dialog][aria-label="Criar"]');
    if (await clicar(a.page, a.page.locator('[data-criar="editar"]'), 'Criar › Editar meus lançamentos')) {
      await a.page.waitForTimeout(900);
      confere(caminho(a.page) === '/meus-lancamentos' && await aberta(a.page), `Criar: abriu ${caminho(a.page)}`);
      confere(await texto(a.page, 'Meus lançamentos', 2000), 'Criar: sem o título da tela');
      await voltar(a.page);
      confere(caminho(a.page) === '/empire-play', `Criar: voltar foi para ${caminho(a.page)} (esperava /empire-play)`);
    }
    await a.ctx.close();
    // 2. Meu Império › Estúdio › Meus lançamentos
    const b = await abrir('/perfil');
    if (await clicar(b.page, b.page.locator('#app-scroll a', { hasText: /^Meus lançamentos/ }), 'Meu Império › Estúdio › Meus lançamentos')) {
      await b.page.waitForTimeout(900);
      confere(caminho(b.page) === '/meus-lancamentos' && await aberta(b.page), `Meu Império: abriu ${caminho(b.page)}`);
      await voltar(b.page);
      confere(caminho(b.page) === '/perfil', `Meu Império: voltar foi para ${caminho(b.page)}`);
    }
    await b.ctx.close();
    // 3. ⋯ Editar lançamento (admin) na página do lançamento
    const c = await abrir('/empire-play/forum?tab=musicas&id=abc', { perfil: 'admin' });
    if (await clicar(c.page, c.page.getByRole('button', { name: 'Mais opções' }), '⋯ da página do lançamento')) {
      if (await clicar(c.page, c.page.getByRole('dialog').getByRole('button', { name: 'Editar lançamento' }), '⋯ › Editar lançamento')) {
        await c.page.waitForTimeout(900);
        confere(caminho(c.page) === '/meus-lancamentos' && await aberta(c.page), `⋯: abriu ${caminho(c.page)}`);
      }
    }
    await c.ctx.close();
    // Versão anterior: /meus-lancamentos manda para a tela de hoje (Catálogo), sem a tela nova.
    const d = await abrirPagina(browser, { largura: 390, altura: 844, perfil: 'jogador', beta: { modo: 'desligado', versao: 'anterior' }, dados: DADOS_MEDIR, base: BASE, agora: null });
    await d.page.goto(BASE + '/meus-lancamentos'); await d.page.waitForTimeout(2500);
    confere(caminho(d.page) === '/empire-play' && (await d.page.locator('[data-tela="meus-lancamentos"]').count()) === 0, `versão anterior: /meus-lancamentos foi para ${caminho(d.page)}`);
    await d.ctx.close();
    if (falhas.length === antesDeFalhas) inv('ED-16');
  }

  // ---------------------------------------------------------------- lista e busca
  if (quer('lista')) {
    const r = await abrir('/meus-lancamentos');
    const { page } = r;
    confere(await aberta(page), 'lista: a tela não abriu');
    for (const rot of ['Músicas', 'Vídeos', 'Álbuns', 'Pre-save']) confere(await visivel(pilula(page, 'Categoria', rot), 2000), `lista: sem a pílula ${rot}`);
    if (confere(await visivel(pilula(page, 'Meu artista', 'Artista Teste'), 2000) && await visivel(pilula(page, 'Meu artista', 'Íris Sol'), 1000), 'lista: sem a escolha dos meus artistas')) inv('ED-lista-1');
    // Músicas: a pendente (Editar e Publicar, uma vez só — sem repetir na lista comum) e as publicadas (Editar)
    confere(JSON.stringify(await titulos(page)) === JSON.stringify(['Faixa Pendente', 'Vidro Quebrado', 'Neon Catedral']), `lista: músicas fora do esperado ${await titulos(page)}`);
    confere(await texto(page, 'Lançamentos Encontrados (2)', 1500), 'lista: sem "Lançamentos Encontrados (2)"');
    confere(await texto(page, 'Artista Teste • Linha 2', 1500), 'lista: sem "artista • Linha N"');
    confere(await visivel(page.getByRole('button', { name: 'Editar Vidro Quebrado' }), 1000) && await visivel(page.getByRole('button', { name: 'Publicar Faixa Pendente' }), 1000), 'lista: sem Editar nas publicadas e Publicar na pendente');
    // 20/12/2026: a pendente também se edita (título inclusive) — um Editar só, no cartão dela.
    if (confere((await page.getByRole('button', { name: 'Editar Faixa Pendente' }).count()) === 1 && (await page.getByRole('button', { name: 'Publicar Vidro Quebrado' }).count()) === 0, 'lista: pendente sem (ou com dois) Editar, ou Publicar na publicada')) inv('ED-lista-2');
    await fotografar(page, 'lista-musicas-390');
    // Busca por título
    await page.getByPlaceholder('Buscar por título...').fill('neon'); await page.waitForTimeout(400);
    confere(JSON.stringify(await titulos(page)) === JSON.stringify(['Neon Catedral']) && await texto(page, 'Lançamentos Encontrados (1 de 2)', 1000), `lista: busca "neon" deu ${await titulos(page)}`);
    await page.getByPlaceholder('Buscar por título...').fill('zzz'); await page.waitForTimeout(400);
    confere(await texto(page, /Nenhum lançamento bate com .zzz./, 1000), 'lista: sem "Nenhum lançamento bate com …"');
    await page.getByRole('button', { name: 'Limpar a busca' }).click(); await page.waitForTimeout(300);
    // Outro artista, vídeos, álbuns
    await pilula(page, 'Meu artista', 'Íris Sol').click(); await page.waitForTimeout(700);
    confere(JSON.stringify(await titulos(page)) === JSON.stringify(['Febre de Maio']), `lista: Íris Sol deu ${await titulos(page)}`);
    await pilula(page, 'Meu artista', 'Artista Teste').click(); await page.waitForTimeout(500);
    await categoria(page, 'Vídeos');
    confere(JSON.stringify(await titulos(page)) === JSON.stringify(['Clipe Teste']), `lista: vídeos deu ${await titulos(page)}`);
    await categoria(page, 'Álbuns');
    if (confere((await titulos(page)).includes('Prisma'), 'lista: álbuns sem Prisma')) inv('ED-lista-3');
    confere(!(await rolagemLateral(page)), 'lista: rolagem lateral');
    // Categoria sem nada → "Nenhum lançamento encontrado"
    await pilula(page, 'Meu artista', 'Íris Sol').click(); await page.waitForTimeout(700);
    confere(await texto(page, /Nenhum lançamento encontrado/, 2000), 'lista: sem "Nenhum lançamento encontrado" (Íris em Álbuns)');
    // Erro de carga: mensagem e "Tentar novamente" que refaz o pedido
    const e = await abrir('/meus-lancamentos', { opcoes: { editarFalha: true } });
    confere(await texto(e.page, /Falha simulada ao buscar lançamentos/, 5000) && await texto(e.page, 'Tentar novamente', 1000), 'lista: erro de carga sem a mensagem ou sem "Tentar novamente"');
    const antes = e.pedidos.filter((p) => p.includes('/api/editar')).length;
    await e.page.getByRole('button', { name: 'Tentar novamente' }).click(); await e.page.waitForTimeout(900);
    confere(e.pedidos.filter((p) => p.includes('/api/editar')).length > antes, 'lista: "Tentar novamente" não pediu de novo');
    await e.ctx.close();
    // Pendentes falhando: a lista segue, só sem o Publicar
    const p2 = await abrir('/meus-lancamentos', { opcoes: { pendentesFalha: true } });
    // sem a lista de pendentes, a pendente continua editável na lista comum
    confere(JSON.stringify(await titulos(p2.page)) === JSON.stringify(['Vidro Quebrado', 'Neon Catedral', 'Faixa Pendente']), `lista: com pendentes falhando deu ${await titulos(p2.page)}`);
    await p2.ctx.close();
    await r.ctx.close();
    // Nada repete sozinho
    const q = await abrir('/meus-lancamentos');
    const n0 = q.pedidos.length; await q.page.waitForTimeout(6000);
    const novos = q.pedidos.slice(n0).filter((p) => !/\/api\/(beta\/estado|auth\/heartbeat|notificacoes)/.test(p));
    confere(novos.length === 0, `lista: ${novos.length} pedido(s) sozinho(s): ${novos.slice(0, 3)}`);
    await q.ctx.close();
  }

  // ---------------------------------------------------------------- Publicar uma faixa pendente
  if (quer('publicar')) {
    const posts = [];
    const r = await abrir('/meus-lancamentos', { posts });
    const { page } = r;
    if (await clicar(page, page.getByRole('button', { name: 'Publicar Faixa Pendente' }), 'Publicar a faixa pendente')) {
      confere(await visivel(page.getByRole('dialog', { name: /Publicar faixa/ }), 2000) || await texto(page, 'Publicar faixa', 2000), 'publicar: a folha não abriu');
      await fotografar(page, 'publicar-390');
      // Sem foco, como single: recusa e não chama a rota.
      if (!(await confirmarDeslize(page, undefined, 500))) falhou('publicar: a folha abriu sem o deslize para publicar');
      confere(await texto(page, 'Escolha o foco do lançamento.', 1500), 'publicar: sem o erro do foco');
      confere(posts.filter((p) => p.rota === 'publicar').length === 0, 'publicar: chamou a rota sem foco');
      if (!(await visivel(page.locator('[data-folha="publicar-faixa"] select').nth(1), 1500))) falhou('publicar: a folha sumiu ou sem a escolha do foco');
      else await page.locator('[data-folha="publicar-faixa"] select').nth(1).selectOption('Brasil');
      if (!(await confirmarDeslize(page, undefined, 1200))) falhou('publicar: o deslize sumiu depois de escolher o foco');
      const pub = posts.filter((p) => p.rota === 'publicar');
      confere(pub.length === 1 && pub[0].corpo.musicaRowIndex === 12 && pub[0].corpo.tipoSingle === 'LEAD SINGLE' && pub[0].corpo.nomeJogador === 'Artista Teste', `publicar: corpo ${JSON.stringify(pub)}`);
      const foco = posts.filter((p) => p.rota === 'foco');
      confere(foco.length === 1 && foco[0].corpo.codigo === 'EMP011' && foco[0].corpo.pais === 'Brasil', `publicar: foco ${JSON.stringify(foco)}`);
      if (confere(await texto(page, 'Faixa publicada com sucesso!', 3000), 'publicar: sem o aviso de sucesso')) inv('ED-lista-5');
    }
    // Voltar com a folha aberta fecha só ela.
    const r2 = await abrir('/meus-lancamentos');
    if (await clicar(r2.page, r2.page.getByRole('button', { name: 'Publicar Faixa Pendente' }), 'Publicar (para o voltar)')) {
      await voltar(r2.page);
      confere(caminho(r2.page) === '/meus-lancamentos' && await aberta(r2.page) && !(await visivel(r2.page.locator('[data-folha="publicar-faixa"]'), 500)), `publicar: voltar não fechou só a folha (${caminho(r2.page)})`);
    }
    await r2.ctx.close();
    // TRACKLIST ALBUM não exige foco.
    const r3 = await abrir('/meus-lancamentos', { posts: (posts.length = 0, posts) });
    if (await clicar(r3.page, r3.page.getByRole('button', { name: 'Publicar Faixa Pendente' }), 'Publicar (tracklist)')) {
      await r3.page.locator('[data-folha="publicar-faixa"] select').first().selectOption('TRACKLIST ALBUM'); await r3.page.waitForTimeout(300);
      confere((await r3.page.locator('[data-folha="publicar-faixa"] select').count()) === 1, 'publicar: TRACKLIST ALBUM ainda pede foco');
      if (!(await confirmarDeslize(r3.page, undefined, 1000))) falhou('publicar: TRACKLIST ALBUM sem o deslize para publicar');
      confere(posts.filter((p) => p.rota === 'publicar')[0]?.corpo.tipoSingle === 'TRACKLIST ALBUM' && posts.filter((p) => p.rota === 'foco').length === 0, `publicar: tracklist ${JSON.stringify(posts)}`);
    }
    await r3.ctx.close();
    await r.ctx.close();
  }

  // ---------------------------------------------------------------- Editar (editor de hoje por cima) e material antigo
  if (quer('editar')) {
    const r = await abrir('/meus-lancamentos');
    const { page } = r;
    if (await clicar(page, page.getByRole('button', { name: 'Editar Vidro Quebrado' }), 'Editar uma música')) {
      const ed = page.locator('[data-tela="editor-lancamento"]');
      confere(await visivel(ed, 4000), 'editar: o editor novo não abriu direto, sem segundo toque');
      await fotografar(page, 'editar-390');
      await voltar(page);
      confere(caminho(page) === '/meus-lancamentos' && await aberta(page) && !(await visivel(page.locator('[data-tela="editor-lancamento"]'), 800)), `editar: voltar não fechou só o editor (${caminho(page)})`);
    }
    // A pendente abre o MESMO editor, no item dela (linha 12) — é por ele que o jogador troca o título.
    if (await clicar(page, page.getByRole('button', { name: 'Editar Faixa Pendente' }), 'Editar a faixa pendente')) {
      const ed = page.locator('[data-tela="editor-lancamento"]');
      confere(await visivel(ed, 4000) && await texto(page, 'Faixa Pendente', 1500), 'editar: o Editar da pendente não abriu o editor dela');
      await fotografar(page, 'editar-pendente-390');
      await voltar(page);
      confere(caminho(page) === '/meus-lancamentos' && !(await visivel(page.locator('[data-tela="editor-lancamento"]'), 800)), `editar: voltar não fechou o editor da pendente (${caminho(page)})`);
    }
    await r.ctx.close();
    const m = await abrir('/meus-lancamentos');
    await categoria(m.page, 'Álbuns');
    confere(await visivel(m.page.getByRole('heading', { name: 'Material antigo' }), 3000) && await texto(m.page, 'Álbum Legado', 1000), 'antigo: sem o material antigo do artista');
    confere((await m.page.getByText('De Outro Artista').count()) === 0, 'antigo: mostrou o álbum antigo de outro artista');
    await fotografar(m.page, 'antigo-390');
    if (await clicar(m.page, m.page.getByRole('link', { name: /Editar ou excluir Álbum Legado/ }), 'Material antigo › Editar')) {
      await m.page.waitForTimeout(800);
      if (confere(caminho(m.page) === '/empire-play/gestao/album-antigo?id=a1', `antigo: Editar foi para ${caminho(m.page)}`)) inv('ED-lista-6');
    }
    await m.ctx.close();
  }

  // ---------------------------------------------------------------- aba Pre-save
  if (quer('presave')) {
    const posts = [];
    const r = await abrir('/meus-lancamentos', { posts });
    const { page } = r;
    await categoria(page, 'Pre-save');
    if (confere(await texto(page, 'Gestão Pre save', 4000) && await texto(page, /Crie uma campanha de pre-save/, 1000), 'presave: sem o cabeçalho da Gestão Pre save')) inv('ED-lista-4');
    confere(await visivel(page.getByRole('button', { name: /Nova campanha/ }), 1000), 'presave: sem "Nova campanha"');
    confere(await texto(page, 'Prisma', 2000) && await texto(page, /Lançamento em 10\/01\/2027 · Com missões/, 1000) && await texto(page, 'Eclipse', 1000) && await texto(page, /Só contagem/, 1000), 'presave: sem as campanhas com data e modo');
    confere(await texto(page, 'Ativa', 1000) && await texto(page, /Lançad/, 1000), 'presave: sem os selos Ativa e Lançado');
    confere(await texto(page, /Top artistas em pre-save/, 2000) && await texto(page, 'Artista 3', 1000), 'presave: sem o ranking');
    const pedLb = () => r.pedidos.filter((p) => p.includes('/api/presave/leaderboard')).map((p) => p.split('limit=')[1]);
    await page.getByRole('button', { name: 'Top 30' }).click(); await page.waitForTimeout(700);
    if (confere(pedLb().at(-1) === '30' && (await texto(page, 'Artista 12', 1000)), `presave: Top 30 pediu ${pedLb()}`)) inv('PS-1', 'PS-2', 'PS-3', 'PS-5');
    if (confere(r.pedidos.some((p) => p.includes('/api/presave/minhas-campanhas?jogadorId=jogador-teste')), 'presave: não pediu as campanhas com o id do jogador')) inv('PS-16');
    await fotografar(page, 'presave-lista-390');
    // Nova campanha
    if (await clicar(page, page.getByRole('button', { name: /Nova campanha/ }).first(), 'Nova campanha')) {
      confere(await texto(page, /Nova campanha de pre-save/, 3000), 'presave: o formulário não abriu');
      if (confere(await texto(page, 'Artista do Álbum', 1500) && await texto(page, 'Título do Álbum', 1500) && await texto(page, /Quantidade de Faixas \(\d+\)/, 1500), 'presave: sem artista, título e quantidade de faixas do álbum')) inv('PS-6');
      await fotografar(page, 'presave-nova-390');
      // Criar sem preencher: validações e nenhuma chamada.
      const criar = page.getByRole('button', { name: /Criar campanha|Iniciar campanha|Criar/i }).last();
      if (await clicar(page, criar, 'Criar campanha (sem dados)')) {
        confere(await texto(page, /Selecione ou informe o Artista do Álbum|Informe o Título do Álbum|A capa é obrigatória/, 2500), 'presave: sem as mensagens de validação');
        if (confere(posts.filter((p) => p.rota === 'criar').length === 0, 'presave: chamou /criar com o formulário vazio')) inv('PS-9');
      }
    }
    await r.ctx.close();
    // Detalhe da campanha ativa: calendário, contador, tracklist, recalcular, cancelar.
    const s = await abrir('/meus-lancamentos', { posts: (posts.length = 0, posts) });
    await categoria(s.page, 'Pre-save');
    if (await clicar(s.page, s.page.getByRole('button', { name: /Prisma/ }), 'abrir a campanha Prisma')) {
      if (confere(await texto(s.page, /Contador de pre-save/i, 2500) && await texto(s.page, /faltam \d+ dias?/, 1000) && await texto(s.page, 'Ativa', 1000), 'presave: sem o detalhe (contador, faltam N dias, selo)')) inv('PS-4', 'PS-10');
      if (confere(await texto(s.page, /Calendário de missões \(3 dias\)/, 1500) && await texto(s.page, 'Dia 1', 500) && await texto(s.page, '+120', 1000), 'presave: sem o calendário com o valor do dia')) inv('PS-12');
      await fotografar(s.page, 'presave-detalhe-390');
      // Contador em 0 → verificar/corrigir (rota certa + mensagem)
      if (await clicar(s.page, s.page.getByRole('button', { name: /Contador em 0\? Verificar\/corrigir/ }), 'Contador em 0? Verificar/corrigir')) {
        const rc = posts.filter((p) => p.rota === 'recalcular-teto');
        confere(rc.length === 1 && rc[0].corpo.campanhaId === 'c1', `presave: recalcular-teto ${JSON.stringify(rc)}`);
        if (confere(await texto(s.page, 'Não encontrei esse bug nessa campanha.', 1500), 'presave: sem a mensagem do recalcular')) inv('PS-11');
      }
      // Tracklist → Editar faixa → Salvar faixa
      confere(await texto(s.page, 'Tracklist', 1000) && await texto(s.page, 'Faixa Um', 1000) && await texto(s.page, 'Track 2', 1000), 'presave: tracklist sem "Faixa Um" e "Track 2" (faixa oculta)');
      if (await clicar(s.page, s.page.getByRole('button', { name: /Faixa Um/ }), 'Editar faixa')) {
        await s.page.getByPlaceholder('Nome da faixa').fill('Faixa Um (editada)');
        if (await clicar(s.page, s.page.getByRole('button', { name: 'Salvar faixa' }), 'Salvar faixa')) {
          const ef = posts.filter((p) => p.rota === 'editar-faixa');
          if (confere(ef.length === 1 && ef[0].corpo.campanhaId === 'c1' && ef[0].corpo.titulo === 'Faixa Um (editada)', `presave: editar-faixa ${JSON.stringify(ef)}`)) inv('PS-14');
        }
      }
      // Missão do dia (Entrevista): abre o modal da missão
      if (await clicar(s.page, s.page.getByRole('button', { name: /Dia 2/ }), 'Dia 2 do calendário')) {
        if (confere(await texto(s.page, /Dia 2 · /, 1500) && await visivel(s.page.getByPlaceholder('Título da entrevista'), 1500), 'presave: a missão do dia não abriu o modal da entrevista')) inv('PS-13');
        await s.page.getByRole('button').filter({ has: s.page.locator('svg.lucide-x') }).first().click(); await s.page.waitForTimeout(500);
      }
      // Cancelar campanha: confirma e chama a rota
      if (await clicar(s.page, s.page.getByRole('button', { name: 'Cancelar campanha' }), 'Cancelar campanha')) {
        confere(s.dialogos.some((d) => /Cancelar essa campanha de pre-save/.test(d)), `presave: sem a confirmação (${s.dialogos})`);
        const cc = posts.filter((p) => p.rota === 'cancelar');
        if (confere(cc.length === 1 && cc[0].corpo.campanhaId === 'c1' && cc[0].corpo.jogadorId === 'jogador-teste', `presave: cancelar ${JSON.stringify(cc)}`)) inv('PS-15');
      }
      // ← Voltar fecha só o detalhe
      if (await clicar(s.page, s.page.getByRole('button', { name: '← Voltar' }), '← Voltar do detalhe')) {
        confere(await texto(s.page, 'Gestão Pre save', 1500) && caminho(s.page) === '/meus-lancamentos', 'presave: "← Voltar" não voltou à lista');
      }
    }
    // Campanha lançada: modo só contagem, sem Cancelar
    if (await clicar(s.page, s.page.getByRole('button', { name: /Eclipse/ }), 'abrir a campanha Eclipse')) {
      confere(await texto(s.page, /Modo só contagem/, 1500) && await texto(s.page, '+600', 1000) && (await s.page.getByRole('button', { name: 'Cancelar campanha' }).count()) === 0, 'presave: campanha lançada sem o modo só contagem ou com Cancelar');
    }
    await s.ctx.close();
    // Voltar do celular = tela anterior (CLAUDE.md): detalhe da campanha e formulário são camadas por cima da lista;
    // cada uma tem a entrada própria no histórico (sem ela o voltar saía de /meus-lancamentos inteiro).
    const v = await abrir('/meus-lancamentos');
    await categoria(v.page, 'Pre-save');
    await texto(v.page, 'Gestão Pre save', 4000);
    const naLista = async () => (await texto(v.page, /Top artistas em pre-save/, 1500)) && caminho(v.page) === '/meus-lancamentos';
    if (await clicar(v.page, v.page.getByRole('button', { name: /Prisma/ }), 'voltar: abrir a campanha Prisma')) {
      confere(await texto(v.page, /Contador de pre-save/i, 2500), 'presave voltar: o detalhe não abriu');
      await voltar(v.page);
      confere(await naLista() && !(await texto(v.page, /Contador de pre-save/i, 400)), `presave voltar: voltar do celular com o detalhe aberto não fechou só o detalhe (${caminho(v.page)})`);
    }
    if (await clicar(v.page, v.page.getByRole('button', { name: /Nova campanha/ }).first(), 'voltar: Nova campanha')) {
      confere(await texto(v.page, /Nova campanha de pre-save/, 2500), 'presave voltar: o formulário não abriu');
      await voltar(v.page);
      confere(await naLista() && !(await texto(v.page, /Nova campanha de pre-save/, 400)), `presave voltar: voltar do celular com o formulário aberto não fechou só o formulário (${caminho(v.page)})`);
    }
    // Fechar pelo botão não deixa entrada órfã: o voltar seguinte já sai da tela (volta a /notificacoes).
    if (await clicar(v.page, v.page.getByRole('button', { name: /Prisma/ }), 'voltar: abrir Prisma de novo')) {
      await clicar(v.page, v.page.getByRole('button', { name: '← Voltar' }), 'voltar: ← Voltar do detalhe');
      confere(await naLista(), 'presave voltar: "← Voltar" não voltou à lista');
      await voltar(v.page);
      confere(caminho(v.page) !== '/meus-lancamentos', `presave voltar: sobrou entrada órfã depois do "← Voltar" (${caminho(v.page)})`);
    }
    await v.ctx.close();
    // Outras camadas do Pre-save (capa em tela cheia, missão do dia, editar faixa): cada uma tem a própria entrada;
    // voltar do celular fecha só ela e deixa o detalhe da campanha aberto.
    const COM_CAPA = { ...CAMPANHA_ATIVA, capaUrl: 'https://example.com/capa.jpg' };
    const w = await abrir('/meus-lancamentos', { dados: { '/api/presave/minhas-campanhas': { success: true, data: [COM_CAPA, CAMPANHA_LANCADA] }, '/api/presave/campanha': { success: true, data: COM_CAPA } } });
    await categoria(w.page, 'Pre-save');
    const noDetalhe = async () => (await texto(w.page, /Contador de pre-save/i, 1500)) && caminho(w.page) === '/meus-lancamentos';
    if (await clicar(w.page, w.page.getByRole('button', { name: /Prisma/ }), 'camadas: abrir Prisma')) {
      if (await clicar(w.page, w.page.getByRole('button', { name: 'Ver capa em tela cheia' }), 'camadas: capa em tela cheia')) {
        confere(await texto(w.page, /Encarte · 1\/1/, 2500), 'presave capa: o visualizador não abriu');
        await voltar(w.page);
        confere(!(await texto(w.page, /Encarte · 1\/1/, 400)) && await noDetalhe(), `presave capa: voltar do celular não fechou só a capa (${caminho(w.page)})`);
      }
      if (await clicar(w.page, w.page.getByRole('button', { name: /Dia 2/ }), 'camadas: missão do dia')) {
        confere(await visivel(w.page.getByPlaceholder('Título da entrevista'), 2000), 'presave missão: o modal não abriu');
        await voltar(w.page);
        confere(!(await visivel(w.page.getByPlaceholder('Título da entrevista'), 400)) && await noDetalhe(), `presave missão: voltar do celular não fechou só a missão (${caminho(w.page)})`);
      }
      if (await clicar(w.page, w.page.getByRole('button', { name: /Faixa Um/ }), 'camadas: editar faixa')) {
        confere(await visivel(w.page.getByPlaceholder('Nome da faixa'), 2000), 'presave faixa: o modal não abriu');
        await voltar(w.page);
        confere(!(await visivel(w.page.getByPlaceholder('Nome da faixa'), 400)) && await noDetalhe(), `presave faixa: voltar do celular não fechou só a edição (${caminho(w.page)})`);
      }
    }
    await w.ctx.close();
    // Atalho ?aba=nova (Criar › Pre-save) e a rota da versão anterior: voltar fecha o formulário; voltar de novo sai da tela.
    for (const [rotulo, versao] of [['beta', 'beta'], ['anterior', 'anterior']]) {
      const g = await abrir('/empire-play/gestao-presave?aba=nova', { versao });
      const form = () => texto(g.page, /Nova campanha de pre-save/, 2500);
      confere(await form(), `presave aba=nova (${rotulo}): o formulário não abriu pelo atalho`);
      await voltar(g.page);
      confere(!(await texto(g.page, /Nova campanha de pre-save/, 400)) && caminho(g.page).startsWith('/empire-play/gestao-presave'), `presave aba=nova (${rotulo}): voltar não fechou só o formulário (${caminho(g.page)})`);
      await voltar(g.page);
      confere(!caminho(g.page).startsWith('/empire-play/gestao-presave'), `presave aba=nova (${rotulo}): o segundo voltar não saiu da tela (${caminho(g.page)})`);
      await g.ctx.close();
      const h = await abrir('/empire-play/gestao-presave', { versao });
      if (await clicar(h.page, h.page.getByRole('button', { name: /Prisma/ }), `rota antiga (${rotulo}): abrir Prisma`)) {
        await voltar(h.page);
        confere(await texto(h.page, /Top artistas em pre-save/, 1500) && caminho(h.page).startsWith('/empire-play/gestao-presave'), `presave rota antiga (${rotulo}): voltar com o detalhe aberto não fechou só o detalhe (${caminho(h.page)})`);
      }
      await h.ctx.close();
    }
  }

  // ---------------------------------------------------------------- jogador comum só vê os próprios; admin escolhe outro
  if (quer('jogador')) {
    const j = await abrir('/meus-lancamentos');
    confere(await aberta(j.page), 'jogador: a tela não abriu');
    confere((await j.page.getByLabel('Outro artista (admin)').count()) === 0, 'jogador: o campo livre de admin apareceu');
    const pedidos = j.pedidos.filter((p) => p.includes('/api/editar') || p.includes('/api/gestao/faixas-pendentes'));
    confere(pedidos.length > 0 && pedidos.every((p) => /artist=Artista(\+|%20)Teste|artista=Artista(\+|%20)Teste/.test(p)), `jogador: pediu lançamentos de outro artista: ${pedidos}`);
    // Outro artista pedido à força na URL não vira pedido (a tela só usa os artistas dele).
    await j.page.goto(BASE + '/meus-lancamentos?artista=Nova+Valente'); await j.page.waitForTimeout(1500);
    confere(!j.pedidos.some((p) => /Nova(\+|%20)Valente/.test(p) && p.includes('/api/editar')), 'jogador: a URL conseguiu trocar o artista');
    await j.ctx.close();
    const sem = await abrir('/meus-lancamentos', { dados: { '/api/user/me': { success: true, data: { artistName: '', associatedArtists: [] } } } });
    confere(await texto(sem.page, /ainda não tem artista vinculado/, 4000) && !sem.pedidos.some((p) => p.includes('/api/editar')), 'jogador sem artista: sem o aviso ou pediu a lista');
    await sem.ctx.close();
    const ad = await abrir('/meus-lancamentos', { perfil: 'admin' });
    confere(await visivel(ad.page.getByLabel('Outro artista (admin)'), 4000), 'admin: sem o campo de outro artista');
    await ad.page.getByLabel('Outro artista (admin)').fill('Íris Sol');
    await ad.page.getByRole('button', { name: 'Ver', exact: true }).click(); await ad.page.waitForTimeout(900);
    confere(JSON.stringify(await titulos(ad.page)) === JSON.stringify(['Febre de Maio']), `admin: outro artista deu ${await titulos(ad.page)}`);
    await ad.ctx.close();
  }

  // ---------------------------------------------------------------- larguras
  if (quer('larguras')) {
    // Tablet e computador: lateral visível, conteúdo ≤ 1104 px centralizado, texto longe da borda (layout-largo.mjs)
    for (const largura of LARGURAS_LARGAS) {
      for (const aba of ['Músicas', 'Pre-save']) {
        const r = await abrir('/meus-lancamentos', { largura, altura: 900 });
        if (aba !== 'Músicas') { await categoria(r.page, aba); await r.page.waitForTimeout(500); }
        const ps = await conferirLayoutLargo(r.page, { tela: '[data-tela="meus-lancamentos"]' });
        ps.forEach((p) => falhou(`layout lista ${aba} ${largura}: ${p}`));
        if (aba === 'Músicas') await fotografar(r.page, `meus-lancamentos-${largura}`);
        await r.ctx.close();
      }
    }
    for (const largura of [320, 390, 1300]) {
      const r = await abrir('/meus-lancamentos', { largura });
      confere(await aberta(r.page), `${largura}: não abriu`);
      confere(!(await rolagemLateral(r.page)), `${largura}: rolagem lateral`);
      const cortado = await r.page.evaluate(() => [...document.querySelectorAll('[data-tela="meus-lancamentos"] button, [data-tela="meus-lancamentos"] a')].filter((e) => { const c = getComputedStyle(e); return c.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth; }).map((e) => e.textContent.trim()));
      confere(cortado.length === 0, `${largura}: texto cortado com "…": ${cortado}`);
      confere(r.erros.length === 0, `${largura}: erros ${JSON.stringify(r.erros).slice(0, 200)}`);
      if (largura === 320) await fotografar(r.page, 'lista-320');
      await r.ctx.close();
    }
  }
} finally {
  await browser.close();
}
console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\nMeus lançamentos 2+3: tudo conferido');
process.exit(falhas.length ? 1 : 0);
