// Contraste de NÃO-texto (WCAG 1.4.11): borda e ícone precisam de 3:1 contra o fundo atrás.
// A auditoria de texto (tv-beta-auditoria.mjs) mede 4,5:1 e não olha borda nem ícone.
//   node scripts/navegador/contraste-nao-texto.mjs                      (tudo)
//   BLOCOS=prova node scripts/navegador/contraste-nao-texto.mjs         (só a prova da sonda)
//   BLOCOS=claro,escuro TELAS=social,genero node ...                    (levantamento do app; TELAS filtra as cenas)
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { carregarPlaywright, abrirPagina, simularFotosLook, coletarErros, conferirServidorNoDist, BASE_PADRAO } from './comum.mjs';
import { DADOS_MEDIR } from './medir-pedidos.mjs';
import { comAjudasDeCor } from './sonda-cor.mjs';
import { TELAS_NOVAS, VISTAS, dadosDaCena, irPara, esperarEntrada } from './cenas-beta.mjs';

const BASE = BASE_PADRAO;
// Mínimo: 3:1 (WCAG 1.4.11, componente de interface e gráfico). O 3 está escrito dentro da sonda porque ela roda na página e não enxerga variável de fora.
// TELAS=social,genero filtra as cenas; FOTOS=<pasta> guarda uma captura por cena/vista.
const TELAS = (process.env.TELAS || '').split(',').filter(Boolean);
const FOTOS = process.env.FOTOS || '';
if (FOTOS) mkdirSync(FOTOS, { recursive: true });

/**
 * Sonda de página (usa lum/pc/fundo de ./sonda-cor.mjs, a MESMA cópia da auditoria de texto).
 * Devolve só o que está abaixo de 3:1 contra o fundo atrás:
 * O que conta como falha (decidido em 13/12, fase 5):
 *   - borda de CONTROLE abaixo de 3:1 -> corrigir (usar `border-linha-controle`, que no claro
 *     mede 3,24:1 sobre #fff e no escuro vale o mesmo que `--linha`, sem mexer no pixel do escuro);
 *   - ícone abaixo de 3:1 -> corrigir;
 *   - borda de CONTÊINER/DIVISOR abaixo de 3:1 -> ISENTA. A WCAG 1.4.11 só exige 3:1 de pista
 *     visual que identifica um componente ou o estado dele; filete que apenas separa ou enfeita
 *     não é componente. No claro `--linha` mede 1,3:1 de propósito (hairline), e deixá-la em 3:1
 *     viraria um traço cinza grosso em cima de ~400 cartões. Elas continuam sendo contadas e
 *     listadas (insumo de design), mas não aparecem como FALHA.
 *
 *   bordas: elemento com borda visível (largura > 0, estilo != none, cor não transparente): `borderColor` x fundo(el).
 *           `controle: true` = a borda é de botão/campo/aba (o que mostra onde tocar; 1.4.11 exige 3:1);
 *           `controle: false` = contêiner/divisor (decorativo; a norma só exige se for a ÚNICA pista do componente).
 *           `tabindex="-1"` NÃO é controle: quer dizer "recebe foco por código, fora da ordem de
 *           tabulação" — é o contêiner de uma folha/diálogo. Antes contava como controle e cobrava
 *           3:1 da borda de um contêiner (prova `folha-tabindex`).
 *   icones: <svg> visível: a cor com que ele pinta (traço/preenchimento dos desenhos; sem desenho, o `color`) x fundo(el)
 * Fora: elemento desabilitado (WCAG isenta), com opacity 0 ou fora da tela.
 * Com folha modal aberta (`role="dialog"` + `aria-modal="true"` visível), fora também o que ela COBRE: elemento de
 * fora da camada dela (a folha e o embrulho fixo com o véu) em que o centro da PARTE VISÍVEL (interseção da caixa
 * com a janela) cai na camada (`elementFromPoint`). O centro da caixa pode estar fora da janela, onde não há o que ler.
 * `aria-modal` sozinho não basta (23/12): o player expandido é modal e deixa a barra lateral e a do player à vista.
 * Parte coberta com o centro à vista continua medida; centro coberto com as bordas de fora sai (custo aceito).
 * O ponto lido é o do TOPO (`elementFromPoint`, nunca a pilha toda): toast ou popover por cima do véu é medido.
 * LIMITE CONHECIDO: elemento com `pointer-events:none` por cima do véu sai da conta sem aviso, porque
 * `elementFromPoint` o ignora e devolve o véu. No `src` o único caso visto é o véu de carregamento de
 * `src/routes/__root.tsx`, que só tem a logo.
 */
