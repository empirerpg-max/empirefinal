# Fase 8, entrega 2 — as 49 decisões que eu tomei no lugar do dono

Durante a execução da entrega 2 (vídeo, álbum e o painel da Gestão no Beta), toda vez que o plano, o
desenho ou um relatório de construtor deixou uma dúvida, eu decidi e segui em frente em vez de parar
para perguntar — é o que o modo de trabalho pede. **Cada decisão está aqui, na ordem em que foi
tomada, com o que ela custa se estiver errada.** O dono lê e manda desfazer o que não quiser; nada
aqui é definitivo.

As que mais mudam o produto, para ler primeiro: **15** (o vídeo novo limpa descrição e link ao
publicar, a tela de hoje mantém), **16** (o `ImageCropModal` no Modo claro, que ele ainda não
respondeu), **19** (no caso do tipo de álbum a tela de hoje perde e o plano ganha), **26 → 38/40/43**
(o "12 faixas hoje" ficou de fora e depois entrou, a pedido dele), **32** (usar o Criar estando em
"Novo álbum" zera o formulário) e **44** (os dois defeitos de tela estreita viraram conserto em vez
de pendência).

Índice do que cada número decide está no próprio texto. O diário completo da execução ficou no
workspace do plano (`.superpowers/sdd/`), que o git não versiona e some com o container — por isso
estas decisões estão aqui, em arquivo versionado.

### 1. **a rota ganha a escolha única já na Task 5, não só na 10** — o plano fazia a Task 5 escrever um `if` simples e a 10 reescrevê-lo como "qual tela nova". São três edições na mesma linha de um arquivo sob exceção de catraca; reescrever a forma duas vezes é churn em cima do arquivo mais sensível da entrega. A Task 5 já introduz a função `qualTelaNova(...)` devolvendo `"musica" | "video" | null`, e as Tasks 10 e 11 só acrescentam casos. **Custo se errado:** a Task 5 fica um pouco maior do que o plano previa; nada se perde.

### 2. **a Task 1 pode escrever o número medido na seção 8 do desenho** — é preencher um espaço que o próprio desenho reservou ("medido no começo desta entrega e escrito aqui"), não mudar requisito. **Custo se errado:** um número no spec a corrigir.

### 3. **as telas novas não podem acrescentar achado da regra 6** — a Task 2 cria a regra e as Tasks 4, 8, 9 e 11 escrevem interpolação em texto visível. Vale como restrição global a partir da Task 2: toda interpolação em texto visível nas telas novas é guardada (`?`, `??`, `&&` ou ternário). **Custo se errado:** a catraca do detector fecha a porta no fim e obriga conserto tardio.

### 4. **`novoAlbum.ts` importa `TIPOS_SINGLE` e `TIPOS_MUSICA` de `novaMusica.ts`** em vez de redeclará-los — são as mesmas listas da mesma fonte (`Gestao.tsx:199-214`), já travadas por teste na entrega 1. **Custo se errado:** uma dependência a mais entre dois módulos de `lib/gestao`.

### 5. **`fatia`, `Andamento` e `enviarParaDrive` vêm de `src/lib/envioComProgresso.ts`; `Enviador` e `ERRO_ENVIO_PADRAO` de `src/lib/gestao/novaMusica.ts`** — conferido no código; o plano citava os dois arquivos juntos sem dizer qual exporta o quê.

### 6. mandar consertar os Minors 1, 6 e 8 da revisão da Task 1, e parar os Minors 2, 3, 4, 5 e 7 como pendência — por quê: os três consertos são de um arquivo só e protegem o portão duro `SO=gestao-` de que as Tasks 5, 10 e 11 dependem (Minor 1: ramo `.sr-only` vazio conta como "nomeado", então a sonda daria verde falso exatamente no que a entrega mede, e a prova não reprova a mutação; Minor 6: a prova não está ligada à esteira, ao contrário de `contraste-nao-texto`, então regressão na sonda passaria calada; Minor 8: o desenho ainda cita 1768 vereditos, e a linha de base de 17/12 é 1.848). Custo se eu errar: uma rodada de conserto a mais num arquivo de script, sem efeito em código do app. Os cinco Minors parados são de legibilidade e alcance do relatório (nome de export, 390×760 só, `<img alt>` contado como nome) — a regra do dono é explícita: Minor vira pendência.

