import { useState, type RefObject } from "react";
import { ImagePlus, Loader2, Send, Upload, X } from "lucide-react";
import { GIF_PREFIX, VIDEO_GIF_PREFIX, type MensagemChat } from "@/lib/tv/chatBeta";

type Gif = { id: string; name: string; url: string; isVideo?: boolean; usos?: number };

/**
 * Caixa de mensagem do chat do Beta — PROVISÓRIA: é a caixa de hoje (B, I,
 * GIF com "Mais usados/Recentes" e "Enviar", 📊 só admin, campo e enviar),
 * com a mesma lógica do `ChatPanel` da versão anterior. A Task 11 troca pela
 * caixa do protótipo (Aa / GIF / 📊).
 */
export function CaixaChatBeta({
  resposta,
  enviar,
  inputRef,
  onNovaEnquete,
}: {
  resposta: MensagemChat | null;
  /** Envia o texto (com a resposta em andamento); lança erro se o servidor recusar. */
  enviar: (texto: string) => Promise<void>;
  inputRef: RefObject<HTMLInputElement | null>;
  onNovaEnquete?: () => void;
}) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [gifPickerOpen, setGifPickerOpen] = useState(false);
  const [gifPickerTab, setGifPickerTab] = useState<"usados" | "recentes">("usados");
  const [gifs, setGifs] = useState<Gif[] | null>(null);
  const [uploadingGif, setUploadingGif] = useState(false);
  const [gifFile, setGifFile] = useState<HTMLInputElement | null>(null);

  const send = async () => {
    const t = text.trim();
    if (!t || sending) return;
    setSending(true);
    setText("");
    try {
      await enviar(t);
    } catch {
      setText(t);
    } finally {
      setSending(false);
    }
  };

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
    setSending(true);
    try {
      await enviar(`${isVideo ? VIDEO_GIF_PREFIX : GIF_PREFIX}${url}`);
      // Conta o uso (base do "Mais usados"), sem atrasar o envio.
      const id = fileId || url.match(/[?&]id=([\w-]+)/)?.[1];
      if (id) {
        setGifs((prev) =>
          prev ? prev.map((g) => (g.id === id ? { ...g, usos: (g.usos || 0) + 1 } : g)) : prev,
        );
        fetch("/api/empire-tv/gifs/usar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fileId: id }),
        }).catch(() => {});
      }
    } catch {
      /* a mensagem otimista já saiu da lista */
    } finally {
      setSending(false);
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

  // *negrito* / _itálico_ em volta da seleção (ou o par no cursor).
  const wrapSelection = (marker: string) => {
    const el = inputRef.current;
    if (!el) return;
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const middle = text.slice(start, end);
    setText(`${text.slice(0, start)}${marker}${middle}${marker}${text.slice(end)}`);
    setTimeout(() => {
      el.focus();
      const cursor = middle
        ? start + marker.length + middle.length + marker.length
        : start + marker.length;
      el.setSelectionRange(cursor, cursor);
    }, 0);
  };

  const abaGif = (aba: "usados" | "recentes", rotulo: string) => (
    <button
      type="button"
      onClick={() => setGifPickerTab(aba)}
      className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide transition ${
        gifPickerTab === aba
          ? "bg-primary text-primary-foreground"
          : "bg-muted text-muted-foreground"
      }`}
    >
      {rotulo}
    </button>
  );

  return (
    <div className="shrink-0 bg-background">
      {gifPickerOpen && (
        <div className="border-t border-border bg-background/95 p-2 max-h-52 overflow-y-auto">
          <div className="flex items-center justify-between px-1 pb-2">
            <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
              GIFs e stickers — de todo mundo
            </span>
            <button
              type="button"
              onClick={() => setGifPickerOpen(false)}
              className="text-muted-foreground hover:text-foreground"
              aria-label="Fechar"
            >
              <X className="size-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-1 px-1 pb-2">
            {abaGif("usados", "Mais usados")}
            {abaGif("recentes", "Recentes")}
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={() => gifFile?.click()}
              disabled={uploadingGif}
              className="aspect-square rounded-md border border-dashed border-border flex flex-col items-center justify-center gap-1 text-muted-foreground hover:text-primary hover:border-primary/50 transition disabled:opacity-50"
              title="Enviar novo GIF/sticker (fica disponível pra todo mundo)"
            >
              {uploadingGif ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Upload className="size-4" />
              )}
              <span className="text-[9px] font-semibold">Enviar</span>
            </button>
            <input
              ref={setGifFile}
              type="file"
              accept="image/gif,image/png,image/jpeg,image/webp,video/mp4,video/quicktime,video/webm"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void uploadGif(file);
                e.target.value = "";
              }}
            />
            {gifs === null ? (
              <div className="col-span-3 flex items-center justify-center text-xs text-muted-foreground">
                <Loader2 className="size-4 animate-spin" />
              </div>
            ) : gifs.length === 0 ? (
              <div className="col-span-3 flex items-center text-[11px] text-muted-foreground px-2">
                Nenhum GIF enviado ainda — seja o primeiro.
              </div>
            ) : (
              (gifPickerTab === "usados"
                ? [...gifs].sort((a, b) => (b.usos || 0) - (a.usos || 0))
                : gifs
              ).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => void sendGif(g.url, g.isVideo, g.id)}
                  className="aspect-square rounded-md overflow-hidden bg-muted hover:ring-2 hover:ring-primary transition"
                  title={g.name}
                >
                  {g.isVideo ? (
                    <video
                      src={g.url}
                      muted
                      loop
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <img
                      src={g.url}
                      alt={g.name}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
        className="flex items-center gap-1.5 px-3 py-2 border-t border-border bg-background"
      >
        <button
          type="button"
          onClick={() => wrapSelection("*")}
          title="Negrito (*texto*)"
          className="size-8 shrink-0 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted font-black text-sm grid place-items-center"
        >
          B
        </button>
        <button
          type="button"
          onClick={() => wrapSelection("_")}
          title="Itálico (_texto_)"
          className="size-8 shrink-0 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted italic font-bold text-sm grid place-items-center"
        >
          I
        </button>
        <button
          type="button"
          onClick={() => (gifPickerOpen ? setGifPickerOpen(false) : void openGifPicker())}
          title="GIF / sticker"
          className={`size-8 shrink-0 rounded-md grid place-items-center transition ${gifPickerOpen ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-muted"}`}
        >
          <ImagePlus className="size-4" />
        </button>
        {onNovaEnquete && (
          <button
            type="button"
            onClick={onNovaEnquete}
            title="Nova enquete (admin)"
            aria-label="Nova enquete"
            className="size-8 shrink-0 rounded-md grid place-items-center text-[15px] hover:bg-muted transition"
          >
            📊
          </button>
        )}
        <input
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={resposta ? `Responder a ${resposta.user}...` : "Mandar mensagem"}
          aria-label="Mensagem do chat"
          maxLength={300}
          className="flex-1 h-9 px-3 rounded-md bg-muted text-base outline-none focus:ring-1 focus:ring-primary placeholder:text-muted-foreground min-w-0"
        />
        <button
          type="submit"
          disabled={!text.trim()}
          aria-label="Enviar"
          className="h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-semibold flex items-center gap-1 disabled:opacity-40 shrink-0"
        >
          <Send className="size-4" />
        </button>
      </form>
    </div>
  );
}
