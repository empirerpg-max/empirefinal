// Teste de estresse da sala da Empire TV (fase 1d, Task 2 — só medição, nada corrigido).
//
// Monta a sala da VERSÃO ANTERIOR (/tv?sala=7, jogador, chave do Beta desligada) com:
//   - chat do Supabase simulado: histórico de HISTORICO mensagens (metade GIF em vídeo
//     `VIDGIF::/gif-teste/N.mp4`) pelo REST e TAXA mensagens/s chegando pelo websocket
//     do Realtime (falso, protocolo vsn 2.0.0 do realtime-js) durante MINUTOS;
//   - vídeo HLS local "ao vivo" (lista deslizante gerada aqui, segmentos do ffmpeg)
//     tocando no player do app (PlayerAppHls / hls.js);
//   - /api/* pelo comum.mjs (login falso; o resto responde {}), hosts de fora bloqueados.
// A cada AMOSTRA_S segundos grava uma linha no CSV: Performance.getMetrics (heap, nós,
// listeners, tempo de tarefa/script), tarefas longas (> 50 e > 200 ms), FPS (rAF), <video>
// de GIF vivos/tocando, callbacks de ResizeObserver, intervalos ativos, commits do React,
// pedidos por minuto e memória dos processos do Chromium (PSS do /proc).
// No fim, com SONDA_S > 0, liga por SONDA_S segundos a sonda de render (quais componentes
// rodam a cada commit: WatchView, ChatPanel, PlayerAppHls) — fora da janela medida,
// porque percorrer a árvore do React a cada commit pesa.
//
// Uso:
//   1. bun run build && bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8799
//   2. node scripts/navegador/tv-estresse.mjs
//   opcional: CONFIGS=celular,computador  MINUTOS=10  TAXA=3  HISTORICO=150  AMOSTRA_S=30
//             SONDA_S=60  PREFIXO=antes  SAIDA=<pasta>  GIFS_DISTINTOS=30  GIF_FRACAO=0.5  BASE=http://localhost:8799
//   CICLOS_VISIBILIDADE=N: no fim, N voltas do segundo plano (evento visibilitychange) a cada 3 s.
//   controles (de onde vem a memória fora do heap JS): TAXA=0 (só vídeo, chat parado) e GIF_FRACAO=0 (só texto).
// Saída (SAIDA, ou $SCRATCH/estresse, ou scripts/navegador/saida/estresse): <SAIDA>/<PREFIXO>-<config>.csv, <PREFIXO>-<config>.json (resumo, tarefas longas,
// sonda) e <PREFIXO>-<config>.png. Precisa do ffmpeg (gera o HLS e o GIF .mp4 em <SAIDA>/midia).
//
// Modo `--checar` (fase 1d, Task 6): roda curto (padrão: só celular, MINUTOS=0.5, SONDA_S=30,
// PREFIXO=checar) e sai com código 1 se, nos commits de mensagem do chat, rodarem em média mais
// de LIMITE_RENDER_PCT (20) % dos componentes montados — antes da correção eram 76 % (as 150
// linhas do chat rodando a cada mensagem). Ex.: node scripts/navegador/tv-estresse.mjs --checar
//
// VERSAO=beta (fase 1d, Task 10): mede a sala do BETA (chave "todos", versão beta) com o chat
// compacto (ChatBeta/LinhaChatBeta) em vez da versão anterior. Ex.: VERSAO=beta node scripts/navegador/tv-estresse.mjs --checar
// Com VERSAO=beta também chegam TAXA reações/s pelo tempo real (Task 11: chips embaixo das linhas) e o
// --checar falha se houver leitura de `tv_chat_reacoes` durante a rajada (só a carga inicial lê).

import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { carregarPlaywright, loginFalso, coletarErros, instalarRotas, estadoBeta, DADOS_PADRAO, BASE_PADRAO } from './comum.mjs';

const BASE = BASE_PADRAO;
const CHECAR = process.argv.includes('--checar');
const VERSAO = process.env.VERSAO === 'beta' ? 'beta' : 'anterior';
const LIMITE_RENDER_PCT = Number(process.env.LIMITE_RENDER_PCT || 20);
// Catraca de memória e fluidez (30/12/2026). O `--checar` só olhava a
// porcentagem de componentes que renderizam — memória e quadros por segundo
// estavam no CSV, à vista, e nada reprovava por eles. Foi esse buraco que
// deixou passar a "tela cinza" (a aba morta por memória no celular).
//
// Os limites são de REGRESSÃO, não a meta: ficam logo acima do que o código
// de hoje mede (renderer 381 MB e 29,8 FPS na sala completa, perfil celular),
// para acusar quem piorar. A meta da spec (350 MB e 50 FPS) ainda não foi
// alcançada — ver docs/empire-tv-sala-manual.md, seção 4.1. Prova de que
// pegam: a tentativa de `backBufferLength: 0` em 30/12 levou o renderer a
// 414 MB e subindo, e teria sido reprovada aqui.
const LIMITE_PSS_RENDER_MB = Number(process.env.LIMITE_PSS_RENDER_MB || 400);
const FPS_MINIMO = Number(process.env.FPS_MINIMO || 25);
const CRESCIMENTO_FIM_MB_MIN = Number(process.env.CRESCIMENTO_FIM_MB_MIN || 15);
/** Abaixo disto a corrida é curta demais para a memória estabilizar: a catraca de plateau pula. */
const MINUTOS_PARA_PLATEAU = 6;
const SAIDA = process.env.SAIDA || (process.env.SCRATCH ? join(process.env.SCRATCH, 'estresse') : join(dirname(fileURLToPath(import.meta.url)), 'saida', 'estresse'));
const MINUTOS = Number(process.env.MINUTOS || (CHECAR ? 0.5 : 10));
const TAXA = Number(process.env.TAXA || 3);
const HISTORICO = Number(process.env.HISTORICO || 150);
const AMOSTRA_S = Number(process.env.AMOSTRA_S || 30);
const SONDA_S = Number(process.env.SONDA_S ?? (CHECAR ? 30 : 60));
const PREFIXO = process.env.PREFIXO || (CHECAR ? 'checar' : 'antes') + (process.env.VERSAO === 'beta' ? '-beta' : '');
const GIFS_DISTINTOS = Number(process.env.GIFS_DISTINTOS || 30);
// Fração das mensagens AO VIVO que são GIF (o histórico é sempre metade): 0,5 padrão; 0 = só texto (controle).
const GIF_FRACAO = Number(process.env.GIF_FRACAO ?? 0.5);
const CONFIGS_TODAS = {
  celular: { largura: 390, altura: 844, dsf: 3, mobile: true, cpu: 4 },
  computador: { largura: 1300, altura: 800, dsf: 1, mobile: false, cpu: 1 },
};
const CONFIGS = (process.env.CONFIGS || (CHECAR ? 'celular' : 'celular,computador')).split(',').filter(Boolean);
const PROGRAMA_ID = '7';
const MIDIA = join(SAIDA, 'midia');
mkdirSync(MIDIA, { recursive: true });