### 7. parar os 2 Minors da re-revisão — por quê: (a) a linha 51 virou código morto, porque a linha 63 já pula botão com qualquer `textContent` (inclusive o de dentro do `.sr-only`), então o lado "com texto" da prova passa pela 63 e não pelo ramo; o BURACO relatado continua fechado (botão com `.sr-only` vazio é acusado), só a redundância sobra. (b) O comentário do cabeçalho ainda diz "sem .sr-only dentro". Nada disso muda o que a sonda acusa, e a regra do dono é Minor vira pendência. Custo se eu errar: uma linha redundante e um comentário desatualizado num script de auditoria.

### 8. (ressalva 1 do construtor): aceitar os 2 achados que sobram em `MeusLancamentos.tsx` (linhas 183 e 196) como **falso positivo conhecido**, e corrigir no desenho a frase "os dois arquivos saem da conta" — por quê: são `apoio={`…${r.rowIndex}`}` e `apoio={`…${a.totalFaixas} faixas`}`, campos obrigatórios/numéricos; a regra tem de pegar prop de componente, porque o bug real da linha 175 ERA uma prop, e sem tipos ela não separa um caso do outro. A regra 6 é **relatório, não catraca**, então falso positivo custa uma linha na lista do dono, não um portão travado. Refinar por lista de nomes de campo seria adivinhação. Custo se eu errar: duas linhas a mais na lista que o dono vai ler.

### 9. (ressalva 2): aceitar o `?? ""` em `{faixa?.titulo}` — mesma linha e mesmo arquivo do conserto, efeito nenhum na tela (React já não imprime nada para `undefined`), e sem ele o arquivo seguiria acusado, já que o teste do brief manda acusar `{x?.y}` solto. Custo se eu errar: três caracteres de ruído numa linha.

### 10. (ressalva 1 — pasta da capa): fica **`"musica"`**, contra o `video` que o brief dizia. Conferi eu mesmo: `Gestao.tsx:891` faz `const resolvedFolderType = folderType === "video" ? "musica" : folderType;` — ou seja, a tela de hoje manda a capa de vídeo para a pasta `musica`, e a pasta `video` do backend é outra coisa. A regra da entrega é fidelidade ao destino de hoje; o brief estava errado. Custo se eu errar: capa no lugar errado no Drive, que o roteiro da Task 5 pega no POST.

### 11. (ressalva 4 — `materialAntigo?: boolean`): **mantido**. Conferi: `materialAntigo` é estado real da tela de hoje (`Gestao.tsx:714`) e a validação do vídeo é a linha **1207** (`if (materialAntigo && !dataLancamentoAntigo)`), com a frase que o brief manda testar. Sem esse campo não dá para distinguir "não marcado" de "marcado e vazio", e o erro fica inalcançável — seria sonda afirmando mais do que mede. **Carregar para a Task 4:** a tela nova de vídeo tem de ligar esse campo de verdade (não deixar sempre `false`), senão a validação morre; e `Gestao.tsx:1293` mostra que, com ele marcado, o payload leva `dataLancamento`.

### 12. (ressalvas 2 e 3): aceitas como fidelidade — participantes sem `trim` nos que ficam, e `jogador` só com `{ nome }`, porque é o que a tela de hoje faz. Divergir "para melhor" aqui mudaria o corpo do POST, que esta entrega promete não mudar.

### 13. (continuação do 11, para a Task 4): a tela nova **não tem caixa de "Material Antigo"**. O desenho já decidiu isso: linha 132 mostra o campo "Data real de lançamento … definir › opcional (era 'Material Antigo')" e a tabela dos 9 quadrados (linha 293) diz "Material Antigo | virou o campo 'Data real de lançamento' nas três telas novas". Então na Task 4 `materialAntigo` é **derivado** (data preenchida = material antigo, e aí o payload leva `dataLancamento`, como em `Gestao.tsx:1293`), e o ramo de validação "marcada e vazia" fica **inalcançável a partir da tela nova** — ele existe no `novoVideo.ts` por fidelidade à regra de hoje, e isso tem de ser **dito** no relatório da Task 4, não consertado inventando uma caixa só para o teste alcançar (seria o inverso do aprendizado 52). Custo se eu errar: uma regra de validação que só os testes exercitam.

