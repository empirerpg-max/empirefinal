# Fama, o mascote do Empire Hub — direcionamento (v2)

> Data: 2026-12-03 · Status: **direcionamento para aplicar no futuro**. Nada
> foi implementado no app. Substitui a v1 (que propunha acrescentar pupila e
> boca). Coloque este arquivo em `docs/superpowers/specs/` e os arquivos que
> vêm junto em `docs/superpowers/prototipos/fama/`.
> Base: repositório `empirerpg-max/empirefinal` (commit `c805f06`) e análise
> quadro a quadro do `src/assets/logo-icon.png`.

---

## 1. A decisão

O Fama **não ganha nada desenhado por cima**: nem pupila, nem boca nova. Todas
as expressões e ações saem de **mexer as partes que o logo já tem**. Em
repouso ele é o logo oficial, intacto.

Por quê: a marca não muda, o mascote aparece como uma surpresa ("o logo está
vivo") e cada ação conversa com a forma do símbolo.

O app já chama o logo de "a fama": a tela de erro diz "A fama engoliu os dados
por alguns minutos. Clique abaixo pra fazê-la cuspir de volta"
(`src/components/LoadErrorState.tsx`). O Fama continua essa voz.

## 2. As peças

![Anatomia do Fama](Fama_anatomia.png)

| Peça | Vira | Como se mexe | Pivô (% do logo) |
|---|---|---|---|
| Coroa | chapéu | pula, inclina, tomba | base, x 55 · y 17,2 |
| Lobo redondo da direita | **olho** (a própria forma) | fica parado, preso ao corpo | — |
| Recorte em lua | a abertura do olho | afina até sumir = fecha/pisca; alarga para dentro do lobo = arregala | não tem: muda de forma, não de escala |
| Fenda de baixo (barra do "E") | **boca** | canto sobe ou desce; abre como mandíbula | canto esquerdo, x 64,3 · y 82,7 |
| Corpo | o resto | pula, amassa, respira, inclina; é também o que estica (seção 5) | base, x 50 · y 100 |
| Lobo da esquerda | braço | **fora desta versão** (ver seção 7) | x 20 · y 28 |

As peças separadas, na resolução original, estão em `pecas/`.
`pecas/0_previa_pecas_e_pivos.png` mostra cada peça colorida e os pivôs.

### Três cuidados que evitam defeito visual

1. **A coroa sai inteira.** A base dela é uma faixa fina que fica em cima do
   vão. Se essa faixa ficar presa ao corpo, aparece uma **linha** quando a coroa
   pula ou inclina. Na área do vão (x 21–88,8%), a coroa leva tudo até y 18,2%.
2. **O olho não escala: quem se mexe é a lua.** Na primeira versão o lobo
   inteiro crescia e encolhia, e isso criava uma **quebrinha** na ponta de cima
   da lua (o topo do lobo mudava de largura e o contorno fazia um degrau). Agora
   o lobo fica parado e só o recorte em lua muda de forma:
   - **fechar:** a lua afina por igual a partir das bordas; as pontas finas somem
     primeiro e o miolo por último. Nada muda de largura no contorno de fora.
   - **arregalar:** a lua alarga para dentro do lobo na proporção da espessura
     dela: no miolo até 4,5% da altura do logo, nas pontas quase nada. A ponta
     continua fina e afiada.
   Em SVG ou Rive: duas formas da lua (normal e "arregalada") e uma linha fina
   (fechada), interpoladas por morph. Em raster: `pecas/2_lua_mascara.png`.
3. **Nada de faixa parada na junta.** Como o olho não se solta mais do corpo,
   não existe junta ali, e não sobra pedaço estático perto da ponta da lua.

## 3. Ações

![Ações do Fama](Fama_acoes_prancha.png)

| Ação | O que acontece | Quando usar no app |
|---|---|---|
| Repouso | logo oficial | sempre que nada acontece |
| Piscar | a lua afina até fechar e volta, 2 vezes | ocioso, a cada 4–8 s, aleatório |
| Olhar | a lua estreita pela metade, o corpo vira de um lado pro outro | campo de busca, login, esperando o jogador |
| Sorrir | canto da fenda sobe, a lua estreita | sucesso simples: salvou, votou, curtiu |
| Rir | fenda abre como mandíbula, a lua fecha de alegria, coroa pula 3 vezes | conquista, #1 nos charts, prêmio, subir de nível |
| Susto | coroa salta, a lua alarga (arregala), boca encurta, tremidinha | erro, lance superado, puxar até o limite |
| Triste | coroa tomba para trás, canto da fenda desce, corpo murcha | queda nos charts, nada encontrado |
| Dormir | lua fechada, coroa caída de lado, corpo respirando | ocioso por muito tempo |

Valores de pico, durações e curvas de cada ação: `rig_acoes.json`. Cada ação
isolada, com fundo transparente: `acoes/<acao>/` (WebM com transparência +
PNG quadro a quadro). Todas em sequência: `Fama_acoes_partes_existentes.mp4`.

## 4. Onde o Fama entra no app

Por ordem de impacto e facilidade. Todos os arquivos citados existem hoje.

### Prioridade 1: onde o logo já aparece

1. **Logo do topo**: `src/components/Casca/TopoBeta.tsx` e `NavBeta.tsx`
   (22×32 px). Pisca de vez em quando. Toque segurando → ri. Muitos toques
   seguidos → susto (brincadeira escondida).
2. **Carregando entre telas**: `RouteTransitionOverlay` em
   `src/routes/__root.tsx` (hoje o logo pulsa). Troca por: olhar.
3. **Erro**: `src/components/LoadErrorState.tsx` (hoje `animate-bounce`). Fama
   em susto. Em "Tentar novamente", ele cospe uma gota (seção 5) e volta ao
   repouso. Na versão `compacto` (28 px), só o susto.
4. **Puxar para atualizar**: `src/components/Casca/PuxarParaAtualizar.tsx` e
   `src/lib/casca/puxar.ts`. Detalhe na seção 5.

### Prioridade 2: momentos com emoção

5. **Login**: `src/components/LoginScreen.tsx` (64 px). Olhar enquanto digita;
   senha errada → susto; entrou → rir.
6. **Conquistas**: prestígio do login diário (`authHeartbeat`, `__root.tsx`),
   subir de nível (`src/components/MeuImperio/Cabecalho.tsx`), prêmios
   (`src/components/Inicio/PremiacoesInicio.tsx`). Rir, com o
   `canvas-confetti` que já está instalado e hoje não é usado.
7. **Lembretes**: `VmaNominationPopup`, `VotacaoReminderPopup`,
   `FestivalNominationPopup`. Sorrir ao abrir.

### Prioridade 3

8. **Telas vazias** (~150 textos "Nenhum…/vazio"): um componente único
   `FamaVazio` em triste ou dormir.
9. **404** (`NotFoundComponent` em `__root.tsx`): olhar, como quem procura.
10. **Charts e Market**: caiu no chart → triste; #1 → rir; lance superado → susto.

## 5. Corpo líquido (puxar para atualizar)

Animações de referência e parâmetros na pasta `liquido/` (da entrega
anterior, ainda válida):

- `Fama_esticar`: o dedo pega a base, o corpo vira um pescoço, a coroa fica;
  ao soltar, volta com mola.
- `Fama_esticar_e_partir`: passando do limite, o corpo derrete, o fio
  arrebenta, a gota fica no dedo e o Fama volta inteiro; ao soltar, a gota sobe
  e se funde de novo.
- `parametros_movimento.json`: limites, molas, tamanho da gota e o filtro SVG
  do efeito de gosma (`feGaussianBlur` + `feColorMatrix`, aplicado só à gota).

Ligação com o gesto atual: fase `puxando` → esticar; `solte` (≥ 70 px) →
susto + tensão; `atualizando` → parte e a gota fica oscilando; `cancelar` →
volta elástico.

⚠ **Conflito a decidir:** `MAXIMO_PUXAR` é 110 px. A referência estica até
~430 px antes de partir. Recomendação: converter 0–110 px em 0–100% do
esticamento, sem mudar a sensação do gesto já aprovado.

## 6. Como construir

| Caminho | Como é | Prós | Contras |
|---|---|---|---|
| **A. SVG em camadas + `motion` (recomendado para começar)** | Vetorizar as peças da seção 2 e animar com `motion`, que já está no projeto. A boca é um `path` com 3 números (curva, mandíbula, início). | todas as ações da seção 3 sem dependência nova; leve | o corpo líquido (seção 5) dá mais trabalho |
| B. Rive | O designer monta as peças e as ações numa máquina de estados; o app usa `@rive-app/react-canvas`. | ações + corpo que estica + braço, tudo num arquivo; edição sem mexer em código | biblioteca nova (carregar só quando o Fama aparece); quem desenha precisa aprender Rive |
| C. Lottie | Animar no After Effects e exportar. | comemorações caprichadas | quase nada interativo |

**Recomendação:** começar pelo **A**. Como as ações agora só movem e escalam
peças e a boca é um único caminho com 3 números, o SVG dá conta sem
biblioteca nova. Ir para o **B** quando entrar o corpo líquido ou o braço.

**Primeiro passo em qualquer caminho:** o app só tem o logo em imagem
(`logo-icon.png`). É preciso um **SVG mestre separado nas peças da seção 2**,
com os pivôs nos pontos indicados. Os PNGs de `pecas/` mostram exatamente
onde cortar.

## 7. Fora desta versão

- **Braço (lobo da esquerda).** Ele é a lateral da cabeça. Girando a imagem,
  o contorno deforma. Com o vetor desenhado como peça própria, dá para fazer
  acenar, coçar a coroa e tampar o olho.
- Pupila, boca desenhada, fala, balões e som.
- Trocar os ícones do app (`public/icons/*`) e o `logo-full.png`.

## 8. Regras

- **Em repouso, idêntico ao logo** (`#957AF8`).
- **Uma ação por vez**, sempre ligada a algo que o jogador fez.
- **Não pode:** atrasar o carregamento, travar a rolagem, cobrir conteúdo,
  repetir a mesma comemoração toda hora, deformar o desenho da coroa (ela só
  se move inteira).
- **Reduzir movimento** (regra que o app já usa em `src/lib/movimento.ts` /
  `useMovimento`): sem pulo, giro ou respiração; só troca de pose com
  opacidade em 0,15 s.
- O Fama é decorativo: `aria-hidden`, e o texto da tela continua dizendo o que
  aconteceu.

## 9. Achados técnicos no repositório

- **A vibração não funciona hoje.** `haptic` (`src/lib/telegram.ts`) só usa a
  vibração do Telegram, e o app não roda mais lá (263 chamadas sem efeito).
  Para o Fama "dar o tranco" no susto e ao partir, vale um fallback com
  `navigator.vibrate` (Android; o iPhone não vibra pela web). Hoje só
  `src/hooks/useArrastarParaResponder.ts` usa `navigator.vibrate`.
- **`canvas-confetti` instalado e sem uso.**
- **Só existe o logo em imagem**: ver o primeiro passo da seção 6.

## 10. Fases sugeridas

1. SVG mestre em peças + piscar no logo do topo e olhar no carregamento.
2. Erro (susto) e login (olhar, susto, rir).
3. Puxar para atualizar com o corpo líquido (decidir o limite de 110 px).
4. Conquistas, lembretes, vazios e 404.

## Arquivos

| Caminho | O que é |
|---|---|
| `Fama_anatomia.png` | mapa das partes com coordenadas |
| `Fama_acoes_prancha.png` | pico de cada ação |
| `Fama_acoes_partes_existentes.mp4` | todas as ações em sequência (referência) |
| `acoes/<acao>/Fama_<acao>.webm` | cada ação, fundo transparente, 30 fps |
| `acoes/<acao>/png/` | a mesma ação em PNG quadro a quadro |
| `pecas/` | coroa, máscara da lua, corpo sem fenda e máscara da boca, na resolução do `logo-icon.png`, + prévia com pivôs |
| `rig_acoes.json` | peças, pivôs, cuidados e valores de cada ação |
| `liquido/` | esticar e esticar-e-partir (transparentes + referências com o dedo) e `parametros_movimento.json` |
