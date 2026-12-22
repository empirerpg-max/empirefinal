// Integridade das faixas de um álbum — regras PURAS (sem rede), pra poderem
// ser testadas isoladas (scripts/album-faixas-integridade.test.ts).
//
// BUG REAL que motivou este arquivo (álbum "Clara Kant - pré-flourish",
// EMPALBM099, 25/11/2026): a faixa 4 ("Clara Kant - Huntress") ficou com
// linha em "Musicas" (908) mas SEM linha em "EDIÇÃO CHARTS" e SEM Código
// único (Musicas!Z vazio). Causa: em processarFaixasDoAlbum o registro nos
// charts era usado assim
//
//     const linha = await registrarFaixaNosCharts(...);   // devolve null em
//     if (faixaRowIndex && linha) {                       // falha, SEM lançar
//       const codigo = await lerCodigoUnicoGerado(linha);
//       if (codigo) { ...grava Musicas!Z, espelha no D1... }
//     }
//
// — os dois `if` sem `else` eram saídas MUDAS: nada de log, nada na resposta,
// e a faixa ainda era contada em `faixasIneditasGravadas`, então o álbum
// respondia "sucesso" com uma faixa fantasma. Sem código a faixa não entra
// nos charts, não cruza comentários/REGISTRO e espelha no D1 com chave
// quebrada ("c:|Título"). Ficou três semanas assim sem ninguém ver.
//
// Regra, agora explícita: uma faixa só conta como GRAVADA quando tem linha
// em Musicas E linha em EDIÇÃO CHARTS E Código único. Qualquer coisa menos
// que isso é faixa INCOMPLETA e precisa aparecer (log + resposta), nunca
// sumir calada.

export interface FaixaGravada {
  num: number;
  titulo: string;
  /** Linha criada em "Musicas". */
  musicasOk: boolean;
  /** Linha criada em "EDIÇÃO CHARTS" (é ela que alimenta os charts). */
  edicaoChartsOk: boolean;
  /** Código único já copiado pra Musicas!Z ("" = sem código). */
  codigoUnico: string;
}

export function faixaEstaCompleta(f: FaixaGravada): boolean {
  return f.musicasOk && f.edicaoChartsOk && !!f.codigoUnico.trim();
}

/** Por que a faixa está incompleta, em português, ou null se está completa. */
export function motivoIncompleta(f: FaixaGravada): string | null {
  if (!f.musicasOk) return "não foi gravada em Musicas";
  const semCodigo = !f.codigoUnico.trim();
  if (!f.edicaoChartsOk) {
    return semCodigo
      ? "não entrou em EDIÇÃO CHARTS e ficou sem Código único"
      : "não entrou em EDIÇÃO CHARTS";
  }
  return semCodigo ? "ficou sem Código único" : null;
}

export interface ResumoFaixas {
  completas: number;
  incompletas: FaixaGravada[];
  /** Frase pronta pro log/resposta, ou null quando está tudo certo. */
  mensagem: string | null;
}

export function resumoDasFaixas(faixas: FaixaGravada[]): ResumoFaixas {
  const incompletas = faixas.filter((f) => !faixaEstaCompleta(f));
  return {
    completas: faixas.length - incompletas.length,
    incompletas,
    mensagem: incompletas.length
      ? incompletas.map((f) => `Faixa ${f.num} ("${f.titulo}") ${motivoIncompleta(f)}.`).join(" ")
      : null,
  };
}

export interface ConferenciaContagem {
  ok: boolean;
  faltando: number;
  mensagem: string | null;
}

/**
 * Compara o nº de faixas que o álbum DIZ ter ("EDIÇÃO CHARTS ÁLBUMS"!E,
 * gravado de uma vez na criação com o total pedido) com o que de fato existe
 * em "Musicas". Foi essa diferença (13 declaradas x 4 reais) que ficou
 * apontando sozinha pro pré-flourish — e que ninguém conferia.
 */
export function conferirContagem(p: {
  album: string;
  declaradas: number;
  reais: number;
}): ConferenciaContagem {
  const faltando = Math.max(0, p.declaradas - p.reais);
  if (faltando === 0) return { ok: true, faltando: 0, mensagem: null };
  return {
    ok: false,
    faltando,
    mensagem: `Álbum "${p.album}" diz ter ${p.declaradas} faixa(s) mas só ${p.reais} estão em Musicas (faltam ${faltando}).`,
  };
}

