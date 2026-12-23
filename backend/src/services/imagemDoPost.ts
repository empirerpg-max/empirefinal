// Imagem do post para a IA dos comentários de NPC (caso TMZ, 23/12: a notícia estava na arte e a legenda não
// dizia nada). Pega a miniatura do Drive (uns 100–200 KB, também para vídeo, que vira um quadro), nunca o
// arquivo inteiro: base64 de foto de celular estouraria a CPU do Worker. Qualquer falha devolve null e o
// comentário sai só pela legenda, como antes. Nunca lança.
import { getDriveOAuthAccessToken } from "../google/service-account";

export type ImagemIa = { mime: string; dados: string };

const LADO_PX = 768;
const MAX_BYTES = 1_500_000;
const PRAZO_MS = 10_000;

/** Id do arquivo num link do Drive (`/file/d/<id>/`, `?id=<id>`); fora do Drive, null. */
export function idDoDrive(url: string): string | null {
  if (!/^https?:\/\/(drive|docs)\.google\.com\//.test(url)) return null;
  return url.match(/[-\w]{25,}/)?.[0] ?? null;
}

/** A miniatura do Drive vem com `=s220`; pede no tamanho que a IA precisa para ler texto da arte. */
export const miniaturaNoTamanho = (link: string) =>
  /=s\d+(-[a-z]+)?$/.test(link)
    ? link.replace(/=s\d+(-[a-z]+)?$/, `=s${LADO_PX}`)
    : `${link}=s${LADO_PX}`;

async function baixar(url: string, headers?: Record<string, string>): Promise<ImagemIa | null> {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(PRAZO_MS) });
  if (!res.ok) return null;
  const mime = (res.headers.get("content-type") || "").split(";")[0]!.trim();
  if (!mime.startsWith("image/")) return null;
  const bytes = await res.arrayBuffer();
  if (!bytes.byteLength || bytes.byteLength > MAX_BYTES) return null;
  return { mime, dados: Buffer.from(bytes).toString("base64") };
}

export async function imagemDoPost(mediaUrl: string, mediaTipo: string): Promise<ImagemIa | null> {
  if (!mediaUrl || (mediaTipo && mediaTipo !== "imagem" && mediaTipo !== "video")) return null;
  const id = idDoDrive(mediaUrl);
  if (!id) return null;
  try {
    const auth = { Authorization: `Bearer ${await getDriveOAuthAccessToken()}` };
    const meta = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?fields=thumbnailLink&supportsAllDrives=true`,
      { headers: auth, signal: AbortSignal.timeout(PRAZO_MS) },
    );
    if (!meta.ok) return null;
    const link = ((await meta.json()) as { thumbnailLink?: string }).thumbnailLink;
    if (!link) return null;
    // O link da miniatura às vezes exige o mesmo token; tenta sem e depois com.
    const alvo = miniaturaNoTamanho(link);
    return (await baixar(alvo)) ?? (await baixar(alvo, auth));
  } catch {
    return null;
  }
}
