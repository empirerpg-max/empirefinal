# Fase 4 (Social no D1) — decisões que a IA tomou sem perguntar

Lista completa, na ordem em que foram tomadas. Cada uma com o que custa se estiver errada.
Nada aqui foi perguntado ao dono: ou era detalhe de execução, ou a pergunta custaria mais do
que o erro. O que DEPENDE do dono está no fim.

As duas decisões do **dono** que aparecem citadas (R8, o número de seguidores passou a ser
calculado; R10, o Beta tem tela própria e unificar fica para a fase 6) não são desta lista —
são dele, e só aparecem como motivo de outras.

## Antes de construir (pré-voo do plano)

| # | Decisão | Custo se errada |
|---|---|---|
| P1 | A Task 6 atualiza os testes da Task 5 que passassem a contar itens do batch; a asserção que vale é sobre a fila, não sobre o tamanho do batch | um teste reprovando na hora, visível |
| P2 | Tetos de rotas que ainda não existiam gravados com `desdeTask`, para o conferidor pular antes da tarefa | teto conferido cedo reprovaria por 404 |
| P3 | Abas ainda não construídas mostram esqueleto, não vazio; nada publicado no meio da fase | uma aba vazia numa captura intermediária |
| P4 | Ordem fixa entre as cinco tarefas que tocam `social.tsx` (4 → 6 → 8 → 9), sem construtores em paralelo | conflito de escrita, que a ordem evita |
| P5 | A Task 16 não toca `social.tsx`: cria `AbaNews.tsx` e deixa a News antiga intocada | o desenho da News fica em duas cópias até a fase 6 |
| P6 | **Defeito do plano, corrigido:** rotas `social_.perfil.$artista.tsx` e `social_.perfis.tsx` (com `_`), senão o TanStack aninharia dentro de `/social`, que não tem `<Outlet />` | tela em branco ao abrir o perfil |

## Durante a construção

