import { AbsoluteFill, OffthreadVideo, staticFile, useCurrentFrame } from "remotion";
import { CartaWrapped } from "../../../src/components/Wrapped/CartaWrapped";
import { mola, passo, prender } from "../motion/curvas";
import { type Bloco, roteiroDaCategoria } from "./tempos";
import { COEXISTEM, TROCA, aQueEntra, aQueSai, zoomDaCena } from "./motion";
import { bordaDeVidro, fundoDeVidro, raioDoVidro } from "./vidro";
import type { CategoriaDaPremiacao, ItemDoPodio } from "./ler-podios";

// O anúncio de uma categoria: a contagem do 5º ao 1º.
//
// Serve às 21 categorias sem mudar uma linha — o que muda é o objeto que ela
// recebe. É isso que faz com que inserir os vídeos seja a única coisa que
// sobra para fazer à mão.
//
// As três regras vêm das duas referências medidas em
// docs/wrapped/estudo-referencias-categoria.md, e são o oposto da abertura:
//
// 1. ESCURO E PARADO. Luz entre 35 e 70, movimento abaixo de 2. As referências
//    passam 99% e 72% dos quadros praticamente paradas. Não é preguiça delas:
//    um anúncio de categoria é momento de LEITURA — um nome, uma pontuação, um
//    critério — e movimento compete com leitura. O que se mexe aqui é o vídeo
//    dentro do quadro, não o quadro.
// 2. NENHUM CORTE entre posições. Zero cortes em 27 segundos somados nas duas
//    referências; a troca é um deslize com o fundo mudando de cor junto.
// 3. O TOP 5 NUNCA SAI DA TELA. É ele que diz onde estamos na contagem. Sem
//    ele, cada posição é uma tela solta e ninguém sabe quantas faltam.

/** Um item do pódio com o vídeo que o dono vai inserindo. */
export interface ItemComVideo extends ItemDoPodio {
  /** Arquivo em video/public/categorias/. Ausente, entra a carta. */
  video?: string;
}

export interface DadosDaCategoria {
  categoria: string;
  recorte: string;
  criterio: string;
  /** "pts", "streams", "vendas", "views" — o que a pontuação conta. */
  unidade: string;
  itens: ItemComVideo[];
}

const ACENTOS = ["coral", "violeta", "ambar", "verde"] as const;
/** A cor de cada posição. O 1º leva o âmbar, que é a cor de prêmio da paleta. */
const CORES: Record<number, (typeof ACENTOS)[number]> = {
  5: "violeta", 4: "verde", 3: "coral", 2: "violeta", 1: "ambar",
};

export const Categoria: React.FC<{ dados: DadosDaCategoria }> = ({ dados }) => {
  const blocos = roteiroDaCategoria(dados.itens.length);
  const q = useCurrentFrame();

  // As posições são desenhadas numa PILHA, não em `Sequence` separadas.
  //
  // Na referência, por nove quadros de cada troca a tela que sai e a que entra
  // estão visíveis ao mesmo tempo, em escalas diferentes — não existe um
  // instante em que só uma apareça. `Sequence` corta no fim do bloco, então
  // com ela isso é impossível: a anterior simplesmente some. Era por isso que
  // o primeiro modelo parecia slideshow.
  const visiveis = blocos.filter((b) => q >= b.de - TROCA && q < b.de + b.dura);

  return (
    <AbsoluteFill className="bg-wrapped-palco">
      {visiveis.map((b) => (
        <Camada key={`${b.pos}-${b.de}`} dados={dados} bloco={b} agora={q} />
      ))}
    </AbsoluteFill>
  );
};

/**
 * Uma posição na pilha, com o seu lugar na troca.
 *
 * Três estados: entrando (vem de baixo, menor, crescendo), em cena (zoom lento
 * e contínuo) e saindo (cresce, sobe e borra). A que sai vira o primeiro plano
 * por um instante, que é o contrário do que a intuição pede e é o que a
 * referência faz: dá a sensação de a câmera atravessar a interface.
 */
