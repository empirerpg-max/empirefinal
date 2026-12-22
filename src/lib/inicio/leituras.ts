// Leituras de conteúdo do Início (lançamentos, posts + news, revistas +
// entrevistas, próximos eventos): as mesmas regras do `/` de hoje, num lugar
// só. O Início de hoje (`Index`, routes/index.tsx) chama as funções puras com
// as suas próprias leituras (tolerantes, como sempre foram); o Para você do
// Beta usa as leituras estritas daqui, que lançam erro quando o servidor
// falha (a seção mostra o erro em vez de "vazio").

export interface LancamentoRecente {
  id: string;
  titulo: string;
  artista: string;
  coverUrl: string | null;
  dataIso: string;
  tipo?: "album" | "musica";
}

export interface ProximoEvento {
  id: string;
  tipo: "show" | "tv";
  titulo: string;
  subtitulo: string;
  data: string; // dd/mm/yyyy
  horario?: string; // HH:MM, só quando existe (TV)
  timestamp: number; // pra ordenar
  linkTo: string;
  linkParams?: Record<string, string>;
  linkSearch?: Record<string, string>;
  /** Show: nome da turnê, número e cidade (o Para você do Beta escreve "Neon Tour · São Paulo"). */
  show?: { nomeTurne: string; numero: number; cidade: string };
}

export interface SocialPostResumo {
  id: string;
  tipo: string;
  subtipo?: string;
  autor: string;
  handle?: string;
  avatar?: string;
  texto: string;
  media_url?: string;
  data: string;
}

export interface AcervoItem {
  id: string;
  tipo: "revista" | "entrevista";
  titulo: string;
  artista: string;
  capa?: string;
  data: string;
}

// dd/mm/yyyy [+ HH:MM opcional] → timestamp, pra ordenar shows (só data) e
// programas de TV (data+horário) juntos na mesma lista.
export function parseDataHorarioBR(data: string, horario?: string): number {
  const m = data.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return Number.MAX_SAFE_INTEGER;
  const [, dd, mm, yyyy] = m;
  const h = horario?.match(/^(\d{1,2}):(\d{2})$/);
  const hh = h ? Number(h[1]) : 0;
  const min = h ? Number(h[2]) : 0;
  return new Date(Number(yyyy), Number(mm) - 1, Number(dd), hh, min).getTime();
}

/**
 * "Últimas Publicações" mistura posts do Social com matérias de News — os dois
 * têm o mesmo formato (autor, texto curto, imagem opcional). Stories não são
 * post permanente e ficam de fora. Mesmo artista em sequência só entra com a
 * publicação mais recente. Até 8.
 */
export function combinarPostagens(posts: unknown, news: unknown): SocialPostResumo[] {
  const postsArr = (Array.isArray(posts) ? (posts as SocialPostResumo[]) : []).filter(
    (p: SocialPostResumo) => !(p.tipo === "Instagram" && p.subtipo === "Story"),
  );
  const newsArr = Array.isArray(news) ? (news as any[]) : [];
  const newsComoPost: SocialPostResumo[] = newsArr.map((n) => ({
    id: n.id,
    tipo: "News",
    autor: n.autor,
    texto: n.titulo,
    media_url: n.imagem || undefined,
    data: n.data,
  }));
  const ordenado = [...postsArr, ...newsComoPost].sort(
    (a, b) => new Date(b.data).getTime() - new Date(a.data).getTime(),
  );
  const semRepeticaoSucessiva = ordenado.filter((item, i) => i === 0 || item.autor !== ordenado[i - 1].autor);
  return semRepeticaoSucessiva.slice(0, 8);
}

/** Revistas e entrevistas do Acervo, mais recentes primeiro, até 8. */
export function combinarAcervo(revistas: unknown, entrevistas: unknown): AcervoItem[] {
  const revistasArr = (Array.isArray(revistas) ? revistas : []).map((r: any) => ({
    id: r.id,
    tipo: "revista" as const,
    titulo: r.titulo,
    artista: r.artista,
    capa: r.capa,
    data: r.data,
  }));
  const entrevistasArr = (Array.isArray(entrevistas) ? entrevistas : []).map((e: any) => ({
    id: e.id,
    tipo: "entrevista" as const,
    titulo: e.titulo,
    artista: e.artista,
    capa: e.capa,
    data: e.data,
  }));
  const ordenado = [...revistasArr, ...entrevistasArr].sort(
    (a, b) => new Date(b.data).getTime() - new Date(a.data).getTime(),
  );
  return ordenado.slice(0, 8);
}

/**
 * Próximos Eventos: shows de turnê de TODOS os jogadores (resposta de
 * /api/turnes/proximas-globais) + programação da Empire TV (/api/tv/programas).
 * Um artista em turnê: até 3 shows dele; mais de um: 1 por artista
 * intercalado, até 5. TV: até 3 com turnê, até 5 sem.
 */
