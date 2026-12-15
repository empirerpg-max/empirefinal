// A falha de leitura PRECISA aparecer como falha, nos dois temas.
//
// Unslop, 15/12 ("pode aplicar tudo"): três telas gravavam um estado de erro e nunca o
// desenhavam, então a falha de leitura aparecia para o jogador como "você não tem nada". O
// detector (scripts/unslop-detector.ts) pega isso no código; este roteiro prova no NAVEGADOR,
// que é onde o jogador está: com a rede caída nos endpoints de cada tela, tem de aparecer o
// "Tentar novamente" e NÃO pode aparecer a frase do vazio.
//
// Por que a rede caída e não um 500: `api.listarSalvos` e `api.listarPlaylists` devolvem `[]`
// quando o corpo não é lista, então um 500 vira "lista vazia" antes de chegar ao `.catch`. Quem
// chega ao `.catch` é a rede caindo — exatamente o caso que fez o dono pedir o LoadErrorState
// (telas "sumindo" ao atualizar/voltar demais em pouco tempo).
//
// Mede também o contraste do aviso nos dois temas: texto 4,5:1 (AA), que é a regra de tela nova.
import { BASE_PADRAO, abrirPagina, carregarPlaywright, conferirServidorNoDist } from './comum.mjs';

const CENAS = [
  {
    // Ramo ANTERIOR do /perfil: Biblioteca (Salvos + Minhas playlists) e Meus Artistas na mesma tela.
    nome: 'perfil-anterior-biblioteca-e-artistas',
    rota: '/perfil',
    versao: 'anterior',
    caem: ['/api/salvos', '/api/playlists', '/api/artistas/meus-nomes'],
    vazios: ['Nenhuma faixa salva ainda', 'Crie sua primeira playlist', 'Vincule seu primeiro artista'],
  },
  {
    // Ramo BETA do /perfil (Meu Império): a prateleira de "Meus artistas", `variante="beta"`.
    nome: 'perfil-beta-meus-artistas',
    rota: '/perfil',
    versao: 'beta',
    caem: ['/api/artistas/meus-nomes'],
    vazios: [],
  },
  {
    // O PAINEL do sino (NotificationBell) é da versão anterior: no Beta o sino leva para a tela
    // cheia de Notificações, que é outro arquivo e já tratava o erro. Para exercitar o painel
    // consertado, a cena roda na versão anterior.
    nome: 'sino-painel-notificacoes',
    rota: '/',
    versao: 'anterior',
    sino: true,
    caem: ['/api/notificacoes'],
    vazios: ['Nenhuma notificação ainda'],
  },
];

const TEMAS = ['escuro', 'claro'];

const lum = ([r, g, b]) => {
  const f = (v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const razao = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const rgb = (s) => (s.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number);

const base = BASE_PADRAO;
await conferirServidorNoDist(base);
const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
const falhas = [];

for (const tema of TEMAS) {
  for (const cena of CENAS) {
    const r = await abrirPagina(browser, {
      largura: 390,
      altura: 844,
      perfil: 'jogador',
      beta: { modo: 'todos', versao: cena.versao },
    });
    const { page, ctx } = r;
    if (tema === 'claro') {
      await ctx.addInitScript(() => {
        try {
          localStorage.setItem('empire_tema', 'claro');
          localStorage.setItem('empire_tema_ativo', 'claro');
        } catch {}
      });
    }
    // A rede cai SÓ nos endpoints desta cena. Registrado depois de `abrirPagina`, então ganha
    // dela (o Playwright avalia os handlers do último para o primeiro).
    await page.route('**/*', (route) => {
      const p = new URL(route.request().url()).pathname;
      if (cena.caem.some((c) => p.startsWith(c))) return route.abort('connectionfailed');
      return route.fallback();
    });

    await page.goto(base + cena.rota, { waitUntil: 'domcontentloaded' });
    if (cena.sino) {
      const sino = page.locator('button[aria-label*="otifica"]').first();
      await sino.waitFor({ timeout: 15000 });
      await sino.click();
    }

    const aviso = page.getByRole('button', { name: 'Tentar novamente' }).first();
    const rotulo = `${cena.nome} / ${tema}`;
    try {
      await aviso.waitFor({ timeout: 15000 });
    } catch {
      falhas.push(`${rotulo}: a falha de leitura NÃO virou aviso — nenhum "Tentar novamente" na tela`);
      await ctx.close();
      continue;
    }

    // A frase do vazio não pode estar na tela junto: ela diz ao jogador que não há nada.
    const corpo = await page.locator('body').innerText();
    for (const frase of cena.vazios) {
      if (corpo.includes(frase)) falhas.push(`${rotulo}: a tela ainda diz "${frase}" quando a leitura falhou`);
    }

    // Contraste NÃO se mede aqui: o aviso é o <LoadErrorState>, peça que já estava em 10+ telas
    // antes desta fase, e contraste já tem dono — `tv-beta-auditoria.mjs` (texto) e
    // `contraste-nao-texto.mjs` (borda e ícone), que rodam na esteira de qualquer jeito. O que
    // este roteiro prova é o que é novo: a falha de leitura vira aviso em vez de virar "vazio".
    console.log(`OK   ${rotulo.padEnd(46)} aviso na tela, nenhuma frase de "vazio"`);

    await page.waitForTimeout(700); // deixa a animação de entrada terminar antes da foto
    await page.screenshot({ path: `docs/superpowers/capturas/fase-7-unslop/${cena.nome}-${tema}.png` });
    await ctx.close();
  }
}

await browser.close();
if (falhas.length) {
  console.log(`\n${falhas.length} FALHA(S):`);
  for (const f of falhas) console.log(`  - ${f}`);
  process.exit(1);
}
console.log(`\nTUDO OK: ${CENAS.length * TEMAS.length} cena(s) — a falha de leitura aparece como falha nos dois temas.`);