### 14. (ressalva 1 — qual endpoint do catálogo): fica **`/api/empire-play/musicas`**, contra o `musicas-em-chart` que o brief dizia. Conferi eu mesmo: `Gestao.tsx:803` busca `/api/empire-play/musicas` e `Gestao.tsx:542-546` filtra pelos artistas que o jogador controla (`myCatalogSongs`), justamente "pra não deixar referenciar lançamento de outro jogador"; `musicas-em-chart` aparece uma vez só, na linha **820**, e é do álbum. Conferi também que o hook novo repete o filtro (`useNovoVideo.ts:296-298`). Não é leitura nova: é a mesma de hoje. O brief estava errado.

### 15. (ressalva 3 — limpar descrição e link ao publicar): **mantido como está**, e vai na lista do dono como divergência nomeada. A tela de hoje mantém os dois; a nova zera. Não muda corpo de POST nenhum, e manter o link colado faz o vídeo seguinte herdar um link que não é dele. É uma linha para o dono reverter se quiser. Custo se eu errar: o jogador redigita a descrição.

### 16. (ressalva 1 — o ACHADO do `ImageCropModal`): **não consertar nesta entrega; é decisão do dono.** Diagnóstico exato, conferido por mim: `src/components/ImageCropModal.tsx:190` tem `<h3 className="… text-white">` sobre o painel `bg-fundo-neutro-900` (`:188`), e esse token vale `oklch(20.5% 0 0)` no escuro (`styles.css:704`) e **`#ffffff` no claro** (`:1130`) — ou seja, **branco sobre branco, contraste 1:1**, título invisível no modo claro. O conserto é de uma linha e é **do tipo que a catraca permite sem exceção** (trocar cor crua por token): `text-white` → `text-foreground`, que no escuro é `oklch(0.98 0 0)` (`:481`, praticamente a mesma cor) e no claro é `#16131f` (`:981`). O botão X do recorte (`:191-195`) também não tem `aria-label`, e esse já NÃO é troca de cor, então pediria exceção escrita. Por que não faço: o arquivo é da tela de hoje e **a versão anterior também o usa**, então a mudança toca o produto no ar, que o dono declarou intocável, e ele disse em letras maiúsculas para contar e deixá-lo decidir. **Consequência honesta a dizer a ele:** enquanto isso não for decidido, a tela nova de vídeo NÃO está 100% nos dois temas — o recorte 16:9 da capa, que ela abre, tem título ilegível no claro. O roteiro imprime `ACHADO` sem reprovar a esteira, de propósito.

### 17. (ressalva 2 — `data-conteudo-beta`): aceito. A `TelaNovoVideo` não entrava na auditoria de layout largo sem essa marca; o construtor acrescentou-a junto com a largura máxima (`max-w-[1100px] mx-auto`). É mudança num arquivo da Task 4, dentro do grupo, e necessária para a prova do Step 1. **Pendência achada de brinde:** a `TelaNovaMusica` (entrega 1) também não tem a marca, ou seja, nunca foi medida em layout largo. Não é desta entrega — vai para a lista do dono.

### 18. o Minor "guarda de toque duplo lê `enviando` do fechamento", que eu tinha parado como pendência na Task 4, **deixa de ser pendência** — era defeito real, não fragilidade teórica, e está consertado. Registro aqui que eu errei ao parqueá-lo: o revisor da Task 4 tinha razão, e só não consegui ver porque nenhuma verificação conseguia reprovar. É o aprendizado da fase: **asserção que não pode falhar esconde defeito, não ausência de defeito.**

### 19. (ressalva 1 — e é a mais séria desta task): **no caso 4, a `Gestao.tsx` PERDE e o plano ganha.** Conferi: `setTipoAlbum` (`Gestao.tsx:2904`) é um setter pelado, não limpa o disco ao sair de Deluxe para EP, e o payload de hoje manda a posição por disco mesmo num tipo que não tem disco — a tracklist grava posições que o app não sabe ler. O Review Focus 4 do plano manda corrigir isso com todas as letras, e o desenho (linha 195) diz que marcar disco só existe em Deluxe / Edição Especial. Então a tela nova diverge do POST de hoje **nesse único caso, de propósito**, com `aoTrocarTipoAlbum(faixas, tipo)` (que a Task 8 chama no onChange do tipo) e com `montarPayloadAlbum` ignorando o disco fora dos tipos multidisco. Por que decido assim e não "fidelidade acima de tudo": fidelidade aqui seria copiar um defeito que corrompe a tracklist, e foi o dono quem aprovou o Review Focus 4. **Tem de ser dito ao dono**, porque muda o que vai para a planilha nesse caso. Custo se eu errar: um tipo de álbum gravando posição de faixa diferente da de hoje.

