import { useEffect, useRef, useState } from "react";
import { ShoppingBag, Info, Sparkles, X, Plus, Trash2, ArrowUp, ArrowDown, ImagePlus, Loader2 } from "lucide-react";
import DOMPurify from "dompurify";
import { driveImg, driveImgWide } from "@/lib/api";
import { SmartImg } from "@/components/SmartImg";
import { uploadToDrive } from "@/lib/driveUpload";

// Botões "Shop", "Info" e "Visual" nos tópicos de Música/Álbum — material
// extra opcional que o jogador ativa na criação (Gestao.tsx) ou depois via
// Gestão > Editar Lançamentos (EditModal.tsx). Dados vivem em Extra_Musicas/
// Extra_Albuns (planilha principal), uma linha por Código único — ver
// backend/src/controllers/extraMaterialController.ts.

export interface ShopItem {
  foto: string;
  titulo: string;
}

export type VisualBloco =
  | { tipo: "imagem"; url: string }
  | { tipo: "texto"; conteudo: string }
  | { tipo: "html"; conteudo: string };

export interface ExtraMaterialData {
  shop: ShopItem[];
  info: string;
  arte: VisualBloco[];
}

export interface ExtraMaterialEditorValue {
  shopAtivo: boolean;
  shop: ShopItem[];
  infoAtivo: boolean;
  info: string;
  visualAtivo: boolean;
  arte: VisualBloco[];
}

export function emptyExtraMaterialEditorValue(): ExtraMaterialEditorValue {
  return { shopAtivo: false, shop: [], infoAtivo: false, info: "", visualAtivo: false, arte: [] };
}

export async function fetchExtraMaterial(
  codigoUnico: string,
  tipo: "musica" | "album",
): Promise<ExtraMaterialData> {
  const res = await fetch(`/api/gestao/extra?codigoUnico=${encodeURIComponent(codigoUnico)}&tipo=${tipo}`);
  const json = await res.json().catch(() => null);
  if (json?.ok && json.data) return { shop: json.data.shop || [], info: json.data.info || "", arte: json.data.arte || [] };
  return { shop: [], info: "", arte: [] };
}

export async function saveExtraMaterial(
  codigoUnico: string,
  tipo: "musica" | "album",
  value: Partial<ExtraMaterialData>,
): Promise<boolean> {
  const res = await fetch("/api/gestao/extra", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ codigoUnico, tipo, ...value }),
  });
  const json = await res.json().catch(() => null);
  return !!json?.ok;
}

// Busca o material extra do tópico atual — usado pelo Forum.tsx tanto pra
// decidir quais botões mostrar quanto pro conteúdo inline do "Visual" (ver
// abaixo), então precisa viver fora do componente dos botões.
export function useExtraMaterial(
  codigoUnico: string | null | undefined,
  tipo: "musica" | "album",
): ExtraMaterialData | null {
  const [data, setData] = useState<ExtraMaterialData | null>(null);

  useEffect(() => {
    // BUG REAL confirmado em produção (Shop do álbum DERBY mostrando
    // produtos do Follia): navegar rápido de um tópico pro outro dispara
    // um novo fetch antes do anterior terminar — sem essa flag `ignore`,
    // a resposta do tópico ANTERIOR podia chegar DEPOIS da resposta do
    // tópico atual (ordem de rede não é garantida) e sobrescrever o
    // estado com o Shop/Info/Arte errados, sem nenhum erro visível. Os
    // dados no backend sempre estiveram corretos (Extra_Albuns tem uma
    // linha própria por Código único) — o bug era só essa resposta
    // desatualizada vencendo a corrida no cliente.
    let ignore = false;
    setData(null);
    if (!codigoUnico) return;
    fetchExtraMaterial(codigoUnico, tipo).then((result) => {
      if (!ignore) setData(result);
    });
    return () => {
      ignore = true;
    };
  }, [codigoUnico, tipo]);

  return data;
}

