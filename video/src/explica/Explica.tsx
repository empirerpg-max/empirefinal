// "O que é o Wrapped Empire 2026", em pé (1080x1920), para o feed e os stories.
//
// Mesmo jeito do vídeo de lançamento do Social: celular em perspectiva com
// telas de verdade, peças que saltam da tela, título em duas linhas
// desencontradas e uma cor chapada por cena. As cores são as do Wrapped.
// Sem spoiler: o artista, as capas e os números do celular são de exemplo.
import { AbsoluteFill, Audio, Img, staticFile, useCurrentFrame } from "remotion";
import { CartaWrapped } from "../../../src/components/Wrapped/CartaWrapped";
import { CATEGORIAS } from "../categoria/dados";
import { Fama } from "../comum/Fama";
import { catmull, mola, passo, prender } from "../motion/curvas";
import { Aurora, Celular, cor, Dedo, Etiqueta, Inunda, LARGURA, Sobe, Tela, Titulo } from "./pecas";
import * as R from "./roteiro";

const ESCURO = cor("palco");
const CLARO = cor("texto");

const Gancho: React.FC<{ t: number }> = ({ t }) => {
  const fundo = passo(t, R.GANCHO.mergulho - 0.25, R.CENAS.semanas);
  // Mergulha no zero: o miolo dele é o fundo da cena seguinte.
  const escala = Math.exp(Math.pow(fundo, 2.6) * 4.6) * (1 + t * 0.012);
  return (
    <AbsoluteFill style={{ background: ESCURO, color: CLARO }}>
      <AbsoluteFill style={{ transform: `scale(${escala})`, transformOrigin: "427px 939px" }}>
        <div style={{ position: "absolute", right: 0, top: 760, display: "flex", justifyContent: "center", left: -34, fontSize: 380, fontWeight: 900, letterSpacing: "-0.07em", lineHeight: 0.93 }}>
          {[..."2026"].map((d, i) => {
            const m = mola(t - R.GANCHO.digito(i), 9, 1);
            return (
              <span
                key={i}
                style={{
                  display: "inline-block", paddingRight: "0.05em", marginRight: "-0.05em", color: "transparent", opacity: passo(t, R.GANCHO.digito(i), R.GANCHO.digito(i) + 0.12),
                  // A aurora corre por dentro dos algarismos, contínua de um para o outro.
                  backgroundImage: `url(${staticFile("aurora-16x9.webp")})`, backgroundSize: "2300px auto", backgroundPosition: `${-260 - i * 235 - t * 95}px ${-250 - t * 26}px`,
                  backgroundClip: "text", WebkitBackgroundClip: "text", filter: "brightness(1.35) saturate(1.1)", transform: `translateY(${(1 - m) * 260}px)`,
                }}
              >
                {d}
              </span>
            );
          })}
        </div>
      </AbsoluteFill>
      <div style={{ position: "absolute", left: 72, right: 72, top: 600, fontSize: 122, fontWeight: 900, letterSpacing: "-0.05em", lineHeight: 1, opacity: 1 - passo(fundo, 0.1, 0.45) }}>
        <Sobe t={t} de={R.GANCHO.nome}>Wrapped Empire</Sobe>
      </div>
      <div style={{ position: "absolute", left: 72, right: 72, top: 1140, textAlign: "right", fontSize: 62, fontWeight: 500, letterSpacing: "-0.03em", opacity: 1 - passo(fundo, 0.1, 0.45) }}>
        <Sobe t={t} de={R.GANCHO.frase}>o que é e como funciona</Sobe>
      </div>
    </AbsoluteFill>
  );
};

const FAMILIAS = ["coral", "violeta", "ambar", "verde", "coral", "violeta"];

