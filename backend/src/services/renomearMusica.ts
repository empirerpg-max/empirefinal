// Renomear uma música: tudo o que guarda o título como TEXTO precisa trocar
// junto, senão a música "renomeia" na tela e quebra por trás sem avisar.
//
// Pedido do dono (20/12/2026): o jogador pode trocar o título de qualquer
// música dele, pendente ou já publicada, mesmo já tendo entrado nos charts
// (caso real: faixas lançadas como "Track 1", "Track 2"... que ganham nome
// depois). O histórico de charts, o vínculo do clipe e a capa dos charts
// têm de seguir a música, não ficar com o nome velho.
//
// Quem guarda o título (e o que este arquivo faz com cada um):
//   - Musicas!H, Albuns!M (tracklists), EDIÇÃO CHARTS!B → editController
//     (a tracklist só nos álbuns da própria faixa: `albunsDaFaixa`);
//   - INFOS MÚSICAS!A (registrosCharts, capa dos charts) → `renomearEmInfosMusicas`;
//   - Music Videos!P "Nome original nos charts" (vínculo clipe → música,
//     vários nomes separados por ";") → `renomearNosClipes`;
//   - D1 `musicas`: faixa SEM tópico tem chave "c:<código>|<título>" — o
//     título faz parte da chave, então renomear sem trocar a chave deixava a
//     linha velha no D1 e criava outra (música repetida) → `statementsRenomearMusicaD1`;
//   - D1 `chart_semana` / `chart_artista_musica`: a identidade da música no
//     histórico é `titulo_norm` → `renomearMusicaNosChartsD1`.
// Comentários (musica_id), foco (codigo_unico) e playlists (codigo_unico)
// não dependem do título.
//
// TÍTULO REPETIDO: se OUTRA linha de Musicas tem o mesmo "Artista - Título"
// antigo (ex.: duas "Track 1" do mesmo artista em álbuns diferentes), essas
// cópias por nome são compartilhadas pelas duas músicas — renomear levaria o
// histórico/clipe/capa da outra junto. Nesse caso só o que é da própria
// linha muda (Musicas!H, EDIÇÃO CHARTS achada pelo código, D1 da linha), e a
// renomeada começa histórico próprio com o nome novo.
//
// Toda comparação de título é por item inteiro (normalizeComparison), nunca
// por substring: "Track 1" não pode casar "Track 10" (aprendizado do conserto
// do "TED - end of route", 18/12/2026).
import { normalizeComparison, normalizeText, googleSheetsService } from "./googleSheetsService";
import type { D1DatabaseLike, D1PreparedStatement } from "./catalogoDbService";
import { chaveMusica as chaveMusicaD1 } from "./musicasDbService";
import { codigoDaFormulaParaLinha } from "./codigoUnicoEdicaoCharts";
import { chaveMusica as chaveChart } from "./chartsD1/artistas";
import { CHARTS } from "./chartsD1/tipos";
import { CHARTS_HOF, lerArtistas, statementsArtistaMusica } from "./chartsD1/repo";

// ---------------------------------------------------------------------------
// Regras puras
// ---------------------------------------------------------------------------

/** Títulos antigos distintos (sem vazio, sem o novo), na ordem dada. */
export function titulosAntigosDistintos(antigos: (string | null | undefined)[], novo: string): string[] {
  const alvoNovo = normalizeComparison(novo);
  const vistos = new Set<string>();
  const out: string[] = [];
  for (const a of antigos) {
    const t = normalizeText(a);
    const k = normalizeComparison(t);
    if (!k || k === alvoNovo || vistos.has(k)) continue;
    vistos.add(k);
    out.push(t);
  }
  return out;
}

/**
 * Outra linha de Musicas (que não `linhaDaFaixa`) com algum dos títulos
 * antigos? `colunaH[i]` = linha i+1 da planilha (cabeçalho em i = 0).
 */
export function tituloAntigoCompartilhado(colunaH: string[][], linhaDaFaixa: number, antigos: string[]): boolean {
  const alvos = new Set(antigos.map(normalizeComparison).filter(Boolean));
  if (alvos.size === 0) return false;
  for (let i = 1; i < colunaH.length; i++) {
    if (i + 1 === linhaDaFaixa) continue;
    if (alvos.has(normalizeComparison(colunaH[i]?.[0]))) return true;
  }
  return false;
}

/**
 * Célula "Nome original nos charts" com o nome trocado, ou null se nada
 * mudou. Vários nomes separados por ";" — troca só o item igual (inteiro),
 * mantém os outros, e não deixa o nome novo repetido.
 */