// ---- Conferência periódica (varredura das abas) ----
//
// O conserto em processarFaixasDoAlbum impede o app de PERDER faixa calada
// de novo, mas não cobre linha digitada à mão na planilha (que é como boa
// parte do catálogo nasce). Esta varredura olha o ESTADO, não o caminho:
// qualquer álbum cujo nº de faixas declarado não bate com o real, ou com
// faixa sem Código único / fora de EDIÇÃO CHARTS, aparece aqui.

export interface ProblemaAlbum {
  album: string;
  codigoUnico: string;
  /**
   * "falha" = faixa quebrada de verdade (sem Código único / fora dos charts),
   * que é o rastro exato do bug e só existe quando alguma gravação falhou.
   * "aviso" = só o nº declarado não bate com o real — isso é COMUM no catálogo
   * antigo (edição deluxe, faixa nunca cadastrada como linha de Musicas,
   * número digitado à mão), então não serve pra alertar, só pra conferência.
   */
  gravidade: "falha" | "aviso";
  declaradas: number;
  reais: number;
  faltando: number;
  /** Faixas em Musicas sem Código único (Z vazio). */
  semCodigo: string[];
  /** Faixas em Musicas que não têm linha correspondente em EDIÇÃO CHARTS. */
  foraDosCharts: string[];
  /** Mesmo título contando duas vezes no álbum (linha duplicada em Musicas). */
  duplicadas: string[];
  /**
   * Entrada da tracklist (Albuns!M) cujo título não existe mais em Musicas —
   * quase sempre faixa RENOMEADA sem a tracklist acompanhar (bug de
   * 18/12/2026, pré-flourish). Perde a ordem da faixa no álbum e, antes da
   * regra de união, fazia a faixa sumir da lista do álbum.
   */
  tracklistDesatualizada: string[];
  problemas: string[];
}

const texto = (v: unknown) => String(v ?? "").trim();
const chave = (v: unknown) => texto(v).toLowerCase();
const numero = (v: unknown) => parseInt(texto(v).replace(/\D/g, ""), 10) || 0;


