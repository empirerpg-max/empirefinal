import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { CartaWrapped } from "../../../src/components/Wrapped/CartaWrapped";
import { Fio, Sobe, luz } from "../categoria/pecas";
import { fundoDeVidro, raioDoVidro } from "../categoria/vidro";
import { Aurora } from "../comum/Aurora";
import { Fama } from "../comum/Fama";
import { mola, passo, prender } from "../motion/curvas";
import { PALCO_H, PALCO_W, type Roteiro, cameraEm, grade, roteiroDoEncerramento } from "./tempos";
import type { Vencedor } from "./vencedores";

// O fim da noite: o quadro de quem levou o quê.
//
// Cada vencedor tem um palco do mesmo tamanho, dividido em tantos vidros quantos
// prêmios ganhou, e o clipe dele passa por trás de todos. A câmera não corta: vai
// de um ao outro, de quem levou um até quem levou mais, e recua para ver a sala
// inteira acesa. Na abertura a Fama pisca; aqui ela fecha o olho e a luz apaga.

export interface VencedorNaTela extends Vencedor {
  tela?: { nome: string; proporcao: number; desde?: number };
}
export interface DadosDoEncerramento {
  vencedores: VencedorNaTela[];
  chamada: string;
  trilha?: string;
}

export const Encerramento: React.FC<{ dados: DadosDoEncerramento }> = ({ dados }) => {
  const q = useCurrentFrame();
  const r = roteiroDoEncerramento(dados.vencedores.map((v) => v.premios.length));
  const c = cameraEm(q, r);
  const total = dados.vencedores.reduce((s, v) => s + v.premios.length, 0);
  const adeus = q - r.fecho;
  // Ela fecha o olho e a sala apaga junto.
  const apaga = passo(adeus, 118, 150);
  return (
    <AbsoluteFill className="bg-wrapped-palco-fundo overflow-hidden">
      <Luz dados={dados} r={r} q={q} />
      <AbsoluteFill style={{ transform: `scale(${c.zoom}) translate(${-c.x}px, ${-c.y}px)`, transformOrigin: "50% 50%", filter: adeus > 0 ? `brightness(${1 - 0.72 * passo(adeus, 0, 34)}) blur(${10 * passo(adeus, 0, 34)}px)` : undefined, opacity: passo(q, 0, 14) * (1 - apaga) }}>
        {dados.vencedores.map((v, i) => (
          <Painel key={v.artista} v={v} r={r} i={i} q={q} />
        ))}
      </AbsoluteFill>

      {/* A conta da noite, sobre o quadro ainda apagado. */}
      <AbsoluteFill className="items-center justify-center text-wrapped-texto" style={{ flexDirection: "column", opacity: 1 - passo(q, 74, 92) }}>
        <div style={{ fontSize: 200, fontWeight: 700, letterSpacing: "-0.05em", lineHeight: 1 }}>
          <Sobe q={q} atraso={8}>{total} categorias</Sobe>
        </div>
        <div className="text-wrapped-ambar" style={{ fontSize: 96, fontWeight: 600, letterSpacing: "-0.04em", marginTop: 10 }}>
          <Sobe q={q} atraso={24}>{dados.vencedores.length} vencedores</Sobe>
        </div>
      </AbsoluteFill>

      {adeus >= 0 && <Adeus q={adeus} chamada={dados.chamada} />}
      {dados.trilha && (
        <Audio src={staticFile(dados.trilha)} volume={(f) => interpolate(f, [0, 10, r.total - 70, r.total - 4], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />
      )}
      <AbsoluteFill className="bg-wrapped-palco-fundo" style={{ opacity: passo(q, r.total - 26, r.total - 1) }} />
    </AbsoluteFill>
  );
};

/** A sala pega a cor de quem está em cartaz. */
const Luz: React.FC<{ dados: DadosDoEncerramento; r: Roteiro; q: number }> = ({ dados, r, q }) => (
  <AbsoluteFill>
    <Aurora familia="violeta" forca={0.42} zoom={1.5} />
    <AbsoluteFill className="bg-wrapped-palco-fundo" style={{ opacity: 0.52 }} />
    {r.paradas.map((p, i) => {
      const nome = dados.vencedores[i]!.tela?.nome;
      const o = passo(q, p.de, p.de + 24) * (1 - passo(q, r.recua, r.recua + 40));
      if (!nome || o <= 0 || q > p.de + p.dura + 40 && i < r.paradas.length - 1) return null;
      return <Img key={i} src={luz(nome)} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", opacity: o, transform: "scale(1.25)", filter: "saturate(1.4) brightness(0.5)" }} />;
    })}
  </AbsoluteFill>
);

const VAO = 16;
const Painel: React.FC<{ v: VencedorNaTela; r: Roteiro; i: number; q: number }> = ({ v, r, i, q }) => {
  const p = r.paradas[i]!;
  const dentro = q - p.de;
  const linhas = grade(v.premios.length);
  const h = (PALCO_H - VAO * (linhas.length - 1)) / linhas.length;
  const raio = raioDoVidro(linhas.length > 1 ? 1000 : PALCO_W);
  // De longe a câmera passa o texto miúdo: ele some em vez de virar ruído.
  const legenda = passo(dentro, 18, 34) * (1 - passo(q, r.recua, r.recua + 24));
  const n = v.premios.length;
  let k = -1;
  return (
    <div style={{ position: "absolute", left: 960 - PALCO_W / 2 + p.x, top: 470 - PALCO_H / 2 + p.y, width: PALCO_W, height: PALCO_H }}>
      {linhas.map((quantos, l) => {
        const w = (PALCO_W - VAO * (quantos - 1)) / quantos;
        return Array.from({ length: quantos }, (_, c) => {
          k++;
          const x = c * (w + VAO);
          const y = l * (h + VAO);
          // Os vidros acendem um a um: dá para contar os prêmios.
          const aceso = passo(dentro, 4 + k * 4, 18 + k * 4);
          const corpo = quantos >= 4 ? 27 : quantos > 1 ? 32 : 40;
          return (
            <div key={`${l}-${c}`} style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: raio, overflow: "hidden", boxShadow: "0 24px 60px rgb(0 0 0 / 0.5)", ...fundoDeVidro(26), background: "rgb(255 255 255 / 0.08)" }}>
              {aceso > 0 && (
                <div style={{ position: "absolute", left: -x, top: -y, width: PALCO_W, height: PALCO_H, opacity: aceso }}>
                  <Imagem v={v} de={p.de} ate={q >= r.fecho + 40} />
                </div>
              )}
              <div style={{ position: "absolute", inset: 0, opacity: aceso * legenda, background: "linear-gradient(0deg, rgb(4 5 8 / 0.82) 0%, rgb(4 5 8 / 0.5) 26%, rgb(4 5 8 / 0) 56%)" }} />
              <div className="text-wrapped-texto" style={{ position: "absolute", left: 30, right: 24, bottom: 26, fontSize: corpo, fontWeight: 600, letterSpacing: "-0.02em", lineHeight: 1.18, textWrap: "balance", opacity: aceso * legenda }}>{v.premios[k]}</div>
              <Fio raio={raio} pe={0.2} />
            </div>
          );
        });
      })}
      <div className="flex items-baseline justify-between text-wrapped-texto" style={{ position: "absolute", left: 6, right: 6, top: PALCO_H + 26, gap: 60, opacity: 1 - passo(q, r.fecho, r.fecho + 20) }}>
        <div style={{ fontSize: 128, fontWeight: 700, letterSpacing: "-0.05em", lineHeight: 1, whiteSpace: "nowrap" }}><Sobe q={dentro} atraso={10}>{v.artista}</Sobe></div>
        <div className="text-wrapped-ambar" style={{ fontSize: 72, fontWeight: 600, letterSpacing: "-0.04em", lineHeight: 1, whiteSpace: "nowrap" }}>
          <Sobe q={dentro} atraso={22}>{n} {n === 1 ? "prêmio" : "prêmios"}</Sobe>
        </div>
      </div>
    </div>
  );
};

