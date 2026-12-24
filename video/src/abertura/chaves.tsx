import { AbsoluteFill } from "remotion";
import { Cena } from "../cena/Cena";
import { MarDeCartas, Raios } from "../cena/MarDeCartas";
import { Fama } from "../comum/Fama";
import { CartaWrapped } from "../../../src/components/Wrapped/CartaWrapped";
import "../estilo.css";

// Os quatro momentos da abertura, parados, para aprovar a IMAGEM antes de
// qualquer animação. Um still custa segundos; a peça inteira, minutos — e foi
// tentando acertar a imagem a cada render de 465 quadros que a primeira
// tentativa queimou tempo sem chegar perto das referências.
//
// A estrutura é a da referência do prêmio, com o nosso material no lugar do
// dela: um campo de objetos em perspectiva com um marcado no meio (lá caixas
// cinzas com grafite, aqui as cartas do Wrapped), a câmera entra, o mascote
// sai com raios, e a tela final é chapada no acento, com ele ao centro e
// rodapé com a data.

/** 1. O campo: o mar de cartas, a câmera ainda longe. */
export const Chave1 = () => (
  <Cena familia="violeta" avanco={0.14} luz={0.34} rodape="EMPIRE HUB">
    <MarDeCartas
      avanco={0}
      central={
        <CartaWrapped
          acento="coral"
          nome="2026"
          metricas={[{ rotulo: "A cerimônia", valor: "começa" }]}
          colocacao={1}
          ano="2026"
        />
      }
    />
  </Cena>
);

/** 2. A câmera entrou e a carta se abriu: a Fama sai. */
export const Chave2 = () => (
  <Cena familia="coral" avanco={0.5} luz={0.68} rodape="EMPIRE HUB">
    <MarDeCartas avanco={0.82} />
    <AbsoluteFill style={{ opacity: 0.85 }}>
      <Raios cor="var(--wrapped-ambar)" quantos={34} alcance={1400} />
    </AbsoluteFill>
    <AbsoluteFill className="items-center justify-center">
      <Fama acao="susto" de={8} ate={8} altura={500} />
    </AbsoluteFill>
  </Cena>
);

/**
 * 3. A rajada: o número é o herói.
 *
 * Nas 33 referências, nas cenas de dado o número ocupa de 15% a 19% da largura
 * da tela — em 1920, de 288 a 365 px. É a peça que dá o peso, e é o que a
 * primeira tentativa não tinha em lugar nenhum.
 */
export const Chave3 = () => (
  <Cena familia="ambar" avanco={0.46} luz={0.82}>
    <AbsoluteFill style={{ opacity: 0.55 }}>
      <Raios cor="var(--wrapped-ambar)" quantos={22} alcance={1500} giro={12} origem={[79, 44]} />
    </AbsoluteFill>
    <div className="flex h-full flex-col justify-center">
      <span className="text-wrapped-texto" style={{ fontSize: 46, fontWeight: 600 }}>
        O ano dos charts em
      </span>
      <span
        className="text-wrapped-ambar"
        style={{ fontSize: 310, fontWeight: 800, letterSpacing: "-0.055em", lineHeight: 0.8 }}
      >
        2026
      </span>
      <span className="text-wrapped-texto-fraco" style={{ fontSize: 32, marginTop: 20, maxWidth: 820 }}>
        Hot 100 · Spotify · Apple Music · YouTube · Digital Sales · Billboard 200
      </span>
    </div>
    <div className="absolute right-[6%] top-1/2 -translate-y-1/2">
      <Fama acao="esticar-e-partir" de={92} ate={92} altura={248} />
    </div>
  </Cena>
);

/**
 * 4. A chegada: a tela chapada no acento, ela ao centro, o nome e a data.
 *
 * O fundo é o `--wrapped-verde` do app, que é o nosso verde-limão — a
 * referência termina exatamente assim, numa tela chapada e vibrante com o
 * mascote no meio e os objetos do cenário soltos em volta.
 *
 * A Fama leva contorno escuro, e não é enfeite: ela é violeta (#957af8) e,
 * sobre qualquer fundo claro da paleta, o contraste fica entre 1,4 e 3,0 — ela
 * desaparece. Medi isso antes de desenhar. O contorno é também o que a
 * referência faz com o mascote dela.
 */
export const Chave4 = () => (
  <AbsoluteFill className="bg-wrapped-verde overflow-hidden">
    <AbsoluteFill style={{ opacity: 0.16 }}>
      <Raios cor="var(--wrapped-palco)" quantos={30} alcance={1500} />
    </AbsoluteFill>
    {[
      { x: -41, y: -24, g: -18, nome: "AURORA" }, { x: 40, y: -28, g: 15, nome: "KAIO" },
      { x: -44, y: 27, g: 11, nome: "RAYNA" }, { x: 43, y: 25, g: -13, nome: "NOVA" },
    ].map((c) => (
      <div
        key={c.nome}
        className="absolute left-1/2 top-1/2"
        style={{
          transform: `translate(-50%,-50%) translate(${c.x}vw, ${c.y}vh) rotate(${c.g}deg)`,
          width: 220,
          containerType: "inline-size",
          filter: "drop-shadow(0 10px 24px rgb(0 0 0 / 0.3))",
        }}
      >
        <CartaWrapped acento="violeta" nome={c.nome} metricas={[{ rotulo: "No ano", valor: "—" }]} colocacao={1} ano="2026" />
      </div>
    ))}
    <AbsoluteFill className="items-center justify-center" style={{ paddingTop: "6%" }}>
      <div style={{ filter: "drop-shadow(0 0 0 var(--wrapped-palco)) drop-shadow(0 6px 0 var(--wrapped-palco)) drop-shadow(0 -6px 0 var(--wrapped-palco)) drop-shadow(6px 0 0 var(--wrapped-palco)) drop-shadow(-6px 0 0 var(--wrapped-palco))" }}>
        <Fama acao="piscar" de={38} ate={38} altura={500} />
      </div>
    </AbsoluteFill>
    <div className="absolute inset-x-0 top-[7%] flex flex-col items-center">
      <span className="text-wrapped-palco" style={{ fontSize: 48, fontWeight: 700, letterSpacing: "0.1em" }}>
        WRAPPED EMPIRE
      </span>
      <span className="text-wrapped-palco" style={{ fontSize: 210, fontWeight: 800, letterSpacing: "-0.05em", lineHeight: 0.84 }}>
        2026
      </span>
    </div>
    <div className="absolute inset-x-0 bottom-[5%] flex items-center justify-center gap-5">
      <span className="text-wrapped-palco" style={{ fontSize: 26, fontWeight: 700, letterSpacing: "0.2em" }}>
        EMPIRE HUB
      </span>
      <span className="text-wrapped-palco" style={{ fontSize: 26, fontWeight: 800, letterSpacing: "0.04em" }}>
        2026.12.31
      </span>
    </div>
  </AbsoluteFill>
);