### 20. (ressalva 1 — sanfona aberta por padrão): **aceito.** Conferi: o `FaixaEditor` de hoje (`Gestao.tsx:242-262`) **não é sanfona nenhuma** — é um `div` sempre aberto. Então "aberta por padrão" é o que mais se parece com hoje, e ainda evita esconder erro de validação numa faixa fechada. A sanfona em si é acréscimo do desenho (linha 197: "cada faixa abre e fecha").

### 21. (ressalva 2 — disco dentro da peça): **aceito.** O desenho põe "Disco 1 › só em multidisco" **dentro** da caixa da faixa (linha 207), embora hoje o "Disco desta faixa" fique fora do `FaixaEditor` (`Gestao.tsx:2962-3010`). É mudança de arranjo, não de comportamento: o valor continua sendo por faixa.

### 22. (ressalva 3 — `ListaOpcoes` e o `aria-label` do participante copiados): **aceito como pendência, não como defeito desta task.** Ele foi proibido por mim de tocar na `TelaNovoVideo.tsx` (aprovada), e ela não exporta essas peças. Duplicação de bloco normalmente é Important na minha régua, mas aqui a alternativa seria mexer em arquivo já revisado no meio do grupo. **Pendência:** extrair para uma peça comum numa limpeza (candidata à Task 12 ou a uma entrega futura).

### 23. (Minor 3 do revisor, que seria o único com peso): **não se aplica, e eu conferi no desenho.** Ele temia ids colidirem se uma tela mostrasse "Faixa #1" e "Nova faixa #1" juntas. O desenho da 5.3 (linhas 243-252) mostra que a tela "Substituir nos Charts" tem **só uma lista**, a de FAIXAS NOVAS, numerada continuando o álbum ("Nova faixa #13" para um álbum de 12). Então não há duas listas na mesma tela e `num` não colide. **Carregado para a Task 9**: numerar continuando, e o roteiro da Task 10 confere que os ids saem únicos.

### 24. os 3 Minor viram pendência, não conserto (regra do dono: só Critical/Important).

### 25. `aoTrocarAlbum` devolve `{...f, album}` e NÃO mexe no encarte atual, porque o encarte pertence ao álbum escolhido e mora no hook, não no formulário. Aceito o raciocínio, e passei a consequência ao hook: trocar o álbum zera/recarrega o encarte, como o `setEncarteAtual([])` de hoje. Custo se errado: encarte do álbum anterior entraria no POST do álbum novo.

### 26. o rótulo fica **"Nova faixa #N" com N = 1, 2, 3…** e a linha "12 faixas hoje" do desenho (5.3) NÃO entra. Conferi: `MeuAlbum` (`Gestao.tsx:138-145`) tem topicId, label, artist, title, capaUrl e encarte — **não tem a quantidade de faixas**, e `/api/gestao/meus-albuns` é a única leitura que a Task 9 permite ("nenhuma leitura nova"). O "#13" e o "12 faixas hoje" são refinamentos do MEU desenho, não coisa que a tela de hoje mostre: tirá-los não tira nada do que o dono já tem. Custo se errado: duas linhas cosméticas a menos do que o desenho que ele aprovou — **vai na lista de perguntas do fechamento (Task 12)**, com o preço: uma leitura a mais do Sheets (`/api/gestao/album-faixas`) a cada álbum escolhido.

### 27. ressalvas menores — todas ACEITAS por fidelidade: botão só com álbum escolhido (é hoje), quantidade 0–30 também ao digitar (mesma decisão da Ruling 22), `artistaInicial` aceito e não usado (a tela de hoje também não usa neste fluxo), e `enviarParaDrive` (Ruling 20).

### 28. os 4 Minor viram pendência (regra do dono: só Critical/Important).

