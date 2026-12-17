// Fase 8, entrega 3a: a tela "Novo álbum" do Beta (modo Registrar).
//
// Prova o que nenhuma catraca de código vê:
//   1. no Beta, /empire-play/gestao?tab=album e ?tab=album&acao=retroativo abrem a tela NOVA;
//   2. ?tab=album&acao=substituir NÃO abre a nova (continua na Gestão de hoje — é a entrega 3b);
//   3. na versão anterior, a mesma URL abre a tela de HOJE;
//   4. a tela nova não vaza: nem em ?tab=musica, ?tab=video ou sem tab, nem com outro ?acao=;
//   5. a seção "O álbum" (artista, título, tipo) funciona, e o tipo nunca sai cortado em 320 px.
//
// Roda nos dois temas (variável de ambiente TEMA: 'escuro' | 'claro'; sem ela, os dois).
import { BASE_PADRAO, abrirPagina, carregarPlaywright, conferirServidorNoDist, DADOS_PADRAO } from './comum.mjs';

const ARTISTA = 'Artista Teste';
const OUTRO = 'Outro Artista';
const TIPOS = ['EP', 'Álbum', 'Deluxe', 'Edição Especial'];
const TEMAS = process.env.TEMA ? [process.env.TEMA] : ['escuro', 'claro'];
const DADOS = {
  ...DADOS_PADRAO,
  '/api/artistas/meus-nomes': { success: true, data: [ARTISTA] },
  // Sem artista vinculado a Gestão só diz "Vincule um artista" e nada do formulário aparece.
  '/api/user/me': { success: true, data: { artistName: ARTISTA, associatedArtists: [ARTISTA, OUTRO] } },
  '/api/empire-play/musicas': [],
  '/api/gestao/musicas-em-chart': { success: true, data: [] },
  '/api/editar': { success: true, data: [] },
};

const MARCA = '[data-tela="novo-album"]';
const MARCA_MUSICA = '[data-tela="nova-musica"]';
const MARCA_VIDEO = '[data-tela="novo-video"]';
const base = BASE_PADRAO;
await conferirServidorNoDist(base);
const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
const falhas = [];
let oks = 0;

async function abrir(tema, versao, url, dados = DADOS, antes = null, largura = 390) {
  const { page, ctx } = await abrirPagina(browser, {
    largura, altura: 844, perfil: 'jogador',
    beta: { modo: 'todos', versao }, dados,
  });
  if (tema === 'claro') {
    await ctx.addInitScript(() => {
      try { localStorage.setItem('empire_tema', 'claro'); localStorage.setItem('empire_tema_ativo', 'claro'); } catch {}
    });
  }
  const erros = [];
  page.on('pageerror', (e) => erros.push(String(e)));
  if (antes) await antes(page);
  await page.goto(base + url, { waitUntil: 'domcontentloaded' });
  return { page, ctx, erros };
}

// Ajudantes copiados do roteiro do vídeo.
const tocar = async (loc) => {
  await loc.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await loc.click();
};
async function abrirTela(tema, url = '/empire-play/gestao?tab=album', dados = DADOS, extra = null, largura = 390) {
  const r = await abrir(tema, 'beta', url, dados, extra, largura);
  // A carga fria do servidor local às vezes passa de 20 s; uma segunda tentativa evita falso vermelho.
  const veio = await r.page.locator(MARCA).waitFor({ timeout: 20000 }).then(() => true, () => false);
  if (!veio) {
    await r.page.reload({ waitUntil: 'domcontentloaded' });
    await r.page.locator(MARCA).waitFor({ timeout: 30000 }).catch(() => {});
  }
  await r.page.waitForTimeout(500);
  return { ...r, tela: r.page.locator(MARCA) };
}

