# O Fama, mascote do app — desenho

Data: 23/12/2026 · Estado: **aguardando aprovação do dono**

Protótipo que acompanha este desenho:
`docs/superpowers/prototipos/fama/2026-12-23-fama-no-app.html` (abre no
navegador, sem servidor). Medições: `docs/superpowers/prototipos/fama/medicao/`.

## Objetivo

Dar vida ao logo do Empire Hub. O logo deixa de ser uma imagem parada e passa a
ser o **Fama**: o mascote do app, que também é quem faz a manutenção e mexe em
tudo. Ele aparece onde o app está trabalhando — e some do resto.

Sem desenhar nada por cima do logo. Todas as ações saem de mexer nas peças que
ele já tem: **coroa**, **corpo**, **lua** (o recorte do olho) e **fenda** (a
boca). Em repouso ele é o logo oficial, intacto.

## Decisões do dono já tomadas

- **Nas duas versões** do app (Beta e anterior), sem separar por `useBeta()`.
  "Onde for mais fácil. Em breve vou descontinuar a outra versão" — então o Fama
  nasce compartilhado, e a versão anterior **pode** mudar (exceção explícita à
  regra de mantê-la idêntica). Isso tem um custo que não é óbvio: ver a decisão
  (d).
- Ele é **mascote e faz a manutenção**: não é o rosto do problema, é quem está
  trabalhando. Isso muda o significado das ações (ver abaixo).
- **"Não precisa exagerar"**: restrição de produto, não de técnica. Ele aparece
  pouco.
- O Fama no topo **olhando pra cima e pra baixo** foi aprovado.
- **Triste é só para perda de verdade.** Tela vazia é *Olhar* (ainda
  procurando) ou *Dormir*, nunca *Triste*. E erro **não termina em susto**: ele
  leva um susto e **volta ao trabalho**.

### A regra que decide onde ele aparece

O documento do desenhista propunha "um Fama por tela". Isso é frouxo: permite um
Fama em toda tela. A regra deste desenho é mais apertada e vem da leitura do
dono:

> **O Fama só aparece onde ele é o responsável pelo que está acontecendo ali.**

Carregando, atualizando, falhou ao buscar: é ele. Um texto vazio porque o
jogador ainda não fez nada: não é ele — é o jogador. Isso sozinho corta a maior
parte dos 178 lugares onde hoje existe um texto "Nenhum…".

## O que ele é, tecnicamente

### O logo virou peças

O app só tinha o logo em PNG (`src/assets/logo-icon.png`, 1287×1880, silhueta de
cor única `#957AF8`), e **nenhum SVG no projeto inteiro**. Sem vetor, nada disso
existe.

Foi escrito um vetorizador próprio (marching squares com subpixel no canal alfa,
Douglas-Peucker, detecção de cantos por ângulo em janela de arco e ajuste de
Bézier cúbica por Schneider), sem dependência nova. Saída:
`fama-pecas.json` — a silhueta em 85 curvas, a lua em 25, o corte coroa/corpo e
os pivôs. **8,6 KB** contra 52 KB do PNG.

Conferido contra o PNG original, renderizado em Chromium:

| | diferença |
|---|---|
| rig remontado, variante com máscara | **0,146%** da área |
| variante leve (olho e boca pintados na cor do fundo) | **0,22/255** de desvio médio de cor |

O que sobra é antialiasing. Em repouso é o logo oficial.

Dois achados que simplificaram o boneco:

- **O corte coroa/corpo é uma reta em y = 322,5** (17,15% da altura). Acima
  dela não existe nada do corpo, então a coroa sai inteira com um `clipPath`
  retangular — sem o polígono escalonado que o desenho temia, e sem deixar
  "linha" quando ela pula.
- **A lua não precisa de morph.** Fechar o olho é um **traço** (`stroke-width`)
  sobre o path da lua: com a cor do corpo ele encolhe o recorte, com a cor do
  fundo ele alarga (o arregalar do susto). Um número só, nunca duas formas
  interpoladas.

### Três regras de construção, cada uma vinda de uma medição

Isto não é preferência de estilo: cada regra veio de um número, e desobedecer
qualquer uma devolve o custo. (Tudo medido em Chromium com freio de CPU de 6x,
imitando um celular mediano; métricas do renderizador via CDP.)