/** MB por minuto que a memória ainda sobe no último terço das amostras (0 = estabilizou). */
function crescimentoFinal(linhas) {
  const n = linhas.length;
  if (n < 4) return null;
  const de = linhas[Math.floor(n * 2 / 3)];
  const ate = linhas.at(-1);
  const minutos = (Number(ate.t_s) - Number(de.t_s)) / 60;
  if (!(minutos > 0)) return null;
  return +((Number(ate.pss_total_mb) - Number(de.pss_total_mb)) / minutos).toFixed(1);
}

// ---------------------------------------------------------------- mídia de teste (ffmpeg)
function gerarMidia() {
  const hlsDir = join(MIDIA, 'hls');
  if (!existsSync(join(hlsDir, 'stream.m3u8'))) {
    mkdirSync(hlsDir, { recursive: true });
    // 30 s, 1280x720, H.264 + AAC, segmentos de 2 s (GOP fixo) — a lista "ao vivo" repete em laço.
    execSync(`ffmpeg -y -loglevel error -f lavfi -i testsrc2=size=1280x720:rate=30 -f lavfi -i sine=frequency=440:sample_rate=44100 -t 30 -c:v libx264 -preset veryfast -profile:v main -g 60 -keyint_min 60 -sc_threshold 0 -pix_fmt yuv420p -c:a aac -b:a 96k -f hls -hls_time 2 -hls_list_size 0 -hls_playlist_type vod -hls_segment_filename '${hlsDir}/seg%03d.ts' '${hlsDir}/stream.m3u8'`);
  }
  if (!existsSync(join(MIDIA, 'gif.mp4'))) {
    // "GIF" do chat: 3 s em laço, 320x240, 15 fps, H.264 sem áudio (como os VIDGIF:: do app).
    execSync(`ffmpeg -y -loglevel error -f lavfi -i testsrc=size=320x240:rate=15 -t 3 -c:v libx264 -preset veryfast -pix_fmt yuv420p -an -movflags +faststart '${join(MIDIA, 'gif.mp4')}'`);
  }
  const m3u8 = readFileSync(join(hlsDir, 'stream.m3u8'), 'utf8');
  const segs = [];
  let dur = 0;
  for (const l of m3u8.split('\n')) {
    if (l.startsWith('#EXTINF:')) dur = parseFloat(l.slice(8));
    else if (l.endsWith('.ts')) segs.push({ nome: l.trim(), dur });
  }
  const buf = Object.fromEntries(readdirSync(hlsDir).filter((f) => f.endsWith('.ts')).map((f) => [f, readFileSync(join(hlsDir, f))]));
  return { segs, buf, gif: readFileSync(join(MIDIA, 'gif.mp4')) };
}
const MID = gerarMidia();

/** Lista HLS "ao vivo": janela de 6 segmentos andando com o relógio, repetindo os 15 em laço (com descontinuidade na volta). */
function listaAoVivo(inicio) {
  const N = MID.segs.length;
  const segDur = MID.segs[0].dur;
  const k = Math.floor((Date.now() - inicio) / 1000 / segDur) + 6;
  const f = Math.max(0, k - 6);
  let s = `#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:${Math.ceil(segDur)}\n#EXT-X-MEDIA-SEQUENCE:${f}\n#EXT-X-DISCONTINUITY-SEQUENCE:${Math.floor(f / N)}\n`;
  for (let i = f; i < k; i++) {
    if (i > f && i % N === 0) s += '#EXT-X-DISCONTINUITY\n';
    s += `#EXTINF:${MID.segs[i % N].dur.toFixed(3)},\n/hls-teste/${MID.segs[i % N].nome}?i=${i}\n`;
  }
  return s;
}

// ---------------------------------------------------------------- chat simulado
const NOMES = ['Bia Kalli', 'Oruã', 'Kai Moreau', 'Íris Sol', 'Lumi Ray', 'Dante Cruz', 'Nova Valente', 'Ana Lu', 'Theo M.', 'Gabi R.', 'Rafa P.', 'Duda S.', 'Leo K.', 'Mari V.', 'Caio T.', 'Nina F.', 'Juju B.', 'Pedro H.', 'Lia C.', 'Vini A.'];
const FRASES = ['que look!!!', 'AAAAA', 'ela entrou 😭😭', 'quem é esse?', 'som tá baixo aqui', 'vem prêmio', 'kkkkkkkk', 'icônica demais', 'socorro', 'esse palco 🔥🔥', 'merecido', 'roubaram ela', 'tô passando mal', 'alguém mais travou?', 'GRANDE NOITE'];
let seq = 0;
function mensagem(ts, comGif) {
  const n = seq++;
  const user = NOMES[n % NOMES.length];
  const text = comGif ? `VIDGIF::/gif-teste/${n % GIFS_DISTINTOS}.mp4` : `${FRASES[n % FRASES.length]} #${n}`;
  return {
    id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    programa_id: PROGRAMA_ID, user_name: user, user_id: `u${n % NOMES.length}`, user_photo: null, text,
    reply_to: n % 9 === 4 ? { id: `00000000-0000-4000-8000-${String(Math.max(0, n - 1)).padStart(12, '0')}`, user: NOMES[(n - 1 + NOMES.length) % NOMES.length], text: 'mensagem anterior' } : null,
    created_at: new Date(ts).toISOString(),
  };
}
const COLUNAS = [['id', 'uuid'], ['programa_id', 'text'], ['user_name', 'text'], ['user_id', 'text'], ['user_photo', 'text'], ['text', 'text'], ['reply_to', 'jsonb'], ['created_at', 'timestamptz']].map(([name, type]) => ({ name, type }));

