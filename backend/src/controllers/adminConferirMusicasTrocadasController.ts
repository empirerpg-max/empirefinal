// Conferência e conserto de música gravada por cima de outra (caso "Troublemaker", 22/12/2026: no álbum DERBY,
// "Cowboy Fresh - Pero Tú" virou "Troublemaker", da Amanda Brokne, com a letra dela; e os charts passaram a creditar
// a música da Amanda ao Cowboy Fresh). A trava que impede de acontecer de novo é services/linhaCerta.ts; aqui é a
// rede de baixo, que roda todo dia no cron e pega qualquer caminho que a trava não cubra.
//
// GET /api/gestao/admin/conferir-musicas-trocadas             -> JSON com os casos
// GET /api/gestao/admin/conferir-musicas-trocadas?alertar=1   -> idem + LOGS
// GET /api/gestao/admin/conferir-musicas-trocadas?reparar=1   -> idem + conserta os que têm prova (só admin)
//
// Diferente dos clipes, o cron TAMBÉM conserta: só o caso provado nas duas abas (ver musicasTrocadasIntegridade.ts),
// porque cada semana de chart ingerida com o nome errado aumenta o estrago. Caso sem prova só vira alerta.
import { googleSheetsService } from "../services/googleSheetsService";
import { registrarLogSistema } from "../services/logSistemaService";
import { requestProvesAdmin } from "../services/sessionService";
import { getCatalogoDb } from "../services/musicasDbService";
import type { D1DatabaseLike } from "../services/catalogoDbService";
import { erroDeLinha, identidadeDaMusica, mesmoTitulo } from "../services/linhaCerta";
import {
  albunsDaFaixa,
  renomearEmInfosMusicas,
  statementsRenomearMusicaD1,
} from "../services/renomearMusica";
import { corrigirMusicaNosCharts } from "../services/chartsD1/repo";
import { musicasTrocadas, type MusicaTrocada } from "./musicasTrocadasIntegridade";

const ONDE = "adminConferirMusicasTrocadasController";
const EDICAO = "EDIÇÃO CHARTS";

// readValuesFresh: sem cache e sem a reserva GViz, que pula linha vazia e desloca os números de linha.
export async function conferirMusicasTrocadas(): Promise<MusicaTrocada[]> {
  const [musicas, charts] = await Promise.all([
    googleSheetsService.principal.readValuesFresh("Musicas", "A1:AE20000"),
    googleSheetsService.edicaoCharts.readValuesFresh(EDICAO, "A1:BD20000"),
  ]);
  return musicasTrocadas(musicas ?? [], charts ?? []);
}

/** Letra original na cópia de segurança mais nova do catálogo (`bkp_musicas_AAAAMMDD`) que ainda tem o título certo. */
async function letraDoBackup(db: D1DatabaseLike, codigo: string, titulo: string): Promise<string> {
  const { results } = await db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'bkp_musicas_%' ORDER BY name DESC",
    )
    .all<{ name: string }>();
  for (const { name } of results) {
    if (!/^bkp_musicas_\d{8}$/.test(name)) continue;
    const r = await db
      .prepare(`SELECT titulo, letra FROM ${name} WHERE codigo_unico = ?`)
      .bind(codigo)
      .all<{ titulo: string; letra: string | null }>();
    const achada = r.results.find((l) => mesmoTitulo(l.titulo, titulo) && l.letra?.trim());
    if (achada) return achada.letra!;
  }
  return "";
}

export type Reparo = { codigo: string; de: string; para: string; ok: boolean; detalhe: string };

/** EDIÇÃO CHARTS!B com o artista de outra música. A célula é gravada por ÚLTIMO: é ela que denuncia o caso. */
async function repararCharts(c: MusicaTrocada, db: D1DatabaseLike | null): Promise<string> {
  const semanas = db
    ? await corrigirMusicaNosCharts(db, {
        antigos: [c.tituloCharts],
        novo: c.tituloCerto,
        artistas: c.artistas,
      })
    : 0;
  await renomearEmInfosMusicas([c.tituloCharts], c.tituloCerto);
  const [atual] = await googleSheetsService.edicaoCharts.readValuesFresh(
    EDICAO,
    `A${c.linhaCharts}:Q${c.linhaCharts}`,
  );
  if ((atual?.[1] ?? "").trim() !== c.tituloCharts)
    throw new Error("A linha de EDIÇÃO CHARTS mudou durante o conserto.");
  if (
    !(await googleSheetsService.edicaoCharts.updateValues(EDICAO, `B${c.linhaCharts}`, [
      [c.tituloCerto],
    ]))
  )
    throw new Error("EDIÇÃO CHARTS não aceitou a gravação.");
  return `${semanas} linha(s) de chart devolvidas`;
}

