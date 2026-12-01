import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
import { LoadErrorState } from "@/components/LoadErrorState";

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
// `variante="faixa"` (padrão) é a faixa rolando do Início de hoje;
// `variante="linha"` é a linha única do Para você do Beta (protótipo:
// "🔔 a · b · c" cortado com "…"), com esqueleto e erro próprios.
export function ActivityTicker({ variante = "faixa" }: { variante?: "faixa" | "linha" }) {
  const [itens, setItens] = useState<AtividadeItem[]>([]);
  // Só a linha do Beta mostra o estado; a faixa de hoje continua só com `itens`.
  const [estado, setEstado] = useState<"carregando" | "ok" | "erro">("carregando");
  const [vez, setVez] = useState(0);

  useEffect(() => {
    let alive = true;
    function load() {
      fetch("/api/forum/atividade-recente")
        .then((r) => r.json())
        .then((json) => {
          if (alive && json?.success) setItens(json.data || []);
          // Uma recarga (a cada 60 s) que falha não apaga o que já apareceu.
          if (alive) setEstado((e) => (json?.success || e === "ok" ? "ok" : "erro"));
        })
        .catch(() => {
          if (alive) setEstado((e) => (e === "ok" ? "ok" : "erro"));
        });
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
  }, [vez]);

  if (variante === "linha") {
    if (estado === "carregando" && itens.length === 0) {
      return (
        <div
          data-estado="carregando"
          aria-hidden="true"
          className="mx-4 mt-[18px] h-[34px] rounded-[10px] bg-superficie-1 animate-pulse"
        />
      );
    }
    if (estado === "erro") {
      return (
        <div data-estado="erro" className="mx-4 mt-[18px]">
          <LoadErrorState
            compacto
            onRetry={() => {
              setEstado("carregando");
              setVez((v) => v + 1);
            }}
          />
        </div>
      );
    }
    if (itens.length === 0) return null;
    const texto = itens.map((i) => `${i.jogador} ${TIPO_VERBO[i.tipo]} ${i.titulo}`).join(" · ");
    return (
      <p
        data-estado="ok"
        title={texto}
        className="mx-4 mt-[18px] truncate rounded-[10px] bg-superficie-1 px-3 py-2 text-xs text-texto-secundario"
      >
        <span aria-hidden="true">🔔 </span>
        {texto}
      </p>
    );
  }

  if (itens.length === 0) return null;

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
