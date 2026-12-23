// Cenas do Beta compartilhadas pelas auditorias de navegador (tv-beta-auditoria.mjs, contraste-nao-texto.mjs).
// Extraído de tv-beta-auditoria.mjs: uma lista só de cenas, para as duas auditorias medirem as MESMAS telas.
import { DADOS_MEDIR } from './medir-pedidos.mjs';
import { dadosDaTela, PENDENTES_ALBUM } from './dados-editor-2-3.mjs';
import { DADOS_SOCIAL } from './dados-social-4.mjs';
import { DADOS_SOCIAL_4B } from './dados-social-4b.mjs';
import { DADOS_SOCIAL_NPC, NPC_NOME } from './dados-social-npc.mjs';
import { DADOS_SOCIAL_EXPLORAR } from './dados-social-explorar.mjs';
import { DADOS as DADOS_IMPRENSA } from './dados-imprensa-4.mjs';

// ---- Telas novas da fase 2+3 (Charts, Catálogo, Fórum e as folhas Compartilhar e Filtros).
// Mesmos limites e a MESMA lista de exceções (nenhuma exceção nova para estas telas).
const ABAS_CHARTS = ['live', 'hot100', 'paradas', 'spotify', 'apple', 'youtube', 'albums', 'sales'];
// ⋯ de um post do Beta → item do menu → espera a tela/folha nova E a SAÍDA do menu. A auditoria mede tela
// assentada: sem esperar o menu sair, a sonda pega a folha no meio da animação de saída (no deitado ela ainda
// aparece metade cortada e vira "alvo de 28 px" que não existe depois).
async function abrirPeloMenuDoPost(page, id, rotulo, seletorNovo) {
  const cartao = page.locator(`article[data-post-id="${id}"]`);
  await cartao.waitFor({ timeout: 8000 });
  await cartao.scrollIntoViewIfNeeded();
  await cartao.getByRole('button', { name: 'Mais opções' }).click();
  await page.getByRole('dialog', { name: 'Opções do post' }).waitFor({ timeout: 8000 });
  await page.getByRole('dialog', { name: 'Opções do post' }).getByRole('button', { name: rotulo }).click();
  await page.locator(seletorNovo).waitFor({ timeout: 8000 });
  await page.getByRole('dialog', { name: 'Opções do post' }).waitFor({ state: 'detached', timeout: 8000 });
  await page.waitForTimeout(600);
}

/**
 * Espera a entrada da folha/modal TERMINAR antes de medir. Sem isto a auditoria media a folha ainda em opacidade 0
 * (o relógio de animação do navegador sem tela atrasa ~600 ms) e dava "OK" para a tela de baixo (21/12).
 */
export async function esperarEntrada(page) {
  await page.waitForFunction(() => [...document.querySelectorAll('[data-folha], [role="dialog"]')].every((d) => {
    for (let e = d; e; e = e.parentElement) if (Number(getComputedStyle(e).opacity) < 1) return false;
    return true;
  }), null, { timeout: 10000 });
}

/** A folha de comentários do post b1 com o comentário de NPC (dados 'npc') já na tela. */
async function abrirComentariosComNpc(page) {
  await page.locator('article[data-post-id="b1"]').getByRole('button', { name: 'Comentários' }).click();
  await page.locator('[data-comentario]').filter({ hasText: NPC_NOME }).waitFor({ timeout: 8000 });
  await page.waitForTimeout(1200);
}

async function comCatalogoDoVideo(page, esperar = '[data-tela="novo-video"]') {
  await page.route('**/api/empire-play/musicas*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [
    { id: 'm1', title: 'Anti Hero', artist: 'Artista Teste' },
    { id: 'm2', title: 'Lavender Haze', artist: 'Artista Teste' },
    { id: 'm3', title: 'Karma', artist: 'Artista Teste' },
  ] }) }));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator(esperar).first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(600);
}

// Fase 8, entrega 4a: a tela "Lançar faixa de álbum". Cada passo espera o que só existe com a lista ou a folha
// montada e cheia: sem isso uma folha que não abriu "passa" sem medir nada (aprendizado 55).
const URL_FAIXA_ALBUM = '/empire-play/gestao?acao=faixa-album';
async function listaDeFaixas(page) {
  const tela = page.locator('[data-tela="faixa-album"][data-conteudo-beta]');
  await tela.locator('[data-regiao="faixas"][aria-busy="false"] [data-faixa]').nth(1).waitFor({ timeout: 20000 });
  return tela;
}
/** Passo 2 da faixa que tem tudo, com os participantes e os botões do tópico já na tela. */
async function escolherFaixaPendente(page) {
  const tela = await listaDeFaixas(page);
  await tela.locator('[data-faixa="41"]').click();
  const bloco = tela.locator('[data-bloco="faixa-selecionada"]');
  await bloco.getByLabel('Artista participante #3', { exact: true }).waitFor({ timeout: 6000 });
  await bloco.locator('img[data-previa-capa]').waitFor({ timeout: 6000 });
  await bloco.getByRole('button', { name: 'Shop', exact: true }).waitFor({ timeout: 6000 });
  return bloco;
}