// ---------------------------------------------------------------- script na página (antes do app)
function sondaNaPagina() {
  const E = (window.__est = { lt: [], fpsSeg: [], roCb: 0, roCbChat: 0, roEntries: 0, ativos: new Map(), intervalsCriados: 0, timeoutsCriados: 0, commits: 0, sonda: null });
  try {
    new PerformanceObserver((l) => { for (const e of l.getEntries()) E.lt.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true });
  } catch {}
  let seg = Math.floor(performance.now() / 1000), cont = 0;
  const tick = () => {
    const s = Math.floor(performance.now() / 1000);
    if (s !== seg) { E.fpsSeg.push(cont); for (let i = seg + 1; i < s; i++) E.fpsSeg.push(0); seg = s; cont = 0; }
    cont++;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  const RO = window.ResizeObserver;
  if (RO) window.ResizeObserver = class extends RO {
    constructor(cb) {
      super((entries, obs) => {
        E.roCb++; E.roEntries += entries.length;
        if (entries.some((e) => e.target.querySelector && e.target.querySelector('[id^="tvmsg-"]'))) E.roCbChat++;
        return cb(entries, obs);
      });
    }
  };
  const sI = window.setInterval, cI = window.clearInterval, sT = window.setTimeout, cT = window.clearTimeout;
  window.setInterval = function (fn, ms, ...a) { const id = sI.call(window, fn, ms, ...a); E.ativos.set(id, ms || 0); E.intervalsCriados++; return id; };
  window.clearInterval = function (id) { E.ativos.delete(id); return cI.call(window, id); };
  window.setTimeout = function (...a) { E.timeoutsCriados++; return sT.apply(window, a); };
  window.clearTimeout = function (id) { E.ativos.delete(id); return cT.call(window, id); };

  // Gancho do React (o mesmo que o DevTools usa): conta commits; com E.sonda ligado, vê quem renderizou.
  const COMP = new Set([0, 1, 11, 14, 15]);
  const fibraDe = (el) => { if (!el) return null; const k = Object.keys(el).find((x) => x.startsWith('__reactFiber$')); let f = k ? el[k] : null; while (f && !COMP.has(f.tag)) f = f.return; return f; };
  function analisar(root) {
    const S = E.sonda;
    const atual = new Set(); const rend = new Set();
    let total = 0;
    const pilha = [root.current];
    while (pilha.length) {
      const f = pilha.pop();
      atual.add(f);
      if (COMP.has(f.tag)) { total++; if (S.prev && !S.prev.has(f) && (f.alternate === null || (f.flags & 1))) rend.add(f); }
      if (f.sibling) pilha.push(f.sibling);
      if (f.child) pilha.push(f.child);
    }
    const primeira = !S.prev;
    S.prev = atual;
    if (primeira) return;
    const foi = (f) => !!f && (rend.has(f) || (f.alternate && rend.has(f.alternate)));
    const aba = [...document.querySelectorAll('button')].find((b) => /^(Participantes|Sobre)$/.test(b.textContent.trim()));
    const watch = fibraDe(aba);
    let paiWatch = watch && watch.return; while (paiWatch && !COMP.has(paiWatch.tag)) paiWatch = paiWatch.return;
    const lista = document.querySelector('[id^="tvmsg-"]')?.parentElement;
    const chat = fibraDe(lista?.parentElement);
    const player = fibraDe([...document.querySelectorAll('video')].find((v) => !v.closest('[id^="tvmsg-"]')));
    // Raiz do render (componente renderizado sem ancestral renderizado): 1º elemento do DOM dele, para identificar.
    const raizes = [];
    for (const f of rend) {
      let a = f.return, dentro = false;
      while (a) { if (rend.has(a)) { dentro = true; break; } a = a.return; }
      if (dentro) continue;
      let h = f.child; while (h && h.tag !== 5) h = h.child;
      const el = h && h.stateNode;
      raizes.push(el ? `${el.tagName.toLowerCase()}.${String(el.className || '').slice(0, 50)}` : `(sem DOM, tag ${f.tag})`);
    }
    if (S.reg.length < 5000) S.reg.push({ t: Math.round(performance.now()), total, rend: rend.size, raizes: raizes.slice(0, 5), watch: foi(watch), paiWatch: foi(paiWatch), chat: foi(chat), player: foi(player), linhas: document.querySelectorAll('[id^="tvmsg-"]').length });
  }
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    renderers: new Map(), supportsFiber: true,
    inject(r) { const id = this.renderers.size + 1; this.renderers.set(id, r); return id; },
    onScheduleFiberRoot() {}, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {}, checkDCE() {},
    onCommitFiberRoot(_id, root) { E.commits++; if (E.sonda) { try { analisar(root); } catch (e) { E.sonda.erro = String(e); } } },
  };
}

function lerAmostraNaPagina() {
  const E = window.__est;
  const lt = E.lt.splice(0);
  const fps = E.fpsSeg.splice(0);
  const r = { lt, fps, roCb: E.roCb, roCbChat: E.roCbChat, roEntries: E.roEntries, intervalsAtivos: E.ativos.size, intervalosMs: [...E.ativos.values()], intervalsCriados: E.intervalsCriados, timeoutsCriados: E.timeoutsCriados, commits: E.commits };
  const vids = [...document.querySelectorAll('video')];
  const gifs = vids.filter((v) => v.closest('[id^="tvmsg-"]'));
  const player = vids.find((v) => !v.closest('[id^="tvmsg-"]'));
  r.gifTotal = gifs.length;
  r.gifTocando = gifs.filter((v) => !v.paused).length;
  r.gifComSrc = gifs.filter((v) => v.getAttribute('src')).length;
  r.gifDecodificado = gifs.filter((v) => v.readyState >= 2).length;
  r.playerTempo = player ? Math.round(player.currentTime) : -1;
  r.playerTocando = player ? !player.paused : false;
  r.linhas = document.querySelectorAll('[id^="tvmsg-"]').length;
  const rows = document.querySelectorAll('[id^="tvmsg-"]');
  r.ultimoSeq = rows.length ? Number(rows[rows.length - 1].id.slice(-12)) : -1;
  r.imgs = document.images.length;
  r.elementos = document.getElementsByTagName('*').length;
  r.elementosChat = document.querySelector('[id^="tvmsg-"]')?.parentElement?.getElementsByTagName('*').length ?? 0;
  const sc = document.querySelector('[id^="tvmsg-"]')?.parentElement?.parentElement;
  r.noFim = sc ? Math.abs(sc.scrollHeight - sc.clientHeight - sc.scrollTop) < 40 : null;
  return r;
}

