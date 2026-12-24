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

1. **O clipe**, enchendo a caixa grande. Sem clipe, entra a carta do artista.
2. **A posição**, em número enorme, meio para fora da borda de cima.
3. **O título** e, embaixo, o artista com os números que justificam o lugar:
   `47 semanas | 19 no top 10 | 3 vezes nº 1`. Vêm do apurador.
4. **A pontuação**, à direita, com a unidade por extenso.
5. **As cinco caixinhas**, cavalgando a borda de baixo. Nascem fechadas, só com
   o número, e abrem na vez de cada uma. **Nome ou imagem de quem ainda não foi
   anunciado não aparece em lugar nenhum** (`revelacao.ts`).
6. **O nome da categoria**, no alto, e **o critério**, embaixo, o tempo todo.

A peça abre com 4 s só para o nome da categoria e o critério. Antes do 1º lugar
há 2 s de silêncio: a sala apaga e a última caixinha cresce até virar o palco.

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
      detalhe: "47 sem., 19 no top 10, 3x nº1" },
    …
  ],
}
```

## Como pôr os clipes

1. Em `video/src/categoria/clipes.ts`, uma linha por clipe: o título do catálogo
   e o id do link no Drive. O segundo em que o trecho começa é opcional; sem ele,
   o corte escolhe a parte mais forte da música. O mesmo clipe serve a todas as
   categorias em que aquela música, álbum ou artista aparece.
2. `bun scripts/cortar-clipes.ts`: baixa pelo próprio app, corta 10 s (30 s para
   quem é 1º em alguma), tira as tarjas pretas e iguala o volume.
3. `bun test scripts/categoria-clipes.test.ts`: acusa clipe que não é da resposta.
4. `bun scripts/render-categorias.ts`: renderiza as que faltam. Com o nome de uma
   categoria, refaz só ela; com `--quadros 200,1800`, só imagens para conferir.

Antes de renderizar de novo depois de uma semana nova de charts, rode
`bun scripts/apurar-podios.ts --gravar`: refaz a conta inteira pelo que o app
publica e atualiza os pódios.

## As três regras herdadas das referências

Valem para toda cena de categoria, sem o dono precisar pedir de novo:

1. **A caixa fica parada; quem se mexe é o clipe.** Movimento de caixa só na troca.
2. **Nenhum corte entre posições**: a que sai cai pela câmera e a próxima já
   estava atrás (`analise-motion-categoria.md`, seção 3).
3. **As caixinhas nunca saem da tela** e nunca entregam quem ainda vem.
