import { AbsoluteFill, Img, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { Fio, Sobe, luz, lugar, poster } from "../categoria/pecas";
import { SAIDA, aQueEntra, aQueSai, cai, type Caixa } from "../categoria/motion";
import { valorNaTela } from "../categoria/texto";
import { fundoDeVidro, raioDoVidro, sombraDaCaixa } from "../categoria/vidro";
import { Aurora } from "../comum/Aurora";
import { mola, passo } from "../motion/curvas";
import type { Cartaz, Premio } from "./blocos";
import { ABRE, type TempoDoCartaz, roteiroDoRelampago } from "./tempos";

// O relâmpago: a mesma caixa, a mesma troca e a mesma fileira do anúncio de
// categoria, sem a contagem. O nome do prêmio aparece sobre o clipe embaçado, o
// vidro limpa e o nome vai para o lado do número do vencedor.
export interface DadosDoRelampago { titulo: string; cartazes: Cartaz[] }

const PALCO: Caixa = { x: 150, y: 96, w: 1620, h: 806 };
const MINI = { w: 216, h: 122, vao: 26, sobe: 50 };
/** Miniatura de outro trecho do mesmo clipe, quando a do próprio mostra só o convidado. */
const CAPAS: Record<string, string> = { "raven-the-fame": "raven-the-fame-b" };
const NUMEROS = ["Nenhum", "Um", "Dois", "Três", "Quatro", "Cinco", "Seis", "Sete", "Oito", "Nove", "Dez"];

export const Relampago: React.FC<{ dados: DadosDoRelampago }> = ({ dados }) => {
  const q = useCurrentFrame();
  const { cartazes, total } = roteiroDoRelampago(dados.cartazes.map((c) => c.premios.length));
  return (
    <AbsoluteFill className="bg-wrapped-palco-fundo overflow-hidden">
      <Aurora familia="violeta" forca={0.42} zoom={1.5} />
      <AbsoluteFill className="bg-wrapped-palco-fundo" style={{ opacity: 0.52 }} />
      {cartazes.map((c, i) => {
        const nome = dados.cartazes[i]!.item.clipe?.nome;
        if (!nome || q < c.de || q > c.de + c.dura + 40) return null;
        return (
          <AbsoluteFill key={i} className="bg-wrapped-palco-fundo" style={{ opacity: passo(q, c.de, c.de + 26) }}>
            <Img src={luz(nome)} style={{ width: "100%", height: "100%", objectFit: "cover", transform: "scale(1.25)", filter: "saturate(1.4) brightness(0.5)" }} />
          </AbsoluteFill>
        );
      })}
      {[...cartazes].reverse().map((c, r) => {
        const i = cartazes.length - 1 - r;
        return (
          <Sequence key={i} from={c.de} durationInFrames={c.dura + (r ? SAIDA : 0)} layout="none">
            <Troca id={`r${i}`} dura={c.dura}><CartazDoVencedor cartaz={dados.cartazes[i]!} tempo={c} /></Troca>
          </Sequence>
        );
      })}
      <Sequence durationInFrames={ABRE + SAIDA} layout="none">
        <Troca id="abre" dura={ABRE} abre><Cartela dados={dados} /></Troca>
      </Sequence>
      <div className="text-wrapped-texto text-right" style={{ position: "absolute", right: 150, top: 30, fontSize: 34, fontWeight: 600, letterSpacing: "-0.02em", opacity: passo(q, ABRE + 14, ABRE + 28) }}>
        {dados.titulo}
      </div>
      <Fileira dados={dados} tempos={cartazes} q={q} />
      <AbsoluteFill className="bg-wrapped-palco-fundo" style={{ opacity: passo(q, total - 14, total - 1) }} />
    </AbsoluteFill>
  );
};

/** A troca da referência B, igual à do anúncio: a que sai cresce e cai diante da câmera. */
const Troca: React.FC<{ id: string; dura: number; abre?: boolean; children: React.ReactNode }> = ({ id, dura, abre, children }) => {
  const q = useCurrentFrame();
  const sai = aQueSai(q - dura);
  const entra = abre ? { escala: 1, luz: 1 } : aQueEntra(q);
  return (
    <AbsoluteFill style={{ transform: `translateY(${sai.desce}px) scale(${sai.escala * entra.escala})`, transformOrigin: "50% 45%", filter: [entra.luz < 1 ? `brightness(${entra.luz})` : "", sai.borrao > 0.3 ? `url(#${id})` : ""].join(" ").trim() || undefined }}>
      <svg width="0" height="0" style={{ position: "absolute" }}>
        <filter id={id} x="0" y="-10%" width="100%" height="120%"><feGaussianBlur stdDeviation={`0 ${sai.borrao}`} /></filter>
      </svg>
      {children}
    </AbsoluteFill>
  );
};

const Cartela: React.FC<{ dados: DadosDoRelampago }> = ({ dados }) => {
  const q = useCurrentFrame();
  const raio = raioDoVidro(PALCO.w);
  const quantos = dados.cartazes.reduce((n, c) => n + c.premios.length, 0);
  return (
    <div className="flex flex-col justify-center" style={{ ...lugar(PALCO), borderRadius: raio, boxShadow: sombraDaCaixa, ...fundoDeVidro(40), padding: "0 90px 40px", opacity: passo(q, 0, 8), transform: `scale(${0.94 + 0.06 * mola(q / 30, 7, 1)})` }}>
      <div className="text-wrapped-texto" style={{ fontSize: 230, fontWeight: 700, letterSpacing: "-0.05em", lineHeight: 1 }}>
        <Sobe q={q} atraso={8}>{dados.titulo}</Sobe>
      </div>
      <div className="text-wrapped-texto" style={{ fontSize: 44, fontWeight: 400, lineHeight: 1.35, marginTop: 30, opacity: 0.86 * passo(q, 22, 38) }}>
        {NUMEROS[quantos] ?? quantos} prêmios, direto no primeiro lugar
      </div>
      <Fio raio={raio} />
    </div>
  );
};

const CartazDoVencedor: React.FC<{ cartaz: Cartaz; tempo: TempoDoCartaz }> = ({ cartaz, tempo }) => {
  const q = useCurrentFrame();
  const { item, premios } = cartaz;
  const v = tempo.vidro;
  const raio = raioDoVidro(PALCO.w);
  const claro = passo(q, v, v + 20);
  const [artista, ...resto] = item.rotulo.split(" - ");
  const obra = resto.join(" - ");
  const titulo = obra || artista!;
  const clipe = item.clipe;
  const estreito = !!clipe && clipe.proporcao < 1.35;
  return (
    <div style={{ ...lugar(PALCO), borderRadius: raio, overflow: "hidden", boxShadow: sombraDaCaixa, ...fundoDeVidro(40) }}>
      {clipe && (
        <AbsoluteFill style={{ transform: `scale(${1.12 - 0.12 * claro})`, filter: claro < 1 ? `blur(${(1 - claro) * 60}px) brightness(${0.48 + 0.52 * claro})` : undefined }}>
          {estreito && <Img src={luz(clipe.nome)} style={{ width: "100%", height: "100%", objectFit: "cover", filter: "brightness(0.8) saturate(1.2)" }} />}
          <OffthreadVideo
            src={staticFile(`categorias/${clipe.nome}.mp4`)}
            startFrom={Math.round(cartaz.entra * 30)}
            // Atrás do vidro a música já toca, baixa: ela entrega o vencedor um instante antes do nome.
            volume={(f) => interpolate(f, [0, 14, v - 6, v + 16, tempo.dura - 4, tempo.dura + SAIDA], [0, 0.2, 0.26, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}
            style={estreito
              ? { position: "absolute", right: 0, top: 0, height: "100%", width: "72%", objectFit: "cover", objectPosition: "50% 28%", maskImage: "linear-gradient(90deg, transparent 0%, #000 34%)" }
              : { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
          />
        </AbsoluteFill>
      )}
      <AbsoluteFill style={{ opacity: claro, background: `linear-gradient(0deg, rgb(4 5 8 / 0.88) 0%, rgb(4 5 8 / 0.6) ${premios.length > 1 ? 44 : 30}%, rgb(4 5 8 / 0) ${premios.length > 1 ? 82 : 68}%)${premios.length > 1 ? ", linear-gradient(270deg, rgb(4 5 8 / 0.55) 0%, rgb(4 5 8 / 0) 46%)" : ""}` }} />
      {premios.map((p, i) => <NomeENumero key={p.categoria} p={p} i={i} n={premios.length} letras={Math.max(...premios.map((x) => x.nome.length))} q={q} vidro={v} />)}
      <div className="text-wrapped-texto" style={{ position: "absolute", left: 70, bottom: MINI.sobe + 44, width: 960 }}>
        <div style={{ fontSize: titulo.length > 24 ? 66 : 100, fontWeight: 700, letterSpacing: "-0.04em", lineHeight: 1.04, textWrap: "balance" }}>
          <Sobe q={q} atraso={v + 10}>{titulo}</Sobe>
        </div>
        {obra && <div style={{ fontSize: 34, fontWeight: 600, marginTop: 12, opacity: passo(q, v + 18, v + 30) }}>{artista}</div>}
      </div>
      <Fio raio={raio} />
    </div>
  );
};

/** O nome do prêmio: grande no vidro; depois, pequeno em cima do seu número. */
const NomeENumero: React.FC<{ p: Premio; i: number; n: number; letras: number; q: number; vidro: number }> = ({ p, i, n, letras, q, vidro }) => {
  const valor = valorNaTela(p.valor, p.unidade);
  const t = mola((q - vidro + 4) / 30, 7.5, 1);
  // O nome oficial entra inteiro, numa linha só: a letra é que se ajusta à largura.
  const corpo = Math.min(n > 1 ? 104 : letras > 14 ? 124 : 168, 1440 / (letras * 0.56));
  const passoY = 186;
  // No vidro: coluna à esquerda, centrada na altura. No fim: coluna à direita, rente ao pé.
  const alto = n > 1 ? 40 : 0;
  const y0 = PALCO.h / 2 - MINI.sobe / 2 - alto - ((n - 1) * passoY) / 2 + i * passoY - corpo * 0.62 + (n > 1 ? 40 : 0);
  const linha = n > 1 ? 140 : 160;
  const y1 = PALCO.h - MINI.sobe - 44 - (n - i) * linha + (n > 1 ? 10 : 0);
  const fim = 32 / corpo;
  const s = 1 + (fim - 1) * t;
  const entra = 10 + i * 9;
  const chega = passo(q, vidro + 14 + i * 4, vidro + 28 + i * 4);
  return (
    <>
      <div className="text-wrapped-texto" style={{ position: "absolute", left: 70 + (PALCO.w - 140) * t, top: y0 + (y1 - y0) * t, transformOrigin: "0 0", transform: `translateX(${-t * s * 100}%) scale(${s})`, fontSize: corpo, fontWeight: 700 - 100 * t, letterSpacing: `${-0.045 + 0.03 * t}em`, lineHeight: 1, whiteSpace: "nowrap" }}>
        <Sobe q={q} atraso={entra}>{p.nome}</Sobe>
      </div>
      <div className="text-wrapped-texto" style={{ position: "absolute", left: 74, top: y0 + corpo * 1.16, fontSize: n > 1 ? 32 : 40, lineHeight: 1.3, whiteSpace: "nowrap", opacity: 0.86 * passo(q, entra + 12, entra + 26) * (1 - passo(q, vidro - 8, vidro + 2)) }}>
        {p.mede}
      </div>
      <div className="flex items-baseline justify-end text-wrapped-ambar whitespace-nowrap" style={{ position: "absolute", right: 70, top: y1 + 42, gap: 14, opacity: chega, transform: `translateY(${cai(q, vidro + 14 + i * 4) * 24}px)`, lineHeight: 1 }}>
        <span style={{ fontSize: n > 1 ? 62 : 86, fontWeight: 700, letterSpacing: "-0.045em", fontVariantNumeric: "tabular-nums" }}>{valor.numero}</span>
        <span style={{ fontSize: n > 1 ? 27 : 32 }}>{valor.unidade}</span>
      </div>
    </>
  );
};

const Fileira: React.FC<{ dados: DadosDoRelampago; tempos: TempoDoCartaz[]; q: number }> = ({ dados, tempos, q }) => {
  const n = tempos.length;
  const x0 = 960 - (n * MINI.w + (n - 1) * MINI.vao) / 2;
  const raio = raioDoVidro(720);
  return (
    <>
      {tempos.map((c, i) => {
        const dentro = q - c.de;
        const aceso = dentro >= 0 && dentro < c.dura;
        const nome = dados.cartazes[i]!.item.clipe?.nome;
        // Só abre depois do vidro: antes disso a miniatura entregaria o vencedor.
        const abre = passo(dentro, c.vidro + 8, c.vidro + 22);
        const chega = cai(q, 44 + i * 5);
        return (
          <div key={i} style={{ ...lugar({ x: x0 + i * (MINI.w + MINI.vao), y: PALCO.y + PALCO.h - MINI.sobe, w: MINI.w, h: MINI.h }), borderRadius: raio, overflow: "hidden", opacity: 1 - chega, transform: `translateY(${chega * 70}px) scale(${1 + 0.13 * (aceso ? mola(dentro / 30, 8, 1) : 0)})`, zIndex: aceso ? 2 : 1, boxShadow: "0 14px 34px rgb(0 0 0 / 0.5)", ...fundoDeVidro(26), background: "rgb(255 255 255 / 0.07)" }}>
            {nome && abre > 0 && <Img src={poster(CAPAS[nome] ?? nome)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 30%", clipPath: `inset(${(1 - abre) * 100}% 0 0 0)`, filter: aceso ? undefined : "brightness(0.5) saturate(0.8)" }} />}
            {aceso && <div className="bg-wrapped-texto" style={{ position: "absolute", left: 0, bottom: 0, height: 5, width: `${(dentro / c.dura) * 100}%` }} />}
            <Fio raio={raio} forca={aceso ? 1.3 : 0.85} pe={0.24} />
          </div>
        );
      })}
    </>
  );
};
