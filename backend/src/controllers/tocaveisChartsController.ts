// POST /api/empire-play/tocaveis  { titulos: string[] }  → 200 { faixas: [...] }
// Liga títulos de linhas de chart ao catálogo tocável (mesmo cruzamento das
// playlists). Dado público do Catálogo: sem sessão. Só leitura; o catálogo vem
// do cache de 15 min de carregarCatalogoTocavel.
import { carregarCatalogoTocavel, ligarTitulos } from "../services/playlistsEmpirePlay";

const MAX_TITULOS = 200;
const MAX_CHARS = 300;
const HEADERS = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };

const erro = (status: number, mensagem: string): Response =>
  new Response(JSON.stringify({ success: false, error: mensagem }), { status, headers: HEADERS });

export async function postTocaveisChartsController(request: Request): Promise<Response> {
  if (request.method !== "POST") return erro(405, "Use POST para /api/empire-play/tocaveis.");
  let corpo: any;
  try {
    corpo = await request.json();
  } catch {
    return erro(400, "Corpo inválido.");
  }
  const bruto = corpo?.titulos;
  if (!Array.isArray(bruto) || bruto.length > MAX_TITULOS || bruto.some((t: unknown) => typeof t !== "string")) {
    return erro(400, `Envie até ${MAX_TITULOS} títulos em "titulos".`);
  }
  const titulos = (bruto as string[]).map((t) => t.slice(0, MAX_CHARS));
  let cat;
  try {
    cat = await carregarCatalogoTocavel();
  } catch (e) {
    console.error("[tocaveisCharts] catálogo indisponível:", e);
    return erro(503, "Catálogo indisponível.");
  }
  return new Response(JSON.stringify({ faixas: ligarTitulos(cat, titulos) }), { status: 200, headers: HEADERS });
}
