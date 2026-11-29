// Função injetada nas páginas: inventário dos elementos visíveis numa área.
// Usada tanto no protótipo (#box) quanto no Beta (documento inteiro).
module.exports.inventario = function inventario({ raiz, x0, y0, w, h }) {
  const R = raiz ? document.querySelector(raiz) : document.body;
  const out = [];
  const transp = (c) => !c || c === 'rgba(0, 0, 0, 0)' || c === 'transparent';
  const curto = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  const todos = [R, ...R.querySelectorAll('*')];
  for (const e of todos) {
    if (e.closest('svg') && e.tagName.toLowerCase() !== 'svg') continue;
    const r = e.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const x = r.left - x0, y = r.top - y0;
    if (y + r.height < 0 || y > h || x + r.width < 0 || x > w) continue;
    const cs = getComputedStyle(e);
    if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) === 0) continue;
    const txt = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
    const tag = e.tagName.toLowerCase();
    const temCaixa = !transp(cs.backgroundColor) || cs.backgroundImage !== 'none' || parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderBottomWidth) > 0 || cs.boxShadow !== 'none';
    const interativo = ['button', 'a', 'img', 'svg', 'input', 'h1', 'h2', 'h3', 'h4', 'nav', 'header'].includes(tag) || e.getAttribute('role') === 'button';
    if (!txt && !temCaixa && !interativo) continue;
    // elementos muito grandes sem texto (containers de rolagem) entram só se tiverem caixa
    out.push({
      tag,
      cls: String(e.getAttribute('class') || '').slice(0, 70),
      txt: curto(txt),
      label: curto(e.getAttribute('aria-label')),
      x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10,
      fs: cs.fontSize, fw: cs.fontWeight, ls: cs.letterSpacing, lh: cs.lineHeight, fst: cs.fontStyle, tt: cs.textTransform,
      ff: cs.fontFamily.split(',')[0].replace(/"/g, ''),
      cor: cs.color, bg: transp(cs.backgroundColor) ? '' : cs.backgroundColor,
      bgi: cs.backgroundImage !== 'none' ? cs.backgroundImage.slice(0, 90) : '',
      rad: cs.borderTopLeftRadius === cs.borderBottomRightRadius ? cs.borderTopLeftRadius : `${cs.borderTopLeftRadius} ${cs.borderTopRightRadius} ${cs.borderBottomRightRadius} ${cs.borderBottomLeftRadius}`,
      bd: [cs.borderTopWidth, cs.borderRightWidth, cs.borderBottomWidth, cs.borderLeftWidth].some((v) => parseFloat(v) > 0) ? `${cs.borderTopWidth} ${cs.borderRightWidth} ${cs.borderBottomWidth} ${cs.borderLeftWidth} ${cs.borderTopColor}${cs.borderBottomColor !== cs.borderTopColor ? ' / ' + cs.borderBottomColor : ''}` : '',
      pad: `${cs.paddingTop} ${cs.paddingRight} ${cs.paddingBottom} ${cs.paddingLeft}`,
      gap: cs.gap !== 'normal' ? cs.gap : '',
      sh: cs.boxShadow !== 'none' ? cs.boxShadow.slice(0, 80) : '',
      blur: cs.backdropFilter !== 'none' ? cs.backdropFilter : '',
      op: cs.opacity !== '1' ? cs.opacity : '',
    });
  }
  return out;
};