### 29. (DEFEITO REAL achado por mim, no código que já está no ar): a rota decide a cada render (`if (beta && !acao && (tab === "musica" || tab === "video"))`). Com `?tab=video&acao=editar` no Beta, fechar o editor faz o efeito tirar o `?acao=` e a `Gestao.tsx` ser **substituída pela `TelaNovoVideo` debaixo do jogador** — é o "a tela troca sozinha" que o desenho (338-350) existe para evitar, e está no ar desde `59b52b7c`. A guarda que o brief pede ("o efeito só tira o `?acao=` quando quem está na tela é a `Gestao.tsx`") NÃO fecha esse caso: com `acao=editar` quem está na tela é a `Gestao.tsx`, o efeito tira o parâmetro e o `if` dispara logo depois. Falta a outra metade: enquanto a Gestão mostra um atalho do Criar, a rota não troca para tela nova, nem depois de o `?acao=` sair. A alavanca já existe na rota: o `atalho` em `useRef` (`atalhoGestao(...)`), feito para sobreviver à saída do `?acao=`. Passei o defeito e a alavanca ao construtor, sem mandar o código, e exigi que o roteiro prove os DOIS lados (atalho não troca; e `?tab=video`→`?tab=musica` ainda troca). Custo se errado: ou a tela segue trocando sozinha, ou trocar de aba no Criar para de trocar de tela.

### 30. mando consertar também o M2, apesar de Minor: a asserção `f.length === 3 && … || f.length === 3` do roteiro se reduz a `f.length === 3` — é uma asserção que NÃO PODE FALHAR, exatamente a classe de defeito que já escondeu dois bugs reais nesta fase (o `.sr-only` vazio na Task 1 e os 2 POSTs na Task 5). Barato de consertar e o contrário do que a regra do dono quer dizer com "Minor vira pendência". Custo se errado: uma rodada a mais.

### 31. M1 (a spec diz que rejeitou a `ref` na rota, e a implementação usou uma) → o documento se atualiza na Task 12, não agora. M3 (falha só de `/api/user/me` mostra o banner de erro) e M4 (trava hipotética sem caso real) → pendência.

### 32. a observação da re-revisão — "um toque no Criar em 'Novo álbum' agora zera o formulário mesmo quando o destino é a mesma tela" — é ACEITA, porque é **exatamente o que a tela de hoje faz**: a rota dá `key={atalho.current.geracao}` à `Gestao.tsx`, o Criar bumpa o carimbo, a Gestão remonta e o formulário some. Antes do conserto a tela nova divergia disso (não zerava); agora bate. Fidelidade é a regra que manda. Entra na lista do fechamento como comportamento visível, não como defeito. Custo se errado: quem usa o Criar estando na tela perde o que digitou — como hoje.

### 33. os três vão para uma rodada de conserto agora, com o construtor do álbum, e não para a lista de pendências. Motivo: são código novo desta entrega e a regra do dono é que a cena da tela nova entra nas auditorias JUNTO com a tela. 43→44 px é uma classe; o corte a 320 px é um `truncate` onde cabe quebrar linha; e a cena sem dados é cena mal cadastrada, não defeito da tela. O que NÃO entra: as 165 falhas antigas da auditoria inteira e as bordas-fio do app. Custo se errado: uma rodada a mais antes do painel.

### 34. a pendência da re-revisão (`peer-checked:[&>svg]:opacity-100` sem precedente no `src/`) está FECHADA por mim: `grep` no CSS compilado em `dist/client/assets/*.css` acha `:is(:where(.peer):checked~*)>svg`. A variante compila. Custo se errado: nenhum — medido, não suposto.

### 35. as 19 novas são **dívida de teste, não regressão do app** — todas dão `okTela: false` com URL certa e folha fechada, porque o `casca-beta` confere marcas da `Gestao.tsx` (o `tituloForm`, o "Ativar →"/"Ativado ✓", a classe `border-emerald-500`) e o Beta agora mostra as telas novas, que é o que esta entrega existe para fazer. **São nossas e vão ser consertadas nesta entrega**: o `casca-beta` é etapa da esteira, e deixá-lo com 40 falhas tira dele a capacidade de acusar defeito de verdade. As 21 antigas NÃO se mexem — vão para a lista do dono. Custo se errado: uma rodada a mais.

### 36. **eu errei ao dizer "não toque nas 21".** O item `album › album-substituir: URL` segue falhando, mas por motivo NOVO e nosso: o `?acao=substituir` agora fica na URL por decisão de desenho e o roteiro ainda espera a URL sem ele. A expectativa virou provadamente errada, e errada por causa desta entrega — deixá-la seria esconder dívida nova dentro de um número antigo. Mandei consertar como o do retroativo (`fica: true`) e gravar o número que der: se o item passar, a linha de base certa é **892/912 com 20 falhas**, não 891. Custo se errado: um item de roteiro medindo a URL errada para sempre.