// ---------------------------------------------------------------- memória dos processos do Chromium
function memoriaProcessos() {
  try {
    const linhas = execSync('ps -eo pid=,ppid=,args=', { maxBuffer: 1 << 24 }).toString().trim().split('\n');
    const procs = linhas.map((l) => { const m = l.trim().match(/^(\d+)\s+(\d+)\s+(.*)$/); return m && { pid: +m[1], ppid: +m[2], args: m[3] }; }).filter(Boolean);
    const filhos = new Map();
    for (const p of procs) { if (!filhos.has(p.ppid)) filhos.set(p.ppid, []); filhos.get(p.ppid).push(p); }
    const todos = []; const fila = [process.pid];
    while (fila.length) { const pid = fila.shift(); for (const c of filhos.get(pid) || []) { todos.push(c); fila.push(c.pid); } }
    const pss = (pid) => { try { const m = readFileSync(`/proc/${pid}/smaps_rollup`, 'utf8').match(/^Pss:\s+(\d+)/m); return m ? +m[1] / 1024 : 0; } catch { return 0; } };
    let total = 0, renderer = 0, gpu = 0;
    for (const p of todos) {
      if (!/chrom|headless/i.test(p.args)) continue;
      const v = pss(p.pid); total += v;
      if (/--type=renderer/.test(p.args) && !/--extension-process/.test(p.args)) renderer = Math.max(renderer, v);
      if (/--type=gpu-process/.test(p.args)) gpu += v;
    }
    return { total: Math.round(total), renderer: Math.round(renderer), gpu: Math.round(gpu) };
  } catch { return { total: -1, renderer: -1, gpu: -1 }; }
}