export function renomearNaListaDeNomes(celula: string, antigos: string[], novo: string): string | null {
  const texto = normalizeText(celula);
  if (!texto) return null;
  const alvos = new Set(antigos.map(normalizeComparison).filter(Boolean));
  const itens = texto.split(";").map((s) => s.trim()).filter(Boolean);
  if (!itens.some((s) => alvos.has(normalizeComparison(s)))) return null;
  const out: string[] = [];
  const vistos = new Set<string>();
  for (const item of itens) {
    const valor = alvos.has(normalizeComparison(item)) ? novo.trim() : item;
    const k = normalizeComparison(valor);
    if (vistos.has(k)) continue;
    vistos.add(k);
    out.push(valor);
  }
  return out.join("; ");
}

/**
 * Linha de INFOS MÚSICAS (1-based) a renomear, ou null. Não renomeia se o
 * título novo já tem linha lá (a capa nova vai pra ela; nunca duas linhas
 * com o mesmo nome).
 */
export function linhaInfosParaRenomear(colunaA: string[][], antigos: string[], novo: string): number | null {
  const alvos = new Set(antigos.map(normalizeComparison).filter(Boolean));
  const kNovo = normalizeComparison(novo);
  let achada: number | null = null;
  for (let i = 1; i < colunaA.length; i++) {
    const k = normalizeComparison(colunaA[i]?.[0]);
    if (!k) continue;
    if (k === kNovo) return null;
    if (achada === null && alvos.has(k)) achada = i + 1;
  }
  return achada;
}

/**
 * Linha de EDIÇÃO CHARTS (1-based) da música. Código único primeiro — BD
 * (índice 55) ou, com BD vazio, o código que a fórmula dá pra linha (ver
 * CLAUDE.md). O título só vale de reserva quando nenhuma linha tem o código
 * E exatamente uma linha tem o título antigo (com "Track 1" repetido, casar
 * pelo nome acertaria a música errada).
 */
export function linhaEdicaoChartsDaMusica(rows: string[][], codigoUnico: string, antigos: string[]): number | null {
  const cod = normalizeComparison(codigoUnico);
  if (cod) {
    for (let i = 1; i < rows.length; i++) {
      const bd = normalizeText(rows[i]?.[55]);
      const daLinha = bd || (normalizeText(rows[i]?.[1]) ? codigoDaFormulaParaLinha(i + 1) : "");
      if (daLinha && normalizeComparison(daLinha) === cod) return i + 1;
    }
  }
  const alvos = new Set(antigos.map(normalizeComparison).filter(Boolean));
  if (alvos.size === 0) return null;
  const porTitulo: number[] = [];
  for (let i = 1; i < rows.length; i++) {
    if (alvos.has(normalizeComparison(rows[i]?.[1]))) porTitulo.push(i + 1);
  }
  return porTitulo.length === 1 ? porTitulo[0] : null;
}

/** "Artista - Álbum" → "álbum" normalizado (sem o artista); sem " - ", o nome todo. */
function semArtista(nome: string): string {
  const m = normalizeText(nome).match(/^.+?\s[-–—]\s(.+)$/);
  return normalizeComparison(m ? m[1] : nome);
}

/**
 * Nomes de álbum da faixa: Musicas!K e ALBUM 2-5 (AA-AD), normalizados —
 * com e sem o "Artista - " da frente, pra casar com Albuns!G gravado de
 * qualquer um dos dois jeitos.
 */
export function albunsDaFaixa(linhaMusica: string[]): Set<string> {
  const out = new Set<string>();
  for (const a of [linhaMusica[10], linhaMusica[26], linhaMusica[27], linhaMusica[28], linhaMusica[29]]) {
    const k = normalizeComparison(a);
    if (!k) continue;
    out.add(k);
    out.add(semArtista(a ?? ""));
  }
  return out;
}

/** O álbum (Albuns!G) é um dos da faixa (`albunsDaFaixa`)? */
export function albumEhDaFaixa(nomeAlbum: string, albuns: Set<string>): boolean {
  const k = normalizeComparison(nomeAlbum);
  return !!k && (albuns.has(k) || albuns.has(semArtista(nomeAlbum)));
}

/**
 * D1 `musicas`: troca chave e título da linha da faixa numa transação. Só
 * faz algo quando a chave muda (faixa sem tópico: "c:<código>|<título>") —
 * com tópico a chave é "t:<id>" e o upsert do editor já troca o título.
 * `UPDATE OR REPLACE`: se já existe uma linha com a chave nova (sobra de uma
 * renomeação antiga, antes desta correção), ela é substituída em vez de
 * ficar a música repetida.
 */
