import { AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import { GIRO_ACENTO, type FamiliaAcento } from "../../../src/components/Wrapped/acentos";

// A aurora do vídeo é a MESMA arte da tela do app, gerada pelo mesmo
// scripts/wrapped/aurora.sh — e os ângulos de matiz vêm de acentos.ts, do app.
// Nada aqui é uma cópia de valor: é por isso que o vídeo não diverge da tela.
//
// Ela deriva por escala, não desliza. Deslizar mostraria a emenda (a arte não
// é tileável em X) e um vídeo em loop custa 2,1 MB e traz emenda de
// compressão. O que a abertura pede do fundo é a troca de família nos cortes e
// a variação de força; o movimento é do personagem.

export const Aurora: React.FC<{
  familia: FamiliaAcento;
  /** 0 apaga, 1 é cheia. É com isto que o brilho sobe de 43 a 173. */
  forca?: number;
  /** Quanto a arte cresce do primeiro ao último quadro da sequência. */
  deriva?: number;
}> = ({ familia, forca = 1, deriva = 0.08 }) => {
  const quadro = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const escala = interpolate(quadro, [0, Math.max(1, durationInFrames - 1)], [1, 1 + deriva]);

  return (
    <AbsoluteFill className="overflow-hidden bg-wrapped-palco-fundo">
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{
          backgroundImage: `url(${staticFile("aurora-16x9.webp")})`,
          filter: `hue-rotate(${GIRO_ACENTO[familia]}deg)`,
          transform: `scale(${escala})`,
          opacity: forca,
        }}
      />
    </AbsoluteFill>
  );
};
