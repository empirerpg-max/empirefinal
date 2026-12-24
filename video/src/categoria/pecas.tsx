// O que as peças da premiação têm em comum: o fio do vidro, a linha que sobe e o
// clipe dentro da caixa.
import { AbsoluteFill, Img, OffthreadVideo, interpolate, staticFile } from "remotion";
import { CartaWrapped } from "../../../src/components/Wrapped/CartaWrapped";
import { Aurora } from "../comum/Aurora";
import type { ItemComVideo } from "./Categoria";
import { SAIDA, cai, type Caixa } from "./motion";
import { fioDeVidro } from "./vidro";

export const lugar = (c: Caixa) => ({ position: "absolute" as const, left: c.x, top: c.y, width: c.w, height: c.h });
export const poster = (nome: string) => staticFile(`categorias/${nome}.jpg`);
/** O mesmo quadro já borrado no corte: borrar aqui custava caro e quadriculava. */
export const luz = (nome: string) => staticFile(`categorias/${nome}-luz.jpg`);

export const Fio: React.FC<{ raio: number; forca?: number; pe?: number }> = ({ raio, forca, pe }) => (
  <div style={{ position: "absolute", inset: 0, borderRadius: raio, ...fioDeVidro(forca, pe) }} />
);

/** Uma linha de texto que sobe de trás de uma borda. */
export const Sobe: React.FC<{ q: number; atraso: number; children: React.ReactNode }> = ({ q, atraso, children }) => (
  <div style={{ overflow: "hidden", paddingBottom: "0.14em", marginBottom: "-0.14em" }}>
    <div style={{ transform: `translateY(${cai(q, atraso) * 115}%)` }}>{children}</div>
  </div>
);

/** O clipe. Formato antigo (quase quadrado) encosta à direita e se dissolve na própria cor. */
export const Imagem: React.FC<{ item: ItemComVideo; palco: Caixa; dura: number }> = ({ item, palco, dura }) => {
  if (!item.clipe) {
    return (
      <AbsoluteFill>
        <Aurora familia="violeta" forca={0.8} />
        <div style={{ position: "absolute", right: 90, top: 60, height: palco.h - 210, aspectRatio: "900 / 1260", containerType: "inline-size" }}>
          <CartaWrapped acento={item.pos === 1 ? "ambar" : "violeta"} nome={item.rotulo.split(" - ")[0]} metricas={[]} colocacao={String(item.pos)} ano={2026} />
        </div>
      </AbsoluteFill>
    );
  }
  const { nome, proporcao } = item.clipe;
  const estreito = proporcao < 1.35;
  return (
    <AbsoluteFill>
      {estreito && <Img src={luz(nome)} style={{ width: "100%", height: "100%", objectFit: "cover", filter: "brightness(0.8) saturate(1.2)" }} />}
      <OffthreadVideo
        src={staticFile(`categorias/${nome}.mp4`)}
        volume={(f) => interpolate(f, [0, 12, dura - 4, dura + SAIDA], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}
        style={
          estreito
            ? { position: "absolute", right: 0, top: 0, height: "100%", width: "72%", objectFit: "cover", objectPosition: "50% 28%", maskImage: "linear-gradient(90deg, transparent 0%, #000 34%)" }
            : { width: "100%", height: "100%", objectFit: "cover" }
        }
      />
    </AbsoluteFill>
  );
};
