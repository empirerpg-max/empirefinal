// Quem leu as linhas do D1 hoje — o olho que faltava.
//
// A sentinela (`services/sentinelaD1.ts`) grava em `d1_leitura_pesada` desde
// 22/12/2026, e até 30/12 NADA no app lia essa tabela: quando o teto diário de
// 5.000.000 de linhas estourou pela terceira vez, a única forma de alcançar a
// prova era consultar o D1 na mão — que gasta mais leitura justamente quando a
// leitura acabou. Esta rota devolve o mesmo que a pessoa procuraria: as rotas
// que mais leram no dia, as consultas por trás delas e onde o dia está em
// relação ao teto.
//
// Custo: UMA consulta numa tabela que tem poucas dezenas de linhas por dia
// (uma por rota, mais as consultas pesadas), filtrada pela primeira parte da
// chave primária (`dia`). É barata de propósito: uma ferramenta de diagnóstico
// que custasse caro não poderia ser usada no dia em que é necessária.
import { getCatalogoDb } from "../services/catalogoDbService";
import { requestProvesAdmin } from "../services/sessionService";
import { CONTA_DO_DIA, TOTAL_DO_PEDIDO } from "../services/sentinelaD1";

/** Teto diário de linhas lidas do plano gratuito do D1. */
export const TETO_DIARIO_LINHAS = 5_000_000;

interface LinhaRegistro {
  dia: string;
  rota: string;
  consulta: string;
  vezes: number;
  linhas: number;
  maior: number;
  ultima_ms: number;
}

const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });

export async function adminD1LeituraController(request: Request): Promise<Response> {
  if (!(await requestProvesAdmin(request))) {
    return json({ success: false, erro: "Só admin." }, 403);
  }
  const db = getCatalogoDb();
  if (!db) return json({ success: false, erro: "D1 indisponível neste ambiente." }, 503);

  const url = new URL(request.url);
  const dia = (url.searchParams.get("dia") || new Date().toISOString().slice(0, 10)).slice(0, 10);

  let registros: LinhaRegistro[] = [];
  try {
    const r = await db
      .prepare(
        `SELECT dia, rota, consulta, vezes, linhas, maior, ultima_ms
           FROM d1_leitura_pesada WHERE dia = ? ORDER BY linhas DESC`,
      )
      .bind(dia)
      .all<LinhaRegistro>();
    registros = r?.results || [];
  } catch (err) {
    // Tabela ainda não existe (nenhum registro desde o deploy) não é erro.
    const msg = err instanceof Error ? err.message : String(err);
    if (!/no such table/i.test(msg)) {
      return json({ success: false, erro: `Falha ao ler o registro: ${msg}` }, 500);
    }
  }

  // A conta por rota: a linha "(conta do dia)" soma TODO pedido daquela rota, e
  // "(total do pedido)" soma só os pedidos que passaram do limiar da sentinela.
  // Uma rota pode ter as duas; o que vale para o total do dia é a conta.
  const porRota = new Map<string, { rota: string; linhas: number; pedidos: number; consultas: LinhaRegistro[] }>();
  for (const l of registros) {
    const atual = porRota.get(l.rota) ?? { rota: l.rota, linhas: 0, pedidos: 0, consultas: [] };
    if (l.consulta === CONTA_DO_DIA) {
      atual.linhas += l.linhas;
      atual.pedidos += l.vezes;
    } else if (l.consulta !== TOTAL_DO_PEDIDO) {
      atual.consultas.push(l);
    }
    porRota.set(l.rota, atual);
  }

  const rotas = [...porRota.values()]
    .map((r) => ({
      rota: r.rota,
      linhas: r.linhas,
      pedidos: r.pedidos,
      porPedido: r.pedidos ? Math.round(r.linhas / r.pedidos) : 0,
      consultas: r.consultas
        .sort((a, b) => b.linhas - a.linhas)
        .slice(0, 5)
        .map((c) => ({ consulta: c.consulta, vezes: c.vezes, linhas: c.linhas, maior: c.maior })),
    }))
    .sort((a, b) => b.linhas - a.linhas);

  const totalLinhas = rotas.reduce((s, r) => s + r.linhas, 0);

  return json({
    success: true,
    dia,
    totalLinhas,
    tetoDiario: TETO_DIARIO_LINHAS,
    percentualDoTeto: Math.round((totalLinhas / TETO_DIARIO_LINHAS) * 100),
    rotas,
  });
}
