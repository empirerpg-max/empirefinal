Empire Hub — começar a FASE 7 (Unslop + liquid glass).

Antes de qualquer coisa, leia:
- CLAUDE.md
- docs/superpowers/proximos-passos.md — em especial "Aprendizados de processo"
  (são 40), "Onde estamos", "Depois de tudo no main" (item 1, que é esta fase) e
  "Fase 6 (15/12) — Limpeza, caminho B"
- docs/beta-fundacoes.md
- docs/superpowers/projetos/aposentar-versao-anterior.md (para NÃO fazer nada do
  que está lá dentro: a versão anterior continua no ar)

Como eu quero trabalhar (vale sempre, não precisa eu repetir):
- Modo econômico: commits pequenos a cada passo verificado; tudo que uma revisão
  achar à mão vira checagem automática; uma revisão no modelo caro só no fim da fase.
- Fidelidade ao que já existe. NÃO mexer no que não foi pedido. Se achar um
  problema fora do escopo, me conta e me deixa decidir — não conserta por conta
  própria.
- Antes de me pedir autorização, diga exatamente O QUE muda, ONDE e em QUANTOS
  lugares. Um "sim" meu a uma pergunta vaga não é autorização.
- Não juntar nada ao main sem o meu OK.
- Para rodar a esteira (scripts/conferir-tv.sh): uma só de cada vez, e conferir se
  está viva com `pgrep -af` (com -f!).
- Toda tela nova nasce nos DOIS temas (ORIGINAL e claro) e entra nas auditorias de
  contraste no mesmo commit.

Começa pela skill de brainstorming (superpowers:brainstorming) e me faça as
perguntas antes de escrever qualquer plano. Me mostre ANTES de aplicar qualquer
coisa — palavras minhas de 13/12: "em conjunto pra evitar coisa genérica, onde e
como for pertinente, sem perder a essência e a beleza que o app construiu (me
mostrando antes, claro)".

Perguntas que já sei que existem, e que são minhas para responder:

1. ONDE o vidro entra. A regra da biblioteca (liquidglass.onemorethink.dev) é
   "copie os arquivos VERBATIM; a aparência vive nas constantes do shader" — o
   contrário da nossa regra de pegar a estrutura e não a pele, e o caminho mais
   curto para "coisa genérica". Me mostre 2 ou 3 lugares candidatos do app, com
   captura de como está hoje e uma prévia de como ficaria, e espere eu escolher.
   Não quero vidro em tudo.

2. O CUSTO no celular. É WebGL2 desenhando num canvas atrás do nosso DOM. Antes de
   eu aprovar: quanto pesa no bundle, quanto come de bateria/CPU no celular medido
   com os roteiros da fase D, e o que acontece onde já temos `backdrop-blur` nosso.
   Se o custo for alto, quero saber antes de escolher o lugar, não depois.

3. A dependência "UI SDK" que traz o comportamento (teclado, foco, formulário,
   ARIA): o que é, tamanho e licença. Me diga antes de entrar com ela.

4. É versão Beta (v3.4). Quero a versão copiada fixada e anotado de onde veio.

5. O unslop (github.com/erkamyaman/unslop-anything) tem uma branch estacionada
   `claude/unslop-beta` com `.unslop-anything/chart.md` e o relatório de visitas.
   Me diga o que ela já tem, o que dela ainda serve depois de 6 fases, e o que
   você propõe rodar de novo — antes de rodar.

Duas coisas que NÃO são desta fase, e que eu não quero que você toque:
- As 9 falhas de contraste do app ESCURO (pré-existentes, decisão minha em 13/12).
- Qualquer coisa do projeto "aposentar a versão anterior" (caminho A). A versão
  anterior continua no ar e as 4 exceções do `anterior-igual` continuam de pé.

Pendência da fase 6 que ficou para eu decidir: sobraram 10 arquivos (425 linhas)
que ninguém usa, travados pela catraca "arquivo morto". Se eu mandar, apaga e a
catraca vai de 10 para 0. Não apague sem eu pedir.
