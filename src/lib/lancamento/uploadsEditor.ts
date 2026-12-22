// Envio de arquivos do editor de lançamento (Task 19) para `POST /api/gestao/upload` — a mesma rota e os mesmos corpos que o
// `EditModal` usa (áudio: FormData e, se falhar, Base64; encarte: Base64 na pasta "album"). Só rede, sem regra de tela.
//
// 15/12 (fase 7): passou de `fetch` para `postarComProgresso` (XHR), que é o que dá a PORCENTAGEM REAL do envio. O corpo, a
// rota e a ordem das tentativas continuam exatamente os mesmos; o que mudou é que agora dá para avisar quanto já subiu.
// Ver `./envioComProgresso.ts` sobre o que a porcentagem mede (bytes que saíram daqui, não "já está no Drive").
import { lerCorpo, linkDoUpload, postarComProgresso, type AoAndar } from "@/lib/envioComProgresso";

export function arquivoParaBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.readAsDataURL(file);
    leitor.onload = () => resolve(leitor.result as string);
    leitor.onerror = (e) => reject(e);
  });
}

/** Áudio na pasta "musicaAudio" do Drive; devolve o link. Lança "Não foi possível fazer upload do áudio.". */
export async function enviarAudio(file: File, nome?: string, aoAndar?: AoAndar): Promise<string> {
  try {
    const form = new FormData();
    form.append("file", file);
    form.append("fileName", nome || file.name);
    form.append("folderType", "musicaAudio");
    const r = await postarComProgresso("/api/gestao/upload", form, { aoAndar });
    const corpo = lerCorpo(r.texto);
    const url = r.status >= 200 && r.status < 300 && corpo?.success ? linkDoUpload(corpo) : null;
    if (url) return url;
  } catch (err) {
    console.warn("[Editor] Upload de áudio por FormData falhou, tentando Base64:", err);
  }
  try {
    // Segunda tentativa: o arquivo sobe de novo, então a barra recomeça do zero — é o que está acontecendo de verdade.
    const base64 = await arquivoParaBase64(file);
    const r = await postarComProgresso(
      "/api/gestao/upload",
      JSON.stringify({ fileName: nome || file.name, mimeType: file.type || "audio/mpeg", base64Data: base64, folderType: "musicaAudio" }),
      { cabecalhos: { "Content-Type": "application/json" }, aoAndar },
    );
    const url = linkDoUpload(lerCorpo(r.texto));
    if (url) return url;
  } catch (err) {
    console.warn("[Editor] Upload de áudio por Base64 falhou:", err);
  }
  throw new Error("Não foi possível fazer upload do áudio.");
}

/** Imagem do encarte na pasta "album" do Drive; devolve o link. */
export async function enviarImagemEncarte(file: File, nome: string, aoAndar?: AoAndar): Promise<string> {
  const base64 = await arquivoParaBase64(file);
  const r = await postarComProgresso(
    "/api/gestao/upload",
    JSON.stringify({ fileName: nome, mimeType: file.type || "image/jpeg", base64Data: base64, folderType: "album" }),
    { cabecalhos: { "Content-Type": "application/json" }, aoAndar },
  );
  const url = linkDoUpload(lerCorpo(r.texto));
  if (url) return url;
  throw new Error("Não foi possível fazer upload da imagem do encarte.");
}