/** Musicas com título e letra de outra música: devolve os dois, o catálogo do D1 e os artistas nos charts. */
async function repararMusicas(c: MusicaTrocada, db: D1DatabaseLike | null): Promise<string> {
  const n = c.linhaMusicas;
  const [linha] = await googleSheetsService.principal.readValuesFresh("Musicas", `A${n}:AE${n}`);
  const erro = erroDeLinha(
    { codigoUnico: c.codigo, titulo: c.tituloMusicas },
    identidadeDaMusica(linha),
  );
  if (erro) throw new Error(erro);
  const semanas = db
    ? await corrigirMusicaNosCharts(db, { antigos: [], novo: c.tituloCerto, artistas: c.artistas })
    : 0;
  const letra = db ? await letraDoBackup(db, c.codigo, c.tituloCerto) : "";
  // Letra e título numa gravação só (E:H): a letra repetida é a prova do caso, não pode sumir sozinha.
  if (
    !(await googleSheetsService.principal.updateValues("Musicas", `E${n}:H${n}`, [
      [letra || linha[4] || "", linha[5] ?? "", linha[6] ?? "", c.tituloCerto],
    ]))
  )
    throw new Error("Musicas não aceitou a gravação.");
  if (db) {
    const stmts = statementsRenomearMusicaD1(db, {
      idTopico: linha[1]?.trim() || null,
      codigoUnico: c.codigo,
      antigos: [c.tituloMusicas],
      novo: c.tituloCerto,
    });
    if (stmts.length) await db.batch(stmts);
  }
  const { mirrorMusicaRowParaD1 } = await import("./gestaoController");
  await mirrorMusicaRowParaD1(n);
  const { propagarTituloParaTracklists } = await import("./editController");
  await propagarTituloParaTracklists([c.tituloMusicas], c.tituloCerto, albunsDaFaixa(linha), false);
  return `${letra ? "letra original devolvida" : "SEM cópia da letra original: a letra atual é da outra música e precisa ser trocada à mão"}; ${semanas} linha(s) de chart com os artistas corrigidos`;
}

export async function repararMusicasTrocadas(casos: MusicaTrocada[]): Promise<Reparo[]> {
  const db = getCatalogoDb() ?? null;
  const feitos: Reparo[] = [];
  for (const c of casos) {
    if (c.onde === "indefinido" || !c.tituloCerto) continue;
    const de = c.onde === "charts" ? c.tituloCharts : c.tituloMusicas;
    try {
      const detalhe =
        c.onde === "charts" ? await repararCharts(c, db) : await repararMusicas(c, db);
      feitos.push({ codigo: c.codigo, de, para: c.tituloCerto, ok: true, detalhe });
    } catch (err) {
      feitos.push({
        codigo: c.codigo,
        de,
        para: c.tituloCerto,
        ok: false,
        detalhe: err instanceof Error ? err.message : String(err),
      });
    }
  }
  if (feitos.length) {
    const { limparCacheCharts } = await import("./chartsController");
    limparCacheCharts();
    const falhou = feitos.some((f) => !f.ok);
    await registrarLogSistema({
      categoria: falhou ? "Erro do app" : "Ação concluída",
      oQueAconteceu: `Conserto de música gravada por cima de outra: ${feitos.map((f) => `${f.codigo} "${f.de}" → "${f.para}" (${f.ok ? f.detalhe : `FALHOU: ${f.detalhe}`})`).join("; ")}.`,
      onde: ONDE,
      ...(falhou
        ? { comoResolver: "O que falhou é tentado de novo sozinho na próxima conferência diária." }
        : {}),
    }).catch(() => {});
  }
  return feitos;
}

export async function alertarMusicasTrocadas(casos: MusicaTrocada[]): Promise<void> {
  if (!casos.length) return;
  await registrarLogSistema({
    categoria: "Erro do app",
    oQueAconteceu: `${casos.length} música(s) com o nome diferente entre Musicas e EDIÇÃO CHARTS: ${casos
      .slice(0, 10)
      .map(
        (c) =>
          `${c.codigo} — Musicas linha ${c.linhaMusicas}: "${c.tituloMusicas}"; EDIÇÃO CHARTS linha ${c.linhaCharts}: "${c.tituloCharts}"${c.tituloCerto ? ` (certo: "${c.tituloCerto}")` : ""}`,
      )
      .join(" | ")}.`,
    onde: ONDE,
    causaProvavel:
      "A edição de uma música foi gravada na linha de outra, ou uma troca de título só chegou em um dos dois lugares.",
    comoResolver:
      "Os casos com o título certo indicado são consertados sozinhos na conferência diária. Nos outros, confira de quem é a música e corrija pelo app, em Editar Lançamentos.",
  }).catch(() => {});
}

export async function adminConferirMusicasTrocadasController(request: Request): Promise<Response> {
  const json = (corpo: unknown, status = 200) =>
    new Response(JSON.stringify(corpo), {
      status,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  try {
    const params = new URL(request.url).searchParams;
    const reparar = params.get("reparar") === "1";
    if (reparar && !(await requestProvesAdmin(request)))
      return json({ success: false, error: "Só a administração pode consertar as músicas." }, 403);
    const casos = await conferirMusicasTrocadas();
    if (params.get("alertar") === "1") await alertarMusicasTrocadas(casos);
    const reparos = reparar ? await repararMusicasTrocadas(casos) : [];
    return json({
      success: true,
      data: {
        total: casos.length,
        reparaveis: casos.filter((c) => c.tituloCerto).length,
        casos,
        reparos,
      },
    });
  } catch (error) {
    console.error(`[${ONDE}] Erro:`, error);
    return json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Erro ao conferir as músicas.",
      },
      500,
    );
  }
}
