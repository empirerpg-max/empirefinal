import { AbsoluteFill, useCurrentFrame } from "remotion";
import { kf, mola, passo, prender, semente } from "./curvas";

// As peças que levam o olho de uma cena para a outra.
//
// A regra que faltava, do kit que o dono trouxe: **transição é objeto, não
// corte**. Uma peça entrega a seguinte através de uma forma — uma faixa que
// varre, uma cor que inunda, um ponto que cresce até virar o fundo. Corte seco
// só no tempo forte, e no máximo duas vezes na peça inteira.
//
// A montagem anterior tinha 29 cortes secos e nenhuma forma de passagem. É a
// diferença entre uma peça montada e uma sequência de slides.

/**
 * A faixa que varre o quadro na diagonal e, ao passar, troca o que está atrás.
 *
 * É a transição principal da referência: uma pincelada branca de borda rasgada
 * que cruza a tela em quatro ou cinco quadros levando a cena seguinte consigo.
 */
export const Varredura: React.FC<{
  de: number;
  duracao: number;
  cor: string;
  /** Graus. 0 varre da esquerda para a direita; 20 dá a diagonal da referência. */
  angulo?: number;
  children?: React.ReactNode;
}> = ({ de, duracao, cor, angulo = 18, children }) => {
  const q = useCurrentFrame();
  const avanco = passo(q, de, de + duracao);
  if (avanco <= 0) return null;
  if (avanco >= 1) return <>{children}</>;
  // A faixa tem 42% da largura da tela e cruza de fora a fora. Larga demais,
  // ela vira um quadro chapado no meio da passagem — foi o que a folha de
  // contato mostrou: cenas inteiras em que só se via a cor.
  const x = kf([[0, -60], [1, 118]])(avanco);
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      {children ? (
        <AbsoluteFill style={{ clipPath: `polygon(${x + 6}% 0, 200% 0, 200% 100%, ${x - 14}% 100%)` }}>
          {children}
        </AbsoluteFill>
      ) : null}
      <div
        style={{
          position: "absolute",
          top: "-25%",
          bottom: "-25%",
          left: `${x - 20}%`,
          width: "42%",
          background: cor,
          transform: `rotate(${angulo}deg)`,
          // A borda rasgada: a faixa não é um retângulo limpo.
          clipPath: "polygon(8% 0, 100% 0, 92% 100%, 0 100%)",
        }}
      />
    </AbsoluteFill>
  );
};

/**
 * A cor que cresce de um ponto até tomar a tela — o "flood" da referência.
 *
 * Entrega a cena seguinte sem corte: o que cresce JÁ É o fundo dela.
 */
export const Inundacao: React.FC<{
  de: number;
  duracao: number;
  cor: string;
  origem?: [number, number];
  children?: React.ReactNode;
}> = ({ de, duracao, cor, origem = [50, 50], children }) => {
  const q = useCurrentFrame();
  const avanco = passo(q, de, de + duracao);
  if (avanco <= 0) return null;
  // Uma mola seca: a cor salta e assenta, em vez de crescer parelho.
  const raio = mola(avanco * 1.6, 11, 0.9) * 150;
  return (
    <AbsoluteFill
      style={{
        background: cor,
        clipPath: `circle(${raio}% at ${origem[0]}% ${origem[1]}%)`,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

/** Estilhaços que saem de um ponto e desaceleram — o impacto tem detrito. */
export const Estilhacos: React.FC<{
  de: number;
  duracao: number;
  cores: string[];
  quantos?: number;
  origem?: [number, number];
}> = ({ de, duracao, cores, quantos = 26, origem = [50, 50] }) => {
  const q = useCurrentFrame();
  const avanco = passo(q, de, de + duracao);
  if (avanco <= 0 || avanco >= 1) return null;
  const sorte = semente(7);
  const pecas = Array.from({ length: quantos }, (_, i) => {
    const giro = sorte() * Math.PI * 2;
    const forca = 22 + sorte() * 46;
    const tamanho = 6 + sorte() * 22;
    // Desacelera: anda muito no começo e quase nada no fim.
    const d = 1 - Math.pow(1 - avanco, 2.4);
    return {
      i,
      x: origem[0] + Math.cos(giro) * forca * d,
      y: origem[1] + Math.sin(giro) * forca * d,
      tamanho,
      cor: cores[i % cores.length],
      giro: giro * 57 + avanco * 320,
      sumindo: prender(1 - Math.pow(avanco, 2.2)),
    };
  });
  return (
    <AbsoluteFill>
      {pecas.map((p) => (
        <div
          key={p.i}
          style={{
            position: "absolute",
            left: `${p.x}%`,
            top: `${p.y}%`,
            width: p.tamanho,
            height: p.tamanho * 0.42,
            background: p.cor,
            opacity: p.sumindo,
            transform: `translate(-50%,-50%) rotate(${p.giro}deg)`,
          }}
        />
      ))}
    </AbsoluteFill>
  );
};

/** Linhas de velocidade: o fundo que diz que alguma coisa está muito rápida. */
export const LinhasVelocidade: React.FC<{ forca?: number; cor?: string; passoDoTempo?: number }> = ({
  forca = 1,
  cor = "var(--wrapped-texto)",
  passoDoTempo = 0,
}) => {
  const sorte = semente(23);
  const riscos = Array.from({ length: 48 }, (_, i) => ({
    i,
    x: sorte() * 100,
    largura: 1 + sorte() * 3,
    altura: 18 + sorte() * 70,
    // Correm: cada risco anda na vertical conforme o quadro passa.
    y: ((sorte() * 140 + passoDoTempo * (3 + sorte() * 9)) % 160) - 30,
    forca: 0.1 + sorte() * 0.5,
  }));
  return (
    <AbsoluteFill style={{ opacity: forca }}>
      {riscos.map((r) => (
        <div
          key={r.i}
          style={{
            position: "absolute",
            left: `${r.x}%`,
            top: `${r.y}%`,
            width: r.largura,
            height: `${r.altura}%`,
            background: cor,
            opacity: r.forca,
          }}
        />
      ))}
    </AbsoluteFill>
  );
};

/** O impacto em tela cheia: a estrela de luz que a referência dá no acerto. */
export const Impacto: React.FC<{ de: number; duracao: number; cor: string }> = ({ de, duracao, cor }) => {
  const q = useCurrentFrame();
  const avanco = passo(q, de, de + duracao);
  if (avanco <= 0 || avanco >= 1) return null;
  const tamanho = mola(avanco * 2.2, 20, 0.7) * 150;
  const sumindo = prender(1 - Math.pow(avanco, 1.5));
  return (
    <AbsoluteFill className="items-center justify-center" style={{ opacity: sumindo }}>
      {[0, 45, 90, 135].map((g) => (
        <div
          key={g}
          style={{
            position: "absolute",
            width: `${tamanho * 1.7}%`,
            height: `${Math.max(0.6, 7 - avanco * 6)}%`,
            background: `linear-gradient(90deg, transparent, ${cor} 22%, ${cor} 78%, transparent)`,
            transform: `rotate(${g}deg)`,
          }}
        />
      ))}
      <div
        style={{
          position: "absolute",
          width: `${tamanho * 0.5}%`,
          aspectRatio: "1",
          borderRadius: "50%",
          background: cor,
          filter: "blur(14px)",
        }}
      />
    </AbsoluteFill>
  );
};