// ---- Desvio: onde a tela nova aparece e onde NÃO ---------------------------------------------
async function olhar({ tema, versao, url, esperaNova, nota }) {
  const { page, ctx, erros } = await abrir(tema, versao, url);
  let achou;
  if (esperaNova) {
    achou = await page.locator(MARCA).waitFor({ timeout: 20000 }).then(() => true, () => false);
  } else {
    // Caso NEGATIVO: dá tempo da tela de hoje aparecer e SÓ ENTÃO confere que a marca nova não está lá.
    await page.waitForTimeout(4000);
    achou = (await page.locator(MARCA).count()) > 0;
  }
  const rotulo = `${tema.padEnd(6)} ${versao.padEnd(8)} ${url}`;
  if (achou === esperaNova) {
    oks++;
    console.log(`OK   ${rotulo}  ${nota}`);
  } else {
    falhas.push(`${rotulo}: esperava ${esperaNova ? 'a tela NOVA' : 'NÃO a tela nova'} e veio ${achou ? 'a NOVA' : 'outra'} (${nota})`);
  }
  if (erros.length) falhas.push(`${rotulo}: erro de JavaScript na página — ${erros[0]}`);
  await ctx.close();
}

for (const tema of TEMAS) {
  await olhar({ tema, versao: 'beta', url: '/empire-play/gestao?tab=album', esperaNova: true, nota: 'Criar > Registrar novo: a tela nova do Beta' });
  await olhar({ tema, versao: 'beta', url: '/empire-play/gestao?tab=album&acao=retroativo', esperaNova: true, nota: 'Criar > Retroativo: também a tela nova' });
  await olhar({ tema, versao: 'beta', url: '/empire-play/gestao?tab=album&acao=substituir', esperaNova: false, nota: 'Criar > Substituir nos Charts: continua na tela de hoje (entrega 3b)' });
  await olhar({ tema, versao: 'anterior', url: '/empire-play/gestao?tab=album', esperaNova: false, nota: 'versão anterior: a tela de hoje' });
  await olhar({ tema, versao: 'anterior', url: '/empire-play/gestao?tab=album&acao=retroativo', esperaNova: false, nota: 'versão anterior + retroativo: a tela de hoje' });
  await olhar({ tema, versao: 'beta', url: '/empire-play/gestao?tab=musica', esperaNova: false, nota: 'música é a outra tela' });
  await olhar({ tema, versao: 'beta', url: '/empire-play/gestao?tab=video', esperaNova: false, nota: 'vídeo é a outra tela' });
  await olhar({ tema, versao: 'beta', url: '/empire-play/gestao', esperaNova: false, nota: 'o painel de entrada fica como está' });
  await olhar({ tema, versao: 'beta', url: '/empire-play/gestao?acao=editar', esperaNova: false, nota: 'atalho do Criar abre a tela de hoje' });
}

// Música e vídeo continuam sendo as deles (o álbum não as roubou).
for (const tema of TEMAS) {
  for (const [url, marca, nome] of [['?tab=musica', MARCA_MUSICA, 'Nova música'], ['?tab=video', MARCA_VIDEO, 'Novo vídeo']]) {
    const { page, ctx } = await abrir(tema, 'beta', `/empire-play/gestao${url}`);
    const propria = await page.locator(marca).waitFor({ timeout: 20000 }).then(() => true, () => false);
    const album = (await page.locator(MARCA).count()) > 0;
    if (propria && !album) { oks++; console.log(`OK   ${tema.padEnd(6)} ${url} segue com a tela ${nome}`); }
    else falhas.push(`${tema}: ${url} devia abrir só a ${nome} (própria=${propria}, álbum=${album})`);
    await ctx.close();
  }
}