/** O clipe do vencedor. Continua tocando no quadro final, para a sala ficar viva. */
const Imagem: React.FC<{ v: VencedorNaTela; de: number; ate: boolean }> = ({ v, de, ate }) => {
  if (!v.tela)
    return (
      <AbsoluteFill>
        <Aurora familia="ambar" forca={0.8} />
        <div style={{ position: "absolute", left: "50%", top: 40, height: PALCO_H - 80, aspectRatio: "900 / 1260", containerType: "inline-size", transform: "translateX(-50%)" }}>
          <CartaWrapped acento="ambar" nome={v.artista} metricas={[]} colocacao="1" ano={2026} />
        </div>
      </AbsoluteFill>
    );
  const estilo = { width: "100%", height: "100%", objectFit: "cover", objectPosition: v.tela.proporcao < 1.35 ? "50% 28%" : "50% 50%" } as const;
  // Já escuro e borrado atrás do adeus: a imagem parada basta e poupa o render.
  if (ate) return <Img src={staticFile(`categorias/${v.tela.nome}.jpg`)} style={estilo} />;
  return (
    <Sequence from={de} layout="none">
      <OffthreadVideo muted trimBefore={Math.round((v.tela.desde ?? 0) * 30)} src={staticFile(`categorias/${v.tela.nome}.mp4`)} style={estilo} />
    </Sequence>
  );
};

const Adeus: React.FC<{ q: number; chamada: string }> = ({ q, chamada }) => {
  // Pisca uma vez, como na abertura, e depois dorme.
  const piscando = q < 14 + 39 + 40;
  const quadro = piscando ? prender(q - 34, 0, 38) : prender(q - 93, 0, 44);
  const some = passo(q, 172, 192);
  return (
    <AbsoluteFill className="items-center justify-center text-wrapped-texto" style={{ flexDirection: "column", opacity: 1 - some }}>
      <div style={{ transform: `translateY(${(1 - mola((q - 8) / 30, 7, 1)) * 60}px)`, opacity: passo(q, 8, 22), marginBottom: 44 }}>
        <Fama acao={piscando ? "piscar" : "dormir"} de={quadro} ate={quadro} altura={250} />
      </div>
      <div style={{ fontSize: 150, fontWeight: 700, letterSpacing: "-0.05em", lineHeight: 1 }}>
        <Sobe q={q} atraso={18}>Wrapped Empire 2026</Sobe>
      </div>
      <div style={{ fontSize: 44, fontWeight: 400, letterSpacing: "-0.02em", marginTop: 30, opacity: passo(q, 40, 58) }}>{chamada}</div>
    </AbsoluteFill>
  );
};
