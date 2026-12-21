// Editor de lançamento no visual novo (fase 2+3, Task 19). A prova central: o editor novo manda os MESMOS pedidos, com o
// MESMO corpo (texto igual, byte a byte), que o `EditModal` de hoje. Cada bloco faz as mesmas ações nos dois (o de hoje em
// `/empire-play/gestao?acao=editar` na versão anterior; o novo em `/meus-lancamentos`), com o mesmo relógio e os mesmos
// dados simulados, e compara a lista de gravações (PUT/POST) na ordem. Também confere: abrir direto no item (sem 2º toque),
// voltar fecha só o editor, ⋯ Editar lançamento da página do tópico, ▲▼, erros, larguras e alvos de 44 px, e que nenhum
// corpo leva coluna/intervalo/"apagar" (EDIÇÃO CHARTS só A:Q; o teste do controlador está em scripts/editor-edicao-charts.test.ts).
//
//   node scripts/navegador/editor-2-3.mjs     (BASE :8799; BLOCOS=musica,video,album,foco,abrir,erros,larguras; FOTOS=pasta;
//                                              PERTURBAR=titulo|letra: muda UM campo só no editor novo, e o roteiro TEM de reprovar)
// Cada comportamento conferido imprime `INV <id>` (o inventario-2-3.mjs lê essas linhas do log da etapa).
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { carregarPlaywright, abrirPagina, BASE_PADRAO, PNG, simularFotosLook, confirmarDeslize } from './comum.mjs';
import { dadosDaTela, ENCARTE } from './dados-editor-2-3.mjs';
import { conferirLayoutLargo, LARGURAS_LARGAS } from './layout-largo.mjs';

const BASE = BASE_PADRAO;
const BLOCOS = (process.env.BLOCOS || '').split(',').filter(Boolean);
const PERTURBAR = process.env.PERTURBAR || '';
const FOTOS = process.env.FOTOS || '';
if (FOTOS) mkdirSync(FOTOS, { recursive: true });
const falhas = [];
const inv = (...ids) => ids.forEach((id) => console.log(`INV ${id}`));
const falhou = (m) => { falhas.push(m); console.log(`FALHA ${m}`); };
const confere = (cond, m) => { if (!cond) falhou(m); return !!cond; };
const quer = (b) => !BLOCOS.length || BLOCOS.includes(b);

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();

// ---------------------------------------------------------------- dados simulados (scripts/navegador/dados-editor-2-3.mjs)
async function abrir(url, { perfil = 'jogador', largura = 390, altura = 844, opcoes = {}, versao = 'beta', dados = {} } = {}) {
  const capt = [];
  const beta = versao === 'beta' ? { modo: 'todos', versao: 'beta' } : { modo: 'desligado', versao: 'anterior' };
  const r = await abrirPagina(browser, { dsf: Number(process.env.DSF) || 1, largura, altura, perfil, beta, dados: { ...dadosDaTela(capt, opcoes), ...dados }, base: BASE });
  await simularFotosLook(r.page);
  r.capt = capt; r.pedidos = []; r.dialogos = [];
  r.page.on('dialog', (d) => { r.dialogos.push(d.message()); void d.accept(); });
  if (versao === 'beta') { await r.page.goto(BASE + '/notificacoes'); await r.page.waitForTimeout(1200); }
  r.page.on('request', (q) => { const u = new URL(q.url()); if (u.pathname.startsWith('/api/') && !u.pathname.startsWith('/api/uso')) r.pedidos.push(`${q.method()} ${u.pathname}${u.search}`); });
  if (url) { await r.page.goto(BASE + url); await r.page.waitForLoadState('networkidle').catch(() => {}); await r.page.waitForTimeout(900); }
  return r;
}
const visivel = async (loc, ms = 4000) => { try { await loc.first().waitFor({ state: 'visible', timeout: ms }); return true; } catch { return false; } };
const sumiu = async (loc, ms = 3500) => { try { await loc.first().waitFor({ state: 'hidden', timeout: ms }); return true; } catch { return false; } };
const texto = (page, t, ms) => visivel(page.getByText(t).locator('visible=true'), ms);
const caminho = (page) => { const u = new URL(page.url()); return u.pathname + u.search; };
const voltar = async (page) => { await page.evaluate(() => history.back()); await page.waitForTimeout(900); };
const fotografar = async (page, nome) => { if (FOTOS) await page.screenshot({ path: join(FOTOS, `${nome}.png`) }); };
async function clicar(page, loc, quem, esperar = 450) {
  if (!(await visivel(loc, 4000))) { falhou(`não achei para tocar: ${quem}`); return false; }
  await loc.first().click(); await page.waitForTimeout(esperar); return true;
}
async function preencher(page, loc, valor, quem) {
  if (!(await visivel(loc, 4000))) { falhou(`não achei para preencher: ${quem}`); return false; }
  await loc.first().fill(valor); return true;
}
const editorAberto = (page) => visivel(page.locator('[data-tela="editor-lancamento"]'), 6000);
const ed = (page) => page.locator('[data-tela="editor-lancamento"]');
const folha = (page, nome) => page.locator(`[data-folha="${nome}"]`);
const ARQ = (nome, tipo, buf = PNG) => ({ name: nome, mimeType: tipo, buffer: buf });
const AUDIO = ARQ('faixa-nova.mp3', 'audio/mpeg', Buffer.from('ID3-audio-simulado'));