**1. Quem se move é um `<div>`, não um `<g>` de SVG.**
O Blink não compõe `transform` em elemento de SVG: mexer num `<g>`, no
`stroke-width` ou no `d` força recálculo de estilo **e layout a cada quadro** —
60 layouts/s, 27% de CPU. Não adianta `will-change`, `contain`, tirar a máscara
nem trocar o JS por CSS (0 ms/s de script e ainda 23% de CPU). Coroa e corpo
são **camadas de HTML**, cada uma com seu `<svg>` e `will-change: transform`.

**2. Movimento vai em `element.animate()`, não no `animate()` do Motion.**
Num `<div>`, o Motion tira o layout mas ainda roda o laço em JS e escreve
`style.transform` a cada quadro: 50 recálculos/s, 12% de CPU. Passar `transform`
como texto num keyframe só não muda (10,6%). `element.animate()` é a mesma API
que o Motion embrulha, mas entregue ao compositor: **0,15%**.
→ **O Motion continua no app e continua sendo usado** — para as molas do corpo
líquido, que mexem em `d` e não dá pra compor de jeito nenhum.

**3. Mudança de forma anda em passos, nunca a 60 Hz.**
Lua (`stroke-width`) e boca (`d`) custam layout de qualquer jeito. Vão em ~20
passos por segundo (a função `emPassos`), e só em reação curta. **No laço ocioso
a lua assume a pose e fica parada** — num Fama de 22 px ninguém vê a lua afinar.

### O custo que isso dá

| cena | sem as três regras | com elas |
|---|---|---|
| carregando em laço (54 px) | ~15% | **0,10%** |
| dormindo (respirando) | 14,6% | **0,10%** |
| topo de plantão (22 px) | 11,6% | **1,6%** |
| rir sem parar (pior caso) | 20,4% | 14,3% |
| *referência: o spinner de hoje* | 0,16% | 0,16% |

Os dois laços que ficam ligados sozinhos custam o mesmo que uma tela parada.
O 1,6% do topo é inteirinho **a piscada** (o `stroke-width`, 2 layouts/s na
média). Os 14,3% do rir são a boca andando — e é o pior caso, medido rindo sem
parar; na vida real são 2 s, uma vez por conquista.

**Os números são de contêiner com freio de CPU: as porcentagens são
indicativas.** O que não é indicativo, e é o que importa, é a contagem de
layouts: 60/s contra 0 é fato de arquitetura.

### Limite conhecido: o fundo precisa ser chapado

Na variante leve, o olho e a boca são **pintados com `--fama-fundo`** em vez de
furados por máscara (máscara que anima volta a custar layout). Isso exige fundo
chapado atrás dele. Nos lugares deste desenho o fundo é chapado, com **uma
exceção**: o `RouteTransitionOverlay`, que hoje é `bg-background/85
backdrop-blur-sm` — fundo desfocado. Ver "Decisões ainda abertas".

Onde o fundo não for chapado, existe `{ fundo: "mascara" }`: fiel em qualquer
lugar, caro, só para reação de uma vez.

## As 8 ações e o que cada uma quer dizer

Valores de pico, durações e curvas saem do `rig_acoes.json` do desenhista. O que
este desenho acrescenta é **o significado de cada uma**, que é o que decide onde
ela pode ser usada.

| Ação | Dura | Quer dizer |
|---|---|---|
| **Repouso** | — | o logo oficial, intacto |
| **Piscar** | 1,3 s | está acordado, de plantão |
| **Olhar** | 1,8 s | **está procurando / trabalhando agora** |
| **Sorrir** | 1,6 s | deu certo, sem alarde |
| **Rir** | 2,0 s | conquista grande (reservado) |
| **Susto** | 1,7 s | **algo quebrou — e ele vai consertar** |
| **Triste** | 1,8 s | **perda de verdade, e só isso** |
| **Dormir** | 2,4 s | não há nada acontecendo aqui |

Duas que não entram no laço ocioso em lugar nenhum: **Rir** (grande demais) e
**Triste** (só para perda).

## Onde ele entra, tela a tela

### Fase 1 — o Fama existe e trabalha

**1. No topo, de plantão** — `TopoBeta.tsx` (22 px). *Olhar* vertical, com
piscada, a cada 4–8 s. É o que o dono aprovou. Custo: 1,6%.
O topo da versão anterior (`CascaAnterior.tsx`, 36 px) é a mesma troca, mas
depende da decisão (c): mexer nele quebra a prova de que a versão anterior
continua idêntica.

**2. Carregando entre telas** — `RouteTransitionOverlay` (`__root.tsx`), hoje o
logo pulsando em laço infinito com Motion. Vira *Olhar* em laço: ele está indo
buscar. Custo: 0,10% (hoje esse pulsar custa mais que isso).

