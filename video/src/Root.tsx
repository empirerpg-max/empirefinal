import { Composition } from "remotion";
import { Sonda, SondaAurora, SondaAuroraComparada, SondaFama } from "./Sonda";

export const RemotionRoot = () => (
  <>
    <Composition id="Sonda" component={Sonda} durationInFrames={1} fps={30} width={1920} height={1080} />
    <Composition id="SondaAurora" component={SondaAurora} durationInFrames={90} fps={30} width={1920} height={1080} />
    <Composition id="SondaAuroraComparada" component={SondaAuroraComparada} durationInFrames={2} fps={30} width={1920} height={1080} />
    <Composition id="SondaFama" component={SondaFama} durationInFrames={48} fps={30} width={1920} height={1080} />
  </>
);