### 37. o Minor "o `min-w-0 truncate` da pílula é no-op" está CERTO e a culpa é minha: o `Link` pai (`classePilula`, `src/components/Casca/FileiraSecao.tsx:19`) é `inline-flex shrink-0 whitespace-nowrap`, então a pílula nunca encolhe e não há o que cortar. É o padrão `ScrollRow` que o próprio `CLAUDE.md` manda usar em fileira rolável ("cada tab com `shrink-0` + padding real, sem truncar"), e eu pedi o `truncate` por reflexo da outra regra, a de botão em container flex apertado. Fica como está (não faz mal) e vira nota no `beta-fundacoes.md`: **em fileira rolável a regra é `shrink-0` sem truncar; o `min-w-0 truncate` é para botão que divide espaço, não para pílula de `ScrollRow`.** O segundo Minor (`album-registrar` perdeu a checagem de "Ativar →", coberta pela marca `data-tela`) fica parqueado.

### 38. **a Ruling 26 estava errada, e o preço é muito menor do que eu disse ao dono.** Fui ao código: `getMeusAlbunsController` (`backend/src/controllers/gestaoController.ts:2394`) já lê a aba "Albuns" INTEIRA, e a tracklist do álbum mora em **`Albuns!M` (índice 12)** como JSON de `{titulo, disco, ordem}`, lida pela função pura e exportada `lerTracklistAlbum` (`gestaoController.ts:510-514`). Ou seja: a contagem de faixas está **nas linhas que o endpoint já tem na mão** — custo ZERO de leitura nova para todo álbum que tenha tracklist.

### 39. a ressalva 1 do construtor é **defeito, não detalhe**, e volta para conserto. Com o rótulo em "#13", as quatro mensagens de validação e o rótulo do envio continuavam dizendo "#1" — duas faixas diferentes na mesma tela, contradição que NÃO existia antes desta mudança. O argumento dele ("as frases espelham a `Gestao.tsx`") não se sustenta: lá elas eram consistentes, porque lá a faixa é a #1 mesmo. A fidelidade que vale é a da experiência — o erro nomeia a faixa como a tela a nomeia —, não a da string literal. Exigi: mesma função pura (`rotuloNovaFaixa`) para tela e frases, `num` do POST intocado, só na tela do Substituir, e um teste que morde (num álbum de 12, o erro diz "#13" e o POST manda `num: 1`). Custo se errado: uma rodada a mais.

### 40. a ressalva 2 (álbum sem tracklist em M → contagem vem de `Musicas` e pode ser menor que a real) fica como está e **entra na lista do dono**. Consertar é problema de dado na planilha, não de tela. Custo se errado: "N faixas hoje" sai baixo nesses álbuns, e o rótulo da faixa nova junto.

### 41. a ressalva 2 do construtor fica como está — vai na LISTA DO DONO, não vira conserto nesta entrega.

### 42. promovi o Minor do placeholder (`FaixaAlbumEditor.tsx:147` diz "#1" enquanto o cabeçalho diz "#13") a rodada de conserto 1 — contradiz o critério "toda frase visível". Exigi prop `numeroVisivel` só no placeholder, texto do Novo álbum intocado (espelha `Gestao.tsx:278`), asserção nova no roteiro e prova de mutação. Custo se eu errar: um round a mais numa peça que duas telas usam.

### 43. o 2º Minor (busca sob demanda em `/api/gestao/album-faixas`, 2 leituras de planilha por álbum antigo sem tracklist em M) NÃO vira conserto: é exatamente o caso que eu já contei ao dono (Ruling 40, item 9 da LISTA DO DONO). Vai no fechamento com o custo dito em voz alta.

### 44. os dois defeitos novos que a Task 12 achou **são nossos e vão ser consertados agora**, não viram pendência: 1. "Novo álbum" a 390 px: o "+" da quantidade em x=422 numa janela de 390 — botão fora da tela. Causa: `CAMPO_EDITOR` tem `w-full` e vence o `w-20`. Três lugares. 2. `gestao-novo-video-confirmar` a 320 px: "Selecionar a capa" cortado (113,5 de texto em 108 de caixa) — é a 10ª falha de "texto cortado", a que a entrega acrescentou. Custo se eu errar: um round a mais e uma remedição das cenas afetadas. O contrário — entregar um botão inalcançável no celular — é pior. Task 17 despachada com as provas exigidas (medida x+largura ≤ janela, asserção nova no roteiro, mutação, auditoria das cenas nos dois temas).