const Semanas: React.FC<{ t: number }> = ({ t }) => {
  const soma = mola(t - R.SOMA, 8, 1);
  return (
    <AbsoluteFill style={{ background: ESCURO, color: CLARO }}>
      <Titulo t={t} l1="49 semanas" l2="de 6 charts" />
      <div style={{ position: "absolute", left: 72, right: 72, top: 540 }}>
        {R.CHARTS.map((nome, i) => {
          const de = R.LINHA_DO_CHART(i);
          return (
            <div key={nome} style={{ marginBottom: 46 }}>
              <div style={{ fontSize: 46, fontWeight: 700, letterSpacing: "-0.03em", marginBottom: 12, lineHeight: 1.1 }}>
                <Sobe t={t} de={de - 0.15}>{nome}</Sobe>
              </div>
              <div style={{ position: "relative", height: 66 }}>
                {Array.from({ length: R.SEMANAS }, (_, s) => {
                  // Cada semana acende na sua vez; na soma, todas encostam e viram uma barra só.
                  const acesa = mola(t - de - s * 0.021, 15, 1);
                  const vao = 936 / R.SEMANAS;
                  return <div key={s} style={{ position: "absolute", left: s * vao, bottom: 0, width: vao * (0.62 + 0.42 * soma), height: 66, borderRadius: 5 * (1 - soma), background: cor(FAMILIAS[i]!), opacity: 0.13 + 0.87 * acesa, transform: `scaleY(${0.34 + 0.66 * acesa})`, transformOrigin: "bottom" }} />;
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", left: 72, top: 1650, fontSize: 60, fontWeight: 500, letterSpacing: "-0.03em" }}>
        <Sobe t={t} de={R.SOMA + 0.15}>Tudo que rolou em 2026, somado.</Sobe>
      </div>
    </AbsoluteFill>
  );
};

const Pontos: React.FC<{ t: number }> = ({ t }) => {
  const ALTO = 142;
  const feitos = R.FAIXAS.filter((_, i) => t >= R.DEGRAU(i)).length;
  const total = R.FAIXAS.reduce((s, [, p], i) => s + p * mola(t - R.DEGRAU(i), 12, 1), 0);
  const andar = R.FAIXAS.reduce((s, _, i) => s + (i ? mola(t - R.DEGRAU(i), 9, 0.92) : 0), 0);
  return (
    <AbsoluteFill style={{ color: ESCURO }}>
      <Titulo t={t} l1="Cada semana" l2="vale pontos" tam={126} />
      <div style={{ position: "absolute", left: 72, right: 72, top: 560, height: ALTO * 6 }}>
        {R.FAIXAS.map(([rotulo, pts], i) => {
          const entra = mola(t - 0.15 - i * 0.07, 10, 1);
          const acesa = feitos === i + 1 ? 1 : 0;
          return (
            <div key={rotulo} style={{ position: "absolute", left: 0, right: 0, top: (5 - i) * ALTO, height: ALTO - 14, borderRadius: 34, paddingLeft: 176, paddingRight: 44, display: "flex", alignItems: "center", justifyContent: "space-between", background: acesa ? ESCURO : "rgb(12 14 20 / 0.11)", color: acesa ? cor("violeta") : ESCURO, opacity: passo(t, 0.15 + i * 0.07, 0.3 + i * 0.07), transform: `translateY(${(1 - entra) * 90}px)`, letterSpacing: "-0.035em" }}>
              <span style={{ fontSize: 52, fontWeight: 700 }}>{rotulo}</span>
              <span style={{ fontSize: 78, fontWeight: 900 }}>{pts}</span>
            </div>
          );
        })}
        <Img src={staticFile("explica/capas/0.jpg")} style={{ position: "absolute", left: -14, top: 5 * ALTO - 16, width: 160, height: 160, borderRadius: 26, boxShadow: "0 26px 44px -8px rgb(7 8 12 / 0.55)", opacity: passo(t, 1.1, 1.25), transform: `translateY(${-andar * ALTO + (1 - mola(t - 1.1, 10, 1)) * 120}px) rotate(-4deg)` }} />
      </div>
      <div style={{ position: "absolute", left: 72, right: 72, top: 1450, display: "flex", alignItems: "baseline", gap: 26, letterSpacing: "-0.05em", opacity: passo(t, 1.4, 1.6) }}>
        <span style={{ fontSize: 190, fontWeight: 900, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{Math.round(total)}</span>
        <span style={{ fontSize: 52, fontWeight: 700, whiteSpace: "nowrap" }}>pontos em 6 semanas</span>
      </div>
      <div style={{ position: "absolute", left: 72, top: 1668 }}>
        <Etiqueta t={t} de={R.TAMBEM} fundo={ESCURO} texto={cor("violeta")} tam={44}>Streams, views e vendas também contam</Etiqueta>
      </div>
    </AbsoluteFill>
  );
};

const NOMES = CATEGORIAS.map((c) => c.categoria);
const Categorias: React.FC<{ t: number }> = ({ t }) => {
  // A roleta arranca rápido e assenta na última, que é a primeira da lista.
  const lista = [...NOMES.slice(1), NOMES[0]!];
  const onde = R.roleta(t, lista.length);
  const passo1 = 128;
  return (
    <AbsoluteFill style={{ color: ESCURO }}>
      <div style={{ position: "absolute", left: 60, top: 190, fontSize: 470, fontWeight: 900, letterSpacing: "-0.075em", lineHeight: 0.9 }}>
        <Sobe t={t} de={-0.1}>{NOMES.length}</Sobe>
      </div>
      <div style={{ position: "absolute", right: 72, top: 635, fontSize: 126, fontWeight: 900, letterSpacing: "-0.05em", lineHeight: 1 }}>
        <Sobe t={t} de={0.05}>categorias</Sobe>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 800, height: 960, overflow: "hidden", opacity: passo(t, 0.5, 0.8), maskImage: "linear-gradient(transparent, #000 30%, #000 70%, transparent)", WebkitMaskImage: "linear-gradient(transparent, #000 30%, #000 70%, transparent)" }}>
        {Array.from({ length: lista.length + 10 }, (_, k) => {
          const i = k - 5;
          const nome = lista[(i + lista.length) % lista.length]!;
          const d = i - onde;
          if (Math.abs(d) > 4.6) return null;
          const perto = prender(1 - Math.abs(d));
          const tam = Math.min(84, 1630 / nome.length);
          return (
            <div key={i} style={{ position: "absolute", left: 72, top: 480 + d * passo1, fontSize: tam, fontWeight: 900, letterSpacing: "-0.045em", lineHeight: 1, whiteSpace: "nowrap", opacity: 0.26 + 0.74 * perto, transform: `translateY(-50%) scale(${0.86 + 0.14 * perto})`, transformOrigin: "left center" }}>
              {nome}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const ALTA = 372;
/** Uma caixinha: a tampa gira na dobradiça e mostra a posição. */
const Caixa: React.FC<{ t: number; i: number; x: number; y: number; lado: number; pos: number; capa: number }> = ({ t, i, x, y, lado, pos, capa }) => {
  const entra = mola(t - 0.1 - i * 0.07, 9, 1);
  const abre = mola(t - R.ABRE(i), 7, 0.86);
  return (
    <div style={{ position: "absolute", left: x, top: y, width: lado, height: ALTA, perspective: 1500, opacity: passo(t, 0.1 + i * 0.07, 0.25 + i * 0.07), transform: `translateY(${(1 - entra) * 160}px)` }}>
      <div style={{ position: "absolute", inset: 0, borderRadius: 44, overflow: "hidden", boxShadow: "inset 0 0 0 3px rgb(249 253 254 / 0.16)" }}>
        <Img src={staticFile(`explica/capas/${capa}.jpg`)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", filter: `brightness(${0.35 + 0.5 * prender(abre)})`, transform: `scale(${1.25 - 0.15 * prender(abre)})` }} />
        <div style={{ position: "absolute", left: 30, bottom: 20, fontSize: 150, fontWeight: 900, letterSpacing: "-0.06em", lineHeight: 1 }}>{pos}º</div>
      </div>
      <div style={{ position: "absolute", inset: 0, borderRadius: 44, background: "linear-gradient(150deg, #2b2e3d, #171922 62%, #11131b)", boxShadow: "inset 0 0 0 3px rgb(249 253 254 / 0.12), 0 30px 50px -20px rgb(0 0 0 / 0.7)", transformOrigin: "left center", transform: `rotateY(${-abre * 128}deg)`, opacity: 1 - passo(abre, 0.72, 0.98), display: "grid", placeItems: "center", fontSize: 120, fontWeight: 900, color: "rgb(249 253 254 / 0.3)" }}>
        {abre < 0.7 && pos}
      </div>
    </div>
  );
};

const Cerimonia: React.FC<{ t: number }> = ({ t }) => {
  const lado = 288;
  const luz = mola(t - R.UM_BRILHA, 5, 1) * (0.86 + 0.14 * Math.sin(t * 3.1));
  const entra = mola(t - 0.45, 9, 1);
  return (
    <AbsoluteFill style={{ background: ESCURO, color: CLARO }}>
      <Aurora t={t} giro={42} altura={760} forca={0.62} />
      <Titulo t={t} l1="Na cerimônia," l2="do 5º ao 1º" tam={130} />
      {[5, 4, 3, 2].map((pos, i) => (
        <Caixa key={pos} t={t} i={i} pos={pos} capa={i + 1} lado={lado} x={72 + (i % 2) * (lado + 26)} y={580 + Math.floor(i / 2) * (ALTA + 26)} />
      ))}
      {/* O primeiro lugar fica fechado: só a luz escapa pelas frestas. */}
      <div style={{ position: "absolute", left: 72 + 2 * (lado + 26), top: 580, width: 308, height: ALTA * 2 + 26, opacity: passo(t, 0.45, 0.6), transform: `translateY(${(1 - entra) * 160}px) scale(${1 + luz * 0.015})` }}>
        <div style={{ position: "absolute", inset: -90, borderRadius: 130, background: cor("ambar"), filter: "blur(70px)", opacity: luz * 0.42 }} />
        <div style={{ position: "absolute", inset: -5, borderRadius: 49, background: cor("ambar"), opacity: luz }} />
        <div style={{ position: "absolute", inset: 0, borderRadius: 44, background: "linear-gradient(150deg, #2b2e3d, #171922 62%, #11131b)", boxShadow: "inset 0 0 0 3px rgb(249 253 254 / 0.12)", display: "grid", placeItems: "center", fontSize: 330, fontWeight: 900, letterSpacing: "-0.05em", color: `color-mix(in oklab, ${cor("ambar")} ${Math.round(prender(luz) * 100)}%, rgb(249 253 254 / 0.3))` }}>
          1
        </div>
      </div>
      <div style={{ position: "absolute", left: 72, right: 72, top: 1430, fontSize: 74, fontWeight: 700, letterSpacing: "-0.04em", lineHeight: 1.12 }}>
        <Sobe t={t} de={R.UM_BRILHA + 0.2}>O vencedor de cada</Sobe>
        <Sobe t={t} de={R.UM_BRILHA + 0.32}>categoria só abre lá.</Sobe>
      </div>
      <div style={{ position: "absolute", left: 72, top: 1668 }}>
        <Etiqueta t={t} de={R.PERFORMANCES} fundo={cor("coral")} texto={ESCURO} tam={50}>E tem performances no meio</Etiqueta>
      </div>
    </AbsoluteFill>
  );
};

const Exemplo: React.FC<{ t: number; de: number }> = ({ t, de }) => (
  <div style={{ position: "absolute", left: 0, right: 0, bottom: 58, textAlign: "center", fontSize: 32, fontWeight: 500, color: ESCURO, opacity: passo(t, de, de + 0.3) * 0.75 }}>Artista e números de exemplo</div>
);

const Ano: React.FC<{ t: number }> = ({ t }) => {
  const [carta, streams, top] = [R.TELAS[1].de, R.TELAS[2].de, R.TELAS[3].de];
  const x = catmull([[0, 540], [carta - 0.2, 540], [carta + 0.8, 480], [streams, 480], [streams + 0.8, 566], [top, 566], [top + 0.9, 540], [13, 540]])(t);
  const giro = catmull([[0, -13], [carta - 0.2, -9], [carta + 0.8, 15], [streams, 13], [streams + 0.8, -15], [top, -13], [top + 0.9, 9], [13, -9]])(t);
  const salta = mola(t - carta - 0.45, 8, 0.92) * (1 - passo(t, streams - 0.25, streams + 0.05));
  const numero = mola(t - streams - 0.45, 8, 0.92) * (1 - passo(t, top - 0.25, top + 0.05));
  return (
    <AbsoluteFill style={{ color: ESCURO }}>
      {R.TELAS.slice(1).map((c) => (
        <Inunda key={c.tela} t={t} de={c.de} origem={[x, 1070]} fundo={cor(c.cor)} />
      ))}
      <Titulo t={t} l1="Depois, o ano" l2="do seu artista" tam={124} />
      <Celular t={t} de={-0.2} x={x} y={1125} rotY={giro} escala={0.95}>
        {R.TELAS.map((c, i) => {
          const prox = R.TELAS[i + 1];
          if (t < c.de || (prox && t > prox.de + 0.7)) return null;
          return <Tela key={c.tela} nome={c.tela} k={i ? mola(t - c.de, 10, 1) : 1} sai={prox ? mola(t - prox.de, 10, 1) : 0} />;
        })}
        <Dedo t={t} em={R.TOQUE_NO_ARTISTA} x={76} y={478} />
      </Celular>
      {salta > 0.004 && (
        <div style={{ position: "absolute", left: 236, top: 660, width: 660, opacity: prender(salta * 14), transform: `translate(${(1 - salta) * -80}px, ${(1 - salta) * -10 + Math.sin(t * 1.4) * 8}px) scale(${0.72 + 0.28 * salta}) rotate(${5 * salta}deg)`, filter: "drop-shadow(0 50px 50px rgb(7 8 12 / 0.5))" }}>
          <CartaWrapped
            acento="violeta" ano={2026} nome="Seu Artista" colocacao="17º artista do ano"
            metricas={[{ rotulo: "Músicas", valor: "9" }, { rotulo: "Melhor posição", valor: "nº 2" }]}
            foto={<Img src={staticFile("explica/capas/5.jpg")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />}
          />
        </div>
      )}
      {numero > 0.004 && (
        <div style={{ position: "absolute", left: 176, top: 940, width: 740, textAlign: "center", background: ESCURO, color: cor("verde"), borderRadius: 56, padding: "34px 46px 42px", opacity: prender(numero * 14), transform: `translateY(${Math.sin(t * 1.4) * 8}px) scale(${0.76 + 0.24 * numero}) rotate(${-4 * numero}deg)`, boxShadow: "0 50px 80px -20px rgb(7 8 12 / 0.6)" }}>
          <div style={{ fontSize: 44, fontWeight: 700, letterSpacing: "-0.03em" }}>Streams no Spotify</div>
          <div style={{ fontSize: 190, fontWeight: 900, letterSpacing: "-0.06em", lineHeight: 1, whiteSpace: "nowrap" }}>1,28 bi</div>
        </div>
      )}
      <div style={{ position: "absolute", left: 0, right: 0, top: 1400, textAlign: "center" }}>
        <Etiqueta t={t} de={0.95} fundo={ESCURO} texto={CLARO} tam={50} style={{ opacity: passo(t, 0.95, 1.1) * (1 - passo(t, carta, carta + 0.2)) }}>No app: Catálogo, aba Wrapped</Etiqueta>
      </div>
      <Exemplo t={t} de={0.9} />
    </AbsoluteFill>
  );
};

const DESTINOS = ["No feed", "Nos stories", "Ou só baixa"];
/** Onde a imagem está na tela do Social, em pontos de 390 x 844: a janela da mídia mostra só o meio dela. */
const NA_MIDIA = { meio: 759, largura: 344.5, corte: 34.3 };
const Posta: React.FC<{ t: number }> = ({ t }) => {
  const social = mola(t - R.ABRE_SOCIAL, 7, 1);
  const voa = mola(t - R.VOA, 5.5, 1);
  // Da janela da mídia, no Social, até a frente do quadro.
  const ponto = 0.95 * (LARGURA / 390);
  const de = { l: NA_MIDIA.largura * ponto, y: 1125 + (NA_MIDIA.meio - 422) * ponto };
  const l = de.l + (556 - de.l) * voa;
  const corte = NA_MIDIA.corte * (1 - passo(t, R.VOA, R.VOA + 0.5));
  return (
    <AbsoluteFill style={{ color: ESCURO }}>
      <Titulo t={t} l1="Posta direto" l2="no Social" tam={150} />
      <Celular t={t} de={-0.2} x={540 - voa * 960} y={1125 + voa * 90} rotY={(-10 + voa * 34) * (1 - social * (1 - voa))} rotZ={-voa * 9} escala={0.95}>
        <Tela nome="folha" k={1} sai={social} />
        {social > 0 && <Tela nome="composer" k={social} sai={0} />}
        <Dedo t={t} em={R.TOQUE_NO_BOTAO} x={195} y={726} />
      </Celular>
      {t > R.VOA && (
        <Img src={staticFile("explica/stories.png")} style={{ position: "absolute", left: 540 - l / 2, top: de.y + (1014 - de.y) * voa - (l * 16) / 18, width: l, height: (l * 16) / 9, clipPath: `inset(${corte}% 0 round ${26 + voa * 22}px)`, transform: `rotate(${voa * (3 + Math.sin(t * 1.2) * 0.8)}deg)` }} />
      )}
      <div style={{ position: "absolute", left: 40, right: 40, top: 1640, display: "flex", justifyContent: "center", gap: 14 }}>
        {DESTINOS.map((d, i) => (
          <Etiqueta key={d} t={t} de={R.DESTINO(i)} fundo={i === 2 ? CLARO : ESCURO} texto={i === 2 ? ESCURO : cor("ambar")} tam={46}>{d}</Etiqueta>
        ))}
      </div>
      <Exemplo t={t} de={0.9} />
    </AbsoluteFill>
  );
};

const Fim: React.FC<{ t: number }> = ({ t }) => {
  const q = Math.floor(prender(t * R.FPS - 14, 0, 47));
  const sobe = mola(t - R.FIM.fama, 7, 1);
  return (
    <AbsoluteFill style={{ background: ESCURO, color: CLARO }}>
      <Aurora t={t + 3} altura={980} />
      <div style={{ position: "absolute", left: 72, top: 650, opacity: passo(t, R.FIM.fama, R.FIM.fama + 0.2), transform: `translateY(${(1 - sobe) * 110}px)` }}>
        <Fama acao="sorrir" de={q} ate={q} altura={330} />
      </div>
      <div style={{ position: "absolute", left: 72, right: 72, top: 1080, fontSize: 156, fontWeight: 900, letterSpacing: "-0.055em", lineHeight: 0.98 }}>
        <Sobe t={t} de={R.FIM.nome}>Wrapped</Sobe>
        <Sobe t={t} de={R.FIM.nome + 0.12}>Empire 2026</Sobe>
      </div>
      <div style={{ position: "absolute", left: 76, top: 1430, fontSize: 74, fontWeight: 500, letterSpacing: "-0.035em" }}>
        <Sobe t={t} de={R.FIM.frase}>Vem aí.</Sobe>
      </div>
    </AbsoluteFill>
  );
};

/** De onde nasce cada cor: do objeto que fechou a cena anterior. */
const ORDEM: Array<{ nome: R.NomeDaCena; Cena: React.FC<{ t: number }>; fundo: string; origem?: [number, number] }> = [
  { nome: "gancho", Cena: Gancho, fundo: ESCURO },
  { nome: "semanas", Cena: Semanas, fundo: ESCURO },
  { nome: "pontos", Cena: Pontos, fundo: cor("violeta"), origem: [1000, 1500] },
  { nome: "categorias", Cena: Categorias, fundo: cor("coral"), origem: [140, 640] },
  { nome: "cerimonia", Cena: Cerimonia, fundo: ESCURO, origem: [420, 1280] },
  { nome: "ano", Cena: Ano, fundo: cor("verde"), origem: [854, 880] },
  { nome: "posta", Cena: Posta, fundo: cor("ambar"), origem: [540, 1130] },
  { nome: "fim", Cena: Fim, fundo: ESCURO, origem: [716, 1068] },
];
const TROCA = 0.3;

export const Explica: React.FC = () => {
  const t = useCurrentFrame() / R.FPS;
  return (
    <AbsoluteFill style={{ background: ESCURO, fontFamily: "'Geist Variable', sans-serif" }}>
      {ORDEM.map(({ nome, Cena, fundo, origem }, i) => {
        const de = R.CENAS[nome];
        const prox = ORDEM[i + 1];
        const ate = prox ? R.CENAS[prox.nome] + (prox.origem ? TROCA + 0.05 : 0) : R.DURACAO + 1;
        if (t < de - (origem ? TROCA : 0) || t >= ate) return null;
        const cena = <Cena t={t - de} />;
        return origem ? <Inunda key={nome} t={t} de={de - TROCA} origem={origem} fundo={fundo}>{cena}</Inunda> : <AbsoluteFill key={nome}>{cena}</AbsoluteFill>;
      })}
      <Audio src={staticFile("explica/trilha.m4a")} />
    </AbsoluteFill>
  );
};
