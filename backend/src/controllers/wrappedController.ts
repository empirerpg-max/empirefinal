// Wrapped Empire: leitura pública da edição liberada e as duas ações de admin
// (apurar e liberar).
//
// A separação importa: apurar é caro e grava milhares de linhas; liberar é só
// uma troca de estado. O dono confere o resultado apurado antes de soltar —
// por isso apurar nunca libera sozinho, e reapurar nunca desfaz uma liberação.
import { getCatalogoDb } from "../services/catalogoDbService";
import { requestProvesAdmin, extractBearerToken, verifySessionToken } from "../services/sessionService";
import { googleSheetsService } from "../services/googleSheetsService";
import { capaDe, carregarCatalogo, carregarFotos, garantirSchemaCharts } from "../services/chartsD1/repo";
import { normalizarTitulo } from "../services/chartsD1/artistas";
import { fixImg } from "../services/chartsD1/formato";
import {
  apurarTudo,
  carregarCadastro,
  carregarLinhasDoAno,
  lerAnoDoArtista,
  lerArtistasDoAno,
  lerCategoria,
  lerEdicao,
  lerPodios,
  liberarEdicao,
  linhasDeAlbuns,
  gravarEdicao,
} from "../services/wrapped/edicao";
import { buscadorDeFotos, comCapas } from "../services/wrapped/fotos";
import { carregarAnteriores, veteranos } from "../services/wrapped/historia";
import { anosDosArtistas, chaveDoArtista, podeVerArtista } from "../services/wrapped/individual";
import { CATEGORIAS, recortesDe, rotuloDoRecorte } from "../services/wrapped/categorias";
import { FAIXAS, IMPULSO, TETO_DO_ANO } from "../services/wrapped/criterio";
import { BANIDOS, GRAFIAS, TOPO_ARTISTA, TOPO_OBRA } from "../services/wrapped/apuracao";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

/** O ano pedido, ou o ano corrente. Só 4 dígitos plausíveis. */
function anoDaUrl(url: URL): number {
  const bruto = Number(url.searchParams.get("ano"));
  if (Number.isInteger(bruto) && bruto >= 2020 && bruto <= 2100) return bruto;
  return new Date().getUTCFullYear();
}

/** O critério fica gravado junto do resultado: daqui a um ano ninguém lembra. */
function criterioAtual(): unknown {
  return {
    faixas: FAIXAS,
    impulso: IMPULSO,
    tetoDoAno: TETO_DO_ANO,
    topoObra: TOPO_OBRA,
    topoArtista: TOPO_ARTISTA,
    banidos: [...BANIDOS],
    grafias: Object.fromEntries(GRAFIAS),
    categorias: CATEGORIAS.map((c) => ({ id: c.id, rotulo: c.rotulo, explica: c.explica })),
  };
}

/** Quem está pedindo, para o registro de quem liberou. */
async function quemPede(request: Request): Promise<string> {
  const payload = await verifySessionToken(extractBearerToken(request)).catch(() => null);
  return payload?.id?.trim() || "desconhecido";
}

/**
 * GET /api/wrapped?ano=2026
 * Estado da edição e os três primeiros de cada categoria. Enquanto não
 * liberada, só admin vê o resultado — o estado em si é público, para a tela
 * poder dizer "em breve" sem inventar.
 */
/**
 * O `detalhe` guardado, como objeto.
 *
 * Linha com JSON quebrado não pode derrubar a edição inteira — uma nota
 * ilegível vale menos que as outras vinte categorias. Devolve null e segue.
 */
export function lerDetalhe(bruto: string | null | undefined): { nota?: string } | null {
  if (!bruto) return null;
  try {
    const v = JSON.parse(bruto) as unknown;
    return v && typeof v === "object" ? (v as { nota?: string }) : null;
  } catch {
    return null;
  }
}