**3. Puxar para atualizar** — `PuxarParaAtualizar.tsx`. **Só existe no Beta**
(usado apenas por `CascaBeta.tsx`); a versão anterior não tem o gesto. É a cena
que explica o Fama inteiro: você puxa ele, o corpo estica, parte, a gota fica no
seu dedo e ele volta com os dados. É aqui que o Motion e suas molas ficam.

Essas três são **o Fama trabalhando**, que é a leitura do dono. Nenhuma pede
componente novo.

### Fase 2 — ele reage ao que dá errado

**4. Erro de carregamento** — `LoadErrorState.tsx`, usado em 27 arquivos. Hoje é
`<img className="animate-bounce">` com o texto *"A fama engoliu os dados por
alguns minutos. Clique abaixo pra fazê-la cuspir de volta."* — a voz do app **já
trata o logo como agente**, antes deste trabalho. Vira: *Susto* ao aparecer, e ao
tocar "Tentar novamente" ele **volta para Olhar**. Nunca fica no susto.

**5. Torrada de erro** — 151 `toast.error` em 44 arquivos. Um Fama de 22 px
dentro do aviso, em *Susto*. **Torrada de sucesso não ganha Fama** (58 chamadas):
mantém o certo verde. É o que impede o exagero — se ele aparecer nas duas, ele
aparece o tempo todo.

Regra que vale em qualquer fase: **no máximo um Fama visível por tela**. Se o
topo está de plantão e sobe uma torrada de erro, quem reage é a torrada.

### Fase 3 — o resto, se o dono quiser

**6. Vazio** — e aqui está a parte cara. Existem **178 textos "Nenhum…" em 96
arquivos**, e **não existe componente de vazio compartilhado**. Fazer isso direito
quer dizer **criar um componente novo e migrar 96 arquivos**, não encaixar um
boneco. E pela regra do responsável, a maior parte deles não leva Fama nenhum.
Proposta: criar a peça, usar só nos vazios de tela inteira onde o app é quem não
achou nada, em *Olhar* ou *Dormir*.

**7. Chegou ao #1 nos charts** — *Rir* com confete, tela cheia, **uma vez**.
Único lugar do app onde o *Rir* aparece.

**8. Entrar** — `LoginScreen.tsx` já tem o logo em 64 px. *Olhar* enquanto
espera, *Sorrir* ao entrar, *Susto* se a senha falhar.

## Modo claro e reduzir movimento

Regras permanentes do `CLAUDE.md`, atendidas pelo desenho:

- **Nasce nos dois temas.** O Fama usa `currentColor` para o corpo e
  `--fama-fundo` para os recortes — nenhuma cor crua. Herda a cor de quem o
  hospeda, o que também é o que vai permitir o **Fama por artista** no futuro.
- **Reduzir movimento**: sem pulo, giro ou respiração. Cada ação mostra **só o
  seu quadro de pico**, trocado com opacidade em 0,15 s
  (`DURACAO_REDUZIDA` de `src/lib/movimento.ts`). Já funciona no protótipo: as 8
  poses estáticas, sem confete.

## Decisões ainda abertas

**(a) O Fama do topo fica sempre de plantão?**
Era a pergunta que custava caro; não custa mais (1,6%, quase todo da piscada).
**Recomendo: sim, de plantão, mas raro** — uma olhada a cada 4–8 s, não mais que
isso. É o que o dono elogiou, e é a única coisa que o faz se mexer sem ninguém
pedir. Se preferir zerar, basta tirar a piscada: aí ele só balança, por 0,1%.

**(b) O `RouteTransitionOverlay` fica com fundo chapado?**
É o único lugar com fundo desfocado. **Recomendo trocar `bg-background/85
backdrop-blur-sm` por `bg-background`**: fica chapado, o Fama usa a variante leve
e some o desfoque de tela cheia, que também não é barato. A alternativa é a
variante com máscara ali.

**(c) A versão anterior entra já na fase 1?**
Existe `scripts/navegador/anterior-igual.mjs`, que prova que a versão anterior
continua **idêntica pixel a pixel** à de antes da fase — HTML normalizado e PNG
com 0 pixel diferente, por rota × largura × perfil. Pôr o Fama em
`CascaAnterior.tsx` **quebra esse teste de propósito**: o logo do topo passa a se
mexer. Trocar a imagem é trivial; o que não é trivial é o que fazer com a prova.