// ---- Tarefa 4: seção "O álbum" ---------------------------------------------------------------
async function secaoAlbum(tema) {
  const pre = `${tema.padEnd(6)} O álbum`;
  const checar = (ok, msg) => { if (ok) { oks++; console.log(`OK   ${pre}  ${msg}`); } else falhas.push(`${pre}: ${msg}`); };

  {
    const { page, ctx, erros, tela } = await abrirTela(tema);
    const linha = (rotulo) => tela.locator('div', { has: page.locator(`small:text-is("${rotulo}")`) }).last();
    checar((await tela.getByRole('heading', { name: 'Novo álbum' }).count()) === 1, 'o título da tela é "Novo álbum"');
    checar((await tela.getByRole('region', { name: 'O álbum', exact: true }).count()) === 1, 'a seção "O álbum" existe');
    const publicar = tela.getByRole('button', { name: 'Publicar', exact: true });
    checar((await publicar.count()) === 1 && (await publicar.isDisabled()), 'o botão Publicar existe e está desabilitado (envio só na Tarefa 9)');

    // 1. artista (dois vinculados → folha)
    checar((await linha('Artista do Álbum').innerText().catch(() => '')).includes(ARTISTA), 'a linha "Artista do Álbum" mostra o artista do perfil');
    await tela.getByRole('button', { name: 'Editar artista do álbum' }).click().catch(() => {});
    const folhaArt = page.getByRole('dialog', { name: 'Artista do Álbum' });
    const abriuArt = await folhaArt.waitFor({ timeout: 5000 }).then(() => true, () => false);
    const nArt = abriuArt ? await folhaArt.locator('[data-opcao]').count() : 0;
    checar(abriuArt && nArt === 2, `a folha do artista lista os 2 vinculados (veio ${nArt})`);
    if (abriuArt) {
      await folhaArt.locator('[data-opcao]', { hasText: OUTRO }).first().click().catch(() => {});
      await page.waitForTimeout(600);
    }
    checar((await linha('Artista do Álbum').innerText().catch(() => '')).includes(OUTRO), 'escolher outro artista muda a linha');
    checar((await page.getByRole('dialog', { name: 'Artista do Álbum' }).count()) === 0, 'escolher fecha a folha');

    // 2. título
    const titulo = tela.getByRole('textbox', { name: 'Título do Álbum' });
    checar((await titulo.count()) === 1, 'o campo "Título do Álbum" tem rótulo acessível');
    await titulo.fill('Midnights');
    checar((await titulo.inputValue()) === 'Midnights', 'o título digitado fica no campo');
    const texto = await tela.innerText();
    checar(texto.includes('Certo:') && texto.includes('Midnights'), 'a ajuda "Certo:" aparece');

    // 3. tipo: os 4 na ordem de hoje, "Álbum" marcado, trocar marca só um
    const pilulas = tela.locator('[data-tipo]');
    const nomes = await pilulas.evaluateAll((els) => els.map((x) => x.getAttribute('data-tipo')));
    checar(JSON.stringify(nomes) === JSON.stringify(TIPOS), `os 4 tipos, na ordem de hoje (veio ${nomes})`);
    const marcado = () => tela.locator('[data-tipo][aria-pressed="true"]').evaluateAll((els) => els.map((x) => x.getAttribute('data-tipo')));
    checar(JSON.stringify(await marcado()) === JSON.stringify(['Álbum']), 'só "Álbum" começa marcado');
    await tocar(tela.locator('[data-tipo="Deluxe"]'));
    await page.waitForTimeout(300);
    checar(JSON.stringify(await marcado()) === JSON.stringify(['Deluxe']), 'tocar em "Deluxe" marca só ele');
    await tocar(tela.locator('[data-tipo="EP"]'));
    await page.waitForTimeout(300);
    checar(JSON.stringify(await marcado()) === JSON.stringify(['EP']), 'tocar em "EP" marca só ele');
    checar((await tela.getByRole('group', { name: 'Tipo do álbum' }).count()) === 1, 'a fileira de tipos tem nome acessível');
    checar(await tela.evaluate((t) => t.scrollWidth <= t.clientWidth + 1), 'nada estoura a largura da tela');
    checar(erros.length === 0, `sem erro de JavaScript${erros.length ? ' — ' + erros[0] : ''}`);
    await ctx.close();
  }

  // artista sem vínculo → texto livre
  {
    const semVinculo = { ...DADOS, '/api/user/me': { success: true, data: { artistName: '', associatedArtists: [] } } };
    const { page, ctx, erros, tela } = await abrirTela(tema, '/empire-play/gestao?tab=album', semVinculo);
    const campo = tela.getByRole('textbox', { name: 'Artista do Álbum' });
    const achou = await campo.waitFor({ timeout: 8000 }).then(() => true, () => false);
    checar(achou, 'sem artista vinculado, "Artista do Álbum" vira campo de texto livre com rótulo');
    if (achou) {
      await campo.fill('Alguém Livre');
      checar((await campo.inputValue()) === 'Alguém Livre', 'o texto livre fica no campo');
    }
    checar((await tela.getByRole('button', { name: 'Editar artista do álbum' }).count()) === 0, 'sem vínculo não há botão de folha');
    checar(erros.length === 0, `sem erro de JavaScript (sem vínculo)${erros.length ? ' — ' + erros[0] : ''}`);
    await ctx.close();
  }

  // artista vindo da URL (?nome=) vale mais que o do perfil
  {
    const { page, ctx, tela } = await abrirTela(tema, `/empire-play/gestao?tab=album&nome=${encodeURIComponent(OUTRO)}`);
    await page.waitForTimeout(300);
    const t = await tela.innerText();
    checar(t.includes(OUTRO), '?nome= na URL pré-seleciona o artista');
    await ctx.close();
  }

  // 320 px: nenhum rótulo de tipo sai cortado nem escapa do botão; a fileira rola
  {
    const { page, ctx, tela } = await abrirTela(tema, '/empire-play/gestao?tab=album', DADOS, null, 320);
    const medidas = await tela.locator('[data-tipo]').evaluateAll((els) =>
      els.map((b) => {
        const cs = getComputedStyle(b);
        // o rótulo é o último filho; compara o conteúdo com a caixa do botão
        const rot = b.lastElementChild;
        const rb = rot.getBoundingClientRect();
        const bb = b.getBoundingClientRect();
        return {
          tipo: b.getAttribute('data-tipo'),
          cabe: rot.scrollWidth <= rot.clientWidth + 1 && rb.left >= bb.left - 0.5 && rb.right <= bb.right + 0.5,
          elipse: cs.textOverflow === 'ellipsis' || getComputedStyle(rot).textOverflow === 'ellipsis',
          encolheu: cs.flexShrink !== '0' && getComputedStyle(b.parentElement).flexShrink !== '0',
        };
      }),
    );
    checar(medidas.every((m) => m.cabe), `320 px: todo rótulo cabe dentro do botão (${medidas.filter((m) => !m.cabe).map((m) => m.tipo)})`);
    checar(medidas.every((m) => !m.elipse), '320 px: nenhum rótulo com "…" (text-overflow)');
    checar(medidas.every((m) => !m.encolheu), '320 px: cada item da fileira tem shrink-0');
    const fileira = tela.getByRole('group', { name: 'Tipo do álbum' });
    const rola = await fileira.evaluate((el) => {
      const r = [el, ...el.querySelectorAll('*')].find((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).overflowX !== 'visible');
      return !!r;
    });
    checar(rola, '320 px: a fileira de tipos rola na horizontal (não cabe tudo)');
    await tocar(tela.locator('[data-tipo="Edição Especial"]'));
    await page.waitForTimeout(600);
    const inteiro = await tela.locator('[data-tipo="Edição Especial"]').evaluate((b) => {
      const r = b.getBoundingClientRect();
      return r.left >= 0 && r.right <= window.innerWidth + 0.5;
    });
    checar(inteiro, '320 px: "Edição Especial" selecionada fica inteira na tela');
    checar(await tela.evaluate((t) => t.scrollWidth <= t.clientWidth + 1), '320 px: nada estoura a largura da tela');
    await ctx.close();
  }
}
for (const tema of TEMAS) await secaoAlbum(tema);