// ---------------------------------------------------------------- uma configuração
async function rodar(chromium, nome) {
  const cfg = CONFIGS_TODAS[nome];
  if (!cfg) throw new Error(`config desconhecida: ${nome}`);
  console.log(`\n== ${nome}: ${cfg.largura}x${cfg.altura} dsf ${cfg.dsf} cpu x${cfg.cpu} — ${MINUTOS} min, ${TAXA} msg/s`);
  seq = 0;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport: { width: cfg.largura, height: cfg.altura }, deviceScaleFactor: cfg.dsf, isMobile: cfg.mobile, hasTouch: cfg.mobile,
    serviceWorkers: 'block',
  });
  await loginFalso(ctx, { perfil: 'jogador' });
  await ctx.addInitScript(sondaNaPagina);
  const page = await ctx.newPage();
  page.estado = VERSAO === 'beta' ? estadoBeta({ modo: 'todos', versao: 'beta' }) : estadoBeta({ modo: 'desligado', versao: 'anterior' });
  const erros = [];
  coletarErros(page, BASE, erros);

  const inicioHls = Date.now();
  const contagem = { api: {}, rest: 0, restAntigas: 0, restReacoes: 0, gif: 0, hls: 0 };
  const DADOS = {
    ...DADOS_PADRAO,
    '/api/tv/programas': (req) => {
      contagem.api['/api/tv/programas'] = (contagem.api['/api/tv/programas'] || 0) + 1;
      return { success: true, kick: { empiretv: { live: true, viewers: 1200, title: 'Red Carpet', playbackUrl: `${BASE}/hls-teste/live.m3u8` } }, data: [
        { id: PROGRAMA_ID, titulo: 'Red Carpet do VMA', categoria: 'Especial', ao_vivo: true, finalizado: false, espectadores: 1200, data: '03/12/2026', horario: '20:00', stream_url: 'https://kick.com/empiretv' },
      ],
      // Sala fixa (fase 1d); a versão de antes ignora o campo.
      sala: { programaId: PROGRAMA_ID, grupoChave: '03/12/2026|Red Carpet do VMA', aoVivo: true, proximo: null } };
    },
  };
  await instalarRotas(page, BASE, DADOS);
  // Por cima do comum.mjs (rotas registradas depois rodam antes): HLS, GIFs, Supabase REST e contagem de /api.
  const historico = [];
  const agora0 = Date.now();
  for (let i = 0; i < HISTORICO; i++) historico.push(mensagem(agora0 - (HISTORICO - i) * 4000, i % 2 === 1));
  const todas = [...historico];
  await page.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.pathname.startsWith('/rest/v1/')) {
      contagem.rest++;
      if (u.pathname === '/rest/v1/tv_chat_reacoes' && r.request().method() === 'GET') contagem.restReacoes++;
      if (r.request().method() !== 'GET') return r.fulfill({ status: 201, contentType: 'application/json', body: '{}' });
      if (u.pathname !== '/rest/v1/tv_chat_messages') return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      const lt = u.searchParams.get('created_at');
      const lim = Number(u.searchParams.get('limit') || 150);
      let lista;
      if (lt && lt.startsWith('lt.')) {
        contagem.restAntigas++;
        const antes = Date.parse(lt.slice(3));
        lista = [];
        for (let i = 1; i <= lim; i++) { const m = mensagem(antes - i * 4000, false); lista.push(m); }
      } else {
        lista = todas.slice(-lim).reverse();
      }
      return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'content-range': `0-${lista.length - 1}/*` }, body: JSON.stringify(lista) });
    }
    if (u.hostname !== new URL(BASE).hostname) return r.fallback();
    if (u.pathname === '/hls-teste/live.m3u8') { contagem.hls++; return r.fulfill({ status: 200, contentType: 'application/vnd.apple.mpegurl', headers: { 'cache-control': 'no-store' }, body: listaAoVivo(inicioHls) }); }
    if (u.pathname.startsWith('/hls-teste/')) { contagem.hls++; const b = MID.buf[u.pathname.slice('/hls-teste/'.length)]; return b ? r.fulfill({ status: 200, contentType: 'video/mp2t', body: b }) : r.fulfill({ status: 404, body: '' }); }
    if (u.pathname.startsWith('/gif-teste/')) { contagem.gif++; return r.fulfill({ status: 200, contentType: 'video/mp4', headers: { 'cache-control': 'public, max-age=3600' }, body: MID.gif }); }
    if (u.pathname.startsWith('/api/')) contagem.api[u.pathname] = (contagem.api[u.pathname] || 0) + 1;
    return r.fallback();
  });

  // Realtime falso (vsn 2.0.0: [join_ref, ref, topic, event, payload]).
  const canais = new Map(); // topic -> { joinRef, ids: [{id, filter}] }
  let proxId = 1000;
  const sockets = new Set();
  let wsAbertos = 0;
  await page.routeWebSocket(/\/realtime\/v1\/websocket/, (ws) => {
    wsAbertos++;
    sockets.add(ws);
    ws.onClose(() => sockets.delete(ws));
    ws.onMessage((raw) => {
      let m; try { m = JSON.parse(String(raw)); } catch { return; }
      const [joinRef, ref, topic, event, payload] = m;
      const responder = (resp) => ws.send(JSON.stringify([joinRef, ref, topic, 'phx_reply', { status: 'ok', response: resp }]));
      if (event === 'heartbeat') return responder({});
      if (event === 'phx_join') {
        const pcs = (payload?.config?.postgres_changes || []).map((f) => ({ ...f, id: proxId++ }));
        canais.set(topic, { ws, joinRef, ids: pcs });
        return responder({ postgres_changes: pcs });
      }
      if (event === 'phx_leave') { canais.delete(topic); return responder({}); }
      if (event === 'access_token') return;
    });
  });
  const empurrar = (rec) => {
    for (const [topic, c] of canais) {
      for (const b of c.ids) {
        if (b.table !== 'tv_chat_messages') continue;
        // A chave do chat é a que a página assinou: o id do programa (antes) ou a chave fixa (fase 1d).
        const r2 = b.filter?.startsWith('programa_id=eq.') ? { ...rec, programa_id: b.filter.slice('programa_id=eq.'.length) } : rec;
        try {
          c.ws.send(JSON.stringify([null, null, topic, 'postgres_changes', { ids: [b.id], data: { schema: 'public', table: 'tv_chat_messages', commit_timestamp: r2.created_at, type: 'INSERT', columns: COLUNAS, record: r2, old_record: {}, errors: null } }]));
        } catch {}
      }
    }
  };

  // Eventos de queda/recarga.
  const eventos = [];
  let carregamentos = 0;
  page.on('crash', () => eventos.push({ t: Date.now(), tipo: 'crash' }));
  page.on('load', () => { carregamentos++; if (carregamentos > 1) eventos.push({ t: Date.now(), tipo: 'recarga' }); });

  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Performance.enable');
  if (cfg.cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cfg.cpu });

  await page.goto(`${BASE}/tv?sala=${PROGRAMA_ID}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  try { await page.waitForFunction((n) => document.querySelectorAll('[id^="tvmsg-"]').length >= n, Math.min(100, HISTORICO), { timeout: 60000 }); } catch (e) { await page.screenshot({ path: join(SAIDA, `${PREFIXO}-${nome}-falha.png`) }); console.log('  url:', page.url(), 'erros:', erros.slice(0, 5)); throw e; }
  let playerOk = true;
  try {
    await page.waitForFunction(() => { const v = [...document.querySelectorAll('video')].find((x) => !x.closest('[id^="tvmsg-"]')); return v && !v.paused && v.currentTime > 1; }, null, { timeout: 40000 });
  } catch { playerOk = false; console.log('  AVISO: o vídeo HLS não começou a tocar em 40 s'); }
  await page.waitForTimeout(5000);
  console.log(`  sala aberta; player HLS tocando: ${playerOk}; linhas no chat: ${await page.evaluate(() => document.querySelectorAll('[id^="tvmsg-"]').length)}`);

  // Chegada das mensagens: TAXA/s pelo websocket, metade GIF.
  let enviadas = 0;
  // Leituras de `tv_chat_reacoes` até aqui (a carga inicial); durante a rajada devem ficar paradas.
  const reacoesLidasAntes = contagem.restReacoes;
  const injetor = TAXA > 0 && setInterval(() => {
    const rec = mensagem(Date.now(), GIF_FRACAO >= 0.5 ? seq % 2 === 1 : GIF_FRACAO > 0 && seq % Math.round(1 / GIF_FRACAO) === 0);
    todas.push(rec);
    if (todas.length > 2000) todas.splice(0, todas.length - 2000);
    empurrar(rec);
    enviadas++;
  }, 1000 / Math.max(TAXA, 0.001));
  // Beta (Task 11): reações chegando pelo tempo real (TAXA/s, numa das 40 últimas mensagens):
  // o chip de uma linha não pode fazer as outras rodarem (entra na mesma conta da sonda).
  const COLUNAS_REACOES = [['mensagem_id', 'uuid'], ['user_id', 'text'], ['emoji', 'text']].map(([name, type]) => ({ name, type }));
  const EMOJIS = ['❤️', '🔥', '😂', '😱', '👏', '🖤'];
  let reacoesEnviadas = 0;
  const injetorReacoes = VERSAO === 'beta' && TAXA > 0 && setInterval(() => {
    const ultimas = todas.slice(-40);
    const alvo = ultimas[Math.floor(Math.random() * ultimas.length)];
    if (!alvo) return;
    const linha = { mensagem_id: alvo.id, user_id: `fa-${reacoesEnviadas}`, emoji: EMOJIS[reacoesEnviadas % EMOJIS.length] };
    for (const [topic, c] of canais) for (const b of c.ids) {
      if (b.table !== 'tv_chat_reacoes') continue;
      try { c.ws.send(JSON.stringify([null, null, topic, 'postgres_changes', { ids: [b.id], data: { schema: 'public', table: 'tv_chat_reacoes', commit_timestamp: new Date().toISOString(), type: 'INSERT', columns: COLUNAS_REACOES, record: linha, old_record: {}, errors: null } }])); } catch {}
    }
    reacoesEnviadas++;
  }, 1000 / Math.max(TAXA, 0.001));

  const linhas = [];
  const ltTodas = [];
  const t0 = Date.now();
  let ant = null;
  const metricas = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  const amostrar = async (rotulo) => {
    const m = await metricas();
    const p = await page.evaluate(lerAmostraNaPagina);
    // Tarefas longas da coleta forçada da amostra anterior não contam (são do roteiro, não do app).
    if (ant) p.lt = p.lt.filter(([s]) => !(s >= ant.gcIni - 50 && s <= ant.gcFim + 50));
    // Depois da coleta de lixo forçada: o que fica retido de verdade (vazamento x lixo ainda não coletado).
    const gcIni = await page.evaluate(() => performance.now());
    await cdp.send('HeapProfiler.collectGarbage');
    const gcFim = await page.evaluate(() => performance.now());
    const g = await metricas();
    const mem = memoriaProcessos();
    const t = Math.round((Date.now() - t0) / 1000);
    const dt = ant ? (t - ant.t) / 60 : 0;
    const d = (k) => (ant ? m[k] - ant.g[k] : 0); // base = depois da coleta forçada anterior
    const dp = (k) => (ant ? p[k] - ant.p[k] : 0);
    for (const [s, dur] of p.lt) ltTodas.push({ t, inicio: s, dur });
    const reqApi = Object.values(contagem.api).reduce((a, b) => a + b, 0);
    const linha = {
      t_s: t, rotulo,
      heap_mb: +(m.JSHeapUsedSize / 1048576).toFixed(1), heap_total_mb: +(m.JSHeapTotalSize / 1048576).toFixed(1),
      heap_pos_gc_mb: +(g.JSHeapUsedSize / 1048576).toFixed(1), nos_pos_gc: g.Nodes, listeners_pos_gc: g.JSEventListeners,
      nos: m.Nodes, listeners: m.JSEventListeners, documentos: m.Documents,
      tarefa_ms_por_s: ant ? +((d('TaskDuration') * 1000) / (t - ant.t)).toFixed(0) : '',
      script_ms_por_s: ant ? +((d('ScriptDuration') * 1000) / (t - ant.t)).toFixed(0) : '',
      layouts_min: ant ? +(d('LayoutCount') / dt).toFixed(0) : '',
      longas50: p.lt.filter(([, x]) => x > 50).length, longas200: p.lt.filter(([, x]) => x > 200).length,
      longas200_min: ant ? +(p.lt.filter(([, x]) => x > 200).length / dt).toFixed(1) : '',
      longa_max_ms: p.lt.reduce((a, [, x]) => Math.max(a, x), 0),
      fps_med: p.fps.length ? +(p.fps.reduce((a, b) => a + b, 0) / p.fps.length).toFixed(1) : '',
      fps_min: p.fps.length ? Math.min(...p.fps) : '',
      gif_total: p.gifTotal, gif_tocando: p.gifTocando, gif_com_src: p.gifComSrc, gif_decodificado: p.gifDecodificado,
      ro_cb_min: ant ? +(dp('roCb') / dt).toFixed(0) : '', ro_cb_chat_min: ant ? +(dp('roCbChat') / dt).toFixed(0) : '',
      intervalos_ativos: p.intervalsAtivos, intervalos_ms: [...p.intervalosMs].sort((a, b) => a - b).join('|'),
      intervalos_criados_min: ant ? +(dp('intervalsCriados') / dt).toFixed(1) : '', timeouts_min: ant ? +(dp('timeoutsCriados') / dt).toFixed(0) : '',
      commits_min: ant ? +(dp('commits') / dt).toFixed(0) : '',
      msgs_enviadas: enviadas, atraso_msgs: seq - 1 - p.ultimoSeq, linhas_chat: p.linhas, elementos: p.elementos, elementos_chat: p.elementosChat, chat_no_fim: p.noFim, imgs: p.imgs,
      req_api_min: ant ? +((reqApi - ant.reqApi) / dt).toFixed(1) : '', req_rest_total: contagem.rest, rest_antigas_total: contagem.restAntigas, req_gif_total: contagem.gif,
      ws_abertos: wsAbertos, canais: canais.size,
      player_tempo_s: p.playerTempo, player_tocando: p.playerTocando,
      pss_total_mb: mem.total, pss_renderer_mb: mem.renderer, pss_gpu_mb: mem.gpu,
      crashes: eventos.filter((e) => e.tipo === 'crash').length, recargas: eventos.filter((e) => e.tipo === 'recarga').length,
    };
    linhas.push(linha);
    ant = { t, m, g, p, reqApi, gcIni, gcFim };
    console.log(`  t=${String(t).padStart(4)}s heap ${linha.heap_mb}/${linha.heap_pos_gc_mb} MB · nós pós-GC ${linha.nos_pos_gc} · listeners ${linha.listeners}/${linha.listeners_pos_gc} · nós ${linha.nos} · longas>200 ${linha.longas200} (máx ${linha.longa_max_ms} ms) · fps ${linha.fps_med}/${linha.fps_min} · gif tocando ${linha.gif_tocando}/${linha.gif_total} · RO/min ${linha.ro_cb_min} · intervalos ${linha.intervalos_ativos} · PSS ${linha.pss_total_mb} MB (render ${linha.pss_renderer_mb}) · linhas ${linha.linhas_chat}`);
  };

  await amostrar('inicio');
  const fim = t0 + MINUTOS * 60_000;
  let caiu = false;
  while (Date.now() < fim) {
    await page.waitForTimeout(Math.min(AMOSTRA_S * 1000, fim - Date.now()));
    try { await amostrar('estresse'); } catch (e) { console.log('  amostra falhou:', e.message); caiu = true; break; }
  }

  // Sonda de render (fora da janela medida).
  let sonda = null;
  if (SONDA_S > 0 && !caiu) {
    await page.evaluate(() => { window.__est.sonda = { prev: null, reg: [] }; });
    await page.waitForTimeout(SONDA_S * 1000);
    // Controle da sonda: tocar numa aba muda estado do WatchView; tem que aparecer um commit com watch=true.
    const antesClique = await page.evaluate(() => window.__est.sonda.reg.length);
    try { await page.getByRole('button', { name: 'Participantes', exact: true }).first().click({ timeout: 5000 }); } catch {}
    await page.waitForTimeout(2000);
    sonda = await page.evaluate((n) => { const S = window.__est.sonda; window.__est.sonda = null; return { reg: S.reg.slice(0, n), controle: S.reg.slice(n), erro: S.erro || null }; }, antesClique);
  }
  // Volta do segundo plano (celular): CICLOS_VISIBILIDADE vezes o evento `visibilitychange` (a página
  // segue visível), a cada 3 s, com as mensagens chegando. O app refaz o histórico e o canal a cada um.
  let visibilidade = null;
  const CICLOS = Number(process.env.CICLOS_VISIBILIDADE || 0);
  if (CICLOS > 0 && !caiu) {
    await page.evaluate(() => window.__est.lt.splice(0));
    const restAntes = contagem.rest, wsAntes = wsAbertos;
    for (let i = 0; i < CICLOS; i++) {
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await page.waitForTimeout(3000);
    }
    const lt = await page.evaluate(() => window.__est.lt.splice(0));
    visibilidade = { ciclos: CICLOS, rest: contagem.rest - restAntes, ws_novos: wsAbertos - wsAntes, canais_no_fim: canais.size,
      longas50: lt.filter(([, x]) => x > 50).length, longas200: lt.filter(([, x]) => x > 200).length, longa_max_ms: lt.reduce((a, [, x]) => Math.max(a, x), 0),
      linhas: await page.evaluate(() => document.querySelectorAll('[id^="tvmsg-"]').length) };
    console.log('  visibilidade:', JSON.stringify(visibilidade));
  }
  if (injetor) clearInterval(injetor);
  if (injetorReacoes) clearInterval(injetorReacoes);
  const leiturasReacoesRajada = contagem.restReacoes - reacoesLidasAntes;
  if (VERSAO === 'beta') console.log(`  reações enviadas pelo tempo real: ${reacoesEnviadas}; chips na tela: ${await page.evaluate(() => document.querySelectorAll('[data-reacao]').length)}`);
  try { await page.screenshot({ path: join(SAIDA, `${PREFIXO}-${nome}.png`) }); } catch {}

  // CSV + resumo.
  const cols = Object.keys(linhas[0]);
  const esc = (v) => (typeof v === 'string' && /[,"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  writeFileSync(join(SAIDA, `${PREFIXO}-${nome}.csv`), [cols.join(','), ...linhas.map((l) => cols.map((c) => esc(l[c])).join(','))].join('\n') + '\n');
  const est = linhas.filter((l) => l.rotulo === 'estresse');
  const max = (k) => Math.max(...linhas.map((l) => Number(l[k]) || 0));
  const med = (k) => { const v = est.map((l) => Number(l[k])).filter((x) => !Number.isNaN(x)); return v.length ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) : null; };
  let sondaResumo = null;
  if (sonda?.reg?.length) {
    const r = sonda.reg;
    const doChat = r.filter((x) => x.chat);
    const media = (a, k) => (a.length ? +(a.reduce((s, x) => s + x[k], 0) / a.length).toFixed(1) : 0);
    sondaResumo = {
      segundos: SONDA_S, commits: r.length, commits_por_s: +(r.length / SONDA_S).toFixed(2),
      commits_com_chat: doChat.length,
      chat_com_watchview_pct: doChat.length ? Math.round((100 * doChat.filter((x) => x.watch).length) / doChat.length) : null,
      chat_com_pai_watchview_pct: doChat.length ? Math.round((100 * doChat.filter((x) => x.paiWatch).length) / doChat.length) : null,
      chat_com_player_pct: doChat.length ? Math.round((100 * doChat.filter((x) => x.player).length) / doChat.length) : null,
      componentes_total_med: media(r, 'total'), componentes_render_med_commit_chat: media(doChat, 'rend'),
      render_pct_commit_chat: doChat.length ? +((100 * doChat.reduce((s, x) => s + x.rend / x.total, 0)) / doChat.length).toFixed(1) : null,
      commits_watchview: r.filter((x) => x.watch).length, commits_player: r.filter((x) => x.player).length,
      controle_clique_aba_watchview: (sonda.controle || []).some((x) => x.watch),
      raizes_sem_chat: Object.entries(r.filter((x) => !x.chat).flatMap((x) => x.raizes || []).reduce((o, k) => ((o[k] = (o[k] || 0) + 1), o), {})).sort((a, b) => b[1] - a[1]).slice(0, 10),
      raizes_com_chat: Object.entries(doChat.flatMap((x) => x.raizes || []).reduce((o, k) => ((o[k] = (o[k] || 0) + 1), o), {})).sort((a, b) => b[1] - a[1]).slice(0, 10),
      erro: sonda.erro,
    };
  }
  const resumo = {
    config: nome, ...cfg, minutos: MINUTOS, taxa: TAXA, gif_fracao: GIF_FRACAO, historico: HISTORICO, gifs_distintos: GIFS_DISTINTOS, player_hls_tocou: playerOk,
    msgs_enviadas: enviadas,
    leituras_reacoes_carga: reacoesLidasAntes, leituras_reacoes_rajada: leiturasReacoesRajada,
    heap_inicio_mb: linhas[0].heap_mb, heap_fim_mb: linhas.at(-1).heap_mb, heap_max_mb: max('heap_mb'),
    nos_inicio: linhas[0].nos, nos_fim: linhas.at(-1).nos, nos_max: max('nos'),
    heap_pos_gc_inicio_mb: linhas[0].heap_pos_gc_mb, heap_pos_gc_fim_mb: linhas.at(-1).heap_pos_gc_mb, heap_pos_gc_max_mb: max('heap_pos_gc_mb'),
    nos_pos_gc_inicio: linhas[0].nos_pos_gc, nos_pos_gc_fim: linhas.at(-1).nos_pos_gc, nos_pos_gc_max: max('nos_pos_gc'),
    listeners_pos_gc_inicio: linhas[0].listeners_pos_gc, listeners_pos_gc_fim: linhas.at(-1).listeners_pos_gc,
    listeners_inicio: linhas[0].listeners, listeners_fim: linhas.at(-1).listeners,
    longas200_total: est.reduce((a, l) => a + l.longas200, 0), longas200_por_min: +(est.reduce((a, l) => a + l.longas200, 0) / MINUTOS).toFixed(2),
    longas50_total: est.reduce((a, l) => a + l.longas50, 0), longa_max_ms: max('longa_max_ms'),
    fps_med: med('fps_med'), fps_min: Math.min(...est.map((l) => Number(l.fps_min)).filter((x) => !Number.isNaN(x))),
    tarefa_ms_por_s_med: med('tarefa_ms_por_s'),
    gif_tocando_max: max('gif_tocando'), gif_com_src_max: max('gif_com_src'), gif_total_max: max('gif_total'),
    ro_cb_min_med: med('ro_cb_min'), ro_cb_min_max: max('ro_cb_min'), ro_cb_chat_min_med: med('ro_cb_chat_min'),
    intervalos_inicio: linhas[0].intervalos_ativos, intervalos_fim: linhas.at(-1).intervalos_ativos, intervalos_max: max('intervalos_ativos'),
    req_api_min_med: med('req_api_min'), api_por_rota: contagem.api, rest_antigas: contagem.restAntigas, ws_abertos: wsAbertos,
    pss_total_inicio_mb: linhas[0].pss_total_mb, pss_total_fim_mb: linhas.at(-1).pss_total_mb, pss_total_max_mb: max('pss_total_mb'), pss_renderer_max_mb: max('pss_renderer_mb'),
    // Crescimento da memória no ÚLTIMO TERÇO da corrida, em MB por minuto. A
    // sala pode (e vai) subir no começo enquanto enche o buffer; o que não
    // pode é continuar subindo sem parar — foi assim que a aba morria.
    pss_crescimento_fim_mb_min: crescimentoFinal(linhas),
    eventos, erros: erros.slice(0, 30), sonda: sondaResumo, visibilidade,
  };
  writeFileSync(join(SAIDA, `${PREFIXO}-${nome}.json`), JSON.stringify({ resumo, longas: ltTodas, sonda: sonda?.reg?.slice(0, 400) ?? null }, null, 2));
  console.log('  resumo:', JSON.stringify({ ...resumo, erros: erros.length, api_por_rota: undefined }));
  await browser.close();
  return resumo;
}

const { chromium } = await carregarPlaywright();
const resumos = [];
for (const c of CONFIGS) resumos.push(await rodar(chromium, c));
console.log(`\nCSVs em ${SAIDA}/${PREFIXO}-*.csv`);

if (CHECAR) {
  // Componentes que rodam por commit de mensagem do chat, em % dos montados (sonda de render).
  let falhou = false;
  for (const r of resumos) {
    const pct = r.sonda?.render_pct_commit_chat;
    const ok = typeof pct === 'number' && r.sonda.commits_com_chat > 0 && pct <= LIMITE_RENDER_PCT;
    if (!ok) falhou = true;
    console.log(`${ok ? 'OK  ' : 'FALHA'} ${r.config}: ${pct ?? '?'} % dos componentes rodam por mensagem (${r.sonda?.componentes_render_med_commit_chat ?? '?'} de ${r.sonda?.componentes_total_med ?? '?'}; ${r.sonda?.commits_com_chat ?? 0} commits de mensagem) — limite ${LIMITE_RENDER_PCT} %`);

    // Memória e fluidez: só no perfil celular (no computador os mesmos
    // números não incomodam, e foi por isso que a sala sempre funcionou bem lá).
    if (r.config === 'celular') {
      const render = Number(r.pss_renderer_max_mb);
      const okMem = Number.isFinite(render) && render <= LIMITE_PSS_RENDER_MB;
      if (!okMem) falhou = true;
      console.log(`${okMem ? 'OK  ' : 'FALHA'} ${r.config}: memória do renderer ${render || '?'} MB — limite ${LIMITE_PSS_RENDER_MB} MB`);

      const fps = Number(r.fps_med);
      const okFps = Number.isFinite(fps) && fps >= FPS_MINIMO;
      if (!okFps) falhou = true;
      console.log(`${okFps ? 'OK  ' : 'FALHA'} ${r.config}: ${fps || '?'} quadros por segundo em média — mínimo ${FPS_MINIMO}`);

      const cresc = r.pss_crescimento_fim_mb_min;
      if (MINUTOS < MINUTOS_PARA_PLATEAU || cresc === null || cresc === undefined) {
        console.log(`PULA  ${r.config}: plateau de memória não conferido (precisa de MINUTOS >= ${MINUTOS_PARA_PLATEAU}; esta corrida: ${MINUTOS})`);
      } else {
        const okPlateau = cresc <= CRESCIMENTO_FIM_MB_MIN;
        if (!okPlateau) falhou = true;
        console.log(`${okPlateau ? 'OK  ' : 'FALHA'} ${r.config}: memória ainda sobe ${cresc} MB/min no fim da corrida — limite ${CRESCIMENTO_FIM_MB_MIN} MB/min (sem plateau, a aba morre numa transmissão longa)`);
      }
    }
    if (VERSAO === 'beta') {
      // Correção 1 da Task 11: mensagem ao vivo não lê reações (o canal entrega); só a carga inicial lê.
      const okR = r.leituras_reacoes_rajada === 0 && r.leituras_reacoes_carga >= 1;
      if (!okR) falhou = true;
      console.log(`${okR ? 'OK  ' : 'FALHA'} ${r.config}: leituras de tv_chat_reacoes — carga inicial ${r.leituras_reacoes_carga}, durante a rajada ${r.leituras_reacoes_rajada} (${r.msgs_enviadas} mensagens; esperado 0)`);
    }
  }
  process.exit(falhou ? 1 : 0);
}
