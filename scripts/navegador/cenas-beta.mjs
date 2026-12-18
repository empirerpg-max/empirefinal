// Cenas do Beta compartilhadas pelas auditorias de navegador (tv-beta-auditoria.mjs, contraste-nao-texto.mjs).
// Extraído de tv-beta-auditoria.mjs: uma lista só de cenas, para as duas auditorias medirem as MESMAS telas.
import { DADOS_MEDIR } from './medir-pedidos.mjs';
import { dadosDaTela } from './dados-editor-2-3.mjs';
import { DADOS_SOCIAL } from './dados-social-4.mjs';
import { DADOS_SOCIAL_4B } from './dados-social-4b.mjs';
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
  // Fase 8, entrega 2: a tela "Novo vídeo", a folha das 13 categorias e o duplo aviso (uma cena por folha, aprendizado 50).
  { nome: 'gestao-novo-video', url: '/empire-play/gestao?tab=video', dados: true },
  { nome: 'gestao-novo-video-categoria', url: '/empire-play/gestao?tab=video', dados: true, abrirFolha: async (page) => {
    const tela = page.locator('[data-tela="novo-video"]');
    await tela.getByRole('button', { name: 'Editar categoria' }).click();
    await page.getByRole('dialog', { name: 'Categoria / Tipo de vídeo' }).waitFor({ timeout: 6000 });
    await page.waitForTimeout(1200);
  } },
  { nome: 'gestao-novo-video-confirmar', url: '/empire-play/gestao?tab=video', dados: true, abrirFolha: async (page) => {
    const tela = page.locator('[data-tela="novo-video"]');
    await tela.getByRole('textbox', { name: 'Título do Vídeo', exact: true }).fill('Entrevista Nova');
    // Com o programa marcado a música é opcional: o resumo não depende do catálogo da cena.
    await tela.getByRole('button', { name: 'Editar categoria' }).click();
    await page.getByRole('dialog', { name: 'Categoria / Tipo de vídeo' }).locator('[data-opcao="Comercial"]').click();
    await tela.getByRole('checkbox', { name: /Lançar em um programa/ }).check();
    await tela.getByRole('button', { name: 'Editar data do programa' }).click();
    const fp = page.getByRole('dialog', { name: 'Data do programa' });
    await fp.waitFor({ timeout: 6000 });
    await fp.locator('input[type="date"]').fill('2026-12-10');
    await fp.getByRole('button', { name: 'Pronto' }).click();
    await page.waitForTimeout(500);
    await tela.getByRole('button', { name: 'Publicar vídeo', exact: true }).click();
    await page.getByRole('dialog', { name: 'Confirmar Lançamento de Vídeo' }).waitFor({ timeout: 6000 });
    await page.waitForTimeout(1200);
  } },
  // Fase 8, entrega 2: "Novo álbum" (a tela, uma faixa com o foco aparecendo, a folha dos tipos) e "Substituir nos Charts".
  { nome: 'gestao-novo-album', url: '/empire-play/gestao?tab=album', dados: true },
  { nome: 'gestao-novo-album-faixa', url: '/empire-play/gestao?tab=album', dados: true, abrirFolha: async (page) => {
    // Uma faixa inédita que sai como single: o foco (obrigatório) aparece na própria faixa.
    const tela = page.locator('[data-tela="novo-album"]');
    await tela.locator('#faixa-1-titulo').fill('Lavender Haze');
    await tela.getByRole('checkbox', { name: /Abrir tópico próprio/ }).first().check();
    await tela.getByRole('button', { name: 'Editar tipo de single (Faixa #1)' }).click();
    const f = page.getByRole('dialog', { name: 'Tipo de single' });
    await f.waitFor({ timeout: 6000 });
    await f.locator('[data-opcao="LEAD SINGLE"]').click();
    // a folha sai com animação (encolhe um pouco): mede-se a faixa só depois que ela some, não no meio da saída
    await f.waitFor({ state: 'hidden', timeout: 6000 });
    await page.waitForTimeout(1200);
  } },
  { nome: 'gestao-novo-album-tipo', url: '/empire-play/gestao?tab=album', dados: true, abrirFolha: async (page) => {
    await page.locator('[data-tela="novo-album"]').getByRole('button', { name: 'Editar tipo do álbum' }).click();
    await page.getByRole('dialog', { name: 'Tipo' }).waitFor({ timeout: 6000 });
    await page.waitForTimeout(1200);
  } },
  { nome: 'gestao-substituir-album', url: '/empire-play/gestao?tab=album&acao=substituir', dados: 'albuns', abrirFolha: async (page) => {
    // Os álbuns vêm nos dados da cena (dadosDaCena 'albuns'): a auditoria mede a tela de verdade, não a de erro de leitura.
    const tela = page.locator('[data-tela="substituir-album"]');
    await tela.getByRole('textbox', { name: 'Qual álbum você quer substituir?' }).fill('mid');
    await tela.locator('[data-album="T1"]').click();
    await tela.getByRole('button', { name: 'Aumentar quantidade de faixas novas' }).click();
    await page.waitForTimeout(1200);
  } },
  // Fase 8, entrega 2: o painel de entrada da Gestão. `dados: true` traz o artista (Artista Teste) com o perfil sem nacionalidade: o aviso aparece, a tela é a de verdade.
  { nome: 'gestao-inicio', url: '/empire-play/gestao', dados: true },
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
export const dadosDaCena = (t) => (t.dados === 'explorar' ? DADOS_SOCIAL_EXPLORAR : t.dados === 'social4b' ? DADOS_SOCIAL_4B : t.dados === 'social' ? DADOS_SOCIAL : t.dados === 'imprensa' ? DADOS_IMPRENSA : t.dados === 'albuns' ? { ...dadosDaTela([]), '/api/gestao/meus-albuns': { success: true, data: [{ topicId: 'T1', label: 'Artista Teste - Midnights', artist: 'Artista Teste', title: 'Midnights', capaUrl: '', encarte: [], faixas: 12 }] } } : t.dados ? dadosDaTela([]) : DADOS_MEDIR);