export const SONDA_NAO_TEXTO = comAjudasDeCor((_arg, { lum, pc, fundo, cobertoPorOpaco, fundoNaoMedivel }) => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
  const sobre = (fg, bg) => { const a = fg[3]; const f = [0, 1, 2].map((i) => fg[i] * a + bg[i] * (1 - a)); const L1 = lum(...f), L2 = lum(...bg); return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05); };
  const apagado = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) { if (e.matches(':disabled,[aria-disabled="true"]') || getComputedStyle(e).opacity === '0') return true; } return false; };
  const quem = (el) => {
    const c = typeof el.className === 'string' ? el.className.trim().split(/\s+/).slice(0, 4).join('.') : '';
    const dono = el.closest('[aria-label],button,a,[role]');
    const rot = (dono && (dono.getAttribute('aria-label') || (dono.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 24))) || '';
    return el.tagName.toLowerCase() + (c ? '.' + c : '') + (rot ? ` «${rot}»` : '');
  };
  // Fundo que é imagem/degradê (ou camada irmã, abaixo): fundo(el) só lê background-color e não sabe o que o degradê pinta. Esses não são
  // acusados (texto/ícone sobre foto ou degradê fica igual nos dois temas, regra 3 do CLAUDE.md): vão para `incertos`.
  const fundoEImagem = (el) => { for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.backgroundImage !== 'none') return true; const b = pc(cs.backgroundColor); if (b && b[3] >= 1) return false; } return false; };
  // Camada de fundo IRMÃ: a pílula do item ativo (e afins) é um elemento à parte, atrás do ícone, dentro do mesmo
  // botão/link/item. O fundo(el) só sobe pelos ancestrais e não a vê; então o ícone "branco sobre branco" é falso alarme.
  const fundoEIrmao = (el) => {
    const dono = el.closest('button,a,[role],li'); if (!dono) return false;
    const r = el.getBoundingClientRect();
    // pseudo-elemento (::before/::after) pintado no dono ou em ancestral do ícone até o dono
    for (let e = el.parentElement; e; e = e.parentElement) {
      for (const ps of ['::before', '::after']) {
        const cs = getComputedStyle(e, ps); const b = pc(cs.backgroundColor);
        if (cs.content !== 'none' && ((b && b[3] > 0.2) || cs.backgroundImage !== 'none')) return true;
      }
      if (e === dono) break;
    }
    for (const c of dono.querySelectorAll('*')) {
      if (c === el || c.contains(el) || el.contains(c)) continue;
      const cs = getComputedStyle(c); const b = pc(cs.backgroundColor);
      if (!((b && b[3] > 0.2) || cs.backgroundImage !== 'none')) continue;
      const q = c.getBoundingClientRect();
      if (q.left <= r.left + 1 && q.right >= r.right - 1 && q.top <= r.top + 1 && q.bottom >= r.bottom - 1) return true;
    }
    return false;
  };
  // `fundoNaoMedivel` (compartilhado com a auditoria de texto) acrescenta a foto que é <img>/<video>
  // ao degradê: o app usa as duas formas, e a sonda só enxerga cor de CSS.
  const incerto = (el) => fundoEImagem(el) || fundoEIrmao(el) || fundoNaoMedivel(el);
  // Rótulo de texto LEGÍVEL dentro do próprio controle (17/12, decisão do dono).
  // A WCAG 1.4.11 só exige 3:1 da pista visual NECESSÁRIA para identificar o componente. Um botão
  // que mostra o próprio nome legível já se identifica pelo texto: o filete em volta é enfeite, e
  // cai na MESMA isenção da borda de contêiner logo acima. Foi o caso dos 8 cartões do Acesso
  // Rápido e das pílulas do Uso do app, cujas bordas medem ~1,1:1 nos DOIS temas — subi-las a 3:1
  // repintaria o modo original (`--linha-2` é o filete genérico do app: 131 usos em 36 arquivos),
  // que o dono mantém intocado.
  // O limite é 3:1, o mesmo do não-texto: basta "dá para ver que ali há um rótulo". Se esse texto
  // também reprovar em AA (4,5:1), quem acusa é a auditoria de TEXTO (tv-beta-auditoria.mjs) —
  // nada deixa de ser visto. E a isenção é estreita de propósito: rótulo que some no fundo
  // (< 3:1) ou que só existe para leitor de tela (sr-only, caixa de 1 px) NÃO isenta nada, porque
  // aí a borda volta a ser a única pista de onde tocar (provas `botao-rotulo-apagado` e
  // `botao-rotulo-escondido`).
  const rotuloLegivel = (el) => {
    const passo = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let no = passo.nextNode(); no; no = passo.nextNode()) {
      if (!no.nodeValue.trim()) continue;
      const p = no.parentElement;
      // `pintado`, não `vis`: a pergunta é "este controle TEM rótulo visível?", não "o rótulo está
      // na janela agora?". Com `vis` a classificação virava sorte da rolagem — nas vistas de 760 px
      // os cartões «Avisos» e «Central de Ajuda» ficam com o nome logo abaixo da dobra e eram os
      // únicos dois dos oito a continuar acusados, com o mesmo markup dos outros seis
      // (prova `botao-rotulo-rolado`).
      const pintado = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
      if (!p || !pintado(p) || apagado(p)) continue;
      // sr-only: o texto existe, mas dentro de uma caixa de 1 px (ou recortada a zero). Não é pista visual.
      let escondido = false;
      for (let e = p; e && e !== el.parentElement; e = e.parentElement) {
        const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
        if (r.width <= 2 || r.height <= 2 || (cs.clip && cs.clip !== 'auto') || cs.clipPath === 'inset(50%)') { escondido = true; break; }
      }
      if (escondido) continue;
      const c = pc(getComputedStyle(p).color);
      if (c && sobre(c, fundo(p)) >= 3) return true;
    }
    return false;
  };
  // As camadas modais abertas. O embrulho `fixed` da folha é parte da camada (é onde mora o véu); folha sem ele vale sozinha.
  // Folhas empilhadas: valem todas (errar para o lado de medir mais).
  const camadas = [...document.querySelectorAll('[role="dialog"][aria-modal="true"]')]
    .filter((d) => vis(d) && !apagado(d))
    .map((d) => (d.parentElement !== document.body && getComputedStyle(d.parentElement).position === 'fixed' ? d.parentElement : d));
  const naCamada = (n) => camadas.some((c) => c.contains(n));
  const cobertoPorFolha = (el) => {
    const r = el.getBoundingClientRect();
    const x0 = Math.max(r.left, 0), x1 = Math.min(r.right, innerWidth), y0 = Math.max(r.top, 0), y1 = Math.min(r.bottom, innerHeight);
    if (x1 <= x0 || y1 <= y0) return false; // inteiro fora da janela: não há ponto para ler (e `vis` já o descarta)
    return naCamada(document.elementFromPoint((x0 + x1) / 2, (y0 + y1) / 2));
  };
  const out = { bordas: [], icones: [], incertos: [] };
  for (const el of document.querySelectorAll('body *')) {
    if (!naCamada(el) && cobertoPorFolha(el)) continue;
    if (!vis(el) || apagado(el)) continue;
    // Escondido atrás de camada opaca (visualizador, folha de tela cheia): não se mede o que não se vê.
    if (cobertoPorOpaco(el)) continue;
    const cs = getComputedStyle(el);
    if (el instanceof SVGElement) {
      if (el.tagName.toLowerCase() !== 'svg') continue;
      // <svg> dentro de outro <svg> (a coroa dentro do selo, por exemplo) NÃO se mede sozinho: o que
      // está atrás dele é um desenho do svg de fora (um <path>), não um fundo de CSS, e a sonda só
      // enxerga fundo de CSS. Medido sozinho, a coroa branca do selo aparecia a 1,08:1 contra a
      // página, quando o olho vê a coroa escura em cima da estrela clara. O svg de fora já mede
      // TODOS os desenhos, inclusive os de dentro (prova `icone-aninhado`).
      if (el.parentNode && el.parentNode.closest && el.parentNode.closest('svg')) continue;
      const bg = fundo(el);
      const pinta = [];
      const formas = el.querySelectorAll('path,circle,rect,line,polyline,polygon,ellipse');
      for (const f of formas) {
        const fs = getComputedStyle(f);
        const op = +fs.opacity;
        const tr = pc(fs.stroke), pr = pc(fs.fill);
        if (fs.stroke !== 'none' && tr && parseFloat(fs.strokeWidth) > 0) pinta.push([tr[0], tr[1], tr[2], tr[3] * +fs.strokeOpacity * op]);
        if (fs.fill !== 'none' && pr) pinta.push([pr[0], pr[1], pr[2], pr[3] * +fs.fillOpacity * op]);
      }
      if (!formas.length) { const c = pc(cs.color); if (c) pinta.push(c); }
      if (!pinta.length) continue;
      const op = +cs.opacity;
      // o desenho vale pelo traço MAIS forte: um ícone com um traço legível não é ícone sumido
      const cr = Math.max(...pinta.map((p) => sobre([p[0], p[1], p[2], p[3] * op], bg)));
      if (cr < 3) (incerto(el) ? out.incertos : out.icones).push({ id: el.id || undefined, tipo: 'icone', n: quem(el), cr: +cr.toFixed(2), w: Math.round(el.getBoundingClientRect().width) });
      continue;
    }
    // Borda de UM LADO SÓ é divisor, não contorno: é o que `divide-y` desenha entre os itens de uma
    // lista (um border-top em cada item menos o primeiro). Contorno de controle fecha o botão dos
    // quatro lados (ou de dois opostos). Sem isto, todo item de folha de ações contava como "borda
    // de controle" e cobrava 3:1 de um filete que a WCAG 1.4.11 isenta (prova `botao-divisor`).
    const lados = ['Top', 'Right', 'Bottom', 'Left'].filter((l) => parseFloat(cs[`border${l}Width`]) > 0 && cs[`border${l}Style`] !== 'none' && cs[`border${l}Style`] !== 'hidden' && (pc(cs[`border${l}Color`])?.[3] ?? 0) > 0);
    const contorno = lados.length > 1;
    for (const lado of ['Top', 'Right', 'Bottom', 'Left']) {
      if (!(parseFloat(cs[`border${lado}Width`]) > 0) || cs[`border${lado}Style`] === 'none' || cs[`border${lado}Style`] === 'hidden') continue;
      const c = pc(cs[`border${lado}Color`]);
      if (!c || c[3] === 0) continue;
      const cr = sobre(c, fundo(el));
      if (cr < 3 && incerto(el)) { out.incertos.push({ id: el.id || undefined, tipo: 'borda', n: quem(el), cr: +cr.toFixed(2) }); break; }
      if (cr < 3) { out.bordas.push({ id: el.id || undefined, n: quem(el), lado: lado.toLowerCase(), cr: +cr.toFixed(2), controle: contorno && el.matches('button,a[href],input,select,textarea,summary,[role=button],[role=tab],[role=switch],[role=checkbox],[role=radio],[role=menuitem],[role=option],[tabindex]:not([tabindex="-1"])') && !rotuloLegivel(el) }); break; } // 1 reprovação por elemento
    }
  }
  return out;
});