// ---- Tarefas 5 e 6: editor de uma faixa (inédita e existente) -------------------------------
const CHART = [
  { label: `${ARTISTA} - Hit Um`, artist: ARTISTA, title: 'Hit Um' },
  { label: `${ARTISTA} - Hit Dois`, artist: ARTISTA, title: 'Hit Dois' },
  { label: `${OUTRO} - Outra Canção`, artist: OUTRO, title: 'Outra Canção' },
  { label: 'Estranho Qualquer - Alheia', artist: 'Estranho Qualquer', title: 'Alheia' },
  ...Array.from({ length: 25 }, (_, i) => ({ label: `${ARTISTA} - Lote ${i + 1}`, artist: ARTISTA, title: `Lote ${i + 1}` })),
];
const DADOS_CHART = { ...DADOS, '/api/gestao/musicas-em-chart': { success: true, data: CHART } };
const TIPOS_SINGLE_ESPERADOS = ['PÓS-ALBUM REMIX', 'LEAD SINGLE REMIX', 'LEAD SINGLE', 'TRACKLIST ALBUM'];

async function secaoFaixa(tema) {
  const pre = `${tema.padEnd(6)} Faixa`;
  const checar = (ok, msg) => { if (ok) { oks++; console.log(`OK   ${pre}  ${msg}`); } else falhas.push(`${pre}: ${msg}`); };

  {
    const { page, ctx, erros, tela } = await abrirTela(tema, '/empire-play/gestao?tab=album', DADOS_CHART);
    const faixa = (n) => tela.locator(`[data-faixa="${n}"]`);
    const f1 = faixa(1);
    checar((await tela.locator('[data-faixa]').count()) === 3, 'começa com 3 faixas, uma peça por faixa');
    checar((await f1.getAttribute('data-lado')) === 'inedita', 'a faixa nasce inédita ("Música Não Existente")');
    checar((await f1.getByRole('button', { name: 'Música Não Existente' }).count()) === 1, 'o botão mostra "Música Não Existente"');

    // ---- inédita
    const titulo = f1.getByRole('textbox', { name: 'Título da faixa #1' });
    checar((await titulo.getAttribute('placeholder')) === 'Título da faixa #1', 'placeholder "Título da faixa #1"');
    await titulo.fill('Minha Inédita');
    checar((await titulo.inputValue()) === 'Minha Inédita', 'o título digitado fica');

    // tipo de single: os 12 de hoje (a lista vem de TIPOS_SINGLE); padrão TRACKLIST ALBUM
    checar((await f1.innerText()).includes('TRACKLIST ALBUM'), 'tipo de single começa em TRACKLIST ALBUM');
    checar((await f1.innerText()).includes('SOLO'), 'tipo de música começa em SOLO');
    await tocar(f1.getByRole('button', { name: 'Editar tipo de single da faixa #1' }));
    const folhaS = page.getByRole('dialog', { name: 'Tipo de single' });
    await folhaS.waitFor({ timeout: 5000 }).catch(() => {});
    const opsS = await folhaS.locator('[data-opcao]').evaluateAll((els) => els.map((x) => x.getAttribute('data-opcao')));
    checar(opsS.length === 12, `a folha de tipo de single lista 12 opções (veio ${opsS.length})`);
    checar(TIPOS_SINGLE_ESPERADOS.every((t) => opsS.includes(t)), 'inclui os longos PÓS-ÁLBUM REMIX e LEAD SINGLE REMIX');
    // rótulo longo cabe na linha da folha, sem "…"
    const cortou = await folhaS.locator('[data-opcao]').evaluateAll((els) => els.filter((b) => { const r = b.lastElementChild; return r.scrollWidth > r.clientWidth + 1; }).map((b) => b.getAttribute('data-opcao')));
    checar(cortou.length === 0, `390 px: nenhuma opção de single sai cortada (${cortou})`);
    await folhaS.locator('[data-opcao="LEAD SINGLE"]').click();
    await page.waitForTimeout(600);
    checar((await page.getByRole('dialog', { name: 'Tipo de single' }).count()) === 0, 'escolher o tipo de single fecha a folha');
    checar((await f1.innerText()).includes('LEAD SINGLE'), 'o tipo de single escolhido aparece na faixa');

    await tocar(f1.getByRole('button', { name: 'Editar tipo de música da faixa #1' }));
    const folhaM = page.getByRole('dialog', { name: 'Tipo de música' });
    await folhaM.waitFor({ timeout: 5000 }).catch(() => {});
    checar((await folhaM.locator('[data-opcao]').count()) === 4, 'a folha de tipo de música lista 4 opções');
    await folhaM.locator('[data-opcao]').nth(1).click();
    await page.waitForTimeout(600);

    // áudio: link OU arquivo, alternativos
    const link = f1.getByRole('textbox', { name: 'Link do áudio da faixa #1' });
    checar((await link.getAttribute('placeholder')) === 'Link do Drive ou YouTube (áudio)', 'placeholder do link de áudio');
    await link.fill('https://youtu.be/abc');
    checar((await link.inputValue()) === 'https://youtu.be/abc', 'o link fica no campo');
    checar((await f1.innerText()).includes('Upload de arquivo local'), 'o botão do arquivo diz "Upload de arquivo local"');
    await f1.locator('input[type="file"]').setInputFiles({ name: 'faixa1.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('x') });
    await page.waitForTimeout(300);
    checar((await f1.innerText()).includes('Selecionado: faixa1.mp3'), 'com arquivo, o botão mostra "Selecionado: faixa1.mp3"');

    // participantes: até 5
    const add = f1.getByRole('button', { name: 'Adicionar participante' });
    checar((await add.count()) === 1, 'sem participante, "Adicionar participante" aparece');
    for (let i = 0; i < 5; i++) {
      if ((await add.count()) === 0) break;
      await tocar(add);
      await page.waitForTimeout(150);
    }
    const nPart = await f1.locator('button[aria-label^="Remover participante"]').count();
    checar(nPart === 5, `o limite é 5 participantes (veio ${nPart})`);
    checar((await add.count()) === 0, 'com 5, "Adicionar participante" some');
    await f1.getByRole('textbox', { name: 'Participante #2 da faixa #1' }).fill('Fulano');
    await tocar(f1.getByRole('button', { name: 'Remover participante #1 da faixa #1' }));
    await page.waitForTimeout(200);
    checar((await f1.locator('button[aria-label^="Remover participante"]').count()) === 4, 'remover tira um participante');
    checar((await add.count()) === 1, 'com 4, "Adicionar participante" volta');
    checar((await f1.getByRole('textbox', { name: 'Participante #1 da faixa #1' }).inputValue()) === 'Fulano', 'remover o primeiro deixa o segundo no lugar');
    checar((await tela.locator('[data-faixa="2"]').locator('button[aria-label^="Remover participante"]').count()) === 0, 'participantes da faixa 1 não vazam para a faixa 2');

    // letra, tópico, foco
    const letra = f1.getByRole('textbox', { name: 'Letra da faixa #1' });
    checar((await letra.getAttribute('placeholder')) === 'Letra da música (opcional)', 'placeholder da letra');
    await letra.fill('la la la');
    const topico = f1.getByRole('checkbox');
    checar((await f1.innerText()).includes('Abrir tópico próprio pra essa faixa no fórum (senão ela fica só dentro do álbum)'), 'texto da caixa de tópico');
    checar((await f1.locator('[data-bloco="foco"]').count()) === 0, 'sem tópico, não pede foco');
    await topico.check();
    await page.waitForTimeout(200);
    checar((await f1.locator('[data-bloco="foco"]').count()) === 1, 'inédita + tópico + tipo ≠ TRACKLIST ALBUM: pede o foco');
    // ATENÇÃO (armadilha medida neste roteiro): `innerText` devolve o texto JÁ TRANSFORMADO pelo
    // CSS. Este rótulo tem `uppercase`, então innerText dá "FOCO DO LANÇAMENTO" e um
    // includes('Foco do lançamento') falha mesmo com a tela certa. Para rótulo com uppercase,
    // use `textContent` (texto do DOM, sem a transformação).
    checar(((await f1.locator('[data-bloco="foco"]').textContent()) || '').includes('Foco do lançamento'), 'o bloco se chama "Foco do lançamento"');
    // voltar para TRACKLIST ALBUM tira o foco
    await tocar(f1.getByRole('button', { name: 'Editar tipo de single da faixa #1' }));
    await page.getByRole('dialog', { name: 'Tipo de single' }).locator('[data-opcao="TRACKLIST ALBUM"]').click();
    await page.waitForTimeout(600);
    checar((await f1.locator('[data-bloco="foco"]').count()) === 0, 'tipo TRACKLIST ALBUM: o foco some');
    // faixas vizinhas continuam intocadas
    checar((await tela.locator('[data-faixa="2"]').getByRole('textbox', { name: 'Título da faixa #2' }).inputValue()) === '', 'a faixa 2 não herdou nada da 1');

    // ---- alternar limpa o título
    await tocar(f1.getByRole('button', { name: 'Música Não Existente' }));
    await page.waitForTimeout(250);
    checar((await f1.getAttribute('data-lado')) === 'existente', 'o botão vira a faixa para "Música Existente"');
    checar((await f1.getByRole('button', { name: 'Música Existente' }).count()) === 1, 'o botão passa a dizer "Música Existente"');
    checar((await f1.locator('[data-titulo-escolhido]').count()) === 0, 'virar limpa o título digitado');
    const busca = f1.getByRole('textbox', { name: /Buscar música já lançada/ });
    checar((await busca.getAttribute('placeholder')) === 'Busque a música já lançada nos charts...', 'placeholder da busca nos charts');
    checar((await f1.locator('[data-resultados]').count()) === 0, 'busca vazia não mostra lista');

    // ---- existente: busca com resultado (só artistas do jogador) e sem resultado
    await busca.fill('hit');
    await page.waitForTimeout(250);
    const res = await f1.locator('[data-resultado]').evaluateAll((els) => els.map((x) => x.getAttribute('data-resultado')));
    checar(JSON.stringify(res) === JSON.stringify([`${ARTISTA} - Hit Um`, `${ARTISTA} - Hit Dois`]), `a busca "hit" acha os 2 do jogador (veio ${res})`);
    await busca.fill('alheia');
    await page.waitForTimeout(250);
    checar((await f1.locator('[data-resultado]').count()) === 0, 'música de artista que não é do jogador não aparece');
    checar((await f1.innerText()).includes('Nenhuma música encontrada nos charts.'), 'sem resultado: "Nenhuma música encontrada nos charts."');
    await busca.fill('lote');
    await page.waitForTimeout(250);
    checar((await f1.locator('[data-resultado]').count()) === 20, 'no máximo 20 resultados (25 batem)');
    await busca.fill('HIT UM');
    await page.waitForTimeout(250);
    checar((await f1.locator('[data-resultado]').count()) === 1, 'a busca não diferencia maiúsculas');
    await tocar(f1.locator('[data-resultado]').first());
    await page.waitForTimeout(250);
    checar((await f1.locator('[data-titulo-escolhido]').innerText()) === `${ARTISTA} - Hit Um`, 'escolher mostra o título escolhido');
    checar((await f1.locator('[data-resultados]').count()) === 0 && (await f1.getByRole('textbox').count()) === 0, 'escolhido: some a busca');
    await tocar(f1.getByRole('button', { name: 'Trocar', exact: true }));
    await page.waitForTimeout(250);
    checar((await f1.locator('[data-titulo-escolhido]').count()) === 0 && (await busca.inputValue()) === '', '"Trocar" limpa título e busca e volta ao campo de busca');

    // escolher e virar para inédita: o título escolhido não vaza para o campo de título
    await busca.fill('dois');
    await tocar(f1.locator('[data-resultado]').first());
    await tocar(f1.getByRole('button', { name: 'Música Existente' }));
    await page.waitForTimeout(250);
    checar((await f1.getByRole('textbox', { name: 'Título da faixa #1' }).inputValue()) === '', 'virar para inédita limpa o título escolhido');
    checar(await tela.evaluate((t) => t.scrollWidth <= t.clientWidth + 1), 'nada estoura a largura da tela');
    checar(erros.length === 0, `sem erro de JavaScript${erros.length ? ' — ' + erros[0] : ''}`);
    await ctx.close();
  }

  // falha ao carregar os charts: erro visível com "tentar de novo", não lista vazia muda
  {
    const quebrado = { ...DADOS_CHART, '/api/gestao/musicas-em-chart': { success: false } };
    const { page, ctx, tela } = await abrirTela(tema, '/empire-play/gestao?tab=album', quebrado);
    const f1 = tela.locator('[data-faixa="1"]');
    await tocar(f1.getByRole('button', { name: 'Música Não Existente' }));
    await page.waitForTimeout(400);
    checar((await f1.innerText()).toLowerCase().includes('tentar'), 'charts que falham ao carregar mostram o erro com opção de tentar de novo');
    await ctx.close();
  }

  // 320 px: rótulos longos inteiros, nada estoura
  {
    const { page, ctx, tela } = await abrirTela(tema, '/empire-play/gestao?tab=album', DADOS_CHART, null, 320);
    const f1 = tela.locator('[data-faixa="1"]');
    const medir = (loc) => loc.evaluate((b) => {
      const r = b.getBoundingClientRect();
      const filhos = [...b.querySelectorAll('*')].filter((x) => x.children.length === 0);
      return { dentro: r.left >= 0 && r.right <= window.innerWidth + 0.5, cortado: filhos.some((x) => x.scrollWidth > x.clientWidth + 1 || getComputedStyle(x).textOverflow === 'ellipsis') };
    });
    let m = await medir(f1.locator('[data-alternar]'));
    checar(m.dentro && !m.cortado, '320 px: "Música Não Existente" cabe inteiro no botão');
    await tocar(f1.getByRole('button', { name: 'Editar tipo de single da faixa #1' }));
    const folha = page.getByRole('dialog', { name: 'Tipo de single' });
    await folha.waitFor({ timeout: 5000 }).catch(() => {});
    const cortadas = await folha.locator('[data-opcao]').evaluateAll((els) => els.filter((b) => { const r = b.lastElementChild; return r.scrollWidth > r.clientWidth + 1; }).map((b) => b.getAttribute('data-opcao')));
    checar(cortadas.length === 0, `320 px: PÓS-ÁLBUM REMIX e LEAD SINGLE REMIX inteiros na folha (cortadas: ${cortadas})`);
    await folha.locator('[data-opcao="LEAD SINGLE REMIX"]').click();
    await page.waitForTimeout(600);
    const linha = await f1.locator('b', { hasText: 'LEAD SINGLE REMIX' }).first().evaluate((b) => b.scrollWidth <= b.clientWidth + 1);
    checar(linha, '320 px: o valor "LEAD SINGLE REMIX" aparece inteiro na linha da faixa');
    await tocar(f1.getByRole('checkbox'));
    m = await medir(f1.locator('[data-bloco="foco"]'));
    checar(m.dentro, '320 px: o foco cabe na tela');
    await tocar(f1.getByRole('button', { name: 'Música Não Existente' }));
    await page.waitForTimeout(250);
    m = await medir(f1.locator('[data-alternar]'));
    checar(m.dentro && !m.cortado, '320 px: "Música Existente" cabe inteiro no botão');
    await f1.getByRole('textbox', { name: /Buscar música já lançada/ }).fill('lote');
    await page.waitForTimeout(250);
    checar(await tela.evaluate((t) => t.scrollWidth <= t.clientWidth + 1), '320 px: nada estoura a largura da tela');
    await ctx.close();
  }
}
for (const tema of TEMAS) await secaoFaixa(tema);

await browser.close();
if (falhas.length) {
  console.log(`\n${falhas.length} FALHA(S):`);
  for (const f of falhas) console.log(`  - ${f}`);
  process.exit(1);
}
console.log(`\nTUDO OK: ${oks} verificações — a tela nova só aparece onde deve (Registrar e Retroativo; Substituir fica na de hoje) a seção O álbum e o editor de faixa (inédita e existente) funcionam, nos temas: ${TEMAS.join(', ')}.`);
