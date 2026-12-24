# Roteiro — abertura da cerimônia Wrapped Empire 2026

16:9, 1920×1080, 30 fps, 15,5 s (465 quadros).

Este documento é o que faltou. As duas primeiras montagens foram escritas
direto no código: a primeira acertou o ritmo e errou a imagem, a segunda
acertou o movimento e não tinha o que dizer. Sem roteiro, cada peça vira
preenchimento — foi assim que a Fama acabou em todos os 465 quadros.

## A referência, em cinco linhas

**Ritmo.** Dois segundos de aproximação sem um corte. Depois, viradas a cada
2 a 6 quadros por quatro segundos. Fecha com três segundos parados numa tela
só. A peça inteira é lenta → explosiva → parada.

**Passagem.** Quase não corta. Uma cena entrega a outra por uma forma que
atravessa: uma faixa que varre, uma cor que inunda, um impacto que estoura. O
que um detector de cena lê como "corte" é o meio de uma passagem.

**Tipografia.** Pouca, e enorme quando aparece: o nome do prêmio ocupa um
terço da largura. Palavra inteira de uma vez, com peso, nunca letra por letra
lenta. Tipografia de fundo grande e cortada pela borda atrás da ação.

**Cor e luz.** Abre quase preta (43 de 255), sobe à medida que a coisa sai da
caixa, fecha numa tela chapada e clara. Um acento por bloco.

**A ideia que carrega tudo.** *Estava guardado numa caixa, e saiu.*

## O nosso look

Fundo `--wrapped-palco-fundo` (quase preto frio). Texto `--wrapped-texto`.
Quatro acentos, um por bloco, na proporção das 33 referências: coral
`--wrapped-coral`, violeta `--wrapped-violeta`, âmbar `--wrapped-ambar`, verde
`--wrapped-verde`. Fonte Geist Variable, a do app. Entradas com mola e leve
overshoot; nada quica duas vezes.

A ideia que carrega a nossa: **o ano inteiro estava guardado nas cartas, e uma
delas abriu.**

## As cenas

| tempo | quadros | nome | o que se vê | quem aparece |
|---|---|---|---|---|
| 0,0–3,9 s | 0–117 | **O ARQUIVO** | Campo de cartas do Wrapped em perspectiva, no escuro, cobertas pelos nomes dos artistas do ano. A câmera entra, devagar primeiro, caindo no fim. Uma carta ao centro: "2026 — a cerimônia começa". | ninguém |
| 3,9–4,9 s | 118–147 | **A CARTA ABRE** | Um jato de luz sai de dentro da carta antes de ela abrir — a antecipação. A carta se abre, impacto branco em tela cheia, estilhaços. | **a Fama, 1ª vez** |
| 4,9–8,3 s | 148–248 | **O ANO** | Doze a quinze nomes do ano, um por virada, alternando carta e tipografia enorme. Cada passagem é uma faixa que varre levando a cena nova consigo. Linhas de velocidade por trás. | os artistas |
| 8,3–8,7 s | 249–262 | **O ESTOURO** | Impacto, estilhaços nas quatro cores, a tela abre. | ninguém |
| 8,7–15,5 s | 263–464 | **A CHEGADA** | O verde-limão cresce de um ponto até virar o fundo. As cartas dos quatro maiores do ano pousam em volta. A Fama entra ao centro, sorri, pisca e abre espaço. "WRAPPED EMPIRE / 2026" entra à direita. Rodapé com a data. | **a Fama, 2ª vez** |

## A Fama aparece duas vezes, e nada mais

Ela estava nos 465 quadros. Um mascote que nunca sai de cena não é mascote: é
marca d'água, e o olho para de o ver no terceiro segundo.

A referência usa o dela do mesmo jeito que esta tabela: ele **sai** da caixa
(o evento que abre a peça) e **chega** na tela final (o evento que a fecha).
Entre um e outro, quem ocupa a tela é o conteúdo — lá os grafites e as
rajadas, aqui os artistas do ano.

Duas entradas, as duas como evento. No meio, o ano é dos artistas.

## As palavras na tela

Tudo o que aparece escrito, por ordem:

1. `2026` e `a cerimônia começa` — na carta central do arquivo
2. Nome do artista e o título da obra — um por virada, do catálogo
3. `PICO #n · n SEMANAS` — abaixo de cada nome
4. `WRAPPED EMPIRE` / `2026` — a chegada
5. `EMPIRE HUB` / `31 de dezembro de 2026` — o rodapé

Nenhum número inventado: picos e semanas saem do Billboard Hot 100 de 2026 no
D1 (ver `video/src/abertura/elenco.ts`).