// ---------------------------------------------------------------- abre o editor de hoje (versão anterior) e o novo
async function abrirAntigo(opts = {}, categoria = 'Músicas', titulo = 'Vidro Quebrado') {
  const r = await abrir('/empire-play/gestao?acao=editar', { versao: 'anterior', ...opts });
  const { page } = r;
  if (!(await texto(page, /Editar Lançamentos/i, 8000))) { falhou('o editor de hoje não abriu em /empire-play/gestao?acao=editar'); return r; }
  if (categoria !== 'Músicas') { await page.getByRole('button', { name: categoria, exact: true }).first().click(); await page.waitForTimeout(700); }
  const linha = page.locator('div.group', { hasText: titulo }).first();
  if (await visivel(linha.locator('button[title="Editar esta mídia"]'), 5000)) { await linha.locator('button[title="Editar esta mídia"]').click(); await page.waitForTimeout(900); }
  else falhou(`o editor de hoje: sem o lápis de ${titulo}`);
  return r;
}
async function abrirNovo(opts = {}, categoria = 'musicas', titulo = 'Vidro Quebrado', perfil = 'jogador') {
  const r = await abrir('/meus-lancamentos', { perfil, ...opts });
  const { page } = r;
  if (categoria !== 'musicas') { await page.getByRole('group', { name: 'Categoria' }).getByRole('button', { name: categoria === 'videos' ? /^Vídeos$/ : /^Álbuns$/ }).first().click(); await page.waitForTimeout(800); }
  await clicar(page, page.getByRole('button', { name: `Editar ${titulo}` }), `Editar ${titulo} (lista)`, 900);
  if (!(await editorAberto(page))) falhou(`o editor novo não abriu para ${titulo}`);
  return r;
}
/** Mesma lista de gravações nos dois? Mostra a 1ª diferença (rota, texto do corpo). */
function igual(antigo, novo, nome) {
  const a = antigo.map((c) => `${c.rota} ${c.texto}`);
  const n = novo.map((c) => `${c.rota} ${c.texto}`);
  const ok = a.length === n.length && a.every((x, i) => x === n[i]);
  if (!ok) {
    const i = a.findIndex((x, k) => x !== n[k]);
    falhou(`${nome}: gravações diferentes (hoje ${a.length}, novo ${n.length}). 1ª diferença #${i}\n  hoje: ${(a[i] ?? '(nada)').slice(0, 420)}\n  novo: ${(n[i] ?? '(nada)').slice(0, 420)}`);
  }
  return ok;
}
// Nada de coluna, intervalo ou "apagar" em corpo nenhum (EDIÇÃO CHARTS: o app só escreve A:Q e nunca apaga linha).
const CHAVES_PROIBIDAS = /^(range|ranges|coluna|colunas|col|cell|celula|apagar|delete|clear|clearvalues|sheet|aba|planilha|linha|row|deleterow)$/i;
function semEscritaDeColuna(capt, onde) {
  const ruins = capt.filter((c) => c.corpo && typeof c.corpo === 'object' && Object.keys(c.corpo).some((k) => CHAVES_PROIBIDAS.test(k))).map((c) => c.rota);
  return confere(ruins.length === 0, `${onde}: corpo com coluna/intervalo/apagar em ${ruins}`);
}
const perturba = (campo, v) => (PERTURBAR === campo ? `${v} (PERTURBADO)` : v);