export async function wrappedController(request: Request): Promise<Response> {
  const db = getCatalogoDb();
  if (!db) return json({ success: false, error: "Catálogo indisponível." }, 503);
  const url = new URL(request.url);
  const ano = anoDaUrl(url);
  try {
    await garantirSchemaCharts(db);
    const edicao = await lerEdicao(db, ano);
    const ehAdmin = await requestProvesAdmin(request);
    const liberada = edicao?.estado === "liberado";
    if (!edicao || (!liberada && !ehAdmin)) {
      return json({
        success: true,
        ano,
        estado: edicao ? "em-breve" : "inexistente",
        liberada: false,
        categorias: [],
      });
    }
    const [podios, fotos] = await Promise.all([lerPodios(db, ano), carregarFotos(db)]);
    const fotoDe = buscadorDeFotos(fotos);
    const porCategoria = CATEGORIAS.map((c) => ({
      id: c.id,
      rotulo: c.rotulo,
      explica: c.explica,
      tipo: c.tipo,
      // A tela formata pela medida: posição e presença são números pequenos e
      // inteiros; volume é abreviado em milhões e bilhões.
      medida: c.medida,
      recortes: recortesDe(c).map((r) => ({ recorte: r, rotulo: rotuloDoRecorte(r) })),
      podio: podios
        .filter((p) => p.categoria === c.id)
        .map((p) => ({ pos: p.pos, rotulo: p.rotulo, valor: p.valor, detalhe: lerDetalhe(p.detalhe), foto: fotoDe(p.rotulo) })),
    }));
    return json({
      success: true,
      ano,
      estado: edicao.estado,
      liberada,
      // Admin vendo antes da liberação precisa saber que ainda não está no ar.
      previa: !liberada,
      apuradoEm: edicao.apurado_em,
      categorias: porCategoria,
    });
  } catch (erro) {
    return json({ success: false, error: `Falha ao ler o Wrapped: ${String(erro)}` }, 500);
  }
}

/** GET /api/wrapped/categoria?ano=&id=&recorte=&limite= */
export async function wrappedCategoriaController(request: Request): Promise<Response> {
  const db = getCatalogoDb();
  if (!db) return json({ success: false, error: "Catálogo indisponível." }, 503);
  const url = new URL(request.url);
  const ano = anoDaUrl(url);
  const id = (url.searchParams.get("id") ?? "").trim();
  const recorte = (url.searchParams.get("recorte") ?? "geral").trim();
  const cat = CATEGORIAS.find((c) => c.id === id);
  if (!cat) return json({ success: false, error: "Categoria desconhecida." }, 404);
  if (!recortesDe(cat).includes(recorte)) {
    return json({ success: false, error: "Esta categoria não tem esse recorte." }, 400);
  }
  try {
    await garantirSchemaCharts(db);
    const edicao = await lerEdicao(db, ano);
    if (edicao?.estado !== "liberado" && !(await requestProvesAdmin(request))) {
      return json({ success: false, error: "Esta edição ainda não foi liberada." }, 403);
    }
    const limite = Number(url.searchParams.get("limite")) || cat.topo;
    const [itens, fotos] = await Promise.all([
      lerCategoria(db, ano, id, recorte, limite),
      carregarFotos(db),
    ]);
    const fotoDe = buscadorDeFotos(fotos);
    return json({
      success: true,
      ano,
      categoria: { id: cat.id, rotulo: cat.rotulo, explica: cat.explica, tipo: cat.tipo, medida: cat.medida },
      recorte: { recorte, rotulo: rotuloDoRecorte(recorte) },
      itens: itens.map((i) => ({
        pos: i.pos,
        chave: i.chave,
        rotulo: i.rotulo,
        valor: i.valor,
        detalhe: lerDetalhe(i.detalhe),
        foto: fotoDe(i.rotulo),
      })),
    });
  } catch (erro) {
    return json({ success: false, error: `Falha ao ler a categoria: ${String(erro)}` }, 500);
  }
}

