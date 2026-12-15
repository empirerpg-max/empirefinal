// Envio de arquivo com PORCENTAGEM REAL, por XMLHttpRequest. O `fetch` não avisa quanto já
// subiu, então quem usava `fetch` só conseguia mostrar um "Enviando..." parado; aqui o
// `xhr.upload.onprogress` dá o número de verdade. Mesmo padrão de `src/lib/uploadVideoDireto.ts`,
// que já fazia isso para o vídeo direto no Drive.
//
// O que a porcentagem mede: os bytes que SAÍRAM deste aparelho. Chegar a 100% não quer dizer que
// o arquivo já está no Drive — o Worker ainda grava lá e só então responde. Por isso, ao fechar
// 100%, quem mostra passa a dizer "Gravando..." em vez de deixar a barra parada mentindo.

/** Andamento de um envio: 0–100 enquanto sobe; `gravando` quando tudo saiu e o servidor ainda trabalha. */
export type Andamento = { pct: number; gravando: boolean };

export type AoAndar = (a: Andamento) => void;

/** Lê o JSON da resposta; devolve `null` quando não for JSON. */
export function lerCorpo(texto: string): any {
  try {
    return JSON.parse(texto);
  } catch {
    return null;
  }
}

/**
 * O link do arquivo dentro da resposta de `/api/gestao/upload`, nas duas formas que a rota já
 * devolveu. `null` quando a resposta não traz link (erro, HTML de proxy, corpo vazio).
 */
export function linkDoUpload(corpo: any): string | null {
  const url = corpo?.data?.fileUrl;
  return typeof url === "string" && url ? url : null;
}

/**
 * Envio com progresso real (POST, ou o método pedido). Resolve com o corpo da resposta (texto e
 * status), rejeita só quando a conexão falha — status de erro volta normalmente, para quem chama
 * decidir (é o que o caminho FormData -> Base64 do editor precisa para tentar o segundo jeito).
 */
export function postarComProgresso(
  url: string,
  corpo: FormData | string,
  opcoes: { cabecalhos?: Record<string, string>; aoAndar?: AoAndar; metodo?: "POST" | "PUT" } = {},
): Promise<{ status: number; texto: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(opcoes.metodo ?? "POST", url);
    for (const [k, v] of Object.entries(opcoes.cabecalhos ?? {})) xhr.setRequestHeader(k, v);
    const andar = opcoes.aoAndar;
    if (andar) {
      andar({ pct: 0, gravando: false });
      xhr.upload.onprogress = (e: ProgressEvent) => {
        if (!e.lengthComputable || !e.total) return;
        const pct = Math.min(100, Math.round((e.loaded / e.total) * 100));
        // 100% aqui é "saiu tudo daqui", não "está no Drive": a partir daí quem mostra diz "Gravando".
        andar({ pct, gravando: pct >= 100 });
      };
      xhr.upload.onload = () => andar({ pct: 100, gravando: true });
    }
    xhr.onload = () => resolve({ status: xhr.status, texto: xhr.responseText });
    xhr.onerror = () => reject(new Error("A conexão caiu durante o envio."));
    xhr.onabort = () => reject(new Error("O envio foi cancelado."));
    xhr.send(corpo);
  });
}

/**
 * Reparte um andamento de 0–100 numa fatia de uma fila de `total` arquivos, para N envios
 * seguidos virarem UMA barra que só anda para a frente (encarte com várias imagens).
 */
export function fatia(indice: number, total: number, a: Andamento): Andamento {
  const n = Math.max(1, total);
  const i = Math.min(Math.max(0, indice), n - 1);
  return { pct: Math.round(((i + a.pct / 100) / n) * 100), gravando: a.gravando && i === n - 1 };
}

/**
 * Manda um arquivo para `POST /api/gestao/upload` por FormData, com progresso, e devolve o link
 * no Drive. `null` quando a rota não devolveu link — o motivo fica em `erro`, para quem chama
 * mostrar do jeito da sua tela (um toast, um aviso na folha).
 *
 * É o mesmo corpo que o editor de lançamento e as telas do Social já mandavam; o que muda entre
 * elas é só a pasta (`folderType`: musicaAudio, album, socialAvatars, socialNews).
 */
export async function enviarParaDrive(
  file: File,
  folderType: string,
  opcoes: { nome?: string; aoAndar?: AoAndar } = {},
): Promise<{ url: string | null; erro: string | null }> {
  const form = new FormData();
  form.append("file", file);
  form.append("fileName", opcoes.nome || file.name);
  form.append("folderType", folderType);
  try {
    const r = await postarComProgresso("/api/gestao/upload", form, { aoAndar: opcoes.aoAndar });
    const corpo = lerCorpo(r.texto);
    const url = r.status >= 200 && r.status < 300 && corpo?.success ? linkDoUpload(corpo) : null;
    return { url, erro: url ? null : corpo?.error || null };
  } catch (e) {
    return { url: null, erro: e instanceof Error ? e.message : null };
  }
}