try {
  // ================================================================ música: título, mídia (link), letra, capa, material extra
  if (quer('musica')) {
    const V = { titulo: 'Vidro Quebrado 2', link: 'https://exemplo.com/audio-novo.mp3', letra: 'Letra nova\nsegunda linha' };
    // --- hoje
    const A = await abrirAntigo();
    await preencher(A.page, A.page.locator('form input[type="text"]').first(), V.titulo, 'título (hoje)');
    await preencher(A.page, A.page.locator('input[placeholder^="Cole o link"]'), V.link, 'link do áudio (hoje)');
    await preencher(A.page, A.page.locator('textarea[placeholder^="Cole ou digite a letra"]'), V.letra, 'letra (hoje)');
    await A.page.locator('#edit-capa-input').setInputFiles(ARQ('capa.png', 'image/png'));
    await clicar(A.page, A.page.getByRole('button', { name: /Salvar Alterações/ }), 'Salvar Alterações (hoje)', 1500);
    // --- novo
    const N = await abrirNovo();
    if (await clicar(N.page, N.page.getByRole('button', { name: 'Editar título' }), 'Editar título (novo)')) {
      await preencher(N.page, N.page.getByLabel('Título do lançamento', { exact: true }), perturba('titulo', V.titulo), 'título (novo)');
      await clicar(N.page, folha(N.page, 'titulo').getByRole('button', { name: 'Pronto' }), 'Pronto (título)');
    }
    if (await clicar(N.page, N.page.getByRole('button', { name: /Trocar mídia/ }), 'Trocar mídia (novo)')) {
      await preencher(N.page, N.page.getByPlaceholder('Cole o link ou selecione abaixo'), V.link, 'link do áudio (novo)');
      await clicar(N.page, folha(N.page, 'midia').getByRole('button', { name: 'Pronto' }), 'Pronto (mídia)');
    }
    if (await clicar(N.page, ed(N.page).getByRole('button', { name: /^Letra/ }), 'Letra (novo)')) {
      await preencher(N.page, N.page.getByLabel('Texto da letra', { exact: true }), perturba('letra', V.letra), 'letra (novo)');
      await clicar(N.page, folha(N.page, 'letra').getByRole('button', { name: 'Pronto' }), 'Pronto (letra)');
    }
    await N.page.locator('[data-campo="capa"]').setInputFiles(ARQ('capa.png', 'image/png'));
    await N.page.waitForTimeout(300);
    await fotografar(N.page, 'editor-musica-390');
    await clicar(N.page, N.page.getByRole('button', { name: /Salvar alterações/ }), 'Salvar alterações (novo)', 300);
    const vi = await texto(N.page, 'Lançamento atualizado com sucesso!', 3000);
    await N.page.waitForTimeout(1600);
    const gravA = A.capt, gravN = N.capt;
    const put = (l) => l.filter((c) => c.rota === 'PUT /api/editar');
    confere(put(gravA).length === 1 && put(gravN).length === 1, `música: esperava 1 PUT em cada (hoje ${put(gravA).length}, novo ${put(gravN).length})`);
    if (put(gravA).length === 1 && igual(gravA, gravN, 'música (título, link, letra, capa, extra)')) {
      const c = put(gravN)[0].corpo;
      confere(c.titulo === V.titulo && c.audioUrl === V.link && c.letra === V.letra && c.capaMimeType === 'image/png' && !!c.capaBase64 && c.codigoUnico === 'EMP001' && c.tipo === 'musicas' && c.rowIndex === 2, `música: corpo do novo fora do esperado ${JSON.stringify(c).slice(0, 200)}`);
      confere(gravN.some((g) => g.rota === 'POST extra'), 'música: sem o POST do material extra depois do PUT');
      confere(gravN.findIndex((g) => g.rota === 'POST extra') > gravN.findIndex((g) => g.rota === 'PUT /api/editar'), 'música: o material extra foi gravado antes do PUT');
      inv('ED-2', 'ED-3', 'ED-6', 'ED-9');
      if (confere(c.audioUrl === V.link, 'música: link do áudio fora do corpo')) inv('ED-5');
    }
    confere(vi, 'música: sem "Lançamento atualizado com sucesso!"');
    confere(!(await ed(N.page).count()) && caminho(N.page) === '/meus-lancamentos', `música: o editor não fechou depois de salvar (${caminho(N.page)})`);
    semEscritaDeColuna(gravN, 'música');
    await A.ctx.close(); await N.ctx.close();

    // --- áudio por arquivo (upload) + título sem mudança: o PUT leva o link devolvido pelo upload
    const A2 = await abrirAntigo();
    await A2.page.locator('#edit-audio-input').setInputFiles(AUDIO);
    await clicar(A2.page, A2.page.getByRole('button', { name: /Salvar Alterações/ }), 'Salvar (hoje, áudio por arquivo)', 1500);
    const N2 = await abrirNovo();
    if (await clicar(N2.page, N2.page.getByRole('button', { name: /Trocar mídia/ }), 'Trocar mídia (arquivo)')) {
      await N2.page.locator('[data-campo="audio"]').setInputFiles(AUDIO);
      await clicar(N2.page, folha(N2.page, 'midia').getByRole('button', { name: 'Pronto' }), 'Pronto (mídia arquivo)');
    }
    await clicar(N2.page, N2.page.getByRole('button', { name: /Salvar alterações/ }), 'Salvar (novo, áudio por arquivo)', 1500);
    const up = (l) => l.filter((c) => c.rota === 'POST upload');
    if (confere(up(A2.capt).length === 1 && up(N2.capt).length === 1, `áudio por arquivo: esperava 1 upload em cada (hoje ${up(A2.capt).length}, novo ${up(N2.capt).length})`) && igual(A2.capt, N2.capt, 'música (áudio por arquivo)')) {
      confere(/folderType[\s\S]*musicaAudio/.test(up(N2.capt)[0].texto), 'áudio por arquivo: o upload não foi para a pasta musicaAudio');
      confere(N2.capt.find((c) => c.rota === 'PUT /api/editar')?.corpo.audioUrl === 'https://drive.exemplo.com/arquivo-1', 'áudio por arquivo: o PUT não levou o link do upload');
    }
    await A2.ctx.close(); await N2.ctx.close();

    // --- Sincronizar letra (Estúdio): só com áudio e letra; voltar fecha só o Estúdio
    const S = await abrirNovo();
    const linhaSync = ed(S.page).getByRole('button', { name: /Sincronizar letra \(Estúdio\)/ });
    if (await clicar(S.page, linhaSync, 'Sincronizar letra (Estúdio)', 900)) {
      const aberto = await visivel(S.page.locator('div.fixed.inset-0.z-\\[200\\]'), 4000);
      confere(aberto, 'sync: o Estúdio de Sincronização não abriu');
      await fotografar(S.page, 'editor-sync-390');
      await voltar(S.page);
      confere(!(await S.page.locator('div.fixed.inset-0.z-\\[200\\]').count()) && await editorAberto(S.page) && caminho(S.page) === '/meus-lancamentos', `sync: voltar não fechou só o Estúdio (${caminho(S.page)})`);
      inv('ED-7');
    }
    await S.ctx.close();
    // Sem áudio (Neon Catedral): a linha fica desligada com o aviso de hoje.
    const S2 = await abrirNovo({}, 'musicas', 'Neon Catedral');
    confere(await texto(S2.page, 'Pra sincronizar a letra estilo Spotify, cadastre o áudio e a letra completa primeiro.', 3000) && await ed(S2.page).getByRole('button', { name: /Sincronizar letra/ }).isDisabled(), 'sync: sem áudio/letra a linha deveria ficar desligada, com o aviso');
    confere(!(await ed(S2.page).getByRole('button', { name: /Material extra/ }).isDisabled()) && await ed(S2.page).getByRole('button', { name: /Material extra/ }).count() === 1, 'sync: a linha do material extra sumiu');
    // Lançada em 01/11 (relógio em 01/12): passou a primeira semana, o título fica (sem Editar, com o aviso do prazo).
    confere((await ed(S2.page).getByRole('button', { name: 'Editar título' }).count()) === 0 && await texto(S2.page, 'O título só pode ser trocado na primeira semana do lançamento (foi até 07/11).', 1500), 'prazo: música de mais de uma semana ainda mostra "Editar título" ou não mostra o aviso');
    await S2.ctx.close();
    // Música sem Código único: o aviso de EDIÇÃO CHARTS no lugar do editor de Shop/Info/Visual (ED-9) e nada de Foco
    const S3 = await abrirNovo({}, 'musicas', 'Neon Catedral');
    await clicar(S3.page, ed(S3.page).getByRole('button', { name: /Material extra/ }), 'Material extra (sem código)');
    confere(await texto(S3.page, /ainda não tem Código único gerado nos charts/, 2000), 'extra: sem o aviso de EDIÇÃO CHARTS (sem Código único)');
    confere(!(await visivel(S3.page.getByText('Foco do lançamento').locator('visible=true'), 600)), 'extra: a música sem Código único mostrou o foco');
    await S3.ctx.close();
  }

  // ================================================================ vídeo: título, descrição e thumb (recorte de hoje)
  if (quer('video')) {
    const V = { titulo: 'Clipe Teste 2', desc: 'Descrição nova do clipe' };
    const A = await abrirAntigo({}, 'Vídeos', 'Clipe Teste');
    await preencher(A.page, A.page.locator('form input[type="text"]').first(), V.titulo, 'título do vídeo (hoje)');
    await preencher(A.page, A.page.locator('textarea[placeholder^="Descrição oficial"]'), V.desc, 'descrição (hoje)');
    await A.page.locator('#edit-capa-input').setInputFiles(ARQ('thumb.png', 'image/png'));
    await clicar(A.page, A.page.getByRole('button', { name: 'Usar original' }), 'Usar original (recorte, hoje)', 700);
    await clicar(A.page, A.page.getByRole('button', { name: /Salvar Alterações/ }), 'Salvar (vídeo, hoje)', 1500);
    const N = await abrirNovo({}, 'videos', 'Clipe Teste');
    if (await clicar(N.page, N.page.getByRole('button', { name: 'Editar título' }), 'Editar título (vídeo)')) {
      await preencher(N.page, N.page.getByLabel('Título do lançamento', { exact: true }), V.titulo, 'título do vídeo (novo)');
      await clicar(N.page, folha(N.page, 'titulo').getByRole('button', { name: 'Pronto' }), 'Pronto (título do vídeo)');
    }
    if (await clicar(N.page, N.page.getByRole('button', { name: 'Editar descrição' }), 'Editar descrição (novo)')) {
      await preencher(N.page, N.page.getByLabel('Descrição do lançamento', { exact: true }), V.desc, 'descrição (novo)');
      await clicar(N.page, folha(N.page, 'descricao').getByRole('button', { name: 'Pronto' }), 'Pronto (descrição)');
    }
    // Voltar com o recorte aberto fecha só o recorte (o editor continua) e cancela o recorte pendente.
    await N.page.locator('[data-campo="capa"]').setInputFiles(ARQ('thumb.png', 'image/png'));
    if (confere(await visivel(N.page.getByRole('button', { name: 'Usar original' }), 3000), 'vídeo: o recorte não abriu')) {
      const antes = caminho(N.page);
      await voltar(N.page);
      confere(!(await visivel(N.page.getByRole('button', { name: 'Usar original' }), 600)), 'vídeo: voltar não fechou o recorte');
      confere(await visivel(N.page.locator('[data-tela="editor-lancamento"]'), 1000) && caminho(N.page) === antes, `vídeo: voltar com o recorte aberto fechou o editor (${caminho(N.page)})`);
    }
    // O recorte cancelado não deixa promessa presa: escolher de novo abre o recorte outra vez.
    await N.page.locator('[data-campo="capa"]').setInputFiles(ARQ('thumb.png', 'image/png'));
    confere(await visivel(N.page.getByRole('button', { name: 'Usar original' }), 3000), 'vídeo: depois de cancelar, o recorte não abriu de novo');
    await clicar(N.page, N.page.getByRole('button', { name: 'Usar original' }), 'Usar original (recorte, novo)', 700);
    await fotografar(N.page, 'editor-video-390');
    await clicar(N.page, N.page.getByRole('button', { name: /Salvar alterações/ }), 'Salvar (vídeo, novo)', 1500);
    const put = (l) => l.filter((c) => c.rota === 'PUT /api/editar');
    if (confere(put(A.capt).length === 1 && put(N.capt).length === 1, `vídeo: esperava 1 PUT em cada (hoje ${put(A.capt).length}, novo ${put(N.capt).length})`) && igual(A.capt, N.capt, 'vídeo (título, descrição, thumb)')) {
      const c = put(N.capt)[0].corpo;
      confere(c.tipo === 'videos' && c.descricao === V.desc && !('letra' in c) && !('encarte' in c) && !!c.capaBase64, `vídeo: corpo fora do esperado ${JSON.stringify(c).slice(0, 200)}`);
      confere(!N.capt.some((g) => g.rota === 'POST extra'), 'vídeo: gravou material extra (vídeo não tem)');
      inv('ED-4');
    }
    // No vídeo não há Letra, Sincronizar nem Material extra, e a mídia a trocar é só a thumb.
    const N2 = await abrirNovo({}, 'videos', 'Clipe Teste');
    confere((await ed(N2.page).getByRole('button', { name: /Letra|Sincronizar|Material extra|Trocar mídia/ }).count()) === 0 && await texto(N2.page, 'Trocar thumb', 1500), 'vídeo: mostrou Letra/Sincronizar/Material extra/Trocar mídia, ou sem "Trocar thumb"');
    await A.ctx.close(); await N.ctx.close(); await N2.ctx.close();

    // Caso Obsession: trocar o arquivo e a música do clipe já publicado. Música "Material antigo" (pendente) aparece na lista.
    const trocas = []; const catalogo = [];
    const T = await abrirNovo({ dados: {
      '/api/empire-play/musicas': (req) => { catalogo.push(new URL(req.url()).search); return { success: true, data: [{ id: 'm1', title: 'Vidro Quebrado', artist: 'Artista Teste' }, { id: 'p1', title: 'Obsession', artist: 'Artista Teste', pendente: true }] }; },
      '/api/editar/video': (req) => { trocas.push(req.postDataJSON()); return { success: true }; },
    } }, 'videos', 'Clipe Teste');
    await clicar(T.page, T.page.getByRole('button', { name: 'Trocar vídeo' }), 'Trocar vídeo');
    const fv = folha(T.page, 'trocar-video');
    await fv.locator('[data-campo="video"]').setInputFiles(ARQ('clipe.avi', 'video/avi', Buffer.from('RIFF1234AVI ')));
    confere(await visivel(fv.getByText(/Converta para MP4/), 3000), 'vídeo: AVI não foi recusado no editor');
    await preencher(T.page, fv.locator('input[type="text"]'), 'https://youtu.be/novo', 'link do vídeo novo');
    await voltar(T.page);
    confere(!(await visivel(fv, 600)) && await editorAberto(T.page), 'vídeo: voltar devia fechar só a folha Trocar vídeo');
    await clicar(T.page, T.page.getByRole('button', { name: 'Editar música vinculada' }), 'Editar música vinculada');
    await clicar(T.page, folha(T.page, 'musica-vinculada').locator('[data-musica="p1"]'), 'música pendente (Obsession)');
    confere(catalogo.length > 0 && catalogo.every((c) => c.includes('pendentes=1')), `vídeo: a lista de músicas veio sem as pendentes (${catalogo})`);
    await clicar(T.page, folha(T.page, 'musica-vinculada').getByRole('button', { name: 'Pronto' }), 'Pronto (música)');
    confere(await texto(T.page, 'Artista Teste - Obsession', 1500), 'vídeo: a música escolhida não apareceu na linha');
    await clicar(T.page, T.page.getByRole('button', { name: /Salvar alterações/ }), 'Salvar (troca do vídeo)', 1500);
    confere(JSON.stringify(trocas) === JSON.stringify([{ rowIndex: 2, topicId: 'video_1', videoUrl: 'https://youtu.be/novo', musicasVinculadas: ['Artista Teste - Obsession'] }]), `vídeo: troca errada ${JSON.stringify(trocas)}`);
    confere(put(T.capt).length === 1, 'vídeo: depois da troca devia gravar o resto da edição uma vez');
    await T.ctx.close();
  }

  // ================================================================ álbum: tracklist, publicar, adicionar faixa, encarte, letra da faixa
  if (quer('album')) {
    // Todas as ações, na mesma ordem, em cada um dos dois editores.
    const NOVA = { titulo: 'Faixa Nova', letra: 'letra da nova' };
    const A = await abrirAntigo({}, 'Álbuns', 'Prisma');
    const pa = A.page;
    if (await visivel(pa.getByText('Faixas do Álbum'), 6000)) {
      // 1. ▼ na 1ª faixa
      await pa.locator('button[title="Mover pra baixo"]').first().click(); await pa.waitForTimeout(700);
      // 2. posição digitada: 3ª faixa (agora "Faixa Pendente") vai para a 1
      const posA = pa.locator('input[title="Editar posição na tracklist"]').nth(2);
      await posA.fill('1'); await posA.press('Enter'); await pa.waitForTimeout(800);
      // 3. letra da faixa 2 (Faixa Dois: sem letra)
      await pa.locator('button[title="Inserir letra"]').nth(1).click(); await pa.waitForTimeout(300); // a 2ª sem letra = Faixa Dois (a 1ª é a pendente)
      await pa.locator('textarea[placeholder="Cole ou digite a letra completa..."]').fill('Letra da faixa dois');
      await pa.getByRole('button', { name: /Salvar Letra/ }).click(); await pa.waitForTimeout(700);
      // 4. adicionar faixa inédita com áudio por arquivo
      await pa.getByRole('button', { name: 'Adicionar Faixa' }).first().click(); await pa.waitForTimeout(300);
      await pa.getByPlaceholder('Título da faixa').fill(NOVA.titulo);
      await pa.locator('#nova-faixa-audio-input').setInputFiles(AUDIO);
      await pa.getByPlaceholder('Letra da faixa (opcional)').fill(NOVA.letra);
      await pa.getByRole('button', { name: 'Adicionar Faixa' }).last().click(); await pa.waitForTimeout(1200);
      // 5. adicionar faixa já publicada (sem álbum)
      await pa.getByRole('button', { name: 'Adicionar Faixa' }).first().click(); await pa.waitForTimeout(300);
      await pa.getByRole('button', { name: 'Música Não Existente' }).click(); await pa.waitForTimeout(200);
      await pa.getByPlaceholder('Busque uma faixa já publicada, sem álbum...').fill('solto'); await pa.waitForTimeout(300);
      await pa.getByRole('button', { name: 'Artista Teste - Single Solto' }).click(); await pa.waitForTimeout(200);
      await pa.getByRole('button', { name: 'Adicionar Faixa' }).last().click(); await pa.waitForTimeout(1200);
      // 6. publicar a faixa pendente como LEAD SINGLE com foco Brasil
      const selFoco = pa.locator('select[aria-label="Foco do lançamento"]').first();
      if (await visivel(selFoco, 3000)) await selFoco.selectOption('Brasil');
      await pa.getByRole('button', { name: /^Publicar$/ }).first().click(); await pa.waitForTimeout(1500);
      // 7. encarte: mover a 2ª para trás, remover a 3ª, juntar 2 imagens novas
      await pa.locator('button[title="Mover pra trás"]').nth(1).click(); await pa.waitForTimeout(200);
      await pa.locator('button[title="Remover essa imagem do encarte"]').nth(2).click(); await pa.waitForTimeout(200);
      await pa.locator('input[type="file"][multiple]').setInputFiles([ARQ('enc1.png', 'image/png'), ARQ('enc2.png', 'image/png')]);
      // 8. título
      await pa.locator('form input[type="text"]').first().fill('Prisma (Deluxe)');
      await clicar(pa, pa.getByRole('button', { name: /Salvar Alterações/ }), 'Salvar (álbum, hoje)', 2000);
    } else falhou('álbum: o editor de hoje não mostrou "Faixas do Álbum"');

    const N = await abrirNovo({}, 'albuns', 'Prisma');
    const pn = N.page;
    await fotografar(pn, 'editor-album-390');
    if (await visivel(ed(pn).getByRole('heading', { name: 'Tracklist' }), 6000) && await visivel(pn.getByText('Faixa Um', { exact: true }), 4000)) {
      await clicar(pn, pn.getByRole('button', { name: 'Descer Faixa Um' }), '▼ Faixa Um', 800);
      const posN = pn.getByLabel('Posição de Faixa Pendente na tracklist');
      await posN.fill('1'); await posN.press('Enter'); await pn.waitForTimeout(900);
      await clicar(pn, pn.getByRole('button', { name: 'Inserir letra de Faixa Dois' }), 'Inserir letra de Faixa Dois');
      await preencher(pn, pn.getByLabel('Texto da letra da faixa', { exact: true }), 'Letra da faixa dois', 'letra da faixa 2');
      await clicar(pn, folha(pn, 'letra-faixa').getByRole('button', { name: 'Salvar letra' }), 'Salvar letra (faixa)', 900);
      // adicionar faixa inédita
      await clicar(pn, ed(pn).getByRole('button', { name: 'Adicionar faixa' }), 'Adicionar faixa');
      await preencher(pn, pn.getByLabel('Título da faixa', { exact: true }), NOVA.titulo, 'título da faixa nova');
      await pn.locator('[data-campo="audio-faixa"]').setInputFiles(AUDIO);
      await preencher(pn, pn.getByLabel('Letra da faixa nova'), NOVA.letra, 'letra da faixa nova');
      await fotografar(pn, 'editor-adicionar-faixa-390');
      await clicar(pn, folha(pn, 'adicionar-faixa').getByRole('button', { name: 'Adicionar faixa' }), 'Adicionar faixa (confirmar)', 1500);
      // adicionar faixa já publicada
      await clicar(pn, ed(pn).getByRole('button', { name: 'Adicionar faixa' }), 'Adicionar faixa (existente)');
      await clicar(pn, pn.getByRole('button', { name: 'Música existente' }), 'Música existente');
      await preencher(pn, pn.getByLabel('Buscar faixa publicada'), 'solto', 'busca da faixa publicada');
      await clicar(pn, pn.getByRole('button', { name: 'Artista Teste - Single Solto' }), 'escolher Single Solto');
      await clicar(pn, folha(pn, 'adicionar-faixa').getByRole('button', { name: 'Adicionar faixa' }), 'Adicionar faixa existente (confirmar)', 1500);
      // publicar a pendente
      if (await clicar(pn, pn.getByRole('button', { name: 'Publicar Faixa Pendente' }), 'Publicar Faixa Pendente (tracklist)', 700)) {
        await fotografar(pn, 'editor-publicar-390');
        await pn.locator('[data-folha="publicar-faixa"] select').nth(1).selectOption('Brasil');
        if (!(await confirmarDeslize(pn, undefined, 1500))) falhou('não achei o deslize para publicar na folha');
      }
      // encarte
      await clicar(pn, pn.getByRole('button', { name: 'Mover imagem 2 para trás' }), 'Mover imagem 2 para trás', 200);
      await clicar(pn, pn.getByRole('button', { name: 'Remover imagem 3 do encarte' }), 'Remover imagem 3', 200);
      await pn.locator('[data-campo="encarte"]').setInputFiles([ARQ('enc1.png', 'image/png'), ARQ('enc2.png', 'image/png')]);
      if (await clicar(pn, pn.getByRole('button', { name: 'Editar título' }), 'Editar título (álbum)')) {
        await preencher(pn, pn.getByLabel('Título do lançamento', { exact: true }), 'Prisma (Deluxe)', 'título do álbum (novo)');
        await clicar(pn, folha(pn, 'titulo').getByRole('button', { name: 'Pronto' }), 'Pronto (título do álbum)');
      }
      await clicar(pn, pn.getByRole('button', { name: /Salvar alterações/ }), 'Salvar (álbum, novo)', 2000);
    } else falhou('álbum: o editor novo não mostrou a Tracklist');

    const tipos = (l) => l.map((c) => c.rota);
    confere(JSON.stringify(tipos(A.capt)) === JSON.stringify(tipos(N.capt)), `álbum: sequência de gravações diferente\n  hoje: ${tipos(A.capt)}\n  novo: ${tipos(N.capt)}`);
    if (igual(A.capt, N.capt, 'álbum (tracklist, letra da faixa, adicionar faixa, publicar, encarte)')) {
      const rotas = tipos(N.capt);
      confere(rotas.filter((r) => r === 'POST reordenar').length === 2 && rotas.includes('POST faixa-letra') && rotas.filter((r) => r === 'POST substituir').length === 2 && rotas.includes('POST publicar') && rotas.includes('POST foco') && rotas.filter((r) => r === 'POST upload').length === 3 && rotas.includes('PUT /api/editar') && rotas.includes('POST extra'), `álbum: faltou gravação esperada: ${rotas}`);
      const reord = N.capt.filter((c) => c.rota === 'POST reordenar');
      confere(reord[0].corpo.topicId === 'abc' && reord[0].corpo.ordens.map((o) => o.musicaRowIndex).join() === '11,10,12' && reord[1].corpo.ordens.map((o) => o.musicaRowIndex).join() === '12,11,10', `álbum: ordens fora do esperado ${JSON.stringify(reord.map((r) => r.corpo.ordens.map((o) => o.musicaRowIndex)))}`);
      const sub = N.capt.filter((c) => c.rota === 'POST substituir');
      confere(sub[0].corpo.novasFaixas[0].tipoSingle === 'TRACKLIST ALBUM' && sub[0].corpo.novasFaixas[0].tipoMusica === 'SOLO' && sub[0].corpo.novasFaixas[0].inedita === true && sub[1].corpo.novasFaixas[0].inedita === false && sub[1].corpo.novasFaixas[0].titulo === 'Artista Teste - Single Solto', `álbum: corpo do substituir fora do esperado ${JSON.stringify(sub.map((s) => s.corpo.novasFaixas[0]))}`);
      const put = N.capt.find((c) => c.rota === 'PUT /api/editar').corpo;
      confere(put.tipo === 'albuns' && put.encarte.length === 4 && put.encarte[0] === ENCARTE[1] && put.encarte[1] === ENCARTE[0] && put.encarte[2].startsWith('https://drive.exemplo.com/') && put.encarte[3].startsWith('https://drive.exemplo.com/') && !('letra' in put), `álbum: encarte do PUT fora do esperado ${JSON.stringify(put.encarte)}`);
      confere(N.capt.find((c) => c.rota === 'POST foco')?.corpo.pais === 'Brasil', 'álbum: o foco da faixa publicada não foi gravado');
      inv('ED-10', 'ED-11', 'ED-12', 'ED-13', 'ED-14');
    }
    semEscritaDeColuna(N.capt, 'álbum');
    await A.ctx.close(); await N.ctx.close();

    // ▲▼: nas pontas ficam desligados, e Disco N só quando há mais de um disco (aqui há um só)
    const T = await abrirNovo({}, 'albuns', 'Prisma');
    await visivel(T.page.getByText('Faixa Um', { exact: true }), 5000);
    confere(await T.page.getByRole('button', { name: 'Subir Faixa Um' }).isDisabled() && await T.page.getByRole('button', { name: 'Descer Faixa Pendente' }).isDisabled(), 'tracklist: ▲ da 1ª ou ▼ da última não ficou desligado');
    confere(!(await visivel(T.page.getByText(/^Disco \d$/), 400)), 'tracklist: mostrou "Disco N" com um disco só');
    confere(await texto(T.page, 'Pendente · sem tópico', 1000) && await texto(T.page, 'Publicada', 1000), 'tracklist: sem os selos "Pendente · sem tópico" e "Publicada"');
    // faixa pendente com o mesmo tipo/foco de hoje: TRACKLIST ALBUM não exige foco (a folha de Meus lançamentos já faz o mesmo)
    await T.ctx.close();
    // Erro ao gravar a ordem: aviso em cima da lista e a lista volta ao que vale no servidor
    const E = await abrirNovo({ opcoes: { falharOrdem: true } }, 'albuns', 'Prisma');
    await visivel(E.page.getByText('Faixa Um', { exact: true }), 5000);
    await clicar(E.page, E.page.getByRole('button', { name: 'Descer Faixa Um' }), '▼ com falha', 1200);
    confere(await texto(E.page, 'Erro simulado na ordem.', 2000), 'tracklist: sem o erro da ordem');
    const nomes = await E.page.locator('[data-faixa] b').allInnerTexts();
    confere(nomes.join() === 'Faixa Um,Faixa Dois,Faixa Pendente', `tracklist: depois do erro a lista não voltou ao servidor (${nomes})`);
    await E.ctx.close();
  }

  // ================================================================ foco da música (ED-8) e material extra
  if (quer('foco')) {
    // sem foco: escolher e salvar (mesmo corpo de hoje)
    const A = await abrirAntigo();
    if (await visivel(A.page.locator('select[aria-label="Foco do lançamento"]'), 4000)) {
      await A.page.locator('select[aria-label="Foco do lançamento"]').selectOption('Estados Unidos');
      await clicar(A.page, A.page.getByRole('button', { name: /Salvar foco/ }), 'Salvar foco (hoje)', 700);
    } else falhou('foco: o editor de hoje não mostrou o foco');
    const N = await abrirNovo();
    if (await clicar(N.page, N.page.getByRole('button', { name: 'Editar foco do lançamento' }), 'Editar foco (novo)')) {
      await N.page.locator('[data-folha="foco"] select').selectOption('Estados Unidos');
      await clicar(N.page, folha(N.page, 'foco').getByRole('button', { name: /Salvar foco/ }), 'Salvar foco (novo)', 700);
      confere(await texto(N.page, 'Foco salvo.', 1500), 'foco: sem "Foco salvo."');
    }
    if (confere(A.capt.length === 1 && N.capt.length === 1, `foco: esperava 1 gravação em cada (hoje ${A.capt.length}, novo ${N.capt.length})`) && igual(A.capt, N.capt, 'foco') && confere(N.capt[0].corpo.codigo === 'EMP001' && N.capt[0].corpo.pais === 'Estados Unidos', 'foco: corpo fora do esperado')) inv('ED-8');
    await A.ctx.close(); await N.ctx.close();
    // jogador comum com foco já definido: só leitura e "Para alterar, fale com a administração."
    const T = await abrirNovo({ opcoes: { focoAtual: 'Brasil', travado: true } });
    await clicar(T.page, T.page.getByRole('button', { name: 'Editar foco do lançamento' }), 'Editar foco (travado)');
    confere(await texto(T.page, 'Para alterar, fale com a administração.', 2500) && (await T.page.locator('[data-folha="foco"] select').count()) === 0, 'foco: com foco definido o jogador comum deveria ver só leitura');
    await T.ctx.close();
    // admin troca sempre
    const Ad = await abrirNovo({ opcoes: { focoAtual: 'Brasil', travado: true } }, 'musicas', 'Vidro Quebrado', 'admin');
    await clicar(Ad.page, Ad.page.getByRole('button', { name: 'Editar foco do lançamento' }), 'Editar foco (admin)');
    confere(await visivel(Ad.page.locator('[data-folha="foco"] select'), 2500), 'foco: o admin deveria poder trocar o foco');
    await Ad.ctx.close();
  }

  // ================================================================ abrir direto no item, voltar, ⋯ da página do tópico, jogador
  if (quer('abrir')) {
    // Meus lançamentos › Editar: o editor novo abre DIRETO no item (nada de lista do EditModal nem 2º toque).
    const r = await abrirNovo();
    const { page } = r;
    confere(caminho(page) === '/meus-lancamentos' && await texto(page, 'Editar · Vidro Quebrado', 1500), 'abrir: o editor não abriu direto em "Editar · Vidro Quebrado"');
    confere(!(await visivel(page.getByText('Selecione o artista e a categoria para alterar mídias existentes.'), 400)) && !(await visivel(page.getByText(/Lançamentos Encontrados \(\d+\):/), 300)), 'abrir: apareceu o EditModal de hoje (pediria o 2º toque no lápis)');
    // Os campos do protótipo: título, data, foco; capa; Letra/Sincronizar/Material extra; Salvar
    confere(await texto(page, 'Data de lançamento', 1000) && await texto(page, '28/11/2026', 1000) && await texto(page, 'Foco do lançamento', 1000), 'abrir: sem Título · Data de lançamento · Foco do lançamento');
    confere(await texto(page, 'Trocar capa', 1000) && await visivel(page.getByRole('button', { name: /Trocar mídia/ }), 1000) && await visivel(page.getByRole('button', { name: /Salvar alterações/ }), 1000), 'abrir: sem Trocar capa/Trocar mídia/Salvar alterações');
    // Pedidos ao abrir: só as leituras que o EditModal já fazia (foco e material extra); nada que repita sozinho.
    const lei = r.pedidos.filter((p) => p.startsWith('GET ') && /\/api\/(musica-foco|gestao\/extra)/.test(p));
    confere(lei.length >= 2, `abrir: leituras do foco e do material extra não aconteceram (${lei})`);
    const n0 = r.pedidos.length; await page.waitForTimeout(5000);
    const novos = r.pedidos.slice(n0).filter((p) => !/\/api\/(beta\/estado|auth\/heartbeat|notificacoes)/.test(p));
    confere(novos.length === 0, `abrir: ${novos.length} pedido(s) sozinho(s) com o editor aberto: ${novos.slice(0, 3)}`);
    // Voltar fecha só o editor; ED-1 "Voltar para lista" também
    await voltar(page);
    confere(caminho(page) === '/meus-lancamentos' && !(await ed(page).count()) && await visivel(page.getByRole('button', { name: 'Editar Vidro Quebrado' }), 2000), `abrir: voltar não fechou só o editor (${caminho(page)})`);
    await clicar(page, page.getByRole('button', { name: 'Editar Vidro Quebrado' }), 'Editar de novo', 900);
    await clicar(page, page.getByRole('button', { name: 'Voltar para lista' }), 'Voltar para lista', 900);
    if (confere(!(await ed(page).count()) && caminho(page) === '/meus-lancamentos', 'abrir: "Voltar para lista" não fechou o editor')) inv('ED-1');
    // Um folha por cima do editor: voltar fecha só a folha
    await clicar(page, page.getByRole('button', { name: 'Editar Vidro Quebrado' }), 'Editar (folha)', 900);
    await clicar(page, page.getByRole('button', { name: 'Editar título' }), 'Editar título (folha)');
    await voltar(page);
    confere(await editorAberto(page) && await sumiu(folha(page, 'titulo')), `abrir: voltar com a folha aberta não fechou só a folha (editor ${await ed(page).count()}, folha ${await folha(page, 'titulo').count()}, ${caminho(page)})`);
    // Cancelar fecha sem gravar
    await clicar(page, page.getByRole('button', { name: 'Cancelar' }), 'Cancelar', 900);
    confere(!(await ed(page).count()) && r.capt.length === 0, `abrir: Cancelar gravou algo ou não fechou (${r.capt.map((c) => c.rota)})`);
    await r.ctx.close();

    // ⋯ Editar lançamento da página do tópico (admin): abre o editor direto, no item certo
    for (const [aba, tipo, esperado] of [['musicas', 'musicas', 'Vidro Quebrado'], ['albuns', 'albuns', 'Prisma'], ['videos', 'videos', 'Clipe Teste']]) {
      const t = await abrir(`/empire-play/forum?tab=${aba}&id=abc`, { perfil: 'admin' });
      if (await clicar(t.page, t.page.getByRole('button', { name: 'Mais opções' }), `⋯ (${aba})`)) {
        if (await clicar(t.page, t.page.getByRole('dialog').getByRole('button', { name: 'Editar lançamento' }), `⋯ › Editar lançamento (${aba})`, 1200)) {
          confere(await editorAberto(t.page) && await texto(t.page, `Editar · ${esperado}`, 2500), `⋯ ${aba}: o editor não abriu direto em "${esperado}" (${caminho(t.page)})`);
          confere(t.pedidos.some((p) => p.startsWith('GET /api/editar?') && p.includes(`tipo=${tipo}`)), `⋯ ${aba}: não pediu /api/editar do tipo certo`);
          confere(!(await visivel(t.page.getByText('Selecione o artista e a categoria para alterar mídias existentes.'), 300)) && caminho(t.page).startsWith('/empire-play/forum'), `⋯ ${aba}: abriu o EditModal de hoje ou saiu da página (${caminho(t.page)})`);
          if (aba === 'musicas') await fotografar(t.page, 'editor-pelo-topico-390');
          await voltar(t.page);
          confere(!(await ed(t.page).count()) && await visivel(t.page.locator('[data-tela="lancamento"]'), 2500), `⋯ ${aba}: voltar não fechou só o editor`);
        }
      }
      await t.ctx.close();
    }
    // Item que a planilha de edição não acha: cai em Meus lançamentos (nada de tela morta)
    const sumido = await abrir('/empire-play/forum?tab=musicas&id=abc', { perfil: 'admin', dados: { '/api/editar': { success: true, data: [] } } });
    if (await clicar(sumido.page, sumido.page.getByRole('button', { name: 'Mais opções' }), '⋯ (sem item)')) {
      await clicar(sumido.page, sumido.page.getByRole('dialog').getByRole('button', { name: 'Editar lançamento' }), '⋯ › Editar (sem item)', 1800);
      confere(caminho(sumido.page) === '/meus-lancamentos' && await texto(sumido.page, /Não achei este lançamento/, 2000), `⋯ sem item: foi para ${caminho(sumido.page)}`);
    }
    await sumido.ctx.close();
    // Jogador comum que não é dono: nem vê "Editar lançamento" (a ação é só do dono e do admin)
    const jc = await abrir('/empire-play/forum?tab=musicas&id=abc', { perfil: 'jogador' });
    if (await clicar(jc.page, jc.page.getByRole('button', { name: 'Mais opções' }), '⋯ (jogador)')) {
      confere(await visivel(jc.page.getByRole('dialog').getByRole('button', { name: 'Compartilhar' }), 2000) && (await jc.page.getByRole('dialog').getByRole('button', { name: 'Editar lançamento' }).count()) === 0, 'jogador: o ⋯ de quem não é dono mostrou "Editar lançamento"');
    }
    confere(!jc.capt.length, 'jogador: gravou algo só de abrir o ⋯');
    await jc.ctx.close();
  }

  // ================================================================ mensagens e erros (ED-15)
  if (quer('erros')) {
    const r = await abrirNovo({ opcoes: { falharPut: true } });
    const { page } = r;
    // Título vazio: recusa e não chama a rota
    await clicar(page, page.getByRole('button', { name: 'Editar título' }), 'Editar título (vazio)');
    await page.getByLabel('Título do lançamento', { exact: true }).fill('');
    confere(await texto(page, 'O título é obrigatório.', 1500) && await folha(page, 'titulo').getByRole('button', { name: 'Pronto' }).isDisabled(), 'erros: título vazio sem o aviso ou deixou prosseguir');
    await page.getByLabel('Título do lançamento', { exact: true }).fill('Vidro Quebrado');
    await clicar(page, folha(page, 'titulo').getByRole('button', { name: 'Pronto' }), 'Pronto (título)');
    // A rota recusa: mostra a mensagem e o editor continua aberto (nada se perde)
    await clicar(page, page.getByRole('button', { name: /Salvar alterações/ }), 'Salvar (rota recusa)', 900);
    if (confere(await texto(page, 'Erro simulado ao salvar.', 2500) && await editorAberto(page), 'erros: sem a mensagem de erro da rota ou o editor fechou')) {
      const emSalvando = await page.getByRole('button', { name: /Salvar alterações/ }).isEnabled();
      confere(emSalvando, 'erros: o botão ficou preso em "Salvando..." depois do erro');
      inv('ED-15');
    }
    await fotografar(page, 'editor-erro-390');
    await r.ctx.close();
    // Rede lenta: "Salvando..." aparece e o botão fica desligado (não envia duas vezes)
    const lenta = await abrirNovo({ dados: {} });
    await lenta.page.route('**/api/editar', async (rt) => { if (rt.request().method() === 'PUT') await new Promise((ok) => setTimeout(ok, 1500)); await rt.fallback(); });
    await lenta.page.getByRole('button', { name: /Salvar alterações/ }).click(); await lenta.page.waitForTimeout(500);
    confere(await texto(lenta.page, 'Salvando...', 1000) && await lenta.page.getByRole('button', { name: /Salvando/ }).isDisabled(), 'erros: sem "Salvando..." desligado durante o envio');
    await lenta.page.waitForTimeout(2500);
    confere(lenta.capt.filter((c) => c.rota === 'PUT /api/editar').length === 1, 'erros: enviou mais de uma vez');
    await lenta.ctx.close();
  }

  // ================================================================ larguras, alvos de toque, texto cortado
  if (quer('larguras')) {
    for (const largura of [320, 390, 1300]) {
      for (const [cat, titulo] of [['musicas', 'Vidro Quebrado'], ['albuns', 'Prisma'], ['videos', 'Clipe Teste']]) {
        const r = await abrirNovo({ largura }, cat, titulo);
        const { page } = r;
        await page.waitForTimeout(600);
        const info = await page.evaluate(() => {
          const raiz = document.querySelector('[data-tela="editor-lancamento"]');
          const lat = document.documentElement.scrollWidth > window.innerWidth + 1 || [...raiz.querySelectorAll('*')].some((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'visible' && e.getBoundingClientRect().right > window.innerWidth + 1);
          const cortado = [...raiz.querySelectorAll('button, a, label')].filter((e) => { const c = getComputedStyle(e); const s = e.querySelector('.truncate'); return (c.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth) || (s && s.scrollWidth > s.clientWidth + 1); }).map((e) => e.textContent.trim());
          const pequenos = [...raiz.querySelectorAll('button, a, input:not(.sr-only):not([type="file"]), select, textarea, label')].filter((e) => !e.closest('.sr-only')).map((e) => ({ e, b: e.getBoundingClientRect() })).filter(({ b }) => b.width > 0 && b.height > 0 && b.height < 43.5).map(({ e, b }) => `${e.tagName.toLowerCase()}[${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 28)}] ${Math.round(b.width)}x${Math.round(b.height)}`);
          return { lat, cortado, pequenos };
        });
        confere(!info.lat, `${cat} ${largura}: rolagem lateral`);
        confere(info.cortado.length === 0, `${cat} ${largura}: texto cortado com "…": ${info.cortado}`);
        confere(info.pequenos.length === 0, `${cat} ${largura}: alvo menor que 44 px: ${info.pequenos}`);
        confere(r.erros.length === 0, `${cat} ${largura}: erros ${JSON.stringify(r.erros).slice(0, 200)}`);
        if (largura === 320 && cat === 'albuns') await fotografar(page, 'editor-album-320');
        await r.ctx.close();
      }
    }
    // Tablet e computador: lateral visível, conteúdo ≤ 1104 px centralizado, texto longe da borda (layout-largo.mjs)
    for (const largura of LARGURAS_LARGAS) {
      for (const [cat, titulo, foto] of [['musicas', 'Vidro Quebrado', 'editor-musica'], ['albuns', 'Prisma']]) {
        const r = await abrirNovo({ largura, altura: 900 }, cat, titulo);
        await r.page.waitForTimeout(600);
        const ps = await conferirLayoutLargo(r.page, { tela: '[data-tela="editor-lancamento"]' });
        ps.forEach((p) => falhou(`layout editor ${cat} ${largura}: ${p}`));
        if (foto) await fotografar(r.page, `${foto}-${largura}`);
        await r.ctx.close();
      }
    }
    // Folhas abertas (título, letra, extra, adicionar faixa) também em 390 e 320
    for (const largura of [320, 390]) {
      const r = await abrirNovo({ largura }, 'albuns', 'Prisma');
      await visivel(r.page.getByText('Faixa Um', { exact: true }), 5000);
      for (const [nome, abrirFolha] of [['titulo', () => r.page.getByRole('button', { name: 'Editar título' })], ['adicionar-faixa', () => ed(r.page).getByRole('button', { name: 'Adicionar faixa' })], ['extra', () => ed(r.page).getByRole('button', { name: /Material extra/ })]]) {
        await clicar(r.page, abrirFolha(), `abrir a folha ${nome}`, 700);
        const pequenos = await r.page.evaluate((n) => [...document.querySelectorAll(`[data-folha="${n}"] button, [data-folha="${n}"] input:not([type="file"]), [data-folha="${n}"] select, [data-folha="${n}"] label`)].filter((e) => !e.closest('.sr-only')).map((e) => ({ e, b: e.getBoundingClientRect() })).filter(({ b }) => b.width > 0 && b.height > 0 && b.height < 43.5).map(({ e, b }) => `${e.tagName.toLowerCase()}[${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 24)}] ${Math.round(b.height)}`), nome);
        confere(pequenos.length === 0, `folha ${nome} ${largura}: alvo menor que 44 px: ${pequenos}`);
        if (largura === 390) await fotografar(r.page, `editor-folha-${nome}-390`);
        await voltar(r.page);
        await r.page.waitForTimeout(500);
      }
      await r.ctx.close();
    }
  }
} finally {
  await browser.close();
}
console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\nEditor de lançamento 2+3: tudo conferido');
process.exit(falhas.length ? 1 : 0);
