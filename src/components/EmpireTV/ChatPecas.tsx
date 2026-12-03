// Peças do chat da Empire TV usadas pelo chat da versão anterior
// (src/routes/tv.tsx, ChatPanel) e pelo chat compacto do Beta
// (src/components/EmpireTV/beta/ChatBeta.tsx). Saíram de tv.tsx sem mudar o
// desenho: a caixa de mensagem (`ComposerChat`) é a de hoje; a do Beta é
// `beta/CaixaMensagemBeta.tsx`, que reaproveita o seletor de GIFs daqui
// (`useSeletorGif` + `PainelGif`).
import { useEffect, useRef, useState, type RefObject } from "react";
import { Send, X, ImagePlus, Upload, Loader2 } from "lucide-react";
import { GIF_PREFIX, VIDEO_GIF_PREFIX } from "@/lib/tv/chatTexto";

// *negrito* e _itálico_ (estilo Telegram) — renderiza em partes, sem HTML cru.
export function renderFormattedText(text: string) {
  const parts = text.split(/(\*[^*\n]+\*|_[^_\n]+_)/g);
  return parts.map((part, i) => {
    if (part.length > 2 && part.startsWith("*") && part.endsWith("*")) {
      return <strong key={i}>{part.slice(1, -1)}</strong>;
    }
    if (part.length > 2 && part.startsWith("_") && part.endsWith("_")) {
      return <em key={i}>{part.slice(1, -1)}</em>;
    }
    return <span key={i}>{part}</span>;
  });
}

// Vídeo-GIF que só decodifica/toca quando está perto/dentro da tela —
// antes, TODO vídeo da lista tinha autoPlay+loop incondicional, então uma
// sala com vários GIFs em vídeo mantinha dezenas deles tocando ao mesmo
// tempo, sobrecarregando o aparelho. Fora da tela, além de pausar, SOLTA o
// `src` (removeAttribute + load) pra liberar o vídeo decodificado da
// memória — no iPhone a aba da transmissão era descartada pelo navegador
// (tela cinza/preta) com o iframe da Kick + chat cheio de GIFs. A altura
// atual fica travada enquanto está solto, pra lista não pular.
export function LazyGifVideo({ src }: { src: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      el.src = src;
      el.play().catch(() => {});
      return;
    }
    const aoCarregar = () => {
      el.style.height = "";
    };
    el.addEventListener("loadeddata", aoCarregar);
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (el.getAttribute("src") !== src) el.src = src;
          el.play().catch(() => {});
        } else if (el.getAttribute("src")) {
          el.pause();
          const h = el.offsetHeight;
          if (h > 0) el.style.height = `${h}px`;
          el.removeAttribute("src");
          el.load();
        }
      },
      { rootMargin: "200px 0px" },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      el.removeEventListener("loadeddata", aoCarregar);
      el.pause();
      el.removeAttribute("src");
      el.load();
    };
  }, [src]);
  return <video ref={ref} muted loop playsInline preload="metadata" className="w-full h-auto block min-h-[96px]" />;
}

type GifChat = { id: string; name: string; url: string; isVideo?: boolean; usos?: number };

/**
 * Estado e ações do seletor de GIFs do chat (o de hoje), usado pela caixa de
 * mensagem da versão anterior (`ComposerChat`) e pela do Beta
 * (`CaixaMensagemBeta`). `onEnviar` recebe `GIF::url`/`VIDGIF::url`.
 */
export function useSeletorGif(
  onEnviar: (rawText: string) => Promise<void>,
  setSending: (v: boolean) => void,
) {
  const [gifPickerOpen, setGifPickerOpen] = useState(false);
  const [gifPickerTab, setGifPickerTab] = useState<"usados" | "recentes">("usados");
  const [gifs, setGifs] = useState<GifChat[] | null>(null);
  const [uploadingGif, setUploadingGif] = useState(false);
  const gifFileRef = useRef<HTMLInputElement>(null);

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
      await onEnviar(`${isVideo ? VIDEO_GIF_PREFIX : GIF_PREFIX}${url}`);
      // Conta uso de verdade (não só quando o seletor é aberto) — base do
      // ranking "Mais usados". Fire-and-forget: nunca atrasa nem bloqueia o
      // envio da mensagem por causa da contagem.
      const id = fileId || url.match(/[?&]id=([\w-]+)/)?.[1];
      if (id) {
        // Atualiza o contador local na hora (otimista) — sem isso, a lista
        // já carregada na memória (gifs !== null evita reconsultar a API
        // toda vez que o seletor reabre) nunca refletia o novo uso, e dois
        // envios seguidos do mesmo GIF não mudavam a ordem em "Mais usados"
        // até a aba ser fechada/reaberta de verdade (confirmado ao vivo).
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
    gifFileRef,
    openGifPicker,
    sendGif,
    uploadGif,
  };
}