export function montarProximosEventos(missoesRes: any, tvRes: any): ProximoEvento[] {
  const missoes = missoesRes?.success && Array.isArray(missoesRes.data) ? missoesRes.data : [];
  const showEventos: (ProximoEvento & { _artista: string })[] = missoes
    .map((m: any) => ({
      id: `show-${m.idUnico}-${m.showNumero}`,
      tipo: "show" as const,
      titulo: `${m.artista} — Show #${m.showNumero}`,
      subtitulo: `${m.local}, ${m.cidade}`,
      data: m.data,
      timestamp: parseDataHorarioBR(m.data),
      linkTo: "/tours/$nome",
      linkParams: { nome: m.artista },
      linkSearch: { id: m.idUnico },
      show: { nomeTurne: String(m.nomeTurne || m.artista || ""), numero: Number(m.showNumero), cidade: String(m.cidade || "") },
      _artista: m.artista as string,
    }))
    .sort((a: ProximoEvento, b: ProximoEvento) => a.timestamp - b.timestamp);

  const artistasEmTurne = [...new Set(showEventos.map((e) => e._artista))];
  let tourEventos: ProximoEvento[];
  if (artistasEmTurne.length <= 1) {
    tourEventos = showEventos.slice(0, 3);
  } else {
    const porArtista = new Map<string, ProximoEvento[]>();
    for (const ev of showEventos) {
      if (!porArtista.has(ev._artista)) porArtista.set(ev._artista, []);
      porArtista.get(ev._artista)!.push(ev);
    }
    const intercalado: ProximoEvento[] = [];
    let rodada = 0;
    while (intercalado.length < 5) {
      let adicionouAlgum = false;
      for (const lista of porArtista.values()) {
        if (lista[rodada]) {
          intercalado.push(lista[rodada]);
          adicionouAlgum = true;
          if (intercalado.length >= 5) break;
        }
      }
      if (!adicionouAlgum) break;
      rodada += 1;
    }
    tourEventos = intercalado.sort((a, b) => a.timestamp - b.timestamp);
  }

  const programas = tvRes?.success && Array.isArray(tvRes.data) ? tvRes.data : [];
  const tvEventosTodos: ProximoEvento[] = programas
    .filter((p: any) => !p.finalizado)
    .map((p: any) => ({
      id: `tv-${p.id}`,
      tipo: "tv" as const,
      titulo: p.titulo,
      subtitulo: p.categoria || "Empire TV",
      data: p.data,
      horario: p.horario,
      timestamp: parseDataHorarioBR(p.data, p.horario),
      linkTo: "/tv",
    }))
    .sort((a: ProximoEvento, b: ProximoEvento) => a.timestamp - b.timestamp);

  // Normalmente só 1 evento de TV quando já tem turnê ocupando o card; com
  // mais de um programa agendado, até 3; sem turnê, até 5.
  const tvEventos = tvEventosTodos.slice(0, tourEventos.length === 0 ? 5 : Math.min(3, tvEventosTodos.length));

  return [...tourEventos, ...tvEventos]
    .map(({ _artista, ...ev }: any) => ev as ProximoEvento)
    .sort((a: ProximoEvento, b: ProximoEvento) => a.timestamp - b.timestamp);
}

// ---------------------------------------------------------------- leituras estritas (Beta)

