import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";

interface AtividadeItem {
  jogador: string;
  titulo: string;
  tipo: "musica" | "video" | "album";
}

const TIPO_VERBO: Record<AtividadeItem["tipo"], string> = {
  musica: "comentou em",
  video: "comentou em",
  album: "comentou no álbum",
};

// Texto corrido com os últimos comentários do Fórum — "fulano comentou em
// tal coisa". Lê de /api/forum/atividade-recente (últimas linhas das abas
// de comentário reais, não de REGISTRO — essa é zerada toda semana pro
// recálculo dos charts, não serviria de histórico).
export function ActivityTicker({
  aparencia = "padrao",
  className,
}: {
  /** "prototipo": linha única em cartão --p-surface (Início do Beta, fase V). */
  aparencia?: "padrao" | "prototipo";
  className?: string;
} = {}) {
  const [itens, setItens] = useState<AtividadeItem[]>([]);

  useEffect(() => {
    let alive = true;
    function load() {
      fetch("/api/forum/atividade-recente")
        .then((r) => r.json())
        .then((json) => {
          if (alive && json?.success) setItens(json.data || []);
        })
        .catch(() => {});
    }
    load();
    // Só recarrega com a aba visível (cada chamada lê o D1, que tem limite
    // diário no plano gratuito) e atualiza na hora ao voltar pra ela.
    const visivel = () => document.visibilityState === "visible";
    const interval = setInterval(() => {
      if (visivel()) load();
    }, 60_000);
    const aoMudarVisibilidade = () => {
      if (visivel()) load();
    };
    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    return () => {
      alive = false;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
    };
  }, []);

  if (itens.length === 0) return null;

  if (aparencia === "prototipo") {
    // Protótipo: uma linha 12,5 px muted em cartão (raio 10, padding 8×12),
    // com o sino no começo; os itens continuam passando (marquee).
    return (
      <div
        className={`flex min-w-0 items-center gap-2 overflow-hidden rounded-[10px] bg-[var(--p-surface)] px-3 py-2 text-[12.5px] text-[var(--p-muted)] ${className ?? ""}`}
        aria-label="Atividade recente"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-3.5 shrink-0">
          <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
        </svg>
        <div className="min-w-0 flex-1 overflow-hidden">
          <div className="flex w-max animate-marquee" style={{ animationDuration: `${Math.max(itens.length * 6, 20)}s` }}>
            {[0, 1].map((k) => (
              <div key={k} className="flex shrink-0 items-center gap-1.5 pr-1.5 whitespace-nowrap" aria-hidden={k === 1 || undefined}>
                {itens.map((item, i) => (
                  <span key={i}>
                    {item.jogador} {TIPO_VERBO[item.tipo]} {item.titulo}
                    <span className="px-1.5">·</span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const linha = (
    <div className="flex items-center gap-8 shrink-0 pr-8">
      {itens.map((item, i) => (
        <span key={i} className="flex items-center gap-2 text-xs text-muted-foreground whitespace-nowrap">
          <span className="font-bold text-foreground">{item.jogador}</span>
          <span>{TIPO_VERBO[item.tipo]}</span>
          <span className="font-bold text-primary">{item.titulo}</span>
          <span className="text-muted-foreground/30 ml-6">•</span>
        </span>
      ))}
    </div>
  );

  return (
    <div className="mt-3 mb-8 -mx-4 px-4 overflow-hidden">
      <div className="flex items-center gap-2 mb-2">
        <MessageCircle className="size-3 text-muted-foreground/50" aria-hidden="true" />
        <span className="text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground/50">
          Atividade recente
        </span>
      </div>
      <div
        className="flex w-max animate-marquee"
        // Duração proporcional à quantidade de itens — fixa em segundos
        // (ex: 30s pra sempre), a passagem ficava rápida demais quando
        // tinha poucos comentários e lenta demais quando tinha muitos,
        // porque a distância percorrida muda mas o tempo não. 6s por item
        // mantém a velocidade de leitura sempre parecida.
        style={{ animationDuration: `${Math.max(itens.length * 6, 20)}s` }}
      >
        {linha}
        {linha}
      </div>
    </div>
  );
}