const BLOCOS = (process.env.BLOCOS || '').split(',').filter(Boolean);
const quer = (b) => !BLOCOS.length || BLOCOS.includes(b);
let falhas = 0;
let total = 0;
const confere = (ok, msg, extra) => {
  total++;
  console.log(`${ok ? 'OK   ' : 'FALHA'} ${msg}${ok || extra === undefined ? '' : '  ' + JSON.stringify(extra)}`);
  if (!ok) falhas++;
};

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();

if (quer('prova')) {
  console.log('== prova da sonda (página estática; é isto que tem de dar OK) ==');
  const page = await browser.newPage();
  // Tela alta de propósito: a sonda só mede o que está DENTRO da janela, e a página da prova já
  // passa de 700 px. Com a janela padrão as últimas provas não eram medidas e passavam à toa
  // (foi o que aconteceu com `icone-aninhado`: só a mutação mostrou que a prova não mordia).
  await page.setViewportSize({ width: 1280, height: 1600 });
  await page.setContent(`<style>#botao-pseudo{position:relative;margin:10px;width:80px;height:40px;border:0;background:transparent;color:#fff}#botao-pseudo::before{content:'';position:absolute;inset:0;background:#24164e}#botao-pseudo svg{position:relative}</style>
  <body style="margin:0;background:#fff">
    <div id="borda-fraca"  style="margin:10px;width:80px;height:40px;border:2px solid rgba(0,0,0,.02)"></div>
    <div id="borda-linha"  style="margin:10px;width:80px;height:40px;border:2px solid rgba(36,22,78,.13)"></div>
    <button id="botao-linha" style="margin:10px;width:80px;height:40px;background:#fff;border:1px solid rgba(36,22,78,.13)"></button>
    <div id="borda-forte"  style="margin:10px;width:80px;height:40px;border:2px solid #6b6b6b"></div>
    <div id="sem-borda"    style="margin:10px;width:80px;height:40px;border:0 solid rgba(0,0,0,.02)"></div>
    <div id="transparente" style="margin:10px;width:80px;height:40px;border:2px solid transparent"></div>
    <svg id="icone-fraco"  style="color:#f4f4f4" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12h16"/></svg>
    <div style="margin:10px;width:80px;height:40px;background:#fff linear-gradient(#222,#000)"><svg id="icone-no-degrade" style="color:#fff" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12h16"/></svg></div>
    <div style="margin:10px;width:80px;height:40px;background:#000 linear-gradient(#fff,#eee)"><svg id="icone-no-degrade-claro" style="color:#fff" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12h16"/></svg></div>
    <button style="position:relative;margin:10px;width:80px;height:40px;border:0;background:transparent"><span style="position:absolute;inset:0;background:#24164e;border-radius:20px"></span><svg id="icone-na-pilula" style="position:relative;color:#fff" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12h16"/></svg></button>
    <button id="botao-pseudo"><svg id="icone-na-pseudo" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12h16"/></svg></button>
    <svg id="icone-bom"    style="color:#24164e" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12h16"/></svg>
    <button id="botao-rotulado" style="margin:10px;width:160px;height:40px;background:#fff;border:1px solid rgba(36,22,78,.13);color:#16131f">SEMANA ANTERIOR</button>
    <button id="botao-rotulo-apagado" style="margin:10px;width:160px;height:40px;background:#fff;border:1px solid rgba(36,22,78,.13);color:#f2f2f2">SEMANA ANTERIOR</button>
    <button id="botao-rotulo-escondido" style="margin:10px;width:80px;height:40px;background:#fff;border:1px solid rgba(36,22,78,.13);color:#16131f"><span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">SEMANA ANTERIOR</span></button>
    <button id="botao-rotulo-rolado" style="position:absolute;top:1560px;left:10px;width:160px;height:200px;display:flex;flex-direction:column;justify-content:flex-end;background:#fff;border:1px solid rgba(36,22,78,.13);color:#16131f"><span>SEMANA ANTERIOR</span></button>
    <div id="folha-tabindex" tabindex="-1" style="margin:10px;width:80px;height:40px;border:2px solid rgba(36,22,78,.13)"></div>
    <button id="botao-divisor" style="margin:10px;width:80px;height:40px;background:#fff;border:0;border-top:1px solid rgba(36,22,78,.13)"></button>
    <svg id="selo-de-fora" viewBox="0 0 24 24" width="24" height="24" style="margin:10px"><path d="M0 0h24v24H0z" fill="#16131f"/><svg id="icone-aninhado" x="7" y="7" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2"><path d="M4 4h16v16H4z"/></svg></svg>
  </body>`);
  const r = await page.evaluate(SONDA_NAO_TEXTO);
  const achou = (lista, id) => lista.find((x) => x.id === id);
  confere(!!achou(r.bordas, 'borda-fraca'), 'prova: borda rgba(0,0,0,.02) sobre branco reprova', r.bordas);
  // ATENÇÃO: rgba(36,22,78,.13) (o --linha do claro) sobre branco dá 1,3:1, NÃO 3:1. A sonda é fiel à conta; a prova registra o fato.
  const l = achou(r.bordas, 'borda-linha');
  confere(!!l && l.cr > 1.2 && l.cr < 1.4 && l.controle === false, 'prova: borda rgba(36,22,78,.13) (--linha no claro) mede 1,3:1, reprova e é marcada como contêiner (decorativa)', l);
  const bd = achou(r.bordas, 'botao-divisor');
  confere(!!bd && bd.controle === false, 'prova: borda de um lado só num <button> (o filete do divide-y) é listada, mas NÃO como contorno de controle', bd);
  confere(!achou(r.icones, 'icone-aninhado') && !achou(r.incertos, 'icone-aninhado'), 'prova: <svg> aninhado (a coroa dentro do selo) não é medido sozinho contra a página', { icones: r.icones, incertos: r.incertos });
  const ft = achou(r.bordas, 'folha-tabindex');
  confere(!!ft && ft.controle === false, 'prova: a mesma borda num tabindex="-1" (contêiner de folha) reprova mas NÃO é controle', ft);
  const bl = achou(r.bordas, 'botao-linha');
  confere(!!bl && bl.controle === true, 'prova: a mesma borda num <button> SEM rótulo reprova e é marcada como controle', bl);
  // Isenção do rótulo (17/12, decisão do dono): a WCAG 1.4.11 só exige 3:1 da pista que é NECESSÁRIA
  // para identificar o componente. Um botão que mostra o próprio nome legível já se identifica pelo
  // texto; o filete em volta é enfeite, como o de um contêiner. É o que acontece nos cartões do
  // Acesso Rápido e nas pílulas do Uso do app, cujas bordas medem ~1,1:1 nos DOIS temas — subi-las
  // a 3:1 mudaria o modo original, que o dono mantém intocado.
  const br = achou(r.bordas, 'botao-rotulado');
  confere(!!br && br.controle === false, 'prova: <button> com rótulo de texto LEGÍVEL (>=3:1) tem a borda isenta — o texto já identifica o controle', br);
  // Os dois lados que MORDEM: rótulo ilegível e rótulo só para leitor de tela não isentam nada.
  const ba = achou(r.bordas, 'botao-rotulo-apagado');
  confere(!!ba && ba.controle === true, 'prova: <button> cujo rótulo some no fundo (<3:1) continua cobrando 3:1 da borda', ba);
  const brr = achou(r.bordas, 'botao-rotulo-rolado');
  confere(!!brr && brr.controle === false, 'prova: rótulo que ficou ABAIXO da dobra ainda isenta (a isenção é do controle, não da rolagem)', brr);
  const be = achou(r.bordas, 'botao-rotulo-escondido');
  confere(!!be && be.controle === true, 'prova: rótulo invisível (sr-only) não isenta: a borda continua sendo a única pista', be);
  confere(!achou(r.bordas, 'borda-forte'), 'prova: borda #6b6b6b sobre branco passa', r.bordas);
  confere(!achou(r.bordas, 'sem-borda') && !achou(r.bordas, 'transparente'), 'prova: largura 0 e borda transparente não contam', r.bordas);
  confere(!!achou(r.icones, 'icone-fraco'), 'prova: <svg> com color quase igual ao fundo reprova', r.icones);
  confere(!achou(r.icones, 'icone-bom'), 'prova: <svg> com contraste folgado passa', r.icones);
  // A sonda LÊ as paradas do degradê e mede contra a de pior contraste (varredura do Modo claro,
  // 14/12, cegueira 2: antes qualquer degradê virava "não sei medir" e a letra da música passou
  // ilegível). Branco sobre degradê escuro é medido e PASSA: não é acusado e também não é incerto.
  confere(!achou(r.icones, 'icone-no-degrade') && !achou(r.incertos, 'icone-no-degrade'), 'prova: ícone branco sobre degradê ESCURO é medido contra a parada de pior contraste e passa (nem acusado nem incerto)', { icones: r.icones, incertos: r.incertos });
  // E o lado que MORDE: o mesmo ícone branco sobre degradê CLARO tem de sair MEDIDO (cr real e
  // baixo), não com a mão na cabeça. Sem esta, a prova de cima passaria também se a sonda voltasse
  // a desculpar todo degradê — aí o cr não existiria. ATENÇÃO, lacuna conhecida (15/12): hoje ele
  // ainda cai em `incertos` e NÃO é acusado, porque o `fundoEImagem` deste roteiro desculpa
  // qualquer ancestral com background-image, degradê junto com foto. A sonda já sabe medir
  // degradê; este roteiro ainda não usa isso para acusar. Decisão do dono pendente.
  const degradeClaro = achou(r.incertos, 'icone-no-degrade-claro') || achou(r.icones, 'icone-no-degrade-claro');
  confere(!!degradeClaro && degradeClaro.cr > 0 && degradeClaro.cr < 3, 'prova: ícone branco sobre degradê CLARO sai com contraste MEDIDO e reprovável (cr real, não "não sei")', { achado: degradeClaro, incertos: r.incertos });
  // a pílula é um <span> irmão do ícone, dentro do mesmo botão (o fundo(el) não a enxerga, é só ancestral): também vai para `incertos`
  // A sonda RESOLVE a pílula irmã (camada `absolute` que nem o pai pinta nem o elementsFromPoint
  // devolve; é a aba ativa do framer-motion): acha por geometria. Então o ícone não é acusado E
  // também não cai em "incertos" — é medido contra o fundo certo. Antes de a sonda saber disso,
  // esta prova exigia o contrário (que fosse para "incertos"), e passou a reprovar quando a sonda
  // melhorou. A prova agora cobra o comportamento bom.
  confere(!achou(r.icones, 'icone-na-pilula') && !achou(r.incertos, 'icone-na-pilula'), 'prova: ícone branco sobre pílula escura irmã (mesmo botão) é medido contra a pílula: não é acusado nem fica incerto', { icones: r.icones, incertos: r.incertos });
  // o fundo do item ativo também pode ser o ::before do botão (o "Criar" do menu lateral): idem
  confere(!achou(r.icones, 'icone-na-pseudo') && !achou(r.incertos, 'icone-na-pseudo'), 'prova: ícone branco sobre ::before escuro do botão é medido contra o ::before: não é acusado nem fica incerto', { icones: r.icones, incertos: r.incertos });
  const b = achou(r.bordas, 'borda-fraca');
  confere(!!b && b.cr < 1.1, 'prova: a razão medida da borda fraca vem junto (≈1,0:1)', b);
  await page.close();
}