/** Os artistas do jogador que está pedindo. */
async function meusArtistas(request: Request): Promise<string[]> {
  const id = await quemPede(request);
  if (id === "desconhecido") return [];
  const { getArtistNamesForOwner } = await import("./artistasController");
  return getArtistNamesForOwner(id);
}

/**
 * GET /api/wrapped/artistas?ano=
 * Quem o jogador pode ver: os artistas dele que entraram em algum chart. A
 * administração recebe também a lista inteira, para conferir antes de liberar.
 */
export async function wrappedArtistasController(request: Request): Promise<Response> {
  const db = getCatalogoDb();
  if (!db) return json({ success: false, error: "Catálogo indisponível." }, 503);
  const ano = anoDaUrl(new URL(request.url));
  try {
    await garantirSchemaCharts(db);
    const [edicao, admin] = await Promise.all([lerEdicao(db, ano), requestProvesAdmin(request)]);
    if (edicao?.estado !== "liberado" && !admin) return json({ success: true, ano, meus: [], todos: [] });
    const [comAno, nomes, fotos] = await Promise.all([
      lerArtistasDoAno(db, ano),
      meusArtistas(request),
      carregarFotos(db),
    ]);
    const fotoDe = buscadorDeFotos(fotos);
    const chaves = new Set(nomes.map(chaveDoArtista));
    const todos = comAno.map((a) => ({ ...a, foto: fotoDe(a.rotulo) }));
    return json({
      success: true,
      ano,
      meus: todos.filter((a) => chaves.has(a.chave)),
      todos: admin ? todos : [],
    });
  } catch (erro) {
    return json({ success: false, error: `Falha ao ler os artistas: ${String(erro)}` }, 500);
  }
}

/** GET /api/wrapped/artista?ano=&chave= : o ano de um artista. */
export async function wrappedArtistaController(request: Request): Promise<Response> {
  const db = getCatalogoDb();
  if (!db) return json({ success: false, error: "Catálogo indisponível." }, 503);
  const url = new URL(request.url);
  const ano = anoDaUrl(url);
  const chave = (url.searchParams.get("chave") ?? "").trim();
  try {
    await garantirSchemaCharts(db);
    const [edicao, admin] = await Promise.all([lerEdicao(db, ano), requestProvesAdmin(request)]);
    const liberada = edicao?.estado === "liberado";
    const meus = admin || liberada ? await meusArtistas(request) : [];
    if (!podeVerArtista({ admin, liberada, meus, chave })) {
      return json({ success: false, error: "Este Wrapped não está disponível para você." }, 403);
    }
    const [dados, fotos] = await Promise.all([lerAnoDoArtista(db, ano, chave), carregarFotos(db)]);
    if (!dados) return json({ success: false, error: "Este artista não entrou nos charts do ano." }, 404);
    const fotoDe = buscadorDeFotos(fotos);
    // A administração vê todos, mas só quem é dono posta o ano do artista.
    const perfil = meus.find((m) => chaveDoArtista(m) === chave);
    return json({ success: true, ano, dono: !!perfil, perfil, artista: { ...comCapas(dados, fotoDe), foto: fotoDe(dados.rotulo) } });
  } catch (erro) {
    return json({ success: false, error: `Falha ao ler o artista: ${String(erro)}` }, 500);
  }
}

/**
 * POST /api/wrapped/admin/apurar  { ano }
 * Lê o ano inteiro, apura todas as categorias e grava. Deixa em `pronto`:
 * quem libera é o dono, pela outra rota.
 */