| # | Decisão | Custo se errada |
|---|---|---|
| R14 | **O conflito central da fase**, dividido: correção INVISÍVEL (área de toque, voltar) vale nas duas versões; correção VISÍVEL (contraste, texto que quebra) sai só no Beta | um prop temporário em três peças, que morre na fase 6 |
| R15 | Banners não caem para a planilha quando a tabela está vazia (tabela vazia é estado legítimo); queda por **erro** continua | com estado `on` e tabelas despovoadas por outro caminho, banners somem em vez de cair para a planilha |
| R-M5 | O diff do grupo 2 (343 KB) foi para duas revisões escopadas em paralelo, em modelo médio, em vez de uma esticada no caro | duas revisões rasas em vez de uma funda |
| R16 | `ligar` recusa com 409 se a tabela de contadores estiver vazia | um passo a mais no caminho do dono, que a lista dele já tem |
| R17 | Com o estado `off`, a frase da Config fala em uso real antes de a leitura mudar — aceito, vai para "Limites conhecidos" | confusão leve na Config por alguns minutos |
| R18 | `loadStories()` roda nas duas versões, somando 1 GET na abertura da antiga | um pedido invisível a mais — contra Stories sumirem da tela antiga |
| R19 | Leitura da ênfase do dono: "não mexer" = não quebrar FUNÇÃO; design pode e deve melhorar | se eu li errado, correções visuais que ele não queria no Beta |
| R20 | Recorte de imagem fica sem entrada própria no histórico (o hook é de 8+ telas antigas e misturar as duas camadas é proibido) | o gesto de voltar no recorte segue como hoje, contra o padrão novo |
| R21 | Repost e seguir existem só no D1, sem backup na planilha (a planilha não tem essas colunas) | se o D1 do Social for perdido, reposts e o grafo de seguir não voltam |
| R22 | Com o Social em `off`, Repostar/Seguir ficam desabilitados com o motivo FORA do botão, nunca erro cru | um texto a mais na tela do Beta |
| R23 | Retentativa na auditoria aceita, mas só com assinatura de servidor caído — e exijo uma rodada contínua limpa antes de mostrar ao dono | se o portão fosse largo, a catraca passaria a esconder defeito |
| R24 | A exceção da comparação de telas eu **não** aprovei por ele: devolvi a tela à comparação ignorando só dois ganchos e levei a pergunta | nenhum — a decisão ficou com ele (e ele disse "Pode" em 10/12) |
| R25 | Observações do grupo 4 não abrem rodada de correção prévia | a revisão acha o mesmo e vira rodada normal |
| R26 | Um achado tratado como continuação de outro, não como menor | uma rodada mínima a mais |
| R27 | Captura que não consegue montar o cenário mostra o que existe e declara a lacuna, em vez de fabricar dado de jogo | uma captura a menos no manual |
| R28 | **Não** pedi dispensa de auditoria: mandei consertar Metacritic e Empirefork no Beta para as abas entrarem na auditoria e não existir exceção | o conserto custa mais que a dispensa pediria |
| R29 | "Exclusivo" e "Leitura 2 min" restaurados no cartão da News do Beta, em vez de declarar a perda | dois textos a mais no cartão |
| R30 | Dois menores entraram na rodada contra a regra (matéria reabrindo sozinha; medição cega ao pedido novo) | rodada maior e re-revisão com mais superfície |
| R31 | Parei a conferência em andamento: com 3 Importantes a corrigir, ela não provaria nada sobre o código do merge | perdi a execução em andamento (só tempo de máquina) |
| R32 | Endurecer a peneira (detectar o reinício do servidor em si) em vez de perdoar mensagens de erro | perdoar "timeout" perdoaria o sintoma de defeito real |
| R33 | **Não** aumentei o número de tentativas quando a causa raiz saiu | se o servidor cair muito, perco mais uma execução antes de admitir |
| R34 | A execução final rodo eu mesmo, não um construtor novo (é verificação mecânica) | parte do meu contexto ocupada pela saída |
| R35 | A revisão caríssima foi despachada EM PARALELO com a conferência, proibida de tocar servidores | se a conferência achasse defeito, a correção vinha depois da revisão |
| R36 | O conserto do curtir é na ESCRITA (servidor resolve artista+rede); **sem** migração de dado antigo, porque a virada nasce `off` e ninguém gravou em produção | se alguém tivesse ligado antes, sobraria linha torta — conferido que não |
| R37 | Deixei a conferência anterior terminar como linha de base, em vez de matá-la | nenhum — o construtor tinha 1 h de trabalho sem navegador |
| R38 | Renomeei um teste para o padrão que a catraca cobra, em vez de alargar a catraca no fim da fase | alargar agora poderia arrastar testes alheios para a lista |
| R39 | O embrulho de 44 px nas abas Metacritic e Empirefork fica **só no Beta**: na anterior custaria um elemento novo no DOM, e o OK do dono cobria correção invisível e de graça | **esta depende dele** — ver no fim |
| R40 | Uma quebra nova introduzida pela própria onda de correção foi consertada, não parqueada | uma linha de DDL e um caso de teste a mais |
| R41 | Parei a conferência final com 31 etapas, porque o conserto a superaria | perdi 10 min de máquina |
| R42 | A 6ª viagem ao D1 fica: recusei refazer a estrutura na véspera do merge para economizar uma leitura barata e indexada | uma leitura a mais do D1 na primeira curtida de cada jogador em cada rede |
| R43 | A divergência entre o schema e os serviços é achado real e entrou como commit próprio, provado por mutação | nenhum — um banco montado do schema sairia sem os índices |
| R44 | Tolerância a queda de servidor sobe para 3 tentativas, **só com prova objetiva** da queda | falha intermitente de produto poderia escapar — mitigado por reprovar na primeira |
| R45 | **Não** desmontei o proxy do ambiente para investigar as quedas (é configuração de segurança) | a causa raiz das quedas segue não confirmada |
| R46 | Commitei a documentação das hipóteses descartadas durante a rodada, declarando que não muda código | nenhum — nenhuma etapa lê esse arquivo |
| R47 | O medidor passa a distinguir "nada pintou" (repete) de "miolo branco" (reprova na primeira) | tela que nasça com o documento inteiro branco levaria 3 tentativas para acusar |

## O que depende do dono

1. **R39 — alvos de toque nas abas Metacritic e Empirefork da versão anterior.** Lá os alvos
   seguem com 33 a 35 px, abaixo dos 44 px que o resto do app passou a ter. Nada regrediu: a
   melhoria só não chega lá. Pôr os 44 px nessas duas abas exige acrescentar um elemento no DOM
   da versão anterior, e o OK de 10/12 cobria correção invisível e sem custo estrutural. Se ele
   quiser os 44 px lá, a exceção nomeada precisa ser alargada — é decisão dele.
2. **Juntar ao main.**