// Folha modal (23/12): páginas próprias, porque uma folha aberta tiraria da conta provas de cima.
if (quer('prova')) {
  const page = await browser.newPage();
  await page.setViewportSize({ width: 600, height: 600 });
  const borda = 'width:80px;height:40px;background:#fff;border:1px solid rgba(36,22,78,.13)';
  const botao = (id, onde = '') => `<button id="${id}" style="${onde}${borda}"></button>`;
  const folha = (n = '', extra = '') => `<div id="embrulho${n}" style="position:fixed;inset:0">
      <div id="veu${n}" style="position:absolute;inset:0;border:2px solid rgba(0,0,0,.02)"></div>
      <div id="folha${n}" role="dialog" aria-modal="true" style="position:absolute;left:0;right:0;bottom:0;height:150px;background:#fff;${extra}">
        ${botao('dentro' + n)}
        <svg id="icone-dentro${n}" style="color:#f4f4f4" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12h16"/></svg>
      </div>
    </div>`;
  const pagina = `<body style="margin:0;background:#fff">${botao('lado', 'position:absolute;left:10px;top:10px;')}${botao('atras', 'position:absolute;left:300px;top:10px;')}${folha()}</body>`;
  const medir = async (html, mexer) => {
    await page.setContent(html);
    if (mexer) await page.evaluate(mexer);
    const r = await page.evaluate(SONDA_NAO_TEXTO);
    return [...r.bordas, ...r.icones].map((x) => x.id).filter((id) => id && !id.startsWith('embrulho')).sort().join(' ');
  };
  const prova = (achado, esperado, msg) => confere(achado === esperado, `prova: ${msg}`, achado);
  prova(await medir(pagina), 'dentro icone-dentro veu',
    'folha modal com véu de tela cheia: o que está coberto sai da conta; folha e véu são medidos');
  prova(await medir(pagina, () => { document.getElementById('embrulho').style.left = '200px'; }), 'dentro icone-dentro lado veu',
    'elemento AO LADO da folha (modal que não cobre a página toda) continua medido');
  prova(await medir(pagina, () => { document.getElementById('folha').removeAttribute('aria-modal'); }), 'atras dentro icone-dentro lado veu',
    'diálogo sem aria-modal não tira nada da conta');
  prova(await medir(pagina, () => { document.getElementById('folha').style.display = 'none'; }), 'atras lado veu',
    'folha modal montada com display:none não conta');
  prova(await medir(pagina, () => { document.getElementById('embrulho').style.opacity = '0'; }), 'atras lado',
    'folha modal com opacity:0 não cega a página');
  // Toast/popover em portal POR CIMA do véu, fora do embrulho: quem está no topo é ele, então é medido,
  // mesmo havendo uma camada da folha logo abaixo dele no mesmo ponto.
  prova(await medir(pagina.replace('</body>', botao('toast', 'position:fixed;left:10px;top:200px;z-index:10;') + '</body>')), 'dentro icone-dentro toast veu',
    'elemento POR CIMA do véu, fora do embrulho da folha (toast, popover em portal): continua medido');
  // A segunda folha é baixa: o conteúdo da primeira fica por baixo do véu dela.
  prova(await medir(pagina.replace('</body>', folha('2', 'height:60px;') + '</body>')), 'dentro dentro2 icone-dentro icone-dentro2 veu veu2',
    'folhas empilhadas: a de baixo continua medida');
  // Pai que não é `fixed` não é embrulho: o irmão da folha não faz parte da camada.
  prova(await medir(`<body style="margin:0;background:#fff">${botao('sob-irmao', 'position:absolute;left:10px;top:10px;')}
    <div><div style="position:absolute;left:0;top:0;width:200px;height:100px"></div>
    <div role="dialog" aria-modal="true" style="position:fixed;left:0;right:0;bottom:0;height:100px">${botao('dentro')}</div></div></body>`), 'dentro sob-irmao',
    'pai não fixo não entra na camada da folha');
  // Página travada com body `fixed`: o body não vira embrulho.
  prova(await medir(`<body style="margin:0;background:#fff;position:fixed;inset:0">${botao('atras', 'position:absolute;left:10px;top:10px;')}
    <div role="dialog" aria-modal="true" style="position:fixed;inset:0">${botao('dentro', 'position:absolute;left:300px;top:200px;')}</div></body>`), 'dentro',
    'body fixo não entra na camada da folha');
  // Caixas que passam da borda da janela: o centro da caixa está fora dela; vale o centro da parte visível.
  const comBorda = (onde) => pagina.replace('</body>', botao('borda', `position:absolute;z-index:-1;${onde}`) + '</body>');
  prova(await medir(comBorda('left:300px;top:-30px;')), 'dentro icone-dentro veu',
    'parte visível sob o véu e centro da caixa ACIMA da janela: sai da conta');
  prova(await medir(comBorda('left:-60px;top:100px;')), 'dentro icone-dentro veu',
    'parte visível sob o véu e centro da caixa À ESQUERDA da janela: sai da conta');
  prova(await medir(comBorda('left:10px;top:-30px;'), () => { document.getElementById('embrulho').style.left = '200px'; }), 'borda dentro icone-dentro lado veu',
    'parte visível livre e centro da caixa fora da janela: continua medida');
  // Só a beirada (3 dos 10 px à vista) está coberta: o ponto é o centro da parte visível, não o limite da janela.
  prova(await medir(`<body style="margin:0;background:#fff">${botao('borda', 'position:absolute;left:10px;top:-30px;')}
    <div role="dialog" aria-modal="true" style="position:fixed;left:0;top:0;width:600px;height:3px">x</div></body>`), 'borda',
    'só a beirada coberta, meio da parte visível livre: continua medida');
  await page.close();
}