export async function wrappedApurarController(request: Request): Promise<Response> {
  if (!(await requestProvesAdmin(request))) {
    return json({ success: false, error: "Só a administração pode apurar." }, 403);
  }
  const db = getCatalogoDb();
  if (!db) return json({ success: false, error: "Catálogo indisponível." }, 503);
  const corpo = (await request.json().catch(() => ({}))) as { ano?: number };
  const ano =
    Number.isInteger(corpo.ano) && corpo.ano! >= 2020 && corpo.ano! <= 2100
      ? corpo.ano!
      : new Date().getUTCFullYear();
  try {
    await garantirSchemaCharts(db);
    const [doD1, anteriores, cadastro, catalogo, albunsCrus] = await Promise.all([
      carregarLinhasDoAno(db, ano),
      carregarAnteriores(db, ano),
      carregarCadastro(db),
      carregarCatalogo(db),
      // O Billboard 200 não está no D1: vive na planilha de álbuns.
      googleSheetsService.chartsAlbums.readValues("DADOS ÁLBUNS", "A:K"),
    ]);
    const albuns = linhasDeAlbuns(albunsCrus.slice(1), ano);
    const linhas = [...doD1, ...albuns];
    // Falta de um dos dois lados não é edição menor, é edição errada: não grava.
    if (doD1.length === 0 || albuns.length === 0) {
      const falta = doD1.length === 0 ? "dos charts de música" : "do Billboard 200";
      return json({ success: false, error: `Nenhuma linha ${falta} em ${ano}. Nada foi gravado.` }, 409);
    }
    const resultado = apurarTudo(linhas, cadastro.cadastrados, cadastro.info, veteranos(anteriores, cadastro.cadastrados));
    // A capa do álbum mora na coluna K da aba dele; a da música, no catálogo.
    const capaDoAlbum = new Map(
      albunsCrus.slice(1).map((r) => [normalizarTitulo(String(r[3] ?? "")), fixImg(r[10])] as const).filter(([, c]) => c),
    );
    const semFoto = new Map<string, string>();
    const artistas = anosDosArtistas(
      linhas,
      resultado,
      cadastro.cadastrados,
      (tipo, titulo) => (tipo === "album" && capaDoAlbum.get(normalizarTitulo(titulo))) || capaDe(titulo, "", catalogo, semFoto),
      anteriores,
    );
    const { gravadas } = await gravarEdicao(db, ano, resultado, criterioAtual(), artistas);
    const vazias = CATEGORIAS.flatMap((c) =>
      recortesDe(c)
        .filter((r) => !resultado.some((x) => x.categoria === c.id && x.recorte === r))
        .map((r) => `${c.id}/${r}`),
    );
    return json({
      success: true,
      ano,
      estado: "pronto",
      lidas: { d1: doD1.length, albuns: albuns.length },
      artistasCadastrados: cadastro.cadastrados.size,
      gravadas,
      artistas: artistas.length,
      // Recorte vazio quase sempre é pendência de cadastro, não falta de dado.
      recortesVazios: vazias,
    });
  } catch (erro) {
    return json({ success: false, error: `Falha ao apurar: ${String(erro)}` }, 500);
  }
}

/** POST /api/wrapped/admin/liberar  { ano, liberar } */
export async function wrappedLiberarController(request: Request): Promise<Response> {
  if (!(await requestProvesAdmin(request))) {
    return json({ success: false, error: "Só a administração pode liberar." }, 403);
  }
  const db = getCatalogoDb();
  if (!db) return json({ success: false, error: "Catálogo indisponível." }, 503);
  const corpo = (await request.json().catch(() => ({}))) as { ano?: number; liberar?: boolean };
  const ano = Number.isInteger(corpo.ano) ? corpo.ano! : new Date().getUTCFullYear();
  const liberar = corpo.liberar !== false;
  try {
    await garantirSchemaCharts(db);
    const edicao = await lerEdicao(db, ano);
    if (!edicao) return json({ success: false, error: `${ano} ainda não foi apurado.` }, 409);
    await liberarEdicao(db, ano, await quemPede(request), liberar);
    return json({ success: true, ano, estado: liberar ? "liberado" : "pronto" });
  } catch (erro) {
    return json({ success: false, error: `Falha ao liberar: ${String(erro)}` }, 500);
  }
}
