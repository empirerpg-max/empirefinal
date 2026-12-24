// O palco do Wrapped: a aurora iridescente das referências, e o grão por cima.
//
// A aurora NÃO é um borrão de manchas coloridas sobrepostas, que foi a primeira
// tentativa aqui e saiu lavada. Medindo as 33 cenas por nível de luminância
// (docs/wrapped/analise-ffmpeg-referencias.md), é uma RAMPA DE COR sobre um
// campo suave: cada nível tem uma cor fixa — preto, violeta escuro, verde,
// oliva, âmbar, uma faixa fina de coral vivo, violeta, azul, ciano, branco.
// Misturar cor por transparência dá cinza; mapear níveis dá as bandas.
//
// Por isso a arte vem pronta de `scripts/wrapped/aurora.sh`, o mesmo gerador
// que produz o fundo dos vídeos da cerimônia: o app e a premiação mostram
// literalmente a mesma aurora, em vez de duas imitações que divergem. São 12 KB
// em WebP, e só esta tela os carrega.
//
// A família de cor sai de um giro de matiz sobre a mesma arte, que é como as
// referências variam de cena para cena mantendo a estrutura.
//
// A arte é uma FAIXA larga e baixa, não um retrato: a aurora ocupa o alto da
// peça e dissolve antes do texto, e uma faixa cabe nesse lugar em qualquer
// altura de cartão sem precisar escolher que pedaço de um retrato mostrar —
// a primeira versão recortava o topo de uma arte vertical e calhava de pegar
// justo a região escura dela.
//
// A altura da faixa é FIXA, não uma fração da peça. Nas referências a aurora
// ocupa ~15% de uma cena de 1920px; a mesma fração num cartão de 250px some, e
// uma faixa grande demais engole o cartão. Fixa em 88px, a arte aparece em
// qualquer peça e o conteúdo sempre tem onde começar — quem reserva esse
// espaço é cada peça, com o padding de topo.
import { type FamiliaAcento } from "./acentos";
import { cn } from "@/lib/utils";

/** Quanto girar o matiz da arte base (que nasce na família coral/violeta). */
const GIRO: Record<FamiliaAcento, number> = {
  coral: 0,
  violeta: 42,
  ambar: 196,
  verde: 272,
};

// O grão das referências, em turbulência SVG: fecha as faixas do gradiente e
// tira o ar de degradê liso. Fica em CSS, e não na imagem, para não borrar
// quando a arte é esticada e para a arte comprimir melhor.
const GRAO =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23g)' opacity='0.5'/%3E%3C/svg%3E\")";

export function Aurora({
  acento,
  className,
}: {
  acento: FamiliaAcento;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}
    >
      <div
        className="absolute left-0 top-0 h-[88px] w-full bg-cover bg-center opacity-[0.95]"
        style={{
          backgroundImage: "url(/wrapped/aurora.webp)",
          filter: `hue-rotate(${GIRO[acento]}deg)`,
          // A aurora vive em cima e tem de acabar ANTES do texto. A medição por
          // faixa deu Y 85–94 no terço de cima e 53–62 onde o texto mora: nas
          // referências nenhum texto cai sobre a parte clara. Deixá-la cobrir a
          // peça inteira pôs o título coral em cima da banda coral, e ele quase
          // sumiu — por isso ela dissolve cedo, e as peças reservam o topo.
          maskImage: "linear-gradient(to bottom, #000 0%, #000 44%, transparent 100%)",
          WebkitMaskImage: "linear-gradient(to bottom, #000 0%, #000 44%, transparent 100%)",
        }}
      />
      <div
        className="absolute inset-0 opacity-[0.14] mix-blend-overlay"
        style={{ backgroundImage: GRAO, backgroundSize: "160px 160px" }}
      />
    </div>
  );
}

/** A folha escura onde uma cena do Wrapped acontece. */
export function Palco({
  acento,
  className,
  children,
}: {
  acento: FamiliaAcento;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("relative overflow-hidden bg-wrapped-palco", className)}>
      <Aurora acento={acento} />
      <div className="relative">{children}</div>
    </div>
  );
}
