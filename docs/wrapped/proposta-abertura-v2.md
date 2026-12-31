# Proposta — abertura da cerimônia Wrapped Empire 2026 (v2)

16:9, 1920×1080, 30 fps, 20 s (600 quadros).

Vem depois de `estudo-referencias-abertura.md`, e muda três coisas de fundo
em relação ao que já está montado.

## A ideia que carrega a peça

**O ano virou um lugar, e a câmera atravessa esse lugar.**

Não um campo de cartas vistas de frente: um **arquivo** em escala de prédio,
construído com as cartas do Wrapped. Elas são paredes, degraus, torres e
corredores. A câmera entra por fora, desce até o chão, percorre os corredores
onde o ano está guardado, e sai por cima quando o título se forma.

É a lição da TVING, que é a única das três que parece cinema: ela move pouca
coisa, mas move a **câmera**, por um mundo onde os objetos são
arquitetura e as pessoas são minúsculas.

## As três mudanças de fundo

### 1. A carta deixa de ser figurinha e vira arquitetura

Hoje: carta de frente, parada no meio da tela, com o nome em cima.

Proposta: a carta nunca aparece de frente parada. Ela é

- **parede** — fileiras de cartas de pé formando um corredor, a câmera passa
  entre elas;
- **degrau** — cartas empilhadas formando uma escada que a câmera sobe;
- **torre** — uma pilha alta que a câmera contorna;
- **chão** — cartas deitadas, vistas de cima, com a câmera deslizando;
- **porta** — uma carta se abre e a câmera **atravessa** por dentro dela,
  que é a transição da TVING (a câmera entra na dobra branca e emerge
  noutro lugar);
- **objeto que cruza a tipografia** — uma carta passa entre as letras de
  `WRAPPED`, por trás de uma e por cima da outra, que é a da Broadcast.

Nenhuma delas custa um recurso novo: é a mesma `CartaWrapped` do app, posta
no espaço 3D que a peça já tem.

### 2. O nome do artista vira crédito, não manchete

Hoje: nome em tipo gigante tomando a tela, um por virada.

Proposta, copiando a TVING: o nome fica **pequeno, fixo e numa cor que não
existe em mais nada da peça**, enquanto o mundo se move atrás dele. Ao lado,
a etiqueta de dados da Broadcast — fundo sólido, texto curto, inclinada:

```
Rose Thompson
[ HOT 100 ]  [ PICO #1 ]  [ 29 SEMANAS ]
```

A etiqueta **atravessa a transição**: a cena muda inteira e ela continua na
tela por mais alguns quadros, costurando uma cena na outra. É o que dá
unidade a uma peça de muitas viradas.

### 3. A peça abre clara, não escura

Hoje: abre em 32 de luminância, porque a única referência que eu tinha
olhado era a WBJ, que é a escura das três.

Proposta: a faixa das 33 referências do Wrapped (47 a 97) para o arquivo, e
depois acima de 140, como as duas novas referências (149 e 155). O escuro
fica para um momento só: o instante antes do título.

## As cenas

| tempo | nome | o que a câmera faz | quem aparece |
|---|---|---|---|
| 0,0–2,5 s | **O ARQUIVO POR FORA** | Alto, olhando de cima para um campo de torres de cartas que se estende até o horizonte. Desce devagar. Sombras longas. | ninguém |
| 2,5–5,0 s | **A DESCIDA** | Continua descendo entre duas torres, até o chão. As cartas passam enormes dos dois lados. Um corredor se abre à frente. | 1º crédito |
| 5,0–9,5 s | **OS CORREDORES** | Viaja pelo corredor. A cada poucos metros, uma carta se destaca da parede e gira para a câmera por um instante — um artista. Três corredores, três viradas, cada uma por **atravessar uma carta que se abre**. | 4 créditos |
| 9,5–12,0 s | **A ESCADA** | Sobe uma escada feita de cartas empilhadas, em contra-plongée. Em cada degrau, um nome. Ritmo acelera: uma virada a cada 6 quadros, como a Broadcast. | 5 créditos |
| 12,0–13,5 s | **O SALÃO** | Chega a um salão onde as cartas dos quatro maiores do ano estão de pé, em círculo, enormes. A câmera gira entre elas. | 4 créditos |
| 13,5–14,5 s | **A SUBIDA** | As cartas do salão caem para fora e a câmera sobe rápido, atravessando o teto do arquivo. Linhas de velocidade. Estouro. | a Fama, 1ª vez |
| 14,5–20,0 s | **O TÍTULO** | Fora do arquivo, no claro. `WRAPPED EMPIRE 2026` em tipo gigante; as cartas sobem do arquivo e **passam entre as letras**, umas na frente, outras atrás. A Fama chega ao centro, sorri, pisca. Rodapé com a data. | a Fama, 2ª vez |

Vinte segundos em vez de quinze e meio: a viagem precisa de tempo para ler
como viagem. Se for muito, corto os corredores de três para dois.

## O que fica do que já está feito

Aproveita inteiro: as curvas de movimento, a Fama e suas seis sequências com
alfa, a `CartaWrapped` do app, o elenco real do D1, a aurora, o grão, o
visor, as peças de transição (varredura, inundação, impacto, estilhaços) e os
39 testes.

Muda: a montagem (`Abertura.tsx`), o campo de cartas (`MarDeCartas.tsx` vira
um mundo navegável em vez de oito cartas num plano), e entram duas peças
novas — a etiqueta de dados que atravessa transições, e a travessia por
dentro de uma carta.

## O que eu preciso saber antes de montar

1. **Vinte segundos serve**, ou prefere manter 15,5?
2. **Quantos artistas** devem ser creditados na viagem? A proposta tem 14.
3. A cor dos créditos: a TVING usa azul elétrico, que não existe na nossa
   paleta. Uso `--wrapped-brilho` (o branco-azulado que já temos) ou crio um
   token novo só para isso?