### 45. o Important é a asserção do Disco que NÃO morde (passava com e sem o conserto, porque 358 e 288 já cabiam na janela). Mandei trocar por largura ≤ 80 px, que é o que distingue o defeito. É a terceira vez nesta fase que uma asserção que não falha aparece — virou o padrão de revisão.

### 46. **promovidas a conserto**, apesar de Minor — é a lição mais cara desta fase e são três de uma vez, no mesmo arquivo. Exigi prova de mutação por asserção.

### 47. **Minor parados, com o porquê** (vão para a lista do dono, não para conserto):

### 48. **daqui para o fim eu mesmo rodo e escrevo**, sem despachar mais construtor. O que falta é medir e redigir, não projetar; e a cota semanal some se eu gastar um assento novo a cada passo. Custo se eu errar: perco o olhar de fora nas últimas linhas de documento — por isso a conferência final das medidas é toda por log em arquivo, nada de memória. Recuperei do disco a mudança do M4 que o agente morto deixou sem commit (a sonda `nomes-acessiveis` aceitava `<label for>` sem texto). Conferi eu mesmo e commitei em `cd4e251a`:

### 49. consertei eu mesmo os três Minor que eram factuais ou do mesmo molde (`b76be5e5`): o sha vencido, "quatro pedaços de JS" que eram cinco, e o último ramo da sonda que nomeava sem texto (`el.closest('label')`). Não é uma segunda onda de conserto: são erros de fato no texto que eu mesmo acabara de escrever, mais duas linhas numa sonda nossa, cada um com prova. O quarto Minor (a regex do teste capturaria aspas dentro de comentário) fica parado: hoje passa e só quebraria se alguém comentasse com aspas dentro do bloco de categorias.

## Achados que ficaram parados de propósito (pendências, não consertos)

A regra do dono é explícita: Critical e Important se consertam na hora, Minor vira pendência. Estes
são os Minor que sobreviveram ao fim, cada um com o motivo de não ter virado conserto.

1. **`URL.createObjectURL` nunca revogado** nas três telas novas que escolhem capa (`useNovoVideo.ts`,
   `useNovoAlbum.ts`, `useSubstituirAlbum.ts`): vazamento pequeno, só em quem troca de capa várias
   vezes na mesma visita.
2. **Digitar na "Quantidade de faixas" destrói faixas já preenchidas.** É **cópia fiel** da tela de
   hoje (`Gestao.tsx:2940-2942`). Consertar só no Beta quebraria a fidelidade que é a regra desta
   entrega — o dono decide se quer o conserto nas DUAS.
3. **Falha de leitura engolida no painel** (`TelaGestaoInicio.tsx`): se a leitura do aviso de perfil
   falhar, o painel aparece sem o aviso em vez de dizer que não conseguiu ler.
4. **A checagem do campo "Disco desta faixa" no roteiro afirma a largura, não que ele cabe na janela.**
   Um campo de 80 px não estoura uma janela de 320.
5. **`useEffect` sem lista de dependências** pondo `aria-label` no input interno a cada render
   (`TelaNovoVideo.tsx`, `FaixaAlbumEditor.tsx`): é de propósito, porque o componente filho não aceita
   a prop; custa um `querySelector` por render, e pôr dependências arrisca perder o rótulo num
   remount.
6. **A regex que lê as categorias do `Gestao.tsx`** num teste capturaria aspas dentro de comentário no
   mesmo bloco. Hoje passa; só quebraria se alguém comentasse com aspas ali dentro.

## Defeitos reais achados e NÃO consertados, porque exigem tocar o app original

Estes dois não são decisão minha: são do dono, porque consertar significa editar a versão anterior,
que esta entrega promete não tocar.

1. **`src/components/ImageCropModal.tsx:190`** — no Modo claro, o título fica branco sobre fundo branco
   (contraste 1:1, ilegível) e o botão ✕ não tem nome acessível. A tela nova de vídeo usa esse modal,
   então ela **não está 100% nos dois temas**. A cor é uma linha e é do tipo que a catraca permite
   (`text-white` → `text-foreground`); o nome do ✕ pediria exceção escrita. **Contado duas vezes, sem
   resposta.**
2. **O botão de excluir do `MeusSpotlightBanners`** tem alvo de toque de 32 px e nenhum nome acessível.
   Só aparece quando há banner ativo, então a auditoria não o alcança.