/** Painel do seletor de GIFs (o de hoje): aparece acima da caixa de mensagem. */
export function PainelGif({ g }: { g: ReturnType<typeof useSeletorGif> }) {
  const {
    gifPickerOpen,
    setGifPickerOpen,
    gifPickerTab,
    setGifPickerTab,
    gifs,
    uploadingGif,
    gifFileRef,
    sendGif,
    uploadGif,
  } = g;
  return (
    <>
      {gifPickerOpen && (
        <div className="border-t border-border bg-background/95 p-2 max-h-52 overflow-y-auto">
          <div className="flex items-center justify-between px-1 pb-2">
            <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
              GIFs e stickers — de todo mundo
            </span>
            <button type="button" onClick={() => setGifPickerOpen(false)} className="text-muted-foreground hover:text-foreground" aria-label="Fechar">
              <X className="size-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-1 px-1 pb-2">
            <button
              type="button"
              onClick={() => setGifPickerTab("usados")}
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide transition ${
                gifPickerTab === "usados" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
              }`}
            >
              Mais usados
            </button>
            <button
              type="button"
              onClick={() => setGifPickerTab("recentes")}
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide transition ${
                gifPickerTab === "recentes" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
              }`}
            >
              Recentes
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={() => gifFileRef.current?.click()}
              disabled={uploadingGif}
              className="aspect-square rounded-md border border-dashed border-border flex flex-col items-center justify-center gap-1 text-muted-foreground hover:text-primary hover:border-primary/50 transition disabled:opacity-50"
              title="Enviar novo GIF/sticker (fica disponível pra todo mundo)"
            >
              {uploadingGif ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
              <span className="text-[9px] font-semibold">Enviar</span>
            </button>
            <input
              ref={gifFileRef}
              type="file"
              accept="image/gif,image/png,image/jpeg,image/webp,video/mp4,video/quicktime,video/webm"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) uploadGif(file);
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
              // "Mais usados" (padrão) ordena pelo contador real de envios —
              // "Recentes" mantém a ordem natural da API (createdTime desc),
              // garantindo que um upload novo (ainda com 0 usos) sempre
              // apareça pra todo mundo em vez de afundar no fim da lista.
              (gifPickerTab === "usados"
                ? [...gifs].sort((a, b) => (b.usos || 0) - (a.usos || 0))
                : gifs
              ).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => sendGif(g.url, g.isVideo, g.id)}
                  className="aspect-square rounded-md overflow-hidden bg-muted hover:ring-2 hover:ring-primary transition"
                  title={g.name}
                >
                  {g.isVideo ? (
                    <video src={g.url} muted loop playsInline className="w-full h-full object-cover" />
                  ) : (
                    <img src={g.url} alt={g.name} loading="lazy" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Seletor de GIFs + caixa de mensagem (B, I, GIF, 📊 do admin, campo, enviar)
 * da versão anterior. `onEnviar` recebe o texto cru (texto ou `GIF::url`) e
 * rejeita se o envio falhar (o texto volta para o campo).
 */
export function ComposerChat({
  inputRef,
  placeholder,
  onEnviar,
  onNovaEnquete,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  placeholder: string;
  onEnviar: (rawText: string) => Promise<void>;
  onNovaEnquete?: () => void;
}) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const seletorGif = useSeletorGif(onEnviar, setSending);
  const { gifPickerOpen, setGifPickerOpen, openGifPicker } = seletorGif;

  const send = async () => {
    const t = text.trim();
    if (!t || sending) return;
    setSending(true);
    setText("");
    try {
      await onEnviar(t);
    } catch {
      // restaura texto se falhar
      setText(t);
    } finally {
      setSending(false);
    }
  };

  // Envolve o texto selecionado no campo com o marcador de formatação
  // (*negrito* / _itálico_) — se nada estiver selecionado, insere o par de
  // marcadores no cursor pra o jogador digitar entre eles.
  const wrapSelection = (marker: string) => {
    const el = inputRef.current;
    if (!el) return;
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const before = text.slice(0, start);
    const middle = text.slice(start, end);
    const after = text.slice(end);
    const next = `${before}${marker}${middle}${marker}${after}`;
    setText(next);
    setTimeout(() => {
      el.focus();
      const cursor = middle ? start + marker.length + middle.length + marker.length : start + marker.length;
      el.setSelectionRange(cursor, cursor);
    }, 0);
  };

  return (
    <>
      <PainelGif g={seletorGif} />

      <form
        onSubmit={(e) => { e.preventDefault(); send(); }}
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
          onClick={() => (gifPickerOpen ? setGifPickerOpen(false) : openGifPicker())}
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
          placeholder={placeholder}
          maxLength={300}
          className="flex-1 h-9 px-3 rounded-md bg-muted text-base outline-none focus:ring-1 focus:ring-primary placeholder:text-muted-foreground min-w-0"
        />
        <button
          type="submit"
          disabled={!text.trim()}
          className="h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-semibold flex items-center gap-1 disabled:opacity-40 shrink-0"
        >
          <Send className="size-4" />
        </button>
      </form>
    </>
  );
}
