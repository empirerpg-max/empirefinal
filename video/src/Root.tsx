import { Filme } from "./filme/Filme";
import { TOTAL as TOTAL_FILME } from "./filme/roteiro";
import { Composition } from "remotion";
import { Sonda, SondaAurora, SondaAuroraComparada, SondaFama, SondaAlturas } from "./Sonda";
import { Chegada } from "./abertura/Chegada";
import { SondaMundo } from "./mundo/SondaMundo";
import { Categoria } from "./categoria/Categoria";
import { daCategoria } from "./categoria/dados";
import { duracaoDaCategoria } from "./categoria/tempos";
import { Performance } from "./performance/Performance";
import { TOTAL as TOTAL_PERFORMANCE } from "./performance/tempos";
import { Encerramento } from "./encerramento/Encerramento";
import { roteiroDoEncerramento } from "./encerramento/tempos";
import { dadosDaPerformance, dadosDoCaminho, dadosDoCorredor, dadosDoEncerramento } from "./cerimonia";
import { Despertar } from "./despertar/Despertar";
import { DURACAO as DURACAO_ABERTURA } from "./despertar/roteiro";
import { Explica } from "./explica/Explica";
import { DURACAO as DURACAO_EXPLICA } from "./explica/roteiro";
import { Relampago } from "./relampago/Relampago";
import { dadosDoRelampago } from "./relampago/blocos";
import { roteiroDoRelampago } from "./relampago/tempos";
import { Caminho } from "./caminho/Caminho";
import { TOTAL as TOTAL_CAMINHO } from "./caminho/planta";
import { Corredor } from "./corredor/Corredor";
import { TOTAL as TOTAL_CORREDOR } from "./corredor/planta";
import { Teste, TOTAL_TESTE } from "./oi/Teste";
import { Quadros, TOTAL_QUADROS } from "./filme/Quadros";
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
          {/* O anúncio de categoria. Uma composição por categoria da premiação
          seria vinte e duas entradas no menu; esta recebe qual delas mostrar,
          e o render de todas é um laço no script. */}
      <Composition
        id="Categoria"
        component={Categoria}
        durationInFrames={duracaoDaCategoria(5)}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{ dados: daCategoria("Música do Ano", "Geral") }}
        calculateMetadata={({ props }) => ({
          durationInFrames: duracaoDaCategoria(props.dados.itens.length),
        })}
      />
      <Composition
        id="Relampago"
        component={Relampago}
        durationInFrames={900}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{ dados: dadosDoRelampago("lado-a") }}
        calculateMetadata={({ props }) => ({ durationInFrames: roteiroDoRelampago(props.dados.cartazes.map((c) => c.premios.length)).total })}
      />
      <Composition id="Caminho" component={Caminho} durationInFrames={TOTAL_CAMINHO} fps={30} width={1920} height={1080} defaultProps={{ dados: dadosDoCaminho() }} />
      <Composition id="Performance" component={Performance} durationInFrames={TOTAL_PERFORMANCE} fps={30} width={1920} height={1080} defaultProps={{ dados: dadosDaPerformance({ artista: "Rayna", musica: "Girls Night Out" }) }} />
      <Composition
        id="Encerramento"
        component={Encerramento}
        durationInFrames={900}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{ dados: dadosDoEncerramento() }}
        calculateMetadata={({ props }) => ({
          durationInFrames: roteiroDoEncerramento(props.dados.vencedores.map((v) => v.premios.length)).total,
        })}
      />
      <Composition id="OiTeste" component={Teste} durationInFrames={TOTAL_TESTE} fps={30} width={1920} height={1080} />
      <Composition id="Filme" component={Filme} durationInFrames={TOTAL_FILME} fps={30} width={1920} height={1080} />
      <Composition id="FilmeQuadros" component={Quadros} durationInFrames={TOTAL_QUADROS} fps={30} width={1920} height={1080} />
      <Composition id="Despertar" component={Despertar} durationInFrames={DURACAO_ABERTURA * 30} fps={30} width={1920} height={1080} />
      <Composition id="Explica" component={Explica} durationInFrames={DURACAO_EXPLICA * 30} fps={30} width={1080} height={1920} />
      <Composition id="Corredor" component={Corredor} durationInFrames={TOTAL_CORREDOR} fps={30} width={1920} height={1080} defaultProps={{ dados: dadosDoCorredor() }} />
    </>
);
