// Social paginado (fase 4, E1, rodada 1, I1): Stories, perfil do artista e link direto NÃO podem depender
// de a 1ª página do feed (20 posts) alcançá-los. Cenário: 60 posts, os 40 mais novos sem nada disso.
//   - Story de 2h atrás (40 posts mais novos que ele) tem de aparecer na fileira de Stories;
//   - o artista aberto tem posts só do 42º em diante: a grade do perfil tem de mostrá-los;
//   - ?postId= do 50º post tem de abrir o post.
// Uso: node scripts/navegador/social-i1.mjs      (BASE padrão :8799, precisa do build atual)
import { carregarPlaywright, abrirPagina, BASE_PADRAO } from './comum.mjs';
import { DADOS_MEDIR } from './medir-pedidos.mjs';

const AGORA = Date.parse('2026-12-01T15:00:00Z');
const dataK = (k) => new Date(AGORA - k * 3 * 60_000).toISOString();
const mk = (k, extra) => ({
  id: `p-${k}`, tipo: 'Instagram', subtipo: 'Feed', autor: 'Pitchfork', handle: 'pitchfork', texto: `Texto do post p-${k}`,
  analytics: { likes: 0, comments: 0, shares: 0, likedBy: [] }, data: dataK(k), telegram_id: 'outro', ...extra,
});
const POSTS = Array.from({ length: 60 }, (_, k) => {
  if (k === 40) return mk(k, { id: 'story-2h', subtipo: 'Story', autor: 'Kai', handle: 'kai', texto: 'Story do Kai' });
  if (k === 42 || k === 55) return mk(k, { id: `art-${k}`, autor: 'Artista Teste', handle: 'artista.teste', texto: `Post do artista ${k}` });
  return mk(k);
});

const PERFIS = [{ artista: 'Artista Teste', rede: 'Instagram', handle: 'artista.teste', bio: '', avatar_url: '', telegramId: 'outro', seguidores: 10, seguindo: 1 }];

function postsSimulados(req) {
  if (req.method() !== 'GET') return { success: true };
  const q = new URL(req.url()).searchParams;
  const limite = Number(q.get('limite')) || 0;
  let l = POSTS;
  if (q.get('autor')) l = l.filter((p) => p.autor === q.get('autor'));
  if (q.get('rede')) l = l.filter((p) => p.tipo === q.get('rede'));
  if (q.get('subtipo')) l = l.filter((p) => p.subtipo === q.get('subtipo'));
  if (q.get('id')) l = l.filter((p) => p.id === q.get('id'));
  if (q.get('desde')) l = l.filter((p) => Date.parse(p.data) >= Number(q.get('desde')));
  if (!limite) return l;
  const ini = Number(q.get('cursor')) || 0;
  const fim = Math.min(ini + limite, l.length);
  return { itens: l.slice(ini, fim), proximoCursor: fim < l.length ? String(fim) : null };
}

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
let falhas = 0;
const confere = (ok, msg) => { console.log(`${ok ? 'OK   ' : 'FALHA'} ${msg}`); if (!ok) falhas++; };
async function abrir(url) {
  const { page, ctx } = await abrirPagina(browser, {
    largura: 390, altura: 844, perfil: 'jogador', beta: { modo: 'todos', versao: 'beta' }, base: BASE_PADRAO,
    dados: {
      ...DADOS_MEDIR, '/api/social/posts': postsSimulados,
      // O perfil do Beta é uma página própria (Task 13): precisa do perfil do artista e das contagens do cabeçalho.
      '/api/social/perfis': PERFIS,
      '/api/social/perfil': (req) => {
        const q = new URL(req.url()).searchParams;
        const perfil = PERFIS.find((x) => x.artista === q.get('artista') && x.rede === q.get('rede'));
        return perfil ? { ok: true, perfil, seguindoDigitado: 0, contagens: { posts: 2, seguidores: perfil.seguidores, seguindo: perfil.seguindo }, segue: false } : { ok: false };
      },
    },
  });
  await page.goto(BASE_PADRAO + url);
  await page.waitForTimeout(3500);
  return { page, ctx };
}
try {
  {
    const { page, ctx } = await abrir('/social');
    const visivel = await page.getByText('Texto do post p-5', { exact: true }).count();
    confere(visivel > 0, 'feed mostra a 1ª página (controle)');
    const kai = await page.locator('[data-story-grupo]', { hasText: 'Kai' }).count();
    confere(kai > 0, 'Story de 2h atrás (40 posts mais novos) está na fileira de Stories');
    await ctx.close();
  }
  {
    const { page, ctx } = await abrir('/social?postId=p-50');
    const aberto = await page.getByRole('dialog').filter({ hasText: 'Comentários' }).count();
    confere(aberto > 0, 'link direto ?postId= do 50º post abre o post');
    await ctx.close();
  }
  {
    const { page, ctx } = await abrir('/social?artist=Artista%20Teste');
    // O link antigo ?artist= leva para a página do perfil, que abre na rede do artista e lista os posts dele (pelo servidor, não pela 1ª página do feed).
    await page.locator('[data-rede-perfil="Instagram"]').first().waitFor({ timeout: 8000 });
    await page.waitForTimeout(2500);
    const a = await page.getByText('Post do artista 42').count();
    const b = await page.getByText('Post do artista 55').count();
    confere(a > 0 && b > 0, 'perfil do artista cujo post mais novo é o 43º do feed mostra os posts dele');
    await ctx.close();
  }
} finally { await browser.close(); }
console.log(falhas ? `social-i1: ${falhas} falha(s)` : 'social-i1: tudo certo');
process.exit(falhas ? 1 : 0);
