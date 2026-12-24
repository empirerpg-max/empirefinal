import { AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import { GIRO_ACENTO, type FamiliaAcento } from "../../../src/components/Wrapped/acentos";

/**
 * A cena do Wrapped: fundo quase preto, aurora vazando pelas bordas, conteúdo
 * no escuro do meio, rodapé fixo.
 *
 * Isto é a leitura corrigida das 33 referências. A primeira montagem pôs a
 * aurora cobrindo a tela inteira com o logo pequeno no meio, e ficou sem
 * parecença nenhuma com elas. Olhando a folha de contato das 33, o sistema é
 * outro:
 *
 * - O fundo é quase preto frio, nunca #000 (os medidos vão de #04060a a
 *   #212123; o app chama isso de --wrapped-palco-fundo).
 * - A aurora é MOLDURA: ela vaza pelas margens e o miolo é escurecido, porque
 *   é no escuro que o texto mora. Cobrir tudo com ela apaga o texto e some com
 *   a identidade.
 * - A luminância média das 33 é 74,6, numa faixa estreita de 47 a 97. É
 *   proposital: cenas vizinhas com brilho parecido deixam cortar rápido sem
 *   dar flash no olho. Uma cena clara demais quebra isso — e a primeira
 *   montagem terminava em 173.
 * - Um acento por bloco pinta título, número e rodapé; o resto é branco quase
 *   puro.
 * - A saturação fica BAIXA na moldura. A aurora tem a rampa inteira de cor, e
 *   num anel estreito ela mostra todo o espectro de uma vez — vira fita de
 *   teste. Nas 33, cada cena tem uma família dominante, não um arco-íris.
 */
export const Cena: React.FC<{
  familia: FamiliaAcento;
  /** Quanto a aurora avança para dentro, de 0 (só a borda) a 1 (quase tudo). */
  avanco?: number;
  /** 0 a 1. A luminância da cena; as 33 vivem entre 0,45 e 0,75. */
  luz?: number;
  rodape?: string;
  children?: React.ReactNode;
}> = ({ familia, avanco = 0.25, luz = 0.6, rodape = "EMPIRE HUB · WRAPPED 2026", children }) => {
  const quadro = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const escala = interpolate(quadro, [0, Math.max(1, durationInFrames - 1)], [1, 1.05]);
  // O miolo escuro começa onde a aurora para de avançar.
  const miolo = Math.round(18 + avanco * 44);

  return (
    <AbsoluteFill className="overflow-hidden bg-wrapped-palco-fundo">
      <div
        className="absolute inset-[-8%] bg-no-repeat"
        style={{
          backgroundImage: `url(${staticFile("aurora-16x9.webp")})`,
          backgroundSize: "cover",
          // `grayscale` + `sepia` colapsam a rampa inteira numa faixa só de matiz;
          // o `hue-rotate` então leva essa faixa para a família do acento. Sem
          // isso a moldura mostra o espectro todo de uma vez e vira fita de
          // teste — nas 33 referências cada cena tem UMA família dominante.
          filter:
            `grayscale(1) sepia(1) hue-rotate(${GIRO_ACENTO[familia] + 318}deg) ` +
            `saturate(${1.7 + luz * 0.9}) brightness(${0.5 + luz * 0.8}) contrast(1.1)`,
          transform: `scale(${escala})`,
        }}
      />
      {/* O miolo escuro: é ele que devolve o fundo quase preto onde o texto
          mora, e deixa a aurora só nas margens. */}
      <AbsoluteFill
        style={{
          background:
            `radial-gradient(ellipse 72% 78% at 50% 48%, ` +
            `var(--wrapped-palco-fundo) 0%, ` +
            `var(--wrapped-palco-fundo) ${miolo}%, ` +
            `color-mix(in srgb, var(--wrapped-palco-fundo) 72%, transparent) ${miolo + 22}%, ` +
            `transparent 100%)`,
        }}
      />
      <AbsoluteFill className="px-[7%] py-[5%]">{children}</AbsoluteFill>
      <div className="absolute inset-x-0 bottom-[3.2%] flex items-center justify-center gap-3">
        <span
          className="text-wrapped-texto-fraco"
          style={{ fontSize: 22, letterSpacing: "0.22em", fontWeight: 600 }}
        >
          {rodape}
        </span>
      </div>
    </AbsoluteFill>
  );
};
