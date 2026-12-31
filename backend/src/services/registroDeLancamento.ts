// Ponto de LANÇAMENTO em REGISTRO (aba REGISTRO da planilha registrosCharts).
//
// Até 23/12/2026 só comentário gravava em REGISTRO; publicar um vídeo não gravava nada — o dono:
// "vídeos deveriam registrar sim, acho que foi algo que eu esqueci. use a mesma lógica do registro
// de comentários". É isso que este serviço faz: uma linha por música vinculada, com o tipo que a
// categoria do vídeo manda, pelo mesmo caminho do comentário (`gravarLinhaRegistro`, que confere a
// linha depois de escrever e tenta de novo em colisão).
//
// Desenho: docs/superpowers/specs/2026-12-23-performance-em-fotos-design.md

import { buscarNomeCanonico, gravarLinhaRegistro } from "../controllers/registroLogController";
import { googleSheetsService, normalizeComparison, normalizeText } from "./googleSheetsService";
import { registrarLogSistema } from "./logSistemaService";

const COL_TITULO_EDICAO_CHARTS = 1; // B
const ONDE = "registroDeLancamento.registrarLancamentoNoRegistro";

/**
 * Categoria do vídeo (coluna H de "Music Videos") → TIPO DO REGISTRO (coluna D de REGISTRO, que é
 * um dropdown validado por `DADOS!U:U`; o VALOR da coluna E sai de `VLOOKUP(D; DADOS!U:V; 2; 0)`).
 * Tabela aprovada pelo dono em 23/12 ("Tabela está certa") — mexer aqui muda pontuação de verdade.
 */
export const TIPO_POR_CATEGORIA: Record<string, string> = {
  "Music Video": "VÍDEOS (CLIPES, LYRICS E ALTERNATIVOS)",
  "Lyric Video": "VÍDEOS (CLIPES, LYRICS E ALTERNATIVOS)",
  "Alternative Video": "VÍDEOS (CLIPES, LYRICS E ALTERNATIVOS)",
  "Alternative Version": "VÍDEOS (CLIPES, LYRICS E ALTERNATIVOS)",
  "Dance Video": "VÍDEOS (CLIPES, LYRICS E ALTERNATIVOS)",
  Visualizer: "VÍDEOS (CLIPES, LYRICS E ALTERNATIVOS)",
  Performance: "PERFORMANCE (EVENTOS & DIVULGAÇÃO)",
  Live: "TRANSMISSÕES (CURTAS, LONGAS, LISTENNING ALBUM)",
  Comercial: "COMERCIAIS (VÍDEOS, BANNERS)",
  Video: "VÍDEOS (PRÉVIAS, COMERCIAIS & OUTROS ATÉ 1 MIN)",
  Trailer: "VÍDEOS (PRÉVIAS, COMERCIAIS & OUTROS ATÉ 1 MIN)",
  "Behind the Scenes": "VÍDEOS (PRÉVIAS, COMERCIAIS & OUTROS ATÉ 1 MIN)",
  Outro: "VÍDEOS (PRÉVIAS, COMERCIAIS & OUTROS ATÉ 1 MIN)",
  "Performance em fotos": "PERFORMANCE EM FOTOS (EVENTOS & DIVULGAÇÃO)",
};

/** `null` quando a categoria não está no mapa — quem chama avisa em LOGS em vez de chutar um tipo. */
export function tipoDoRegistro(categoria: string): string | null {
  const alvo = String(categoria ?? "").trim().toLowerCase();
  for (const [cat, tipo] of Object.entries(TIPO_POR_CATEGORIA)) {
    if (cat.toLowerCase() === alvo) return tipo;
  }
  return null;
}

/**
 * Resolve os nomes canônicos das músicas numa leitura só de EDIÇÃO CHARTS.
 * `buscarNomeCanonico` lê a aba inteira por chamada; com 3 músicas seriam 3 leituras da mesma aba
 * (e o caminho do comentário já estourou o tempo do Worker fazendo isso uma vez só).
 * `null` = não achei essa música no chart: não dá pra gravar, porque a coluna C de REGISTRO é um
 * dropdown dos títulos do chart e um valor fora da lista entra como opção inválida.
 */
