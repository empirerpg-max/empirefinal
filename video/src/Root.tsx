import { Composition } from "remotion";
import { Sonda, SondaAurora, SondaAuroraComparada, SondaFama, SondaAlturas } from "./Sonda";
import { Chegada } from "./abertura/Chegada";
import { SondaMundo } from "./mundo/SondaMundo";
import { AberturaV2, TOTAL_V2 } from "./abertura/AberturaV2";
import { Abertura } from "./abertura/Abertura";
import { Chave1, Chave2, Chave3, Chave4 } from "./abertura/chaves";
import { TOTAL } from "./abertura/fases";

export const RemotionRoot = () => (
  <>
    <Composition id="Sonda" component={Sonda} durationInFrames={1} fps={30} width={1920} height={1080} />
    <Composition id="SondaAurora" component={SondaAurora} durationInFrames={90} fps={30} width={1920} height={1080} />
    <Composition id="SondaAuroraComparada" component={SondaAuroraComparada} durationInFrames={2} fps={30} width={1920} height={1080} />
    <Composition id="SondaFama" component={SondaFama} durationInFrames={48} fps={30} width={1920} height={1080} />
    <Composition
      id="Chegada"
      component={Chegada}
      durationInFrames={75}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{ data: "31 de dezembro de 2026" }}
    />
    <Composition id="SondaAlturas" component={SondaAlturas} durationInFrames={2} fps={30} width={1920} height={1080} />
    <Composition
      id="Abertura"
      component={Abertura}
      durationInFrames={TOTAL}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{ data: "31 de dezembro de 2026" }}
    />
    <Composition id="Chave1" component={Chave1} durationInFrames={1} fps={30} width={1920} height={1080} />
    <Composition id="Chave2" component={Chave2} durationInFrames={1} fps={30} width={1920} height={1080} />
    <Composition id="Chave3" component={Chave3} durationInFrames={1} fps={30} width={1920} height={1080} />
    <Composition id="Chave4" component={Chave4} durationInFrames={1} fps={30} width={1920} height={1080} />
        <Composition id="SondaMundo" component={SondaMundo} durationInFrames={5} fps={30} width={1920} height={1080} />
          <Composition id="AberturaV2" component={AberturaV2} durationInFrames={TOTAL_V2} fps={30} width={1920} height={1080} defaultProps={{ data: "31 de dezembro de 2026" }} />
    </>
);
