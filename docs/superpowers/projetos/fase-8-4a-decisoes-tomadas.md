# FASE 8, entrega 4a — as decisões que eu tomei sem perguntar

Durante a execução por subagentes da entrega "Lançar Faixa de Álbum no Beta" (22–23/12) eu
tomei 27 decisões que, numa conversa ao vivo, eu teria perguntado ao dono. O processo pede
que elas fiquem escritas num lugar que não se apague: é esta página. Cada uma traz **o que
custa se eu estiver errado**, para que seja possível desfazer só o que estiver errado, sem
refazer a entrega inteira.

Ordem: a mesma em que foram tomadas.

| # | Decisão | O que custa se eu errei |
|---|---|---|
| 0 | Implementar nesta árvore de trabalho, no ramo `claude/sleepy-ptolemy-jp4v2f`, sem criar worktree separado. | Nada reversível: o ramo existe e nada foi ao main. |
| 1 | A Tarefa 2 constrói só o mínimo do hook (`artista`, `setArtista`, `artistasDoJogador`) e as outras tarefas acrescentam o resto. | Mais commits pequenos; nenhuma consequência no app. |
| 2 | A expectativa velha do `casca-beta` para o item `faixa-album` fica vermelha entre as Tarefas 2 e 9, em vez de ser remendada na hora. | Uma janela em que aquele roteiro acusa falha conhecida. Fechada na Tarefa 9. |
| 3 | Nenhuma correção em peça do app original, mesmo quando a auditoria acusa (ex.: `FocoSelect` a 3,77:1 no escuro). | Os defeitos herdados continuam; todos medidos e listados no fechamento. |
| 4 | A exceção escrita de `src/lib/casca/criar.ts` na catraca `original-intocado` cobre **duas** mudanças: a herdada do main e a nossa. | Se o motivo escrito estiver errado, a catraca passa a aceitar mudança que não devia. Conferido por mim e pelo revisor contra os commits. |
| 5 | `Enviador` vem de `novaMusica.ts`, não de `envioComProgresso.ts` — o plano errou o caminho. | Nada: o plano estava errado e o código certo. |
| 6 | Os commits dos subagentes levam a atribuição do modelo que os escreveu. | Nada. |
| 7 | O Minor "nenhum teste confere os VALORES do payload" entrou na rodada de correção, apesar de Minor. | Uma rodada a mais; em troca, o corpo do envio passou a ser conferido valor a valor. |
| 8 | A guarda do apagamento do `?acao=` ficou `(!tab && acaoTemTelaPropria(acao))`, mais estreita que a do plano. | Um endereço com `?tab=` e `?acao=` juntos não desvia para a tela nova. É o comportamento que eu quis. |
| 9 | O Minor "a cena de editar/performance só afirma ausências" entrou na rodada. | Uma rodada a mais; a cena passou a provar presença, não só ausência. |
| 10 | A falha silenciosa do perfil (`backend/src/controllers/userController.ts` respondendo sucesso com "Artista Independente") **não** se conserta aqui. | O defeito continua. Está medido e na lista do dono. |
| 11 | Os botões de opção copiados viram peça própria (`ListaOpcoes`), e isso é load-bearing. | Se a peça estiver errada, erra nos dois lugares que a usam. |
| 12 | Título e álbum cortados com "…" na linha da lista foram para a Tarefa 4 em vez de ficar como pendência. | Uma tarefa carregou trabalho a mais. |
| 13 | Extrair a peça de participantes e **não** migrar `TelaNovaMusica.tsx` para ela. | A Nova música segue com o código antigo: duas peças parecidas no projeto. Registrado como dívida. |
| 14 | Os dois Minor da Tarefa 4 entraram na rodada (uma cena que podia passar sem provar). | Uma rodada a mais. |
| 15 | Os dois Minor da Tarefa 5 entraram na rodada (asserções que não pegavam o defeito). | Uma rodada a mais. |
| 16 | A Tarefa 6 monta o `FormularioFaixa` num lugar só. | Se o lugar escolhido for o errado, uma tarefa seguinte teria de mexer de novo. Não aconteceu. |
| 17 | `montarResumo` tem de dizer **o que vai ser enviado** (capa nova? áudio novo?), como a seção 5.2 do desenho pede. | Se eu tiver lido o desenho errado, a folha de confirmação mostra uma linha a mais do que o dono queria. |
| 18 | Voltar durante o envio fica como está: o passo 2 vira inerte, mas voltar à lista limpa a faixa escolhida. | Se o envio falhar depois de voltar, arquivos e letra precisam ser refeitos. **Está na lista do dono.** |
| 19 | A sonda de borda e ícone não mede o que está atrás de uma folha modal aberta. | Decisão depois corrigida duas vezes (20 e 21); como foi escrita, cegava a sonda ao lado de modal que não cobre a tela. |
| 20 | Correção da 19: só sai da conta o que está **de fato coberto**, medido com `elementFromPoint`. | Mede de menos num caso estreito (caixa cujo centro está coberto mas cujas bordas aparecem). |
| 21 | Correção da 20: o ponto lido é o centro da **parte visível**, não o da caixa. | Mesmo custo da 20, menor. Foi o que fez a sonda parar de acusar o botão que está sob o véu. |
| 22 | A prova que faltava (a sonda lê o elemento do topo, não qualquer camada) não fica como pendência: entra na Tarefa 10. | A prova chegou uma tarefa depois, dentro do mesmo ramo. Entregue. |
| 23 | Idem para a asserção "tela certa" do Sincronizar letra, que casava com texto da barra lateral, e para um comentário desatualizado. | Idem. Entregues. |
| 24 | Juntar `origin/main` ao ramo e pôr `titulo` e `codigoUnico` no corpo do envio, porque o servidor passou a exigi-los. | Uma junção a mais no histórico do ramo. **Sem isso, nenhuma publicação do Beta funcionaria depois de juntar ao main.** |
| 25 | A revisão da Tarefa 10 e a revisão final de ramo inteiro viraram uma só. | Um achado específico da última tarefa recebeu atenção de revisão final em vez de revisão de tarefa — que é mais, não menos. |
| 26 | O I-1 (a sonda de borda e ícone não reprova tela nenhuma na esteira) **não** se conserta aqui: é decisão do dono. | A trava segue desligada, como está desde antes desta entrega. Ligá-la exige lista de exceções para a dívida herdada. |
| 27 | O I-2 (um terço do passo 2 sem medição) **se** conserta aqui, porque é lacuna nossa. | Nenhum: a cena nova passou limpa, sem reprovar por defeito herdado. |

