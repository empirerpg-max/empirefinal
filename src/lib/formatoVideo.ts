// Que arquivo de vídeo o app aceita. O player do app é o <video> do navegador: ele não toca AVI, WMV,
// MKV etc., e nada avisava — um clipe em AVI era publicado e nunca tocava (caso "Obsession", 12/2026).
// Regra única das duas versões da tela, do editor e do servidor (videoUploadSessaoController.ts).

export const TEXTO_FORMATOS_VIDEO = "MP4, WebM ou MOV";
const EXTENSOES_OK = ["mp4", "m4v", "webm", "mov"];
const EXTENSOES_RUINS = ["avi", "wmv", "asf", "mkv", "flv", "f4v", "mpg", "mpeg", "mpe", "vob", "divx", "rm", "rmvb", "ogv", "3gp", "3g2", "ts", "mts", "m2ts"];
const TIPOS_OK = ["video/mp4", "video/webm", "video/quicktime", "video/x-m4v"];

const mensagem = (formato: string) =>
  `Vídeo em ${formato} não toca no app. Converta para MP4 e envie de novo (aceitos: ${TEXTO_FORMATOS_VIDEO}).`;

/** Erro para mostrar à pessoa, ou `null` se o formato serve. Olha o nome e o tipo do arquivo. */
export function erroFormatoVideo(arquivo: { name?: string; type?: string }): string | null {
  const ext = /\.([a-z0-9]{2,5})$/i.exec((arquivo.name ?? "").trim())?.[1].toLowerCase() ?? "";
  const tipo = (arquivo.type ?? "").split(";")[0].trim().toLowerCase();
  if (EXTENSOES_RUINS.includes(ext)) return mensagem(ext.toUpperCase());
  if (tipo.startsWith("video/") && !TIPOS_OK.includes(tipo)) return mensagem(tipo.replace(/^video\/(x-)?/, "").toUpperCase());
  // Sem tipo (o navegador não reconheceu o arquivo): só passa com extensão conhecida.
  if (!tipo && !EXTENSOES_OK.includes(ext)) return `Não reconheci esse arquivo de vídeo. Envie em ${TEXTO_FORMATOS_VIDEO}.`;
  return null;
}

/** AVI/WMV/FLV só renomeado para ".mp4" continua sem tocar: os primeiros bytes contam a verdade. */
export function erroConteudoVideo(inicio: Uint8Array): string | null {
  const texto = String.fromCharCode(...inicio.slice(0, 12));
  if (texto.startsWith("RIFF") && texto.slice(8, 11) === "AVI") return mensagem("AVI");
  if (texto.startsWith("FLV")) return mensagem("FLV");
  if (inicio[0] === 0x30 && inicio[1] === 0x26 && inicio[2] === 0xb2 && inicio[3] === 0x75) return mensagem("WMV");
  return null;
}

/** Conferência completa no navegador (nome, tipo e começo do conteúdo). */
export async function conferirArquivoVideo(arquivo: File): Promise<string | null> {
  const erro = erroFormatoVideo(arquivo);
  if (erro) return erro;
  try {
    return erroConteudoVideo(new Uint8Array(await arquivo.slice(0, 12).arrayBuffer()));
  } catch {
    return null; // não deu para ler agora: o próprio envio acusa se o arquivo sumiu
  }
}