// Renderização dos blocos de Visual (imagem/texto/HTML) — extraída pra ser
// reaproveitada tanto no popup do Shop/Info quanto no modo inline do Visual
// no corpo do tópico (ver Forum.tsx).
//
// Largura: sem bloco de HTML, o conteúdo fica centralizado numa coluna de
// leitura (max-w-2xl) — sem isso, um post só com imagem/texto ficava
// esticado feio na largura total do modo Visual. Com pelo menos um bloco de
// HTML, assume-se que a pessoa quer controlar o próprio layout, então usa
// 100% da largura disponível (ver Forum.tsx pra saber qual é o máximo).
export function VisualBlocosView({ arte }: { arte: VisualBloco[] }) {
  const temHtml = arte.some((b) => b.tipo === "html");
  return (
    <div className={temHtml ? "w-full" : "w-full max-w-2xl mx-auto"}>
      {arte.map((bloco, i) => {
        if (bloco.tipo === "imagem") {
          return (
            <img
              key={i}
              // driveImgWide (sem recorte quadrado) em vez de driveImg —
              // preserva a proporção original da arte (banners, pôsteres),
              // que antes saía cortada/distorcida pelo recorte "-p" do
              // driveImg. 1600px de largura pedida (ajustado por DPR) —
              // qualidade alta mesmo em telas retina, sem pesar demais.
              src={driveImgWide(bloco.url, 1600)}
              alt=""
              className="w-full h-auto block"
              loading="lazy"
            />
          );
        }
        if (bloco.tipo === "html") {
          // Sanitizado com DOMPurify antes de ir pro DOM — remove <script>,
          // atributos on*/javascript:, <iframe> etc., mas mantém tags
          // normais (div, img, a, b...) pra ainda dar pra fazer
          // embed/layout customizado como pedido.
          return (
            <div
              key={i}
              className="p-4 sm:p-6"
              dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(bloco.conteudo) }}
            />
          );
        }
        return (
          <p key={i} className="text-sm text-texto-principal-90 leading-relaxed whitespace-pre-wrap p-4 sm:p-6">
            {bloco.conteudo}
          </p>
        );
      })}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// VIEWER — botões no tópico + modais de Shop/Info
// ─────────────────────────────────────────────────────────────────────────
//
// O botão "Visual" não abre popup — ele troca o próprio conteúdo do tópico
// (ver Forum.tsx), mantendo sempre visíveis a capa e o título/artista. Por
// isso ele é controlado de fora (visualAtivo/onToggleVisual) em vez de ter
// um estado "aberto" próprio como Shop/Info.