## Onde conferir

O que cada decisão produziu está nos commits do ramo `claude/sleepy-ptolemy-jp4v2f`, e o
resultado medido está na seção "Entrega 4a" de `telas-antigas-no-beta.md`, com os números e
as pendências que esta entrega revelou e não consertou.

## Pendências menores que eu deixei de propósito

A revisão final triou cada uma e disse que **nenhuma precisa ser consertada antes de juntar
ao main**. Ficam escritas aqui porque "pode ficar" não é "não existe".

1. A regra do `?acao=` vive em dois lugares (`src/lib/casca/telaGestao.ts` e a guarda da rota
   em `src/routes/empire-play.gestao.index.tsx`) — uma pode mudar sem a outra.
2. A rota lê a versão do Beta sem esperar `versaoConhecida`, então pode decidir antes da hora.
3. Com o artista vindo pela URL (`?nome=`), a falha de `/api/user/me` é silenciosa.
4. `enviarArquivos`, `envio` e `formulario` continuam expostos na interface do hook, sem
   precisarem estar.
5. Os invólucros novos de `TelaFaixaAlbum.tsx` não reindentaram o bloco que envolvem (ruído
   no diff, sem efeito).
6. Em queda de rede, a tela mostra a mensagem crua do navegador ("Failed to fetch") — é o que
   o modal de hoje faz, e a paridade com ele é exigência do desenho.
7. Voltar à lista durante o envio limpa a faixa escolhida (consequência da decisão 18).
8. Uma asserção do roteiro próprio (`gestao-faixa-album.mjs:658`) ficou sem mutação própria.
9. As falhas herdadas (sugestões a 40–41 px, ajuda do `FocoSelect` a 3,77:1, rótulo "Bloco N"
   a 3,84:1, botão sem nome a 43×44) só foram medidas com roteiro temporário, que não ficou no
   repositório.
10. O "X" de fechar das folhas não é medido pela sonda de borda e ícone, por causa de como o
    botão é montado.
11. Elemento com `pointer-events:none` por cima do véu sai da conta da sonda sem aviso. O
    único caso visto no projeto é o véu de carregamento, que só tem a logo.
12. O editor de extras **aberto** continua sem cena de auditoria.

A pendência "nenhuma cena mede o fim do passo 2" estava nesta lista e **saiu**: foi consertada
na última onda, com a cena `gestao-faixa-album-fim`.