/** Títulos da tracklist JSON de Albuns!M ([] quando vazia/corrompida). */
function titulosDaTracklist(celula: unknown): string[] {
  const bruto = texto(celula);
  if (!bruto) return [];
  try {
    const parsed = JSON.parse(bruto);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((e: any) => texto(e?.titulo)).filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * Linhas CRUAS das quatro abas (sem cabeçalho tratado — índice 0 = linha 1).
 * Albuns: G=nome(6), L=código(11). Musicas: H=título(7), K=álbum(10),
 * X=pendente(23), Z=código(25). EDIÇÃO CHARTS ÁLBUMS: D=nome(3),
 * E=nº faixas(4), R=código(17). EDIÇÃO CHARTS: B=título(1), E=álbum(4).
 */
export function auditarAlbuns(p: {
  albuns: string[][];
  musicas: string[][];
  edicaoChartsAlbuns: string[][];
  edicaoCharts: string[][];
}): ProblemaAlbum[] {
  const declaradasPorAlbum = new Map<string, { n: number; codigo: string }>();
  for (const r of p.edicaoChartsAlbuns.slice(1)) {
    const nome = chave(r?.[3]);
    if (nome) declaradasPorAlbum.set(nome, { n: numero(r?.[4]), codigo: texto(r?.[17]) });
  }

  // Títulos que EDIÇÃO CHARTS conhece, por álbum.
  const tituloNosCharts = new Set<string>();
  for (const r of p.edicaoCharts.slice(1)) {
    const t = chave(r?.[1]);
    if (t) tituloNosCharts.add(t);
  }

  // Pertencer ao álbum = MESMA regra do app (ver vincularFaixaExistenteAoAlbum):
  // K (10) ou qualquer um dos ALBUM 2-5 (AA-AD, 26-29) — uma faixa pode estar
  // em vários álbuns (single que depois entra numa coletânea/deluxe). Contar
  // só K dava falso positivo gritante: "Rayna - AFTERPARTY" tem 5 faixas por K
  // e 16 contando os ALBUM extras, contra 18 declaradas.
  // Entradas carregam a LINHA de Musicas (`linha`) porque a mesma faixa pode
  // entrar pelos dois caminhos (tracklist e coluna de álbum) e não pode ser
  // contada duas vezes — mas DUAS LINHAS de mesmo título (a duplicata que o
  // pré-flourish criou) têm de continuar contando duas vezes.
  type FaixaDoAlbum = { titulo: string; codigo: string; linha: number };
  const faixasPorAlbum = new Map<string, FaixaDoAlbum[]>();
  const linhasPorTitulo = new Map<string, FaixaDoAlbum[]>();
  const tituloExiste = new Set<string>();
  p.musicas.slice(1).forEach((r, i) => {
    const titulo = texto(r?.[7]);
    if (!titulo) return;
    const entrada: FaixaDoAlbum = { titulo, codigo: texto(r?.[25]), linha: i + 2 };
    tituloExiste.add(chave(titulo));
    const mesmoTitulo = linhasPorTitulo.get(chave(titulo)) || [];
    mesmoTitulo.push(entrada);
    linhasPorTitulo.set(chave(titulo), mesmoTitulo);
    const albunsDaFaixa = new Set(
      [r?.[10], r?.[26], r?.[27], r?.[28], r?.[29]].map(chave).filter(Boolean),
    );
    for (const album of albunsDaFaixa) {
      if (album === "playlists avulsas") continue;
      const lista = faixasPorAlbum.get(album) || [];
      lista.push(entrada);
      faixasPorAlbum.set(album, lista);
    }
  });

  const problemas: ProblemaAlbum[] = [];
  for (const linha of p.albuns.slice(1)) {
    const nome = texto(linha?.[6]);
    if (!nome) continue;
    const k = chave(nome);
    // Álbum COM tracklist própria (Albuns!M): é ela que decide quais faixas
    // são do álbum (mesma precedência de getAlbumFaixasController). Conta só
    // as entradas que de fato existem em Musicas — é isso que o jogador vê.
    const daTracklist = titulosDaTracklist(linha?.[12]);
    // Pertinência = UNIÃO (tracklist OU colunas de álbum da faixa), igual ao
    // app desde 18/12/2026: a tracklist deixou de ser lista exclusiva porque
    // guarda o título como texto e faixa renomeada saía dela (ver
    // montarAlbumDoCatalogo). Contar só a tracklist aqui esconderia a faixa
    // renomeada do próprio relatório.
    const faixas: FaixaDoAlbum[] = [];
    const linhasContadas = new Set<number>();
    const juntar = (entradas: FaixaDoAlbum[]) => {
      for (const f of entradas) {
        if (linhasContadas.has(f.linha)) continue;
        linhasContadas.add(f.linha);
        faixas.push(f);
      }
    };
    for (const t of daTracklist) juntar(linhasPorTitulo.get(chave(t)) || []);
    juntar(faixasPorAlbum.get(k) || []);
    // Entrada órfã da tracklist: título que Musicas não tem mais.
    const tracklistDesatualizada = daTracklist.filter((t) => !tituloExiste.has(chave(t)));
    const declarado = declaradasPorAlbum.get(k);
    const declaradas = declarado?.n ?? 0;
    const reais = faixas.length;
    const semCodigo = faixas.filter((f) => !f.codigo).map((f) => f.titulo);
    const foraDosCharts = faixas
      .filter((f) => !tituloNosCharts.has(chave(f.titulo)))
      .map((f) => f.titulo);
    // Faixa cadastrada DUAS vezes no mesmo álbum. Foi o outro estrago do
    // pré-flourish: "affection", "hunger" e "Huntress" ganharam linha nova em
    // Musicas (905-908) mesmo já existindo (EMP498, EMP423 e GEN0103), então o
    // álbum tinha a mesma música duas vezes e os charts, duas linhas dela.
    // Medido no catálogo real (16/12/2026): 2 casos em 966 músicas — gate
    // barato, não é ruído.
    const vistos = new Set<string>();
    const duplicadas: string[] = [];
    for (const f of faixas) {
      const k2 = chave(f.titulo);
      if (vistos.has(k2)) {
        if (!duplicadas.includes(f.titulo)) duplicadas.push(f.titulo);
      } else {
        vistos.add(k2);
      }
    }

    const lista: string[] = [];
    // Só acusa falta quando o álbum DECLARA um número (álbum sem linha em
    // EDIÇÃO CHARTS ÁLBUMS não tem com o que comparar).
    const contagem = declaradas > 0 ? conferirContagem({ album: nome, declaradas, reais }) : null;
    if (contagem && !contagem.ok && contagem.mensagem) lista.push(contagem.mensagem);
    if (semCodigo.length)
      lista.push(`Sem Código único em Musicas!Z: "${semCodigo.join('", "')}".`);
    if (foraDosCharts.length)
      lista.push(`Em Musicas mas fora de EDIÇÃO CHARTS: "${foraDosCharts.join('", "')}".`);
    if (duplicadas.length)
      lista.push(`Faixa cadastrada duas vezes no álbum: "${duplicadas.join('", "')}".`);
    if (tracklistDesatualizada.length)
      lista.push(
        `Tracklist (Albuns!M) com título que não existe mais em Musicas — faixa renomeada sem atualizar a tracklist: "${tracklistDesatualizada.join('", "')}".`,
      );

    if (lista.length) {
      problemas.push({
        album: nome,
        codigoUnico: declarado?.codigo || texto(linha?.[11]),
        declaradas,
        reais,
        faltando: contagem?.faltando ?? 0,
        semCodigo,
        foraDosCharts,
        duplicadas,
        tracklistDesatualizada,
        gravidade:
          semCodigo.length ||
          foraDosCharts.length ||
          duplicadas.length ||
          tracklistDesatualizada.length
            ? "falha"
            : "aviso",
        problemas: lista,
      });
    }
  }
  return problemas;
}

/**
 * Só os problemas que merecem alerta automático. Medido no catálogo real
 * (16/12/2026): a regra de contagem acusaria 40 dos 61 álbuns que declaram
 * um número — ruído puro. Já "faixa em Musicas sem Código único" acusa
 * exatamente 4 linhas no catálogo inteiro (966 músicas): Emma - MY JUGULAR
 * (caso Sparks, já publicada), Peter Johnson - Chasing Ghosts, Johny Slaver -
 * Immobilier Vous e Clara Kant - Huntress — as três últimas são justamente
 * este bug, em três álbuns diferentes. É esse o sinal que vai pro LOGS.
 */
export function problemasGraves(ps: ProblemaAlbum[]): ProblemaAlbum[] {
  return ps.filter((p) => p.gravidade === "falha");
}

export interface MusicaSemCodigo {
  /** Linha real da aba (1 = cabeçalho). */
  linha: number;
  titulo: string;
  album: string;
  pendente: boolean;
}

/**
 * A invariante mais simples do catálogo: TODA linha de Musicas com título tem
 * Código único em Z. Sem ele a música não entra nos charts, não cruza
 * comentários/REGISTRO e espelha no D1 com chave quebrada ("c:|Título").
 *
 * Esta é a rede de segurança final — pega inclusive música avulsa (sem álbum),
 * que a varredura por álbum não alcança, e pendente, que o reparador antigo
 * (adminRepararMusicasSemCodigoController) pula de propósito. No catálogo de
 * 16/12/2026 ela acusa 4 linhas em 966: Emma - MY JUGULAR (766, avulsa já
 * publicada, caso Sparks), Peter Johnson - Chasing Ghosts (863), Johny Slaver
 * - Immobilier Vous (881) e Clara Kant - Huntress (908) — as três últimas são
 * este bug, em três álbuns diferentes.
 */
export function faixasSemCodigoUnico(musicas: string[][]): MusicaSemCodigo[] {
  const achados: MusicaSemCodigo[] = [];
  musicas.forEach((r, i) => {
    if (i === 0) return;
    const titulo = texto(r?.[7]);
    if (!titulo || texto(r?.[25])) return;
    achados.push({
      linha: i + 1,
      titulo,
      album: texto(r?.[10]),
      pendente: chave(r?.[23]) === "sim",
    });
  });
  return achados;
}