export function statementsRenomearMusicaD1(
  db: D1DatabaseLike,
  p: { idTopico: string | null | undefined; codigoUnico: string; antigos: string[]; novo: string },
): D1PreparedStatement[] {
  const novaChave = chaveMusicaD1(p.idTopico, p.codigoUnico, p.novo);
  const chaves = [...new Set(p.antigos.map((t) => chaveMusicaD1(p.idTopico, p.codigoUnico, t)))].filter((c) => c !== novaChave);
  return chaves.map((velha) =>
    db
      .prepare("UPDATE OR REPLACE musicas SET chave = ?, titulo = ?, atualizado_em = datetime('now') WHERE chave = ?")
      .bind(novaChave, p.novo, velha),
  );
}

// ---------------------------------------------------------------------------
// Charts no D1
// ---------------------------------------------------------------------------

type LinhaChart = { chart: string; data: string; pos: number; titulo: string; titulo_norm: string; artistas: string | null };

/**
 * Move o histórico da música nos charts do D1 do nome velho pro novo:
 * `chart_semana` (de onde saem semanas, pico, posição anterior e acumulado
 * da próxima semana) e o Hall of Fame (`chart_artista_musica`). Tudo num
 * batch só. Devolve quantas linhas de chart_semana mudaram de nome.
 */
export async function renomearMusicaNosChartsD1(db: D1DatabaseLike, antigos: string[], novo: string): Promise<number> {
  const normNovo = chaveChart(novo);
  const normsVelhos = [...new Set(antigos.map(chaveChart))].filter((n) => n && n !== normNovo);
  if (!normNovo || normsVelhos.length === 0) return 0;

  const marcadores = normsVelhos.map(() => "?").join(", ");
  const stmts: D1PreparedStatement[] = [];
  let renomeadas = 0;
  for (const chart of CHARTS) {
    // Pelo índice (chart, titulo_norm): só as linhas desta música.
    const r = await db
      .prepare(
        `SELECT chart, data, pos, titulo, titulo_norm, artistas FROM chart_semana INDEXED BY ix_chart_norm
         WHERE chart = ? AND titulo_norm IN (${marcadores}, ?)`,
      )
      .bind(chart, ...normsVelhos, normNovo)
      .all<LinhaChart>();
    const velhas = r.results.filter((l) => l.titulo_norm !== normNovo);
    if (velhas.length === 0) continue;
    renomeadas += velhas.length;
    stmts.push(
      db
        .prepare(`UPDATE chart_semana SET titulo = ?, titulo_norm = ? WHERE chart = ? AND titulo_norm IN (${marcadores})`)
        .bind(novo, normNovo, chart, ...normsVelhos),
    );
    if (!(CHARTS_HOF as string[]).includes(chart)) continue;
    // Hall of Fame: recalculado a partir da run inteira já com o nome novo;
    // as linhas do nome velho saem (substituídas).
    stmts.push(
      ...statementsArtistaMusica(
        db,
        chart as (typeof CHARTS_HOF)[number],
        r.results.map((l) => ({ data: l.data, pos: l.pos, titulo: novo, titulo_norm: normNovo, artistas: lerArtistas(l.artistas) })),
        velhas.map((l) => ({ titulo_norm: l.titulo_norm, artistas: lerArtistas(l.artistas) })),
      ),
    );
  }
  if (stmts.length) await db.batch(stmts);
  return renomeadas;
}

// ---------------------------------------------------------------------------
// Planilhas
// ---------------------------------------------------------------------------

const INFOS_MUSICAS = "INFOS MÚSICAS";

/** INFOS MÚSICAS!A: renomeia a linha da música (antes de gravar capa nova). */
export async function renomearEmInfosMusicas(antigos: string[], novo: string): Promise<boolean> {
  const colunaA = await googleSheetsService.registrosCharts.readValues(INFOS_MUSICAS, "A1:A20000");
  const linha = linhaInfosParaRenomear(colunaA, antigos, novo);
  if (!linha) return false;
  await googleSheetsService.registrosCharts.updateValues(INFOS_MUSICAS, `A${linha}`, [[novo]]);
  return true;
}

/** Music Videos!P: troca o nome da música no vínculo de cada clipe. */
export async function renomearNosClipes(antigos: string[], novo: string): Promise<number> {
  const colunaP = await googleSheetsService.principal.readValues("Music Videos", "P1:P20000");
  let n = 0;
  for (let i = 1; i < colunaP.length; i++) {
    const nova = renomearNaListaDeNomes(colunaP[i]?.[0] ?? "", antigos, novo);
    if (nova === null) continue;
    await googleSheetsService.principal.updateValues("Music Videos", `P${i + 1}`, [[nova]]);
    n++;
  }
  return n;
}