async function resolverNomes(musicas: string[]): Promise<Map<string, string | null>> {
  const mapa = new Map<string, string | null>(musicas.map((m) => [m, null]));
  try {
    const rows = await googleSheetsService.edicaoCharts.readValues("EDIÇÃO CHARTS");
    const porTitulo = new Map<string, string>();
    for (let i = 1; i < rows.length; i++) {
      const bruto = rows[i]?.[COL_TITULO_EDICAO_CHARTS] ?? "";
      const nome = normalizeText(bruto);
      if (nome) porTitulo.set(normalizeComparison(bruto), nome);
    }
    for (const m of musicas) {
      const achou = porTitulo.get(normalizeComparison(m));
      if (achou) mapa.set(m, achou);
    }
  } catch (err) {
    console.warn("[registroDeLancamento] Erro ao ler EDIÇÃO CHARTS:", err);
  }
  return mapa;
}

/**
 * Sem a linha do tipo em `DADOS!U:V`, o `VLOOKUP` da coluna E devolve "" e o ponto entra VALENDO
 * ZERO, calado. Não bloqueia a gravação (a linha em REGISTRO vale mais que nenhuma, e o dono
 * completa a tabela depois) — mas fica em LOGS pra alguém ver no mesmo dia.
 */
async function avisarSeTipoNaoTemValor(tipo: string, nomeJogador: string): Promise<void> {
  try {
    const rows = await googleSheetsService.registrosCharts.readValues("DADOS", "U1:U5000");
    const alvo = normalizeComparison(tipo);
    const existe = rows.some((l) => normalizeComparison(l[0] ?? "") === alvo);
    if (existe) return;
    await registrarLogSistema({
      categoria: "Falha de escrita",
      oQueAconteceu: `O tipo "${tipo}" não está na tabela de valores (DADOS!U:V), então o ponto de "${nomeJogador}" entra em REGISTRO sem valor nenhum.`,
      onde: ONDE,
      comoResolver: `Acrescentar a linha "${tipo}" em DADOS!U com o valor em DADOS!V (T = GERAL, W = GERAL).`,
    });
  } catch (err) {
    console.warn("[registroDeLancamento] Não consegui conferir DADOS!U:", err);
  }
}

/**
 * Grava UMA linha de REGISTRO por música vinculada ("Uma linha por música", decisão do dono em
 * 23/12 — é assim que a revista faz em `acervoController`). Nunca desfaz o lançamento: devolve em
 * `faltaram` o que não entrou, pra tela avisar o jogador e a reconciliação completar depois.
 */
export async function registrarLancamentoNoRegistro(p: {
  nomeJogador: string;
  categoria: string;
  musicas: string[];
}): Promise<{ tipo: string | null; gravadas: number; faltaram: string[] }> {
  const musicas = p.musicas.map((m) => String(m ?? "").trim()).filter(Boolean);
  const tipo = tipoDoRegistro(p.categoria);

  if (!tipo) {
    registrarLogSistema({
      categoria: "Falha de escrita",
      oQueAconteceu: `Lançamento de "${p.nomeJogador}" na categoria "${p.categoria}" ficou SEM ponto em REGISTRO: essa categoria não está no mapa de tipos.`,
      onde: ONDE,
      comoResolver:
        "Acrescentar a categoria em TIPO_POR_CATEGORIA (backend/src/services/registroDeLancamento.ts) e rodar /api/registro/reconciliar-lancamentos?confirmar=1.",
    }).catch(() => {});
    return { tipo: null, gravadas: 0, faltaram: musicas };
  }
  if (musicas.length === 0) return { tipo, gravadas: 0, faltaram: [] };

  const nomes = await resolverNomes(musicas);
  await avisarSeTipoNaoTemValor(tipo, p.nomeJogador);

  let gravadas = 0;
  const faltaram: string[] = [];
  for (const musica of musicas) {
    const nome = nomes.get(musica) ?? null;
    if (!nome) {
      faltaram.push(musica);
      continue;
    }
    const ok = await gravarLinhaRegistro([p.nomeJogador, nome, tipo]);
    if (ok) gravadas++;
    else faltaram.push(musica);
  }
  if (faltaram.length > 0) {
    registrarLogSistema({
      categoria: "Falha de escrita",
      oQueAconteceu: `Lançamento de "${p.nomeJogador}" (${p.categoria}): o ponto de ${faltaram.map((m) => `"${m}"`).join(", ")} não entrou em REGISTRO.`,
      onde: ONDE,
      comoResolver:
        "Conferir se a música está em EDIÇÃO CHARTS e rodar GET /api/registro/reconciliar-lancamentos (dry-run) e depois ?confirmar=1.",
    }).catch(() => {});
  }
  return { tipo, gravadas, faltaram };
}

// `buscarNomeCanonico` continua sendo a porta de entrada do comentário (um título por vez, com
// Código único); aqui ela só é reexportada pra ninguém achar que existem duas resoluções diferentes.
export { buscarNomeCanonico };
