import { Composition } from "remotion";
import { Sonda } from "./Sonda";

export const RemotionRoot = () => (
  <Composition id="Sonda" component={Sonda} durationInFrames={1} fps={30} width={1920} height={1080} />
);
