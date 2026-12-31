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
  /**
   * 0 é a cena mais escura, 1 a mais clara. É com isto que o brilho sobe de 43
   * a 173.
   *
   * Escurece a arte; não a esmaece. Medido: com `opacity`, a força de 0,32 da
   * fase de rajada deixava o score de troca de cena em 0,2 — os cortes dali
   * sumiam, porque não sobrava estrutura para mudar. Uma cena escura na
   * referência continua tendo contorno.
   */
  forca?: number;
  /** Quanto a arte cresce do primeiro ao último quadro da sequência. */
  deriva?: number;
  /**
   * O enquadramento: zoom base e para onde a arte está deslocada.
   *
   * É o que faz um corte ser um corte. Trocar só a família gira o matiz e
   * deixa luminância e estrutura intactas — o detector de cena do ffmpeg não
   * vê mudança nenhuma, e no fundo suave o olho quase também não. Na
   * referência, cada corte é outro enquadramento da cena.
   */
  zoom?: number;
  foco?: [number, number];
  /** Espelhar em x e em y. Vira a cena sem deixar canto vazio. */
  espelho?: [boolean, boolean];
}> = ({ familia, forca = 1, deriva = 0.08, zoom = 1, foco = [50, 50], espelho = [false, false] }) => {
  const quadro = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const escala = interpolate(quadro, [0, Math.max(1, durationInFrames - 1)], [1, 1 + deriva]);

  return (
    <AbsoluteFill className="overflow-hidden bg-wrapped-palco-fundo">
      <div
        className="absolute inset-0 bg-no-repeat"
        style={{
          backgroundImage: `url(${staticFile("aurora-16x9.webp")})`,
          backgroundPosition: `${foco[0]}% ${foco[1]}%`,
          backgroundSize: `${zoom * 100}% auto`,
          filter: `hue-rotate(${GIRO_ACENTO[familia]}deg) brightness(${0.3 + forca * 0.7})`,
          transform: `scale(${escala * (espelho[0] ? -1 : 1)}, ${escala * (espelho[1] ? -1 : 1)})`,
        }}
      />
    </AbsoluteFill>
  );
};
