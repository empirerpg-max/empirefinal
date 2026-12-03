import { useState } from "react";

export const GIF_PREFIX = "GIF::";
export const VIDEO_GIF_PREFIX = "VIDGIF::";

export type GifChat = { id: string; name: string; url: string; isVideo?: boolean; usos?: number };
export type AbaGifs = "usados" | "recentes";

/**
 * `*negrito*` / `_itálico_` em volta da seleção `[inicio, fim)` de `texto` (ou o
 * par de marcadores no cursor). Devolve o texto novo e onde o cursor fica.
 */
export function envolverComMarcador(
  texto: string,
  inicio: number,
  fim: number,
  marcador: string,
): { texto: string; cursor: number } {
  const meio = texto.slice(inicio, fim);
  return {
    texto: `${texto.slice(0, inicio)}${marcador}${meio}${marcador}${texto.slice(fim)}`,
    cursor: meio
      ? inicio + marcador.length + meio.length + marcador.length
      : inicio + marcador.length,
  };
}

/** "Mais usados" ordena pelo contador real de envios; "Recentes" mantém a ordem da API (mais novo primeiro). */
export function gifsDaAba(gifs: GifChat[], aba: AbaGifs): GifChat[] {
  return aba === "usados" ? [...gifs].sort((a, b) => (b.usos || 0) - (a.usos || 0)) : gifs;
}

/**
 * GIFs e stickers do chat da TV (galeria de todo mundo): abrir o seletor (a
 * lista é buscada uma vez), enviar um GIF (conta o uso, sem atrasar o envio) e
 * subir um novo (vai para o Drive e já é enviado). Usado pelo chat da versão
 * anterior (`ChatPanel`) e pela caixa do Beta (`CaixaChatBeta`).
 *
 * `enviarTexto` manda a mensagem (`GIF::url` / `VIDGIF::url`); `aoEnviando`
 * marca o "enviando" de quem hospeda.
 */
export function useGifsChat(
  enviarTexto: (texto: string) => Promise<void>,
  aoEnviando: (v: boolean) => void,
) {
  const [gifPickerOpen, setGifPickerOpen] = useState(false);
  const [gifPickerTab, setGifPickerTab] = useState<AbaGifs>("usados");
  const [gifs, setGifs] = useState<GifChat[] | null>(null);
  const [uploadingGif, setUploadingGif] = useState(false);

  const openGifPicker = async () => {
    setGifPickerOpen(true);
    if (gifs !== null) return;
    try {
      const res = await fetch("/api/empire-tv/gifs");
      const json = await res.json().catch(() => null);
      setGifs(Array.isArray(json?.data) ? json.data : []);
    } catch {
      setGifs([]);
    }
  };

  const sendGif = async (url: string, isVideo?: boolean, fileId?: string) => {
    setGifPickerOpen(false);
    aoEnviando(true);
    try {
      await enviarTexto(`${isVideo ? VIDEO_GIF_PREFIX : GIF_PREFIX}${url}`);
      // Conta uso de verdade (não só quando o seletor é aberto) — base do
      // ranking "Mais usados". Fire-and-forget: nunca atrasa nem bloqueia o
      // envio da mensagem por causa da contagem.
      const id = fileId || url.match(/[?&]id=([\w-]+)/)?.[1];
      if (id) {
        // Atualiza o contador local na hora (otimista): a lista já carregada
        // não é buscada de novo, então dois envios seguidos do mesmo GIF
        // precisam mudar a ordem de "Mais usados" aqui mesmo.
        setGifs((prev) =>
          prev ? prev.map((g) => (g.id === id ? { ...g, usos: (g.usos || 0) + 1 } : g)) : prev,
        );
        fetch("/api/empire-tv/gifs/usar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fileId: id }),
        }).catch(() => {});
      }
    } finally {
      aoEnviando(false);
    }
  };

  const uploadGif = async (file: File) => {
    if (uploadingGif) return;
    setUploadingGif(true);
    try {
      const isVideo = file.type.startsWith("video/");
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const res = await fetch("/api/gestao/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type || "image/gif",
          base64Data,
          folderType: "tvChatGifs",
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false) {
        console.error("[uploadGif] Falha no upload:", json?.error || res.status);
        return;
      }
      const driveUrl = json?.data?.fileUrl;
      const match = typeof driveUrl === "string" ? driveUrl.match(/\/d\/([\w-]+)/) : null;
      // Proxy autenticado (não o link direto do Drive, que não é hotlinkável
      // e faz o GIF aparecer como link quebrado pra alguns jogadores).
      const thumbUrl = match ? `/api/media/image?id=${match[1]}` : driveUrl;
      if (thumbUrl) {
        setGifs((prev) => [
          { id: match?.[1] || String(Date.now()), name: file.name, url: thumbUrl, isVideo },
          ...(prev || []),
        ]);
        await sendGif(thumbUrl, isVideo);
      }
    } catch (err) {
      console.error("[uploadGif] Erro:", err);
    } finally {
      setUploadingGif(false);
    }
  };

  return {
    gifPickerOpen,
    setGifPickerOpen,
    gifPickerTab,
    setGifPickerTab,
    gifs,
    uploadingGif,
    openGifPicker,
    sendGif,
    uploadGif,
  };
}