const Camada: React.FC<{
  dados: DadosDaCategoria;
  bloco: Bloco;
  agora: number;
}> = ({ dados, bloco, agora }) => {
  const q = agora - bloco.de;
  const saindo = q >= bloco.dura - TROCA + COEXISTEM;
  const entrando = q < 0;

  let escala = zoomDaCena(Math.max(0, q), bloco.dura);
  let sobe = 0;
  let borrao = 0;
  let opacidade = 1;
  let z = 1;

  if (entrando) {
    const e = aQueEntra((q + TROCA) / TROCA);
    escala = e.escala;
    sobe = e.sobe;
    borrao = e.borrao;
    opacidade = e.opacidade;
    z = 0; // a que entra vai por baixo
  } else if (saindo) {
    const t = (q - (bloco.dura - TROCA + COEXISTEM)) / (TROCA - COEXISTEM);
    const sa = aQueSai(t);
    escala *= sa.escala;
    sobe = -sa.sobe;
    borrao = sa.borrao;
    opacidade = sa.opacidade;
    z = 2; // a que sai passa por cima
  }

  return (
    <AbsoluteFill
      style={{
        zIndex: z,
        opacity: opacidade,
        transform: `scale(${escala}) translateY(${sobe * 34}%)`,
        filter: borrao > 0.2 ? `blur(${borrao}px)` : undefined,
      }}
    >
      {bloco.pos === 0 ? (
        <Cartela dados={dados} q={Math.max(0, q)} />
      ) : (
        <UmaPosicao dados={dados} bloco={bloco} q={Math.max(0, q)} />
      )}
    </AbsoluteFill>
  );
};

/** A abertura da categoria: o nome e o critério, sozinhos. */
const Cartela: React.FC<{ dados: DadosDaCategoria; q: number }> = ({ dados, q }) => {
  const entra = mola(q / 30, 9, 0.8);
  return (
    <AbsoluteFill className="items-center justify-center px-[12%]" style={{ flexDirection: "column" }}>
      <span
        className="text-wrapped-ambar"
        style={{
          fontSize: 22, fontWeight: 800, letterSpacing: "0.26em",
          opacity: passo(q, 4, 18),
          transform: `translateY(${(1 - entra) * 16}px)`,
        }}
      >
        WRAPPED EMPIRE 2026
      </span>
      <span
        className="text-wrapped-texto mt-5 text-center"
        style={{
          fontSize: 86, fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1.05,
          opacity: passo(q, 8, 26),
          transform: `translateY(${(1 - mola((q - 6) / 30, 9, 0.8)) * 26}px)`,
        }}
      >
        {dados.categoria}
      </span>
      {dados.recorte !== "Geral" && (
        <span
          className="bg-wrapped-ambar text-wrapped-palco mt-6"
          style={{
            fontSize: 20, fontWeight: 800, letterSpacing: "0.2em", padding: "8px 16px",
            opacity: passo(q, 16, 30),
          }}
        >
          {dados.recorte.toUpperCase()}
        </span>
      )}
      <span
        className="text-wrapped-texto-fraco mt-9 max-w-[62%] text-center"
        style={{ fontSize: 25, fontWeight: 500, lineHeight: 1.45, opacity: passo(q, 24, 44) }}
      >
        {dados.criterio}
      </span>
    </AbsoluteFill>
  );
};

/** Uma posição do pódio: o vídeo, a ficha e o top 5. */
const UmaPosicao: React.FC<{ dados: DadosDaCategoria; bloco: Bloco; q: number }> = ({
  dados, bloco, q,
}) => {
  const respiro = bloco.pos === -1;
  // No respiro ninguém está aceso: é o pódio inteiro, com o primeiro coberto.
  const item = respiro ? undefined : dados.itens.find((i) => i.pos === bloco.pos);
  const cor = respiro ? "ambar" : CORES[bloco.pos] ?? "violeta";

  // A entrada e a saída da CAMADA inteira ficam em `Camada`; aqui só o que
  // acontece dentro da cena enquanto ela está em cartaz.

  return (
    <AbsoluteFill>
      {/* O brilho do fundo na cor da posição, como nas duas referências. */}
      <AbsoluteFill
        style={{
          background:
            `radial-gradient(135% 115% at 50% 108%, var(--wrapped-${cor}) 0%, transparent 72%)`,
          opacity: 0.46,
        }}
      />

      {!respiro && item && (
        <AbsoluteFill>
          <OQueToca item={item} cor={cor} grande={bloco.pos === 1} />
          <Ficha dados={dados} item={item} cor={cor} />
        </AbsoluteFill>
      )}

      {respiro && (
        <AbsoluteFill className="items-center justify-center">
          <span
            className="text-wrapped-texto-fraco"
            style={{ fontSize: 30, fontWeight: 700, letterSpacing: "0.22em", opacity: passo(q, 6, 24) }}
          >
            E O PRIMEIRO LUGAR…
          </span>
        </AbsoluteFill>
      )}

      <Podio dados={dados} atual={bloco.pos} />
      <Rodape dados={dados} />
    </AbsoluteFill>
  );
};

