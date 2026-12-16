// INVENTÁRIO (fase 7): onde o vidro teria o que entortar.
//
// Uso (servidor local como nos outros roteiros):
//   1. bun run build   2. scripts/laco.sh . 8799   3. node scripts/navegador/onde-cabe-vidro.mjs
//   opcional: CENAS=social,lancamento-albuns  BASE=http://localhost:8799
//
// Relatório, não catraca: não reprova nada. Serve para decidir ONDE uma peça de vidro
// (ou qualquer peça translúcida) tem fundo que justifique o custo.
//
// A regra da própria biblioteca ("Give clear glass something to bend"): vidro CLEAR sobre painel
// chapado vira pílula cinza. Então a pergunta é, para cada CONTROLE de cada cena do Beta:
// o que está atrás dele — foto/vídeo, degradê, ou cor chapada?
// E: ele está DENTRO do #app-scroll (refotografa o DOM a cada rolagem) ou fixo fora dele (barato)?
import { carregarPlaywright, abrirPagina, simularFotosLook, BASE_PADRAO } from './comum.mjs';
import { TELAS_NOVAS, dadosDaCena, irPara } from './cenas-beta.mjs';
const BASE = process.env.BASE || BASE_PADRAO;
const SO = (process.env.CENAS || '').split(',').filter(Boolean);
const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();

const SONDA = () => {
  const vis = (e) => { const r = e.getBoundingClientRect(); return r.width >= 24 && r.height >= 24 && r.top < innerHeight && r.bottom > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const CONTROLE = 'button,a[href],[role=button],[role=tab],[role=radio],[role=switch],input[type=range],summary';
  const rolante = document.getElementById('app-scroll');
  const out = [];
  for (const el of document.querySelectorAll(CONTROLE)) {
    if (!vis(el)) continue;
    const r = el.getBoundingClientRect();
    // O que há ATRÁS: sobe pelos ancestrais até achar fundo opaco; registra mídia e degradê no caminho,
    // e também irmãos posicionados que ficam por baixo da caixa do controle.
    let atras = 'cor chapada', dist = 0;
    const temMidia = (n) => ['IMG','VIDEO','CANVAS'].includes(n.tagName) || /url\(/.test(getComputedStyle(n).backgroundImage);
    const temDegrade = (n) => /gradient\(/.test(getComputedStyle(n).backgroundImage);
    const cobre = (n) => { const b = n.getBoundingClientRect(); return b.right > r.left && b.left < r.right && b.bottom > r.top && b.top < r.bottom; };
    let p = el.parentElement;
    while (p && p !== document.body && dist < 12) {
      if (temMidia(p) && cobre(p)) { atras = 'FOTO/VÍDEO'; break; }
      if (atras === 'cor chapada' && temDegrade(p) && cobre(p)) atras = 'degradê';
      for (const irmao of p.children) {
        if (irmao === el || irmao.contains(el)) continue;
        const cs = getComputedStyle(irmao);
        if (cs.position === 'absolute' || cs.position === 'fixed') {
          if (cobre(irmao) && (temMidia(irmao) || [...irmao.querySelectorAll('img,video,canvas')].some((m) => cobre(m)))) { atras = 'FOTO/VÍDEO'; }
          else if (atras === 'cor chapada' && cobre(irmao) && temDegrade(irmao)) atras = 'degradê';
        }
      }
      if (atras === 'FOTO/VÍDEO') break;
      p = p.parentElement; dist++;
    }
    const dentroDoRolante = !!(rolante && rolante.contains(el)) && getComputedStyle(el).position !== 'fixed';
    const rotulo = (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 42);
    out.push({ atras, rolante: dentroDoRolante, rotulo, w: Math.round(r.width), h: Math.round(r.height) });
  }
  return out;
};

const total = { 'FOTO/VÍDEO': 0, 'degradê': 0, 'cor chapada': 0 };
const ricos = [];
for (const t of TELAS_NOVAS.filter((x) => !SO.length || SO.includes(x.nome))) {
  const dados = dadosDaCena(t);
  const { page, ctx } = await abrirPagina(browser, { largura: 390, altura: 800, perfil: 'admin', toque: true, beta: { modo: 'todos', versao: 'beta' }, dados, base: BASE });
  try {
    await simularFotosLook(page).catch(() => {});
    await irPara(page, BASE + t.url);
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(1400);
    if (t.abrirFolha) await t.abrirFolha(page);
    const v = await page.evaluate(SONDA);
    const conta = { 'FOTO/VÍDEO': 0, 'degradê': 0, 'cor chapada': 0 };
    for (const c of v) { conta[c.atras]++; total[c.atras]++; if (c.atras !== 'cor chapada') ricos.push({ cena: t.nome, ...c }); }
    console.log(`${t.nome.padEnd(28)} controles=${String(v.length).padStart(3)}  foto/vídeo=${String(conta['FOTO/VÍDEO']).padStart(3)}  degradê=${String(conta['degradê']).padStart(2)}  chapado=${String(conta['cor chapada']).padStart(3)}`);
  } catch (e) { console.log(`${t.nome.padEnd(28)} ERRO ${String(e.message).slice(0, 70)}`); }
  await ctx.close();
}
console.log('\n==== TOTAL ====', JSON.stringify(total));
const porCena = {};
for (const r of ricos) { const k = `${r.cena} | ${r.atras} | ${r.rolante ? 'rola com a página' : 'FIXO'}`; (porCena[k] ||= []).push(r.rotulo); }
console.log('\n==== Controles COM algo atrás (candidatos reais) ====');
for (const [k, v] of Object.entries(porCena).sort((a,b)=>b[1].length-a[1].length)) console.log(`${String(v.length).padStart(3)}x  ${k}\n      ${[...new Set(v)].slice(0,6).join(' · ')}`);
await browser.close();
