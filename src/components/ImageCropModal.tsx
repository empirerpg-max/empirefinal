import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { X, Image as ImageIcon, ZoomIn } from "lucide-react";
import { toast } from "sonner";

function clamp01(v: number) {
  return Math.min(1, Math.max(0, v));
}

export interface ImageCropOptions {
  /** Largura/altura do recorte final, em pixels — define a proporção do quadro. */
  targetW: number;
  targetH: number;
  /** "circle" desenha a moldura como avatar; "square" cobre cantos arredondados normais. */
  shape?: "circle" | "square";
  title?: string;
  /**
   * Proporções que a pessoa pode escolher aqui dentro (fase 4b, R9: o jogador escolhe o enquadramento).
   * AUSENTE mantém o comportamento de sempre — um enquadramento só, o de `targetW`/`targetH` —, que é o
   * caminho da versão anterior do app e de todo outro uso deste modal (avatar, capa).
   * A primeira da lista é a que começa marcada.
   */
  proporcoes?: { id: string; rotulo: string; w: number; h: number }[];
}

/**
 * Editor de recorte com arrastar-pra-posicionar + zoom — mesmo padrão do
 * WhatsApp/Instagram/LinkedIn na hora de trocar foto/banner: a imagem SEMPRE
 * preenche o quadro (sem sobrar vazio) e a pessoa escolhe o que fica dentro
 * arrastando e ajustando o zoom, em vez do app cortar a parte errada sem
 * avisar. Generalizado a partir do crop que já existia só pra capa de
 * artista (CapaCropField).
 */