const provaOk = falhas === 0;
// ---- prova dos dois "não sei medir" (página própria: um véu de tela cheia estragaria as provas
// de cima). São os mesmos ajudantes que a auditoria de TEXTO usa para separar falha de falso
// positivo, então a prova deles vale para as duas auditorias.
const SONDA_NAO_SEI = comAjudasDeCor((_arg, { cobertoPorOpaco, fundoNaoMedivel }) => {
  const r = {};
  for (const id of ['atras-do-veu', 'na-frente', 'sobre-foto', 'sobre-foto-embrulhada', 'sobre-foto-em-transicao', 'sobre-degrade', 'sobre-superficie']) {
    const el = document.getElementById(id);
    r[id] = el ? { coberto: cobertoPorOpaco(el), naoMedivel: fundoNaoMedivel(el) } : null;
  }
  return r;
});

if (quer('prova')) {
  const page = await browser.newPage();
  await page.setViewportSize({ width: 600, height: 600 });
  await page.setContent(`<body style="margin:0;background:#fff">
    <p id="atras-do-veu" style="margin:0">texto da página, por baixo do visualizador</p>
    <div style="position:absolute;top:0;left:0;width:600px;height:24px;background:#000;z-index:5"><p id="na-frente" style="margin:0;color:#fff">texto do visualizador</p></div>
    <div style="position:relative;width:200px;height:80px"><img alt="" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style="position:absolute;inset:0;width:100%;height:100%"><p id="sobre-foto" style="position:relative;margin:0;color:#fff">nome sobre a capa</p></div>
    <div style="width:200px;height:40px;background:linear-gradient(#222,#000)"><p id="sobre-degrade" style="margin:0;color:#fff">sobre degradê</p></div>
    <!-- o jeito que o app monta cartão: a capa vai dentro de um embrulho absolute inset-0 e o
         título é IRMÃO desse embrulho. Olhar só os filhos diretos não acha a capa. -->
    <div style="position:relative;width:200px;height:80px;background:#f1eff9"><div style="position:absolute;inset:0;overflow:hidden"><img alt="" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style="position:absolute;inset:0;width:100%;height:100%"></div><p id="sobre-foto-embrulhada" style="position:relative;margin:0;color:#fff">título sobre a capa</p></div>
    <div style="position:relative;width:200px;height:80px;background:#f1eff9"><img alt="" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style="position:absolute;inset:0;width:100%;height:100%;opacity:0"><p id="sobre-foto-em-transicao" style="position:relative;margin:0;color:#fff">título sobre capa que ainda não entrou</p></div>
    <p id="sobre-superficie" style="margin:0;background:#f1eff9;color:#fff">branco sobre superfície clara</p>
  </body>`);
  const q = await page.evaluate(SONDA_NAO_SEI);
  await page.close();
  confere(q['atras-do-veu']?.coberto === true, 'prova: texto por baixo de um véu opaco de tela cheia é dado como COBERTO (não se mede o que não se vê)', q['atras-do-veu']);
  confere(q['na-frente']?.coberto === false, 'prova: o texto DO visualizador, por cima do véu, não é dado como coberto', q['na-frente']);
  confere(q['sobre-foto']?.naoMedivel === true, 'prova: texto em cima de <img> que cobre a caixa vai para "não sei medir" (a sonda só enxerga cor de CSS)', q['sobre-foto']);
  confere(q['sobre-foto-embrulhada']?.naoMedivel === true, 'prova: título sobre capa que está DENTRO de um embrulho absolute (como o cartão do app monta) também vai para "não sei medir"', q['sobre-foto-embrulhada']);
  confere(q['sobre-foto-em-transicao']?.naoMedivel === true, 'prova: capa com opacity 0 (crossfade, ou foto que não carregou no roteiro) ainda conta como foto: o lugar É de foto', q['sobre-foto-em-transicao']);
  confere(q['sobre-degrade']?.naoMedivel === false, 'prova: texto em cima de degradê É medido (a sonda lê as paradas; foto continua "não sei medir")', q['sobre-degrade']);
  confere(q['sobre-superficie']?.naoMedivel === false && q['sobre-superficie']?.coberto === false, 'prova: branco sobre superfície clara NÃO é desculpado: é falha de verdade', q['sobre-superficie']);
}

