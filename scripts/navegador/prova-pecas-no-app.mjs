// PROVA no app de verdade, não em vitrine.
//
// Em 15/12 o dono perguntou: "como tu me trouxe essas telas se elas não existem?" — e estava
// certo em desconfiar. As imagens que eu tinha mostrado da barra de envio vinham de
// `/beta-peca-envio`, uma vista de peça isolada com texto fixo escrito por mim. A peça existe e
// está ligada em quatro telas, mas eu nunca tinha provado que ela APARECE no caminho real.
//
// Este roteiro abre a tela como o jogador abre, pelo caminho dele, e fotografa:
//   /meus-lancamentos com faixa pendente → botão Publicar → a folha de verdade, nos dois temas.
//
// A SEGUNDA prova que este cabeçalho pedia — a barra de envio durante um upload de verdade, com a
// foto tirada no meio do envio — NÃO vem mais para cá: ela foi escrita na fase 8, na tela que de
// fato tem o upload, e está melhor do que ficaria aqui (conferido em 17/12):
//   - `scripts/navegador/gestao-nova-musica.mjs`, cena 4, NA ESTEIRA: segura a resposta do
//     `/api/gestao/upload` por 2,5 s, confere que a barra `[data-envio]` aparece no meio do envio
//     com "Enviando a capa" e um número, FOTOGRAFA nos dois temas, e ainda confere que o POST sai
//     com a `capaUrl` devolvida e que a barra some no fim;
//   - `src/lib/envioComProgresso.test.ts`, "a barra anda com os bytes que saíram, e 100% já é
//     'gravando'": prova que o NÚMERO anda de verdade (0 → 25 → 100), com XHR falso.
//
// E essa divisão não é preguiça, é um limite provado pela fase 8: com o upload segurado por uma
// rota do Playwright, o navegador NÃO emite `xhr.upload.onprogress` (medido com 70 B e com 8 MB:
// zero disparos nos dois), então no navegador o número fica em 0% até a resposta chegar. Perseguir
// porcentagem intermediária em roteiro de navegador seria caçar um valor que o aparelho não
// produz — por isso o "anda de verdade" é teste puro, e o "aparece no meio do envio" é roteiro.
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE_PADRAO, abrirPagina, carregarPlaywright, coletarErros, conferirServidorNoDist, DADOS_PADRAO } from './comum.mjs';

const ARTISTA = 'Artista Teste';
const PENDENTE = {
  id: 'f1', titulo: 'Faixa Pendente', artista: ARTISTA, artistas: ARTISTA,
  audio_url: '/teste-audio.wav', capa_url: '', tipo: '', foco: '', letra: '',
};
const DADOS = {
  ...DADOS_PADRAO,
  '/api/gestao/faixas-pendentes': { success: true, data: [PENDENTE] },
  '/api/artistas/meus-nomes': { success: true, data: [ARTISTA] },
  // Sem artista vinculado aqui, a tela só diz "Vincule um artista no Meu Império" e a folha é
  // inalcançável — foi o que aconteceu na primeira tentativa desta prova.
  '/api/user/me': { success: true, data: { artistName: ARTISTA, associatedArtists: [ARTISTA] } },
  '/api/editar': { success: true, data: [] },
};

const base = BASE_PADRAO;
await conferirServidorNoDist(base);
const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
const falhas = [];
// As fotos vão para `saida/` (ignorada pelo git), não para `docs/superpowers/capturas/`: esta etapa
// roda em TODA esteira, e gravar em pasta versionada sujava a árvore a cada rodada — uma foto
// regravada vira "M docs/...png" no `git status` e, no meio de uma esteira longa, parece mudança de
// verdade. Para guardar captura no histórico, de propósito, passe `FOTOS=docs/superpowers/capturas/<pasta>`.
const pasta = process.env.FOTOS || join(dirname(fileURLToPath(import.meta.url)), 'saida', 'pecas-no-app');
mkdirSync(pasta, { recursive: true });

for (const tema of ['escuro', 'claro']) {
  const { page, ctx } = await abrirPagina(browser, {
    largura: 390, altura: 844, perfil: 'jogador',
    beta: { modo: 'todos', versao: 'beta' }, dados: DADOS,
  });
  if (tema === 'claro') {
    await ctx.addInitScript(() => {
      try { localStorage.setItem('empire_tema', 'claro'); localStorage.setItem('empire_tema_ativo', 'claro'); } catch {}
    });
  }

  // Duas tentativas, e o ERRO VERDADEIRO junto na mensagem. Medido em 17/12: numa de 4 rodadas a
  // tela do claro não hidratou e a prova reprovou por motivo que não era o app — o `wrangler dev`
  // local reinicia sozinho numa conferência longa (o `laco.sh` o levanta em ~2 s) e a tela fica sem
  // os `/assets/`. Mesmo remédio do `tocarFaixa` em comum.mjs. E o `catch` não pode mais engolir o
  // erro: a peneira do conferir-tv.sh decide repetir a etapa olhando a assinatura do servidor caído
  // no log; uma mensagem amigável no lugar dela faz a etapa reprovar de vez, sem segunda chance.
  const erros = [];
  coletarErros(page, base, erros);
  const publicar = page.getByRole('button', { name: /^Publicar / }).first();
  let chegou = false;
  for (let vez = 1; vez <= 2 && !chegou; vez++) {
    try {
      await page.goto(base + '/meus-lancamentos', { waitUntil: 'domcontentloaded' });
      await publicar.waitFor({ timeout: 20000 });
      chegou = true;
    } catch (e) {
      if (vez === 2) {
        const porque = erros.length ? ` [${erros.slice(0, 3).join(' | ')}]` : ` [${e.message.split('\n')[0]}]`;
        falhas.push(`${tema}: /meus-lancamentos não mostrou nenhum botão "Publicar <faixa>" — a folha é inalcançável por este caminho${porque}`);
      } else {
        await page.waitForTimeout(5000);
      }
    }
  }
  if (!chegou) {
    await ctx.close();
    continue;
  }
  await publicar.click();

  const deslize = page.getByText('Deslize para publicar').first();
  try {
    await deslize.waitFor({ timeout: 10000 });
  } catch {
    falhas.push(`${tema}: a folha abriu mas SEM o deslize para publicar`);
    await ctx.close();
    continue;
  }
  await page.waitForTimeout(900); // o vidro é WebGL: dar tempo de pintar
  await page.screenshot({ path: `${pasta}/publicar-faixa-no-app-${tema}.png` });
  console.log(`OK   ${tema.padEnd(7)} /meus-lancamentos → Publicar → folha com o deslize, no app`);
  await ctx.close();
}

await browser.close();
if (falhas.length) {
  console.log(`\n${falhas.length} FALHA(S):`);
  for (const f of falhas) console.log(`  - ${f}`);
  process.exit(1);
}
console.log('\nPROVADO: a folha aparece pelo caminho do jogador, nos dois temas.');
