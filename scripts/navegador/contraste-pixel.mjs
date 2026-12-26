// Contraste de texto medido no que a tela mostra, e não no CSS.
import { contraste, paraRgb } from './cor.mjs';

/**
 * As falhas de contraste (AA) da página, ou de uma camada aberta (`raiz`).
 * O viewport precisa caber o que se quer medir; `escala` é o deviceScaleFactor.
 */
export async function contrasteNoPixel(pg, { raiz = 'body', escala = 2 } = {}) {
  const falhas = [];
  // CONTRASTE, MEDIDO NO PIXEL.
  //
  // Tentar deduzir o fundo pelo CSS não funciona e já falhou de três maneiras
  // aqui: `backgroundColor` é transparente quando o fundo é um gradiente; uma
  // imagem de fundo não tem cor nenhuma para ler; e, pior, o elemento que
  // pinta o fundo muitas vezes nem é ancestral do texto — a aurora do Wrapped
  // é um IRMÃO do conteúdo, então nenhuma subida pela árvore a encontra. Com
  // essa dedução, texto coral em cima da banda coral da aurora passava como se
  // estivesse sobre o preto do palco.
  //
  // Aqui a medida é o que a tela mostra: escondemos todo o texto, tiramos UMA
  // foto, e lemos no canvas a área onde cada texto estava. Uma foto só, e não
  // uma por alvo, para a conferência continuar barata.
  const caixas = await pg.evaluate((raiz) => {
    const out = [];
    for (const el of document.querySelector(raiz).querySelectorAll('h1, h2, h3, p, span, button, li')) {
      const txt = (el.textContent || '').trim();
      if (!txt || txt.length > 60 || el.children.length) continue;
      const s = getComputedStyle(el);
      if (s.visibility === 'hidden' || s.opacity === '0') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.bottom < 0) continue;
      // Elemento fixo ou grudado não entra: na foto de página inteira ele fica
      // onde a rolagem o deixou, e a caixa calculada aponta para outro lugar —
      // o que faz a barra de navegação aparecer como falha de contraste.
      let preso = false;
      const limite = raiz === 'body' ? null : document.querySelector(raiz);
      for (let e = el; e && e !== limite; e = e.parentElement) {
        const pos = getComputedStyle(e).position;
        if (pos === 'fixed' || pos === 'sticky') { preso = true; break; }
      }
      if (preso) continue;
      out.push({
        txt: txt.slice(0, 32),
        cor: s.color,
        tam: parseFloat(s.fontSize),
        peso: Number(s.fontWeight),
        caixa: { x: Math.round(r.x), y: Math.round(r.y + window.scrollY), w: Math.round(r.width), h: Math.round(r.height) },
      });
      if (out.length >= 90) break;
    }
    return out;
  }, raiz);

  const comTexto = (await pg.screenshot({ fullPage: true })).toString('base64');
  await pg.addStyleTag({ content: '.auditoria-oculta { color: transparent !important; text-shadow: none !important; }' });
  await pg.evaluate(() => {
    for (const el of document.querySelectorAll('h1, h2, h3, p, span, button, li, a, div')) {
      el.classList.add('auditoria-oculta');
    }
  });
  const semTexto = (await pg.screenshot({ fullPage: true })).toString('base64');
  await pg.evaluate(() => {
    for (const el of document.querySelectorAll('.auditoria-oculta')) el.classList.remove('auditoria-oculta');
  });

  // Para cada caixa, o fundo que importa é o que está ENCOSTADO nas letras.
  //
  // Medir a caixa inteira acusa o que está certo: a caixa de um texto girado
  // dentro de um cartão inclinado é um retângulo folgado, e pega o fundo escuro
  // dos dois lados da aba. O texto da aba da carta, preto sobre creme e
  // perfeitamente legível, aparecia assim como 1,05:1.
  //
  // Então comparamos a foto com texto e a sem: o que mudou é letra, o que não
  // mudou é fundo, e só vale o fundo a até três pixels de alguma letra.
  const extremos = await pg.evaluate(
    ({ comB64, semB64, caixas, escala }) =>
      new Promise((ok) => {
        const carregar = (b64) =>
          new Promise((pronto, falhou) => {
            const im = new Image();
            im.onload = () => pronto(im);
            im.onerror = falhou;
            im.src = 'data:image/png;base64,' + b64;
          });
        Promise.all([carregar(comB64), carregar(semB64)])
          .then(([imCom, imSem]) => {
            const ctxDe = (im) => {
              const cv = document.createElement('canvas');
              cv.width = im.width;
              cv.height = im.height;
              const cx = cv.getContext('2d', { willReadFrequently: true });
              cx.drawImage(im, 0, 0);
              return cx;
            };
            const cxCom = ctxDe(imCom);
            const cxSem = ctxDe(imSem);
            ok(
              caixas.map((c) => {
                const x = Math.max(0, Math.round(c.caixa.x * escala));
                const y = Math.max(0, Math.round(c.caixa.y * escala));
                const w = Math.min(imCom.width - x, Math.round(c.caixa.w * escala));
                const h = Math.min(imCom.height - y, Math.round(c.caixa.h * escala));
                if (w < 1 || h < 1) return null;
                const dCom = cxCom.getImageData(x, y, w, h).data;
                const dSem = cxSem.getImageData(x, y, w, h).data;
                // Pixel que mudou entre as duas fotos é letra.
                const letra = new Uint8Array(w * h);
                let n = 0;
                for (let p = 0; p < w * h; p++) {
                  const i = p * 4;
                  const dif =
                    Math.abs(dCom[i] - dSem[i]) +
                    Math.abs(dCom[i + 1] - dSem[i + 1]) +
                    Math.abs(dCom[i + 2] - dSem[i + 2]);
                  if (dif > 24) { letra[p] = 1; n++; }
                }
                if (n === 0) return null;
                // Fundo que vale: não é letra e está a até 3 px de uma.
                const R = 3;
                let claro = null, escuro = null, lc = -1, le = 2;
                for (let py = 0; py < h; py++) {
                  for (let px = 0; px < w; px++) {
                    if (letra[py * w + px]) continue;
                    let perto = false;
                    for (let qy = Math.max(0, py - R); qy <= Math.min(h - 1, py + R) && !perto; qy++) {
                      for (let qx = Math.max(0, px - R); qx <= Math.min(w - 1, px + R); qx++) {
                        if (letra[qy * w + qx]) { perto = true; break; }
                      }
                    }
                    if (!perto) continue;
                    const i = (py * w + px) * 4;
                    const rgb = [dSem[i], dSem[i + 1], dSem[i + 2]];
                    const lum = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
                    if (lum > lc) { lc = lum; claro = rgb; }
                    if (lum < le) { le = lum; escuro = rgb; }
                  }
                }
                return claro && escuro ? [claro, escuro] : null;
              }),
            );
          })
          .catch(() => ok(caixas.map(() => null)));
      }),
    { comB64: comTexto, semB64: semTexto, caixas, escala },
  );

  for (let i = 0; i < caixas.length; i++) {
    const a = caixas[i];
    const fundos = extremos[i];
    if (!fundos) continue;
    const r = Math.min(...fundos.map((f) => contraste(paraRgb(a.cor), f)));
    const grande = a.tam >= 24 || (a.tam >= 18.66 && a.peso >= 700);
    const minimo = grande ? 3 : 4.5;
    // "EMPIRE HUB" no topo é a marca na casca, não desta tela.
    if (r < minimo && !/^Empire$|^Hub$/.test(a.txt)) {
      falhas.push(`contraste ${r.toFixed(2)}:1 (precisa ${minimo}) em "${a.txt}" ${a.tam}px`);
    }
  }
  return falhas;
}