/**
 * O que toca: o vídeo que o dono inseriu, ou a carta do artista enquanto não
 * existe vídeo.
 *
 * A peça nunca fica com um buraco esperando arquivo. Isso é o que permite
 * montar a cerimônia inteira hoje e ir trocando carta por vídeo conforme eles
 * chegam, sem refazer nada.
 */
const OQueToca: React.FC<{ item: ItemComVideo; cor: string; grande: boolean }> = ({
  item, cor, grande,
}) => {
  // O primeiro lugar ocupa mais tela: é o que a contagem vinha construindo.
  const lado = grande ? "64%" : "47%";
  return (
    <div
      className="absolute overflow-hidden"
      style={{
        left: "7%",
        top: grande ? "14%" : "19%",
        width: lado,
        aspectRatio: "16 / 9",
        // 3,9% da largura do quadro, medido na referência: 75 px em 1920. O
        // que eu tinha posto era 18, e isso sozinho já lia como "caixa".
        borderRadius: raioDoVidro(1920),
        // Sombra, fio claro de 2 px tomando a cor da cena, sombra interna.
        // Uma borda de 1 px chapada não produz nada disso.
        boxShadow: bordaDeVidro(`var(--wrapped-${cor})`),
      }}
    >
      {item.video ? (
        <OffthreadVideo
          src={staticFile(`categorias/${item.video}`)}
          muted={false}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      ) : (
        <SemVideoAinda item={item} cor={cor} />
      )}
    </div>
  );
};

const SemVideoAinda: React.FC<{ item: ItemComVideo; cor: string }> = ({ item, cor }) => (
  <AbsoluteFill className="bg-wrapped-palco items-center justify-center">
    {/* A carta ocupa a altura do espaço, não um tamanho fixo: pequena no meio
        de um retângulo grande, ela parecia um erro de carregamento em vez de
        um lugar reservado. */}
    <div style={{ height: "86%", aspectRatio: "900 / 1260", containerType: "inline-size" }}>
      <CartaWrapped
        acento={cor as (typeof ACENTOS)[number]}
        nome={item.rotulo.split(" - ")[0]}
        metricas={[{ rotulo: "Pontos", valor: String(item.valor) }]}
        colocacao={item.pos}
        ano="2026"
      />
    </div>
  </AbsoluteFill>
);

