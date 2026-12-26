import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Copy, Download, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Folha } from "@/components/Beta/Folha";
import { canvasParaBlob, desenharCartao, nomeArquivoCartao, type DadosCartao, type FormatoCartao } from "@/lib/compartilhar/cartao";
import { fecharCamadasEDepois } from "@/hooks/useHistoryOverlay";
import { uploadToDrive } from "@/lib/driveUpload";
import { PostarComo } from "./PostarComo";

/** Rascunho que o Social lê ao abrir o composer por "Postar" (sessionStorage; só o Beta grava). */
export const CHAVE_RASCUNHO_COMPARTILHAR = "empireCompartilharRascunho";

/**
 * Folha "Compartilhar" (spec 6.22): cartão Feed/Stories desenhado no aparelho, com Postar (abre o
 * composer do Social com a imagem), Baixar e Copiar link. `dados` null = fechada; quem hospeda guarda o
 * estado. Camada nova por cima (useHistoryOverlay via Folha): voltar fecha só ela.
 *
 * `desenhar` troca o cartão padrão por outro desenho (a cena do Wrapped); `dados` segue dando o nome do
 * arquivo. `sobreCamadas`: aberta por cima de outra camada, então Postar fecha todas.
 * `postarComo`: o artista do cartão, que já vem escolhido em "Postar como" quando é um perfil da pessoa.
 * Compartilhar é sempre no Social do app: nada aqui abre outro aplicativo (dono, 24/12).
 */
export function FolhaCompartilhar({
  dados: recebidos,
  link,
  aoFechar,
  desenhar = desenharCartao,
  sobreCamadas = false,
  postarComo = recebidos?.artista,
}: {
  dados: DadosCartao | null;
  link?: string;
  aoFechar: () => void;
  desenhar?: (dados: DadosCartao, formato: FormatoCartao, canvas: HTMLCanvasElement) => Promise<boolean>;
  sobreCamadas?: boolean;
  postarComo?: string;
}) {
  const navigate = useNavigate();
  // Há tela que monta `dados` a cada render (a de lançamento, com a música tocando): só o conteúdo diz se o cartão mudou.
  const chave = JSON.stringify(recebidos);
  const dados = useMemo<DadosCartao | null>(() => JSON.parse(chave), [chave]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [formato, setFormato] = useState<FormatoCartao>("feed");
  const [pronto, setPronto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [como, setComo] = useState<string | null>(null);
  // Cada cartão começa no perfil do artista dele, e não na escolha do cartão anterior.
  useEffect(() => setComo(null), [dados]);

  useEffect(() => {
    if (!dados) return;
    let vivo = true;
    setPronto(false);
    // O canvas só existe depois do primeiro commit da folha.
    const t = window.setTimeout(() => {
      if (!canvas.current) return;
      void desenhar(dados, formato, canvas.current).then((ok) => {
        if (vivo) setPronto(ok);
      });
    }, 30);
    return () => {
      vivo = false;
      window.clearTimeout(t);
    };
  }, [dados, formato, desenhar]);

  const gerar = async (): Promise<Blob | null> => {
    const b = canvas.current ? await canvasParaBlob(canvas.current) : null;
    if (!b) toast.error("Não foi possível gerar a imagem agora.");
    return b;
  };

  const baixar = async () => {
    if (!dados || !pronto || ocupado) return;
    const b = await gerar();
    if (!b) return;
    const url = URL.createObjectURL(b);
    const a = document.createElement("a");
    a.href = url;
    a.download = nomeArquivoCartao(dados, formato);
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const copiar = async () => {
    const alvo = link || window.location.href;
    try {
      await navigator.clipboard.writeText(alvo.startsWith("/") ? window.location.origin + alvo : alvo);
      toast.success("Link copiado");
    } catch {
      toast.error("Não foi possível copiar o link.");
    }
  };

  return (
    <Folha aberto={!!dados} titulo="Compartilhar" aoFechar={aoFechar} movimento="beta" alturaMax="max-h-[92dvh]">
      {(fechar) => {
        const postar = async () => {
          if (!dados || !pronto || ocupado || !como) return;
          setOcupado(true);
          try {
            const b = await gerar();
            if (!b) return;
            const arq = new File([b], nomeArquivoCartao(dados, formato), { type: "image/png" });
            const url = await uploadToDrive(arq, "socialPosts");
            sessionStorage.setItem(CHAVE_RASCUNHO_COMPARTILHAR, JSON.stringify({ url, formato, como }));
            const ir = () => void navigate({ to: "/social", search: { novo: 1 } as never });
            if (sobreCamadas) fecharCamadasEDepois(ir);
            else fechar(ir);
          } catch {
            toast.error("Não deu pra enviar a imagem. Tenta de novo.");
          } finally {
            setOcupado(false);
          }
        };
        const botao = "flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-full px-3 text-sm font-bold disabled:opacity-50";
        return (
          <div className="flex flex-col gap-3 px-4 pb-4" data-compartilhar>
            <div role="tablist" aria-label="Formato" className="flex gap-2">
              {(["feed", "stories"] as const).map((f) => (
                <button
                  key={f}
                  role="tab"
                  aria-selected={formato === f}
                  onClick={() => setFormato(f)}
                  className={`min-h-11 min-w-0 flex-1 truncate rounded-full px-3 text-sm font-bold ${formato === f ? "bg-foreground text-background" : "bg-superficie-2"}`}
                >
                  {f === "feed" ? "Feed" : "Stories"}
                </button>
              ))}
            </div>
            <div className="grid place-items-center">
              <canvas ref={canvas} data-cartao-canvas className="max-h-[42dvh] w-auto max-w-full rounded-2xl bg-superficie-2" aria-label="Prévia do cartão" />
            </div>
            <PostarComo sugerido={postarComo} como={como} aoEscolher={setComo} />
            <div className="flex flex-wrap gap-2">
              <button disabled={!pronto || ocupado || !como} onClick={() => void postar()} className={`${botao} basis-full bg-destaque text-sobre-destaque`}>
                {ocupado ? <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" /> : <Send className="size-4 shrink-0" aria-hidden="true" />}
                <span className="truncate">Postar</span>
              </button>
              <button disabled={!pronto || ocupado} onClick={() => void baixar()} className={`${botao} bg-superficie-2`}>
                <Download className="size-4 shrink-0" aria-hidden="true" />
                <span className="truncate">Baixar</span>
              </button>
              <button onClick={() => void copiar()} className={`${botao} bg-superficie-2`}>
                <Copy className="size-4 shrink-0" aria-hidden="true" />
                <span className="truncate">Copiar link</span>
              </button>
            </div>
          </div>
        );
      }}
    </Folha>
  );
}