/** GET que lança erro quando o servidor falha (status ≠ 2xx ou corpo que não é JSON). */
async function lerJson(url: string): Promise<any> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Falha em ${url}`);
  return res.json();
}

/** GET de uma lista em array puro (posts, news, revistas, entrevistas). */
async function lerLista(url: string): Promise<unknown[]> {
  const j = await lerJson(url);
  if (!Array.isArray(j)) throw new Error(`Resposta inesperada em ${url}`);
  return j;
}

export async function lerLancamentosRecentes(): Promise<LancamentoRecente[]> {
  const j = await lerJson("/api/empire-play/lancamentos-recentes");
  if (!j?.success || !Array.isArray(j.data)) throw new Error("Falha ao carregar");
  return j.data;
}

/** Duas fontes: só dá erro se as duas falharem (uma falhando, mostra a outra). */
async function duasFontes<T>(a: Promise<unknown>, b: Promise<unknown>, juntar: (a: unknown, b: unknown) => T): Promise<T> {
  const [ra, rb] = await Promise.allSettled([a, b]);
  if (ra.status === "rejected" && rb.status === "rejected") throw ra.reason;
  return juntar(ra.status === "fulfilled" ? ra.value : [], rb.status === "fulfilled" ? rb.value : []);
}

/** Quantos posts o Início pede por vez (o topo 8 quase sempre se resolve na primeira página). */
export const LIMITE_POSTS_DO_INICIO = 40;
const MAX_PAGINAS_DO_INICIO = 5;

/**
 * O topo 8 de `combinarPostagens` com só os posts mais novos, sem baixar a lista inteira.
 * Pegar 40 e parar NÃO basta sempre: Story e autor repetido em sequência são cortados
 * depois, então 40 Stories no topo deixariam o Início vazio. A regra: o resultado só é
 * final quando o 8º item é mais novo que o post mais antigo já lido (nenhum post ainda
 * não lido pode entrar antes dele); senão pede a página seguinte, até MAX_PAGINAS_DO_INICIO.
 * `pedirPagina` devolve `{ itens, proximoCursor }` ou, de um servidor antigo, o array inteiro.
 */
export async function lerPostagensDoInicio(
  pedirPagina: (cursor: string | null) => Promise<unknown>,
  newsOuPromessa: unknown,
): Promise<SocialPostResumo[]> {
  let posts: SocialPostResumo[] = [];
  let cursor: string | null = null;
  for (let pagina = 1; ; pagina++) {
    const pedido = pedirPagina(cursor); // a promessa das news (se for uma) já está em voo ao lado
    const r = (await pedido) as { itens?: unknown; proximoCursor?: string | null } | unknown[] | null;
    const news = await newsOuPromessa;
    if (Array.isArray(r)) return combinarPostagens(r, news); // servidor sem paginação: já veio tudo
    const itens = Array.isArray(r?.itens) ? (r!.itens as SocialPostResumo[]) : [];
    posts = [...posts, ...itens];
    cursor = r?.proximoCursor ?? null;
    const topo = combinarPostagens(posts, news);
    if (!cursor || pagina >= MAX_PAGINAS_DO_INICIO) return topo;
    const maisAntigoLido = new Date(posts[posts.length - 1].data).getTime();
    const oitavo = topo.length === 8 ? new Date(topo[7].data).getTime() : NaN;
    if (Number.isFinite(maisAntigoLido) && Number.isFinite(oitavo) && oitavo > maisAntigoLido) return topo;
  }
}

async function lerPaginaDePosts(cursor: string | null): Promise<unknown> {
  const q = new URLSearchParams({ limite: String(LIMITE_POSTS_DO_INICIO) });
  if (cursor) q.set("cursor", cursor);
  const j = await lerJson(`/api/social/posts?${q}`);
  if (Array.isArray(j) || Array.isArray(j?.itens)) return j;
  throw new Error("Falha ao carregar");
}

export const lerPostagens = async () => {
  // News e a 1ª página de posts saem juntas; a regra de parada precisa das news (uma matéria entre
  // dois posts muda o topo 8). Falha das news vale como "sem news", como no duasFontes de antes.
  let newsFalhou = false;
  const news = lerLista("/api/social/news").catch(() => {
    newsFalhou = true;
    return [] as unknown[];
  });
  try {
    return await lerPostagensDoInicio(lerPaginaDePosts, news);
  } catch (err) {
    // posts falharam: com as news a seção ainda mostra algo; sem nenhuma das duas, é erro de verdade
    const n = await news;
    if (!newsFalhou) return combinarPostagens([], n);
    throw err;
  }
};
export const lerAcervo = () =>
  duasFontes(lerLista("/api/acervo/revistas"), lerLista("/api/acervo/entrevistas"), combinarAcervo);

/** Shows de turnê (os programas da TV vêm da leitura do Ao vivo, já feita no Início). */
export async function lerShowsGlobais(): Promise<unknown> {
  const j = await lerJson("/api/turnes/proximas-globais");
  if (!j?.success) throw new Error("Falha ao carregar");
  return j;
}

/** "dd/mm" de "dd/mm/yyyy". */
const ddmm = (data: string) => {
  const m = /^(\d{1,2})\/(\d{1,2})/.exec(data);
  return m ? `${m[1].padStart(2, "0")}/${m[2].padStart(2, "0")}` : data;
};

/**
 * Texto da linha de um evento no Para você (protótipo): TV = "{programa}" /
 * "Empire TV · hoje 20:00" (ou "· 02/12 21:30"); show = "{turnê} · {cidade}" /
 * "Show 12 · 05/12". "Hoje" pelo dia de Brasília (UTC−3) de `agoraMs`.
 */
export function textoEvento(ev: ProximoEvento, agoraMs: number): { titulo: string; apoio: string } {
  if (ev.tipo === "show" && ev.show) {
    return { titulo: `${ev.show.nomeTurne} · ${ev.show.cidade}`, apoio: `Show ${ev.show.numero} · ${ddmm(ev.data)}` };
  }
  const brt = new Date(agoraMs - 3 * 3600 * 1000);
  const hoje = `${String(brt.getUTCDate()).padStart(2, "0")}/${String(brt.getUTCMonth() + 1).padStart(2, "0")}`;
  const dia = ddmm(ev.data) === hoje ? "hoje" : ddmm(ev.data);
  return { titulo: ev.titulo, apoio: `Empire TV · ${dia}${ev.horario ? ` ${ev.horario}` : ""}` };
}
