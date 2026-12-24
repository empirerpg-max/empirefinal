import { AbsoluteFill, Img, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { CartaWrapped } from "../../../src/components/Wrapped/CartaWrapped";
import { Aurora } from "../comum/Aurora";
import { mola, passo } from "../motion/curvas";
import type { ItemDoPodio } from "./ler-podios";
import { SAIDA, aQueEntra, aQueSai, cai, misturaCaixa, type Caixa } from "./motion";
import { jaRevelado } from "./revelacao";
import { type Bloco, duracaoDaCategoria, roteiroDaCategoria } from "./tempos";
import { detalhes, valorNaTela } from "./texto";
import { fioDeVidro, fundoDeVidro, raioDoVidro, sombraDaCaixa } from "./vidro";

// O anúncio de uma categoria: a contagem do 5º ao 1º. Serve às 21 categorias.
//
// Da referência B vem o PALCO: a imagem enche a caixa, o título mora em cima
// dela, as miniaturas cavalgam a borda de baixo e algo rompe a borda de cima
// (lá é a cabeça do personagem; aqui, o número da posição). Na troca, a caixa
// que sai cresce e cai passando pela câmera, e a próxima já estava atrás.
//
// Da referência A vem a FILEIRA: ela fica na tela o tempo todo, só o que está
// dentro dela muda, e a cor do ambiente sai da imagem em cartaz.
//
// O nome de quem ainda não foi anunciado não aparece em lugar nenhum.

export interface ItemComVideo extends ItemDoPodio {
  /** Preenchido a partir de clipes.ts. Sem ele, entra a carta do artista. */
  clipe?: { nome: string; proporcao: number };
}

export interface DadosDaCategoria {
  categoria: string;
  recorte: string;
  criterio: string;
  unidade: string;
  itens: ItemComVideo[];
}

const PALCO: Caixa = { x: 220, y: 118, w: 1480, h: 740 };
const PALCO_DO_PRIMEIRO: Caixa = { x: 150, y: 96, w: 1620, h: 806 };
const palcoDe = (pos: number) => (pos === 1 ? PALCO_DO_PRIMEIRO : PALCO);

const MINI = { w: 216, h: 122, vao: 26, sobe: 50 };
/** O lugar de uma caixinha: a contagem anda da esquerda para a direita. */
function caixinhaDe(ordem: number, quantas: number, palco: Caixa): Caixa {
  const total = quantas * MINI.w + (quantas - 1) * MINI.vao;
  return { x: 960 - total / 2 + ordem * (MINI.w + MINI.vao), y: palco.y + palco.h - MINI.sobe, w: MINI.w, h: MINI.h };
}

const lugar = (c: Caixa) => ({ position: "absolute" as const, left: c.x, top: c.y, width: c.w, height: c.h });
const poster = (nome: string) => staticFile(`categorias/${nome}.jpg`);
/** O mesmo quadro já borrado no corte: borrar aqui custava caro e quadriculava. */
const luz = (nome: string) => staticFile(`categorias/${nome}-luz.jpg`);

export const Categoria: React.FC<{ dados: DadosDaCategoria }> = ({ dados }) => {
  const q = useCurrentFrame();
  const blocos = roteiroDaCategoria(dados.itens.length);
  const fim = duracaoDaCategoria(dados.itens.length);
  const atual = [...blocos].reverse().find((b) => q >= b.de)!;

  return (
    <AbsoluteFill className="bg-wrapped-palco-fundo overflow-hidden">
      <Ambiente dados={dados} blocos={blocos} q={q} />

      {/* A que sai fica por cima da que entra: ela está mais perto da câmera. */}
      {[...blocos].reverse().map((b) => (
        <Sequence key={b.de} from={b.de} durationInFrames={b.dura + (b.pos === 1 ? 0 : SAIDA)} layout="none">
          <Palco dados={dados} bloco={b} />
        </Sequence>
      ))}

      <Cabecalho dados={dados} q={q - blocos[0].dura} />
      <Fileira dados={dados} atual={atual} q={q} />
      <AbsoluteFill className="bg-wrapped-palco-fundo" style={{ opacity: passo(q, fim - 14, fim - 1) }} />
    </AbsoluteFill>
  );
};

/** A luz da sala. Na abertura é a aurora do app; depois, a cor do clipe. */
const Ambiente: React.FC<{ dados: DadosDaCategoria; blocos: Bloco[]; q: number }> = ({ dados, blocos, q }) => (
  <AbsoluteFill>
    <Aurora familia="violeta" forca={0.42} zoom={1.5} />
    {/* A aurora aqui é luz de sala, não assunto: quem fala é o nome da categoria. */}
    <AbsoluteFill className="bg-wrapped-palco-fundo" style={{ opacity: 0.52 }} />
    {blocos.map((b) => {
      const nome = dados.itens.find((i) => i.pos === b.pos)?.clipe?.nome;
      // Na hora do silêncio a sala apaga: é o contraste que faz o primeiro abrir.
      if (!nome && b.pos !== -1) return null;
      if (q < b.de || q > b.de + b.dura + 40) return null;
      return (
        <AbsoluteFill key={b.de} className="bg-wrapped-palco-fundo" style={{ opacity: passo(q, b.de, b.de + 26) }}>
          {nome && (
            <Img
              src={luz(nome)}
              style={{ width: "100%", height: "100%", objectFit: "cover", transform: "scale(1.25)", filter: "saturate(1.4) brightness(0.5)" }}
            />
          )}
        </AbsoluteFill>
      );
    })}
  </AbsoluteFill>
);

const Palco: React.FC<{ dados: DadosDaCategoria; bloco: Bloco }> = ({ dados, bloco }) => {
  const q = useCurrentFrame();
  const sai = aQueSai(q - bloco.dura);
  const entra = aQueEntra(q);
  // A cartela abre a peça e o primeiro lugar nasce da caixinha: nenhum dos dois
  // vem de trás de outra caixa.
  const vemDeTras = bloco.pos > 1;
  if (bloco.pos === -1) return q < bloco.dura ? <CaixaDoPrimeiro dados={dados} q={q} /> : null;
  const id = `queda-${bloco.pos}`;
  return (
    <AbsoluteFill
      style={{
        transform: `translateY(${sai.desce}px) scale(${sai.escala * (vemDeTras ? entra.escala : 1)})`,
        transformOrigin: "50% 45%",
        filter: [
          vemDeTras && entra.luz < 1 ? `brightness(${entra.luz})` : "",
          sai.borrao > 0.3 ? `url(#${id})` : "",
        ].join(" ").trim() || undefined,
      }}
    >
      {/* Borrão só na vertical, que é para onde a caixa se move. */}
      <svg width="0" height="0" style={{ position: "absolute" }}>
        <filter id={id} x="0" y="-10%" width="100%" height="120%">
          <feGaussianBlur stdDeviation={`0 ${sai.borrao}`} />
        </filter>
      </svg>
      {bloco.pos === 0 ? <Cartela dados={dados} q={q} /> : <Colocado dados={dados} bloco={bloco} q={q} />}
    </AbsoluteFill>
  );
};

const Fio: React.FC<{ raio: number; forca?: number; pe?: number }> = ({ raio, forca, pe }) => (
  <div style={{ position: "absolute", inset: 0, borderRadius: raio, ...fioDeVidro(forca, pe) }} />
);

/** Uma linha de texto que sobe de trás de uma borda. */
const Sobe: React.FC<{ q: number; atraso: number; children: React.ReactNode }> = ({ q, atraso, children }) => (
  <div style={{ overflow: "hidden", paddingBottom: "0.14em", marginBottom: "-0.14em" }}>
    <div style={{ transform: `translateY(${cai(q, atraso) * 115}%)` }}>{children}</div>
  </div>
);

/** A abertura da categoria: o nome dela, dentro da mesma caixa que vai abrir. */
const Cartela: React.FC<{ dados: DadosDaCategoria; q: number }> = ({ dados, q }) => {
  const raio = raioDoVidro(PALCO.w);
  const e = mola(q / 30, 7, 1);
  const corpo = dados.categoria.length > 22 ? 116 : 168;
  return (
    <div
      className="flex flex-col justify-center"
      style={{ ...lugar(PALCO), borderRadius: raio, boxShadow: sombraDaCaixa, ...fundoDeVidro(40), padding: "0 90px 40px", opacity: passo(q, 0, 8), transform: `scale(${0.94 + 0.06 * e})` }}
    >
      <div className="text-wrapped-texto" style={{ fontSize: corpo, fontWeight: 700, letterSpacing: "-0.045em", lineHeight: 1 }}>
        <Sobe q={q} atraso={8}>{dados.categoria}</Sobe>
      </div>
      {dados.recorte !== "Geral" && (
        <div className="text-wrapped-ambar" style={{ fontSize: 64, fontWeight: 600, letterSpacing: "-0.03em", marginTop: 8 }}>
          <Sobe q={q} atraso={14}>{dados.recorte}</Sobe>
        </div>
      )}
      <div className="text-wrapped-texto-fraco" style={{ fontSize: 34, fontWeight: 400, lineHeight: 1.4, marginTop: 34, maxWidth: 1050, opacity: passo(q, 26, 42) }}>
        {dados.criterio}
      </div>
      <Fio raio={raio} />
    </div>
  );
};

const CENTRO = { x: 0, y: 0, corpo: 420 };
/** O número da posição. No primeiro lugar ele sai do centro e vai para o canto. */
const Numero: React.FC<{ pos: number; palco: Caixa; t: number }> = ({ pos, palco, t }) => {
  const corpo = CENTRO.corpo + (330 - CENTRO.corpo) * t;
  const x = palco.x + palco.w / 2 + (palco.x + 150 - (palco.x + palco.w / 2)) * t;
  const y = palco.y + palco.h / 2 + (palco.y + 72 - (palco.y + palco.h / 2)) * t;
  return (
    <div
      className={pos === 1 ? "text-wrapped-ambar" : "text-wrapped-texto"}
      style={{ position: "absolute", left: x, top: y, transform: "translate(-50%, -50%)", fontSize: corpo, fontWeight: 700, lineHeight: 1, letterSpacing: "-0.06em", textShadow: "0 8px 40px rgb(0 0 0 / 0.35)" }}
    >
      {pos}
    </div>
  );
};

/** O silêncio antes do primeiro: a última caixinha fechada cresce até o palco. */
const CaixaDoPrimeiro: React.FC<{ dados: DadosDaCategoria; q: number }> = ({ dados, q }) => {
  const n = Math.min(dados.itens.length, 5);
  const t = q < 12 ? 0 : mola((q - 12) / 30, 5.5, 1);
  const c = misturaCaixa(caixinhaDe(n - 1, n, PALCO), PALCO_DO_PRIMEIRO, t);
  const raio = raioDoVidro(720) + (raioDoVidro(PALCO.w) - raioDoVidro(720)) * t;
  return (
    <>
      <div style={{ ...lugar(c), borderRadius: raio, boxShadow: sombraDaCaixa, ...fundoDeVidro(40) }}>
        <Fio raio={raio} />
      </div>
      <div style={{ position: "absolute", left: c.x + c.w / 2, top: c.y + c.h / 2, transform: `translate(-50%, -50%) scale(${0.12 + 0.88 * t})` }}>
        <div className="text-wrapped-ambar" style={{ fontSize: CENTRO.corpo, fontWeight: 700, lineHeight: 1, letterSpacing: "-0.06em" }}>1</div>
      </div>
    </>
  );
};

const Colocado: React.FC<{ dados: DadosDaCategoria; bloco: Bloco; q: number }> = ({ dados, bloco, q }) => {
  const item = dados.itens.find((i) => i.pos === bloco.pos)!;
  const primeiro = bloco.pos === 1;
  const palco = palcoDe(bloco.pos);
  const raio = raioDoVidro(PALCO.w);
  const [artista, ...resto] = item.rotulo.split(" - ");
  const obra = resto.join(" - ");
  const titulo = obra || artista;
  const valor = valorNaTela(item.valor, dados.unidade);
  // O vidro do primeiro lugar desembaça e mostra quem estava atrás.
  const claro = primeiro ? passo(q, 0, 24) : 1;
  const texto = primeiro ? 26 : 12;
  return (
    <>
      <div style={{ ...lugar(palco), borderRadius: raio, overflow: "hidden", boxShadow: sombraDaCaixa, ...fundoDeVidro(40) }}>
        <AbsoluteFill style={{ opacity: claro, filter: claro < 1 ? `blur(${(1 - claro) * 46}px)` : undefined }}>
          <Imagem item={item} palco={palco} dura={bloco.dura} />
        </AbsoluteFill>
        <AbsoluteFill
          style={{
            opacity: claro,
            background: "linear-gradient(0deg, rgb(4 5 8 / 0.86) 0%, rgb(4 5 8 / 0.58) 30%, rgb(4 5 8 / 0) 66%), radial-gradient(520px 460px at 8% 6%, rgb(4 5 8 / 0.62) 0%, rgb(4 5 8 / 0.5) 45%, rgb(4 5 8 / 0) 100%)",
          }}
        />
        <div className="flex items-end justify-between" style={{ position: "absolute", left: 70, right: 70, bottom: MINI.sobe + 44, gap: 60 }}>
          <div className="min-w-0 text-wrapped-texto">
            <div style={{ fontSize: titulo.length > 24 ? 66 : primeiro ? 100 : 86, fontWeight: 700, letterSpacing: "-0.04em", lineHeight: 1.04 }}>
              <Sobe q={q} atraso={texto}>{titulo}</Sobe>
            </div>
            <div className="flex items-center" style={{ fontSize: 32, fontWeight: 400, marginTop: 12, gap: 22, opacity: passo(q, texto + 8, texto + 20) }}>
              {obra && <span style={{ fontWeight: 600 }}>{artista}</span>}
              {detalhes(item.detalhe, dados.categoria).map((d, i) => (
                <span key={d} className="flex items-center" style={{ gap: 22 }}>
                  {(obra || i > 0) && <i style={{ width: 2, height: 24, background: "rgb(255 255 255 / 0.35)" }} />}
                  <span style={{ opacity: 0.86 }}>{d}</span>
                </span>
              ))}
            </div>
          </div>
          <div className={`shrink-0 text-right ${primeiro ? "text-wrapped-ambar" : "text-wrapped-texto"}`} style={{ opacity: passo(q, texto + 12, texto + 24) }}>
            <div style={{ fontSize: 86, fontWeight: 700, letterSpacing: "-0.045em", lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{valor.numero}</div>
            <div style={{ fontSize: 32, fontWeight: 400, marginTop: 8 }}>{valor.unidade}</div>
          </div>
        </div>
        <Fio raio={raio} />
      </div>
      <Numero pos={item.pos} palco={palco} t={primeiro ? (q < 6 ? 0 : mola((q - 6) / 30, 6, 1)) : 1} />
    </>
  );
};

/** O clipe. Formato antigo (quase quadrado) encosta à direita e se dissolve na própria cor. */
const Imagem: React.FC<{ item: ItemComVideo; palco: Caixa; dura: number }> = ({ item, palco, dura }) => {
  if (!item.clipe) {
    return (
      <AbsoluteFill>
        <Aurora familia="violeta" forca={0.8} />
        <div style={{ position: "absolute", right: 90, top: 60, height: palco.h - 210, aspectRatio: "900 / 1260", containerType: "inline-size" }}>
          <CartaWrapped acento={item.pos === 1 ? "ambar" : "violeta"} nome={item.rotulo.split(" - ")[0]} metricas={[]} colocacao={item.pos} ano="2026" />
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

/** O nome da categoria, depois que a caixa dela sai de cena. */
const Cabecalho: React.FC<{ dados: DadosDaCategoria; q: number }> = ({ dados, q }) => (
  <>
    <div className="text-wrapped-texto text-right" style={{ position: "absolute", right: 220, top: 38, fontSize: 34, fontWeight: 600, letterSpacing: "-0.02em", opacity: passo(q, 14, 28) }}>
      {dados.categoria}{dados.recorte !== "Geral" ? `, ${dados.recorte}` : ""}
    </div>
    <div className="text-wrapped-texto text-center" style={{ position: "absolute", left: 220, right: 220, top: 1004, fontSize: 26, lineHeight: 1.3, opacity: 0.78 * passo(q, 14, 28) }}>
      {dados.criterio}
    </div>
  </>
);

const Fileira: React.FC<{ dados: DadosDaCategoria; atual: Bloco; q: number }> = ({ dados, atual, q }) => {
  const itens = [...dados.itens].sort((a, b) => b.pos - a.pos).slice(-5);
  const dentro = q - atual.de;
  const desceu = atual.pos === 1 ? 1 : atual.pos === -1 && dentro > 12 ? mola((dentro - 12) / 30, 5.5, 1) : 0;
  const raio = raioDoVidro(720);
  return (
    <>
      {itens.map((it, i) => {
        const c = misturaCaixa(caixinhaDe(i, itens.length, PALCO), caixinhaDe(i, itens.length, PALCO_DO_PRIMEIRO), desceu);
        const aceso = it.pos === atual.pos;
        const aberta = jaRevelado(it.pos, atual.pos);
        // Fechadas elas chegam uma a uma, junto com o nome da categoria.
        const chega = cai(q, 44 + i * 5);
        const abre = aceso ? passo(dentro, 10, 24) : aberta ? 1 : 0;
        const realce = aceso ? mola(dentro / 30, 8, 1) : 0;
        if (it.pos === 1 && atual.pos === -1 && dentro >= 12) return null;
        return (
          <div key={it.pos} style={{ ...lugar(c), borderRadius: raio, overflow: "hidden", opacity: (1 - chega) * (it.pos === 1 && atual.pos === 1 ? passo(dentro, 0, 12) : 1), transform: `translateY(${chega * 70}px) scale(${1 + 0.13 * realce})`, zIndex: aceso ? 2 : 1, boxShadow: "0 14px 34px rgb(0 0 0 / 0.5)", ...fundoDeVidro(26), background: "rgb(255 255 255 / 0.07)" }}>
            {it.clipe && abre > 0 && (
              <Img src={poster(it.clipe.nome)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 30%", clipPath: `inset(${(1 - abre) * 100}% 0 0 0)`, filter: aceso ? undefined : "brightness(0.5) saturate(0.8)" }} />
            )}
            <div className={it.pos === 1 ? "text-wrapped-ambar" : "text-wrapped-texto"} style={{ position: "absolute", left: 18, bottom: 12, fontSize: 38, fontWeight: 700, lineHeight: 1, textShadow: aberta ? "0 2px 12px rgb(0 0 0 / 0.8)" : undefined, opacity: aberta ? 1 : 0.6 }}>{it.pos}</div>
            {/* Quanto do trecho já tocou. */}
            {aceso && <div className="bg-wrapped-texto" style={{ position: "absolute", left: 0, bottom: 0, height: 5, width: `${(dentro / atual.dura) * 100}%` }} />}
            <Fio raio={raio} forca={aceso ? 1.3 : 0.85} pe={0.24} />
          </div>
        );
      })}
    </>
  );
};

