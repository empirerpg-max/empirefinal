# O anúncio de categoria — roteiro e critério

O modelo que serve às **21 categorias** da premiação. Um só, parametrizado: a
categoria muda, o modelo não. É isso que faz com que inserir os vídeos seja a
única coisa que sobra para fazer à mão.

Base: `docs/wrapped/estudo-referencias-categoria.md` (as duas referências
medidas) e `docs/wrapped/wrapped-2026-podios.md` (os pódios já apurados).

## A aritmética do tempo

O dono fixou: **10 segundos** de vídeo para as posições 5, 4, 3 e 2, e
**30 segundos** para o 1º lugar.

| bloco | duração | o que roda |
|---|---|---|
| cartela da categoria | 4 s | nome da categoria e critério |
| posição 5 | 10 s | vídeo + ficha |
| posição 4 | 10 s | vídeo + ficha |
| posição 3 | 10 s | vídeo + ficha |
| posição 2 | 10 s | vídeo + ficha |
| respiro antes do 1º | 2 s | o top 5 inteiro, com o 1º ainda coberto |
| **posição 1** | **30 s** | vídeo + ficha, em tela cheia |
| **total** | **1 min 16 s** | |

As transições de 0,4 s medidas na referência **cabem dentro** dos 10 s de cada
posição — a troca começa no último meio segundo da posição anterior. Ninguém
perde tempo de vídeo por causa da transição, e nenhuma posição corta.

Com 21 categorias, isso dá **26 min 36 s** só de categorias. Se a cerimônia não
comportar, o corte a fazer é no número de categorias exibidas, não no tempo de
cada uma — é por isso que a tabela acima está aqui, antes de qualquer vídeo ser
gravado.

## O que aparece na tela, em cada posição

Da referência B, na ordem em que o olho lê:

1. **O vídeo**, ocupando a cena. É o que o dono insere; enquanto não existe,
   entra a carta do Wrapped daquele artista no lugar, e a peça já roda.
2. **A posição**, em número grande, no canto: `05`, `04`, `03`, `02`, `01`.
3. **O nome**, em tipo grande sobre o vídeo: `Artista - Obra`.
4. **A pontuação**, à direita do nome: `1.240 pts`.
5. **Os números que a justificam**, numa linha curta, como os metadados da
   referência: `47 semanas · 19 no top 10 · 3× nº 1`. Vêm do campo `detalhe`
   do apurador — nada é escrito à mão.
6. **A fileira do top 5**, embaixo, com a posição atual acesa e as já
   mostradas apagadas. Ela nunca sai da tela.
7. **O critério da categoria**, em letra pequena no rodapé, o tempo todo.

## Por que o critério fica na tela o tempo todo

Esta é a parte que a referência não tem e nós precisamos.

Numa premiação de charts, a primeira pergunta de quem discorda do resultado é
*"por que ele e não eu?"*. O critério respondido no rodapé — *"cada semana vale
pela posição, com impulso nas primeiras seis aparições"* — responde antes da
pergunta, e tira da cerimônia a discussão que não é dela.

Os critérios já existem, um por categoria, escritos em
`docs/wrapped/wrapped-2026-podios.md`, e saem de lá direto para a peça.

## O que o modelo recebe

Uma categoria inteira é este objeto, e nada além dele:

```ts
{
  categoria: "Música do Ano",
  recorte: "Geral",                    // Geral | Masculino | Feminino | Banda
  criterio: "A corrida da música no Hot 100: cada semana vale pela posição…",
  unidade: "pts",                      // pts | streams | vendas | views
  itens: [                             // do apurador, já ordenado
    { pos: 1, rotulo: "TED - Prize of the Year", valor: 1240,
      detalhe: "47 sem., 19 no top 10, 3x nº1", video: "ted-prize.mp4" },
    …
  ],
}
```

`video` é o único campo que depende de alguém: é o arquivo que o dono vai
inserindo. Ausente, a peça usa a carta do artista e continua inteira — nunca
fica um buraco esperando.

## As três regras herdadas das referências

Valem para toda cena de categoria, sem o dono precisar pedir de novo:

1. **Escuro e parado**: luz entre 35 e 70, movimento abaixo de 2. O que se mexe
   é o vídeo dentro do quadro. A abertura é o contrário, e isso é de propósito.
2. **Nenhum corte entre posições**: a passagem é um deslize de 0,4 s com o
   fundo trocando de cor junto.
3. **O top 5 nunca sai da tela**: é ele que diz onde estamos na contagem.
