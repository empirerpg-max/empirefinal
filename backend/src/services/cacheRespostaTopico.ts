// Resposta PRONTA do tópico guardada no cache da borda (Cache API do Worker).
//
// POR QUE EXISTE (09/12, pergunta do dono: "a leitura de dados em D1 é mais lenta que a leitura de json?"): o SQL do
// D1 leva ~1 ms, mas o banco mora numa região só (o nosso responde dos EUA) — cada consulta é uma ida e volta até lá,
// ~100-200 ms, e a rota do tópico faz várias. Uma resposta já pronta guardada na borda é servida do datacenter mais
// perto do jogador, em milissegundos, sem D1 e sem planilha. Ou seja: o primeiro jogador que abre um tópico paga a
// montagem; os outros, dentro da janela, não pagam nada.
//
// Janela curta de propósito (20 s): comentário novo de OUTRO jogador aparece em no máximo esse tempo, e quem comenta
// vê o próprio comentário na hora (o app já mostra antes da resposta do servidor, e quem grava esquece o tópico aqui).
// Nada aqui depende de quem está pedindo: a resposta do tópico é igual pra todo mundo.
const JANELA_S = 20;

/**
 * Marca que só o caminho rápido (D1) põe na resposta: "esta resposta está inteira".
 *
 * POR QUE (dono, 10/12: "teve um momento que a música TIED TO THE DEVIL retornou como sem áudio e atualizei e
 * retornou com"): a borda guardava QUALQUER resposta 200, inclusive uma montada pelo caminho degradado (planilha
 * lenta, D1 com soluço), que sai sem áudio e sem letra. Aquela resposta ruim ficava servida a todo mundo naquele
 * datacenter pela janela inteira — por isso parecia aleatório e por isso atualizar "consertava". Resposta
 * degradada agora não entra: ela vai pra quem pediu e morre ali.
 */
export const CABECALHO_PRONTA = "x-topico-pronto";

/** Resposta do caminho rápido, marcada como inteira (a marca é tirada antes de ir pro jogador). */
export function respostaDeTopicoPronta(corpo: unknown): Response {
  return new Response(JSON.stringify(corpo), {
    status: 200,
    headers: { "Content-Type": "application/json; charset=utf-8", [CABECALHO_PRONTA]: "1" },
  });
}

interface CacheLike {
  match(req: Request): Promise<Response | undefined>;
  put(req: Request, res: Response): Promise<void>;
  delete(req: Request): Promise<boolean>;
}

/** `caches.default` só existe no Worker; em teste e no bun não existe, e aí nada é guardado. */
function borda(): CacheLike | null {
  const c = (globalThis as { caches?: { default?: CacheLike } }).caches?.default;
  return c ?? null;
}

/** Chave própria (não é a URL do jogador): tipo + tópico, que é tudo que muda a resposta. */
export function chaveDoTopico(tipo: string, topicId: string): Request {
  return new Request(`https://cache.interno/forum-topico/${encodeURIComponent(tipo)}/${encodeURIComponent(topicId)}`);
}

export async function respostaGuardadaDoTopico(tipo: string, topicId: string): Promise<Response | null> {
  const c = borda();
  if (!c || !topicId) return null;
  try {
    const achou = await c.match(chaveDoTopico(tipo, topicId));
    if (!achou) return null;
    // `x-cache: borda` é só pra conferência (roteiros e medição); o corpo é idêntico ao da montagem.
    const r = new Response(achou.body, achou);
    r.headers.set("x-cache", "borda");
    r.headers.set("Cache-Control", "no-store");
    return r;
  } catch {
    return null;
  }
}

/**
 * Guarda a resposta e devolve a cópia que vai pro jogador. O navegador recebe `no-store` (senão o jogador ficaria
 * preso na própria cópia dele e não veria comentário novo); quem guarda a janela é a borda.
 */
export async function guardarRespostaDoTopico(tipo: string, topicId: string, resposta: Response): Promise<Response> {
  const c = borda();
  const paraOJogador = new Response(resposta.clone().body, resposta);
  paraOJogador.headers.set("Cache-Control", "no-store");
  const pronta = resposta.headers.get(CABECALHO_PRONTA) === "1";
  paraOJogador.headers.delete(CABECALHO_PRONTA);
  // Só o que está inteiro fica guardado. Guardar uma resposta degradada é repetir o defeito pra todo mundo.
  if (!c || !topicId || resposta.status !== 200 || !pronta) return paraOJogador;
  try {
    const paraABorda = new Response(resposta.clone().body, resposta);
    paraABorda.headers.set("Cache-Control", `public, max-age=${JANELA_S}`);
    paraABorda.headers.delete(CABECALHO_PRONTA);
    await c.put(chaveDoTopico(tipo, topicId), paraABorda);
  } catch {
    // borda indisponível: a resposta vai do mesmo jeito
  }
  return paraOJogador;
}

/** Depois de gravar comentário/reação/edição nesse tópico: a próxima abertura monta de novo. */
export async function esquecerRespostaDoTopico(topicId: string): Promise<void> {
  const c = borda();
  if (!c || !topicId) return;
  for (const tipo of ["musicas", "videos", "albuns"]) {
    await c.delete(chaveDoTopico(tipo, topicId)).catch(() => false);
  }
}
