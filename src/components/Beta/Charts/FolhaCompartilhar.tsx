import { useEffect, useState } from "react";
import { Download, Link2, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Folha } from "@/components/Beta/Folha";
import { ScrollRow } from "@/components/ScrollRow";
import { gerarCartao, type DadosCartao, type FormatoCartao } from "@/lib/beta/cartaoChart";
import { PilulaBeta } from "./ChartsListaBeta";

const FORMATOS: { id: FormatoCartao; rotulo: string; postar: string }[] = [
  { id: "feed", rotulo: "Feed (4:5)", postar: "Postar no Feed" },
  { id: "stories", rotulo: "Stories (9:16)", postar: "Postar nos Stories" },
];

type Gerado = { chave: string; formato: FormatoCartao; blob: Blob; url: string };

/** Folha "Compartilhar" (spec 6.22): prévia do cartão, postar, baixar e copiar link. */
export function FolhaCompartilhar({
  aberto,
  dados,
  linkChart,
  aoPostar,
  aoFechar,
}: {
  aberto: boolean;
  dados: DadosCartao;
  linkChart: string;
  aoPostar: (img: Blob, f: FormatoCartao) => void;
  aoFechar: () => void;
}) {
  const [formato, setFormato] = useState<FormatoCartao>("feed");
  const [gerado, setGerado] = useState<Gerado | null>(null);
  const [falhou, setFalhou] = useState(false);

  // Pela chave (conteúdo), não pela referência: um `dados` novo a cada render
  // não regera o cartão em laço.
  const chave = JSON.stringify(dados);

  useEffect(() => {
    if (!aberto) return;
    let vivo = true;
    setFalhou(false);
    gerarCartao(dados, formato)
      .then((blob) => {
        if (!vivo) return;
        setGerado({ chave, formato, blob, url: URL.createObjectURL(blob) });
      })
      .catch(() => vivo && setFalhou(true));
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `dados` entra pela `chave`
  }, [aberto, chave, formato]);

  // Solta o object URL anterior quando troca (e ao desmontar).
  useEffect(() => {
    if (!gerado) return;
    return () => URL.revokeObjectURL(gerado.url);
  }, [gerado]);

  const atual = gerado && gerado.chave === chave && gerado.formato === formato ? gerado : null;
  const opcao = FORMATOS.find((f) => f.id === formato)!;

  const copiarLink = async () => {
    try {
      await navigator.clipboard.writeText(new URL(linkChart, window.location.origin).href);
      toast("Link copiado");
    } catch {
      toast("Não deu para copiar o link");
    }
  };

  const botao =
    "min-w-0 w-full h-11 px-3 rounded-full flex items-center justify-center gap-2 text-sm font-semibold transition active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none";

  return (
    <Folha aberto={aberto} titulo="Compartilhar" aoFechar={aoFechar}>
      {(fechar) => (
        <div className="space-y-3">
          <ScrollRow rotulo="Formato" selecionado={formato}>
            {FORMATOS.map((f) => (
              <PilulaBeta key={f.id} id={f.id} ativa={f.id === formato} aoEscolher={() => setFormato(f.id)}>
                {f.rotulo}
              </PilulaBeta>
            ))}
          </ScrollRow>

          <div
            className={`mx-auto w-full max-w-[16rem] rounded-2xl overflow-hidden bg-muted grid place-items-center ${
              formato === "feed" ? "aspect-[4/5]" : "aspect-[9/16]"
            }`}
          >
            {atual ? (
              <img src={atual.url} alt="Prévia do cartão" className="w-full h-full object-contain" />
            ) : falhou ? (
              <span className="px-4 text-center text-sm text-muted-foreground">Não deu para gerar o cartão.</span>
            ) : (
              <Loader2 className="size-6 shrink-0 animate-spin text-muted-foreground" aria-label="Gerando cartão" />
            )}
          </div>

          <button
            type="button"
            disabled={!atual}
            onClick={() => {
              if (!atual) return;
              const { blob, formato: f } = atual;
              fechar(() => aoPostar(blob, f));
            }}
            className={`${botao} bg-primary text-primary-foreground`}
          >
            <Send className="size-4 shrink-0" />
            <span className="truncate">{opcao.postar}</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <a
              href={atual?.url}
              download="empire-chart.png"
              aria-disabled={!atual}
              className={`${botao} bg-muted text-foreground ${atual ? "" : "opacity-50 pointer-events-none"}`}
            >
              <Download className="size-4 shrink-0" />
              <span className="truncate">Baixar imagem</span>
            </a>
            <button type="button" onClick={copiarLink} className={`${botao} bg-muted text-foreground`}>
              <Link2 className="size-4 shrink-0" />
              <span className="truncate">Copiar link</span>
            </button>
          </div>
        </div>
      )}
    </Folha>
  );
}
