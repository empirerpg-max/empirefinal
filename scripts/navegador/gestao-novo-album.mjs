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

await browser.close();
if (falhas.length) {
  console.log(`\n${falhas.length} FALHA(S):`);
  for (const f of falhas) console.log(`  - ${f}`);
  process.exit(1);
}
console.log(`\nTUDO OK: ${oks} verificações — a tela nova só aparece onde deve (Registrar e Retroativo; Substituir fica na de hoje) e a seção O álbum funciona, nos temas: ${TEMAS.join(', ')}.`);
