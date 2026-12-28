# Performance da SA5M (WISDOM TOOTH) — roteiro do vídeo base

Lido antes de editar, como manda a skill `performance-empire`. Este vídeo é
diferente dos dois anteriores em três pontos, e cada um muda a edição.

## A cena

Uma apresentação ao vivo num palco de programa musical: a cantora e sete
dançarinas, coreografia do início ao fim, telão de fundo que troca de arte.
Ela usa o mesmo figurino o tempo todo e segura o microfone na mão em todos
os planos — **não há mudança de posição como a do piano**, então o eixo que
resolveu a performance anterior não é o que resolve esta.

Vídeo: 171,6 s, 38 planos, mediana de 4,7 s por plano, 1920×1080 a 29,97 fps.
Música: 195,1 s, 69,8 BPM (meio-tempo de ~140), 227 batidas.

## O que manda aqui: a ordem da coreografia

A coreografia é **uma sequência linear**. Passo que vem depois não pode vir
antes, e um trecho do fim no meio da peça denuncia na hora para quem conhece
a música. Não há "momentos" como sentar e levantar; há uma linha do tempo
que não anda para trás.

Por isso a peça **percorre o vídeo em ordem**, com um ponteiro que só avança.
Isso é possível porque sobra material: 159,5 s úteis para 195,1 s de música,
ou seja **1,22× de reuso** — contra 5,1× da performance anterior. Com tanta
folga, a peça pode ser quase linear, e a ordem sai de graça.

A regra fica assim: a cada corte, o agendador escolhe entre os pedaços que
estão **à frente do ponteiro ou pouco atrás dele** (uma janela deslizante),
nunca no vídeo inteiro. Dentro da janela, escolhe pelo tipo que a música
pede naquele instante — ela cantando onde há voz, dança onde não há.

Dois adereços entram em cena no meio e confirmam que a ordem importa:

| Adereço | Entra em | Consequência |
|---|---|---|
| Bolsa vermelha | ~107 s | Plano com bolsa não pode vir antes de ~107 s |
| Boné vermelho | ~147 s | Idem, a partir de ~147 s |

A janela deslizante resolve os dois sozinha: nunca volta tanto.

## A intro, que sai

Os planos p0 a p4 (0 → 10,0 s) não são a apresentação: são trechos de
videoclipe com uma cartela de divulgação, a abertura do programa. O dono
pediu para não usar. **Fora.**

O material útil começa no palco, em 10,0 s.

## Os quatro elementos de tela, e o que fazer com cada um

Este vídeo tem sobreposições permanentes, o que os anteriores não tinham.
Medidas em coordenadas reais de 1920×1080:

| Elemento | Onde | O que fazer |
|---|---|---|
| Bloco do programa, com o nome da música e da cantora | x 79..331, y 77..173 — presente de 11 s ao fim | **Substituir** por um bloco com SA5M / WISDOM TOOTH, no mesmo lugar e tamanho |
| Logo da emissora | x 1704..1844, y 67..104 — sempre, semitransparente | `delogo` — é pequeno e translúcido, some sem deixar marca |
| Legendas da letra original | x ~150..1100, y ~895..1000 | Cobertas pela tarja de rodapé |
| Caixa de votação, com nomes de outros artistas | x ~1370..1800, y ~865..990 | Idem |

Também aparece, só no fim, o bloco do programa no rodapé direito — a mesma
tarja cobre.

A tarja de rodapé (y 855..1015) é desenhada **sobre a peça montada**, não
corte a corte: cobre as três coisas de uma vez e custa um passo só.

## O telão do palco

Em dois trechos o telão exibe o nome real em letra gótica grande:

- **18,3 → 21,8 s** (nome da música)
- **167,2 → 169,3 s** (nome da cantora)

Isto é cenário, não sobreposição. O dono autorizou desenhar o título novo
por cima **se ficasse perfeito**, e disse para não fazer nada se não ficasse.
Não fica: nos dois planos a câmera dá zoom, as letras mudam de tamanho e
posição a cada quadro, têm relevo e seguem a curvatura do painel. Sem
rastrear a câmera quadro a quadro, o texto novo desliza sobre o fundo.

A saída não exige nenhuma das duas coisas: **os dois planos entram com
janela limpa**, usando só o trecho antes de o texto subir.

| Plano | Trecho | Útil |
|---|---|---|
| p8 | 17,18 → 21,79 | janela [17,3 .. 18,2] |
| p36 | 162,16 → 169,27 | janela [162,3 .. 167,0] |

Nenhum nome real aparece na peça, e nada foi desenhado mal.

## Decisões do dono registradas

- **A marca da camiseta pode aparecer.** É figurino, e sai em quase todo
  close dela — tirá-la custaria o material de canto inteiro.
- **A intro do programa não entra.**
- **O letreiro mostra SA5M e WISDOM TOOTH.**
- **O telão**: desenhar só se ficasse perfeito; não ficaria, então não se
  desenha (resolvido por janela).