export function ImageCropModal({
  file,
  options,
  onCancel,
  onCropped,
  onUseOriginal,
}: {
  file: File;
  options: ImageCropOptions;
  onCancel: () => void;
  onCropped: (blob: Blob) => void;
  /** Recorte é só uma ajuda, nunca obrigatório — o app já se adapta sozinho
   * a qualquer proporção. Deixa a pessoa seguir com a imagem como está. */
  onUseOriginal: () => void;
}) {
  const { targetW, targetH, shape = "square", title = "Editar imagem", proporcoes } = options;
  // Qual proporção está escolhida (índice na lista). Sem lista, o par é o de sempre: `targetW`/`targetH`.
  const [iProporcao, setIProporcao] = useState(0);
  const escolhida = proporcoes?.length ? proporcoes[Math.min(iProporcao, proporcoes.length - 1)] : null;
  const alvoW = escolhida ? escolhida.w : targetW;
  const alvoH = escolhida ? escolhida.h : targetH;
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [frameSize, setFrameSize] = useState({ w: 0, h: 0 });
  const [rawSrc, setRawSrc] = useState<string | null>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0.5, y: 0.5 });
  const [saving, setSaving] = useState(false);
  const dragRef = useRef<{ startX: number; startY: number; startPos: { x: number; y: number } } | null>(null);

  useEffect(() => {
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result);
      const img = new Image();
      img.onload = () => {
        setNatural({ w: img.naturalWidth, h: img.naturalHeight });
        setRawSrc(src);
      };
      // BUG REAL corrigido aqui (reportado em produção, 2026-10): sem esse
      // handler, uma foto que o navegador não consegue decodificar (muito
      // comum em fotos tiradas direto no iPhone, formato HEIC — bastante
      // WebView/navegador mobile não renderiza isso em <img>) travava aqui
      // pra sempre, sem erro nenhum — o modal ficava preso no spinner,
      // "Salvar" nunca habilitava, e o jogador não tinha como saber o que
      // fazer. Agora cai pro arquivo original sem recorte (o app já lida
      // com proporção arbitrária em qualquer lugar que mostra a imagem).
      img.onerror = () => {
        toast.error("Não deu pra abrir essa foto pra recortar — vou usar ela como está.");
        onUseOriginal();
      };
      img.src = src;
    };
    reader.onerror = () => {
      toast.error("Não deu pra ler essa foto — tenta escolher outra.");
      onCancel();
    };
    reader.readAsDataURL(file);
  }, [file]);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const update = () => setFrameSize({ w: el.clientWidth, h: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [rawSrc]);

  // Mesma fórmula pra prévia em tela (tamanho real do quadro) e pro recorte
  // final (tamanho alvo em pixels) — garante que o que a pessoa vê é
  // exatamente o que vira o arquivo enviado.
  function geometry(boxW: number, boxH: number) {
    if (!natural || boxW <= 0 || boxH <= 0) return null;
    const coverScale = Math.max(boxW / natural.w, boxH / natural.h);
    const scale = coverScale * zoom;
    const drawW = natural.w * scale;
    const drawH = natural.h * scale;
    const excessX = Math.max(0, drawW - boxW);
    const excessY = Math.max(0, drawH - boxH);
    return { drawW, drawH, dx: -excessX * pos.x, dy: -excessY * pos.y, excessX, excessY };
  }

  const previewGeo = geometry(frameSize.w, frameSize.h);

  function handlePointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (!previewGeo) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    dragRef.current = { startX: e.clientX, startY: e.clientY, startPos: pos };
  }
  function handlePointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (!dragRef.current || !previewGeo) return;
    const { excessX, excessY } = previewGeo;
    const dxClient = e.clientX - dragRef.current.startX;
    const dyClient = e.clientY - dragRef.current.startY;
    setPos({
      x: excessX > 0 ? clamp01(dragRef.current.startPos.x - dxClient / excessX) : 0.5,
      y: excessY > 0 ? clamp01(dragRef.current.startPos.y - dyClient / excessY) : 0.5,
    });
  }
  function handlePointerUp() {
    dragRef.current = null;
  }

  async function handleSave() {
    if (!natural || !rawSrc) return;
    const geo = geometry(alvoW, alvoH);
    if (!geo) return;
    setSaving(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = alvoW;
      canvas.height = alvoH;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas indisponível nesse navegador.");
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Falha ao processar a imagem."));
        img.src = rawSrc;
      });
      ctx.drawImage(img, geo.dx, geo.dy, geo.drawW, geo.drawH);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), "image/jpeg", 0.92));
      if (!blob) throw new Error("Falha ao gerar o arquivo recortado.");
      onCropped(blob);
    } catch (err) {
      // BUG REAL corrigido aqui (mesma classe do fix no useEffect acima):
      // qualquer falha aqui (canvas.toBlob indisponível, imagem corrompida)
      // deixava "Salvar alterações" voltar ao normal sem avisar nada — o
      // jogador clicava de novo, nada mudava, achava que o app travou.
      console.error("[ImageCropModal] Falha ao recortar:", err);
      toast.error("Não deu pra recortar essa foto — tenta usar ela sem recorte.");
    } finally {
      setSaving(false);
    }
  }

  return (
    // BUG REAL confirmado em produção (2026-11-04): esse modal pode ser
    // renderizado dentro de OUTRO modal com fundo clicável (ex: o
    // composer de post social dentro da missão de pre-save, que por sua
    // vez fica dentro do modal "Dia N" do calendário) — sem parar a
    // propagação aqui, um clique em "Salvar alterações"/"Cancelar"/"Usar
    // original" sobe pela árvore do DOM até o fundo desses modais
    // ancestrais, que interpretam como "clicou fora" e fecham TUDO.
    // Reproduzido ao vivo: recortar/usar a foto da missão "Post de
    // anúncio" fechava a missão inteira (e o composer junto) no instante
    // do clique — a imagem chegava a subir certinho (toast "Imagem
    // anexada!" aparecia), mas ninguém via isso porque o modal que devia
    // mostrar o resultado já tinha sumido.
    <div
      className="fixed inset-0 z-[200] bg-veu-85 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-md bg-fundo-neutro-900 border border-linha rounded-3xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-linha">
          <h3 className="text-sm font-black text-texto-principal">{title}</h3>
          <button
            onClick={onCancel}
            className="size-8 rounded-full grid place-items-center text-texto-secundario-4 hover:text-texto-principal hover:bg-superficie-2 transition"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {rawSrc && natural ? (
            <>
              {/* Fase 4b (R9): a pessoa escolhe o enquadramento. Fileira que QUEBRA em vez de cortar texto (regra
                  permanente de botão com texto); três chips curtos cabem em 320 px, e se um rótulo crescer a linha
                  desce em vez de estourar. Só aparece quando `proporcoes` vem nas opções (hoje, só o composer do Beta). */}
              {proporcoes && proporcoes.length > 1 && (
                <div data-proporcoes="" role="group" aria-label="Formato da foto" className="flex min-w-0 flex-wrap gap-2">
                  {proporcoes.map((pr, i) => {
                    const marcada = i === Math.min(iProporcao, proporcoes.length - 1);
                    return (
                      <button
                        key={pr.id}
                        type="button"
                        data-proporcao={pr.id}
                        aria-pressed={marcada}
                        onClick={() => setIProporcao(i)}
                        className={`toque-44 flex min-h-11 shrink-0 items-center rounded-full border px-4 text-[13px] font-bold ${
                          marcada ? "border-transparent bg-texto-principal text-fundo-neutro-900" : "border-linha-3 bg-superficie-2 text-texto-principal"
                        }`}
                      >
                        <span className="break-words">{pr.rotulo}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              {/* `data-moldura-recorte` só existe quando há proporções a escolher (Beta): sem ela o HTML da versão anterior fica idêntico. */}
              <div
                ref={frameRef}
                {...(proporcoes?.length ? { "data-moldura-recorte": "" } : {})}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                style={{ aspectRatio: `${alvoW} / ${alvoH}` }}
                className={`relative w-full overflow-hidden bg-veu-100 border border-linha cursor-grab active:cursor-grabbing touch-none select-none ${
                  shape === "circle" ? "rounded-full" : "rounded-2xl"
                }`}
              >
                {previewGeo && (
                  <img
                    src={rawSrc}
                    alt=""
                    draggable={false}
                    className="absolute max-w-none pointer-events-none"
                    style={{
                      width: previewGeo.drawW,
                      height: previewGeo.drawH,
                      left: previewGeo.dx,
                      top: previewGeo.dy,
                    }}
                  />
                )}
              </div>

              <div className="flex items-center gap-3">
                <ZoomIn className="size-4 text-texto-secundario-4 shrink-0" />
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.01}
                  value={zoom}
                  onChange={(e) => setZoom(parseFloat(e.target.value))}
                  className="flex-1"
                />
              </div>
              <p className="text-[11px] text-texto-secundario-2 text-center">Arraste pra posicionar, use o zoom pra ajustar</p>
            </>
          ) : (
            <div style={{ aspectRatio: `${alvoW} / ${alvoH}` }} className="w-full rounded-2xl bg-secondary grid place-items-center">
              <ImageIcon className="size-8 text-muted-foreground animate-pulse" />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-t border-linha">
          <button
            onClick={onCancel}
            className="px-3 py-2.5 rounded-full text-xs font-bold text-texto-secundario-4 hover:text-texto-principal hover:bg-superficie-1 transition shrink-0"
          >
            Cancelar
          </button>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <button
              onClick={onUseOriginal}
              disabled={!rawSrc}
              className="px-3 py-2.5 rounded-full text-xs font-bold text-texto-secundario-4 hover:text-texto-principal hover:bg-superficie-1 transition disabled:opacity-50 whitespace-nowrap"
            >
              Usar original
            </button>
            <button
              onClick={handleSave}
              disabled={!rawSrc || saving}
              className="px-6 py-2.5 rounded-full bg-primary text-primary-foreground font-black text-xs uppercase tracking-wider disabled:opacity-50 transition whitespace-nowrap"
            >
              {saving ? "Salvando..." : "Salvar alterações"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