São três caminhos, e nenhum é de graça:
1. **Só o Beta na fase 1** (recomendado). A prova continua valendo inteira, e a
   versão anterior ganha o Fama quando ela for descontinuada ou quando o dono
   pedir. É a leitura literal de "onde for mais fácil".
2. Mudar a versão anterior e **registrar a exceção** no `anterior-igual.mjs`
   (ignorar a região do logo nas comparações). A prova continua rodando, mas
   deixa de cobrir aquele pedaço para sempre.
3. Mudar a versão anterior e **mover a base** da comparação para depois do Fama.
   Mais simples, mas a prova passa a dizer "igual à versão de ontem", não "igual
   à versão de antes do redesenho".

**(d) O gesto de puxar: 110 px ou 430 px?**
A referência do desenhista estica até 430 px (com o símbolo a 257 px); o app
trava o indicador em `MAXIMO_PUXAR = 110`. **Recomendo manter os 110** e mapear
0–110 px para 0–100% do esticamento — é o que o protótipo faz, e não muda a
sensação do gesto, que já foi aprovada.

## O que fica fora deste desenho

- **O Fama por artista** e "alimentar o fandom": plano futuro declarado pelo
  dono. O desenho já não atrapalha (a cor vem de `currentColor`), mas nada disso
  é construído agora.
- **O filtro de gosma** da gota (`feGaussianBlur` + `feColorMatrix` do
  `parametros_movimento.json`): a gota aparece limpa, sem derreter.
- **O arregalar com pontas afiadas**: hoje o traço engrossa a lua por igual; a
  especificação pede que as pontas continuem finas.
- **Rive e Lottie**, os caminhos B e C do documento do desenhista: ficam de fora
  porque o caminho A está construído e medido, roda sem dependência nova e usa
  um boneco de 8,6 KB. Reabrir isso só se aparecer uma ação que as peças não dão.

## Como isso é verificado

Tudo roda sozinho, a cada passo, sem gastar token — seguindo a regra de
melhoria contínua do `CLAUDE.md` ("tudo o que uma revisão precisou achar à mão
vira checagem automática"):

| Verificação | O que trava |
|---|---|
| `scripts/fama-fidelidade.test.ts` | o rig continua batendo com o `logo-icon.png` (≤ 0,2% da área) |
| **`scripts/navegador/fama-custo.mjs`** | **a catraca**: laço ocioso acima de 1 layout/s reprova. É o que impede os 27% de voltarem em silêncio numa mudança futura |
| `scripts/cor-sem-token.ts --conferir` | nenhuma cor crua nova |
| `node scripts/navegador/tema.mjs` | pintura e troca de tema |
| `node scripts/navegador/contraste-nao-texto.mjs` | borda e ícone no claro |
| `bun test scripts/casca-movimento.test.ts` | o quadro de pico no reduzir movimento |

A catraca de custo é a peça mais importante: a regra "transform de SVG custa
layout" não é óbvia, e sem um teste medindo isso, a próxima pessoa (ou IA) que
mexer no Fama reintroduz os 27% sem perceber.

## Arquivos

Novos:

- `src/components/Fama/rig.ts` — o boneco, puro, sem React (camadas, `mover`,
  `emPassos`, as 8 ações). Vem do protótipo, já escrito e medido.
- `src/components/Fama/Fama.tsx` — a peça React, com `useMovimento`.
- `src/assets/fama-pecas.json` — os caminhos (8,6 KB).
- `scripts/fama-fidelidade.test.ts`, `scripts/navegador/fama-custo.mjs`.

Tocados na fase 1:

- `src/components/Casca/TopoBeta.tsx` (e `CascaAnterior.tsx`, se a decisão (c) permitir)
- `src/routes/__root.tsx` (`RouteTransitionOverlay`)
- `src/components/Casca/PuxarParaAtualizar.tsx`
- `src/routes/beta-pecas.tsx` (a vitrine ganha o Fama, por
  `docs/beta-fundacoes.md`)

## Fases, em ordem

| Fase | Entrega | Risco |
|---|---|---|
| **1** | a peça + topo, carregando e puxar (Beta) | baixo: nenhum componente novo, 4 arquivos |
| **2** | erro (`LoadErrorState`) e torrada de erro | médio: 27 arquivos usam o estado de erro, mas por um componente só |
| **3** | vazio, #1 e login | alto: o vazio pede componente novo e migração de 96 arquivos |

Recomendo **aprovar a fase 1 e parar**, ver o Fama no app de verdade por alguns
dias, e só então decidir 2 e 3. É também o que respeita "não precisa exagerar":
três lugares, todos onde ele é de fato o responsável.
