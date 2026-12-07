// Envio de arquivos do editor de lançamento (Task 19) para `POST /api/gestao/upload` — a mesma rota e os mesmos corpos que o
// `EditModal` usa (áudio: FormData e, se falhar, Base64; encarte: Base64 na pasta "album"). Só rede, sem regra de tela.

export function arquivoParaBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.readAsDataURL(file);
    leitor.onload = () => resolve(leitor.result as string);
    leitor.onerror = (e) => reject(e);
  });
}

/** Áudio na pasta "musicaAudio" do Drive; devolve o link. Lança "Não foi possível fazer upload do áudio.". */
export async function enviarAudio(file: File, nome?: string): Promise<string> {
  try {
    const form = new FormData();
    form.append("file", file);
    form.append("fileName", nome || file.name);
    form.append("folderType", "musicaAudio");
    const res = await fetch("/api/gestao/upload", { method: "POST", body: form });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.success && data?.data?.fileUrl) return data.data.fileUrl;
  } catch (err) {
    console.warn("[Editor] Upload de áudio por FormData falhou, tentando Base64:", err);
  }
  try {
    const base64 = await arquivoParaBase64(file);
    const res = await fetch("/api/gestao/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileName: nome || file.name, mimeType: file.type || "audio/mpeg", base64Data: base64, folderType: "musicaAudio" }),
    });
    const data = await res.json().catch(() => null);
    if (data?.data?.fileUrl) return data.data.fileUrl;
  } catch (err) {
    console.warn("[Editor] Upload de áudio por Base64 falhou:", err);
  }
  throw new Error("Não foi possível fazer upload do áudio.");
}

/** Imagem do encarte na pasta "album" do Drive; devolve o link. */
export async function enviarImagemEncarte(file: File, nome: string): Promise<string> {
  const base64 = await arquivoParaBase64(file);
  const res = await fetch("/api/gestao/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fileName: nome, mimeType: file.type || "image/jpeg", base64Data: base64, folderType: "album" }),
  });
  const data = await res.json().catch(() => null);
  if (data?.data?.fileUrl) return data.data.fileUrl;
  throw new Error("Não foi possível fazer upload da imagem do encarte.");
}