export function ExtraMaterialButtons({
  data,
  titulo,
  artista,
  visualAtivo,
  onToggleVisual,
}: {
  data: ExtraMaterialData | null;
  // Mostrados fixos no topo da tela do Shop/Info — sem isso, ao abrir um
  // desses botões a pessoa perdia de vista em qual música/álbum estava, já
  // que a tela cobre 100% da tela do tópico.
  titulo?: string;
  artista?: string;
  visualAtivo?: boolean;
  onToggleVisual?: () => void;
}) {
  const [aberto, setAberto] = useState<"shop" | "info" | null>(null);

  if (!data) return null;

  const temShop = data.shop.length > 0;
  const temInfo = !!data.info.trim();
  const temVisual = data.arte.length > 0;
  if (!temShop && !temInfo && !temVisual) return null;

  return (
    <>
      <div className="flex items-center gap-2 flex-wrap">
        {temShop && (
          <button
            onClick={() => setAberto("shop")}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider bg-fundo-neutro-950-80 border border-linha-controle text-texto-secundario-3 hover:text-texto-esmeralda-400 hover:border-linha-esmeralda-500-30 transition-colors"
          >
            <ShoppingBag className="size-3.5" /> Shop
          </button>
        )}
        {temInfo && (
          <button
            onClick={() => setAberto("info")}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider bg-fundo-neutro-950-80 border border-linha-controle text-texto-secundario-3 hover:text-texto-esmeralda-400 hover:border-linha-esmeralda-500-30 transition-colors"
          >
            <Info className="size-3.5" /> Info
          </button>
        )}
        {temVisual && (
          <button
            onClick={onToggleVisual}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider border transition-colors ${
              visualAtivo
                ? "bg-fundo-esmeralda-500 text-black border-linha-esmeralda-500"
                : "bg-fundo-neutro-950-80 border-linha-controle text-texto-secundario-3 hover:text-texto-esmeralda-400 hover:border-linha-esmeralda-500-30"
            }`}
          >
            <Sparkles className="size-3.5" /> {visualAtivo ? "Voltar ao normal" : "Visual"}
          </button>
        )}
      </div>

      {aberto && (
        // Cartão tipo popup/bottom-sheet (mesmo padrão dos outros modais do
        // app) em vez de cobrir 100% da tela — no celular, um `inset-0` liso
        // parecia ter trocado de tela inteira; assim fica um popup em cima
        // do tópico tanto no desktop quanto no celular.
        <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center p-0 sm:p-6 bg-veu-80 backdrop-blur-sm">
          <div className="bg-fundo-neutro-950 border-t sm:border border-linha rounded-t-[1.75rem] sm:rounded-[1.75rem] w-full sm:max-w-2xl max-h-[92dvh] sm:max-h-[85dvh] flex flex-col shadow-2xl">
          <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-linha shrink-0">
            <div className="min-w-0">
              {/* Título/artista fixos — sem isso, a tela cheia do Shop/Info
                  não deixava claro de qual música/álbum era. */}
              {titulo && (
                <p className="text-sm font-black text-texto-principal truncate leading-tight">
                  {titulo}
                  {artista ? <span className="text-texto-secundario-4 font-bold"> · {artista}</span> : null}
                </p>
              )}
              <h2 className="text-[11px] font-black uppercase tracking-wider text-texto-esmeralda-400 flex items-center gap-1.5 mt-0.5">
                {aberto === "shop" && (
                  <>
                    <ShoppingBag className="size-3.5" /> Shop
                  </>
                )}
                {aberto === "info" && (
                  <>
                    <Info className="size-3.5" /> Info
                  </>
                )}
              </h2>
            </div>
            <button
              onClick={() => setAberto(null)}
              className="size-9 shrink-0 rounded-full bg-superficie-1 border border-linha grid place-items-center active:scale-90 transition-transform"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto">
            {aberto === "shop" && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 sm:p-6 max-w-3xl mx-auto">
                {data.shop.map((item, i) => (
                  <div key={i} className="bg-fundo-neutro-800-40 border border-linha rounded-2xl overflow-hidden">
                    <div className="aspect-square bg-fundo-neutro-900">
                      {item.foto && (
                        <SmartImg src={item.foto} size={600} alt={item.titulo} className="w-full h-full object-cover" />
                      )}
                    </div>
                    <div className="p-3 space-y-2">
                      <h3 className="text-xs font-black uppercase leading-tight">{item.titulo}</h3>
                      <button
                        onClick={(e) => e.preventDefault()}
                        className="w-full py-2 rounded-full bg-fundo-esmeralda-500 text-black text-[10px] font-black uppercase tracking-wider active:scale-95 transition-transform"
                      >
                        Comprar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {aberto === "info" && (
              <div className="max-w-2xl mx-auto p-4 sm:p-6">
                <p className="text-sm text-texto-principal-90 leading-relaxed whitespace-pre-wrap">{data.info}</p>
              </div>
            )}
          </div>
          </div>
        </div>
      )}
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// EDITOR — toggles + formulário, usado na criação (Gestao.tsx) e no
// retrofit (EditModal.tsx). Componente 100% controlado: quem usa decide
// quando persistir (na criação, só depois que o Código único existe).
// ─────────────────────────────────────────────────────────────────────────

function Toggle({ ativo, onToggle, label }: { ativo: boolean; onToggle: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="flex items-center gap-2.5 w-full min-h-11 py-1"
    >
      <span
        className={`relative w-10 h-6 rounded-full transition-colors shrink-0 ${ativo ? "bg-fundo-esmeralda-500" : "bg-superficie-2"}`}
      >
        <span
          className={`absolute top-0.5 size-5 rounded-full bg-white transition-transform ${ativo ? "translate-x-4" : "translate-x-0.5"}`}
        />
      </span>
      <span className="text-xs font-black uppercase tracking-wider">{label}</span>
    </button>
  );
}

function ImageUploadSlot({
  url,
  onUpload,
  folderType,
  // Contexto (artista/álbum ou música) pra nomear o arquivo no Drive de
  // forma rastreável — antes ia só o nome original do arquivo do celular
  // (ex: "IMG_2026.jpg"), sem nenhum jeito de auditar depois QUAL
  // artista/campanha gerou aquele upload. Reportado em produção: Shop do
  // álbum DERBY (Cowboy Fresh) mostrando imagens do Follia (Max Gorghan)
  // — causa exata não confirmada (jogador afirma ter seguido o fluxo
  // normal), mas sem nome rastreável no arquivo não dá nem pra auditar o
  // histórico de uploads do Drive se acontecer de novo.
  contexto,
  className,
}: {
  url: string;
  onUpload: (url: string) => void;
  folderType: "materiaisMusica" | "materiaisAlbum";
  contexto?: string;
  className?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [enviando, setEnviando] = useState(false);

  async function handleFile(file: File) {
    setEnviando(true);
    try {
      const nomeRastreavel = contexto
        ? `SHOP_${contexto.replace(/[^a-zA-Z0-9]+/g, "_")}_${Date.now()}_${file.name}`
        : undefined;
      const uploadedUrl = await uploadToDrive(file, folderType, nomeRastreavel);
      onUpload(uploadedUrl);
    } catch {
      // silencioso — o slot só fica sem imagem, dá pra tentar de novo
    } finally {
      setEnviando(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => inputRef.current?.click()}
      className={`relative bg-fundo-neutro-900 border border-linha rounded-xl overflow-hidden grid place-items-center ${className || "aspect-square"}`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
          e.target.value = "";
        }}
      />
      {enviando ? (
        <Loader2 className="size-5 animate-spin text-texto-esmeralda-400" />
      ) : url ? (
        <SmartImg src={url} size={400} alt="" className="w-full h-full object-cover" fallback={<ImagePlus className="size-6 text-texto-secundario-2" />} />
      ) : (
        <ImagePlus className="size-6 text-texto-secundario-2" />
      )}
    </button>
  );
}

export function ExtraMaterialEditor({
  value,
  onChange,
  folderType,
  contexto,
}: {
  value: ExtraMaterialEditorValue;
  onChange: (value: ExtraMaterialEditorValue) => void;
  folderType: "materiaisMusica" | "materiaisAlbum";
  // Artista/álbum (ou música) dono desse Shop/Visual — nomeia os arquivos
  // no Drive de forma rastreável (ver ImageUploadSlot acima).
  contexto?: string;
}) {
  const set = (patch: Partial<ExtraMaterialEditorValue>) => onChange({ ...value, ...patch });

  return (
    <div className="space-y-4">
      <div className="bg-fundo-neutro-800-40 border border-linha rounded-2xl p-4 space-y-3">
        <Toggle ativo={value.shopAtivo} onToggle={() => set({ shopAtivo: !value.shopAtivo })} label="Shop" />
        {value.shopAtivo && (
          <div className="space-y-3 pt-1">
            <p className="text-[11px] text-texto-secundario-4">
              Produtos exibidos como uma lojinha do material — foto, título e um botão "Comprar" ilustrativo (não leva a lugar nenhum).
            </p>
            {value.shop.map((item, i) => (
              <div key={i} className="flex gap-3 items-start bg-fundo-neutro-900-60 rounded-xl p-2.5">
                <ImageUploadSlot
                  url={item.foto}
                  folderType={folderType}
                  contexto={contexto}
                  className="size-16 shrink-0"
                  onUpload={(url) => {
                    const shop = [...value.shop];
                    shop[i] = { ...shop[i], foto: url };
                    set({ shop });
                  }}
                />
                <input
                  value={item.titulo}
                  onChange={(e) => {
                    const shop = [...value.shop];
                    shop[i] = { ...shop[i], titulo: e.target.value };
                    set({ shop });
                  }}
                  placeholder="Título do produto"
                  className="flex-1 min-w-0 min-h-11 bg-transparent border-b border-linha text-sm py-2 focus:outline-none focus:border-linha-esmeralda-500-50"
                />
                <button
                  type="button"
                  onClick={() => set({ shop: value.shop.filter((_, idx) => idx !== i) })}
                  aria-label="Remover produto"
                  className="size-11 shrink-0 grid place-items-center text-texto-secundario-2 hover:text-texto-vermelho-400 transition-colors"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => set({ shop: [...value.shop, { foto: "", titulo: "" }] })}
              className="flex items-center gap-1.5 min-h-11 text-xs font-bold text-texto-esmeralda-400"
            >
              <Plus className="size-3.5" /> Adicionar produto
            </button>
          </div>
        )}
      </div>

      <div className="bg-fundo-neutro-800-40 border border-linha rounded-2xl p-4 space-y-3">
        <Toggle ativo={value.infoAtivo} onToggle={() => set({ infoAtivo: !value.infoAtivo })} label="Info" />
        {value.infoAtivo && (
          <textarea
            value={value.info}
            onChange={(e) => set({ info: e.target.value })}
            placeholder="Descreva o material — informações, contexto, o que quiser detalhar..."
            className="w-full h-28 bg-fundo-neutro-900-60 border border-linha rounded-xl p-3 text-sm resize-none focus:outline-none focus:border-linha-esmeralda-500-50"
          />
        )}
      </div>

      <div className="bg-fundo-neutro-800-40 border border-linha rounded-2xl p-4 space-y-3">
        <Toggle ativo={value.visualAtivo} onToggle={() => set({ visualAtivo: !value.visualAtivo })} label="Visual" />
        {value.visualAtivo && (
          <div className="space-y-3 pt-1">
            <p className="text-[11px] text-texto-secundario-4">
              Monte uma página livre pro material — encartes, arte, o que quiser — empilhando blocos de imagem, texto ou HTML na ordem que quiser. Imagens são exibidas em alta resolução sem cortar/distorcer a proporção original. Se usar só blocos de imagem e texto (sem HTML), o conteúdo fica centralizado automaticamente pra não esticar feio na tela. Ao adicionar um bloco de HTML, o material passa a ocupar a largura toda disponível no modo Visual — hoje até ~900px em telas grandes (menos em celular) — então prefira medidas relativas (%, max-width) a pixels fixos pro seu HTML se ajustar em qualquer tamanho de tela. O bloco de HTML é renderizado como veio, sem edição visual — use pra embeds ou layout customizado.
            </p>
            {value.arte.map((bloco, i) => (
              <div key={i} className="bg-fundo-neutro-900-60 rounded-xl p-2.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase text-texto-secundario-2">
                    Bloco {i + 1} · {bloco.tipo === "imagem" ? "Imagem" : bloco.tipo === "html" ? "HTML" : "Texto"}
                  </span>
                  <div className="flex items-center">
                    <button
                      type="button"
                      disabled={i === 0}
                      onClick={() => {
                        const arte = [...value.arte];
                        [arte[i - 1], arte[i]] = [arte[i], arte[i - 1]];
                        set({ arte });
                      }}
                      className="size-11 grid place-items-center text-texto-secundario-2 hover:text-texto-principal disabled:opacity-20 transition-colors"
                    >
                      <ArrowUp className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={i === value.arte.length - 1}
                      onClick={() => {
                        const arte = [...value.arte];
                        [arte[i], arte[i + 1]] = [arte[i + 1], arte[i]];
                        set({ arte });
                      }}
                      className="size-11 grid place-items-center text-texto-secundario-2 hover:text-texto-principal disabled:opacity-20 transition-colors"
                    >
                      <ArrowDown className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => set({ arte: value.arte.filter((_, idx) => idx !== i) })}
                      aria-label="Remover bloco"
                      className="size-11 grid place-items-center text-texto-secundario-2 hover:text-texto-vermelho-400 transition-colors"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
                {bloco.tipo === "imagem" ? (
                  <ImageUploadSlot
                    url={bloco.url}
                    folderType={folderType}
                    contexto={contexto}
                    className="w-full aspect-video"
                    onUpload={(url) => {
                      const arte = [...value.arte];
                      arte[i] = { tipo: "imagem", url };
                      set({ arte });
                    }}
                  />
                ) : bloco.tipo === "html" ? (
                  <textarea
                    value={bloco.conteudo}
                    onChange={(e) => {
                      const arte = [...value.arte];
                      arte[i] = { tipo: "html", conteudo: e.target.value };
                      set({ arte });
                    }}
                    placeholder="<div>Cole ou escreva seu HTML aqui...</div>"
                    spellCheck={false}
                    className="w-full h-32 bg-fundo-neutro-950-60 border border-linha rounded-lg p-2.5 text-xs font-mono resize-none focus:outline-none focus:border-linha-esmeralda-500-50"
                  />
                ) : (
                  <textarea
                    value={bloco.conteudo}
                    onChange={(e) => {
                      const arte = [...value.arte];
                      arte[i] = { tipo: "texto", conteudo: e.target.value };
                      set({ arte });
                    }}
                    placeholder="Texto desse bloco..."
                    className="w-full h-20 bg-fundo-neutro-950-60 border border-linha rounded-lg p-2.5 text-sm resize-none focus:outline-none focus:border-linha-esmeralda-500-50"
                  />
                )}
              </div>
            ))}
            <div className="flex gap-3 flex-wrap">
              <button
                type="button"
                onClick={() => set({ arte: [...value.arte, { tipo: "imagem", url: "" }] })}
                className="flex items-center gap-1.5 min-h-11 text-xs font-bold text-texto-esmeralda-400"
              >
                <Plus className="size-3.5" /> Bloco de imagem
              </button>
              <button
                type="button"
                onClick={() => set({ arte: [...value.arte, { tipo: "texto", conteudo: "" }] })}
                className="flex items-center gap-1.5 min-h-11 text-xs font-bold text-texto-esmeralda-400"
              >
                <Plus className="size-3.5" /> Bloco de texto
              </button>
              <button
                type="button"
                onClick={() => set({ arte: [...value.arte, { tipo: "html", conteudo: "" }] })}
                className="flex items-center gap-1.5 min-h-11 text-xs font-bold text-texto-esmeralda-400"
              >
                <Plus className="size-3.5" /> Bloco de HTML
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
