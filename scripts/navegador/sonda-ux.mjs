// Sonda de UX que roda DENTRO da página (copiada de tv-beta-auditoria.mjs, onde nasceu na fase 1d, com duas
// diferenças para as peças do Social): `opts.raiz` limita a medida a uma caixa (a peça aberta) e a cor/fundo que
// o navegador devolve e que ela NÃO consegue ler é listada em `naoMedido` em vez de ser ignorada
// calada — "contraste AA com cor em hex" da R3: o que a auditoria não consegue medir não passa por AA.
// Uso: `await page.evaluate(SONDA, { raiz: '[data-peca-social="stories"]' })`.
//
// A leitura de cor (`lum`, `pc`) vem de `sonda-cor.mjs`, a MESMA que a auditoria do Beta usa. Até 14/12 esta sonda
// tinha uma cópia própria que só lia `rgb(...)`, e a divergência cobrou o preço previsto no cabeçalho daquele
// arquivo ("duas cópias se desencontram"): a fase 5 trocou cor crua por token, o Lightning CSS dobra `color-mix`
// em `oklab(...)` no build, e esta etapa passou a listar como ILEGÍVEL justamente o que a outra sonda lê sem
// esforço (11 falhas no `imprensa-4`, com a tela certa). Agora as duas leem rgb, hex, oklch, oklab e color(srgb).
import { comAjudasDeCor } from './sonda-cor.mjs';

export const SONDA = comAjudasDeCor((opts = {}, { lum, pc }) => {
  const raiz = opts.raiz ? document.querySelector(opts.raiz) : document.body;
  const out = { alvos: [], contraste: [], cortes: [], naoMedido: [], lateral: document.documentElement.scrollWidth - document.documentElement.clientWidth, achou: !!raiz };
  if (!raiz) return out;
  const fundo = (el) => {
    const pilha = [];
    for (let e = el; e; e = e.parentElement) {
      const bruto = getComputedStyle(e).backgroundColor;
      const b = pc(bruto);
      if (!b && bruto && bruto !== 'rgba(0, 0, 0, 0)' && bruto !== 'transparent') { out.naoMedido.push({ t: 'fundo ' + bruto.slice(0, 40), de: (el.innerText || '').trim().slice(0, 20) }); }
      if (b && b[3] > 0) { pilha.push(b); if (b[3] >= 1) break; }
    }
    let base = [10, 10, 20];
    for (const b of pilha.reverse()) base = base.map((v, i) => (i < 3 ? v * (1 - b[3]) + b[i] * b[3] : v));
    return base;
  };
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
  const nome = (el) => (el.getAttribute('aria-label') || el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 40) || el.tagName;
  const efetivo = (el) => {
    const r = el.getBoundingClientRect();
    const cx = Math.min(Math.max(r.left + r.width / 2, 0.5), innerWidth - 0.5), cy = Math.min(Math.max(r.top + r.height / 2, 0.5), innerHeight - 0.5);
    const acerta = (x, y) => { const h = document.elementFromPoint(x, y); return !!h && (h === el || el.contains(h)); };
    if (!acerta(cx, cy)) return null;
    const varre = (dx, dy) => { let d = 0; while (d < 80 && acerta(cx + dx * (d + 0.5), cy + dy * (d + 0.5))) d += 0.5; return d; };
    return { larg: varre(-1, 0) + varre(1, 0), alto: varre(0, -1) + varre(0, 1) };
  };
  for (const el of raiz.querySelectorAll('button,a[href],[role=button],input,textarea,[role=menuitem]')) {
    if (!vis(el)) continue;
    let e = efetivo(el);
    if (e && opts.centralizar && (e.larg < 43.5 || e.alto < 43.5)) { el.scrollIntoView({ block: 'center', inline: 'nearest' }); e = efetivo(el) || e; }
    if (!e) continue;
    if (e.larg < 43.5 || e.alto < 43.5) out.alvos.push({ n: nome(el), larg: Math.round(e.larg), alto: Math.round(e.alto) });
  }
  for (const el of raiz.querySelectorAll('*')) {
    if (!vis(el)) continue;
    const cs = getComputedStyle(el);
    if (cs.textOverflow === 'ellipsis') {
      const rg = document.createRange(); rg.selectNodeContents(el);
      const inteiro = rg.getBoundingClientRect().width;
      if (inteiro > el.getBoundingClientRect().width + 0.3) out.cortes.push({ n: (el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 40), sw: inteiro, cw: el.getBoundingClientRect().width });
    }
    const txt = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join('');
    if (!txt) continue;
    const fg = pc(cs.color);
    if (!fg) { out.naoMedido.push({ t: 'cor ' + cs.color.slice(0, 40), de: txt.slice(0, 20) }); continue; }
    const bg = fundo(el); const a = fg[3];
    const f = [0, 1, 2].map((i) => fg[i] * a + bg[i] * (1 - a));
    const L1 = lum(...f), L2 = lum(...bg); const cr = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const px = parseFloat(cs.fontSize), negrito = +cs.fontWeight >= 700; const grande = px >= 24 || (px >= 18.66 && negrito);
    if (cr < (grande ? 3 : 4.5) && cs.opacity !== '0') out.contraste.push({ t: txt.slice(0, 30), cr: +cr.toFixed(2), px });
  }
  return out;
});