if (quer('prova')) console.log(`\n${total - falhas}/${total} OK (prova)`);

// ---- levantamento do app (RELATÓRIO, não falha o roteiro: a lista é o insumo da Task 8)
async function levantar(tema) {
  const claro = tema === 'claro';
  console.log(`\n== levantamento do app no ${tema.toUpperCase()} (relatório; não entra na contagem da prova) ==`);
  const achados = []; // { cena, vista, tipo: 'borda'|'icone', ...item }
  const falhasDeCena = [];
  const incertos = []; // reprovados só no papel: o fundo é imagem/degradê/camada irmã, que a sonda não sabe medir
  for (const t of TELAS_NOVAS.filter((x) => !TELAS.length || TELAS.includes(x.nome))) {
    for (const [w, h] of VISTAS) {
      const rot = w >= 600 && h < 500 ? `deitado ${w}x${h}` : `${w}px`;
      const dados = dadosDaCena(t);
      const r = await abrirPagina(browser, { largura: w, altura: h, perfil: 'admin', toque: true, beta: { modo: 'todos', versao: 'beta' }, dados, base: BASE });
      const { page, ctx } = r;
      if (dados !== DADOS_MEDIR) await simularFotosLook(page);
      if (claro) {
        // mesmo jeito de scripts/navegador/tema.mjs: semeia uma vez por aba (um reload não desfaz o que o app gravou)
        await ctx.addInitScript(() => { try { if (!sessionStorage.getItem('__tema_semeado')) { sessionStorage.setItem('__tema_semeado', '1'); localStorage.setItem('empire_tema', 'claro'); localStorage.setItem('empire_tema_ativo', 'claro'); } } catch {} });
      }
      try {
        await irPara(page, BASE + '/notificacoes'); await page.waitForTimeout(1200);
        await irPara(page, BASE + t.url);
        await page.waitForLoadState('networkidle').catch(() => {});
        await page.waitForTimeout(1500);
        if (t.abrirFolha) { await t.abrirFolha(page); await esperarEntrada(page); }
        const ativo = await page.evaluate(() => document.documentElement.classList.contains('tema-claro'));
        if (ativo !== claro) { falhasDeCena.push(`${t.nome} ${rot}: tema errado (tema-claro=${ativo})`); await ctx.close(); continue; }
        if (FOTOS) await page.screenshot({ path: join(FOTOS, `nao-texto-${tema}-${t.nome}-${w}x${h}.png`) });
        const v = await page.evaluate(SONDA_NAO_TEXTO);
        for (const b of v.bordas) achados.push({ cena: t.nome, vista: rot, tipo: 'borda', ...b });
        for (const ic of v.icones) achados.push({ cena: t.nome, vista: rot, tipo: 'icone', ...ic });
        incertos.push(...v.incertos.map((x) => ({ cena: t.nome, vista: rot, ...x })));
        const nb = v.bordas.length, nc = v.bordas.filter((b) => b.controle).length;
        // FALHA = só o que a norma exige corrigir (controle + ícone). Borda de contêiner/divisor
        // entra na conta ao lado, como informação: ver "O que conta como falha" no cabeçalho.
        console.log(`${nc + v.icones.length === 0 ? 'OK   ' : 'FALHA'} [${tema}] ${t.nome} ${rot}: borda de controle < 3:1 = ${nc}, ícones < 3:1 = ${v.icones.length} (+ ${nb - nc} bordas de contêiner, isentas)`);
      } catch (e) {
        falhasDeCena.push(`${t.nome} ${rot}: ${String(e).slice(0, 160)}`);
      }
      await ctx.close();
    }
  }
  // Resumo: elemento único por cena (as 5 vistas repetem o mesmo elemento; conta a MAIOR razão ruim = a pior vista).
  const chave = (a) => `${a.tipo}|${a.cena}|${a.n}`;
  const unicos = new Map();
  for (const a of achados) { const k = chave(a); const o = unicos.get(k); if (!o || a.cr < o.cr) unicos.set(k, { ...a, vistas: new Set([...(o?.vistas ?? []), a.vista]) }); else o.vistas.add(a.vista); }
  const lista = [...unicos.values()];
  const bordas = lista.filter((a) => a.tipo === 'borda'), icones = lista.filter((a) => a.tipo === 'icone');
  console.log(`\n--- ${tema.toUpperCase()}: ${bordas.length} bordas (${bordas.filter((b) => b.controle).length} de controle, ${bordas.filter((b) => !b.controle).length} de contêiner) e ${icones.length} ícones abaixo de 3:1 (elementos distintos por cena; ${achados.length} ocorrências nas vistas)`);
  const porCena = new Map();
  for (const a of lista) { if (!porCena.has(a.cena)) porCena.set(a.cena, []); porCena.get(a.cena).push(a); }
  for (const [cena, itens] of porCena) {
    console.log(`  ${cena}:`);
    for (const a of itens.sort((x, y) => x.cr - y.cr)) console.log(`    ${a.tipo === 'borda' ? `borda ${a.controle ? 'CONTROLE ' : 'contêiner'}` : 'ícone           '} ${String(a.cr).replace('.', ',')}:1  ${a.n}  [${[...a.vistas].join(', ')}]`);
  }
  const iu = new Set(incertos.map((x) => `${x.tipo}|${x.cena}|${x.n}`));
  console.log(`  (fora da conta: ${iu.size} elementos com fundo de imagem/degradê ou de camada irmã (pílula), que a sonda não mede; ${incertos.filter((x) => x.tipo === 'icone').length + incertos.filter((x) => x.tipo === 'borda').length} ocorrências nas vistas)`);
  for (const f of falhasDeCena) console.log(`  CENA NÃO MEDIDA: ${f}`);
  return { bordas: bordas.length, controle: bordas.filter((b) => b.controle).length, icones: icones.length, semMedir: falhasDeCena.length };
}

const resumo = {};
if (quer('claro') || quer('escuro')) {
  const motivo = await conferirServidorNoDist(BASE);
  if (motivo) { console.error(`SERVIDOR FORA DE DIA — ${motivo}`); await browser.close(); process.exit(2); }
  if (quer('claro')) resumo.claro = await levantar('claro');
  if (quer('escuro')) resumo.escuro = await levantar('escuro');
  console.log(`\nRESUMO DO LEVANTAMENTO: ${JSON.stringify(resumo)}`);
}

await browser.close();
// Só a prova decide o código de saída; o levantamento é relatório.
process.exit(provaOk ? 0 : 1);