/** A ficha: posição, nome, pontuação e os números que a justificam. */
const Ficha: React.FC<{ dados: DadosDaCategoria; item: ItemComVideo; cor: string }> = ({
  dados, item, cor,
}) => {
  const q = useCurrentFrame();
  const [artista, ...obra] = item.rotulo.split(" - ");
  return (
    <div
      className="absolute"
      style={{
        right: "7%",
        top: "22%",
        width: "32%",
        textAlign: "right",
        padding: "34px 34px 38px",
        borderRadius: raioDoVidro(1920),
        boxShadow: bordaDeVidro(`var(--wrapped-${cor})`, 0.6),
        ...fundoDeVidro(34),
      }}
    >
      <div
        style={{
          fontSize: 150, fontWeight: 800, lineHeight: 0.85, letterSpacing: "-0.05em",
          color: `var(--wrapped-${cor})`,
          opacity: passo(q, 1, 9),
          transform: `translateX(${(1 - mola(q / 30, 16, 0.9)) * 22}px)`,
        }}
      >
        {String(item.pos).padStart(2, "0")}
      </div>
      <div
        className="text-wrapped-texto mt-4"
        style={{
          fontSize: 48, fontWeight: 800, letterSpacing: "-0.02em", lineHeight: 1.08,
          opacity: passo(q, 4, 13),
        }}
      >
        {artista}
      </div>
      {obra.length > 0 && (
        <div
          className="text-wrapped-texto-fraco mt-1"
          style={{ fontSize: 28, fontWeight: 600, lineHeight: 1.2, opacity: passo(q, 7, 16) }}
        >
          {obra.join(" - ")}
        </div>
      )}
      <div
        className="mt-6 flex items-baseline justify-end gap-2"
        style={{ opacity: passo(q, 10, 19) }}
      >
        <span style={{ fontSize: 58, fontWeight: 800, color: `var(--wrapped-${cor})`, letterSpacing: "-0.03em" }}>
          {item.valor.toLocaleString("pt-BR")}
        </span>
        <span className="text-wrapped-texto-fraco" style={{ fontSize: 22, fontWeight: 700, letterSpacing: "0.14em" }}>
          {dados.unidade.toUpperCase()}
        </span>
      </div>
      {item.detalhe && (
        <div
          className="text-wrapped-texto-fraco mt-3"
          style={{ fontSize: 21, fontWeight: 500, opacity: passo(q, 13, 22) }}
        >
          {item.detalhe}
        </div>
      )}
    </div>
  );
};

/** O top 5 embaixo, que nunca sai da tela. */
const Podio: React.FC<{ dados: DadosDaCategoria; atual: number }> = ({ dados, atual }) => (
  <div
    className="absolute inset-x-[7%] bottom-[9%] flex gap-3"
    style={{
      padding: "16px 22px 20px",
      borderRadius: raioDoVidro(1920) * 0.7,
      boxShadow: bordaDeVidro("var(--wrapped-palco)", 0.5),
      ...fundoDeVidro(28),
    }}
  >
    {[...dados.itens].sort((a, b) => b.pos - a.pos).map((it) => {
      const aceso = it.pos === atual;
      // Já mostrado = já contamos. Ainda por vir = segredo, inclusive o nome.
      const jaFoi = atual > 0 && it.pos > atual;
      const segredo = it.pos === 1 && atual !== 1;
      return (
        <div
          key={it.pos}
          className="min-w-0 flex-1 px-1"
          style={{
            borderTop: `3px solid ${aceso ? `var(--wrapped-${CORES[it.pos] ?? "violeta"})` : "var(--wrapped-linha)"}`,
            paddingTop: 11,
            opacity: aceso ? 1 : jaFoi ? 0.4 : 0.6,
          }}
        >
          <div
            className="text-wrapped-texto-fraco"
            style={{ fontSize: 15, fontWeight: 800, letterSpacing: "0.18em" }}
          >
            {String(it.pos).padStart(2, "0")}
          </div>
          <div
            className="text-wrapped-texto truncate"
            style={{ fontSize: 19, fontWeight: 700, marginTop: 3 }}
          >
            {segredo ? "— — —" : it.rotulo}
          </div>
        </div>
      );
    })}
  </div>
);

/** O critério, em letra pequena, o tempo todo. */
const Rodape: React.FC<{ dados: DadosDaCategoria }> = ({ dados }) => (
  <div className="absolute inset-x-[7%] bottom-[3.2%] flex items-center gap-4">
    <span
      className="bg-wrapped-texto-fraco text-wrapped-palco shrink-0"
      style={{ fontSize: 13, fontWeight: 800, letterSpacing: "0.18em", padding: "5px 9px" }}
    >
      {dados.categoria.toUpperCase()}
      {dados.recorte !== "Geral" ? ` · ${dados.recorte.toUpperCase()}` : ""}
    </span>
    <span
      className="text-wrapped-texto-fraco truncate"
      style={{ fontSize: 16, fontWeight: 500, opacity: 0.85 }}
    >
      {dados.criterio}
    </span>
  </div>
);