export const TELAS_NOVAS = [
  ...ABAS_CHARTS.map((t) => ({ nome: `charts-${t}`, url: t === 'live' ? '/charts' : `/charts?tab=${t}` })),
  { nome: 'empire-play-inicio', url: '/empire-play' },
  { nome: 'empire-play-buscar', url: '/empire-play/buscar' },
  { nome: 'empire-play-biblioteca', url: '/empire-play/biblioteca' },
  { nome: 'genero', url: '/empire-play/genero/Pop' },
  { nome: 'forum', url: '/empire-play/forum' },
  // 14/12: a tela da PLAYLIST ao vivo (abre por cima dos Charts) nunca tinha sido cadastrada —
  // e foi onde o dono achou título branco em fundo claro. Auditoria só vê cena cadastrada.
  // 14/12 (varredura do claro pedida pelo dono): telas que o jogador do Beta vê e que a
  // auditoria NUNCA mediu. Só URL, sem interação — o barato primeiro; o que precisa de toque
  // entra depois, uma a uma, com o seu próprio abrirFolha.
  ...[
    ['inicio', '/'],
    ['perfil', '/perfil'],
    ['acervo', '/acervo'],
    ['notificacoes', '/notificacoes'],
    ['premiacoes', '/premiacoes'],
    ['ponto', '/ponto'],
    ['market', '/market'],
    ['artistas', '/artistas'],
    ['empire-play-musicas', '/empire-play/musicas'],
    ['empire-play-videos', '/empire-play/videos'],
    ['empire-play-albuns', '/empire-play/albuns'],
    // 2ª leva (14/12): o resto das telas de jogador que a catraca rota-sem-cena.test.ts
    // acusou como nunca medidas. Só URL — tela de admin e tela com parâmetro ficam de fora.
    ['albuns', '/albuns'],
    ['awards', '/awards'],
    ['tours', '/tours'],
    ['premiacoes-indicar', '/premiacoes/indicar'],
    ['premiacoes-votacao', '/premiacoes/votacao'],
    ['market-leilao', '/market/leilao'],
    ['market-regras', '/market/regras'],
    ['ponto-valores', '/ponto/valores'],
    ['ponto-distribuir', '/ponto/distribuir'],
    ['ponto-playlists', '/ponto/playlists'],
    ['empire-play-playlists', '/empire-play/playlists'],
    ['empire-play-playlists-nova', '/empire-play/playlists/nova'],
    ['empire-play-albuns-antigos', '/empire-play/albuns-antigos'],
    ['social-perfis', '/social/perfis'],
    ['tutorial', '/tutorial'],
    ['uso-do-app', '/uso-do-app'],
    ['acesso-rapido', '/acesso-rapido'],
    ['acoes-album', '/acoes/album'],
    ['acoes-cinema', '/acoes/cinema'],
    ['acoes-tour', '/acoes/tour'],
  ].map(([nome, url]) => ({ nome, url })),
  { nome: 'playlist-ao-vivo', url: '/charts', abrirFolha: async (page) => {
    await page.getByText('Atualiza a cada 30 s').first().waitFor({ timeout: 8000 });
    await page.getByRole('button', { name: /Top 100 Spotify Global/ }).first().click({ timeout: 8000 });
    await page.getByPlaceholder('Pesquisar nesta lista...').waitFor({ timeout: 8000 });
    await page.waitForTimeout(900);
  } },
  { nome: 'folha-compartilhar', url: '/charts?tab=spotify', abrirFolha: async (page) => {
    await page.locator('[data-lista-chart] > [role=button]').nth(1).getByLabel('Opções').click();
    await page.getByRole('button', { name: 'Compartilhar' }).first().click();
    await page.locator('[data-cartao-canvas]').waitFor({ timeout: 6000 });
    await page.waitForTimeout(1500);
  } },
  // Task 16: página do lançamento (link direto), o ⋯ e a janela "Avaliar & Comentar".
  ...['musicas', 'albuns', 'videos'].map((a) => ({ nome: `lancamento-${a}`, url: `/empire-play/forum?tab=${a}&id=abc`, abrirFolha: async (page) => {
    await page.locator('[data-tela="lancamento"] [data-comentario]').first().waitFor({ timeout: 8000 });
    await page.waitForTimeout(800);
  } })),
  // Letra de uma faixa aberta (álbum) e o visualizador do encarte (Task 20): mesmos limites, sem exceção.
  { nome: 'lancamento-album-letra', url: '/empire-play/forum?tab=albuns&id=abc', abrirFolha: async (page) => {
    await page.locator('[data-tela="lancamento"] [data-comentario]').first().waitFor({ timeout: 8000 });
    await page.getByRole('button', { name: /^Letra de / }).first().click();
    await page.waitForTimeout(800);
  } },
  { nome: 'lancamento-album-encarte', url: '/empire-play/forum?tab=albuns&id=abc', abrirFolha: async (page) => {
    await page.locator('[data-tela="lancamento"] [data-comentario]').first().waitFor({ timeout: 8000 });
    const mini = page.locator('[data-encarte-pagina]').first();
    await mini.scrollIntoViewIfNeeded(); await mini.click();
    await page.getByText(/Encarte · 1\//).waitFor({ timeout: 6000 });
    await page.waitForTimeout(800);
  } },
  // 15/12: as folhas Shop/Info e o modo Visual do material extra. O dono achou à mão a folha
  // INFO com o texto todo branco no fundo claro — a auditoria nunca tinha aberto esta camada,
  // e camada não é rota, então a catraca rota-sem-cena.test.ts também não acusava.
  { nome: 'lancamento-info', url: '/empire-play/forum?tab=musicas&id=abc', abrirFolha: async (page) => {
    await page.locator('[data-tela="lancamento"] [data-comentario]').first().waitFor({ timeout: 8000 });
    await page.getByRole('button', { name: 'Info' }).first().click();
    await page.getByText('Informações extras do lançamento.').waitFor({ timeout: 6000 });
    await page.waitForTimeout(800);
  } },
  { nome: 'lancamento-shop', url: '/empire-play/forum?tab=musicas&id=abc', abrirFolha: async (page) => {
    await page.locator('[data-tela="lancamento"] [data-comentario]').first().waitFor({ timeout: 8000 });
    await page.getByRole('button', { name: 'Shop' }).first().click();
    await page.getByRole('button', { name: 'Comprar' }).first().waitFor({ timeout: 6000 });
    await page.waitForTimeout(800);
  } },
  { nome: 'lancamento-visual', url: '/empire-play/forum?tab=musicas&id=abc', abrirFolha: async (page) => {
    await page.locator('[data-tela="lancamento"] [data-comentario]').first().waitFor({ timeout: 8000 });
    await page.getByRole('button', { name: 'Visual' }).first().click();
    await page.getByText('Arte do lançamento.').waitFor({ timeout: 6000 });
    await page.waitForTimeout(800);
  } },
  { nome: 'folha-menu-lancamento', url: '/empire-play/forum?tab=albuns&id=abc', abrirFolha: async (page) => {
    await page.locator('[data-tela="lancamento"] [data-comentario]').first().waitFor({ timeout: 8000 });
    await page.getByRole('button', { name: 'Mais opções' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Excluir tópico' }).waitFor({ timeout: 6000 });
    await page.waitForTimeout(1000);
  } },
  { nome: 'folha-avaliar', url: '/empire-play/forum?tab=musicas&id=abc', abrirFolha: async (page) => {
    await page.locator('[data-tela="lancamento"] [data-comentario]').first().waitFor({ timeout: 8000 });
    await page.locator('[data-inv="TP-10"]').click();
    await page.getByRole('radio', { name: 'Sem avaliação' }).waitFor({ timeout: 6000 });
    await page.waitForTimeout(1000);
  } },
  // Fase 7: a barra de envio de arquivo (porcentagem real), nos três estados, na vitrine de peças.
  { nome: 'beta-pecas-envio', url: '/beta-peca-envio', abrirFolha: async (page) => {
    await page.locator('[data-peca="envio"]').waitFor({ timeout: 8000 });
    await page.waitForTimeout(600);
  } },
  // Task 18: Meus lançamentos (lista, a aba Pre-save com a Gestão de hoje dentro, e a folha Publicar faixa).
  { nome: 'meus-lancamentos', url: '/meus-lancamentos', abrirFolha: async (page) => {
    await page.locator('[data-linha-edicao]').first().waitFor({ timeout: 8000 });
    await page.waitForTimeout(600);
  } },
  // A aba Pre-save traz a Gestão Pre save de hoje (corrigida na Task 22: alvos 44 px, contraste, sem corte com "…").
  { nome: 'meus-lancamentos-presave', url: '/meus-lancamentos', abrirFolha: async (page) => {
    await page.getByRole('group', { name: 'Categoria' }).getByRole('button', { name: 'Pre-save' }).click();
    await page.getByText('Gestão Pre save').first().waitFor({ timeout: 8000 });
    await page.waitForTimeout(1200);
  } },
  { nome: 'folha-publicar-faixa', url: '/meus-lancamentos', abrirFolha: async (page) => {
    await page.getByRole('button', { name: /^Publicar Faixa Pendente/ }).click();
    await page.locator('[data-folha="publicar-faixa"]').waitFor({ timeout: 6000 });
    await page.waitForTimeout(1000);
  } },
  // Task 19: o editor de lançamento (música, álbum, vídeo) e as folhas dele.
  ...[['musica', 'musicas', 'Vidro Quebrado'], ['album', 'albuns', 'Prisma'], ['video', 'videos', 'Clipe Teste']].map(([n, cat, titulo]) => ({ nome: `editor-${n}`, url: '/meus-lancamentos', dados: true, abrirFolha: async (page) => {
    if (cat !== 'musicas') await page.getByRole('group', { name: 'Categoria' }).getByRole('button', { name: cat === 'albuns' ? /^Álbuns$/ : /^Vídeos$/ }).click();
    await page.getByRole('button', { name: `Editar ${titulo}` }).click();
    await page.locator('[data-tela="editor-lancamento"]').waitFor({ timeout: 8000 });
    if (cat === 'albuns') await page.getByText('Faixa Um', { exact: true }).waitFor({ timeout: 8000 });
    await page.waitForTimeout(1200);
  } })),
  // Caso Obsession (21/12): trocar o arquivo e a música de um clipe publicado, com o aviso de formato à vista.
  ...['trocar-video', 'musica-vinculada'].map((f) => ({ nome: `folha-editor-${f}`, url: '/meus-lancamentos', dados: true, abrirFolha: async (page) => {
    await comCatalogoDoVideo(page, '[role="group"][aria-label="Categoria"]');
    await page.getByRole('group', { name: 'Categoria' }).getByRole('button', { name: /^Vídeos$/ }).click();
    await page.getByRole('button', { name: 'Editar Clipe Teste' }).click();
    await page.getByRole('button', { name: f === 'trocar-video' ? 'Trocar vídeo' : 'Editar música vinculada' }).click();
    const folha = page.locator(`[data-folha="${f}"]`);
    await folha.waitFor({ timeout: 6000 });
    if (f === 'trocar-video') {
      await folha.locator('[data-campo="video"]').setInputFiles({ name: 'clipe.avi', mimeType: 'video/avi', buffer: Buffer.from('RIFF1234AVI ') });
      await folha.locator('[data-erro="formato-video"]').waitFor({ timeout: 4000 });
    } else await folha.locator('[data-musica]').first().waitFor({ timeout: 6000 });
    await page.waitForTimeout(1200);
  } })),
  { nome: 'folha-editor-titulo', url: '/meus-lancamentos', dados: true, abrirFolha: async (page) => {
    await page.getByRole('button', { name: 'Editar Vidro Quebrado' }).click();
    await page.getByRole('button', { name: 'Editar título' }).click();
    await page.locator('[data-folha="titulo"]').waitFor({ timeout: 6000 });
    await page.waitForTimeout(1000);
  } },
  { nome: 'folha-editor-adicionar-faixa', url: '/meus-lancamentos', dados: true, abrirFolha: async (page) => {
    await page.getByRole('group', { name: 'Categoria' }).getByRole('button', { name: /^Álbuns$/ }).click();
    await page.getByRole('button', { name: 'Editar Prisma' }).click();
    await page.getByRole('button', { name: 'Adicionar faixa' }).click();
    await page.locator('[data-folha="adicionar-faixa"]').waitFor({ timeout: 6000 });
    await page.waitForTimeout(1000);
  } },
  // Fase 4 (Task 9-11): o Social do Beta (feed, o ⋯ do post, os comentários, o filtro de redes e o "Interagindo como"). Sem exceção nova.
  { nome: 'social', url: '/social', dados: 'social', abrirFolha: async (page) => {
    await page.locator('article[data-post-id]').first().waitFor({ timeout: 8000 });
    await page.waitForTimeout(800);
  } },
  { nome: 'social-menu-post', url: '/social', dados: 'social', abrirFolha: async (page) => {
    await page.locator('article[data-post-id]').first().getByRole('button', { name: 'Mais opções' }).click();
    await page.getByText('Opções do post').waitFor({ timeout: 6000 });
    await page.waitForTimeout(1000);
  } },
  { nome: 'social-comentarios', url: '/social', dados: 'social', abrirFolha: async (page) => {
    await page.locator('article[data-post-id]').first().getByRole('button', { name: 'Comentários' }).click();
    await page.waitForTimeout(1500);
  } },
  // Comentários de NPC (parte B): a folha com um comentário de NPC, o ⋯ dele e o mini-perfil.
  { nome: 'social-npc-comentarios', url: '/social', dados: 'npc', abrirFolha: abrirComentariosComNpc },
  { nome: 'social-npc-menu', url: '/social', dados: 'npc', abrirFolha: async (page) => {
    await abrirComentariosComNpc(page);
    await page.getByRole('button', { name: `Opções do comentário de ${NPC_NOME}` }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Denunciar' }).waitFor({ timeout: 6000 });
    await page.waitForTimeout(1000);
  } },
  { nome: 'social-npc-perfil', url: '/social', dados: 'npc', abrirFolha: async (page) => {
    await abrirComentariosComNpc(page);
    await page.getByRole('button', { name: `Ver quem é ${NPC_NOME}` }).click();
    await page.locator('[data-perfil-npc]').waitFor({ timeout: 6000 });
    await page.waitForTimeout(1000);
  } },
  // Painel de admin dos NPCs (as quatro abas, o ⋯ e a folha de edição).
  { nome: 'admin-npcs', url: '/admin/npcs', dados: 'npc', abrirFolha: async (page) => {
    await page.locator('[data-npc]').first().waitFor({ timeout: 8000 });
    await page.waitForTimeout(600);
  } },
  ...[['fila', 'Fila da IA', 'Chamadas de IA hoje'], ['denuncias', 'Denúncias', 'não gostei nada desse clipe'], ['historico', 'Histórico', 'Baixar arquivo da semana'], ['config', 'Configuração', 'Modelo do Gemini']].map(([id, aba, espera]) => ({ nome: `admin-npcs-${id}`, url: '/admin/npcs', dados: 'npc', abrirFolha: async (page) => {
    await page.getByRole('button', { name: aba, exact: true }).click();
    await page.getByText(espera).first().waitFor({ timeout: 8000 });
    await page.waitForTimeout(600);
  } })),
  { nome: 'admin-npcs-ocultar', url: '/admin/npcs', dados: 'npc', abrirFolha: async (page) => {
    await page.locator('[data-npc]').first().waitFor({ timeout: 8000 });
    await page.getByRole('button', { name: 'Denúncias', exact: true }).click();
    await page.getByRole('button', { name: `Opções da denúncia de ${NPC_NOME}` }).click();
    await page.getByRole('button', { name: 'Ocultar', exact: true }).waitFor({ timeout: 6000 });
    await page.waitForTimeout(1200); // fim da troca de cor da aba e da subida da folha
  } },
  { nome: 'admin-npcs-ativar-todos', url: '/admin/npcs', dados: 'npc', abrirFolha: async (page) => {
    await page.locator('[data-npc]').first().waitFor({ timeout: 8000 });
    await page.getByRole('button', { name: 'Ativar todos', exact: true }).click();
    await page.getByRole('dialog').waitFor({ timeout: 6000 });
    await page.waitForTimeout(1200);
  } },
  { nome: 'admin-npcs-menu', url: '/admin/npcs', dados: 'npc', abrirFolha: async (page) => {
    await page.getByRole('button', { name: `Mais opções de ${NPC_NOME}` }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Editar' }).waitFor({ timeout: 6000 });
    await page.waitForTimeout(1000);
  } },
  { nome: 'admin-npcs-editar', url: '/admin/npcs', dados: 'npc', abrirFolha: async (page) => {
    await page.getByRole('button', { name: `Mais opções de ${NPC_NOME}` }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Editar' }).click();
    await page.getByRole('dialog', { name: 'Editar NPC' }).waitFor({ timeout: 6000 });
    await page.waitForTimeout(1200);
  } },
  // Memória do NPC no fim da folha de edição (o que ele guardou de cada artista e o Apagar).
  { nome: 'admin-npcs-memoria', url: '/admin/npcs', dados: 'npc', abrirFolha: async (page) => {
    await page.getByRole('button', { name: `Mais opções de ${NPC_NOME}` }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Editar' }).click();
    const mem = page.locator('[data-memoria-npc]');
    await mem.getByText('foi pro Brasil descansar').waitFor({ timeout: 6000 });
    await mem.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1200);
  } },
  { nome: 'social-explorar', url: '/social', dados: 'explorar', abrirFolha: async (page) => {
    await page.locator('[data-explorar]').click();
    await page.locator('[role="dialog"][aria-label="Explorar"] [data-grade-explorar] [data-tile]').first().waitFor({ timeout: 6000 });
    await page.waitForTimeout(1000);
  } },
  { nome: 'social-interagir-como', url: '/social', dados: 'social', abrirFolha: async (page) => {
    await page.locator('[data-interagindo-como]').click();
    await page.waitForTimeout(1200);
  } },
  // Fase 4b: o desenho da fusão — as duas densidades do cartão, a grade alta, o perfil único, a folha de
  // curtidas reais e a tela do post. Sem exceção nova (exceção nova no Social é decisão do dono).
  { nome: 'social-cartao-alta', url: '/social', dados: 'social4b', abrirFolha: async (page) => {
    await page.locator('article[data-post-id="b1"][data-densidade="alta"]').waitFor({ timeout: 8000 });
    await page.waitForTimeout(900);
  } },
  { nome: 'social-cartao-rente', url: '/social', dados: 'social4b', abrirFolha: async (page) => {
    const c = page.locator('article[data-post-id="b3"][data-densidade="rente"]');
    await c.waitFor({ timeout: 8000 });
    await c.scrollIntoViewIfNeeded();
    await page.waitForTimeout(900);
  } },
  { nome: 'social-grade-midia', url: '/social', dados: 'social4b', abrirFolha: async (page) => {
    await page.getByRole('button', { name: 'Tá na Mídia', exact: true }).click();
    await page.locator('[data-grade-alta] [data-tile]').first().waitFor({ timeout: 8000 });
    await page.waitForTimeout(900);
  } },
  { nome: 'social-perfil-unico', url: '/social/perfil/Kai%20Moreau?rede=Instagram', dados: 'social4b', abrirFolha: async (page) => {
    await page.locator('main[data-tela="social-perfil"] [data-capa]').waitFor({ timeout: 8000 });
    await page.waitForTimeout(900);
  } },
  { nome: 'social-curtidas-reais', url: '/social', dados: 'social4b', abrirFolha: async (page) => {
    await abrirPeloMenuDoPost(page, 'b1', /Quem curtiu de verdade/, '[role="dialog"][aria-label="Quem curtiu de verdade"]');
  } },
  { nome: 'social-tela-post', url: '/social', dados: 'social4b', abrirFolha: async (page) => {
    await abrirPeloMenuDoPost(page, 'b1', /Abrir o post/, '[data-tela-post]');
  } },
  // Fase 4 (Task 16-17): a Imprensa no Beta (News, Revistas, Entrevistas, Forbes, a News e as folhas dela). Sem exceção nova.
  // Metacritic e Empirefork (conteúdo antigo reaproveitado, corrigido só no visual/toque pela R14) entram como as demais.
  ...[['news', 'News'], ['revistas', 'Revistas'], ['entrevistas', 'Entrevistas'], ['forbes', 'Forbes'], ['metacritic', 'Metacritic'], ['empirefork', 'Empirefork']].map(([id, rotulo]) => ({ nome: `imprensa-${id}`, url: `/acervo?aba=${rotulo}`, dados: 'imprensa', abrirFolha: async (page) => {
    await page.waitForTimeout(1200);
  } })),
  { nome: 'imprensa-news-leitura', url: '/acervo?aba=News', dados: 'imprensa', abrirFolha: async (page) => {
    await page.locator('[data-news="nw-1"] button').first().click();
    await page.waitForTimeout(1200);
  } },
  { nome: 'imprensa-news-editor', url: '/acervo?aba=News', dados: 'imprensa', abrirFolha: async (page) => {
    await page.getByRole('button', { name: 'Publicar notícia' }).click();
    await page.waitForTimeout(1200);
  } },
  { nome: 'imprensa-revista', url: '/acervo?aba=Revistas', dados: 'imprensa', abrirFolha: async (page) => {
    await page.getByText('Rolling Empire · Nov').first().click();
    await page.waitForTimeout(1200);
  } },
  { nome: 'folha-filtros', url: '/empire-play/forum', abrirFolha: async (page) => {
    await page.locator('[data-inv="FO-4"]').click();
    await page.locator('[data-inv="FO-5"]').waitFor({ timeout: 6000 });
    await page.waitForTimeout(1200);
  } },
  // Fase 5, Task 9: a folha do selo BETA e a folha Aparência (onde o jogador troca de tema) entram nas
  // auditorias junto com a abertura do Modo claro para todo mundo — antes eram só-admin e nunca foram medidas.
  { nome: 'folha-beta', url: '/empire-play', abrirFolha: async (page) => {
    await page.getByRole('button', { name: 'Beta test: abrir opções' }).first().click();
    await page.getByRole('button', { name: /^Aparência/ }).waitFor({ timeout: 6000 });
    await page.waitForTimeout(1200);
  } },
  // Fase 8, entrega 1 (16/12): a tela "Nova música" do Beta. Três cenas, porque auditoria só mede
  // cena cadastrada e as FOLHAS da tela nunca seriam medidas pela URL sozinha — e é dentro delas que
  // moram as peças importadas da tela de hoje (FocoSelect traz os próprios textos de erro, nunca
  // conferidos no claro) e o resumo do duplo aviso.
  // Fase 8, entrega 2: o painel de entrada da Gestão. `dados: true` traz o artista (Artista Teste) com o perfil sem
  // nacionalidade: o aviso aparece, a tela é a de verdade.
  { nome: 'gestao-inicio', url: '/empire-play/gestao', dados: true },
  { nome: 'gestao-nova-musica', url: '/empire-play/gestao?tab=musica', dados: true },
  { nome: 'gestao-nova-musica-foco', url: '/empire-play/gestao?tab=musica', dados: true, abrirFolha: async (page) => {
    const tela = page.locator('[data-tela="nova-musica"]');
    await tela.getByRole('button', { name: 'Editar foco do lançamento' }).click();
    await page.getByRole('dialog', { name: 'Foco do lançamento' }).waitFor({ timeout: 6000 });
    await page.waitForTimeout(1200);
  } },
  { nome: 'gestao-nova-musica-confirmar', url: '/empire-play/gestao?tab=musica', dados: true, abrirFolha: async (page) => {
    const tela = page.locator('[data-tela="nova-musica"]');
    await tela.getByRole('textbox', { name: 'Título da música' }).fill('Faixa Nova');
    await tela.getByRole('button', { name: 'Editar foco do lançamento' }).click();
    const folhaFoco = page.getByRole('dialog', { name: 'Foco do lançamento' });
    await folhaFoco.waitFor({ timeout: 6000 });
    await folhaFoco.getByRole('combobox', { name: 'Foco do lançamento' }).selectOption('GLOBAL');
    await folhaFoco.getByRole('button', { name: 'Pronto' }).click();
    await tela.getByRole('button', { name: 'Publicar', exact: true }).click();
    await page.getByRole('dialog', { name: 'Confirmar publicação' }).waitFor({ timeout: 6000 });
    await page.waitForTimeout(1200);
  } },
  // Fase 8, entrega 2 (17/12): a tela "Novo vídeo" do Beta. Quatro cenas pelo mesmo motivo da entrega 1:
  // a URL sozinha não abre camada nenhuma, e a folha de músicas, o recorte 16:9 e o duplo aviso são
  // onde moram as peças que a auditoria nunca tinha medido.
  // As cenas do vídeo precisam de um catálogo com músicas do artista do jogador ("Artista Teste"); os
  // dados padrão só têm músicas de outros artistas e a folha de busca ficaria vazia (e a cena do duplo
  // aviso nem chegaria a escolher música). A rota nova vale para o recarregamento logo a seguir.
  { nome: 'gestao-novo-video', url: '/empire-play/gestao?tab=video', dados: true },
  // Wrapped 2026 (23/12/2026): o bloco só aparece na categoria Performance e só
  // até 28/12 às 21:00 de Brasília — passado o prazo a cena fica igual à
  // `gestao-novo-video` (sem o bloco), e é isso mesmo: a janela acabou.
  { nome: 'gestao-novo-video-wrapped', url: '/empire-play/gestao?tab=video', dados: true, abrirFolha: async (page) => {
    const tela = page.locator('[data-tela="novo-video"]');
    await tela.getByLabel('Editar categoria / tipo de vídeo').click();
    await page.locator('[data-opcao="Performance"]').click();
    const bloco = tela.locator('[data-bloco="wrapped-2026"]');
    if (await bloco.count()) {
      await bloco.locator('[data-chave="wrapped-2026"]').click();
      await page.waitForTimeout(600);
    }
  } },
  { nome: 'gestao-novo-video-musicas', url: '/empire-play/gestao?tab=video', dados: true, abrirFolha: async (page) => {
    await comCatalogoDoVideo(page);
    const tela = page.locator('[data-tela="novo-video"]');
    await tela.locator('[data-acao="acrescentar-musica"]').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await tela.locator('[data-acao="acrescentar-musica"]').click();
    await page.getByRole('dialog', { name: 'Músicas vinculadas' }).waitFor({ timeout: 6000 });
    await page.waitForTimeout(1200);
  } },
  { nome: 'gestao-novo-video-recorte', url: '/empire-play/gestao?tab=video', dados: true, abrirFolha: async (page) => {
    const tela = page.locator('[data-tela="novo-video"]');
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    await tela.getByLabel('Selecionar a capa').setInputFiles({ name: 'capa.jpg', mimeType: 'image/jpeg', buffer: png });
    await page.getByRole('button', { name: 'Usar original' }).waitFor({ timeout: 6000 });
    await page.waitForTimeout(1200);
  } },
  { nome: 'gestao-novo-video-confirmar', url: '/empire-play/gestao?tab=video', dados: true, abrirFolha: async (page) => {
    await comCatalogoDoVideo(page);
    const tela = page.locator('[data-tela="novo-video"]');
    await tela.getByRole('textbox', { name: 'Título do Vídeo' }).fill('Entrevista X');
    await tela.locator('[data-acao="acrescentar-musica"]').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await tela.locator('[data-acao="acrescentar-musica"]').click();
    const folha = page.getByRole('dialog', { name: 'Músicas vinculadas' });
    await folha.waitFor({ timeout: 6000 });
    await folha.locator('[data-musica]').first().click();
    await page.waitForTimeout(300);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    const publicar = tela.getByRole('button', { name: 'Publicar', exact: true });
    await publicar.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await publicar.click();
    await page.getByRole('dialog', { name: 'Confirmar publicação' }).waitFor({ timeout: 6000 });
    await page.waitForTimeout(1200);
  } },
  // Fase 8, entrega 3a (18/12): a tela "Novo álbum" do Beta. Quatro cenas: a URL sozinha só mede a tela
  // como abre; o multidisco (campo "Disco desta faixa", cabeçalho "Disco N" e texto de ajuda só existem em
  // Deluxe/Edição Especial), o bloco do FOCO (só em faixa inédita + tópico + single ≠ TRACKLIST ALBUM) e a
  // folha "Confirmar publicação" ficariam sem medição. Seletores copiados de gestao-novo-album.mjs.
  { nome: 'gestao-novo-album', url: '/empire-play/gestao?tab=album', dados: true, abrirFolha: async (page) => {
    await page.locator('[data-tela="novo-album"]').waitFor({ timeout: 20000 });
    await page.waitForTimeout(800);
  } },
  { nome: 'gestao-novo-album-multidisco', url: '/empire-play/gestao?tab=album', dados: true, abrirFolha: async (page) => {
    const tela = page.locator('[data-tela="novo-album"]');
    await tela.waitFor({ timeout: 20000 });
    const deluxe = tela.locator('[data-tipo="Deluxe"]');
    await deluxe.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await deluxe.click();
    await tela.locator('[data-ajuda="multidisco"]').waitFor({ timeout: 6000 });
    await page.waitForTimeout(1200);
  } },
  { nome: 'gestao-novo-album-faixa-single', url: '/empire-play/gestao?tab=album', dados: true, abrirFolha: async (page) => {
    const tela = page.locator('[data-tela="novo-album"]');
    await tela.waitFor({ timeout: 20000 });
    const f1 = tela.locator('[data-faixa="1"]');
    const tipoSingle = f1.getByRole('button', { name: 'Editar tipo de single da faixa #1' });
    await tipoSingle.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await tipoSingle.click();
    const folhaS = page.getByRole('dialog', { name: 'Tipo de single' });
    await folhaS.waitFor({ timeout: 6000 });
    await folhaS.locator('[data-opcao="LEAD SINGLE"]').click();
    await folhaS.waitFor({ state: 'detached', timeout: 6000 });
    await f1.getByRole('checkbox').check();
    const foco = f1.locator('[data-bloco="foco"]');
    await foco.waitFor({ timeout: 6000 });
    await foco.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(1200);
  } },
  // Entrega 3b: o modo Substituir. Duas cenas, porque a tela tem dois retratos bem diferentes —
  // só a busca, e o formulário inteiro com álbum escolhido (encarte atual, faixa nova, capa).
  { nome: 'gestao-substituir-album', url: '/empire-play/gestao?tab=album&acao=substituir', dados: true, abrirFolha: async (page) => {
    const tela = page.locator('[data-tela="novo-album"]');
    await tela.waitFor({ timeout: 20000 });
    await tela.getByRole('textbox', { name: 'Buscar álbum já lançado' }).fill('Disco');
    await tela.locator('[data-resultado]').first().waitFor({ timeout: 6000 });
    await page.waitForTimeout(600);
  } },
  { nome: 'gestao-substituir-album-escolhido', url: '/empire-play/gestao?tab=album&acao=substituir', dados: true, abrirFolha: async (page) => {
    const tela = page.locator('[data-tela="novo-album"]');
    await tela.waitFor({ timeout: 20000 });
    await tela.getByRole('textbox', { name: 'Buscar álbum já lançado' }).fill('Com Encarte');
    const r = tela.locator('[data-resultado]').first();
    await r.waitFor({ timeout: 6000 });
    await r.click();
    await tela.locator('[data-bloco="encarte-atual"]').waitFor({ timeout: 6000 });
    const mais = tela.getByRole('button', { name: 'Aumentar quantidade de faixas' });
    await mais.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await mais.click();
    await tela.locator('[data-faixa="1"]').waitFor({ timeout: 6000 });
    await page.waitForTimeout(1000);
  } },
  { nome: 'gestao-substituir-album-confirmar', url: '/empire-play/gestao?tab=album&acao=substituir', dados: true, abrirFolha: async (page) => {
    const tela = page.locator('[data-tela="novo-album"]');
    await tela.waitFor({ timeout: 20000 });
    await tela.getByRole('textbox', { name: 'Buscar álbum já lançado' }).fill('Com Encarte');
    const r = tela.locator('[data-resultado]').first();
    await r.waitFor({ timeout: 6000 });
    await r.click();
    await tela.locator('[data-bloco="encarte-atual"]').waitFor({ timeout: 6000 });
    const salvar = tela.getByRole('button', { name: 'Salvar Alterações' });
    await salvar.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await salvar.click();
    await page.getByRole('dialog', { name: 'Confirmar alterações' }).waitFor({ timeout: 6000 });
    await page.waitForTimeout(800);
  } },
  { nome: 'gestao-novo-album-confirmar', url: '/empire-play/gestao?tab=album', dados: true, abrirFolha: async (page) => {
    const tela = page.locator('[data-tela="novo-album"]');
    await tela.waitFor({ timeout: 20000 });
    await tela.getByRole('textbox', { name: 'Título do Álbum' }).fill('Meu Álbum');
    for (let i = 1; i <= 3; i++) {
      const f = tela.locator(`[data-faixa="${i}"]`);
      await f.getByRole('textbox', { name: `Título da faixa #${i}` }).fill(`Inedita ${i}`);
      await f.getByRole('textbox', { name: `Link do áudio da faixa #${i}` }).fill(`https://youtu.be/a${i}`);
    }
    const publicar = tela.getByRole('button', { name: 'Publicar', exact: true });
    await publicar.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await publicar.click();
    await page.getByRole('dialog', { name: 'Confirmar publicação' }).waitFor({ timeout: 6000 });
    await page.waitForTimeout(1200);
  } },
  // Fase 8, entrega 4a: a lista, o passo 2 e duas folhas (uma por cena).
  { nome: 'gestao-faixa-album', url: URL_FAIXA_ALBUM, dados: 'faixa-album', abrirFolha: async (page) => {
    await listaDeFaixas(page);
    await page.waitForTimeout(600);
  } },
  { nome: 'gestao-faixa-album-escolhida', url: URL_FAIXA_ALBUM, dados: 'faixa-album', abrirFolha: async (page) => {
    const bloco = await escolherFaixaPendente(page);
    await bloco.locator('input[type="file"][accept="audio/*"]').setInputFiles({ name: 'minha faixa final.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('ID3 audio de teste') });
    await bloco.getByRole('button', { name: 'Tirar o arquivo de áudio', exact: true }).waitFor({ timeout: 6000 });
    // A auditoria só mede o que está na janela: os participantes vão para o alto, com os arquivos logo abaixo.
    // O artista 1 é o responsável: os participantes começam no 2.
    await bloco.getByLabel('Artista participante #2', { exact: true }).evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await page.evaluate(() => window.scrollBy(0, -120));
    await page.waitForTimeout(1200);
  } },
  { nome: 'gestao-faixa-album-tipo', url: URL_FAIXA_ALBUM, dados: 'faixa-album', abrirFolha: async (page) => {
    const bloco = await escolherFaixaPendente(page);
    await bloco.getByRole('button', { name: 'Editar tipo de single', exact: true }).click();
    await page.locator('[data-folha="single"] [data-opcao="INTERLUDE"]').waitFor({ timeout: 6000 });
    await page.waitForTimeout(1200);
  } },
  { nome: 'gestao-faixa-album-confirmar', url: URL_FAIXA_ALBUM, dados: 'faixa-album', abrirFolha: async (page) => {
    const bloco = await escolherFaixaPendente(page);
    // Sem o foco a confirmação nem abre.
    await bloco.getByRole('button', { name: 'Editar foco do lançamento', exact: true }).click();
    const foco = page.locator('[data-folha="foco"]');
    await foco.locator('select').selectOption('GLOBAL');
    await foco.getByRole('button', { name: 'Pronto' }).click();
    await foco.waitFor({ state: 'detached', timeout: 6000 });
    await bloco.getByRole('button', { name: 'Lançar faixa', exact: true }).click();
    const folha = page.locator('[data-folha="confirmar"]');
    await folha.locator('dd').first().waitFor({ timeout: 6000 });
    await folha.getByRole('button', { name: 'Publicar agora' }).waitFor({ timeout: 6000 });
    await page.waitForTimeout(1200);
  } },
  // O fim do passo 2: letra, "Botões do tópico" e "Lançar faixa", com o editor de extras RECOLHIDO (os dados
  // simulados trazem Shop e Info ligados; os dois se desligam como o jogador faria). Não se rola até o fim da
  // página (a folga de baixo tira a letra da janela): a letra vai para o alto. Deitado, o conjunto não cabe na
  // janela: ali o botão vai para o pé (acima da barra de baixo) e a cena mede de "Info" para baixo, sem a letra.
  // Quem rola na casca é uma caixa de dentro, não a janela: a rolagem é posta direto nela.
  { nome: 'gestao-faixa-album-fim', url: URL_FAIXA_ALBUM, dados: 'faixa-album', abrirFolha: async (page) => {
    const bloco = await escolherFaixaPendente(page);
    await bloco.getByRole('button', { name: 'Shop', exact: true }).click();
    await bloco.getByPlaceholder('Título do produto').first().waitFor({ state: 'detached', timeout: 6000 });
    await bloco.getByRole('button', { name: 'Info', exact: true }).click();
    await bloco.getByPlaceholder('Descreva o material', { exact: false }).waitFor({ state: 'detached', timeout: 6000 });
    const deitado = page.viewportSize().height < 500;
    const ancora = deitado ? bloco.getByRole('button', { name: 'Lançar faixa', exact: true }) : bloco.locator('label[for="faixa-album-letra"]');
    await ancora.evaluate((el, deitado) => {
      let rolo = el.parentElement;
      while (rolo && !(/auto|scroll/.test(getComputedStyle(rolo).overflowY) && rolo.scrollHeight > rolo.clientHeight + 2)) rolo = rolo.parentElement;
      rolo ??= document.scrollingElement;
      document.scrollingElement.scrollTop = 0;
      // Em pé: o rótulo "Letra" logo abaixo do topo. Deitado: o botão logo acima do pé.
      const r = el.getBoundingClientRect();
      rolo.scrollTo({ top: rolo.scrollTop + (deitado ? r.bottom - (innerHeight - 64) : r.top - 90), behavior: 'instant' });
    }, deitado);
    await page.waitForFunction((deitado) => {
      const bloco = document.querySelector('[data-bloco="faixa-selecionada"]');
      if (!bloco) return false;
      const naJanela = (el) => {
        if (!el) return false;
        const r = el.getBoundingClientRect();
        const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !!h && el.contains(h);
      };
      const botao = (nome) => [...bloco.querySelectorAll('button')].find((b) => b.textContent.trim() === nome);
      const letra = bloco.querySelector('#faixa-album-letra');
      const lancar = botao('Lançar faixa');
      return !!letra && letra.value.includes('Segunda linha') && (deitado || (naJanela(bloco.querySelector('label[for="faixa-album-letra"]')) && naJanela(letra) && naJanela(botao('Shop'))))
        && ['Info', 'Visual'].every((n) => naJanela(botao(n))) && naJanela(lancar) && !lancar.disabled;
    }, deitado, { timeout: 6000 }).catch(() => { throw new Error('o fim do passo 2 (letra, botões do tópico e "Lançar faixa") não está na janela'); });
    await page.waitForTimeout(1200);
  } },
  { nome: 'folha-aparencia', url: '/empire-play', abrirFolha: async (page) => {
    await page.getByRole('button', { name: 'Beta test: abrir opções' }).first().click();
    await page.getByRole('button', { name: /^Aparência/ }).click();
    await page.getByRole('radiogroup', { name: 'Tema do app' }).waitFor({ timeout: 6000 });
    await page.waitForTimeout(1200);
  } },
];
// O wrangler local reinicia sozinho de tempos em tempos (laco.sh): uma navegação recusada ganha até 4 tentativas antes de valer como falha.
export async function irPara(page, url, opcoes) {
  for (let vez = 1; ; vez++) {
    try { return await page.goto(url, opcoes); } catch (e) {
      if (vez >= 4 || !/ERR_CONNECTION_REFUSED|ERR_CONNECTION_RESET|ERR_EMPTY_RESPONSE/.test(String(e))) throw e;
      await new Promise((ok) => setTimeout(ok, 8000));
    }
  }
}

export const VISTAS = [[320, 760], [390, 760], [1300, 800], [844, 390], [667, 375]];
/** Os dados simulados de cada cena (o campo `dados` da cena escolhe o conjunto). */
export const dadosDaCena = (t) => (t.dados === 'npc' ? DADOS_SOCIAL_NPC : t.dados === 'explorar' ? DADOS_SOCIAL_EXPLORAR : t.dados === 'social4b' ? DADOS_SOCIAL_4B : t.dados === 'social' ? DADOS_SOCIAL : t.dados === 'imprensa' ? DADOS_IMPRENSA : t.dados === 'faixa-album' ? dadosDaTela([], { pendentes: PENDENTES_ALBUM }) : t.dados ? dadosDaTela([]) : DADOS_MEDIR);
