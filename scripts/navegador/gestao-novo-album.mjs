// Fase 8, entrega 3a: a tela "Novo álbum" do Beta (modo Registrar).
//
// Prova o que nenhuma catraca de código vê:
//   1. no Beta, /empire-play/gestao?tab=album e ?tab=album&acao=retroativo abrem a tela NOVA;
//   2. ?tab=album&acao=substituir abre a nova JÁ NO MODO SUBSTITUIR (entrega 3b: os dois modos
//      passaram a morar na mesma tela, e a trava `substituindo` da rota deixou de existir);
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
  // 3b: o Substituir agora É a tela nova, e abre com o modo já escolhido. O `modo` é conferido
  // no roteiro próprio do Substituir; aqui basta que a tela nova apareça.
  await olhar({ tema, versao: 'beta', url: '/empire-play/gestao?tab=album&acao=substituir', esperaNova: true, nota: 'Criar > Substituir nos Charts: a tela nova, no modo Substituir' });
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
    checar((await publicar.count()) === 1 && !(await publicar.isDisabled()), 'o botão Publicar existe e está habilitado');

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

// ---- Tarefas 7 e 8: quantidade, multidisco, capa e encartes --------------------------------------
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

async function secaoQuantidade(tema) {
  const pre = `${tema.padEnd(6)} Quantidade`;
  const checar = (ok, msg) => { if (ok) { oks++; console.log(`OK   ${pre}  ${msg}`); } else falhas.push(`${pre}: ${msg}`); };
  const { page, ctx, erros, tela } = await abrirTela(tema);
  const menos = tela.getByRole('button', { name: 'Diminuir quantidade de faixas' });
  const mais = tela.getByRole('button', { name: 'Aumentar quantidade de faixas' });
  const campo = tela.getByRole('spinbutton', { name: /Quantidade de Faixas/ });
  const nFaixas = () => tela.locator('[data-faixa]').count();
  const rotulo = () => tela.locator('[data-bloco="quantidade"] span').first().innerText();

  checar((await rotulo()).toLowerCase().includes('quantidade de faixas (3)'), 'o rótulo mostra "Quantidade de Faixas (3)"');
  const alvo = await menos.evaluate((b) => { const r = b.getBoundingClientRect(); return [r.width, r.height]; });
  checar(alvo[0] >= 44 && alvo[1] >= 44, `o botão − tem alvo de toque de 44 px (veio ${alvo})`);

  // preenche as faixas 1 e 2 (áudio e letra) para provar que mudar a quantidade não apaga
  const f1 = tela.locator('[data-faixa="1"]');
  const f2 = tela.locator('[data-faixa="2"]');
  await f1.getByRole('textbox', { name: 'Título da faixa #1' }).fill('Primeira');
  await f1.getByRole('textbox', { name: 'Letra da faixa #1' }).fill('letra um');
  await f1.locator('input[type="file"]').setInputFiles({ name: 'um.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('x') });
  await f2.getByRole('textbox', { name: 'Letra da faixa #2' }).fill('letra dois');

  await tocar(mais);
  await page.waitForTimeout(150);
  checar((await nFaixas()) === 4 && (await campo.inputValue()) === '4', '+ sobe para 4 faixas');
  checar((await f1.getByRole('textbox', { name: 'Letra da faixa #1' }).inputValue()) === 'letra um', 'subir a quantidade NÃO apaga a letra da faixa 1');
  checar((await f1.innerText()).includes('Selecionado: um.mp3'), 'subir a quantidade NÃO apaga o áudio da faixa 1');
  checar((await f2.getByRole('textbox', { name: 'Letra da faixa #2' }).inputValue()) === 'letra dois', 'subir a quantidade NÃO apaga a letra da faixa 2');
  await tocar(menos);
  await tocar(menos);
  await page.waitForTimeout(150);
  checar((await nFaixas()) === 2, '− duas vezes desce para 2 faixas');
  checar((await f1.getByRole('textbox', { name: 'Título da faixa #1' }).inputValue()) === 'Primeira', 'descer a quantidade mantém o título da faixa 1');
  checar((await f1.innerText()).includes('Selecionado: um.mp3') && (await f2.getByRole('textbox', { name: 'Letra da faixa #2' }).inputValue()) === 'letra dois', 'descer a quantidade mantém áudio e letra das faixas que ficam');

  // limite inferior
  await tocar(menos);
  await page.waitForTimeout(150);
  checar((await nFaixas()) === 1 && (await menos.isDisabled()), 'o − para em 1 e fica desabilitado');
  checar(!(await mais.isDisabled()), 'em 1, o + está habilitado');
  // campo digitável
  await campo.fill('5');
  await page.waitForTimeout(150);
  checar((await nFaixas()) === 5, 'digitar 5 no campo mostra 5 faixas');
  checar((await f1.getByRole('textbox', { name: 'Letra da faixa #1' }).inputValue()) === 'letra um', 'digitar a quantidade também preserva a letra');
  checar(!(await menos.isDisabled()) && !(await mais.isDisabled()), 'no meio, os dois botões estão habilitados');
  // limite superior
  await campo.fill('29');
  await page.waitForTimeout(150);
  await tocar(mais);
  await page.waitForTimeout(150);
  checar((await nFaixas()) === 30 && (await mais.isDisabled()), 'o + para em 30 e fica desabilitado');
  // divergência autorizada pelo dono (17/12): o teto de 30 vale também no campo digitável
  await campo.fill('99');
  await page.waitForTimeout(200);
  checar((await nFaixas()) === 30 && (await campo.inputValue()) === '30', 'digitando 99 o campo resulta em 30 faixas (teto também ao digitar)');
  await campo.fill('2');
  await page.waitForTimeout(150);
  checar((await nFaixas()) === 2, 'digitar 2 volta para 2 faixas');
  checar(erros.length === 0, `sem erro de JavaScript${erros.length ? ' — ' + erros[0] : ''}`);
  await ctx.close();
}

async function secaoMultidisco(tema) {
  const pre = `${tema.padEnd(6)} Multidisco`;
  const checar = (ok, msg) => { if (ok) { oks++; console.log(`OK   ${pre}  ${msg}`); } else falhas.push(`${pre}: ${msg}`); };
  const { page, ctx, tela } = await abrirTela(tema);
  const trazDisco = async () => ({
    campos: await tela.locator('[data-disco-faixa]').count(),
    cabecalhos: await tela.locator('[data-cabecalho-disco]').count(),
    ajuda: await tela.locator('[data-ajuda="multidisco"]').count(),
  });
  for (const t of ['Álbum', 'EP']) {
    await tocar(tela.locator(`[data-tipo="${t}"]`));
    await page.waitForTimeout(150);
    const d = await trazDisco();
    checar(d.campos === 0 && d.cabecalhos === 0 && d.ajuda === 0, `em ${t} nada de disco aparece`);
  }
  for (const t of ['Deluxe', 'Edição Especial']) {
    await tocar(tela.locator(`[data-tipo="${t}"]`));
    await page.waitForTimeout(150);
    const d = await trazDisco();
    checar(d.campos === 3 && d.cabecalhos === 1 && d.ajuda === 1, `em ${t}: campo "Disco desta faixa" por faixa, 1 cabeçalho e o texto de ajuda`);
  }
  checar(((await tela.locator('[data-ajuda="multidisco"]').innerText()).includes('a posição reinicia em 1 a cada disco')), 'o texto de ajuda explica que a posição reinicia em 1 a cada disco');
  checar(((await tela.locator('[data-cabecalho-disco="1"]').innerText()).toLowerCase().includes('disco 1')), 'o primeiro cabeçalho é "Disco 1"');
  const d3 = tela.locator('#novo-album-disco-2');
  checar((await d3.getAttribute('max')) === '20' && (await d3.getAttribute('min')) === '1', 'o campo de disco vai de 1 a 20');
  await d3.fill('2');
  await page.waitForTimeout(150);
  checar((await tela.locator('[data-cabecalho-disco]').count()) === 2 && (await tela.locator('[data-cabecalho-disco="2"]').count()) === 1, 'faixa 3 no disco 2: aparece o cabeçalho "Disco 2"');
  await tela.locator('#novo-album-disco-1').fill('2');
  await page.waitForTimeout(150);
  checar((await tela.locator('[data-cabecalho-disco]').count()) === 2, 'faixas 2 e 3 no disco 2: continua com 2 cabeçalhos (Disco 1 e Disco 2)');
  await tela.locator('#novo-album-disco-0').fill('3');
  await page.waitForTimeout(150);
  const cab = await tela.locator('[data-cabecalho-disco]').evaluateAll((els) => els.map((x) => x.getAttribute('data-cabecalho-disco')));
  checar(JSON.stringify(cab) === JSON.stringify(['3', '2']), `cabeçalhos na troca de disco: 3 e 2 (veio ${cab})`);
  // não apaga o que está preenchido ao trocar de tipo
  await tela.locator('[data-faixa="1"]').getByRole('textbox', { name: 'Título da faixa #1' }).fill('Guardada');
  await tocar(tela.locator('[data-tipo="EP"]'));
  await page.waitForTimeout(150);
  const d = await trazDisco();
  checar(d.campos === 0 && d.cabecalhos === 0 && d.ajuda === 0, 'voltar para EP some com campos, cabeçalhos e ajuda');
  checar((await tela.locator('[data-faixa="1"]').getByRole('textbox', { name: 'Título da faixa #1' }).inputValue()) === 'Guardada', 'trocar o tipo não apaga o título da faixa');
  await ctx.close();
}

async function secaoArquivos(tema) {
  const pre = `${tema.padEnd(6)} Capa e encartes`;
  const checar = (ok, msg) => { if (ok) { oks++; console.log(`OK   ${pre}  ${msg}`); } else falhas.push(`${pre}: ${msg}`); };
  const { page, ctx, erros, tela } = await abrirTela(tema);
  const capa = tela.locator('[data-bloco="capa"]');
  const enc = tela.locator('[data-bloco="encartes"]');
  checar((await capa.locator('img').count()) === 0, 'sem arquivo, a capa não tem prévia');
  checar((await capa.innerText()).toLowerCase().includes('capa do álbum') && (await capa.innerText()).includes('Selecione a Capa'), 'rótulo "Capa do Álbum" e botão "Selecione a Capa"');
  await capa.locator('input[type="file"]').setInputFiles({ name: 'capa.png', mimeType: 'image/png', buffer: PNG });
  await page.waitForTimeout(250);
  checar((await capa.locator('img').count()) === 1 && ((await capa.locator('img').getAttribute('src')) || '').startsWith('blob:'), 'escolher a capa mostra a prévia');
  const link = capa.getByRole('textbox', { name: 'Link da capa do álbum' });
  checar((await link.getAttribute('placeholder')) === 'Ou cole o link da capa (Drive) aqui', 'placeholder do link da capa');
  await link.fill('https://drive.google.com/file/d/abc/view');
  checar((await link.inputValue()) === 'https://drive.google.com/file/d/abc/view', 'o campo de link aceita texto');
  checar((await capa.locator('img').count()) === 1, 'o link não derruba a prévia do arquivo');
  checar((await enc.locator('input[type="file"]').getAttribute('multiple')) !== null, 'o campo de encartes aceita VÁRIOS arquivos');
  checar((await enc.locator('[data-contagem-encartes]').count()) === 0, 'sem encartes, não há contagem');
  checar((await enc.innerText()).includes('Selecione os Encartes (Fotos)'), 'botão "Selecione os Encartes (Fotos)"');
  await enc.locator('input[type="file"]').setInputFiles([
    { name: 'a.png', mimeType: 'image/png', buffer: PNG },
    { name: 'b.png', mimeType: 'image/png', buffer: PNG },
    { name: 'c.png', mimeType: 'image/png', buffer: PNG },
  ]);
  await page.waitForTimeout(250);
  checar(((await enc.locator('[data-contagem-encartes]').innerText()) || '').trim() === '3 encarte(s) selecionado(s)', 'escolher 3 encartes mostra "3 encarte(s) selecionado(s)"');
  checar(erros.length === 0, `sem erro de JavaScript${erros.length ? ' — ' + erros[0] : ''}`);
  await ctx.close();
}

async function secao320(tema) {
  const pre = `${tema.padEnd(6)} 320 px (quantidade/disco/arquivos)`;
  const checar = (ok, msg) => { if (ok) { oks++; console.log(`OK   ${pre}  ${msg}`); } else falhas.push(`${pre}: ${msg}`); };
  const { page, ctx, tela } = await abrirTela(tema, '/empire-play/gestao?tab=album', DADOS, null, 320);
  await tocar(tela.locator('[data-tipo="Deluxe"]'));
  await page.waitForTimeout(200);
  const medir = (loc) => loc.evaluate((b) => {
    const r = b.getBoundingClientRect();
    const folhas = [b, ...b.querySelectorAll('*')].filter((x) => x.children.length === 0 && (x.textContent || '').trim());
    return { dentro: r.left >= 0 && r.right <= window.innerWidth + 0.5, cortado: folhas.some((x) => x.scrollWidth > x.clientWidth + 1 || getComputedStyle(x).textOverflow === 'ellipsis') };
  });
  for (const [loc, nome] of [
    [tela.locator('[data-bloco="quantidade"]'), 'a quantidade'],
    [tela.locator('[data-ajuda="multidisco"]'), 'o texto de ajuda do multidisco'],
    [tela.locator('[data-disco-faixa="1"]'), '"Disco desta faixa"'],
    [tela.locator('[data-bloco="capa"]'), 'a capa'],
    [tela.locator('[data-bloco="encartes"]'), 'os encartes ("Selecione os Encartes (Fotos)")'],
  ]) {
    const m = await medir(loc);
    checar(m.dentro && !m.cortado, `${nome} cabe na tela, sem rótulo cortado`);
  }
  const botao = await tela.locator('[data-bloco="encartes"] label[for="novo-album-encartes"]').evaluate((l) => {
    const r = l.getBoundingClientRect();
    const t = l.querySelector('span');
    return { dentro: r.right <= window.innerWidth + 0.5 && r.left >= 0, texto: t.scrollWidth <= t.clientWidth + 1 };
  });
  checar(botao.dentro && botao.texto, 'o botão de encartes não deixa o texto escapar');
  checar(await tela.evaluate((t) => t.scrollWidth <= t.clientWidth + 1), 'nada estoura a largura da tela');
  await ctx.close();
}
for (const tema of TEMAS) { await secaoQuantidade(tema); await secaoMultidisco(tema); await secaoArquivos(tema); await secao320(tema); }

// ============================================================================================
// Tarefa 9 — retroativo, material antigo, folha de confirmação e o Publicar de verdade.
// ============================================================================================
const json = (corpo, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
const novoReg = () => ({ uploads: 0, album: [], focos: [], extras: [] });

/** Rotas do envio e do cadastro; tudo que o app manda fica gravado em `reg`. */
function rotasPublicar(reg, o = {}) {
  return async (pg) => {
    await pg.route('**/api/gestao/upload', async (r) => {
      reg.uploads++;
      if (o.uploadFalha) return r.fulfill(json({ success: false, error: 'disco cheio no Drive' }, 500));
      await r.fulfill(json({ success: true, data: { fileUrl: `https://drive/arq${reg.uploads}.jpg` } }));
    });
    await pg.route('**/api/gestao/album', async (r) => {
      if (r.request().method() !== 'POST') return r.fallback();
      reg.album.push(JSON.parse(r.request().postData() || '{}'));
      if (o.atrasoPost) await new Promise((ok) => setTimeout(ok, o.atrasoPost));
      await r.fulfill(o.resposta || json({ success: true, data: { codigoUnico: 'EMP010', faixasIneditasEsperadas: 3, faixasIneditasGravadas: 3, codigosFaixasIneditas: [] } }));
    });
    await pg.route('**/api/musica-foco', async (r) => {
      reg.focos.push(JSON.parse(r.request().postData() || '{}'));
      await r.fulfill(o.focoFalha ? json({ success: false, error: 'sem foco' }, 500) : json({ success: true }));
    });
  };
}

async function secaoPublicar(tema) {
  const pre = `${tema.padEnd(6)} Publicar`;
  const checar = (ok, msg) => { if (ok) { oks++; console.log(`OK   ${pre}  ${msg}`); } else falhas.push(`${pre}: ${msg}`); };
  const publicar = (tela) => tela.getByRole('button', { name: /^Publica(r|ndo…)$/ });
  const folhaConfirmar = (page) => page.getByRole('dialog', { name: 'Confirmar publicação' });
  const abrirResumo = async (page, tela) => {
    await tocar(publicar(tela)).catch(() => {});
    await folhaConfirmar(page).waitFor({ timeout: 5000 }).catch(() => {});
  };
  /**
   * Clica "Publicar agora" e espera o trabalho TERMINAR — a condição, não um tempo fixo.
   *
   * Por que: o envio tem progresso real (capa + encartes, com a porcentagem de cada um), e as
   * esperas por tempo que havia aqui passaram com a máquina folgada e reprovaram em 18/12 com o
   * app CERTO, pegando a tela ainda em "Enviando o encarte 2 de 2 67%" — o mesmo erro de medir a
   * velocidade do contêiner em vez do app que o aprendizado 62 registra. Terminou quando o
   * recado parado na tela não é mais de progresso: ou veio o sucesso (`status`), ou veio o erro
   * (`alert`). Os `waitForTimeout` que seguem cada chamada viram só margem.
   */
  const confirmar = async (page) => {
    await folhaConfirmar(page).getByRole('button', { name: 'Publicar agora' }).click().catch(() => {});
    await page
      .waitForFunction(
        () => {
          const recado = document.querySelector('[role="status"]');
          if (recado && /Enviando|Gravando|Publicando|%/.test(recado.textContent || '')) return false;
          return Boolean(recado || document.querySelector('[role="alert"]'));
        },
        undefined,
        { timeout: 20000 },
      )
      .catch(() => {});
  };
  /**
   * JSON com as chaves em ordem alfabética, em qualquer profundidade.
   *
   * Sem isto a comparação dava falso positivo: `JSON.stringify` respeita a ordem em que as
   * chaves foram criadas, e o payload monta a faixa numa ordem (num, disco, inedita, titulo,
   * tipoSingle, ...) enquanto o esperado monta noutra (o `...extra` do faixaPadrao entra por
   * último). Mesmos campos, mesmos valores, textos diferentes.
   */
  const estavel = (v) => {
    if (Array.isArray(v)) return `[${v.map(estavel).join(',')}]`;
    if (v && typeof v === 'object') {
      return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${estavel(v[k])}`).join(',')}}`;
    }
    return JSON.stringify(v);
  };
  const diferencas = (corpo, esperado) => {
    const chaves = [...new Set([...Object.keys(esperado), ...Object.keys(corpo)])];
    return chaves.filter((k) => estavel(corpo[k]) !== estavel(esperado[k]));
  };
  const rel = (difs, corpo) => (difs.length ? ' — diferem: ' + difs.map((k) => `${k}=${JSON.stringify(corpo[k])}`).join(', ') : '');
  const abrirT = async (extra, url = '/empire-play/gestao?tab=album') => abrirTela(tema, url, DADOS, extra);
  /** Preenche título e as 3 faixas (inédita + link). `titulo` null deixa o título do álbum como está. */
  const preencher = async (tela, titulo = 'Meu Álbum', n = 3) => {
    if (titulo !== null) await tela.getByRole('textbox', { name: 'Título do Álbum' }).fill(titulo);
    for (let i = 1; i <= n; i++) {
      const f = tela.locator(`[data-faixa="${i}"]`);
      await f.getByRole('textbox', { name: `Título da faixa #${i}` }).fill(`Inedita ${i}`);
      await f.getByRole('textbox', { name: `Link do áudio da faixa #${i}` }).fill(`https://youtu.be/a${i}`);
    }
  };
  const faixaPadrao = (i, extra = {}) => ({
    num: i, disco: 1, inedita: true, titulo: `Inedita ${i}`, participantes: [], mediaUrl: `https://youtu.be/a${i}`, ...extra,
  });

  // Cena 1 — corpo campo a campo, folha, foco, aviso de faixa não gravada, limpeza parcial
  {
    const reg = novoReg();
    const resposta = json({ success: true, data: {
      codigoUnico: 'EMP010', faixasIneditasEsperadas: 3, faixasIneditasGravadas: 2,
      codigosFaixasIneditas: [{ num: 1, disco: 1, titulo: 'Inedita 1', codigoUnico: 'EMP011' }],
    } });
    const { page, ctx, erros, tela } = await abrirT(rotasPublicar(reg, { resposta }));
    checar(!(await publicar(tela).isDisabled()), 'o botão Publicar existe e está habilitado');
    await preencher(tela);
    const f1 = tela.locator('[data-faixa="1"]');
    await tocar(f1.getByRole('button', { name: 'Editar tipo de single da faixa #1' }));
    await page.getByRole('dialog', { name: 'Tipo de single' }).locator('[data-opcao="LEAD SINGLE"]').click();
    await page.waitForTimeout(600);
    await tocar(f1.getByRole('button', { name: 'Editar tipo de música da faixa #1' }));
    const folhaM = page.getByRole('dialog', { name: 'Tipo de música' });
    await folhaM.waitFor({ timeout: 5000 }).catch(() => {});
    const tipoMusica = await folhaM.locator('[data-opcao]').nth(1).getAttribute('data-opcao');
    await folhaM.locator('[data-opcao]').nth(1).click();
    await page.waitForTimeout(600);
    await tocar(f1.getByRole('button', { name: 'Adicionar participante' }));
    await f1.getByRole('textbox', { name: 'Participante #1 da faixa #1' }).fill('Fulano');
    await f1.getByRole('textbox', { name: 'Letra da faixa #1' }).fill('la la la');
    await f1.getByRole('checkbox').check();
    await page.waitForTimeout(200);
    // O foco da faixa de álbum é o <select> do FocoSelect renderizado DIRETO na faixa
    // (aria-label "Foco do lançamento"), não a folha com botão "Editar" que a Nova música usa.
    await f1.getByRole('combobox', { name: 'Foco do lançamento' }).selectOption('GLOBAL');
    await page.waitForTimeout(600);
    await tela.locator('#novo-album-capa').setInputFiles({ name: 'capa.png', mimeType: 'image/png', buffer: PNG });
    await tela.locator('#novo-album-encartes').setInputFiles([
      { name: 'a.png', mimeType: 'image/png', buffer: PNG },
      { name: 'b.png', mimeType: 'image/png', buffer: PNG },
    ]);
    await page.waitForTimeout(300);

    await abrirResumo(page, tela);
    const folha = folhaConfirmar(page);
    const txt = await folha.innerText().catch(() => '');
    for (const r of ['Artista do Álbum', 'Título do Álbum', 'Tipo', 'Quantidade de faixas', 'Faixa #1', 'Faixa #3']) checar(txt.includes(r), `o resumo mostra "${r}"`);
    checar(txt.includes('Artista Teste') && txt.includes('Meu Álbum') && txt.includes('Inedita 1 (inédita) (sai como single)'), 'o resumo traz artista, título e a faixa 1 "(sai como single)"');
    checar((await folha.locator('[data-aviso="confirmar"]').count()) === 0, 'sem retroativo, a folha não tem aviso');
    checar((await folha.getByRole('button', { name: 'Publicar agora' }).count()) === 1 && (await folha.getByRole('button', { name: 'Voltar e revisar' }).count()) === 1, 'a folha tem "Publicar agora" e "Voltar e revisar"');
    await folha.getByRole('button', { name: 'Voltar e revisar' }).click();
    await page.waitForTimeout(500);
    checar((await folhaConfirmar(page).count()) === 0 && reg.album.length === 0 && reg.uploads === 0, '"Voltar e revisar" fecha sem publicar nem enviar nada');
    await abrirResumo(page, tela);
    await confirmar(page);
    await page.waitForTimeout(2500);
    checar(reg.album.length === 1, `"Publicar agora" manda 1 POST em /api/gestao/album (veio ${reg.album.length})`);
    checar(reg.uploads === 3, `sobem 3 arquivos (capa + 2 encartes), na ordem (veio ${reg.uploads})`);
    const { nomeJogador, jogadorId, ...corpo } = reg.album[0] || {};
    const esperado = {
      tituloAlbum: 'Meu Álbum', artistaAlbum: ARTISTA, tipoAlbum: 'Álbum',
      capaUrl: 'https://drive/arq1.jpg', encartesUrls: ['https://drive/arq2.jpg', 'https://drive/arq3.jpg'],
      faixas: [
        faixaPadrao(1, { tipoSingle: 'LEAD SINGLE', tipoMusica, participantes: ['Fulano'], letra: 'la la la', abrirTopico: true }),
        faixaPadrao(2), faixaPadrao(3),
      ],
    };
    const difs = diferencas(corpo, esperado);
    checar(difs.length === 0, `o corpo do POST bate campo a campo${rel(difs, corpo)}`);
    checar(typeof nomeJogador === 'string' && nomeJogador.length > 0 && typeof jogadorId === 'string', `nomeJogador (${nomeJogador}) e jogadorId vão no corpo`);
    checar(!('dataLancamento' in corpo), 'sem retroativo, dataLancamento NÃO vai no corpo');
    checar(reg.focos.length === 1 && reg.focos[0].codigo === 'EMP011' && reg.focos[0].pais === 'GLOBAL', `o foco da faixa 1 é gravado no código único dela (${JSON.stringify(reg.focos)})`);
    const ok = await tela.getByRole('status').innerText().catch(() => '');
    checar(ok.includes('Álbum e faixas publicados com sucesso!'), `mensagem de sucesso (${ok.replace(/\n/g, ' ').slice(0, 60)})`);
    checar(ok.includes('ATENÇÃO: 1 de 3 faixa(s) inédita(s) não foram gravadas'), 'o aviso de faixa inédita não gravada aparece (esperadas 3, gravadas 2)');
    checar((await tela.getByRole('alert').count()) === 0, 'foco gravado: nenhum erro');
    // limpeza PARCIAL
    checar((await tela.getByRole('textbox', { name: 'Título do Álbum' }).inputValue()) === '', 'limpa: o título');
    checar((await tela.locator('[data-bloco="capa"] img').count()) === 0 && (await tela.getByRole('textbox', { name: 'Link da capa do álbum' }).inputValue()) === '', 'limpa: a capa (prévia e link)');
    checar((await tela.locator('[data-contagem-encartes]').count()) === 0, 'limpa: os encartes');
    checar((await tela.innerText()).includes(ARTISTA), 'NÃO limpa: o artista');
    checar((await tela.locator('[data-faixa]').count()) === 3 && (await f1.getByRole('textbox', { name: 'Título da faixa #1' }).inputValue()) === 'Inedita 1', 'NÃO limpa: a lista de faixas (3 faixas, título da 1ª continua)');
    checar(erros.length === 0, `sem erro de JavaScript${erros.length ? ' — ' + erros[0] : ''}`);
    await ctx.close();
  }

  // Cena 2 — dois toques, um POST
  {
    const reg = novoReg();
    const { page, ctx, erros, tela } = await abrirT(rotasPublicar(reg, { atrasoPost: 1500 }));
    await preencher(tela);
    await abrirResumo(page, tela);
    const agora = folhaConfirmar(page).getByRole('button', { name: 'Publicar agora' });
    await agora.click().catch(() => {});
    await agora.click({ timeout: 800 }).catch(() => {});
    await page.waitForTimeout(300);
    const btn = publicar(tela);
    checar(await btn.isDisabled().catch(() => false), 'o botão Publicar fica desligado enquanto envia');
    checar((await btn.innerText().catch(() => '')).includes('Publicando'), 'o botão diz "Publicando…" enquanto envia');
    await btn.click({ timeout: 800, force: true }).catch(() => {});
    await page.waitForTimeout(2500);
    checar(reg.album.length === 1, `dois toques seguidos mandam 1 POST só (veio ${reg.album.length})`);
    checar(!(await btn.isDisabled().catch(() => true)), 'depois da resposta o botão Publicar volta');
    checar(erros.length === 0, `sem erro de JavaScript (dois toques)${erros.length ? ' — ' + erros[0] : ''}`);
    await ctx.close();
  }

  // Cena 3 — o envio da capa falha: NENHUM POST, mensagem no erro único junto do botão
  {
    const reg = novoReg();
    const { page, ctx, tela } = await abrirT(rotasPublicar(reg, { uploadFalha: true }));
    await preencher(tela);
    await tela.locator('#novo-album-capa').setInputFiles({ name: 'capa.png', mimeType: 'image/png', buffer: PNG });
    await abrirResumo(page, tela);
    await confirmar(page);
    await tela.getByRole('alert').first().waitFor({ timeout: 40000 }).catch(() => {});
    checar(reg.album.length === 0, `envio falhou: zero POST de cadastro (veio ${reg.album.length})`);
    const alertas = await tela.getByRole('alert').allInnerTexts();
    checar(alertas.length === 1 && alertas[0].trim().length > 0, `a tela mostra UM erro (${alertas.join(' | ').slice(0, 90)})`);
    checar((await tela.getByRole('textbox', { name: 'Título do Álbum' }).inputValue()) === 'Meu Álbum', 'o envio que falha não limpa o formulário');
    checar(!(await publicar(tela).isDisabled().catch(() => true)), 'depois da falha o botão Publicar volta');
    await ctx.close();
  }

  // Cena 4 — o POST falha: a mensagem do servidor, sem limpar
  {
    const reg = novoReg();
    const resposta = json({ success: false, error: 'Planilha indisponível' }, 500);
    const { page, ctx, tela } = await abrirT(rotasPublicar(reg, { resposta }));
    await preencher(tela);
    await abrirResumo(page, tela);
    await confirmar(page);
    await page.waitForTimeout(1500);
    const alertas = await tela.getByRole('alert').allInnerTexts();
    checar(reg.album.length === 1 && alertas.length === 1 && alertas[0].includes('Planilha indisponível'), `POST falhou: um erro com a mensagem do servidor (${alertas.join(' | ')})`);
    checar((await tela.getByRole('status').count()) === 0, 'POST falhou: nenhum sucesso');
    checar((await tela.getByRole('textbox', { name: 'Título do Álbum' }).inputValue()) === 'Meu Álbum', 'POST falhou: o formulário não é limpo (dá para tentar de novo)');
    await ctx.close();
  }

  // Cena 5 — foco que não grava: álbum continua publicado, com o aviso de hoje
  {
    const reg = novoReg();
    const resposta = json({ success: true, data: { codigoUnico: 'EMP010', faixasIneditasEsperadas: 3, faixasIneditasGravadas: 3, codigosFaixasIneditas: [{ num: 1, disco: 1, titulo: 'Inedita 1', codigoUnico: 'EMP011' }] } });
    const { page, ctx, tela } = await abrirT(rotasPublicar(reg, { resposta, focoFalha: true }));
    await preencher(tela);
    const f1 = tela.locator('[data-faixa="1"]');
    await tocar(f1.getByRole('button', { name: 'Editar tipo de single da faixa #1' }));
    await page.getByRole('dialog', { name: 'Tipo de single' }).locator('[data-opcao="LEAD SINGLE"]').click();
    await page.waitForTimeout(600);
    await f1.getByRole('checkbox').check();
    await page.waitForTimeout(200);
    // O foco da faixa de álbum é o <select> do FocoSelect renderizado DIRETO na faixa
    // (aria-label "Foco do lançamento"), não a folha com botão "Editar" que a Nova música usa.
    await f1.getByRole('combobox', { name: 'Foco do lançamento' }).selectOption('GLOBAL');
    await page.waitForTimeout(600);
    await abrirResumo(page, tela);
    await confirmar(page);
    await page.waitForTimeout(1500);
    const alertas = await tela.getByRole('alert').allInnerTexts();
    checar(alertas.length === 1 && alertas[0].includes('Música registrada, mas o foco não foi salvo. Defina na edição.'), `foco falhou: o aviso de hoje (${alertas.join(' | ').slice(0, 80)})`);
    checar((await tela.getByRole('status').innerText().catch(() => '')).includes('Álbum e faixas publicados com sucesso!'), 'foco falhou: o álbum continua publicado (sucesso aparece)');
    await ctx.close();
  }

  // Cena 6 — Deluxe de 2 discos: num reinicia em 1 a cada disco
  {
    const reg = novoReg();
    const { page, ctx, tela } = await abrirT(rotasPublicar(reg));
    await tocar(tela.locator('[data-tipo="Deluxe"]'));
    await tela.getByRole('spinbutton', { name: /Quantidade de Faixas/ }).fill('4');
    await page.waitForTimeout(200);
    await preencher(tela, 'Deluxe X', 4);
    await tela.locator('#novo-album-disco-2').fill('2');
    await tela.locator('#novo-album-disco-3').fill('2');
    await page.waitForTimeout(200);
    await abrirResumo(page, tela);
    const txt = await folhaConfirmar(page).innerText().catch(() => '');
    checar(txt.includes('Disco 2 · Faixa #1') && txt.includes('Disco 1 · Faixa #2'), 'o resumo do Deluxe traz "Disco · Faixa #" com a posição dentro do disco');
    await confirmar(page);
    await page.waitForTimeout(1500);
    const corpo = reg.album[0] || {};
    const nums = (corpo.faixas || []).map((f) => `${f.disco}:${f.num}`);
    checar(corpo.tipoAlbum === 'Deluxe' && JSON.stringify(nums) === JSON.stringify(['1:1', '1:2', '2:1', '2:2']), `Deluxe 2 discos: disco:num = ${nums.join(' ')} (esperava 1:1 1:2 2:1 2:2)`);
    await ctx.close();
  }

  // Cena 7 — Retroativo chega LIGADO por ?acao=retroativo; data real; aviso na folha; dataLancamento
  {
    const reg = novoReg();
    const { page, ctx, erros, tela } = await abrirT(rotasPublicar(reg), '/empire-play/gestao?tab=album&acao=retroativo');
    const chave = tela.getByRole('switch', { name: 'Álbum retroativo' });
    checar((await chave.count()) === 1 && (await chave.getAttribute('aria-checked')) === 'true', '?acao=retroativo abre a tela com o retroativo LIGADO');
    const data = tela.locator('input[type="date"]');
    // O `max` é "hoje" PELO RELÓGIO DA PÁGINA, que nos roteiros é fixo (AGORA_PADRAO, 01/12).
    // Comparar com o `new Date()` daqui dava falso positivo assim que a data real passou dele.
    const hojeNaPagina = await page.evaluate(() => new Date().toISOString().slice(0, 10));
    checar((await data.count()) === 1 && (await data.getAttribute('max')) === hojeNaPagina, `ligado: aparece "Data real de lançamento", com máximo = hoje (${hojeNaPagina})`);
    await preencher(tela);
    await abrirResumo(page, tela);
    checar((await folhaConfirmar(page).count()) === 0, 'retroativo sem data: a folha NÃO abre');
    const alertas = await tela.getByRole('alert').allInnerTexts();
    checar(alertas.length === 1 && alertas[0].includes('Informe a data de lançamento do álbum retroativo.'), `retroativo sem data: o erro de hoje (${alertas.join(' | ').slice(0, 70)})`);
    await data.fill('2020-01-02');
    await abrirResumo(page, tela);
    const aviso = await folhaConfirmar(page).locator('[data-aviso="confirmar"]').innerText().catch(() => '');
    checar(aviso.includes('todas as faixas entram como pendentes'), 'retroativo: a folha traz o aviso das faixas pendentes');
    await confirmar(page);
    await page.waitForTimeout(1500);
    checar(reg.album.length === 1 && reg.album[0].dataLancamento === '2020-01-02', `retroativo: dataLancamento 2020-01-02 vai no corpo (${reg.album[0]?.dataLancamento})`);
    checar((await tela.getByRole('status').innerText().catch(() => '')).includes('Álbum retroativo publicado!'), 'retroativo: a mensagem de sucesso é a do retroativo');
    checar((await chave.getAttribute('aria-checked')) === 'false' && (await data.count()) === 0, 'depois de publicar o retroativo desliga e a data some (limpeza parcial)');
    checar(erros.length === 0, `sem erro de JavaScript (retroativo)${erros.length ? ' — ' + erros[0] : ''}`);
    await ctx.close();
  }

  // Cena 8 — Material antigo liga o retroativo e usa a data dele
  {
    const reg = novoReg();
    const { page, ctx, tela } = await abrirT(rotasPublicar(reg));
    const antigo = tela.getByRole('switch', { name: 'Material antigo' });
    checar((await antigo.count()) === 1 && (await antigo.getAttribute('aria-checked')) === 'false', 'o interruptor "Material antigo" começa desligado');
    checar((await tela.locator('input[type="date"]').count()) === 0, 'desligado: sem data');
    await antigo.click();
    await page.waitForTimeout(200);
    checar((await tela.locator('[data-aviso="material-antigo"]').count()) === 1, 'ligado: aparece o aviso do Material Antigo');
    checar((await tela.getByRole('switch', { name: 'Álbum retroativo' }).count()) === 0, 'ligado: o interruptor do retroativo some (ele liga sozinho)');
    const data = tela.locator('input[type="date"]');
    checar((await data.count()) === 1, 'ligado: aparece "Data real de lançamento"');
    await data.fill('2019-05-06');
    await preencher(tela);
    await abrirResumo(page, tela);
    checar((await folhaConfirmar(page).locator('[data-aviso="confirmar"]').count()) === 1, 'material antigo: a folha traz o aviso do retroativo');
    await confirmar(page);
    await page.waitForTimeout(1500);
    checar(reg.album.length === 1 && reg.album[0].dataLancamento === '2019-05-06', `material antigo: dataLancamento = a data dele (${reg.album[0]?.dataLancamento})`);
    checar((await tela.getByRole('status').innerText().catch(() => '')).includes('Álbum retroativo publicado!'), 'material antigo: sucesso do retroativo');
    await ctx.close();
  }
}

for (const tema of TEMAS) { await secaoPublicar(tema); }

await browser.close();
if (falhas.length) {
  console.log(`\n${falhas.length} FALHA(S):`);
  for (const f of falhas) console.log(`  - ${f}`);
  process.exit(1);
}
console.log(`\nTUDO OK: ${oks} verificações — a tela nova aparece onde deve (Registrar, Retroativo e Substituir; música e vídeo são outras telas) a seção O álbum e o editor de faixa (inédita e existente) funcionam, nos temas: ${TEMAS.join(', ')}.`);
