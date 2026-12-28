# Próximos passos do redesenho (para retomar de qualquer sessão)

Atualizado em 2026-12-16: as fases 1 a 7 estão no main, e a caçada da camada do player do Beta também
(a camada nascia invisível e não fechava no voltar — ver o aprendizado 49 e a seção "Consertado (16/12)").
A fase **8 — as telas que o Beta ainda mostra antigas** começou: a entrega 1 ("Nova música") está no main.
Próximo passo: **entrega 2 — vídeo, álbum e o painel de entrada da Gestão**; o texto para abrir a conversa dela está em
`docs/superpowers/abertura-fase-8-entrega-2.md`, o projeto em `docs/superpowers/projetos/telas-antigas-no-beta.md` e o
desenho da entrega 1 (cujos não-objetivos são o escopo da 2) em
`docs/superpowers/specs/2026-12-15-fase-8-nova-musica-design.md`.
Quem retomar (pessoa ou Claude) começa por aqui, depois lê `CLAUDE.md` e `docs/beta-fundacoes.md`.

## Como o dono quer que o trabalho seja feito

- **Sempre em português** com o dono. Ele entende inglês, mas prefere português.
- **Máxima fidelidade ao protótipo** (`docs/superpowers/prototipos/2026-11-25-nova-navegacao.html`)
  **sem perder nenhuma função do app de hoje.** Diferença visual não avisada
  conta como erro.
- **Só no Beta.** A versão anterior fica idêntica (byte e pixel), a não ser
  quando o dono aprova mudar as duas (ex.: a planilha de Distribuir na 1c).
- **Mostrar as telas enquanto são feitas:** capturas lado a lado
  (protótipo | app), cada uma dizendo **o que confere** e **o que ainda é
  diferente e em qual fase** isso será resolvido (`lado-a-lado.mjs` com
  `LEGENDAS=`). Sem isso o dono acha que a tela inteira já deveria estar pronta.
- **Testar que cada função funciona** (roteiros em `scripts/navegador/`).
- Movimento segue os vídeos de referência do dono (tokens em `src/lib/movimento.ts`).
- O sininho mostra número.
- **Perguntar antes de juntar ao main** a cada fase (o dono aprova fase a fase).
- Não criar PR sem pedido. Branch da 1d: `claude/happy-planck-b9cb93` (as fases anteriores usaram `claude/amazing-ramanujan-ejoxxe`).

## Modo econômico (pedido do dono em 2026-12-04: "pode, mas quero que saia tudo certo")

Vale para tudo daqui em diante. A qualidade não muda; muda quantas vezes a IA trabalha.

- **Uma conversa nova por fase**, retomando por este arquivo e pelo plano da fase.
- **Construtor no modelo mais barato**, um por grupo de tarefas (não um por task).
- **Testes e conferência sempre, a cada passo** (`scripts/conferir-tv.sh` e os roteiros da fase): não gastam token.
- **Uma revisão no modelo mais caro por fase, no fim**, antes de perguntar ao dono sobre o main.
- **Correção só do que for Critical/Important**; Minor vira pendência listada.
- **Capturas protótipo | app com legenda só no fim da fase.**
- Continua igual: fidelidade ao protótipo, versão anterior idêntica, perguntar antes do main.
- **Melhorar a cada rodada** (pedido do dono, 04/12): ao fim de cada task/fase, transformar em **checagem automática**
  (script, sem token) tudo o que uma revisão de IA precisou achar à mão — ex.: alvos de toque < 44 px, contraste AA,
  texto cortado/"…", camada de histórico sobrando, `refetchInterval` sem pausa, `anterior-igual`. Assim cada fase
  fica mais rigorosa e mais barata que a anterior. Registrar o aprendizado em "Aprendizados de processo" abaixo.

### Aprendizados de processo (atualizar a cada fase)

<!-- Renumerados de 46-49 para 50-53 ao juntar o main de 16/12: a caçada da camada do player
     acrescentou os SEUS 46-49 no mesmo lugar, e os dois lados ficam (nada se perde). -->
<!-- 71 a 75: entrega 4a da fase 8. -->
81. **`loudnorm` muda a taxa de amostragem da saida.** Ele reamostra a 192 kHz por dentro e a
    saida herda isso: as duas performances foram entregues com AAC a 96 kHz, o dobro da fonte,
    sem ganho nenhum e fora do que alguns tocadores aceitam. Ninguem viu porque a conferencia
    olhava duracao, LUFS e metadado, nao a taxa. Sempre `-ar 48000` depois do filtro, e a taxa
    entra na conferencia junto com o resto.
82. **Filtro que guarda estado por clipe multiplica a memoria.** Trocar `scale` fixo pela rampa
    com `eval=frame` levou o mesmo grafo de 133 cortes de alguns GB para 13,4 GB, morto pelo
    kernel. Peca longa sai em blocos, juntados com `concat` sem recodificar — o que nao custa
    qualidade nenhuma. A fronteira do bloco nunca cai dentro de um grupo que tem fusao.
78. **Filtro de ffmpeg não se verifica por string, nem contando quadros.** A rampa de zoom da
    performance do Anníbal passou em teste de string e "rodou no ffmpeg de verdade" — e nunca
    animou: `crop` avalia `w` e `h` UMA VEZ, na configuração do filtro, e só `x` e `y` por quadro.
    Contar os quadros de saída não vê a diferença, porque um recorte fixo entrega os mesmos
    quadros. Quem vê é `ffmpeg -v verbose`, que imprime o tamanho configurado de cada filtro.
    Para animar tamanho: `scale` com `eval=frame`, ou `zoompan`. Teste novo:
    `scripts/performance-annibal.test.ts`, "o zoom muda o tamanho do recorte ao longo do corte".
79. **`blend` fora de `gbrp` mistura a crominância — e conferir a olho no material errado não
    acusa.** O telão por trás fazia `screen` em YUV e o backdrop laranja saía magenta; o mesmo bug
    que a cadeia ao lado já documentava. A conferência visual usou um trecho do backdrop que já era
    magenta, então não viu. Teste de cor roda o filtro em duas cores sólidas e lê o RGB de volta
    (mesma ideia do aprendizado 77: segundo programa, não segundo olhar).
80. **Teste que não pode falhar é pior que teste nenhum.** Três testes desta fase afirmavam menos
    que o nome prometia: um somava todos os `end_frame` do bloco e exigia `soma >= pedidos`,
    verdadeiro por construção; outro comparava uma lista com uma cópia literal de si mesma, então
    não via item esquecido; o do Review Focus 2 passava sem exercitar uma linha da lógica que
    deveria cobrir. Antes de escrever a asserção: qual mudança no código faria isto falhar?
77. **Resultado se confere com um segundo programa.** A apuração do Wrapped tinha testes verdes e
    contava em dobro obra que mudou de nome no ano. A conta refeita à parte, lendo os charts brutos
    sem importar nada do app, confirma as 22 categorias em segundos. Antes de juntar dois nomes
    parecidos, comparar o acumulado: "Mirage Lodge" e "Mirage Lounge" são dois álbuns.
76. **O que depende da contagem precisa de teste.** Uma categoria a mais mudou trilha, roteiro,
    texto e vídeo de divulgação. `scripts/trilhas-em-dia.test.ts` acusa a trilha; o texto do critério
    sai de um arquivo só (`apurar-podios.ts` copia o do app).
75. **"Corpo igual ao de hoje" se confere contra o main de HOJE, antes de fechar.** Na 4a o main
    ganhou dois campos obrigatórios no POST do modal (`2e615dc2`) enquanto a tela nova era
    construída. O ramo passava em tudo, o git juntava sem conflito, e a tela nova não publicaria
    nada. Antes de pedir a junção: `git fetch origin main`, juntar e rodar os testes de
    paridade e as catracas sobre a árvore juntada. **Junção de ensaio sem commit engana a
    `original-intocado`** (ela compara commits): o ensaio contou 7 falhas, a junção commitada, 12.
74. **Quem relata um número que mudou confere a causa.** Uma rodada relatou 11 cenas com itens
    de volta sem conferir nenhuma; a conferência (barata) mostrou que só uma virou falha real.
73. **Saída de roteiro vai inteira para arquivo, nunca `| tail`.**
72. **Suposição sobre cobertura não substitui medição dela.** A primeira versão da regra da
    folha modal supunha que nada atrás de um `aria-modal` é alcançável; o player expandido
    prova o contrário. A segunda lia o centro da caixa, que pode estar fora da janela.
71. **Uma prova que não pode falhar esconde defeito.** Três vezes na 4a uma asserção "passava"
    sem medir nada: a cena que não abria a folha (contraprova: 17/17 OK sem a espera), a prova
    da capa numa faixa que não tinha capa, e a "tela certa" que casava com texto da barra
    lateral. Toda asserção nova vem com mutação, e a mutação é o entregável, não um extra.
70. **Conteúdo escrito em volume se revisa por lote, e a revisão vira guia do lote seguinte.** Nos 500
    NPCs (22/12), a revisão a cada 2 lotes pegou traço copiado, bio em molde e nota de escritor no texto, o
    que o teste de formato não vê; o guia do escritor acumulou cada lição antes do lote seguinte. Bio de NPC
    é escrita na voz da própria pessoa, no nível de escrita dela, nunca como ficha de personagem.
69. **Lista para ESCOLHER não é lista para MOSTRAR, e o que o jogador publica tem de tocar e
    ter conserto.** Caso do clipe "Obsession" (Ashley Spring, 21/12), três falhas numa queixa só:
    (a) o seletor de música do vídeo usava a lista do Fórum, que esconde as pendentes; "Material
    Antigo" nasce sempre pendente (665 músicas), então a certa não aparecia e o clipe foi para
    outra. **Seletor de vínculo pede `/api/empire-play/musicas?pendentes=1`**; a lista pública
    continua sem elas. (b) O envio aceitava qualquer `video/*`, mas o player é o `<video>` do
    navegador e AVI nunca toca: **formato é barrado na escolha, no envio, no servidor e no link do
    Drive** (regra única em `src/lib/formatoVideo.ts`). (c) Não havia como corrigir: **todo dado
    que o jogador grava ao publicar precisa de um caminho de edição** ("Trocar vídeo" e "Música
    vinculada" no editor). Trocar a música mexe em Music Videos!P e !U E na caixinha de Pontos
    (sai da errada, entra na certa), num serviço só: `videoEditarController.ts` +
    `vinculoVideo.ts`. De quebra: editar o título de um clipe apagava o "Artista - " e ele sumia
    da lista. Travado em `scripts/video-clipe-editar.test.ts`, `src/lib/formatoVideo.test.ts`,
    `scripts/catalogo-musicas-d1.test.ts` e nos roteiros `editor-2-3` e `gestao-novo-video`.
    **Processo:** `catracas.sh` em clone raso reprova `original-intocado` sem culpa do código:
    rodar `git fetch --unshallow` antes.
    E a auditoria (`tv-beta-auditoria`, `contraste-nao-texto`) media folha ainda em opacidade 0,
    ou seja, a tela de baixo: agora espera a entrada terminar (`esperarEntrada`). **Olhar a foto,
    não só o "OK".** Pendência que ela revelou, antiga: no Social (escuro), o nome em 10 px sobre
    rosa no Explorar (3,67:1) e as iniciais sobre lilás no "Interagindo como" (2,74:1).
68. **Renomear música: todo lugar que guarda o título como texto troca junto, num serviço só.**
    Pedido do dono (20/12): o jogador troca o título de qualquer música (pendente ou não, já no
    chart ou não; ex.: "Track 1" que ganha nome). Mapeado: Musicas!H, Albuns!M, EDIÇÃO CHARTS!B,
    INFOS MÚSICAS!A, Music Videos!P ("Nome original nos charts"), D1 `musicas` (a chave da
    PENDENTE é "c:código|título" — renomear sem trocar a chave deixava a música repetida) e o
    histórico dos charts no D1 (`titulo_norm`; sem mover, a renomeada voltava como "NEW").
    Tudo em `backend/src/services/renomearMusica.ts`, testado em `scripts/renomear-musica.test.ts`
    (o teste de chart reprova sem a correção). Regras que ficam: **achar a linha pelo Código
    único antes do título**, e **título repetido (duas "Track 1" do mesmo artista) não renomeia
    nada que seja casado só pelo nome** — senão leva o histórico/clipe/capa da outra junto. Lugar
    novo que guardar título de música entra nesse serviço, não no controller.
    **Prazo (dono, 20/12):** título de música só muda na primeira semana do lançamento (dia
    do lançamento + 6, horário de Brasília; regra única em `src/lib/lancamento/prazoTitulo.ts`,
    usada pelo servidor, que recusa com 403 antes de gravar, e pela tela, que tira o Editar e
    avisa). Sem data legível não bloqueia. Capa, letra e áudio seguem editáveis depois do prazo.
67. **`replace()` de título em JSON é bug de substring garantido — e conserto de dado
    também precisa de conferência depois.** No conserto do `TED - end of route` troquei
    "TED - Track 1" por "TED - speakers" com `replace()` no JSON da tracklist: como
    "Track 1" é PREFIXO de "Track 10".."Track 16", seis entradas viraram "speakers0",
    "speakers1"... Mesma classe do bug do TRAINWRECK (`includes` casando prefixo). Regra:
    **em escrita de dado, nunca casar título por substring — regravar o JSON inteiro,
    item por item**, e rodar a consulta de invariante DEPOIS de cada conserto (a de
    entrada órfã de tracklist achou o estrago em segundos; sem ela eu teria dado o
    conserto por feito).

66. **Chave mutável (título) não pode ser a ÚNICA prova de vínculo, e intervalo de
    leitura curto demais deixa a regra cega.** No mesmo álbum "Clara Kant -
    pré-flourish", o jogador renomeou duas faixas e elas sumiram da lista do
    álbum: a tracklist (`Albuns!M`) guarda o título como TEXTO, era a lista
    EXCLUSIVA de faixas, e `editController` propagava o nome novo pra
    `Musicas!H`, `EDIÇÃO CHARTS!B` e INFOS MÚSICAS — nunca pra `Albuns!M`. Duas
    lições: (a) **onde a chave puder mudar, a pertinência tem de ser UNIÃO**
    (tracklist OU coluna de álbum da faixa), com a chave mutável decidindo só a
    ORDEM, e a propagação do nome novo fecha a outra ponta; (b) ao revisar
    qualquer varredura/conferência, **conferir o INTERVALO lido antes da
    lógica**: a conferência diária lia `Albuns!A1:L` e `Musicas!A1:Z`, ou seja,
    a tracklist (M) e os ALBUM 2-5 (AA-AD) nunca chegavam no auditor — toda a
    regra de pertinência dele rodava cega em produção e nenhum teste de
    comportamento acusava. Intervalo agora está preso em
    `scripts/album-faixa-renomeada.test.ts`. A catraca
    `scripts/leituras-sem-faixa.ts` pegou sozinha a leitura de aba inteira que
    a correção ia introduzir — catraca velha pagando aluguel.

65. **Dois modos no mesmo componente fazem o hook do modo DESLIGADO rodar junto.** Na 3b, os
    dois modos ("Registrar" e "Substituir") moram na mesma tela, e enquanto o corpo do
    Registrar estava no mesmo arquivo o `useNovoAlbum` rodava também no Substituir: duas
    leituras do chart à toa, em toda abertura. React só não chama o hook se o componente não
    estiver MONTADO — `if (modo !== "registrar") return null` no meio do corpo não serve.
    Cada modo no seu arquivo, e o hospedeiro só escolhe qual montar
    (`RegistrarAlbum.tsx` + `SubstituirAlbum.tsx` sob `TelaNovoAlbum.tsx`). Medir contando
    requisição, e **sempre em relação ao que já havia** (`antes <= 1`), nunca por número
    absoluto: outro componente da mesma rota pode já estar lendo o mesmo endpoint.

64. **Falha de leitura vira "não tem nada" quando o `catch` só preenche lista vazia.** Na 3b,
    uma falha do `/api/user/me` aparecia como "Você ainda não tem álbum lançado" — erro
    disfarçado de resposta. Toda leitura que a tela espera precisa do seu próprio estado de
    erro, e o "tentar de novo" tem que reler TODAS as leituras daquela tela (um contador de
    tentativa na dependência das duas). E ao escrever o mock da falha: um mock que **falha só
    na primeira chamada** se conserta sozinho quando o endpoint é chamado duas vezes por
    abertura (padrão da casa) — controlar com uma variável ligada/desligada de fora.

63. **Campo que a folha desenha com ícone de perigo não aceita recado neutro.** Um construtor
    pôs "nenhuma faixa nova" no campo `aviso` da folha de confirmação, e a folha desenha esse
    campo com `AlertTriangle` + `text-texto-perigo`: virou alarme vermelho para um estado
    perfeitamente normal. Recado neutro é item do resumo; `aviso` é só para o que pode dar
    errado. Ao reaproveitar peça, conferir COMO ela pinta o campo, não só o nome dele.

62. **Verificação de roteiro que compara com `new Date()` daqui envelhece sozinha e quebra num
    dia qualquer.** A página roda com relógio FIXO (`AGORA_PADRAO`, 01/12). Uma verificação do
    `max` de um campo de data comparava com a data real de hoje: passou quando foi escrita e
    falhou sozinha na virada para 18/12, sem ninguém mexer em nada. Em roteiro, "hoje" é
    `await page.evaluate(() => new Date().toISOString().slice(0, 10))` — o hoje que a PÁGINA vê.

61. **Comparar corpo de requisição com `JSON.stringify` dá falso positivo pela ORDEM das
    chaves.** `JSON.stringify` respeita a ordem em que as chaves foram criadas, então um payload
    montado numa ordem e um esperado montado noutra (ex.: `{...base, ...extra}`) viram textos
    diferentes com os mesmos campos e os mesmos valores. Comparar com uma serialização que
    ordena as chaves em qualquer profundidade (ver `estavel` em `gestao-novo-album.mjs`).

60. **No Tailwind, a ordem das classes NO ATRIBUTO não decide qual vence — decide a ordem no CSS
    gerado.** `${CAMPO_EDITOR} w-16` não estreita nada: `CAMPO_EDITOR` traz `w-full`, e o `w-16`
    escrito depois é ignorado. O campo esticou e empurrou um botão 44 px para fora da tela, nos
    dois temas e nas duas larguras. Para variar uma propriedade que a peça já define, escreva as
    classes sem ela (ex.: a constante `CAMPO_NUMERO`) em vez de tentar sobrescrever. A
    verificação genérica "nada estoura a largura da tela" pegou isso — e pegou em TODAS as
    seções de uma vez, o que faz um defeito só parecer vários.

59. **`innerText` devolve o texto JÁ TRANSFORMADO pelo CSS; `textContent` devolve o do DOM.**
    Um rótulo com `uppercase` vira "FOCO DO LANÇAMENTO" no `innerText`, e
    `includes('Foco do lançamento')` falha com a tela perfeitamente certa. Para conferir texto de
    rótulo que pode ter `text-transform`, use `textContent`.

58. **Decisão lida da URL que o próprio app APAGA depois não pode decidir qual tela mostrar.**
    No Beta o `?acao=` sai da URL assim que é aplicado. Uma condição de rota do tipo
    `(!acao || acao === "retroativo")` voltava a casar depois disso e trocava a tela de hoje pela
    tela nova no meio do caminho — medido: certo aos 0 ms, trocado aos 750 ms. Música e vídeo
    nunca sofreram porque nenhum atalho deles traz `tab` e `acao` juntos. Decisão assim trava-se
    por entrada do histórico, e a entrada-fantasma de uma camada aberta (sem `key`) não pode
    destravá-la.

57. **`ss` não existe neste container: `ss -ltn | grep <porta>` volta SEMPRE vazio e parece
    "porta livre".** O erro não aparece (`command not found` vai para o stderr que o `grep` não
    lê), então a conclusão errada é silenciosa. Para saber quem segura a porta, use
    `pgrep -af "laco.sh|workerd|wrangler"` (com `-f`) ou `curl -sf --max-time 8 http://localhost:<porta>/`.
56. **Vários laços (`laco.sh`) concorrendo pela MESMA porta derrubam o wrangler com "Address
    already in use" — e isso parece queda do app.** O sintoma é roteiro falhando por tela em
    branco ou por `/assets/` sem resposta, igual a um defeito da tela. Antes de subir um servidor:
    matar TODOS os laços do projeto e os `workerd` dele, esperar, conferir que não sobrou nada, e
    só então subir UM. O log real é `/tmp/wrangler-<porta>.log`, não o do laço.
55. **`dispatchEvent('click')` num roteiro pula a checagem de alcançabilidade do Playwright e
    esconde botão que ninguém alcança.** Foi assim que a lista de sugestões do participante,
    aberta por cima do "Adicionar participante", passou batida: o evento chegava ao botão mesmo
    coberto. O certo é clique real, rolando o elemento ao meio da tela
    (`el.scrollIntoView({ block: 'center' })` e então `.click()`), que é o que um dedo faz.
    Pelo mesmo motivo, **uma cena de auditoria que abre uma folha precisa dos dados que enchem a
    folha**: com o catálogo vazio a folha de músicas "passa" sem medir nenhuma linha dela.

54. **Parar o servidor local é matar o `laco.sh` E os filhos (`wrangler`, `workerd`).** Na fase
    8, entrega 2, o construtor deu `kill` no PID do `laco.sh`, reconstruiu o `dist` e religou —
    mas o `workerd` antigo continuou de pé segurando a porta, servindo a página velha com
    `virtual:tanstack-start-dev-client-entry` em 404. O roteiro inteiro falhou por tela em
    branco, e por um tempo pareceu defeito da tela nova. Antes de confiar num roteiro depois de
    um build: `pgrep -af "laco.sh|workerd"` e conferir que só sobrou o processo do servidor que
    você acabou de subir (cuidado para não derrubar o 8798 junto, que é a base de comparação).

53. **Quando o teste não dá para fazer, dizer isso — não trocar por um teste que mente.** Na
    fase 8 o plano mandava provar, pelo navegador, que a barra de envio mostra um número entre
    1 e 99 no meio do upload. Não dá: com a resposta segurada por `page.route`, o navegador
    **não emite `xhr.upload.onprogress`**. Sonda com os dois tamanhos: 70 bytes → 0 disparos;
    8 MB → 0 disparos. Não é o arquivo de teste ser pequeno, é a interceptação. O certo foi
    provar o que a tela precisa (a barra existe no meio do envio, com rótulo e número, e some
    no fim) e deixar o número que ANDA para o teste puro que já existia
    (`src/lib/envioComProgresso.test.ts`). **Sondar antes de aceitar OU de rejeitar o relato de
    um construtor** — ele estava certo, e eu só soube porque medi.
52. **Teste que só o botão da tarefa seguinte dispara não é teste desta tarefa.** A Tarefa 7
    (seção "Arquivos") tinha de provar que um upload que falha não publica, mas quem dispara o
    upload é o Publicar, que só nasceu na Tarefa 8. Inventar um botão descartável para o teste
    ver teria sido pior. O que funcionou: puxar a orquestração para uma função de lib que recebe
    o enviador por parâmetro (`subirArquivos`), provar a regra por `bun test` sem navegador, e
    mover as provas de navegador para a tarefa onde o botão existe — escrevendo isso no plano,
    não deixando sumir.
51. **Capturar a saída INTEIRA de uma auditoria num arquivo, nunca `| tail -N`.** Repeti nesta
    fase o erro que já tinha registrado: `node tv-beta-auditoria.mjs | tail -25` guarda só o
    rabo, e o rabo não tem as linhas `FALHA`. Pior: na fase 7 isso me fez escrever que o
    `contraste-nao-texto` tinha passado quando havia falhas antes do trecho que guardei
    (`market-regras`, `ponto-valores`). Sempre `> arquivo.log 2>&1` e depois `grep`.
50. **A auditoria só mede CENA CADASTRADA — e a URL sozinha não abre folha nenhuma.** Cadastrar
    `{ nome, url }` mede a tela, mas as folhas (modal, sheet, player) nunca são medidas sem um
    `abrirFolha`. Na fase 8 foi isso que revelou o texto de ajuda do `FocoSelect` reprovando AA
    no escuro — peça do app original que a tela de HOJE também mostra e que nunca tinha sido
    medida em 28 telas de Criar/Gestão. **Tela nova com folha entra com uma cena POR folha**, não
    com uma só.
49. **Caçar pelo sintoma que reproduz mais acha um defeito — nem sempre O defeito; e a conta só
    fecha medindo a taxa depois.** Em 16/12, com o voltar reproduzindo 1 em 11 rodadas de 6 min e a
    folha do ⋯ 1 em 3, troquei de alvo para a folha (5x mais barato) supondo causa comum. Ler a
    maquinaria achou um defeito real que os 26 testes não cobriam — abrir camada com o
    `history.go()` do desmontador em voo — provado no núcleo puro com teste determinístico, sem
    navegador, e consertado. **Mas não era a causa do sintoma**: a taxa não mudou (3 em 8 depois,
    2 em 6 antes). O que fechou o diagnóstico foi a sonda, não a teoria. Lições, em ordem de
    economia:
    - **Medir o caso BOM é a forma mais barata de matar uma hipótese.** O `history.state` da
      camada presa era `{}`, sem as chaves do router, e isso parecia a anomalia; um script de 1
      página (~1 min) mostrou que `{}` é o normal naquela tela. Hipótese descartada sem gastar uma
      caçada. Fazer isso ANTES de teorizar em cima da anomalia.
    - **Provar o conserto no núcleo puro não prova que ele conserta o sintoma.** Teste
      determinístico + mutação provam que o defeito existia e sumiu; só a taxa medida no app real
      diz se era ELE. Rodar as duas coisas, e não anunciar a segunda com a prova da primeira (foi
      o que eu fiz depois de UMA rodada limpa, e caiu na quinta).
    - **O rótulo de uma sonda não pode afirmar mais do que ela mede.** A sonda imprimia "nó órfão:
      o React já a considera fechada" para "clicar no ‹ não fechou" — duas coisas diferentes. A
      sonda seguinte (marcar o nó, reabrir, contar) mostrou que o React **reusa o mesmo nó**: não
      era órfão, era a animação de saída que não termina. Um diagnóstico que afirma a causa errada
      é pior que nenhum, porque a próxima leitura confia nele. Rótulo = o que foi medido.
    - **Validar a sonda com um caso fabricado antes da hora H.** A sonda nova foi testada contra um
      nó órfão feito à mão (clone da camada) e acusou certo; uma sonda que falha na reprodução rara
      desperdiça a reprodução. Custou 30 s.
    - **Sonda que só dispara na reprovação não altera a taxa**, então pode entrar no roteiro no
      meio de uma medição. Mudar o que o roteiro FAZ antes da reprovação, não.

48. **Falha intermitente: medir primeiro se o DEFEITO é do app ou do ambiente, e provar com
    controle — não com hipótese.** Em 15/12, investigando "o voltar às vezes não fecha o
    'Tocando agora'" (casca-1c), três conclusões minhas caíram, cada uma por uma medição:
    (a) *"a vigia mascara a corrida"* — vigiar a camada de 50 em 50 ms zerou a reprovação (0 em 8,
    contra 4 em 16), e eu atribuí à vigia; o **controle** (rodar o arquivo IDÊNTICO ao que
    reproduzia, `git show <commit>:<arquivo>`, sem uma linha de diagnóstico) deu 0 em 8 também —
    não era a vigia, era a máquina ter mudado (o container reiniciou 3x na sessão). Lição: antes
    de culpar a instrumentação, rodar a versão original de novo, no mesmo momento.
    (b) *"é fome de CPU na página"* — a assinatura (escala parada em 0,96, que é o valor inicial da
    mola, com opacidade 1, que é tween e roda no compositor) parecia linha principal sem rodar;
    medir o rAF deu **9 ms**, ou seja, a página estava viva. A hipótese morreu com um número.
    (c) *"está só atrasada"* — esperar 10 s depois da reprovação mostrou que **não fecha nunca**.
    O que ficou provado, e é o que importa: `popstate` chega com o state sem a marca (a condição
    exata de fechar), o histórico pousa certo, a página responde, a camada fica aberta 12,5 s+, e
    o nó é o MESMO antes e depois (reabrir empurraria entrada nova, e o histórico não cresceu) —
    **defeito do app**, não do ambiente. Carga de CPU não causa; só torna provável (2 em 23
    rodadas sob carga, 0 em 24 sem). Receita que saiu daqui, para a próxima intermitente:
    (1) rodar o original junto com o instrumentado, sempre, como controle; (2) para cada
    hipótese, achar o NÚMERO que a mata (rAF, tempo até fechar sozinho, identidade do nó,
    comprimento do histórico); (3) deixar a sonda no roteiro, atrás da própria reprovação, para a
    próxima vez não exigir remontar o andaime; (4) sondas que rodam SÓ depois de reprovar não
    mexem no tempo — as que vigiam, mexem.

47. **Roteiro que só roda atrás de uma chave apodrece — e apodrece calado.** `casca-1c` e
    `casca-beta` só rodam com `LONGOS=1` (cerca de 40 min juntos), então saíram da esteira do
    dia a dia. Em 15/12 os dois estouravam, e os dois por terem ficado para trás de uma mudança
    de tela, não por bug do app: `casca-1c` procurava o lugar do vídeo pela classe `.bg-black`,
    que a fase 5 trocou por `bg-veu-100`; `casca-beta` clicava em "Config" na fileira do Social,
    que o commit `2f3e3d8e` tinha tirado (junto com "News") ao pôr "Vídeos" e "Perfis". O
    `casca-beta` morria ali, e por isso **126 checagens depois daquele ponto não rodavam havia
    semanas** — ao destravar apareceram 6 reprovações que ninguém tinha visto. Duas regras daqui
    em diante: (1) **pegar o elemento pelo que ele É** (a cor que pinta, o papel, o rótulo), nunca
    pelo nome de uma classe utilitária, que a próxima varredura de token renomeia — é o remédio
    que `forum-abre-na-hora.mjs` já usava; (2) **conferir a lista INTEIRA antes de clicar item por
    item**: um `rec` que compara os rótulos da fileira com os esperados reprova em 36 s mostrando
    a lista na mão, em vez de estourar 30 s por rótulo e derrubar o resto do roteiro. Fonte da
    verdade de uma fileira é o módulo que a define (`src/lib/casca/fileiras.ts`), não a memória de
    quem escreveu o roteiro.

46. **Função que devolve `null` em vez de lançar precisa de `else`, sempre.** O álbum
    "Clara Kant - pré-flourish" ficou três semanas com 13 faixas declaradas e 4 reais porque
    `registrarNaEdicaoCharts` devolve `null` em falha (sem lançar) e `vincularFaixaExistenteAoAlbum`
    devolve `musicasOk:false` (sem lançar): os `if` que consumiam esses retornos não tinham `else`,
    o `catch` ao redor nunca rodava, e `publicarAlbum` ainda logava o total PEDIDO de faixas. **Ao
    revisar qualquer escrita em planilha: procurar `Promise<X | null>` e `ok: boolean` e conferir se
    existe o ramo do fracasso.** Antes de medir um detector novo contra o catálogo inteiro, medir
    quantos ele acusa: a regra "nº declarado x nº real" acusava 40 dos 61 álbuns que declaram número
    (ruído puro), enquanto "faixa sem Código único" acusa 4 linhas em 966 — e pegou o bug em três
    álbuns, não só no que o dono reportou. Catraca em `faixasDoAlbumIntegridade.ts` +
    `/api/gestao/admin/conferir-albuns`, rodando sozinha no cron diário.
45. **`<tag[^>]*>` não lê JSX: para no `>` da seta.** Custou-me dar ao dono dois números
    errados na fase 7 ("4 campos e 15 botões") quando os reais eram 108 e 51. Em
    `<input onChange={(e) => set(x)} placeholder="Nome" />` o `[^>]*` termina no `>` de `(e) =>`,
    então tudo o que vem depois — inclusive o `placeholder` — fica fora do que a regra enxerga.
    Quem precisa ler a abertura de uma tag JSX usa `fimDaAbertura` (scripts/unslop-detector.ts):
    anda caractere a caractere contando `{}` e pulando o que está entre aspas. Teste que prende
    isso em `unslop-detector.test.ts`, "não para no > da seta de uma arrow function". **Antes de
    dar um número ao dono, conferir a regra que o produziu contra 2 ou 3 casos reais à mão.**
44. **Antes de desenhar um estado de erro, conferir se o erro CHEGA.** Em `MeusArtistas.tsx` o
    estado de erro era inalcançável: `api.meusArtistas` engole a falha por padrão
    (`.catch(() => null)`), então o `.catch` da tela nunca corria e o conserto teria ficado
    decorativo — passaria em revisão de código e falharia no app. A api já tinha
    `opts.lancarErro` para isso. Vale a pergunta sempre: a camada entre a rede e a tela deixa a
    falha passar? Quem prova isso é o roteiro de navegador com a rede caída, não a leitura do
    diff.
43. **Roteiro de navegador roda contra o `dist`: mudou `src`, reconstrói antes.** Na fase 7
    perdi uma rodada inteira investigando por que um conserto "não funcionava" — o servidor
    servia o build anterior à mudança. `conferirServidorNoDist` confere que o servidor serve
    AQUELE dist, não que o dist esteja em dia com o `src`. Depois de mexer no `src`: parar os
    laços (aprendizado 31), `bun run build`, subir de novo, só então rodar o roteiro.
42. **Detector por arquivo mente; detector por variável acerta.** Na fase 7 a primeira versão da
    regra "erro vira vazio" perguntava se o ARQUIVO comparava com `"error"` em algum lugar:
    acusou 12 arquivos, dos quais **10 eram falsos positivos** — ela não reconhecia
    `streamError &&` nem `publicasError ?` como leitura do estado. Por variável (cada
    `setFooErro(true)`, o `fooErro` é lido em alguma linha fora da declaração?) deu exatamente os
    2 que a revisão de 01/12 achou à mão, e nada mais. Regra de detector nova: **escrever o teste
    dos DOIS lados** (pega o padrão de verdade, não acusa quem trata certo) antes de confiar no
    número. São 33 testes em `scripts/unslop-detector.test.ts` por causa disto.
41. **O `anterior-igual` conta QUANTOS pixels diferem, não POR QUANTO — e por isso um
    logotipo mal rasterizado reprova enquanto um erro gritante de 1 px passaria.** Em 15/12,
    na esteira que conferiu o merge da fase 6, `empire_play_forum-1300-admin` reprovou com
    **218 px**. Os recortes que o próprio comparador salva
    (`scripts/navegador/saida/anterior-diff/<etapa>/*.recorte-*.png`) mostram a MESMA coroa do
    cabeçalho, e a caixa (`*.caixa.txt`) é `x 30..53, y 14..47` — 24×34, o tamanho do logo.
    Medindo canal a canal: **maior diferença 23 de 255 (9%), média 5,7 (2%)** — antialiasing,
    nada que olho humano veja. Como `RUIDO_MAX_PX` é 50 **pixels**, 218 pixels quase idênticos
    estouram, e uma troca de cor de verdade em 40 pixels não estouraria. Receita para a próxima
    reprovação de pixel, nesta ordem e antes de tocar em código: (1) ler `*.caixa.txt` — o
    tamanho da caixa já diz se é um elemento ou a tela; (2) abrir os dois recortes; (3) medir a
    maior diferença de canal com `sharp` — abaixo de ~30 é rasterização, não conteúdo;
    (4) repetir o cenário isolado (aprendizado 40). **Feito em 15/12, a pedido do dono:** o
    comparador agora pesa a MAGNITUDE. Pixel FORTE (algum canal muda 30/255 ou mais) conta em
    `px.n` e segue o caminho de sempre — 1 px forte ainda reprova; pixel FRACO (muda, mas nenhum
    canal chega a 30) é borda de desenho e não conta, **até um teto de ÁREA** (`FRACO_MAX_PX`,
    2.000 px): acima disso reprova, porque região inteira repintada numa cor quase igual é
    invisível pixel a pixel e enorme em área. Provado em `anterior-igual-prova.mjs` (fraco de
    400 px → IGUAL; o MESMO fraco em 6.400 px → DIFERE) e em `anterior-igual-ruido.test.ts`.

40. **Reprovação de pixel que não reproduz isolada é ruído do ambiente — e isso se PROVA
    repetindo, não se supõe.** Em 15/12 (fase 6) a etapa `social-pecas-antigas` reprovou com
    `anterior 1300 composer/story: 15 px diferentes` numa caixa de 2 px de largura por 191 de
    altura. Tinha passado na rodada anterior. Em vez de declarar ruído (conveniente) ou de ir
    caçar causa no código (caro), rodei o MESMO cenário isolado contra a MESMA base —
    `VERSAO=anterior LARGURAS=1300 SO_ESTADO=composer/story`, que os roteiros de peça já
    aceitam — e depois a esteira completa de novo: **0 px em 4 de 4**. O roteiro já tinha o
    filtro por cenário; usá-lo custou minutos e trocou uma suposição por número. Regra: antes
    de investigar código por causa de uma reprovação de pixel, repetir o cenário isolado ao
    menos 3 vezes; só vale como achado o que repete.

39. **Cirurgia em cadeia de `else if` se prova contando ramos, não lendo o diff.** Tirar 71
    diagnósticos do `backend/src/routes/api.ts` (3.156 linhas) podia levar junto o ramo do
    vizinho e ninguém veria. Contar `url.pathname === ` antes (426) e depois (353) prova
    que saíram exatamente os 73 previstos. O script também se recusou a agir duas vezes, e
    estava certo nas duas: um dos 71 arquivos exportava **três** funções (não uma) e havia
    um 74º despacho `adminDiag*` cujo código mora em arquivo que **não** estava na lista.
    Script de cirurgia tem de PARAR quando acha formato inesperado, nunca adivinhar.

38. **Apagar arquivo quebra catraca que lê arquivo.** A `original-intocado` fazia
    `readFileSync` em todo arquivo do diff: no primeiro arquivo apagado ela estourou com
    erro confuso, que parece defeito do código e não é. Toda catraca que lê conteúdo
    precisa decidir o que fazer com o caminho que não existe mais — aqui, "apagado e sem
    importador passa; apagado com importador reprova". Vale perguntar de toda catraca
    nova: "e se o arquivo sumir?" (parente do 33: conferência que lê NOME reprova no
    primeiro rename).


37. **"Sem uso" medido por grep não é prova; e a prova muda enquanto se apaga.** A fase 6
    começou com uma lista de 39 arquivos sem uso feita por um resolvedor de imports. Dois
    problemas apareceram só na execução: (a) o levantamento dava `client.server.ts` como
    vivo porque o ÚNICO import dele é o exemplo dentro do próprio comentário — um
    resolvedor tem de ignorar o arquivo importando a si mesmo; (b) apagar 35 arquivos
    tornou **8 outros** mortos por **cascata** (eram importados só pelos apagados), e
    apagar o `services/api.ts` matou o `src/types/index.ts`. Quem apaga por lista fixa
    apaga menos do que podia; quem apaga pelo que a catraca lista **a cada rodada** corre o
    risco de passar do que o dono autorizou. O certo é: a lista do dono manda, a cascata
    vira pendência registrada, e a catraca guarda o número para a fase seguinte. E nunca
    confiar no "VIVO/MORTO" medido ANTES de apagar — ele vale só para aquele instante.


36. **O escopo é do dono, e pergunta mal formulada não é autorização.** Nesta fase eu perguntei
    algo como "conserto?" sobre contraste do app ESCURO; o dono respondeu "Conserta" sem que a
    pergunta dissesse que aquilo significava **alterar o app original em 216 lugares**. Uma fase
    que promete "só adicionar" não pode mudar o que já existe, nem para melhor: o certo é dizer o
    que muda, onde e quantos lugares, ANTES do "sim", e deixar claro que é fora do pedido. Virou
    catraca: `scripts/original-intocado.test.ts` reprova qualquer mudança nova num arquivo do app
    original que não seja troca de nome de cor — a decisão volta ao dono em vez de passar batido.
    E o conserto que o claro precisa mora SÓ no claro (classe `*-so-claro`: no original não pinta).

35. **`pgrep` sem `-f` procura o NOME do processo, não a linha de comando.** `pgrep -c conferir-tv`
    dá zero para `bash scripts/conferir-tv.sh` (o nome do processo é `bash`). Eu concluí três vezes
    que a esteira tinha morrido e subi outra por cima — chegaram a rodar DUAS nas mesmas portas, o
    que a regra proíbe, e o resultado do trecho sobreposto teve de ser descartado. Usar
    `pgrep -af "<linha de comando>"`, e lembrar que o próprio vigia aparece no resultado (montar o
    padrão por concatenação para ele não se encontrar). Também: o `nohup ... &` dentro de uma
    chamada de shell é recolhido entre turnos; o que sobrevive é o segundo plano do ambiente.

34. **Renomear uma classe pode trocar a COR da tela sem trocar nenhum valor de cor.** Entre duas
    utilitárias do Tailwind para a mesma propriedade no mesmo elemento, quem ganha é a escrita por
    último na folha de estilo — não a última do `className`. O cartão do próprio post no Social
    carrega a borda do `card` E um `border-primary/30`; na base `.border-white/10` vinha depois de
    `.border-primary/30` e ganhava, e o rename para `.border-linha` mudou a regra de lugar (977
    contra 1041 no CSS compilado), então a roxa passou a ganhar. Valor nenhum de cor mudou; a
    ORDEM mudou. Por isso a tradução `tokens-de-cor` do HTML **não** prova equivalência sozinha: é
    a comparação de PIXEL que pega isto, e foi o que pegou. Duas consequências práticas: (a) não
    relaxar a comparação de pixel por causa de rename nenhum; (b) quando a cor sair "errada" depois
    de um rename, olhar a ordem das regras no CSS compilado (`curl <servidor>/assets/styles-*.css |
    tr '}' '\n' | grep -n '^\.border-'`) antes de procurar valor trocado. De brinde: um destaque
    que depende de ordem de folha é destaque que nunca apareceu — o do Social perdia desde sempre.

33. **Conferência que lê NOME (de variável, de classe) reprova no primeiro rename, com o app
    certo.** Duas das três reprovações da esteira da fase 5 eram assim: a catraca
    `exceção ganchos-r24` exigia a string `const r24 = tirarGanchosR24(depois.html)` no
    `anterior-igual.mjs` (a fase renomeou a variável, porque passaram a ser três exceções), e a
    sonda do fórum procurava a faixa do player pela classe `.bg-black` (que virou o token
    `bg-veu-100`). Nos dois casos a tela estava certa e a rodada gastou tempo achando isso à mão.
    **Conferência boa lê COMPORTAMENTO, não nome**: a catraca passou a contar que cada exceção
    aparece duas vezes no trecho que normaliza o par (um lado cada), seja qual for o nome das
    variáveis; a sonda passou a ler a cor PINTADA do elemento, não a classe. Ao escrever uma
    checagem nova, perguntar: "isto reprova se alguém renomear algo sem quebrar nada?" Se sim,
    está lendo nome. A esteira inteira da fase 5 reprovou em QUATRO etapas e **três eram disso**:
    além das duas acima, o `social-pecas-antigas` identifica cada controle por uma chave feita do
    nome das classes, então `bg-black/85` → `bg-veu-85` virou "outro elemento" e ele acusou 45
    toques perdidos com o pixel idêntico (0 px) na mesma linha do relatório — "pixel igual, toque
    perdido" é a assinatura desse falso alarme. Conserto: a chave passa pelo mesmo mapa da exceção
    `tokens-de-cor`, importado de `scripts/mapa-cores.mjs` (um mapa só para todos: roteiro e
    substituidor).

    Parente disso, e a conferir sempre que uma regra muda de propósito: **prova que descreve o
    comportamento ANTIGO**. O caso (f) do `anterior-igual-prova` exigia DIFERE "porque a exceção só
    vale no DEPOIS", o que a fase 4b mudou de propósito (vale nos dois lados), e o roteiro do
    `tema` exigia que a linha Aparência NÃO existisse para quem não é admin, que é exatamente o que
    a Task 9 abriu. Ao mudar uma regra, procurar no `scripts/` quem afirma a regra velha — a
    esteira acha, mas uma rodada inteira depois.

32. **Mutação tem de atacar o elemento que a tela mostra NAQUELE instante, não o que o código
    sugere.** A prova da faixa do player foi mutada primeiro no `EsqueletoLancamento.tsx` — e a
    sonda continuou passando. Aos 700 ms quem está na tela já é a página real
    (`CabecalhoLancamento.tsx`); o esqueleto já saiu. A segunda tentativa de mutação também passou,
    e aí por um motivo de fundo: a sonda aceitava "escuro" e no tema escuro o fundo da página já é
    quase preto (#0b0620), então passaria sem faixa nenhuma. **Mutação que não reprova é
    informação**: ou se mutou a peça errada, ou o critério está frouxo. Despejar a cadeia de
    ancestrais com a cor de cada um resolveu os dois em uma rodada.

31. **Nunca rodar `bun run build` com o laço de servidor de pé.** O `scripts/laco.sh` sobe
    `wrangler dev -c dist/.../wrangler.json`: o servidor serve o **dist**, e trocar o dist por baixo
    dele deixa o manifesto de assets fora de sincronia — o app não sobe e as primeiras cenas da
    rodada reprovam com `TimeoutError` em "abriu a tela", por motivo que não é o código (foi o que
    aconteceu na 6ª rodada do claro: as 14 cenas da sala reprovaram em bloco e as de baixo
    passaram, porque o wrangler se recompôs no meio). A ordem certa é sempre: **parar o laço →
    `bun run build` → subir o laço → esperar o `/tv` responder → rodar o roteiro.** E nunca rodar
    dois roteiros de navegador ao mesmo tempo contra a mesma porta.

30. **Falha de contraste "impossível" costuma ser OUTRO elemento com o mesmo texto.** «Vidro
    Quebrado» aparecia a 1,00:1 e a investigação foi atrás do `<h1>` do cabeçalho do lançamento
    (que mede 16,9:1 e ainda por cima está sobre foto). O culpado era um `<h3 class="text-white">`
    do `CommentModal` (peça da versão ANTIGA, que a folha do Beta ainda usa) em cima de
    `bg-fundo-neutro-900`, que no claro vale `#ffffff`. Antes de teorizar, listar **todos** os
    elementos cujo texto bate com o alvo e medir cada um com as mesmas ajudas de cor da auditoria
    (`comAjudasDeCor`), imprimindo `cor`, `fundo`, `cr`, `coberto` e `naoMedivel`.

29. **Prova que não morde é pior que prova nenhuma.** Três provas da auditoria de não-texto davam
    OK sem medir coisa alguma: duas ficavam **abaixo da dobra** (a sonda só mede o que está dentro
    da janela, e a página da prova passou de 700 px) e uma desenhava um **traço horizontal**, cuja
    caixa tem altura 0 e por isso não é medida. Elas davam a impressão de 11/11. **Toda prova nova
    tem de ser confirmada por mutação na mesma rodada** (quebrar a regra de propósito e ver a prova
    reprovar). Se a mutação não derruba a prova, a prova não existe.

28. **Quando a auditoria acusa, conserte a MEDIDA antes do markup.** Na Task 8 a reação automática
    foi mexer na tela para agradar a auditoria: embrulhar o item da folha num `<div>` (tirar o
    filete de cima do botão) e trocar o `fill` do selo. O `anterior-igual` reclamou na hora — o
    HTML da versão anterior passou a diferir — e estava certo: o erro era da sonda (svg aninhado
    medido sozinho, borda de um lado só contada como contorno, `tabindex="-1"` contado como
    controle). **Diferença de HTML na versão anterior é sinal de que a mudança não devia existir**,
    não um obstáculo a contornar com exceção nova.

27. **Dizer ao construtor o que NÃO é falha vale mais que a lista do que é.** A sonda não enxerga
    foto que é `<img>`: texto branco sobre capa aparece como `1,00:1` e **não é bug**. Os três lotes
    receberam isso por escrito e, dos 127 textos da lista, a maioria era exatamente esse caso —
    ficou branco, com token de sobre-mídia. Sem o aviso, o conserto "óbvio" (escurecer) quebraria
    a tela. **Lista de falhas de auditoria nunca vai sozinha para um construtor: vai com o critério
    de distinguir falso positivo.**

26. **Peça reaproveitada traz dependência silenciosa junto.** Montar a `TelaPost` numa tela
    nova compilou, passou no tsc e passou em 255 checagens de roteiro — e mesmo assim o botão
    de tela cheia não fazia nada, porque o contexto que a tela entregava tinha os dois
    `abrir*` vazios. Nenhum erro em lugar nenhum. **Ao reaproveitar um componente, listar o que
    ele chama do contexto/props de função e provar cada um no roteiro**, não só o que a tela
    nova desenha. Virou a regra 6b de `docs/beta-fundacoes.md`.

22. **`IN (...)` cega o índice do D1; `UNION ALL` por valor usa.** No Explorar (13/12),
    `lower(tipo) IN ('instagram','tiktok')` lia **682 linhas** onde `lower(tipo) = lower(?)` lia 36 —
    o índice `(lower(tipo), data_ms DESC, linha ASC)` não serve uma lista. Um ramo por valor, cada um
    com o seu `ORDER BY`/`LIMIT`, juntos por `UNION ALL`, resolve. Virou **catraca** em
    `scripts/social-explorar-d1.test.ts` (o SQL não pode conter `IN (`). Sempre que uma consulta nova
    filtrar por um valor que tem índice, conferir o `EXPLAIN QUERY PLAN` antes de dar por pronto.

23. **Um bloco de roteiro que passa de primeira não provou nada: quebre o código de propósito.**
    Na Task 6 do Explorar, quatro dos cinco blocos novos passaram na primeira rodada. Só se soube que
    eles de fato pegam o erro depois de construir um `dist` estragado de propósito (pondo `<video>` nos
    tiles, `fallback={null}` no `SmartImg`, tirando a regra do bloco incompleto) e ver cada um reprovar.
    **Toda trava nova passa por isso antes de contar como trava** — vale também para catraca de SQL
    (a primeira tentativa de provar a do `UNION ALL` substituiu a palavra dentro de um *comentário* e
    deu falso "tudo bem").

24. **Número citado tem de vir de medição, não de estimativa do protótipo.** O custo do Explorar foi
    anotado como 74 linhas a partir do protótipo; medido contra o SQL que o código gera, deu **75**
    (a subconsulta de reposts lê uma a mais). Antes de escrever um número em doc, spec ou comentário,
    rodar a medição contra o código de verdade.

25. **Tirar um elemento da tela quebra os roteiros que o procuram — isso entra no plano.** O plano do
    Explorar não previu que `social-4.mjs`, `social-4b.mjs` e `tv-beta-auditoria.mjs` procuravam
    `[data-filtro-redes]`; eles reprovariam em massa. Ao planejar a remoção de qualquer elemento,
    rodar `grep -rn "<seletor>" scripts/` e pôr o conserto numa task. Critério do conserto: o que
    provava a **função removida** sai; o que provava **posição ou comportamento daquele lugar** é
    reapontado para o que ficou no lugar.

20. **"Está lento / está caindo" começa na aba Network ou no log, NUNCA no código.** Em 11/12 gastei
    meia sessão deduzindo causas de lentidão lendo controllers; a resposta veio num print do DevTools
    do dono: `503` em `/api/empire-play/forum/musicas/...`. Com o código do erro, a causa saiu em
    minutos. Pedir o print (ou o log) é a PRIMEIRA ação, antes de abrir qualquer arquivo. Os Logs do
    Worker ficaram ligados no `wrangler.jsonc` (`observability`) justamente pra isso.

21. **Ligar uma aba no "D1 primeiro" troca ESPERA por CPU — e CPU tem teto.** Ler do Google é esperar
    (não consome o orçamento de CPU do Worker); ler da planilha virtual é um `JSON.parse` POR LINHA
    dentro do Worker. Toda vez que uma aba entrar no porteiro, varrer quem lê essa aba INTEIRA e
    cortar antes de ligar: no dia da virada, a Atividade recente puxava 4 abas inteiras (~2.500
    linhas, ~1,9 MB) a cada 60 s por tela aberta. Medido em bancada: só o parse dá ~7,6 ms, contra
    teto de 10 ms. Receita pronta: últimas N linhas + título por id (spec 2026-11-26).

22. **Id de tópico circula COM o prefixo do tipo (`musicas_`, `albuns_`, `videos_`).** Quem busca por
    `id_topico` tem que aceitar as duas formas (`candidatosDoTopico`, em `services/topicoIds.ts`),
    senão cai no caminho normal — que, com as abas no D1, morre de CPU. Causa do 503 de 11/12.

23. **Cada aba nova no porteiro custava uma ida ao D1 em série (~150 ms).** `estadoAbaSemCache` passou
    a ler `catalogo_estado_aba` inteira e encher o cache de todas as abas. Ao acrescentar um ALTER,
    conferir que o caminho comum continua sendo UM batch: `porteiro-d1.test.ts` conta as idas e falha
    se crescerem.

19. **Tela do Beta que mostra menos que a tela antiga: comparar a ROTA, não a tela.** O álbum
    abria sem faixas e assinado pelo jogador no Beta porque a tela antiga usava o item da
    LISTAGEM (a única que cruzava a aba Musicas) e a do Beta usa só a rota do TÓPICO. Sempre que
    uma tela nova trocar de fonte de dados, conferir campo a campo o que cada rota devolve antes
    de culpar a tela. Virou etapa do `conferir-tv.sh`
    (`scripts/forum-topico-album.test.ts`, backend em processo com o Google e o D1 falsos).
20. **"D1 primeiro" sem reconciliação é meio caminho.** `musicas` era lida do D1 e só escrita
    quando a gravação passava pelo app: mudança feita direto na planilha nunca chegava ao
    jogador, e troca de Código único deixava linha órfã (a chave vem do código). Toda aba lida
    do D1 precisa da rodada planilha → D1 no cron, como álbuns e vídeos já tinham
    (`musicasReconciliacaoD1.ts`). Reconciliação que apaga precisa de teto: leitura parcial do
    Google não pode esvaziar o espelho.
22. **Peça nova tem de ser conferida CONTRA o que já estava na tela, não sozinha.** Três
    defeitos do mesmo molde no mesmo dia: a reconciliação de músicas regravava o catálogo
    inteiro a cada 10 min (estourou 95% do limite diário de escrita do D1 — 123 mil linhas em
    4 h); a página de lançamento ganhou `z-140` com fundo opaco e passou a cobrir o player
    inteiro do Beta (`z-55`), deixando o tópico sem pause; e o botão novo escrevia "Pausar"
    com o ícone de play. Cada peça estava certa sozinha. Virou catraca:
    `scripts/player-nao-pode-ser-coberto.test.ts` (tela cheia nova tem de avisar o player) e
    `scripts/navegador/player-tela-cheia.mjs` (mede com `elementFromPoint` o que dá pra TOCAR,
    não o que existe no DOM).
23. **Checagem automática mira onde o custo cai, não onde é fácil medir.** O commit que
    estourou o D1 trazia "medir-custo-servidor --conferir: nenhuma das 58 rotas ficou mais
    cara" — e estava certo: o script mede ROTAS, e o gasto foi parar num job do CRON. Catraca
    nova (`alertaDeGravacoes`) acende no LOGS quando uma rodada automática grava mais de 10%
    da planilha, com o custo em linhas do D1. Antes disso, o estouro só apareceu num e-mail
    da Cloudflare, horas depois.
24. **Upsert é idempotente no RESULTADO, nunca no PREÇO.** No D1 toda gravação conta, mesmo
    reescrevendo valor igual, e cada linha custa 1 + um por índice (`musicas` tem 4 → 5x).
    Reconciliação planilha → D1 COMPARA antes de gravar, como a de álbuns (`espelhoAbasD1`)
    já fazia; rodada sem mudança grava ZERO. Quem compara tem de usar os MESMOS valores que
    gravaria (`valoresMusicaUpsert`), senão as duas cópias da conversão divergem em silêncio.
25. **Número que eu cito tem de vir de medição, não de leitura.** Relatei "mini player z-100"
    lendo o player ANTIGO; no Beta é `z-55`. A conclusão não mudou, o número estava errado.
    Antes de citar valor de camada, altura ou tempo, ler a peça que a versão em questão usa.
26. **`bun test` falhando em 6 arquivos era `node_modules` faltando, não bug.** Rodar
    `bun install` antes de chamar qualquer falha de "pré-existente" — e antes de confiar no
    `tsc`, que sem dependências para no primeiro erro de tipo e esconde o resto.

21. **Conferir no ar é um passo do trabalho, não um detalhe.** Depois de corrigir e publicar,
    o dono abriu o app e viu a tela igual — o deploy só dispara em push para `main`, e o
    trabalho estava no branch. Dizer sempre, junto com a correção, se ela está publicada ou não.
- 1d: `scripts/conferir-tv.sh` (uma linha por etapa) cortou a leitura de logs; a sonda de auditoria da Task 16
  (toque/contraste/corte) virou o roteiro fixo `scripts/navegador/tv-beta-auditoria.mjs` (1d.2, etapa do conferir):
  mede toque EFETIVO (elementFromPoint, conta a área invisível), contraste AA, rolagem lateral e "…" em 320/390/1300
  e deitado; as pendências aceitas são exceções NOMEADAS no próprio roteiro (acrescentar exceção = decisão do dono).
- 1d: reviews pegaram de verdade: regra de "no ar" duplicada, voltar de camadas, lote do cron, leitura que engole
  erro → em plano novo, citar essas armadilhas no Global Constraints desde o início.
- 1d.2: a revisão final achou falhas ANTIGAS que anulavam a fase (o heartbeat emitia token de sessão sem prova de
  quem pedia; o insert do aviso usava coluna errada e passava porque o teste e o simulador aceitavam o corpo errado)
  → em plano com segurança, incluir a checagem "quem pode obter a credencial?" e usar simuladores que recusam colunas
  inexistentes (400), nunca que aceitam qualquer corpo.
- 1d.2: para CADA rota só-admin nova, um roteiro "jogador comum faz a ação" (teria pegado o aviso do Red Carpet
  quebrado para quem não é admin).
- 1d.2: o `conferir-tv.sh` agora reprova roteiro ausente da lista (antes pulava e dava TUDO OK) e reprova insert
  direto em `tv_chat_messages` fora de `chatTvInsert.ts`.
- 1d.2: mudar `EXCECOES` da auditoria (`tv-beta-auditoria.mjs`) exige OK do dono; o construtor não acrescenta
  exceção sozinho (a `dica-menu-320` entrou assim e ficou pendente da decisão do dono).
- 1d.2: sempre rodar o `conferir-tv.sh` COMPLETO (com navegador) depois do ÚLTIMO commit, com o `:8799`
  reconstruído; rodada parcial (`PULAR=navegador`) não fecha fase.
- Limite de uso derruba agentes no meio: pedir commits pequenos por passo verificado reduz retrabalho.
- 2+3 (Task 19, editor de lançamento): **trocar a tela, mantendo a rota, se prova comparando o corpo.** O roteiro
  `editor-2-3.mjs` faz as MESMAS ações no `EditModal` de hoje (`/empire-play/gestao?acao=editar` na versão anterior) e no editor
  novo, com o mesmo relógio e os mesmos dados, e compara o TEXTO dos pedidos de gravação, na ordem (pegou de verdade: a faixa errada
  do álbum no roteiro, não no app). `PERTURBAR=titulo` muda um campo só no editor novo e o roteiro tem de reprovar. A regra da
  EDIÇÃO CHARTS (só A:Q, nunca apagar linha) é conferida no controlador de verdade com planilhas falsas
  (`scripts/editor-edicao-charts.test.ts`; trocar `B` por `BD` no controlador o reprova). Dados do roteiro ficam em
  `dados-editor-2-3.mjs`, reaproveitados pela auditoria.
- 2+3 (Entrega 1): **o limite de 5 h derrubou construtores duas vezes** no meio de uma task; **commits pequenos a cada passo
  verificado salvaram o trabalho** (o que estava commitado voltou intacto; só se refez o que faltava). Manter a regra de commit
  por passo e relatório curto por grupo de tasks.
- 2+3: o que a revisão final (modelo caro) achou **à mão**, e o que virou ou deve virar checagem automática:
  - **Link `?id=` com o estado do Beta atrasado, na versão anterior** (tela em branco até 3 s; I1). Virou: `anterior-igual` com
    `ATRASO_ESTADO_MS` visitando `/empire-play/forum?tab=musicas&id=abc`, mais `anterior-igual-prova.mjs`. Regra: toda rota que
    espera o servidor do Beta precisa de rota com deep link no `anterior-igual`, com o estado lento e o aparelho já com estado guardado.
  - **Teto de "abrir 3 tópicos"** (I2: cada tópico refazia 3 pedidos e um lia `Comentarios_MV` inteira). Virou: cenário "lista →
    abrir 3 tópicos → voltar" no `tetos-2-3` (tetos 16 e 19). Regra: medir não só "abrir a tela", mas o uso repetido (abrir, voltar,
    abrir outro).
  - **Roteiro de "voltar preservando filtros"** (I3: voltar do tópico apagava busca, categoria, filtros e rolagem). Virou: bloco
    `volta` do `forum-2-3.mjs`. Regra: toda lista com estado (busca, filtro, rolagem) ganha o passo "mexer → abrir item → voltar →
    o estado continua".
  - **Recaptura só ≤ 50 px** (Minor 1: o `anterior-igual` aceitava como "ruído de pintura" uma diferença real de 50 % das cargas).
    Virou: recaptura só de 1 a 50 px com HTML igual, e `anterior-igual-prova.mjs` no conferir (igual passa, CSS diferente reprova,
    diferença grande intermitente reprova). Regra: toda tolerância de um comparador precisa de uma prova de que ainda reprova o que deve.
  - **Roteiros devem procurar o elemento visível**: com o tópico aberto a lista do Beta fica `hidden` atrás dele e `h1`/texto
    "primeiro" era o do elemento escondido (reprovou 2 etapas). Virou: `forum-link-notificacao` e `inventario-2-3` filtram visíveis.
    Regra: seletor de roteiro sempre com filtro de visibilidade quando a tela mantém camadas montadas.
  - **Classe de cor sem token** (`bg-fundo` deixou a folha das listas da Biblioteca transparente; só a captura protótipo | app
    mostrou). **Deve virar checagem automática**: teste estático que ache `bg-*`/`text-*`/`border-*` custom sem `--color-*` em
    `src/styles.css` e sem classe do Tailwind. Enquanto não existir, toda tela com folha ou camada nova entra em captura.
  - **Capturas ajudam a achar defeito, não só a mostrar**: o fim da fase (Step 4) achou um defeito real; conferir cada imagem com
    o olho antes de dar por pronta.
  - **`casca-movimento` oscila por amostragem de quadros** (cada rodada falha uma animação diferente sem nenhum CSS de animação
    mudado: ⋯ 0,369 s, troca de tela). Virou: refaz a medição até 3 vezes só quando a duração passa por pouco (até 0,45 s), sem
    relaxar o limite de 0,3 s. Regra: oscilação conhecida vira repetição limitada no próprio roteiro, nunca "rodar de novo até passar" à mão.
- 2+3 (depois do main, 07/12) — **o dono achou no computador**: página do lançamento e editor em `fixed inset-0` cobriam a barra
  lateral e esticavam o conteúdo (a auditoria em 1300 só media alvos de 44 px, não o desenho). Virou: `scripts/navegador/layout-largo.mjs`
  (lateral visível, conteúdo `[data-conteudo-beta]` ≤ 1104 px centralizado, título dentro dele, texto ≥ 12 px da borda, tela acima da
  barra do player) em 720/768/1300/1893 nos roteiros do lançamento, editor e Meus lançamentos, e `celular-tela-cheia.mjs` (no celular a
  tela fixa cobre tudo, com e sem mini player) no conferir. **Toda tela nova do Beta passa no layout-largo** (regra em beta-fundacoes,
  "Layout largo"). Pendente Minor: borda direita e mini player do tablet não são checados.
- 2+3 (Entrega 2) — o que a revisão final achou à mão e o que virou ou deve virar checagem:
  - **(a) Roteiro que só olha a barra de endereço não vê entrada de histórico órfã** (I1 e I2: depois de fechar, "mais um voltar" não ia
    para a tela anterior). Virou: `lancamento-2-3.mjs` faz o voltar seguinte depois de cada fechamento (seta ‹ Fórum de página aberta por link,
    X, EditModal, encarte) e a recorte da miniatura (Task 19) idem. Regra: **todo caminho de fechar prova "um voltar a mais cai na tela anterior"**.
  - **(b) `replace: true` com camada aberta voltou a aparecer** (já estava em "Limites conhecidos"; o construtor reintroduziu no `ForumBeta`).
    **Pendente (item da próxima fase):** checagem automática; um grep simples dá falso alarme (7 usos legítimos de `replace` em `src`), então
    precisa de roteiro: "abrir camada → ação que navega → um voltar" nas rotas com `replace`, ou regra no `checar-custo-beta.sh` com lista de usos
    permitidos comentados. Até lá, quem revisa procura `replace` em diff de tela com camada.
  - **(c) Roteiros rodam contra o `dist`**: rebuild (`bun run build`) e reiniciar o `wrangler dev` antes de rodar; a "prova de falha" da I1/I2 usou o
    `dist` antigo (anterior à correção) como equivalente a reverter o código. Rodar roteiro sem rebuild testa o código velho.
  - **(d) O `conferir-tv.sh` completo leva ~65 min** (com o `:8799` instável) e passa do limite da ferramenta: rodar solto
    (`setsid nohup scripts/conferir-tv.sh > log 2>&1 &`) e ler só o resumo. Etapa que cair por servidor derrubado: refazer só ela.
  - **(e) Servidores base da versão anterior**: `git worktree add <pasta> 62f07f2` (último commit do main antes da fase 2+3; `c805f06` não existe
    neste repositório) e `655e862` para a sala fixa; `node_modules` por link simbólico; `bun run build` em cada pasta;
    `bunx wrangler dev -c dist/tanstack_start_app/wrangler.json --local --port 8798` (e `8797`) num laço de reinício (`laco.sh <pasta> <porta>`).
    Remover no fim com `git worktree remove`. Sem isso o `anterior-igual` não roda de verdade.
  - **(f) O limite de uso parou os construtores de novo** (Tasks 17, 18 e 19); **commits pequenos a cada passo verificado salvaram o trabalho**.
  - **Componente antigo reaproveitado herda as falhas da auditoria**: `CommentModal`, `EncarteViewer`, `ExtraMaterialEditor` e `GestaoPreSave`
    puxaram a auditoria para vermelho e travaram o "TUDO OK". Regra para o próximo plano: **listar no Global Constraints, desde o início, qual peça antiga
    será reaproveitada e já perguntar ao dono se pode corrigi-la na mesma fase** (aqui ele escolheu corrigir no fim).
  - **Captura lado a lado com a versão anterior** (`lado-a-lado-2-3.mjs`): para telas que já existiam, mostrar versão anterior | Beta é mais útil que
    protótipo | app; a captura também achou que a letra de teste diferia entre as versões (dados falsos).
  - Segurança pré-existente apareceu de novo ao mexer em tela que chama rota velha (`PUT /api/editar`, `GET /api/editar?artist=`,
    `/api/presave/minhas-campanhas`). Regra: **mexeu numa tela que chama rota antiga → perguntar "quem pode chamar isto?"** (como na 1d.2).
- 06/12 (pedidos depois da Entrega 1): **parâmetro de URL que abre uma folha precisa sair da URL ao abrir** (`?lista=salvos`
  reabria a folha ao voltar à aba e travava os cliques; só o `casca-beta` "lateral" pegou). **Quadro com enfeite que passa da borda
  usa `overflow-clip`, não `overflow-hidden`** (hidden ainda deixa o conteúdo rolar de lado). Virou: `forum-sem-avaliacao.mjs`
  confere que nada fica rolado de lado. **Quando um padrão de ordem muda, os roteiros que fixavam a ordem antiga quebram**
  (`forum-2-3`): fixar a ordem numa constante única com o motivo.

## Processo de cada fase (skills superpowers)

1. Ler a parte do spec da fase em
   `docs/superpowers/specs/2026-11-25-reorganizacao-do-app-design.md`
   (tabela 8 lista as fases) e as telas do protótipo correspondentes.
2. Dúvidas de produto → `superpowers:brainstorming` (perguntas ao dono, uma de
   cada vez, com recomendação).
3. `superpowers:writing-plans` → plano em `docs/superpowers/plans/AAAA-MM-DD-fase-X.md`
   com tarefas pequenas, "Global Constraints", perguntas P1… com recomendação.
   Mostrar ao dono e esperar o "pode ir".
4. `superpowers:subagent-driven-development`: um implementador por tarefa,
   revisão (spec + qualidade) por tarefa, laço de correção, revisão final da
   branch inteira, uma onda de correções, re-revisão. O espaço de trabalho fica
   em `.superpowers/sdd/<plano>/` (ignorado pelo git; apagar no fim).
5. Última tarefa de toda fase: roteiro final, auditoria `ux-ui-audit` (320/390/1300),
   capturas finais com legenda, manual (`docs/beta-fundacoes.md`, seção da fase),
   cobertura (`docs/superpowers/specs/2026-11-25-cobertura-funcionalidades.md`)
   e tabela 8 do spec.
6. `superpowers:finishing-a-development-branch`: testes → mostrar ao dono a lista
   de decisões tomadas por ele ("Rulings") → perguntar se junta ao main → merge,
   push e acompanhar o deploy (workflow "Deploy Empire Hub").

Como subir app e base para comparar: `docs/beta-fundacoes.md`, "Conferência
(como subir a base)". Base da próxima fase = o merge da 1d no main (depois do OK do dono; a 1c foi `c805f06`).
O `wrangler dev` local cai às vezes: rodar com laço de reinício.

## Onde estamos

| Fase | Estado |
|---|---|
| 0a, 0b, 0, 1a | feitas |
| 1b — casca nova do Beta | ✅ no main (628dd07) |
| 1c — Para você, Premiações, boas-vindas, Como usar, player, Ponto, Awards | ✅ no main (c805f06), no ar |
| **1d — Sala da Empire TV no Beta** | ✅ **no main (04/12, com o OK do dono)** (manual `docs/empire-tv-sala-manual.md` seção 7; `docs/beta-fundacoes.md` "Fase 1d"; roteiro `scripts/navegador/casca-1d.mjs`). **Task 17 (player do app com som confiável, G10) pendente de evidência ao vivo:** o dono abre `/tv-teste-hls` numa transmissão e manda o diagnóstico; depois escolhe o caminho |
| **1d.2 — Ajustes da sala (chips 44 px, 768 em pé, Nota, chat pelo servidor, token do heartbeat)** | ✅ **no main (05/12, com o OK do dono)**; falta o dono publicar, testar a mensagem pela prévia e rodar o SQL (plano `docs/superpowers/plans/2026-12-04-fase-1d2-ajustes.md`; relatórios em `.superpowers/sdd/2026-12-04-fase-1d2-ajustes/`; conferir TUDO OK). Passos do dono e pendências em "Fechamento da 1d.2" abaixo |
| **2 + 3 — Charts; Catálogo e Fórum** | ✅ **no main (07/12, com o OK do dono, merge 659badc)**, junto com o play dos charts na versão oficial (d8052e9, 1493d9f). Entrega 1 já está no main (06/12). Entrega 2: página do lançamento (álbum, música, vídeo), ⋯, letra e encarte, `/meus-lancamentos` com Pre-save, editor de lançamento, 🚀 do Fórum. Branch `claude/brave-hopper-ltcfs6`; plano `docs/superpowers/plans/2026-12-05-fase-2-3-charts-catalogo-forum.md`; manual `docs/beta-fundacoes.md` "Fase 2 + 3 — Entrega 2"; capturas versão anterior | Beta em `docs/superpowers/capturas/fase-2-3-entrega-2/`. Correções aprovadas feitas; `conferir-tv.sh` completo passou (7 etapas derrubadas pela queda do workerd local repassaram isoladas). **Fica de fora:** segurança em `claude/seguranca-editar-1796647443` (falta revisar a 21b e o dono decidir o efeito no Material extra), pontos do encarte 44 px (dono pode pedir exceção) |
| **4 — Social** | ✅ **no main (12/12, com o OK do dono, merge `93586ce`, no ar em `4a81312`)**. Três entregas: E1 dados (D1 + migração + backup por fila), E2 Feed e perfis do Beta, E3 Imprensa. Conferência da árvore JUNTADA ao main: **84 etapas, TUDO OK**. O merge com as 39 entregas do Fórum revelou **um defeito que só existia junto** (`estadoAbaSemCache` devolvia "off" para as chaves do Social, o que impediria LIGAR o Social para sempre) — consertado em `95a1dce`. Decisões tomadas sem perguntar: `docs/superpowers/fase-4-decisoes.md`. ⚠️ **A leitura do Social no D1 nasce DESLIGADA: enquanto o dono não migrar e ligar, tudo continua vindo da planilha** — a virada agora tem **painel na Gestão → Empire TV** (`PainelSocialD1`, 12/12), com os três passos na ordem e o motivo de cada bloqueio na tela; o console não é mais necessário |
| **4b — Social único (redesenho do Social)** | ✅ **no main (13/12, com o OK do dono, merge `55660ff`)**. Troca o desenho do Social do Beta pelo da fusão aprovada em 10/12 (protótipo `docs/superpowers/prototipos/2026-12-10-social-unico.html`): cartão de duas densidades, trilho de ações em vidro, pílula de identidade grudada, grade alta, perfil único, folha de comentários, "Quem curtiu de verdade", tela do post, escolha do enquadramento da foto e, a pedido do dono no meio da fase, os Vídeos no computador no estilo da página do TikTok. Só no Beta; a versão anterior não muda um pixel; não mexe no backend do Social. Estado, conferência e pendências na seção "Estado da fase 4b" abaixo; plano em `docs/superpowers/plans/2026-12-12-fase-4b-social-unico.md`; peças e regras em `docs/beta-fundacoes.md`, "Fase 4b" |
| **D — Desempenho e fluidez do app inteiro** | ✅ **no main (09/12, com o OK do dono, fast-forward até `8b817f0`)**. Três entregas: D-I medição e inventário, D-II cache no KV e D1, D-III percepção de velocidade (`EsqueletoTela`). Conferência que autorizou: `conferir-tv.sh` em TUDO OK, 58 etapas, `anterior-igual` 0 diferença em 68 combinações contra o merge-base `0e56c0a7`. **A revisão final de branch inteira ficou guardada para o fim** (decisão do dono, 09/12): entra na "Revisão geral do app inteiro" em "Depois de tudo no main". Histórico: Plano em `docs/superpowers/plans/2026-12-08-fase-d-desempenho.md`, **plano aprovado pelo dono em 08/12 ("confirmado"), com as cinco respostas P1–P5 nos padrões recomendados**; começar pela Task 1 (medidor de custo por pedido e inventário das leituras). Três achados já levantados: sino lê a aba de notificações inteira sem cache em toda tela, tópico do Fórum lê 4 abas inteiras, Social lê `SOCIAL_POSTS` inteira a cada curtida (esse é da fase 4) |
| **5 — Modo claro** | ✅ **no main (14/12, com o OK do dono, avanço direto até `5789cfa3`)**. Só ADICIONA um tema claro: o app de sempre vira o **ORIGINAL** e não muda um pixel. Esteira completa em TUDO OK; a única reprovação é a passada de contraste do ESCURO, que é pré-existente e o dono mandou não mexer (seção "Pendência (13/12)"). Fechamento, números e a regra de escopo na seção "Fechamento da fase 5" abaixo |
| **6 — Limpeza** | ✅ **no main (15/12, com o OK do dono, avanço direto até `711fd2dd`)**. Caminho **B** (escolha do dono): a versão anterior **continua no ar**, então saiu só código morto — 110 arquivos apagados e 2 editados — **9.284 linhas removidas e 0 acrescentadas**, medido com `git diff --numstat`. Plano `docs/superpowers/plans/2026-12-14-fase-6-limpeza.md`; o que sai no dia em que a versão anterior for aposentada está escrito em `docs/superpowers/projetos/aposentar-versao-anterior.md`. Detalhe na seção "Fase 6" abaixo. **O merge trouxe junto a varredura do Modo claro** (16 commits que entraram no main enquanto a fase corria): dois conflitos, os dois resolvidos mantendo OS DOIS LADOS (a etapa "arquivo morto" junto das etapas "rota sem cena" e "branco cru sobre superfície" no `conferir-tv.sh`; a guarda `existsSync` junto do nome de arquivo entre aspas no `original-intocado.test.ts`). ⚠️ **Depois do merge, a etapa `tv-beta-auditoria` reprova com 1608/1768 (160 falhas), não com 1119/1128 (9)** — e isso NÃO é regressão: a varredura cadastrou 20 telas novas na auditoria, então ela passou a medir 1768 checagens em vez de 1128, e as telas recém-cadastradas já vinham com falha. 1608/1768 é exatamente o número que a própria varredura mediu e registrou na seção "Verificação final da varredura (14/12)" (coluna ESCURO): 62 de contraste, 89 de alvo de toque e 9 de texto cortado, todas pré-existentes no app escuro. Quem rodar a esteira daqui em diante compara com **1608/1768**, não com 1119/1128. ⚠️ **Segunda reprovação herdada do main: a etapa "contraste de não-texto (prova da sonda)" dá 19/21.** A varredura ensinou a `sonda-cor.mjs` a MEDIR degradê (cegueira 2) e não atualizou as duas provas de `scripts/navegador/contraste-nao-texto.mjs` que ainda exigem o comportamento antigo ("degradê vai para não sei medir"). Provado: a fase 6 não tocou em nenhum dos dois arquivos (`git diff --numstat 3cb6b1cf 35ba362b --` nos dois: vazio) e a etapa rodada no main puro (`1a830e73`, numa worktree, sem uma linha da fase 6) dá **as MESMAS duas falhas e o mesmo 19/21**. Conserto (não feito: fora do escopo da fase 6, decisão do dono): atualizar a expectativa das duas provas para o comportamento novo |
| **7 — Unslop + liquid glass** | ✅ **no main (15/12, com o OK do dono: "pode juntar e empurrar")**. **Vidro:** deslize para publicar em "Publicar faixa" e barra de envio com porcentagem real nos três envios de arquivo (editor de lançamento e os dois do Social); trilho do Social e sala da TV descartados pelo dono. **Unslop:** detector automático em `scripts/unslop-detector.ts` (5 regras, 33 testes, catracas em `scripts/navegador/unslop-erro-vira-vazio.json`) e os 3 Críticos de 01/12 consertados — a falha de leitura parou de aparecer como "você não tem nada" em Biblioteca, MeusArtistas e NotificationBell, com roteiro `unslop-erro-visivel.mjs` na esteira. `anterior-igual` 0 diferenças em 24 combinações. **Decidido pelo dono em 15/12 (caminho 1):** os 108 campos sem rótulo e 51 botões só-ícone sem nome ficam para quando o Beta for o oficial — estão escritos em `docs/superpowers/projetos/aposentar-versao-anterior.md`, seção 5, com a lista por arquivo em `scripts/navegador/unslop-erro-vira-vazio.json`. São quase todos do app original e `aria-label` muda o HTML que o `anterior-igual` compara; o Beta está em 0 e 0, e as catracas impedem que cresça. ⚠️ **Ressalva escrita em 15/12:** esse "0 e 0" vale para os arquivos com `beta` no NOME, não para o que o jogador vê no Beta — 45% dos achados estão em telas antigas que o Beta alcança (ver fase 8). O que foi para `aposentar-versao-anterior.md` é só a parte que a versão anterior mostra |
| **8 — As telas que o Beta ainda mostra antigas** | **entrega 1 ✅ no main (16/12, com o OK do dono, avanço direto até `328ab410`).** O main tinha avançado 30 commits (caçada da camada presa e integridade de álbum) enquanto a entrega era construída: juntei o main ao ramo primeiro, com UM conflito (os dois lados escreveram aprendizados 46–49 — ficaram os dois, os meus renumerados para 50–53), e rodei o roteiro de novo sobre a árvore JUNTADA, porque o main mexeu em `src/lib/historicoOverlay.ts`, que é por onde passam TODAS as folhas da tela nova: **178/178, zero falhas**. ⚠️ A catraca `original-intocado` dá 2 falhas herdadas do main (`src/cronJobs.ts` e `src/server.ts`, dos commits de integridade de álbum, sem motivo escrito) — não vêm desta entrega e só quem fez a mudança sabe redigir o motivo. Pedido do dono em 15/12 ("faz o projeto e coloca no roadmap, vamos pra cima"); começou em 16/12 ("bora começar"). **Entrega 1 = "Nova música"**: no Beta, `/empire-play/gestao?tab=musica` abre `src/components/Gestao/beta/TelaNovaMusica.tsx`; vídeo, álbum, o painel de entrada e todo `?acao=` continuam na Gestão de hoje, de propósito (ela guarda os modais dos atalhos do Criar). 9 tarefas, roteiro `scripts/navegador/gestao-nova-musica.mjs` com **178 verificações nos dois temas**, 19 testes puros em `src/lib/gestao/novaMusica.test.ts`, 3 cenas novas nas auditorias, etapa na esteira. `Gestao.tsx` **0 linhas de diff** contra o main. Fechamento e o que a entrega revelou: seção "Fase 8, entrega 1" abaixo. **Entrega 2 = "Novo vídeo" ✅ no main (17/12, com o OK do dono: "Manda, empurra").** No Beta, `/empire-play/gestao?tab=video` abre `src/components/Gestao/beta/TelaNovoVideo.tsx` (+ `useNovoVideo.ts`, `src/lib/gestao/novoVideo.ts`); `Gestao.tsx` 0 linhas de diff. Roteiro `scripts/navegador/gestao-novo-video.mjs` com **398 verificações nos dois temas** (POST conferido campo a campo nos dois endpoints), 4 cenas novas nas auditorias (tela, folha de músicas, recorte 16:9, duplo aviso) e etapa `"novo vídeo no Beta (fase 8)"` na esteira. Pendências e números: `docs/superpowers/projetos/telas-antigas-no-beta.md`, "Entrega 2, fechada em 17/12". Aprendizados 55–57. **Entrega 3 = "Novo álbum", dividida em 3a e 3b por decisão do dono.** **3a = "Registrar álbum" (com retroativo e material antigo) ✅ no main (18/12, com o OK do dono: "Junte", merge `74b92f93`)**: `src/components/Gestao/beta/TelaNovoAlbum.tsx` + `useNovoAlbum.ts` + `src/lib/gestao/novoAlbum.ts`, roteiro `gestao-novo-album.mjs` com **400 verificações nos dois temas**, 3 cenas novas. O merge trouxe o main do dia (ícones do "Pra fazer hoje") e com ele a catraca `original-intocado` vermelha, consertada em `fff57760` com o "Sim" do dono. **3b = "Substituir nos Charts" ✅ no main (18/12, com o OK do dono: "sim", merge `8454b1b1`)**: `SubstituirAlbum.tsx` + `useSubstituirAlbum.ts` + `src/lib/gestao/substituirAlbum.ts` (24 testes), os dois modos na mesma tela (decisão do dono), `RegistrarAlbum.tsx` extraído para o hook do modo desligado parar de rodar, 3 cenas novas. A revisão final achou cinco coisas: duas consertadas no mesmo dia (as 160 verificações não existiam no repositório — viraram `scripts/navegador/gestao-substituir-album.mjs`, 184/184, com etapa na esteira, e a do roteiro da 3a que faltava junto; e trocar de modo apagava o que já tinha sido digitado, regressão contra a tela de hoje, consertada mantendo os dois modos montados com `jaAtivou` trancando a leitura de quem está fora da tela) e três escritas como pendência. Números, divergências e pendências: `telas-antigas-no-beta.md`, "Entrega 3b construída em 18/12". Aprendizados 63–65. Ele abriu `/empire-play/gestao?tab=musica` pelo botão **Criar** do Beta e achou a tela de sempre: casca nova por fora, tela antiga por dentro. São **28 telas, ~14.900 linhas** — Criar/Gestão (5.713), Turnês, Market, Premiações, Ponto, Catálogo antigo e avulsas. Nenhuma fase teve essas telas no escopo e nenhuma auditoria as olha (71 rotas, 38 cenas). Padrão a usar: **tela nova do Beta + desvio por versão**, como a fase 2+3 fez no Catálogo — nunca editar a antiga, que a versão anterior mostra. Resolve de quebra **45% dos 159 achados de acessibilidade do unslop** (49 campos e 23 botões estão nessas telas). Projeto completo, com a lista por área e a ordem sugerida: `docs/superpowers/projetos/telas-antigas-no-beta.md` ⚠️ **Achado no merge de 17/12:** o main tinha consertado a MESMA linha do título do `ImageCropModal` com `text-texto-sobre-midia`, token que vale `#ffffff` nos DOIS blocos (é o de texto sobre foto) — sobre o cartão `bg-fundo-neutro-900`, que vale `#ffffff` no claro, o título seguia branco sobre branco. Conflito resolvido a favor de `text-texto-principal`, que no escuro vale `var(--color-white)` (pixel-idêntico) e no claro `#16131f`. ⚠️ **Corrigido em 16/12 (medido):** o "nenhuma auditoria as olha (71 rotas, 38 cenas)" acima já não vale — a varredura do Modo claro cadastrou cenas novas e, antes mesmo desta fase, eram **85 cenas cobrindo 41 rotas**, com **16 das 28 telas da lista já medidas** (`/acoes/*`, `/tours`, `/market*`, `/premiacoes*`, `/ponto/valores`, `/ponto/distribuir`, `/ponto/playlists`, `/empire-play/playlists/nova`, `/empire-play/albuns-antigos`, `/artistas`). É de onde vem boa parte do salto da auditoria de 1119/1128 para 1608/1768: as telas antigas entraram na conta trazendo as falhas que sempre tiveram. As que ainda não tinham cena eram as maiores da fase — `/empire-play/gestao` (a entrega 1 cadastrou 3 cenas), `/empire-play/gestao-presave`, `/empire-play/gestao/album-antigo`, `/album/$id/editar`, `/empire-play/playlists/$id/editar`, `/tours/$nome`, `/ponto/*/planilha`, `/empire-play/presave/$id`, `/gestao-usuarios` e `/festivais/inscricao`. Cadastrar a cena de cada uma ANTES de redesenhar dá o número "antes" de graça. Texto para abrir a entrega 2: `docs/superpowers/abertura-fase-8-entrega-2.md` | **Depois (22/12):** a entrega 2 (vídeo), a 3a (Registrar álbum) e a 3b (Substituir nos Charts) foram ao main por outra frente, entre 17 e 21/12, e nesta conversa foi junto o que faltava: o **painel de entrada da Gestão** (`/empire-play/gestao` no Beta, com a trava que impede o painel de engolir os atalhos do Criar), o "12 faixas hoje"/"Nova faixa #13" no Substituir, e três defeitos que estavam no ar (dois toques em "Publicar agora" mandavam 2 POSTs; "Álbum undefined" no Meu Império; o " · ." da folha de publicar) — merge `8c5ff2f2`. **Ainda abrem tela ANTIGA** os outros itens do Criar: Banners do Catálogo, Gestão Empire TV, Performance Award, álbum antigo, playlists e turnê. (Lançar Faixa de Álbum e "Sincronizar letra" saíram desta lista com a entrega 4a. ⚠️ A barra lateral do Beta — `src/components/Beta/NavBeta.tsx:420` — e o tutorial — `src/lib/tutorial/atalhos.ts:24` — ainda abrem `?acao=editar`, a lista antiga; só o item do Criar mudou de destino, e o que fazer com as outras duas portas é decisão do dono.) **Entrega 4a = "Lançar Faixa de Álbum" ✅ no main (23/12, com o OK do dono: "Juntar no main", merge `b4edf5e3`; o Deploy Empire Hub publicou em ~3 min).** "Sincronizar letra" passou a abrir `/meus-lancamentos`. O main de 22/12 foi juntado ao ramo: ele pôs no servidor a trava de linha errada (`2e615dc2`), e a tela nova passou a mandar `titulo` e `codigoUnico` como o modal. Números, decisões do dono e pendências: `telas-antigas-no-beta.md`, "Entrega 4a".
| Vídeo de lançamento + revisão geral (fluidez, carregamento, economia, cache, limpar cache, mascote) | no fim de tudo |
| **Wrapped 2026 (pedido do dono, 23/12)** | ✅ **na branch `claude/festive-lovelace-pa2po1`**, fora das fases. Janela temporária (23/12 até segunda 28/12 às 21:00 de Brasília): na categoria **Performance**, o jogador pode marcar "Guardar para o Wrapped 2026" e o vídeo fica **à espreita** — invisível e sem cadastrar NADA (nem catálogo, nem prestígio, nem ponto, nem bônus) até o dono publicar na gestão nova **Wrapped 2026** (só admin, com publicar e descartar). Passado o prazo o interruptor some e o servidor recusa; publicar continua valendo depois. Interruptor nas DUAS versões do formulário, porque não dá pra saber quem está em qual. Spec `docs/superpowers/specs/2026-12-23-wrapped-2026-design.md`; plano `docs/superpowers/plans/2026-12-23-wrapped-2026.md`. **Revisão final** (revisor fresco, contexto limpo) achou 2 Critical e 4 Important, todos corrigidos em `d9c39e67` com teste cada: publicar concorrente cadastrava duas vezes; retorno de `updateValues` ignorado (causa raiz do DERBY); arquivo da fila podia ir pro lixo do Drive; interruptor ficava preso depois das 21:00; confirmação da versão anterior não avisava; linha livre lida do cache de 15s. **Pendências Minor registradas, não corrigidas:** ícone `Mic2` igual ao do cartão "Performance Award"; voltar sai da Gestão inteira (vale também para as abas banners/empiretv, é a camada antiga); a tela do admin não tem cena nas auditorias de tema (foi conferida à mão nos dois); `jogadorId` sempre vazio na fila (espelha a fila da Empire TV) |

Foi ao main junto com a 1d:
- `f762816` fix(login): sair da conta no meio do "Vendo como" apaga a marca de simulação.

**SQL das reações já aplicado:** o dono aplicou `supabase/migrations/20261203_tv_chat_reacoes.sql`
em 04/12 no Lovable Cloud (projeto `huscomkrgnxbykqijetb`); conferido: tabela 1, realtime 1, políticas 2.
Nada mais a aplicar à mão para juntar a 1d ao main (o passo a passo continua em
`docs/empire-tv-sala-manual.md`, seção 6, "Reações do chat", para outro ambiente).

### Fase 6 (14/12) — Limpeza, caminho B

**A escolha do dono, em 14/12:** perguntado se a versão anterior saía do ar nesta fase
(caminho A) ou continuava existindo (caminho B), respondeu **B** — *"preciso garantir que
o pleno funcionamento da nova versão vai ocorrer"* — e pediu que o caminho A ficasse
escrito para ele acionar quando quiser: *"cria um projeto onde eu consiga dizer 'quero
manter apenas o beta e transformá-lo em oficial'"*. Esse projeto é
`docs/superpowers/projetos/aposentar-versao-anterior.md`.

Como a versão anterior continua no ar, **as 4 exceções do `anterior-igual` ficam**
(`tokens-de-cor`, `script-tema`, `seguidores-formula`, `ganchos-r24`): tirar qualquer uma
faz a comparação reprovar sozinha. Elas saem no projeto A.

**O que saiu (lista aprovada item a item pelo dono antes de apagar):**

| Grupo | Tamanho | Prova |
|---|---|---|
| 34 componentes `ui/` sem uso + `PlanilhaGrid.tsx` | 35 arquivos, 3.800 linhas | resolvedor de imports |
| `services/api.ts`, `services/telegram.ts`, `lib/kick.functions.ts`, `integrations/supabase/auth-middleware.ts` | 4 arquivos, 485 linhas | resolvedor de imports |
| Os 71 controllers `adminDiag*` e 73 ramos de rota | 71 arquivos, 4.727 linhas + 229 no `api.ts` | ramos do `api.ts`: 426 → 353 |
| O bloco Bolsa/Empresas em `src/lib/api.ts` | 43 linhas | zero chamadores em `src`, `backend` e `scripts` |

**Inventário dos 71 `adminDiag*` apagados, com a rota que cada um servia** (pareado do
`api.ts` no commit anterior à remoção; o nome vem sem o prefixo `adminDiag` e o sufixo
`Controller`). Nenhuma tela, roteiro ou script os chamava — eram URLs de admin digitadas
à mão durante investigações com nome e sobrenome de caso.

| Controller | Rota |
|---|---|
| `AlbumAmandaBrokne` | `/api/gestao/admin/diag-album-amanda-brokne` |
| `AlbumRecordFollia` | `/api/empire-play/admin/diagnostico-album-record-follia` |
| `AlchimiaFaixa` | `/api/empire-play/admin/diagnostico-alchimia-faixa` |
| `BannerOpcoes` | `/api/empire-play/admin/diagnostico-banner-opcoes` |
| `BuscarUsuario` | `/api/empire-play/admin/diagnostico-buscar-usuario` |
| `CabecalhoInfosActs` | `/api/empire-play/admin/diagnostico-cabecalho-infos-acts` |
| `ChartSheetRow` | `/api/empire-play/admin/diagnostico-chart-sheet-row` |
| `CodigoAlbum` | `/api/empire-play/admin/diag-codigo-album` |
| `CodigoDuplicado` | `/api/empire-play/admin/diag-codigo-duplicado` |
| `ComentarioPerdido` | `/api/empire-play/admin/diagnostico-comentario-perdido` |
| `ComentarioPorTopico` | `/api/empire-play/admin/diag-comentario-por-topico` |
| `ComentarioSumido` | `/api/empire-play/admin/diag-comentario-sumido` |
| `ComentarioSumidoGenerico` | `/api/empire-play/admin/diag-comentario-sumido-v2` |
| `ComentariosChris` | `/api/empire-play/admin/diagnostico-comentarios-chris` |
| `Comentarios` | `/api/empire-play/admin/diagnostico-comentarios` |
| `ComentariosTed` | `/api/empire-play/admin/diagnostico-comentarios-ted` |
| `ComentariosVideosOrfaos` | `/api/empire-play/admin/diagnostico-comentarios-videos-orfaos` |
| `CompararMusicaD1` | `/api/empire-play/admin/diagnostico-comparar-musica-d1` |
| `ContagemMusicasD1` | `/api/empire-play/admin/diagnostico-contagem-musicas-d1` |
| `EdicaoChartsAlbunsHeader` | `/api/empire-play/admin/diagnostico-edicao-charts-albuns-header` |
| `EdicaoChartsCodigo` | `/api/empire-play/admin/diagnostico-edicao-charts-codigo` |
| `EdicaoChartsItsOver` | `/api/gestao/admin/diag-edicao-charts-its-over` |
| `FaixaPendente` | `/api/empire-play/admin/diagnostico-faixa-pendente` |
| `FaixasPresaveDerby` | `/api/empire-play/admin/diag-faixas-presave-derby` |
| `FaixasSamantha` | `/api/gestao/admin/diag-faixas-samantha` |
| `FolliaAlbumRaw` | `/api/empire-play/admin/diagnostico-follia-album-raw` |
| `FolliaComentario` | `/api/empire-play/admin/diagnostico-follia-comentario` |
| `Follia` | `/api/empire-play/admin/diagnostico-follia` |
| `FolliaFaixas` | `/api/empire-play/admin/diagnostico-follia-faixas` |
| `FolliaPresaveCampanha` | `/api/empire-play/admin/diagnostico-follia-presave-campanha` |
| `FolliaTopicos` | `/api/empire-play/admin/diagnostico-follia-topicos` |
| `FormulaPais` | `/api/empire-play/admin/diag-formula-pais` |
| `FotoArtistasAntiga` | `/api/empire-play/admin/diagnostico-foto-artistas-antiga` |
| `FotoUsuario` | `/api/empire-play/admin/diagnostico-foto-usuario` |
| `IdsDuplicadosD1` | `/api/empire-play/admin/diagnostico-ids-duplicados-d1` |
| `InfosActs` | `/api/artistas/admin/diagnostico-infos-acts` |
| `InfosActsHayley` | `/api/empire-play/admin/diagnostico-infos-acts-hayley` |
| `JustinoAlbuns` | `/api/gestao/admin/diag-justino-albuns` |
| `LancamentosFollia` | `/api/empire-play/admin/diagnostico-lancamentos-follia` |
| `LancamentosGap` | `/api/empire-play/admin/diagnostico-lancamentos-gap` |
| `LogsNosotros` | `/api/empire-play/admin/diag-logs-nosotros` |
| `Loreena` | `/api/empire-play/admin/diagnostico-loreena` |
| `MatchAlbuns` | `/api/gestao/admin/diag-match-albuns` |
| `MatchFalhando` | `/api/empire-play/admin/diagnostico-match-falhando` |
| `MaxGorghanBanner` | `/api/market/admin/diagnostico-banner-max-gorghan` |
| `MidiaFantasmaAlchimia` | `/api/empire-play/admin/diagnostico-midia-fantasma-alchimia` |
| `MusicVideosAlchimia` | `/api/empire-play/admin/diagnostico-music-videos-alchimia` |
| `MusicaD1PorCodigo` | `/api/empire-play/admin/diagnostico-musica-d1` |
| `MusicaPorTopico` | `/api/empire-play/admin/diagnostico-musica-por-topico` |
| `MusicasCorruptas` | `/api/empire-play/admin/diagnostico-musicas-corruptas` |
| `MusicasVersoesD1` | `/api/empire-play/admin/diag-musicas-versoes-d1` |
| `NobodysWife` | `/api/empire-play/admin/diag-nobodys-wife` |
| `OrfaosComentarios` | `/api/empire-play/admin/diagnostico-orfaos-comentarios` |
| `OrfaosHoje` | `/api/empire-play/admin/diagnostico-orfaos-hoje` |
| `PresaveCampanhaArtista` | `/api/empire-play/admin/diagnostico-presave-campanha-artista` |
| `PresaveDuplicado` | `/api/empire-play/admin/diag-presave-duplicado` |
| `ReconciliacaoGaps` | `/api/empire-play/admin/diagnostico-reconciliacao-gaps` · `/api/empire-play/admin/diagnostico-auditoria-colunas-videos` · `/api/empire-play/admin/diagnostico-auditoria-colunas-musicas` |
| `Registro` | `/api/empire-play/admin/diagnostico-registro` |
| `SemanasChart` | `/api/empire-play/admin/diagnostico-semanas-chart` |
| `TamanhoAbasFonte` | `/api/empire-play/admin/diag-tamanho-abas-fonte` |
| `TamanhoDados` | `/api/empire-play/admin/diagnostico-tamanho-dados` |
| `TopicId` | `/api/empire-play/admin/diag-topicid` |
| `TurneArtista` | `/api/turnes/admin/diagnostico-artista` |
| `UltimasLinhasInfosActs` | `/api/empire-play/admin/diagnostico-ultimas-linhas-infos-acts` |
| `UltimosLogs` | `/api/empire-play/admin/diagnostico-ultimos-logs` |
| `UsuarioArtista` | `/api/empire-play/admin/diagnostico-usuario-artista` |
| `ValTotalDistribuicao` | `/api/empire-play/admin/diagnostico-valtotal-distribuicao` |
| `VarreduraChartCapas` | `/api/empire-play/admin/diagnostico-varredura-chart-capas` |
| `Video` | `/api/empire-play/admin/diagnostico-video` |
| `VideoWesley` | `/api/empire-play/admin/diagnostico-video-wesley` |
| `WeekOff` | `/api/empire-play/admin/diagnostico-week-off` |

Além dessas 71, o arquivo `ReconciliacaoGaps` exportava mais duas auditorias de coluna
(`/api/gestao/admin/diag-auditoria-colunas-musicas` e `…-videos`), o que dá os **73 ramos**
tirados do `api.ts`. O 74º despacho `adminDiag*`
(`adminDiagForumRapidoVideosController`) **ficou**: o código dele mora em
`adminMigracaoVideosD1Controller.ts`, arquivo fora da lista aprovada.

**O que NÃO saiu, e por quê** (está tudo medido; a decisão é do dono):

- **`src/client.tsx` e `src/server.ts`** aparecem como "sem import" mas são as ENTRADAS do
  TanStack Start. Se o levantamento tivesse sido obedecido às cegas, o servidor do app
  teria sido apagado. Por isso a catraca nova as permite pelo nome.
- **10 arquivos mortos que estão fora da lista aprovada** e por isso ficaram: 8 vieram por
  **cascata** da própria limpeza (`ui/{input,label,separator,sheet,skeleton,toggle,tooltip}`
  e `hooks/use-mobile.tsx`, que só o `sidebar.tsx`, o `form.tsx` e o `toggle-group.tsx`
  importavam) e `src/types/index.ts` (94 linhas, importado só pelo `services/api.ts`);
  o 10º é `integrations/supabase/client.server.ts` (42 linhas), que o levantamento
  original contou como vivo porque o único import dele é o exemplo **dentro do comentário
  do próprio arquivo**. Somados, ~550 linhas. **Decisão do dono pendente.**
- **`ChartsRealTime`**: usado pelo `charts.tsx` (versão anterior) E pelo `AoVivoBeta.tsx`
  (Beta). Só sai no projeto A.
- **4 comentários apontando para diagnósticos apagados**, em controllers de AÇÃO
  (`adminMigrarCatalogoD1`, `adminFixFormulaPaisLocale`, `adminFixFaixaTed`,
  `adminStopFolliaPresave`). Mexer neles seria mexer em arquivo fora da lista.
- **O anel de foco das pílulas e a extração do player/chat duplicado**, que o doc marcava
  como "fase 6": adiados pelo dono em 14/12 para o projeto A, porque hoje custariam mudar
  a versão anterior. A duplicidade "Votação do VMA aberta"/"Votação do VMA" ficou como
  está (é de propósito: o mesmo item em "Pra fazer hoje" e em "Abertas agora",
  `src/lib/inicio/praFazer.ts:57`), por não ter autorização.

**A conferência que fecha a fase** (esteira completa, uma só, com a base em `3cb6b1cf`):

| | |
|---|---|
| Etapas | **101**, sendo **100 OK** |
| `anterior-igual` — **9 rodadas** (Social/extração, `/tv` e Início, sino aberto, sala fixa, catálogo/charts/fórum, fórum `?id=` com servidor lento, Imprensa, Metacritic/Empirefork, e a prova do mecanismo) | **0 diferenças em 92 combinações** |
| Prova do comparador por mutação (igual → IGUAL; CSS trocado → DIFERE; ruído de 4 px → IGUAL; diferença pequena em toda carga → DIFERE) | 6 de 6 casos |
| Cada rodada cita as exceções que usou (`script-tema` 184, `tokens-de-cor` 216, `ganchos-r24` 52, `seguidores-formula` 8) — rodada que não cita não comparou | OK |
| `social-4` 196/196, `social-4b` 904/904, tema 69/69, contraste de não-texto 21/21, tetos, custo por rota (74 rotas), schema | OK |
| `tv-beta-auditoria` no ESCURO | **1119/1128** — as 9 pré-existentes, fora de escopo (decisão do dono em 13/12) |

A única reprovação é a mesma com que a fase 5 fechou, no mesmo número: os 3 textos de
contraste baixo do app escuro × 3 larguras. Nada piorou.

**Conferência do MERGE (15/12), depois que a fase 6 entrou no main junto com a varredura
do claro.** A esteira completa rodou sobre o resultado do merge e o container da sessão a
derrubou na etapa 87 de ~101; as 18 que faltavam foram rodadas à parte, com os mesmos
comandos e os mesmos servidores. Veredito: **nenhuma reprovação causada pela fase 6**.
As nove rodadas de `anterior-igual` passaram (0 diferenças), incluindo Imprensa e Social,
Metacritic e Empirefork. O que reprovou, e o motivo provado de cada um:

| Reprovou | Por quê | Como foi provado |
|---|---|---|
| `tv-beta-auditoria` 1608/1768 | a varredura cadastrou 20 telas novas; as recém-cadastradas já vinham com falha | é o número que a própria varredura registrou (coluna ESCURO): 62 contraste + 89 alvo + 9 cortado |
| `auditoria do Beta no CLARO` 1644/1768 | idem | número idêntico ao registrado pela varredura |
| `contraste de não-texto (prova da sonda)` 19/21 | a varredura ensinou a sonda a medir degradê e não atualizou as 2 provas | rodada no main puro (`1a830e73`), sem uma linha da fase 6: as MESMAS 2 falhas |
| `anterior-igual (catálogo…)` 218 px no fórum | antialiasing do logo (24×34), maior diferença de canal 23/255 | recortes idênticos; etapa inteira repetida isolada: **0 diferenças em 36** (ver aprendizado 41) |
| `links-2-3` (fórum perdeu `&id=`) | não reproduz | **70/70 OK, 3 de 3** |
| 5 etapas 2+3 (catálogo, fórum, lançamento, meus-lançamentos, editor) | o `wrangler` caiu no meio e o meu atalho não tinha o "repetir até 3x" que o `conferir-tv.sh` tem | repetidas com a proteção: **as 5 passaram** (lançamento na 2a tentativa) |
| `casca-1c` (342 pass, 0 falha, depois um elemento nulo no vídeo do player) | **pré-existente**, e fora da esteira (só roda com `LONGOS=1`) | rodado contra o app da BASE (`3cb6b1cf`): **342 pass, 0 falha, o MESMO erro** |
| `casca-beta` (765 pass, 0 falha, depois clique na aba "Config" estourando 30 s) | **pré-existente**, idem | contra a BASE: **765 pass, 0 falha, o MESMO estouro** |

Ninguém tocou em `src/components/Player/` nesta fase nem na varredura (`git diff --numstat`
vazio nos dois), que é onde o `casca-1c` quebra. **Pendência nova para o dono decidir:** as
duas etapas longas (`casca-1c` e `casca-beta`) reprovam no app de hoje E no de antes; como
não entram na esteira normal, ninguém via.

**A esteira rodou TRÊS vezes nesta fase** (a 2a porque a onda de correções da revisão
mexeu no `backend/src/routes/api.ts`, que roda no servidor; a 3a porque o container da
sessão reiniciou e derrubou a 2a na etapa 90). A 1a e a 3a fecharam idênticas: **101
etapas, 100 OK**, `anterior-igual` com **0 diferenças em 92 combinações** nas duas, e a
mesma única reprovação. A 2a, até onde chegou, trouxe uma reprovação a mais e ela não era
real — ver o aprendizado 40.

**As duas catracas que a fase deixou:**

- `scripts/importados.ts` + `scripts/morto-de-verdade.test.ts`: um resolvedor de imports
  de verdade (`@/`, relativo, extensão implícita e o `import()` do `lazy`), base em
  `scripts/morto-de-verdade.json` que **só pode cair**. Provada por mutação. Entrou no
  `conferir-tv.sh` como etapa "arquivo morto (catraca)".
- `scripts/original-intocado.test.ts` passou a entender **arquivo apagado**: sem
  importador passa (é a limpeza), com importador reprova dizendo que ainda há quem o
  importe. Antes, arquivo apagado fazia o `readFileSync` estourar com erro confuso.

**Dois achados do ambiente, que valem para qualquer sessão futura:**

1. **O clone da sessão vinha cortado em 58 commits** (`git fetch --unshallow` resolveu,
   2.295 commits). Com ele cortado, o git AFIRMAVA que `3cb6b1cf` não estava no main e que
   havia 97 commits à frente — tudo falso — e os commits-base do `anterior-igual`
   (`62f07f2`, `655e862`, `0e56c0a7`) **não existiam** localmente, ou seja, a prova da fase
   não teria como rodar. Conferir `[ -f .git/shallow ]` antes de confiar em ancestralidade.
2. **`node_modules` não existia**, e o primeiro `tsc` "passou" sem provar nada (é o
   aprendizado 26 de novo). Depois do `bun install`: 1 erro, em
   `adminAlbunsD1Controller.ts:175`, num arquivo com 0 linhas de diferença contra
   `3cb6b1cf` e já contado em `ERROS_TSC_CONHECIDOS=1`. Pré-existente.

### Fechamento da fase 5 (14/12) — Modo claro

**A regra de escopo, nas palavras do dono (14/12), depois de eu ter saído dela:**

> "desde o início foi claro que eu queria só ADICIONAR um modo claro pra quem quer o light
> mode do app, mas o app já tinha uma identidade feita e pronta, sem mexer em nada dele. o
> que deveria ser mexido é na visualização do modo LIGHT/CLARO e não outras coisas que já
> estão sendo consertadas há semanas."
>
> "o modo atual deixa como modo original e a pessoa pode escolher entre ORIGINAL e CLARO, fim"

O que eu tinha feito errado, e desfiz:

1. **Consertei contraste do ESCURO** (3 cinzas, 216 lugares) achando que tinha autorização —
   o "Conserta" do dono respondia a uma pergunta minha mal formulada, que não deixava claro
   que significava alterar o app original. **Revertido** (`163d8f34`).
2. **Pus um véu por baixo do banner** (`bg-veu-midia`) para salvar a legenda no claro, mas
   isso acrescentava pintura ao original. Virou `veu-so-claro`: **no ORIGINAL não pinta nada**.
3. A escolha chamava-se "Escuro"/"Claro", como se fossem dois modos novos. Agora é
   **ORIGINAL** ("O app como sempre foi") e **CLARO**.

**O que trava isso daqui em diante** (catraca nova, na esteira): `scripts/original-intocado.test.ts`.
Pega todo arquivo do app que o ramo tocou, apaga as palavras de cor dos DOIS lados e exige que
fiquem IGUAIS — ou seja, a fase só pode ter trocado o NOME da cor. Quem mudar além disso precisa
escrever o motivo na própria catraca, e aí a decisão volta ao dono. Também exige que classe
`*-so-claro` não pinte nada no original. Provada por três mutações (mudança nova no Fórum, véu
pintando no escuro, exceção sobrando): as três reprovam.

**Medição do ramo inteiro** (162 arquivos tocados em `src/`): 136 são só troca de nome de cor,
10 nasceram na fase, 6 são do Beta, 5 têm valor idêntico no original (`--linha-controle` = branco
10% no escuro; `text-texto-perigo` = `#f87171`; os 12 hex de nome; `quebra` do TextoTroca nasce
desligada; o script do tema), 1 DESFAZ regressão da própria fase (`social.tsx`) e 1 era a do véu.

**Conferência que fecha a fase** (depois de reconstruir, com uma esteira só de cada vez):

| | |
|---|---|
| Auditoria do Beta no **CLARO** (texto, 4,5:1) | **1128/1128** |
| `anterior-igual` — **8 rodadas** (Social, extração, `/tv`, `/`, perfil, sino aberto, sala fixa, catálogo/charts/fórum, fórum lento, Imprensa, Metacritic/Empirefork) | **0 diferenças** |
| `tema` (pintura, troca, ORIGINAL/CLARO, camada) | **69/69** |
| Contraste de não-texto | 21/21 |
| Social: `social-4` 196/196, `social-4b` 904/904, `social-explorar` 267/267, `social-pecas-antigas`, `social-i1` | OK |
| Percepção de velocidade 57/57, tetos, Charts, Catálogo, Fórum, lançamentos, editor, cascas, inventário | OK |
| Esteira sem navegador (46 etapas: tsc, 415 testes de `src`, catracas) | OK |
| `tv-beta-auditoria` no **ESCURO** | **1119/1128** — as 9 pré-existentes, fora de escopo |

**Erro de processo desta fase, para não repetir:** eu conferia se a esteira estava viva com
`pgrep` **sem `-f`**, que procura o NOME do processo (`bash`) e nunca a linha de comando. Dava
zero sempre, eu concluía "morreu" e subia outra esteira por cima — chegaram a rodar DUAS nas
mesmas portas, o que a regra proíbe porque uma atrapalha a medição da outra. Descartei o trecho
sobreposto e refiz. Para vigiar processo próprio: `pgrep -af "<linha de comando>"`, e cuidado
porque o próprio vigia aparece no resultado.

### Fase 5 — decisões e achados do dia de publicar (14/12)

**Decisão do dono: o seletor de tema fica SÓ no Beta.** Ao abrir o app publicado o dono não achou
o Modo claro, porque o seletor mora dentro do Beta test (o selo "BETA" só aparece com
`versao === "beta"`, regra `mostrarSelo`). Perguntado se queria o seletor também na versão
original — o que significaria acrescentar um botão a ela —, respondeu: **"é só pro beta mesmo"**.
Então quem está na versão original não alcança o claro, e isso é intencional.

O caminho, para quem precisar explicar: faixa "Versão anterior" → **Ir para o Beta test** → selo
**BETA** ao lado do logo → linha **Aparência** → **Claro**.

**Achado conferido (não é defeito):** o dono notou que "demorou a aparecer". A troca de tema é
**100% local, zero pedido ao servidor** (`useTema` + `src/lib/tema.ts`): é instantânea. O que
demora é ENTRAR no Beta, que passa pelo servidor (`trocarVersao` → `/api/beta/escolha`) e já era
assim desde a fase 1b. Numa abertura seguinte não pisca: `useBeta` usa o estado guardado no
aparelho no primeiro desenho, e o script do `<head>` lê `empire_tema_ativo` antes da primeira
pintura.

**Revisão final da fase (14/12, modelo caro, no fim como pede o modo econômico):** lidos
`src/lib/tema.ts`, `src/hooks/useTema.ts`, `src/hooks/useBeta.tsx` (estado inicial),
`FolhaAparencia`, `FolhaBeta` e o `SCRIPT_TEMA_INICIAL`. Nada a corrigir. O ponto que mais
importa para a garantia da fase: o script antes da primeira pintura **retorna na primeira linha**
quando a chave não é "claro", então no ORIGINAL ele não toca em classe, meta nem storage.

### 17/12 — os 5 ícones do Início no claro: mesma cor como tinta E como fundo

Pendência do Modo claro, fechada a pedido do dono. **O escuro não muda**: os valores do bloco escuro
são os hex de hoje, letra por letra.

**Causa-raiz.** No `ListaPraFazer` o anel é a cor do item a 13% (`${cor}22` no `style`) e o ícone é a
MESMA cor. Isso só funciona sobre superfície escura — ali o tingido fica escuro e a cor viva
contrasta. Sobre a clara (`#f1eff9`) o tingido fica quase tão claro quanto a cor, e o ícone some.
Não é cor mal escolhida: é **usar a mesma cor como tinta e como fundo dela**, que é uma escolha que
só tem um tema certo.

| cor | claro antes | claro depois | escuro |
| --- | --- | --- | --- |
| âmbar `#f59e0b` | 1,73:1 | **5,70:1** | igual |
| esmeralda `#10b981` | 1,99:1 | **6,03:1** | igual |
| céu `#0ea5e9` | 2,16:1 | **5,88:1** | igual |
| violeta `#957AF8` | 2,54:1 | **6,95:1** | igual |
| rosa `#ec4899` | 2,66:1 | **5,95:1** | igual |
| rubi `#e11d48` | 3,37:1 (nunca medido) | **5,75:1** | igual |

**O rubi é o achado que a tela não dava.** Ele só aparece no galho `praFazer ? âmbar : rubi` da
votação, que a cena da auditoria não mostra — então a sonda nunca o mediu. Passava raspando (3,37:1)
e foi achado **pela conta**, não pela tela. Aprendizado: a cena cobre um estado dos dados, não todos
os galhos; onde a cor vem de um `?:`, conferir os dois lados na aritmética.

**Conserto:** a tinta do ícone virou token com valor nos dois temas — no escuro o hex de hoje, no
claro **o 800 da mesma família** (uma regra só, fácil de estender quando nascer item). O anel
continua a cor viva a 13%, inalterado: no claro o resultado é tinta funda sobre tingido pálido.

**Por que deu para mexer sem medo:** essa lista só existe no Beta (`if (beta)` em
`src/routes/index.tsx`; a versão anterior desenha `<Index />` e nunca a importa). Conferido mesmo
assim: `anterior-igual` em `/` com 0 diferenças em 4 combinações.

**Catraca nova** `scripts/tinta-pra-fazer.test.ts`, 0 s e sem navegador, na esteira: toda cor de item
tem tinta (item novo sem tinta reprova), no escuro a tinta é a cor de hoje letra por letra, no claro
toda tinta passa de 3:1 contra o anel — **a conta de contraste é aritmética, não precisa de tela**, e
é isso que faz a catraca custar zero. Provada por mutação, uma por teste.

**Medido depois:** não-texto do `inicio` **5 → 0** ícones no CLARO e 0 no ESCURO (as mesmas 11 bordas
de contêiner, isentas); `tema.mjs` 69/69; 262 testes das catracas; `cor-sem-token` OK (428, não
subiu); texto do `inicio` 20/21 nos DOIS temas, e a única falha é o mesmo texto cortado em 320 px
nos dois — pendência antiga, não é cor.

### 17/12 — as 10 bordas de controle a ~1,1:1: isenção, não repintura

Última pendência da varredura do Modo claro. O dono viu o exemplo visual e escolheu **isentar na
sonda**. **Nenhum pixel do app mudou** — nem no claro, nem no escuro.

**O que eram.** 8 cartões do Acesso Rápido (`button.group.flex.flex-col` «Abrir canal …») e as 2
pílulas não selecionadas do seletor de período do Uso do app (`src/routes/uso-do-app.tsx:130`).

**O que a medição mostrou, e desmentiu a primeira hipótese.** Eu suspeitava que o preenchimento
(`bg-card`) já separasse o botão da página, o que tornaria a borda redundante. Não separa:

| | preenchimento × fundo | borda × fundo |
|---|---|---|
| escuro | `#0f0f0f` × `#060606` = **1,06:1** | **1,18:1** |
| claro | `#ffffff` × `#f6f5fc` = **1,08:1** | **1,06:1** |

O que identifica esses controles é o **rótulo de texto**, que passa AA nos dois temas (auditoria de
texto: 20/21 nessas telas), mais a moldura do grupo e a pílula ativa em degradê no Uso do app. A
WCAG 1.4.11 só exige 3:1 da pista **necessária** para identificar o componente — quando o nome
legível já faz isso, o filete é enfeite, igual à borda de contêiner que a sonda isenta desde a
fase 5.

**Por que NÃO repintar.** Os números são praticamente iguais nos dois temas (1,18 × 1,06): é passada
de acessibilidade herdada do app original, não regressão do claro. E `--linha-2` é o filete genérico
do app — **131 usos em 36 arquivos**. Subi-lo a 3:1 exigiria 32% de branco no escuro (hoje 5%) e
trocaria o cartão macio pelo cartão delineado no app inteiro, mexendo no modo original.

**Como o dono decidiu.** Com fotos do app de verdade, metade dos botões como estão e metade com a
borda a 3:1, na mesma tela, nos dois temas (roteiro descartável; as fotos ficaram fora do repo).
Vale repetir esse formato: a conta dizia "1,1 contra 3,0" e não dizia que a mudança é de linguagem
visual, não de tom.

**O que entrou** (`scripts/navegador/contraste-nao-texto.mjs`): `rotuloLegivel(el)` — uma borda de
controle não é cobrada quando o próprio controle tem nó de texto renderizado com ≥ 3:1 contra o
fundo. Limite 3:1, o mesmo do não-texto ("dá para ver que ali há um rótulo"); se esse texto também
reprovar em AA, quem acusa é a auditoria de TEXTO, então nada deixa de ser visto.

A isenção é estreita de propósito, e **cada limite tem prova que morde** (as 4 mutadas, uma a uma):

- `botao-rotulado` — rótulo legível isenta (mordeu antes de existir a implementação);
- `botao-rotulo-apagado` — rótulo que some no fundo (< 3:1) **não** isenta;
- `botao-rotulo-escondido` — rótulo só para leitor de tela (`sr-only`, caixa de 1 px) **não** isenta;
- `botao-rotulo-rolado` — rótulo abaixo da dobra **ainda** isenta.

**O erro que a mutação pegou, e vale como aprendizado.** A 4ª prova passou de primeira *e* passou
mutada — não mordia. O texto da prova era filho DIRETO do `<button>`, então `no.parentElement` era o
próprio botão, que estava dentro da janela; o caso real tem o nome num `<span>` interno. Envolver o
texto num `<span>` fez a prova morder. **Prova que passa mutada não é prova: é cenário errado.**

E o motivo de ela existir: na primeira versão a isenção usava `vis()`, que mistura "está pintado"
com "está na janela". Nas vistas de 760 px o nome de «Avisos» e «Central de Ajuda» cai logo abaixo
da dobra, e esses dois — com markup idêntico aos outros seis — eram os únicos a continuar acusados.
Classificação não pode depender de onde a página parou.

**Medido depois:** nas duas telas, bordas de controle **10 → 0** no claro e **10 → 0** no escuro (as
24 bordas continuam listadas como contêiner, insumo de design); prova da sonda **26/26**.

**A isenção não é cega — e isso foi medido, não suposto.** Num levantamento parcial (27 cenas, o
contêiner reiniciou no meio) a sonda continuou acusando **5 bordas de controle** em `artistas`,
`market` e `premiacoes`, todas a ~1,3:1 nos DOIS temas:

- `button.size-9.rounded-full` e dois `a.size-9.rounded-full` (um deles «Entenda os prestígios») —
  botão/link redondo **só com ícone**, sem rótulo de texto;
- `select.w-full` e `input.w-full.h-11` — campos, que não têm nó de texto filho.

São exatamente os controles em que a borda **é** a única pista de onde tocar: a regra deixou passar
o que devia e segurou o que devia. Ficam como **pendência nova** (fora do escopo da varredura do
claro, porque reprovam igual nos dois temas) — e, ao contrário das 10 fechadas aqui, nestas a
norma realmente pede os 3:1.

### 18/12 — a catraca que ficou vermelha e foi publicada assim

`original-intocado` estava **vermelha desde `e46d22fd`** (os 5 ícones do "Pra fazer hoje"), que já
tinha ido ao ar: `ListaPraFazer.tsx` mudou além de renomear cor (ganhou `tintaDe()`), e a catraca
exige motivo escrito para isso. Eu não escrevi, e **disse ao dono que as catracas passavam** —
tinha rodado um subconjunto, não os 42 arquivos que a esteira roda.

O escuro continua idêntico letra por letra; quem prova isso é o teste 2 de `tinta-pra-fazer.test.ts`
(compara o bloco escuro de `styles.css` com as cores de `praFazer.ts`). A exceção escrita registra
esse raciocínio, que é o que a catraca quer.

**Aprendizado de processo:** antes de dizer "as catracas passam", rodar **os arquivos que a esteira
roda**, extraídos dela, não um punhado escolhido a dedo:

```
FILES=$(grep -oE "bun test (scripts/[^ ]+\.test\.ts ?)+" scripts/conferir-tv.sh \
  | sed 's/^bun test //' | tr ' ' '\n' | grep -E "\.test\.ts$" | sort -u | tr '\n' ' ')
bun test $FILES
```

(`bun test scripts/` NÃO serve: varre 175 arquivos, muitos que a esteira não roda, e devolve
centenas de falhas que não são catraca.) Hoje: **602/602** em 42 arquivos, e `bun test src`
475/475.

### 17/12 (fim) — a prova que vivia fora da esteira, e o flake que ela escondia

Última ponta do caso do deslize, fechada a pedido do dono. `scripts/navegador/prova-pecas-no-app.mjs`
é a prova que nasceu em 15/12 da pergunta dele — *"como tu me trouxe essas telas se elas não
existem?"* — e que abre `/meus-lancamentos` pelo caminho do JOGADOR para ver se a folha aparece
mesmo, nos dois temas. Ela **não duplica** a catraca de arquivo: a catraca lê o rótulo nos arquivos,
esta abre o app e pergunta se a tela é ALCANÇÁVEL. Aposentá-la perderia cobertura de verdade.

**Rodei antes de decidir — e foi bom ter rodado.** Em 4 rodadas, uma reprovou no claro
("a folha é inalcançável por este caminho") e três passaram; mutando o dado que eu achava que
tornava a folha inalcançável (`associatedArtists: []`), o roteiro **passou** duas vezes. Ou seja:
aquela reprovação não era a mutação mordendo, era **flake** — a tela não hidratou porque o
`wrangler dev` local reinicia sozinho. Quase pus na esteira uma etapa que pisca.

Dois consertos antes de entrar (`400e9911`):

1. **Fotos para `scripts/navegador/saida/pecas-no-app/`** (ignorada pelo git), não para
   `docs/superpowers/capturas/`. Gravando em pasta versionada, CADA rodada sujava a árvore com dois
   PNG regravados — e no meio de uma conferência longa isso parece mudança de verdade (aconteceu
   comigo várias vezes nesses dias). Para guardar captura no histórico, de propósito:
   `FOTOS=docs/superpowers/capturas/<pasta>`.
2. **Duas tentativas na navegação e o erro verdadeiro na mensagem.** O `catch` trocava o erro por
   uma frase amigável — e a peneira do `conferir-tv.sh` decide repetir a etapa OLHANDO a assinatura
   do servidor caído no log. Sem o erro verdadeiro, a etapa reprovaria de vez, sem a segunda chance
   que a peneira existe para dar. Mesmo remédio do `tocarFaixa` em `comum.mjs`.

**Provado por mutação**, as duas em ambos os temas e com o erro à mostra: sem faixa pendente →
`"a folha é inalcançável por este caminho [locator.waitFor: Timeout 20000ms exceeded.]"`; folha sem
o deslize (rótulo trocado e app reconstruído) → `"a folha abriu mas SEM o deslize para publicar"`.
Sem mutação: 5 rodadas seguidas, 2/2 OK em cada, árvore limpa. E verde dentro da esteira de
verdade (`DE="folha Publicar faixa no app"`).

**Aprendizado de processo:** antes de promover um roteiro solto a etapa da esteira, **rodá-lo
algumas vezes** — um roteiro que ninguém roda não é só não-conferido, ele também não teve as suas
intermitências descobertas. E `catch` que engole o erro em roteiro de esteira é defeito: a peneira
precisa da assinatura do servidor caído para dar a segunda chance.

**A "pendência" que eu registrei aqui não existia — corrigida no mesmo dia.** Eu tinha anotado que
faltava a segunda prova do cabeçalho (a barra de envio durante um upload de verdade, com a foto
tirada no meio do envio) e que era trabalho novo. O dono mandou escrever; fui ver onde encaixava e
**ela já estava escrita**, pela fase 8, na tela que de fato tem o upload:

- `scripts/navegador/gestao-nova-musica.mjs`, **cena 4, NA ESTEIRA** (linha 389 do `conferir-tv.sh`):
  segura a resposta do `/api/gestao/upload` por 2,5 s, confere que a barra `[data-envio]` aparece no
  meio do envio com "Enviando a capa" e um número, **fotografa nos dois temas**, e ainda confere que
  o POST sai com a `capaUrl` devolvida e que a barra some no fim. Conferido no log das minhas duas
  esteiras de hoje: `OK nova música no Beta (fase 8)`, e a cena imprime
  `[data-envio] visto: ["Enviando a capa 0%"]` no escuro E no claro;
- `src/lib/envioComProgresso.test.ts`, *"a barra anda com os bytes que saíram, e 100% já é
  'gravando'"*: prova que o NÚMERO anda (0 → 25 → 100), com XHR falso. 15 testes passando.

E a divisão entre os dois não é preguiça, é **limite provado pela fase 8**: com o upload segurado por
uma rota do Playwright o navegador NÃO emite `xhr.upload.onprogress` (medido com 70 B e com 8 MB:
zero disparos nos dois), então no navegador o número fica em 0% até a resposta chegar — daí o
"aparece no meio do envio" ser roteiro e o "anda de verdade" ser teste puro. O `0%` que a cena
imprime é essa marca, não um defeito.

Então o conserto não foi escrever prova nenhuma: foi **parar o cabeçalho de prometer** o que já
existe em outro lugar e apontar para lá, com o limite escrito junto.

**Aprendizado de processo:** antes de escrever prova que "falta", procurar se ela já existe em outra
tela — o cabeçalho de um roteiro envelhece igual ao código dele. Uma pendência anotada por mim não
é evidência; aqui ela estava errada no dia seguinte.

### 17/12 — o botão "Publicar faixa" que virou deslize, e os roteiros órfãos

**Pedido do dono:** investigar as duas etapas vermelhas herdadas. Feito com
`superpowers:systematic-debugging` — causa-raiz antes de qualquer conserto.

**Causa-raiz.** Em 15/12 a fase 7 (`50ad2688`) trocou o BOTÃO "Publicar faixa" da folha pelo
`GlassSlideToConfirm` do kit liquid-glass e **não tocou em roteiro nenhum** (o commit mexe em 8
arquivos: 2 catracas de cor, a folha e os 5 do kit). Os dois roteiros que publicam faixa
continuaram procurando `getByRole('button', { name: /^Publicar faixa$/ })`, que deixou de existir.
Sonda na própria folha, com o app de pé:

```
DIAG {"folha":true,"alvos":[
  {"tag":"BUTTON","role":null,"aria":"Fechar"},
  {"tag":"DIV","role":"slider","aria":"Deslize para publicar","estado":"idle"}]}
```

**O app está certo.** Focando o controle e apertando `End`, `publicar()` roda e recusa por falta de
foco (`erro-foco=1`, `posts=[]`, deslize de volta a `idle`) — exatamente o que o teste já esperava.
Era roteiro envelhecido, não defeito do app.

**O `editor-2-3` era consequência, não defeito segundo.** O clique que não acha nada deixa a folha
ABERTA; o passo seguinte (`Mover imagem 2 para trás`, linha 307) estoura interceptado por ela — os
14 "subtree intercepts pointer events" do log. Um erro, dois sintomas.

**Por que ninguém viu por 2 dias:** a única coisa que conhecia o deslize,
`scripts/navegador/prova-pecas-no-app.mjs` (fase 7), **não está na esteira** e só confere que o
controle APARECE, nunca que ele confirma. E as esteiras de 15 e 16/12 foram cortadas pelo limite de
2 h por comando antes dessas etapas.

**Conserto** (`781e2c2d`): `confirmarDeslize()` em `comum.mjs`, usada pelos dois roteiros, com o
rótulo num lugar só (`DESLIZE_PUBLICAR`). Usa **`End`**, que o controle trata como "vai até o fim" e
manda no MESMO `commit()` do dedo (ver `onKeyDown` em `glass-slide-to-confirm.tsx`), em vez de
arrastar com `mouse.move`: arrastar depende de quantos pixels por quadro o vidro (WebGL) anima e
reprovaria em máquina lenta por motivo que não é o app.

**Catraca nova** (`700e39a2`), 0 s e sem navegador, `scripts/deslize-publicar.test.ts`, na esteira
ao lado das catracas de cor. Amarra as 4 pontas: a folha confirma com deslize; o rótulo do app é o
mesmo de `DESLIZE_PUBLICAR`; nenhum roteiro caça mais o botão; os dois usam o ajudante. **Provada
por mutação, uma por teste** — e em cada uma só o teste do caso reprova.

**Medido:** `meus-lancamentos-2-3`, `editor-2-3` e `inventário 2+3` (246/246, 0 pendentes) verdes na
esteira de verdade — trecho `DE=catalogo-2-3`, **14 etapas, TUDO OK**. `tsc` só com o erro antigo
de `adminAlbunsD1Controller.ts`; 201 testes das catracas passando.

**Aprendizado de processo (vai para o plano seguinte):** quem troca um CONTROLE (botão vira deslize,
deslize vira botão) roda, no mesmo passo, os roteiros que apertam aquele controle — e, se o controle
é novo no app, a prova dele entra na esteira, não fica num roteiro solto. Um roteiro que procura o
que não existe mais só reprova quando alguém o roda; e uma esteira cortada pelo tempo não reprova
nada. Pendência registrada: pôr `prova-pecas-no-app.mjs` na esteira, ou aposentá-lo agora que a
catraca cobre o rótulo.

### 17/12 — a continuação da varredura do Modo claro NO AR (merge `c7835121`)

Juntada ao `main` e publicada (deploy do GitHub Actions, run 49976721576, **success**). O que foi
ao ar: a folha Info, o fim do branco cru (171 classes em 63 arquivos + 12 em constantes), os 15
lugares de texto sobre cor sólida / degradê de marca / véu de mídia, os tokens novos de opacidade,
a catraca `sem-branco-cru` e as 3 cenas de camada. O ORIGINAL ficou idêntico.

Números da rodada que autorizou a publicação, com os dois servidores de pé e a esteira em 3
trechos (o limite de 2 h por comando corta uma esteira inteira; `DE=<trecho>` retoma de onde
parou):

| | OK | contraste | alvos de toque | texto cortado |
| --- | --- | --- | --- | --- |
| CLARO | 1775/1908 | 25 | 99 | 9 |
| ESCURO | 1733/1908 | 67 | 99 | 9 |

**Nenhuma cena reprova SÓ no claro.** O conjunto de cenas com falha de contraste no claro é
subconjunto do escuro, e as telas novas da fase 8 (`gestao-nova-musica-*`) passam no claro e
reprovam no escuro (`text-texto-secundario-2` a 3,77:1 em 11 px), não o contrário — ou seja, a
regra "tela nova nasce nos dois temas" está sendo cumprida pelo lado do claro.

### 16/12 — o terceiro merge do main, e um `anterior-igual` que piscou

O `main` andou **45 commits** (fase 8 entrega 1 "Nova música", a caçada da camada presa, e o
`anterior-igual` que agora pesa a MAGNITUDE do pixel). Juntado ao ramo em `3645fe1e`, com dois
conflitos:

- `scripts/original-intocado.test.ts`: os dois lados acrescentaram exceção. Ficaram **as quatro**
  (`src/cronJobs.ts`, `src/server.ts` daqui; `PlayerExpandidoBeta.tsx`, `historicoOverlay.ts` do
  main).
- `scripts/navegador/contraste-nao-texto.mjs`: **outra conversa consertou a mesma prova vencida
  da sonda** (degradê é medido) no mesmo dia. Ficou a versão do main, que é mais forte: a prova
  dela aceita o ícone no degradê claro em `icones` **ou** em `incertos` desde que o `cr` seja real
  e reprovável, então ela continua passando no dia em que o buraco fechar — a minha travava no
  estado de hoje e teria de ser reescrita. Aprendizado: quando duas conversas consertam a mesma
  prova, fica a que **não precisa ser mexida** quando o defeito for corrigido.

**Duas etapas vermelhas HERDADAS do main (17/12), provadas fora do ramo.** A esteira completa
pós-merge fechou com 3 etapas vermelhas que nenhuma rodada desta conversa tinha alcançado antes (as
anteriores foram cortadas pelo limite de 2 h antes delas):

| etapa | sintoma |
| --- | --- |
| `meus-lancamentos-2-3` | `locator.click` estoura 30 s esperando o botão `/^Publicar faixa$/` dentro da folha (a folha ABRE — a asserção do título passa; o botão é que não fica clicável) |
| `editor-2-3` | o mesmo passo, visto do outro lado: 14 × "subtree intercepts pointer events" — `<div class="mb-3 flex items-center gap-2">` dentro de `fixed inset-0 z-[300] flex items-end justify-center` fica por cima do botão |
| `inventário 2+3` | consequência: cobra o `INV PS-16` que o roteiro acima não chegou a registrar |

**Provado que não é do ramo**: `git checkout --detach origin/main` (d73fe505), `bun run build` e os
dois roteiros rodados contra o main puro — reprovam com a MESMA assinatura (o `editor-2-3` com os
mesmos 14 "intercepts pointer events"; a primeira tentativa não valeu, morreu de
`ERR_CONNECTION_REFUSED` com o servidor reiniciando, e foi refeita). Logo: vermelho que já está no
`main`, não regressão do Modo claro. O ramo nem toca `Folha.tsx` nem `FolhaPublicarFaixa.tsx`
(`git diff` vazio nos dois). Fica como **pendência do dono da fase 8**, que é quem mexeu na camada.

**O `anterior-igual` piscou uma vez.** Na esteira de 16/12 a etapa "catálogo, charts, fórum" acusou
`DIFERE empire_play_forum-1300-admin 218 px` — 1 diferença em 36 combinações. Remedido duas vezes
(só a combinação, e a etapa inteira de 36): **0 diferenças** nas duas. Logo, intermitência, não
regressão — mas fica registrado aqui porque é a PRIMEIRA vez que essa etapa pisca, e, se voltar,
já há um caso anterior para somar em vez de um susto novo. Candidato mais provável: conteúdo do
fórum que entra depois da foto em 1300 (a etapa `(fórum ?id=, estado do Beta lento)` ao lado passou
na mesma rodada).

### 15/12 (tarde) — a conta errada do mutirão, e a prova vencida da sonda

Depois do mutirão que trocou 171 brancos crus por token em 63 arquivos, a medição completa no
claro deu **443 falhas (128 de contraste)**, contra 124 na versão publicada. O mutirão acertou o
caso comum (texto em cima de folha, que muda de cor com o tema) e errou um terceiro grupo que a
classificação não tinha: **texto em cima de cor que NÃO muda de tema** — cor sólida de marca e
mídia. Nesses, `texto-principal` vira tinta escura no claro, e tinta escura sobre vermelho não
se lê.

O tamanho enganava: de 318 ocorrências de tinta escura sobre vermelho, **315 eram o mesmo selo**
— o contador do sino (`NotificationBell`), que aparece no topo de quase toda tela. Quatro
consertos cobriram 369 das 377 ocorrências:

| o que | onde | ocorrências |
|---|---|---|
| selo do sino ("3") sobre vermelho | `NotificationBell.tsx` | 318 |
| "Tocar" sobre o verde `#047857` | `Charts/beta/ChartPlaylist.tsx` | 36 |
| cartão da sala da TV (degradê roxo em `style`, fixo nos dois temas) | `EmpireTV/beta/AbaEmpireTV.tsx` | 6 |
| vídeo do topo da sala (tudo dentro de `bg-veu-100`) | `EmpireTV/beta/VideoTopoBeta.tsx` | 10 |

**A lição, para o próximo mutirão:** classificar branco cru em DOIS grupos (folha × mídia) não
basta. São três, e o terceiro é "fundo de cor fixa" — cor sólida de marca (`bg-fundo-vermelho-*`,
`bg-destaque`, `bg-ao-vivo`, hex cru), degradê em `style={{ background }}` e véu de mídia
(`bg-veu-100`). A regra que decide: **se o fundo não muda de tema, o texto também não muda** —
`texto-sobre-midia`, que vale branco nos dois.

**A prova vencida.** Ao fechar a rodada, a prova da sonda de borda/ícone deu 19/21: duas provas
afirmavam que degradê de CSS é "não sei medir", contrato de antes de 14/12, quando o
`fundoNaoMedivel` passou a ler as paradas de cor do degradê. Ninguém viu porque **todas as
rodadas desta fase rodaram `BLOCOS=levantamento` ou `=claro`, que pulam a prova**. As duas
passam a afirmar o que a sonda faz hoje, e a do ícone ganhou a outra ponta (o mesmo ícone sobre
degradê CLARO) para não passar pelo motivo errado. Prova: 22/22, as duas novas provadas por
mutação.

**Aprendizado de processo:** rodar a prova da sonda junto com o levantamento, sempre. Uma sonda
cuja própria prova está vermelha não serve de evidência — e esta ficou vermelha por um dia
inteiro de medições.

**O que a auditoria de borda/ícone NÃO cobria.** O levantamento de referência (`aa-borda`, 14/12)
rodou com `TELAS=` reduzido: 52 telas, nenhuma delas `inicio`, `acesso-rapido`, `uso-do-app`,
`tours`, `market` ou `premiacoes`. Rodando as 133, aparecem falhas nessas telas — **nenhuma
delas nossa**: os arquivos são idênticos ao `main` publicado, e as bordas de controle reprovam
IGUAL nos dois temas (1,13:1 no escuro, 1,15:1 no claro). Só os ícones da lista do Início
reprovam só no claro, e por um motivo de desenho antigo: `style={{ background: cor+'22', color:
cor }}`, cor de marca que brilha na folha escura e some na clara.

### 15/12 — a folha Info: a quarta cegueira, e o fim do branco cru

O dono abriu INFO num lançamento no celular e viu a folha clara com o texto todo branco. A
folha é `bg-fundo-neutro-950` (no claro #f6f5fc) e o texto estava em `text-white/90`.

**Por que as três catracas da véspera não pegaram:**

1. `branco-sobre-superficie.test.ts` só olha fundo e cor no MESMO elemento. Aqui o fundo está
   no ancestral — o `<p>` só tem a cor.
2. A auditoria de navegador mede o que está cadastrado, e aquela folha é **camada**, não rota.
3. `rota-sem-cena.test.ts`, que mede a cobertura, conta rotas. Camada nenhuma entra nela.

**O conserto, e por que foi o app inteiro.** Em vez de uma quarta catraca parcial, varri `src`
com o compilador do TypeScript subindo a árvore JSX e classifiquei cada `text-white` em dois
grupos: por cima de foto/vídeo/degradê (`texto-sobre-midia`, que vale o mesmo nos dois temas) e
sobre fundo do app (`texto-principal`, que muda). 171 trocas em 63 arquivos; sobrou um só, o
`placeholder:text-white/10` de `__root.tsx`, decorativo e com motivo escrito. Tokens novos:
`texto-principal-55/-35/-25` e `texto-sobre-midia-90/-80`. A catraca de cor crua caiu de 852
para 430 (o que resta é hex de marca e `text-black`).

A troca é segura por construção: no ORIGINAL os dois tokens valem o mesmo branco de antes, e
quem prova é `original-intocado.test.ts`, arquivo por arquivo.

**As duas catracas novas:** `sem-branco-cru.test.ts` (teto 1 para `text-white`, só o que tem
motivo escrito; `text-black` travado em 114 para não crescer) e as cenas `lancamento-info`,
`lancamento-shop` e `lancamento-visual`, que abrem a camada do material extra. Lição para a
próxima tela: **cadastrar a cena no mesmo commit em que a camada nasce** — a catraca de
cobertura por rota não alcança camada, e é aí que o claro quebra sem ninguém ver.

Fica como pendência conhecida (igual nos dois temas, não é do claro): o X dessas folhas tem
36 px de largura, abaixo dos 44 px da regra. Não se conserta sem mexer no ORIGINAL.

### Varredura do Modo claro (14/12, autorizada pelo dono: "Fazer a varredura")

**No main em 14/12 (merge `09cb49ae`), publicado com sucesso pelo Actions.** O dono autorizou
antes da verificação final ("Pode mandar direto, confio"), com a condição que eu mesmo pus: só
juntar se a verificação fechasse limpa. Fechou — as duas auditorias comparadas, `anterior-igual`
com 0 diferenças e a esteira completa com TUDO OK (ver "Verificação final da varredura", abaixo).

Depois de publicar, o dono abriu o app no claro e achou **à mão** dois erros de leitura. Os dois
estavam em tela que a auditoria **nunca tinha visitado** — ela dizia "tudo OK" porque não olhava.

| O que ele achou | Causa | Conserto |
| --- | --- | --- |
| Título da playlist branco no branco (celular) | `text-white` sobre `bg-fundo-neutro-950`, que no claro vale `#f6f5fc` | tokens `texto-principal`/`-70`/`-60`/`-40` (no ORIGINAL valem o mesmo branco) |
| Letra da música ilegível | gradiente de hex cru (`from-[#1e1b4b]`) que nunca mudava de tema | tokens `letra-fundo-topo`/`-base` |
| "No computador estava ok, no celular não" | **não é largura**: são DUAS telas de playlist quase iguais (`Charts/beta/TelaPlaylistAoVivo` e `EmpirePlay/TelaPlaylist`) e só a do Beta tinha sido consertada | mesma troca na gêmea do app original |

**As três cegueiras que deixaram isso passar — todas viraram checagem automática:**

1. **O contador de cor crua não contava branco.** `scripts/cor-sem-token.ts` só olhava hex
   arbitrário (`text-[#fff]`), então `text-white` nunca entrou na conta: o número dizia 81
   quando a verdade era 1019. Agora conta branco/preto nomeado. Base honesta hoje: **1005**.
2. **A sonda de contraste dizia "não sei medir" em vez de reprovar.** `sonda-cor.mjs` tratava
   QUALQUER gradiente como fundo não medível (regra feita para foto/vídeo), então texto sobre
   gradiente ia para "incertos" e nunca virava falha — foi assim que a letra passou. Agora ela
   lê as paradas do gradiente e, havendo cor de texto, mede contra a parada de PIOR contraste.
   Provado por mutação: com o hex cru de volta, a auditoria acusa `"Eu juntei os cacos do chão"
   cr: 1.15`; com o token, 21/21 OK.
3. **A auditoria só mede a tela cadastrada, e 33 das 69 rotas nunca tinham sido cadastradas.**
   Virou catraca: `scripts/rota-sem-cena.test.ts` (na esteira, etapa "cobertura da auditoria").
   Cadastrei 20 telas de jogador e o número caiu de **33 para 13** — as 13 que sobram são de
   admin ou de teste (`beta-admin`, `beta-pecas`, `gestao-usuarios`, `empire-play/gestao*`,
   `registro-album-pendente`, `festivais/inscricao`, `ponto/*/planilha`, `tv`, `tv-teste-*`;
   a sala da TV tem roteiros próprios `tv-beta-*`). A catraca NÃO cobre camada por cima
   (folha, player, overlay), que não é rota: essa continua dependendo de cadastrar a cena.

**Furo achado na própria catraca de escopo:** `original-intocado.test.ts` passava o caminho do
arquivo por `execSync`, que vai pelo shell — então `src/routes/tours.$nome.tsx` virava
`tours..tsx` e o arquivo não era conferido. Caminho agora vai entre aspas.

**Decisão do dono (14/12): as capas de reserva ficam como estão.** Quando a imagem de um
item não carrega, o app pinta um degradê fixo no lugar (`DEGRADES` em
`src/lib/inicio/degrades.ts`, pares de hex como `#eab308`→`#166534`) e escreve o título em
branco por cima — 2,15:1. É o que a auditoria acusa em `genero` ("Pop"), `empire-play-inicio`
e `folha-beta` ("Álbum Teste") e, pela mesma causa, nos cartões do Social. Como o degradê é
hex fixo, **a falha é idêntica nos dois temas**: não é regressão do Modo claro, é defeito
antigo do ORIGINAL. Perguntado se queria consertar os dois, o dono respondeu **"Deixa"**.
Então NÃO mexer — nem "de passagem", nem numa fase futura sem ele pedir. Quem for baixar o
número de falhas da auditoria tem de deixar estas de fora da conta.

**Resultado final da varredura — o que o Modo claro quebrou (consertado) e o que já estava
quebrado no ORIGINAL (intocado).** A separação não foi por palpite: cada cena foi medida nos
DOIS temas e comparada item a item (é para isso que a auditoria passou a informar a classe e o
par de cores de cada falha).

| Onde | Era | Agora | Causa |
| --- | --- | --- | --- |
| `TelaPlaylistAoVivo` e `TelaPlaylist` | título branco no branco | token | `text-white` sobre `fundo-neutro-950`, que no claro é #f6f5fc |
| Letra da música (`ConteudoMusica`) | ilegível | tokens `letra-fundo-*` | gradiente de hex cru, nunca mudava de tema |
| `/artistas` | 1,04:1 | tokens | nome do artista em `text-white` sobre cartão de superfície |
| 124 textos em 34 arquivos | invisíveis | `texto-principal*` | branco sobre superfície, no próprio elemento |
| `/ponto/distribuir` | 1,00:1 | tokens | 3 títulos em `text-white`, fundo no elemento pai |
| Pílula "Ao vivo" (3 usos) | 3,55:1 | 4,77:1 | vermelho a 90% COMPÕE com a página: afunda no escuro, clareia no claro |
| "Entrar" da faixa ao vivo (6 usos) | 3,62:1 | 5,47:1 | `text-[#0b0620]` cravado; o token `sobre-destaque-2` já existia e não tinha sido migrado |
| Selo de likes (`ScoreBadge`) | 3,97:1 | 5,15:1 | tinta esmeralda sobre o próprio tingido esmeralda (compõe para ~#b9dbdb) |

Medido e NÃO mexido (igual nos dois temas, ou só no escuro): capas de reserva ("Pop",
"Álbum Teste", "Lumi Ray", "Ensaio de ontem" — decisão "Deixa"), o "1 show" de `/tours`, o
"Salvar" de `/social/perfis`, o "K" do explorar (só escuro), a família `texto-secundario-2`,
o contador de artistas no escuro (1,64:1), 70 alvos de toque e os textos cortados.

**Achado de escopo que poupa trabalho:** o Modo claro só existe no Beta, então componente que
o Beta não renderiza não precisa — e não deve — ser mexido. Exemplo: os 14 brancos crus de
`src/routes/ponto.index.tsx`, que no Beta dá lugar a `PontoInicioBeta`. Mas isso é por ROTA, não
por pasta: `EmpirePlay/TelaPlaylist` não é do Beta e era alcançável, e foi justamente o que o
dono viu quebrado no celular. Quem decide é a medição, não a pasta.

**As quatro catracas que nasceram desta varredura** (todas provadas por mutação, todas na
esteira): cobertura da auditoria (`rota-sem-cena.test.ts`, 33 → 13), branco cru sobre superfície
(`branco-sobre-superficie.test.ts`, 128 → 4), fundo de marca com branco legível
(`tema-claro-contraste.test.ts`, lista `MARCA_SOBRE_MIDIA`) e a auditoria informando TAG,
classes de cor e par `fg`/`bg` em cada falha — esta última não é catraca, é o que fez cada
diagnóstico custar meio minuto em vez de meia hora.

**Verificação final da varredura (14/12) — fechada.** As duas auditorias completas rodaram no
MESMO build, tela por tela, e foram comparadas:

| Checagem | CLARO | ESCURO |
| --- | --- | --- |
| Total | **1644/1768 OK** (124 falhas) | 1608/1768 OK (160 falhas) |
| Contraste AA | 25 | 62 |
| Alvo de toque < 44 px | 89 | 89 |
| Texto cortado com "…" | 9 | 9 |

O que fecha a varredura não é o número e sim a comparação: **nenhuma cena falha de contraste só
no claro** (as 8 do claro — `empire-play-inicio`, `empire-play-buscar`, `genero`, `folha-beta`,
`social-explorar`, `social-perfil-unico`, `social-perfis`, `tours` — também falham no escuro, com
o mesmo par de cores nas capas de reserva). O escuro tem 10 cenas a mais, todas pré-existentes
(`artistas`, `participantes`, `ponto-distribuir`, `playlist-ao-vivo`, `imprensa-empirefork`,
`meus-lancamentos-presave`, `social`, `social-comentarios`, `social-interagir-como`). Alvo de
toque e texto cortado dão o mesmo número nos dois temas, o que prova que o claro não mexeu em
layout. `anterior-igual` contra a base da fase 5: **0 diferenças em 20 combinações**.
Quem repetir a medição: o único "erro de console" que apareceu no claro (500 em dois assets e
chunked encoding cortado em `/notificacoes`) é a janela do `wrangler dev` caindo e sendo
relevantado pelo laço — a cena refeita sozinha deu 21/21 OK. Não é defeito do app.

**Três famílias de falha que a varredura está achando** (importante não misturar com o escopo):

- **contraste AA** — é do Modo claro, é o que tenho de consertar.
- **alvo de toque < 44 px** e **texto cortado com "…"** — aparecem em tela que a auditoria
  nunca mediu em tema nenhum, então provavelmente já existem no ORIGINAL. Regra: só conserto
  o que falha no CLARO e **não** falha no ESCURO; o resto é pendência pra contar ao dono,
  não mexer (ver aprendizado 36).


### Fechamento da 1d.2 (04/12) — o que o dono faz depois de publicar
1. **Testar uma mensagem pela prévia.** O chat da sala agora passa pelo Worker (`/api/tv/chat/enviar`), que grava no
   Supabase com `SUPABASE_SERVICE_ROLE_KEY`. Mandar uma mensagem pela prévia confere se a chave está no Worker
   (sem ela, a rota responde **503** e ninguém escreve no chat).
2. **Depois** rodar no Lovable o SQL `supabase/migrations/20261204_tv_chat_insercao_servidor.sql` (manual da sala,
   §6.1): fecha a inserção direta no chat. Rodar **antes** de a chave estar no Worker derruba o chat.
3. **Aviso:** logins salvos que nunca receberam token, ou com token vencido há mais de 60 dias, entram de novo uma
   vez (o heartbeat só renova token com prova do próprio jogador).
- **Decidido pelo dono (05/12):** a dica do menu ⋯ ("No chat: arraste a mensagem…") quebra em até 2 linhas
  (`detalhe` do `ActionSheet` com `line-clamp-2`); a exceção `dica-menu-320` saiu do `tv-beta-auditoria.mjs`.
- **Pendências Minor (review-final e fix-final):** POST do Red Carpet sem exigir sessão (conferir Bearer e
  `meusArtistas`); `user_name` livre (jogador escreve como "Empire TV"; usar o nome da sessão ou recusar reservados);
  sem limite de envios por pessoa em `/api/tv/chat/enviar` (cota de 100 mil/dia do Worker); erros que não são 401
  somem em silêncio no Beta (caixa devolve o texto sem aviso; 401 de notificações deixa o sino vazio); auditoria não
  cobre o cartão Nota, a folha "Nova enquete" nem a versão anterior (`/api/tv/enquetes` volta `[]`); linha "Média"
  em `Enquetes_TV` entra na coluna Votos (fórmula que some Votos conta a média: avisar o dono); checagem de colunas
  só para `tv_chat_messages` (estender a `tv_chat_reacoes` e demais inserts); Red Carpet sem roteiro de navegador;
  Worker antigo aceita vários votos numa Nota durante a implantação (minutos); `useLayoutSala` com `screen.height`
  em janela maximizada; aviso da enquete corta com "…" a 320 px (pílula de uma linha, antigo).

### Fechamento da Entrega 1 da fase 2 + 3 (06/12) — esperando o OK do dono
Estado: Tasks 1–13 feitas e conferidas (`scripts/conferir-tv.sh` completo; ver o relatório do fechamento). **Nada foi para o main, nem
push nem PR.** Próximo passo: o dono olha as capturas (`docs/superpowers/capturas/fase-2-3-entrega-1/`) e diz se junta ao main; depois
começa a **Entrega 2 (Tasks 14–20)** numa conversa nova (ler este arquivo, o plano e a seção "Fase 2 + 3 — Entrega 1" do manual).
- **Decisões do dono que valem (lista para mostrar ao pedir o OK):** duas entregas; resumo do Fórum com cache; "▲N" só quando a fonte
  trouxer o número (P1 padrão); nada do que aparece hoje pode sumir; barra proporcional no Ao vivo (AV-11); prêmio com o texto inteiro
  na lista do Fórum; foto do artista no gênero = capa do single mais recente; a planilha EM Alta tem 100 linhas por plataforma (o corte
  em 100 do painel não perde nada).
- **Perguntas ainda abertas ao dono (das tasks):** Meu Império já tem o grupo "Biblioteca" (Salvos, Minhas playlists): convive com a
  nova do Catálogo ou uma sai? Mais comentados no Fórum não inclui músicas (não há tópico casável hoje); músicas dos álbuns antigos
  entram em Músicas (leitura extra a medir)?; "Tentar novamente" ou "Tentar de novo"?; limite de 500 itens e a mensagem "Biblioteca
  cheia"; 🚀 de pre-save na lista do Fórum com +1 pedido?; título das telas na fonte do Beta e cartão do Compartilhar iguais ao protótipo?
- Pendências Minor e achados das capturas: seção "Fase 2 + 3 — Entrega 1" de `docs/beta-fundacoes.md`, "Pendências".

### Fechamento da Entrega 2 da fase 2 + 3 (07/12) — no main (659badc)
Estado: Tasks 14–20 feitas; revisão final (modelo caro) com 2 Important corrigidos (I1 seta do Fórum com `replace`, I2 Editar tópico do
admin) e re-revisão limpa. **Nada foi para o main, nem push nem PR.** Próximo passo: terminar as correções aprovadas (abaixo), rodar o
`conferir-tv.sh` completo no último commit (TUDO OK), mostrar ao dono as capturas e a lista de decisões e **perguntar se junta ao main**.
Depois: **fase 4 — Social** (conversa nova; ler este arquivo, o spec 5.x do Social e `docs/beta-fundacoes.md`).
- **Decisões do dono que valem (lista para o pedido de merge):** 🚀 de pre-save na lista do Fórum (+1 pedido; teto do `/empire-play/forum`
  6 → 7, R5); comentário "Sem avaliação" e resposta não conta como comentado (R1); ⋯ do jogador comum = Compartilhar + Reportar e faixas de
  nota do `CommentModal` de hoje (R3); `excluir` do hook não existe, só `acoesAdmin.excluirTopico` com a confirmação de hoje (R4);
  álbum antigo fica na tela de hoje; música de álbum antigo com tópico publicado entra em Músicas; corrigir agora as peças antigas (abaixo).

#### Correções aprovadas pelo dono — concluído (Task 22, 07/12)
O dono aprovou corrigir as peças antigas reaproveitadas (a versão anterior muda junto, só em visual/toque/voltar; nada de envio, gravação, rotas ou dados):
- **`CommentModal`** (+ `RichTextToolbar`, que também vale no Fórum/Social): X, faixas de nota, ícones de formatação, Cancelar e Publicar com 44 px; cores do botão ativo em hex (o contraste passa a ser medido); "Com/Sem avaliação" quebra em vez de cortar com "…".
- **`EncarteViewer`**: Fechar, setas e pontos (área de 44 px; fileira rola se houver muitas páginas).
- **`ExtraMaterialEditor`**: Shop/Info/Visual, campo do produto, remover, adicionar e setas/remover de bloco com 44 px. O aviso do `editor-2-3.mjs` virou checagem que falha.
- **`GestaoPreSave`**: Nova campanha, Top 10/20/30, X do formulário e ← Voltar com 44 px; subtítulo da campanha quebra em vez de cortar; formulário, detalhe e capa em tela cheia são camadas `useHistoryOverlay` (voltar do celular fecha só a de cima; passo `presave voltar` em `meus-lancamentos-2-3.mjs`, provado que falha sem a correção).
- A auditoria padrão agora mede a aba Pre-save (sem `AUDITAR_PRESAVE`) e o editor; 674/674 OK, nenhuma exceção nova. Capturas refeitas em `docs/superpowers/capturas/fase-2-3-entrega-2/`.
- Fica de fora (Minor): `MissaoModal`, editar faixa e os outros modais internos do `GestaoPreSave` seguem sem entrada própria no histórico.

#### Pendências da Entrega 2 (curtas)
- **Popup Shop/Info** da página do lançamento sem entrada de histórico (voltar sai da página; deveria fechar só o popup).
- **Segurança do servidor (pré-existente, não criada pela fase):**
  - `PUT /api/editar` não confere o dono do lançamento, `GET /api/editar?artist=` aberto para leitura e
    `POST /api/gestao/extra` (Shop/Info/Visual) sem conferir o dono — **decisão do dono (07/12): virou entrega
    própria, separada do redesenho.** A correção está pronta no branch `claude/seguranca-editar-1796647443`
    (só o dono do artista ou admin grava; editores de hoje e do Beta testados). Falta: revisão da última parte
    (`/api/gestao/extra`), conferência completa e OK do dono antes de juntar ao main. Efeito colateral a decidir
    com o dono: música recém-criada cuja cópia do código para `Musicas!Z` falhou não salva o material extra na
    criação (403; dá para salvar depois pelo editor). O redesenho **não** depende dessa entrega.
  - `GET /api/presave/minhas-campanhas` sem `jogadorId` devolve todas as campanhas — **decisão do dono (07/12): fica aberto**; ele aceita porque os dados da
    campanha são parecidos com ranking, quase públicos, e o teto não é exposto.
- **Teto de pedidos do Fórum 6 → 7** por causa do 🚀 (R5, aprovado): um pedido a mais por abertura da lista.
- Minor adiados: lista em `docs/beta-fundacoes.md`, "Fase 2 + 3 — Entrega 2", "Pendências".

### Depois da Entrega 2: ajustes no main (07–08/12), pedidos pelo dono
Os três foram testados, conferidos e juntados ao main com o OK do dono. Não são fase; são correções/pedidos soltos.
1. **Layout largo (computador e tablet)** — merge `f457d2b`. A página do lançamento, o editor e `/meus-lancamentos` cobriam a
   barra lateral da casca e esticavam o texto de borda a borda. Agora ficam ao lado da lateral, com o conteúdo até 1100 px
   centralizado (`[data-conteudo-beta]`). Virou checagem fixa: `scripts/navegador/layout-largo.mjs` (720/768/1300/1893) e
   `celular-tela-cheia.mjs` (no celular a tela fixa cobre tudo, com e sem mini player), as duas no `conferir-tv.sh`.
   **Regra nova: toda tela nova do Beta passa no `layout-largo`** (está em `docs/beta-fundacoes.md`, "Layout largo").
   Pendente Minor: a borda direita e o mini player do tablet não são checados.
2. **Cabeçalho na área segura do topo (iPhone)** — merge `d3c836c`. Nas telas cheias do Beta a hora/bateria do iPhone cobriam o
   título; o cabeçalho passou a descer pela área segura. Tem checagem estática no `conferir-tv.sh`.
3. **Participantes: lista com todos os artistas da aba ARTISTAS** — `0e56c0a`. O campo de participante usava um `datalist`
   nativo montado só com quem já tinha música no catálogo do Empire Play, então artista sem música não aparecia. O
   `ArtistaParticipanteInput` novo lê a aba ARTISTAS inteira (`/api/artistas/listar-todos` via `useArtistas`), soma os nomes do
   catálogo/perfil, busca sem acento e mostra uma lista escura do app (igual no celular). O texto do campo continua livre.

### 06/12 (depois do merge da Entrega 1): correção do "voltar preso" e protótipo do tópico
- **Corrigido (branch `claude/brave-hopper-ltcfs6`, ainda não no main):** em `/artistas/X` (e no tópico do Fórum, Awards) a aba
  já contava como ativa e o toque nela só subia ao topo: o jogador ficava preso. Agora o toque na aba ativa numa tela "de dentro"
  volta à última raiz da aba (ex.: Catálogo › Buscar); na raiz continua subindo ao topo (`src/lib/casca/memoriaAbas.ts`). O "‹" do
  artista aberto direto (sem tela antes) leva ao Catálogo no Beta (`useVoltarSeguro`). Roteiro novo `casca-aba-raiz` no conferir
  (reprova o código antigo, passa o novo). Aprendizado: roteiro de casca precisa de "abrir tela de dentro → tocar na aba ativa".
- **Tópico do Fórum no novo design:** ainda abre o Fórum de hoje dentro da casca; é a Entrega 2 (Tasks 14–17). Protótipo em canvas
  para o dono revisar: https://claude.ai/artifact/YSC6mYJ9bkEWFkYKpGmjnh (álbum, música, vídeo, Avaliar & Comentar, ⋯ do admin;
  os itens do ⋯ que não são de admin e as faixas de nota são suposições a confirmar).

### Respostas do dono (06/12) às perguntas da Entrega 1
- **Correção do "voltar preso": aprovada para o main.**
- **Músicas dos álbuns antigos entram em Músicas:** tudo entra, desde que tenha tópico publicado; sem tópico ou pendente, fica só no álbum.
- **"Tentar novamente"** (não "Tentar de novo"): trocado nas telas só do Beta; a versão anterior fica como está (tv.tsx,
  Forum.tsx, TelaPlaylist, VitrineClipes, RouteErrorScreen continuam com o texto de hoje até a fase 6). Roteiros aceitam os dois.
- **Limite de 500 itens na Biblioteca:** fica.
- **🚀 de pre-save na lista do Fórum:** sim (entra na Entrega 2).
- **Biblioteca do Catálogo × Meu Império: decidido.** A Biblioteca completa fica só no Catálogo; no Meu Império (Beta) o grupo
  virou uma linha "Biblioteca ›" que abre `/empire-play/biblioteca`. Links antigos `/perfil?biblioteca=…` e os atalhos da barra
  lateral abrem a do Catálogo (`?lista=minhas|salvos`, que a tela tira da URL antes de abrir a folha — senão voltar à aba
  reabria a folha por cima de tudo). A versão anterior segue igual.

### Pedidos do dono em 06/12 (feitos no ramo; juntar ao main com o OK do dono)
- **Ordem do Fórum (Beta):** padrão "Mais recentes" = tópico criado mais recente primeiro (ms do id do tópico; sem isso, a data
  de lançamento ao meio-dia UTC; o ms do id é ignorado se for mais de 30 dias depois do lançamento). "Ordenar por" na folha de
  Filtros: Mais recentes, Mais antigos, Comentário mais recente, Mais comentados, A–Z (`src/lib/forum/lista.ts`).
- **Cartão de compartilhar dos Charts:** mostra a posição atual ("Nº 7", "Nº 7 · Estreia", "Nº 1"), nunca "Caiu", e a data do
  chart no rodapé ("Global 100 · 05/12/2026 · ♛ EMPIRE HUB").
- **Comentário sem avaliação (as duas versões):** no quadro de comentar, "Com avaliação" (padrão) ou "Sem avaliação". Sem
  avaliação: não grava no REGISTRO, sem nota, sem média, sem prestígio; o dono do artista ainda é avisado; a linha em
  Comentarios_Musicas/MV/Albuns ganha "Sim" na coluna H; o tópico continua "não comentado" para quem comentou.
  Respostas também deixaram de contar como "comentado" (decisão do dono). Roteiro: `scripts/navegador/forum-sem-avaliacao.mjs`.
  **22/12:** ao escolher "Sem avaliação" o quadro avisa que não vale pontos. Se o jogador escolheu errado, a administração
  converte em Meu Império → "Registro de álbuns pendente" → "Comentários sem avaliação" (nota + Converter): REGISTRO, linha extra
  do álbum, nota/média e prestígio. Rota `/api/admin/comentario-sem-avaliacao`; teste `scripts/comentario-sem-avaliacao-admin.test.ts`.
  Pendência: `/api/registro/reconciliar-aditivo` ainda ignora a marca "Sem avaliação" (não usar `confirmar=1`).
- Achado no caminho: no Beta o quadro do comentário aparecia cortado à esquerda (o brilho de fundo passava da borda e o
  conteúdo rolava para o lado); `overflow-clip` resolve sem mudar a aparência. O roteiro novo confere que nada rola de lado.

### Decisões do dono em aberto (fim da 1d)
- **Formas do Beta que o construtor escolheu:** calendário (mês inteiro; no computador mês à esquerda e lista à direita),
  setas ‹ › de programa e "Grade de hoje" do cartão (saíram), fotos do Red Carpet em retrato 4:5, capa do cartão.
- **Lembrete de missão** (pedido do dono, 04/12; já registrado abaixo): passa pelo processo completo depois da 1d.
- **Enquete Nota (6.19.4):** a Nota da planilha (`EnqueteBanner`) foi **desligada antes da 1d** (`cc21fbf`, 02/12,
  já na base `c805f06`: "as enquetes do chat a substituem"); o 📊 só tem única e múltipla. Não foi perdida na 1d.
  A spec 6.19.4 previa a Nota como 3ª opção na criação — **resolvida na 1d.2**: a Nota voltou como 3ª opção
  ("De [7] a [10]", média, `src/lib/tv/enqueteNota.ts`).

### Minors adiados que importam (lista completa em `docs/beta-fundacoes.md`, "Pendências conhecidas (fase 1d)")
- Folha "Sua participação" sem "de Y min", mensagens e linha do tempo (o servidor não manda).
- Lógica do player/presença e do chat duplicada entre versão anterior e Beta → extrair na fase 6.
- Reação feita entre a 1ª leitura e o 1º `SUBSCRIBED` pode faltar; política de inserção de reações aberta (igual à do chat).
- Lembrete: o sino de todos os vencidos sai numa chamada só (até 200 por rodada do cron; acima disso, na rodada
  seguinte, sem descartar nenhum); o push sai 8 por rodada, até 1 h depois do início (depois disso é descartado:
  o sino já chegou). Com muita gente no mesmo horário o push atrasa (8 a cada 10 min); o sino, não.
- Tokens de modo claro do selo "equipe" → fase 5.

### Pendência (13/12): passada só de acessibilidade — contraste abaixo do AA no app ESCURO

Ao consertar a sonda de cor (ela não lia `oklch`, e o Tailwind v4 escreve a paleta inteira
em `oklch`, então ela vinha PULANDO esses elementos), a auditoria passou a enxergar texto
que nunca tinha sido medido. Apareceram duas falhas reais **no app escuro de hoje**, não
causadas pelo Modo claro:

| Cena | Texto | Medido | Tamanho |
|---|---|---|---|
| `participantes` | "25min" | 3,96:1 (4,17 em 1300) | 10 px |
| `meus-lancamentos-presave` | "Nenhuma campanha de pre-save r…" | 3,91:1 | 12 px |
| `imprensa-empirefork` | "Metacritic" | 4,43:1 | 8 px |

AA pede 4,5:1. Rodada completa do escuro com a sonda consertada: **1065/1074**, e as 9
falhas são esses 3 textos × 3 larguras. Nenhum erro de medição. Decisão do dono em 13/12 ("depois"): **não consertar junto com a fase 5** —
mexer no escuro no meio de uma fase cuja garantia é "o escuro não muda um pixel" embaralha
o que é proposital e o que é acidente no `anterior-igual`. Fica para uma passada própria de
acessibilidade.

A lista acima é a rodada COMPLETA, então é a lista inteira para o escuro. Repetir a rodada
antes de consertar, porque o app muda.

### Decisão do dono (13/12): o verde do acento sai no redesenho do Catálogo, não na fase 5

Olhando as capturas do Modo claro o dono perguntou por que ainda há tela com fundo
verde, se o pedido foi um redesenho geral. Ele tem razão sobre a origem: **277 das 425
ocorrências de verde estão em `components/EmpirePlay`** (o Catálogo), que ainda não passou
pelo redesenho; nas peças já redesenhadas do Beta o verde aparece 17 vezes. O próprio tema
ainda carrega o fóssil `--primary: oklch(0.78 0.22 145)` no `:root`, que é o acento da
versão antiga (hoje sobrescrito pelo `.dark`, e foi esse fóssil que apareceu como defeito
no claro).

Separação combinada:

- **Verde de ACENTO (design antigo)** — botões do Catálogo, "ADICIONAR", "ASSISTIR". Vira o
  roxo `#957AF8` da identidade nova. **Quando: na fase do redesenho do Catálogo/EmpirePlay**,
  onde essas telas vão ser refeitas inteiras. Escolha do dono em 13/12 ("b"), para não gastar
  trabalho repintando tela que vai mudar de qualquer jeito, e para não misturar uma mudança
  de design com a fase 5, cuja garantia inteira é que o app escuro não muda um pixel.
- **Verde SEMÂNTICO — fica.** A nota do Metacritic usa a escala do próprio Metacritic (≥75
  verde, ≥50 amarelo, <50 vermelho) e "alta/queda" nos Charts usa verde/vermelho: ali a cor
  É o dado, trocar por roxo apaga a informação.

Ao começar o redesenho do Catálogo, começar por aqui: `grep -rn "esmeralda" src/components/EmpirePlay`.

### Consertado (16/12): a camada do Beta abria invisível e não fechava — a ENTRADA não rodava

Achado ao destravar o `casca-1c` (que só roda com `LONGOS=1` e estava estourando desde a fase 5).
Diagnóstico **fechado** e **consertado** em 16/12, com o OK do dono (o conserto está no fim desta seção).

**O que acontece.** A camada (`AnimatePresence` + `motion.section`) recebe o fechamento, o React
põe `aberto = false`, a animação de saída começa — e nunca termina. O `AnimatePresence` só remove
o nó quando a saída completa, então a camada fica na tela, visível e clicável, indefinidamente
(mais de 12,5 s medidos; esperando 10 s depois da reprovação, não fecha).

**Provado, não suposto** (sonda no próprio roteiro, `casca-1c`, que dispara sozinha na reprovação):

- o `popstate` **chega**, com o state **sem a marca** da camada — a condição exata de fechar
  (`deveFecharNoPopstate`);
- o histórico **pousa certo** (mesmo número de entradas, state `{}` — que é o normal aqui,
  conferido à parte: a tela `/` também tem state `{}` quando tudo dá certo);
- a página está **viva**: `requestAnimationFrame` dispara em **9-10 ms**;
- o React **já considera a camada fechada**: clicar no "‹" do cabeçalho não faz nada, porque
  `aoFechar()` só chama `setIsExpanded(false)`, que já é `false`;
- **não é nó órfão**: reabrir pelo mini **reusa o mesmo nó** (1 nó, o antigo) — o React nunca
  soltou a camada. É o `AnimatePresence` que a segura, esperando uma saída que não completa;
- o estilo inline congela em `opacity: 1; filter: blur(0px); transform: scale(0.96)` — a escala
  no valor que a saída pede, a opacidade e o desfoque **sem nenhum progresso**.

**O mesmo defeito explica o estouro da folha do ⋯.** Quando a camada "Tocando agora" fica presa,
as checagens seguintes operam nela; `abrirMenu` clica no "Opções da faixa" de uma camada que o
React considera fechada e a folha nunca abre — daí os 30 s de estouro que derrubavam o roteiro
inteiro. Na rodada que reproduziu, a cadeia foi exatamente essa: "Ver no Fórum" deixou a camada
presa (2 reprovações), e o `abrirMenu` estourou três checagens depois.

**Gatilhos conhecidos**, do mais barato para o mais caro:

| Gatilho | Custo por tentativa | Observado |
|---|---|---|
| "Ver no Fórum" (ação que navega, `fechar(depois)`) | ~20 s | 1 rodada em 8 |
| voltar do navegador (`popstate`) | ~6 min (roteiro) | 2 rodadas em 8 |

Carga de CPU **não causa**, só torna provável: 3 reprovações em 8 rodadas do grupo do player com
3 dos 4 núcleos ocupados. O fluxo isolado (abrir e voltar, direto) não reproduz nem sob carga:
**0 em 80 tentativas**, mesmo imitando as leituras pesadas do roteiro — algo do contexto do
roteiro completo é necessário e ainda não foi identificado. O "Ver no Fórum" é o gatilho a usar
numa próxima caçada: é da mesma família e reproduziu em muito menos tempo.

**Pergunta aberta**: das reprovações vistas, nenhuma a 390 px — foram a 768 e a 1300. A 390 a
camada cobre a tela inteira; a 768 e 1300 ela divide a tela com o trilho e a barra lateral, que
seguem montados ao lado (há até uma função só para esse caso, `fecharCamadasEDepois`). Pode ser
estrutural ou pode ser ordem — 390 é sempre a primeira iteração de cada rodada. Não medido.

**O que já foi consertado nesta caçada** (e não era isto): abrir uma camada enquanto o
`history.go()` do desmontador estava em voo empurrava uma entrada condenada — o go() a descartava
e a camada nova fechava sozinha no popstate, além de deixar a janela do desmontador presa
(`emitido` nunca zerava, e aí o fechamento seguinte virava no-op). Defeito real, provado no núcleo
puro com 4 testes e duas mutações, consertado em `src/lib/historicoOverlay.ts`. **Não é a causa
deste sintoma**: a taxa de reprovação não mudou depois do conserto (3 em 8, contra 2 em 6 antes).

**O que a caçada de 16/12 achou (gatilho: a leitura do estilo ANTES do fechamento).** O estado
imediatamente antes do voltar, na reprodução, é `opacity: 0; filter: blur(8px); transform: none` —
os valores de `initial` da entrada. Quer dizer que **a animação de ENTRADA não rodou**, e não
apenas "ainda não começou": o roteiro faz várias medições e espera mais de um segundo entre abrir
e voltar. Depois do fechamento o estilo pula para `opacity: 1; filter: blur(0px); scale(0.96)` —
`animate` para a opacidade e o filtro, `exit` para a escala. O estado congelado é uma **mistura**
de dois alvos, nunca um estado que a animação produziria sozinha.

**O sintoma para o jogador é pior do que "a camada não fecha".** Com `opacity: 0`, ele toca no mini
player e **nada aparece** — a camada abre invisível, por cima da tela. Aperta voltar e aí ela
**aparece**, e não sai mais. As checagens de geometria do roteiro passam mesmo assim, porque um
elemento com `opacity: 0` tem caixa normal; foi por isso que o defeito só apareceu no voltar.

Detalhe fino que aponta o mecanismo: no caso normal o `initial` aplica `transform: scale(0.96)`;
na reprodução o `transform` é **`none`**. A opacidade e o filtro receberam o `initial`, a escala
não — como se a mola da escala (`MOLA`, usada em `default` e `scale`) nunca tivesse sido
inicializada, enquanto os tweens de opacidade e filtro foram.

**Hipóteses derrubadas nesta caçada**, cada uma por medição, não por argumento:

| Hipótese | Como caiu |
|---|---|
| fome de CPU trava a animação | 101 tentativas no banco isolado: a saída atrasa de 355 ms até 2.560 ms conforme a pressão cresce, mas **sempre completa** |
| nó órfão (React soltou o nó) | reabrir pelo mini reusa o mesmo nó; a árvore React está viva |
| histórico errado / state `{}` | o `{}` é o valor normal daquela tela, medido no caso que funciona |
| filtro em `blur(0px)` no fechamento | fechar nesse estado remove normalmente, testado em 5 tempos de espera |
| fechar antes de a entrada completar | idem: fechar aos 60, 120, 200 e 280 ms remove normalmente |
| perder o frame inicial trava a entrada | travar a thread por até 900 ms no clique que abre: a entrada completa depois, e a camada fecha |

**Alcance de um conserto**, se o dono quiser: `mov.entrada.initial` é usado em **3 lugares**, e a
entrada com desfoque (`entradaDesfoque`) em **7 arquivos**. O caminho de menor risco é não deixar a
camada depender da animação para ficar visível (nasce visível, a animação vira enfeite), porque
isso elimina de uma vez o "abre invisível" e o "não fecha". Não foi feito: é mudança de movimento,
e o dono decide.

**Consertado em 16/12** (autorizado pelo dono), em `PlayerExpandidoBeta.tsx`:

1. **A camada nasce visível.** O `initial` dela sai sem a opacidade (escala e desfoque continuam,
   como enfeite), então a camada nunca mais depende da animação para aparecer. Provado nos dois
   sentidos, de forma determinística, medindo a opacidade no instante em que o nó entra no DOM
   (`MutationObserver`, sem esperar frame): sem o conserto, `opacity: 0` nas 3 tentativas; com,
   `1` nas 3. Virou catraca na esteira: `camada nasce visivel`
   (`scripts/navegador/camada-nasce-visivel.mjs`).
2. **Rede de segurança do fechamento.** Se a camada deveria estar fechada e ainda está montada 1 s
   depois — bem além dos ~210 ms da saída —, a camada inteira desmonta e leva o nó junto.

**Taxa medida no roteiro, antes e depois** (grupo `player` do `casca-1c`, 3 dos 4 núcleos ocupados):

| Versão | Reprovações | O que o diagnóstico mostrava |
|---|---|---|
| antes do conserto | 2 em 5, e 3 em 8 | `opacity: 0` antes de fechar; "NÃO fechou em 10 s (travada)" |
| rede de 1 s fixo | 2 em 10 | `opacity: 1`; "fechou sozinha em 3 ms (só estava atrasada)" — reprovava só porque o roteiro confere aos 700 ms |
| rede precisa (250 ms / 1,6 s) | **0 em 9** | — |

Na terceira linha são 9 e não 10 porque uma rodada caiu no `Clipe Teste` (ponto frágil
pré-existente do roteiro, que aparece também no arquivo limpo de controle) antes de chegar à
checagem da camada. Com a taxa anterior de ~40% por rodada, 9 rodadas limpas dão ~1% de chance de
ser acaso.

**O que NÃO está provado, e por quê.** A parte 2 não pode ser provada por reprodução: o defeito só
aparece no roteiro completo (2 em 5 rodadas de 6 min) e não reproduz em banco isolado (101
tentativas). Uma tentativa de prova travando o `requestAnimationFrame` foi **descartada** porque
passava também SEM o conserto — o framer-motion já tinha capturado a referência do rAF. A evidência
possível é estatística: a taxa medida no roteiro depois do conserto.

**Limite conhecido que o conserto não trata.** Quando a animação de entrada não roda, o
`onAnimationComplete` nunca dispara, então `assentou` fica `false` e o `LugarDoVideo` (o encaixe do
vídeo do YouTube dentro da camada) não é posicionado. Afeta só faixa com vídeo do YouTube, e é
consequência da mesma causa de origem — que continua sem explicação: **por que o framer-motion não
inicia a animação daquele elemento**. Esse é o degrau que ficou de fora.

### Pendência (13/12): passada só de acessibilidade — contraste abaixo do AA no app ESCURO

Ao consertar a sonda de cor (ela não lia `oklch`, e o Tailwind v4 escreve a paleta inteira
em `oklch`, então ela vinha PULANDO esses elementos), a auditoria passou a enxergar texto
que nunca tinha sido medido. Apareceram duas falhas reais **no app escuro de hoje**, não
causadas pelo Modo claro:

| Cena | Texto | Medido | Tamanho |
|---|---|---|---|
| `participantes` | "25min" | 3,96:1 (4,17 em 1300) | 10 px |
| `meus-lancamentos-presave` | "Nenhuma campanha de pre-save r…" | 3,91:1 | 12 px |
| `imprensa-empirefork` | "Metacritic" | 4,43:1 | 8 px |

AA pede 4,5:1. Rodada completa do escuro com a sonda consertada: **1065/1074**, e as 9
falhas são esses 3 textos × 3 larguras. Nenhum erro de medição. Decisão do dono em 13/12 ("depois"): **não consertar junto com a fase 5** —
mexer no escuro no meio de uma fase cuja garantia é "o escuro não muda um pixel" embaralha
o que é proposital e o que é acidente no `anterior-igual`. Fica para uma passada própria de
acessibilidade.

A lista acima é a rodada COMPLETA, então é a lista inteira para o escuro. Repetir a rodada
antes de consertar, porque o app muda.

### Decisão do dono (13/12): o verde do acento sai no redesenho do Catálogo, não na fase 5

Olhando as capturas do Modo claro o dono perguntou por que ainda há tela com fundo
verde, se o pedido foi um redesenho geral. Ele tem razão sobre a origem: **277 das 425
ocorrências de verde estão em `components/EmpirePlay`** (o Catálogo), que ainda não passou
pelo redesenho; nas peças já redesenhadas do Beta o verde aparece 17 vezes. O próprio tema
ainda carrega o fóssil `--primary: oklch(0.78 0.22 145)` no `:root`, que é o acento da
versão antiga (hoje sobrescrito pelo `.dark`, e foi esse fóssil que apareceu como defeito
no claro).

Separação combinada:

- **Verde de ACENTO (design antigo)** — botões do Catálogo, "ADICIONAR", "ASSISTIR". Vira o
  roxo `#957AF8` da identidade nova. **Quando: na fase do redesenho do Catálogo/EmpirePlay**,
  onde essas telas vão ser refeitas inteiras. Escolha do dono em 13/12 ("b"), para não gastar
  trabalho repintando tela que vai mudar de qualquer jeito, e para não misturar uma mudança
  de design com a fase 5, cuja garantia inteira é que o app escuro não muda um pixel.
- **Verde SEMÂNTICO — fica.** A nota do Metacritic usa a escala do próprio Metacritic (≥75
  verde, ≥50 amarelo, <50 vermelho) e "alta/queda" nos Charts usa verde/vermelho: ali a cor
  É o dado, trocar por roxo apaga a informação.

Ao começar o redesenho do Catálogo, começar por aqui: `grep -rn "esmeralda" src/components/EmpirePlay`.

## O que cada fase pede (resumo; detalhe no spec)

- **1d — Sala da Empire TV (Beta)** (feita; resumo do que pedia), spec 6.19:
  - enquetes no chat (6.19.4; o tipo **Nota** está pendente de decisão do dono, ver acima);
  - vídeo no topo e faixa fina;
  - folhas;
  - chat compacto, "↓ novas", arrastar para responder, reações;
  - celular deitado;
  - player do app (D5: HLS da Kick com volta automática e botão para a Kick).

  Antes de mexer, ler `docs/empire-tv-sala-manual.md`: limites do plano
  gratuito, nada por pessoa a cada poucos segundos lendo a sala inteira no D1.
  Também na 1d: o **sininho** (pendência P2 da 1c) e o "Lembrar" dos Próximos eventos.
  `tv.tsx` usa a camada antiga de histórico: migrar para `useHistoryOverlay`
  antes de misturar (ver "Limites conhecidos" no manual).
- **2 — Charts:** Ao vivo vira o painel do Catálogo, `ChartPlaylist` (só tela),
  Compartilhar para o Feed/Stories (6.22). Nenhuma mudança de backend nem de cálculo.
  Também: o "3ª semana no topo / ▲ 2" do Global 100, a linha "Playlists ao vivo"
  nas boas-vindas e o Compartilhar no ⋯ do player (P9 da 1c).
- **3 — Catálogo e Fórum:** Catálogo como a imagem 2 do dono (Início / Buscar /
  Biblioteca, **sem caminhos repetidos**), `PaginaLancamento` (tópico novo), Fórum
  na barra, `/meus-lancamentos`.
- **4 — Social:** D1 do Social e migração, paginação, "Interagindo como", perfil
  único, configurar perfis, Repostar, Seguir, seguidores calculados, abas que não
  funcionavam, Compartilhar, saída do Mensagem. O visual do protótipo inclui:
  - título "Social";
  - seletor de artista com "Redes ▾";
  - abas Feed / Vídeos / Tá na Mídia;
  - stories;
  - posts.
- **5 — Modo claro:** migração das ~2.800 cores tela a tela, seção Aparência;
  inclui as cores fixas anotadas nas pendências da 1c.
- **6 — Limpeza:** telas e rotas antigas, `src/services/api.ts`, componentes sem
  uso (listar e confirmar com o dono antes de apagar).

## Desempenho e fluidez (pedido do dono em 2026-12-08)

> "Entender por qual motivo há uma lentidão ao carregar os tópicos do fórum. Quero uma mega correção em todos os
> pontos do app, pq o meu maior intuito é também deixá-lo fluido, garantir rapidez no carregamento e garantir a
> leitura gratuita que temos com os jogadores que temos."

Entra como **entrega própria (fase D)**, com plano, medição antes/depois e roteiros, igual às outras fases. Não é
"otimizar por palpite": cada correção precisa de **número antes e número depois**, medido pelos roteiros
(`scripts/navegador/medir-pedidos.mjs`, `tetos-2-3.mjs`) e pela medição de uso. Teto da leitura gratuita:
`docs/superpowers/specs/2026-11-27-orcamento-d1-e-requisicoes.md`.

### Achado 1 (08/12) — Fórum: os comentários vêm da PLANILHA, não do D1
`getCommentsController` (`backend/src/controllers/forumController.ts:1214`) chama
`carregarTodosComentariosProcessados()` (mesmo arquivo, linha 1148), que lê **4 abas INTEIRAS do Google Sheets**
a cada tópico aberto:

- `Comentarios_Musicas`, `Comentarios_MV`, `Comentarios_Albuns` e `Usuários` (a última só para a foto de perfil
  de quem comentou), todas com `readValues` da aba toda;
- depois filtra **em memória** pelo `topicId` — ou seja, lê tudo para devolver os comentários de um tópico;
- o único alívio é um cache **de 15 s em memória do isolate** (`COMENTARIOS_CACHE_TTL_MS = 15_000`,
  linha 38). Isolate do Worker é trocado com frequência, então na prática o jogador paga a leitura
  completa muitas vezes.

O que torna isso corrigível com pouco risco: **as três abas de comentários já estão espelhadas no D1**
(`backend/src/services/comentariosMusicasDbService.ts`, `comentariosVideosDbService.ts`,
`comentariosAlbunsDbService.ts`, com migração própria em `adminMigrarComentarios*D1Controller.ts`). O caminho de
leitura do Fórum simplesmente não usa esse espelho. Correção esperada: `getCommentsController` passa a ler do D1
**filtrando por tópico no próprio SQL** (e a foto de perfil sai de uma tabela/consulta por id, não da aba
`Usuários` inteira). Medir: tempo até o primeiro comentário aparecer e nº de chamadas ao Sheets por tópico aberto,
antes e depois.

### Plano da velocidade do Fórum (09/12) — fase 1 FEITA, 2 a 4 por fazer

Relato do dono: *"ao abrir um tópico do fórum ele demora MUITO pra carregar e às vezes até pede pra carregar de novo.
eu quero um site fluido, que eu clique e abra na hora as informações, como qualquer site normal."*

**Fase 1 — abertura instantânea (só cliente), feita no ramo `claude/dazzling-feynman-5chudz` (e4c1745):**
1. `useTopicoBeta` passou a usar React Query (`src/lib/forum/cacheTopico.ts`). Reabrir o mesmo tópico com os
   comentários: **~3 s → ~55 ms** (medido com o servidor atrasado em 3 s).
2. A linha da lista manda título, artista e capa junto (`src/lib/forum/previaLancamento.ts`): o cabeçalho desenha
   no toque, sem esqueleto.
3. O pedaço de JavaScript da página é pré-carregado no ócio e o `<Suspense fallback={null}>` virou casca de verdade
   (`EsqueletoLancamento`). Acabou a tela sem nada entre o toque e o pedaço chegar.
4. Pré-busca no apertar só com mouse/caneta (no dedo, `pointerdown` também é começo de rolagem — pré-buscar ali
   gastaria uma leitura de verdade por arrastão).

Checagens novas: `scripts/tela-cheia-sem-espera-branca.test.ts` (tela cheia por `lazy` não pode esperar em branco) e
`scripts/navegador/forum-abre-na-hora.mjs` (com servidor lento, o que a pessoa vê 700 ms depois do toque). As duas
provadas por mutação e no `conferir-tv.sh`.

**Fases 2 a 4 (não começadas, dependem do OK do dono):**
- **2 — servidor:** tirar a condição `linhasD1.length > 0` do caminho de leitura, juntar os 5 saltos em série numa
  consulta só e pôr `Cache-Control` + cache de borda. É aqui que mora a demora de verdade (Achado 1 acima).
- **3 — limpeza:** tirar as 3 abas antigas do Sheets e o `getSemanasPorCodigoUnicoEdicaoCharts` do caminho de leitura.
- **4 — catraca:** teto automático de pedidos/tempo para a rota do tópico, como `tetos-2-3.mjs` faz com as outras.

### Fórum 100% "D1 primeiro" (11/12) — NO AR, com os 4 consertos do dia

**Estado: as 9 abas estão `on` e carregadas** (Musicas 917, Comentarios_Musicas 1.352,
Comentarios_Albuns 193, Albuns 109, Extra_Musicas 80, Extra_Albuns 20 + as 3 de vídeo).
Fila de backup escoando normal. Depois da carga foram precisos 4 consertos, todos no ar:

| Commit | O que era |
|---|---|
| `25e0e20` | `CREATE INDEX` da coluna `chave` rodava antes do `ALTER` que a cria: derrubava o lote e o painel de admin inteiro (`no such column: chave`, offset 89) |
| `6e8b144` | Estado de cada aba custava uma ida ao D1 em série; `garantirTabelas` virara 3 idas. Agora 1 e 1 |
| `b4c5c4d` | Atividade recente lia 4 abas INTEIRAS a cada 60 s por tela aberta (~2.500 linhas, ~3,7 mi de linhas/dia por tela, contra cota de 5 mi) |
| `af0d302` | **503 ao abrir tópico de música**: id pedido com prefixo (`musicas_musica_123`) não casava com `id_topico`, caía no caminho normal (5 abas inteiras) e estourava a CPU |

Ainda no Google (decisão do dono pendente): **publicar comentário** lê a aba `Usuários` inteira e a
`EDIÇÃO CHARTS` inteira e grava no `REGISTRO`. É o que falta para comentar não depender do Google.
`EDIÇÃO CHARTS` não pode ir pro D1 (é cheia de fórmula) — o caminho seria um índice só do que o
Fórum precisa dela.

Pedido aberto do dono (11/12), ainda sem desenho: **progresso real em todo envio** — porcentagem e
etapa ("Preenchendo planilha") refletindo o que o servidor está fazendo de fato, só nos envios.
Hoje `Gestao.tsx` já tem texto de etapa e porcentagem real no upload de vídeo; o comentário não tem
nada, e a espera dele é toda dentro do servidor (exigiria a resposta vir em pedaços).


Pedido do dono, outra vez e sem rodeio: *"tudo do fórum deve ser d1 primeiro, o google sheets é apenas um backup
que recebe os dados... eu preciso que a leitura seja no D1, pra comentários, dados dos tópicos, tudo."*

Isso é exatamente o que a spec `2026-11-18-catalogo-d1-primeiro-design.md` aprovou e **nunca foi construído além da
fase 1 (vídeos)**: música, álbum e material extra continuavam com a planilha mandando (o app gravava nela e o D1
era uma cópia atrasada). Três commits fecham o código:

1. **As 6 abas do Fórum entram no porteiro** — `Musicas`, `Comentarios_Musicas`, `Albuns`, `Comentarios_Albuns`,
   `Extra_Musicas`, `Extra_Albuns` (`ABAS_D1_PRIMEIRO_FORUM` em `porteiroD1.ts`). `planilha_virtual` ganhou a
   coluna `chave` + índice e uma regra de coluna-chave por aba (`CHAVE_POR_ABA`), que é como o tópico pega só as
   suas linhas de comentário em vez da aba inteira.
2. **Com a aba ligada, a leitura do Fórum vem da planilha virtual** (`abaEhD1Primeiro`), o espelho
   `abas_espelho` para de ser escrito/lido e caem a marca de confiança e a marca de "tópico incompleto" — a lista
   do D1 é completa por construção, então a resposta sai sempre com `fonte: "d1"` e o app não pede a reserva.
3. **O selo de semanas do álbum** (EDIÇÃO CHARTS ÁLBUMS) saiu do caminho do pedido: mapa de 30 min no KV com prazo
   de 1,5 s. EDIÇÃO CHARTS e EDIÇÃO CHARTS ÁLBUMS ficam de fora do "D1 primeiro" — têm fórmula dentro.

**O que falta, e só o dono pode fazer:** publicar e rodar a carga aba por aba (`POST /api/admin/d1primeiro/carregar`
com `{"aba":"..."}`, só admin). A carga recusa sozinha se achar fórmula na aba, se a fila de backup tiver item
pendente ou se a cópia não bater célula a célula com a planilha — e `GET /api/admin/d1primeiro/status` mostra o
estado, a fila e as linhas de cada aba. Ordem sugerida (da menos arriscada para a mais):
`Extra_Albuns` → `Extra_Musicas` → `Comentarios_Albuns` → `Albuns` → `Comentarios_Musicas` → `Musicas`.
Para voltar atrás: `POST /api/admin/d1primeiro/desligar` (espera a fila esvaziar, confere a planilha e só então
devolve a aba para o Google).

**Ainda não é D1 primeiro no Fórum** (fica para a próxima entrega, decisão do dono):
- **REGISTRO** (o ponto do comentário) — mora em OUTRA planilha, e comentar hoje depende de ler a EDIÇÃO CHARTS
  inteira + ler/gravar/reler a aba REGISTRO. É o que falta para comentar nunca mais depender do Google.
  **Respondido pelo dono em 12/12:** a aba é **limpa toda semana** por gatilhos do Apps Script deles, e o
  preenchimento é **individual por jogador, feito pelo app, acrescentando linha e nunca sobrescrevendo**. Ou seja:
  o Apps Script MEXE na aba (limpa), então qualquer plano de D1 primeiro ali tem de conviver com a limpeza semanal.
  Medido no mesmo dia: a aba tem conteúdo de B até J (E = `VALOR`, H/I/J auxiliares), nada depois da última linha
  escrita e nada à direita de J; hoje são ~31 linhas, porque a limpeza semanal mantém a aba curta.
  **Estreitar a leitura de `gravarLinhaRegistro` para `B:D`** (como `tvController.ts:613` já faz com `"B:B"`) é
  seguro pelos dados de hoje — **o dono decidiu em 12/12 NÃO mexer nisso por enquanto**, e por isso a leitura sem
  faixa segue registrada como dívida herdada em `scripts/navegador/leituras-sem-faixa.json`.
- `Usuários` (nome oficial de quem comenta) — fora do caminho de leitura (mapa de 30 min no KV), mas ainda é uma
  leitura do Google ao publicar um comentário.
### Investigação 2 (10/12) — Fórum: lento, "sem dados" e sem a fluidez de "clica > carrega tudo"

> Pedido do dono (10/12): "os motivos pelos quais o fórum ainda é lento, às vezes apresenta 'sem dados'
> e pq não é fluido como qualquer site que clica > carrega tudo?" — com skills de **debug, UX, UI e
> desenvolvimento**, dentro do **modo econômico**.

**Regra desta investigação (vale para qualquer IA):** primeiro a CAUSA, depois o conserto. Nada de
"otimizar por palpite" — é a mesma regra do cabeçalho desta seção, e aqui ela é explícita porque os três
sintomas têm cara de performance mas podem ter causas diferentes (um deles é de UX, não de velocidade).
Processo: `superpowers:systematic-debugging`, Fase 1 (causa raiz com evidência) e Fase 2 (comparar com o
que funciona) ANTES de qualquer Fase 4 (conserto). Toda afirmação cita `arquivo:linha` ou saída de
comando; onde não houver evidência, escreve-se "não verificado".

**Os três sintomas, separados de propósito:**

1. **Lento** — quanto tempo, onde o tempo vai, quantos pedidos por abertura, quais em cascata.
2. **"Sem dados"** — suspeita principal: consulta que FALHA cai no mesmo estado visual de lista VAZIA.
   Se for isso, é bug de tratamento de erro disfarçado de tela vazia, não lentidão. Verificar também
   `backend/src/services/forumD1Incompleto.ts` (o nome sugere dado incompleto no espelho do D1) e
   `retry: false` nas consultas.
3. **Não é fluido ("clica > carrega tudo")** — é pergunta de **UX e arquitetura**, não de velocidade:
   o dado só começa a ser buscado DEPOIS do clique (sem prefetch), o esqueleto tem altura diferente do
   conteúdo (pula layout), cada aba busca do zero em vez de reaproveitar cache, a rolagem se perde ao
   voltar, `<Suspense>` com caixa vazia. Cada um precisa ser confirmado ou descartado com evidência.

**Diagnóstico (quatro blocos, com evidência) em `.superpowers/sdd/diagnostico-forum.md`:**
A "sem dados" (caminho exato até o texto na tela) · B lentidão (cascata de pedidos, custo por rota, usando
`scripts/navegador/custo-servidor.json`: campos `ms`, `d1`, `sheets` e `inteiras`) · C fluidez (a sequência
real que o jogador vê entre o clique e o conteúdo) · D o que é limite do plano gratuito, o que é escolha de
implementação e o que exigiria mudar arquitetura — é isso que permite ao dono decidir.
Fecha com no máximo 5 hipóteses ordenadas, cada uma com **como provar**. Hipótese sem forma de provar
não entra.

**O que já se sabe antes de medir** (e que já explica parte do sintoma 1): o **Achado 1 (08/12)** acima —
abrir um tópico lê **4 abas INTEIRAS** do Sheets, com cache de só 15 s por isolate, enquanto o espelho no D1
já existe e não é usado. Esse achado continua **em aberto**: a fase D o levantou e não o corrigiu.

**Economia (modo econômico):** a investigação roda em agente de leitura só, sem subir servidor, sem build e
sem navegador (um construtor pode estar usando os dois) — nada de token gasto em conferência durante o
diagnóstico. Saída longa vai para arquivo; só as hipóteses entram no contexto. O conserto vem depois, em
entrega própria com plano, número antes/depois e roteiro, e **só com o OK do dono**.

**Decisão do dono (10/12): "termine e emende".** O conserto do fórum NÃO interrompe a fase 4 do
Social: termina-se a E2/E3 e emenda-se o fórum logo em seguida, como entrega própria.

**Causa raiz PROVADA (10/12), com o DevTools do dono** — ver `docs/superpowers/2026-12-10-diagnostico-forum.md`,
Achados 6 e 7. `GET /api/empire-play/forum/musicas/...` devolve **503**; a música TEM áudio. A tela
converte a falha do servidor em "Sem áudio no catálogo" (afirmação falsa sobre o catálogo) enquanto,
na mesma tela, os comentários relatam a falha corretamente. O 503 é, com toda a probabilidade, o erro
**1102** da Cloudflare ("Worker exceeded resource limits") já documentado em `forumController.ts:32`,
visto ao vivo em 2026-10-07 e apenas paliado com cache de 15 s por isolate — cujo custo CRESCE com o
histórico de comentários, por isso volta e piora.

**Duas camadas, independentes, nesta ordem:**
1. **Honestidade da tela (barata, primeiro):** falha nunca vira afirmação sobre o catálogo. "Tocar"
   desabilitado + "não deu para carregar · tentar de novo", com o motivo FORA do botão (a frase longa
   dentro do botão com `truncate` também viola a regra permanente de UI do CLAUDE.md). Não conserta o
   503 — acaba com a informação falsa.
2. **Causa real:** tirar a leitura de abas INTEIRAS e a remontagem de ~2000+ objetos do caminho do
   tópico, usando o espelho dos comentários no D1 **com filtro por tópico no SQL**. É o **Achado 1
   (08/12)** acima, levantado pela fase D e ainda em aberto. Sem isso, o 503 volta.

Medir antes/depois: nº de leituras de planilha por tópico aberto, nº de pedidos da página (o dono
mediu **99 pedidos / 4,7 MB** nesta tela) e ausência de 503 sob uso concorrente.

**Skills por frente** (o dono pediu as quatro, nominalmente):
`superpowers:systematic-debugging` (causa raiz) · `superpowers:test-driven-development` (o teste que falha
primeiro, para cada hipótese confirmada) · UX/UI: `docs/beta-fundacoes.md` + `frontend-design:frontend-design`
para os estados de vazio/carregando/erro e a fluidez percebida · `superpowers:verification-before-completion`
antes de dizer que melhorou (número medido, não impressão).

### Fase 4b (decidida em 10/12) — "Social único": fundir o desenho de um app de referência

O dono mandou `https://github.com/rrdhoi/SocialMediaApp` (app Flutter, 17 arquivos Dart, MIT;
o **desenho** é creditado no README a um autor do Dribbble) dizendo que gostou do layout e
quer mesclar com o Social de hoje, "formando um menu social único e jamais visto".

Protótipo da fusão: **`docs/superpowers/prototipos/2026-12-10-social-unico.html`** (abre sozinho,
sem servidor; tem botão "Social de hoje" × "Social único" para comparar).

O que o protótipo decidiu, com o motivo:

- **Nada de paleta nova.** O roxo da referência (`#7D50F0`) e o do Empire (`#957AF8`) são quase o
  mesmo matiz, e os verdes também. O que separa os dois é claro × escuro — então a fusão é
  tradução para o escuro, não troca de identidade. Poppins ficou de fora: a voz tipográfica é a
  do app (Inter, título em itálico).
- **O trilho vertical de ações já existe no app**, só que na aba Vídeos (`.reel .side`). A fusão
  promove um padrão do próprio app para o feed inteiro, em vez de importar um estrangeiro.
- **Um esqueleto de cartão, duas densidades:** `alta` (foto inteira, estilo referência) quando o
  post tem imagem ou vídeo; `rente` (texto) quando não tem — porque o Empire tem post de texto,
  Twitter com música anexada, carrossel e Blackout, que um cartão foto-primeiro não carrega.
- **A pílula de identidade vira a espinha da tela**, não enfeite: é ela que responde "em nome de
  quem eu estou agindo", a pergunta mais perigosa num jogo em que um jogador tem vários artistas
  em várias redes. Anel colorido pelo artista, rede marcada no avatar, e as recusas de perfil de
  mídia explicam o motivo em vez de falhar caladas.
- **Não copiado de propósito:** a barra de navegação flutuante (o app já tem a casca de 5 abas);
  os círculos de ação com branco a 50% (não garantem AA sobre foto arbitrária); os alvos de 40 px
  (a regra é 44); a fileira de abas de largura fixa (viraria texto cortado — a regra do CLAUDE.md
  proíbe); as fotos do Unsplash e a fonte da referência.

**Decidido pelo dono em 10/12: "Fase própria".** Nada disto entra na fase 4, que segue como está
(casca e Feed do Beta com desenho de lista). A 4b começa quando a 4 estiver no main.

Com isso já valem, sem precisar perguntar de novo:

1. **Direito de uso.** Código MIT ≠ licença do desenho. A fase pega a estrutura e não a pele —
   nada de copiar cor, fonte, foto ou ícone da referência. Copiar a tela 1:1 seria usar o
   trabalho de outra pessoa.
2. **Só no Beta.** A versão anterior não muda um pixel — é a rede de rollback.
3. **Não mexe no backend do Social.** D1, paginação, repostar e seguir já são da fase 4; a 4b é
   trabalho de UI: cartão de duas densidades, trilho de ações, pílula de identidade, grade alta,
   perfil único, folha de comentários e os roteiros de conferência de cada um.

**Quando começar, o processo de sempre:** ler este arquivo e `docs/beta-fundacoes.md`,
brainstorming, plano escrito em `docs/superpowers/plans/`, e o OK do dono antes de construir. O
protótipo já responde boa parte do brainstorming — ele tem, nas próprias notas, o que veio de
cada lado, o que foi recusado e por quê, e os quatro testes de mesa (voltar camada por camada,
trocar quem age, duas densidades, vazio honesto).

### Estado da fase 4b — no main em 13/12 (merge `55660ff`)

**Fechamento (13/12).** O dono viu as 11 capturas "anterior | Beta"
(`scripts/navegador/saida/lado-a-lado-4/social4b-*.png`, legendas em
`scripts/navegador/legendas-4b.json`) e disse "pode". Conferência que autorizou: esteira
`conferir-tv.sh` inteira em **TUDO OK** (77 etapas) e, sobre o **resultado do merge**, a parte sem
navegador de novo em **TUDO OK** (39 etapas) — a árvore do merge ficou idêntica à da branch, então
as etapas de navegador valem para ela. O `main` tinha andado um commit (`83e034a`), que era o mesmo
trabalho do painel da virada do Social já na branch (`5fe1d71`): o merge entrou sem conflito.
A branch levou junto o **painel de admin da virada do Social** (Gestão › Empire TV).

**Três coisas ditas ao dono no fechamento, nenhuma impeditiva:** `/social/perfis` mudou em 4 pontos
também na versão anterior (regra de não cortar texto com "…", vale nas duas versões); sobrou a
pendência Minor do esqueleto do cartão (círculos `bg-superficie-2` sobre `bg-superficie-2`, quase
invisíveis); e o pedido novo do dono em 13/12, o **liquid glass junto com o unslop**, está
registrado em "Depois de tudo no main".

**Retoques pedidos pelo dono em 13/12, depois da 4b no main** (branch `claude/dazzling-noether-66zne0`):

1. ✅ **Coração das curtidas reais torto** (print do dono). Era "♥ 9" em linha no trilho em pé: o par ficava
   centrado, mas o coraçãozinho saía 4,7 px à esquerda do coração grande (341,8 contra 346,5). Agora é ícone
   no eixo e número embaixo, como os outros. Commit `c514640`; checagem automática no bloco `trilho` do
   `social-4b.mjs` (centro X de todo ícone do trilho em pé tem de bater, tolerância 0,6 px).
2. ✅ **A legenda nasce EMBAIXO da imagem** (feito em 13/12). No cartão alto a legenda saiu de cima da foto e
   vive no chão do cartão, aberta ou fechada; por cima da foto ficou só a linha do autor, e o véu escuro
   (`veu-midia-gradiente`) caiu de `h-[70%]` para `h-[32%]` da altura da mídia — era ele que comia a imagem.
   Sumiu o salto por portal (`destinoAberto`/`chao`). Trava nova no bloco `legenda` do `social-4b.mjs`: a
   legenda FECHADA também tem de ficar fora da caixa da mídia. Rodado: `social-4b` inteiro, 904/904.
   **Atenção à história do Git:** essa mudança de código está dentro do commit `1171ece`, cuja mensagem fala
   só de documentação — um `git add -A` a varreu junto. A correção da história foi bloqueada pelo ambiente
   (reescrever o que já subiu), e a branch foi devolvida ao estado publicado para não ficar divergente.
   Se for preciso achar o diff da legenda, é o `1171ece` (arquivos `PostCard.tsx` e `social-4b.mjs`).
   Pendente de gosto do dono: o véu em 32% pode ir para 24% ou 40% se ele achar pesado numa foto real.

   Pedido original (para registro):  Palavras dele: *"quando clica em 'mais' é que
   o texto cai e fica mais bonitinho. acho que o texto padrão deveria cair também, mesmo sendo curto"*, e
   antes: *"a imagem das postagens ainda está sendo coberta pelas informações ao redor... tem imagem que tá
   sendo cortada quase toda por causa do texto"*. Hoje (`PostCard.tsx`, ramo `alta`) a legenda fica dentro do
   bloco `data-sobre-midia`, por cima da foto, e só vai para o chão do cartão (`destinoAberto={chao}`) quando
   abre no "mais". O que fazer: a legenda passa a viver no chão SEMPRE; por cima da foto fica só a linha do
   autor; e o véu escuro (`veu-midia-gradiente`, hoje `h-[70%]` da altura da mídia) encolhe para o tamanho
   que a linha do autor pede — é ele que faz a foto "sumir". Mexe na `LegendaExpansivel` (o modo `sobreMidia`
   e o salto para o chão talvez saiam de cena), nas asserções do bloco `legenda` do `social-4b.mjs`
   (inclusive "o topo do cartão não se move ao abrir/fechar") e nas cenas de captura. Mostrar antes/depois ao
   dono antes de fechar.
3. ⏳ **"Explorar" no lugar de "Redes"** (pedido do dono em 13/12, com print do app e uma referência de grade
   estilo Instagram). Hoje, só na aba Feed, existe o botão `Redes ▾` (`SocialBeta.tsx` linha ~236, folha em
   `FolhaRedes.tsx`: Todas · Instagram · Twitter · TikTok). Palavras dele: *"ao invés do botão 'Redes' e o
   filtro que ela traz, poderia ser o 'Explorar', que quando a pessoa clica, vê todos os posts mais recentes
   alocados aleatoriamente como um grid, igual o que o Instagram faz"*. Perguntas a resolver no brainstorming,
   antes de qualquer código: o filtro por rede some de vez ou vai para outro canto (hoje é a única forma de
   ver só Instagram/Twitter/TikTok)? "Aleatoriamente" é ordem embaralhada ou tamanhos variados de célula como
   no Explorar do Instagram (e, se for, a grade alta da aba "Tá na Mídia" já resolve metade)? Entram posts sem
   foto? De onde vêm os posts (o feed hoje é paginado; uma grade pede outra chamada ou a mesma com mais
   páginas) e quanto isso custa no plano gratuito? Abre como aba, como folha por cima ou como tela própria
   (regra do voltar)? Referência que ele mandou está só no chat — pedir de novo se sumir.
   **Respostas do dono (13/12), já dadas:** o filtro por rede **some** ("não acho necessário"); entram
   **só posts com foto, do Instagram** ("no instagram só entra com foto"); **post sem foto não entra**;
   **cuidado para os Stories NÃO entrarem** na grade; células de **tamanhos variados**, ou o arranjo que
   servir melhor (decisão de desenho fica comigo, com captura antes); e **abre como folha**
   (`useHistoryOverlay`/`Folha`, com entrada própria no histórico — regra do voltar).
   **Ampliação do dono, ainda em 13/12:** *"pode trazer os vídeos sim, contanto que dê pra exibir uma imagem
   do vídeo pelo menos (então pode inserir tiktok também) (...) e o mínimo de leitura possível pra não
   impactar nas leituras diárias."* Então entram **Instagram e TikTok**, vídeo incluído (o quadro vem do CDN
   do Google, de graça — nunca um `<video>`, que passaria pelo nosso Worker).
   **✅ Feito em 13/12**, branch `claude/dazzling-noether-66zne0`. Desenho aprovado pelo dono:
   `docs/superpowers/specs/2026-12-13-explorar-design.md`; plano:
   `docs/superpowers/plans/2026-12-13-explorar.md`; manual:
   `docs/beta-fundacoes.md`, seção "Explorar". Custo medido: **75 linhas por página de 30** (≈66 mil
   aberturas/dia no teto gratuito), contra 798 da forma ingênua.
4. ⏳ **Liquid glass junto com o unslop** — registrado em "Depois de tudo no main".

**Próxima fase: 5 — Modo claro** (depois dos retoques acima).

### Como a fase foi construída (12/12)

Branch `claude/dreamy-mayer-mxl314` (sai do merge-base `8bfc98c`). Plano:
`docs/superpowers/plans/2026-12-12-fase-4b-social-unico.md`. Manual das peças e das 5 regras que a
fase fixou: `docs/beta-fundacoes.md`, seção "Fase 4b — Social único".

As respostas do dono (P1–P5, 12/12) viraram as regras R6–R10 do plano: a tela do post entra (R6), a
folha "Quem curtiu de verdade" entra (R7), Seguir continua no cartão mas pequeno (R8), o jogador
escolhe o enquadramento da foto — Quadrado, Retrato, Alto — em vez de 9:16 forçado (R9), e o logo
aparece inteiro (R10). Pílula de identidade e "+" de publicar ficam DENTRO da tela, numa barra
grudada (sem botão flutuante), que foi a forma de respeitar UX que ele pediu.

Tasks 1 a 11b feitas (lógica do cartão, trilho de ações em vidro, legenda expansível, cartão de duas
densidades, barra de identidade, grade alta, perfil único, folha de comentários, folha de curtidas
reais, tela do post, proporções do recorte e os Vídeos no computador). A 11b nasceu de um pedido do
dono no meio da fase, com print: no computador a aba Vídeos ocupava a tela toda e cortava o vídeo —
agora o vídeo aparece inteiro num palco 9:16 centrado com as ações ao lado, como a página do TikTok
no navegador; no celular nada mudou.

Conferência rodada por mim (não aceitei relatório de construtor):

- `scripts/navegador/social-4b.mjs`: `identidade` 124/124 (320, 390, 768, 1300);
  `trilho,legenda,cartao,grade,perfil,comentarios` 493/493; `post,curtidas` 255/255; `recorte` 35/35;
  `videos-largo` 30/30 (390, 1300, 1893).
- `scripts/navegador/social-4.mjs` (a fase 4 continua de pé com o desenho novo): 197/197.
- `bun test` dos 4 arquivos de unidade da fase (cartão, sem "…", cor por artista, recorte): 46 testes, 0 falha.
- `bun scripts/medir-custo-servidor.ts --conferir`: nenhuma das 74 rotas ficou mais cara.
- `bun scripts/cor-sem-token.ts --conferir`: `styles.css` limpo, nenhuma classe de cor nova sem token.
- `bunx tsc --noEmit`: só o erro antigo de `adminAlbunsD1Controller.ts` (não é da fase).
- **A versão anterior continua idêntica**: `social-pecas-antigas.mjs` com `VERSAO=anterior` fechou em
  TUDO OK (150 asserções), comparando pixel a pixel contra a base `8bfc98c` em 320, 390 e 1300 —
  inclusive a moldura de recorte, estado novo que eu acrescentei porque a fase mexeu no
  `ImageCropModal.tsx`, que as duas versões usam (0 px diferentes nas três larguras).
- `anterior-igual.mjs` (`/social`, `/social/perfis`, `/acervo`, jogador e admin, 390 e 1300):
  **idêntico em `/social` e `/acervo`**. Em `/social/perfis` ele acusa 4 px e duas linhas de HTML
  (`truncate` → `break-words` em "Selecionar do dispositivo" e "Salvar") — **esperado**: essa rota
  não tem versão anterior, ela renderiza sempre a tela do Beta (`ConfigurarPerfis`), e a troca veio
  da regra permanente de não cortar texto. Quem quiser a prova limpa roda sem essa rota.
- Auditoria (`tv-beta-auditoria.mjs`) das seis telas novas da 4b em 320, 390, 1300 e nos dois
  deitados: **121/121**, sem exceção nova.

Pendências (Minor, anotadas em vez de corridas no fim da fase):

- O esqueleto do cartão (`EsqueletoCards`, `FeedBeta.tsx`) desenha os três círculos do trilho em
  `bg-superficie-2` dentro de um bloco `bg-superficie-2`: eles não aparecem enquanto o feed carrega.

Falta para fechar: as capturas com legenda para o dono olhar
(`CENAS=social4b-... node scripts/navegador/lado-a-lado-4.mjs`, 11 cenas novas, incluindo
`social4b-videos-largo` em 1300 px) e o **OK dele antes de juntar ao main** — a branch também leva o
painel de admin da virada do Social (`PainelSocialD1`, commits `6940ba4`, `583428f`, `5fe1d71`), que
foi feito aqui no fim da fase 4 e ainda não está no main.

### Estado da fase D (atualizar ao fim de cada entrega)
**D-I fechada (08/12)** — Tasks 1 a 4. O que existe agora:
- **Medidor de custo por pedido** (`backend/src/services/medidorCusto.ts`, cabeçalho `x-custo`, chave
  `medicaoCusto.enabled` no KV `home-config`, desligada por padrão e **nunca esperada** no caminho do pedido).
- **Medição por rota** (`bun scripts/medir-custo-servidor.ts`): 50 rotas de caminho de jogador, com a aba e a
  faixa de células de cada leitura. `--gravar` grava o "antes"; `--conferir` roda no `conferir-tv.sh` e **reprova
  rota que fique mais cara**. Os roteiros de navegador NÃO servem para isso (respondem `{}` a todo `/api/*`).
- **Inventário das leituras**: `docs/superpowers/specs/2026-12-08-inventario-leituras.md` (achados A1 a A6, tabela
  das 50 rotas, ordem sugerida da D-II).
- **Sino no D1** (Task 2): `/api/notificacoes` de 1 leitura da aba inteira para 0 (2 consultas por índice), com
  `migrar` → `ligar` (recusa se as contagens não baterem) → `desligar` instantâneo.
- **Fórum** (Task 3): a aba `Usuários` saiu do caminho do tópico (um mapa `id -> foto` só, invalidado por quem
  troca a foto — na D-II ele foi para o KV, 30 min); as abas de comentários passaram de `A:ZZ` para `A:G`/`A:H`.
- Tabela antes/depois, regras e limites: `docs/beta-fundacoes.md`, seção **"Fase D — Desempenho e fluidez"**.

Números: **62 → 61** chamadas ao Google nas 50 rotas frias (59 com as duas viradas de estado ligadas), e **28 das
50 ainda leem aba de comprimento inteiro** — é o que a D-II ataca, por impacto medido. O achado 1 abaixo saiu
menor do que parecia: ver "Limites conhecidos (D-I)" no manual (os espelhos de comentário de música e álbum não
guardam a linha da planilha e são incompletos por construção, então trocar a fonte mudaria a resposta e poderia
esconder comentário).

**D-II fechada no essencial (08/12)** — Tasks 5 a 11, mais a rota do tópico do Fórum que o dono pediu no meio da
entrega (deu 503 em produção: "IT'S OVER", "Theatrical"). O que existe agora:
- **Cache compartilhado no KV** (`backend/src/services/cacheKv.ts`): valor pronto válido para TODOS os isolates,
  TTL de 30 min (`TTL_CACHE_COMPARTILHADO_S`) porque o plano gratuito dá 1.000 **gravações** de KV por dia — a 10
  min, sete chaves já encostam no teto. Regra: quem precisa de dado fresco **invalida**, não encurta o TTL.
- **Invalidação automática por aba**: índice estático `DERIVADOS_POR_ABA` em `cacheKv.ts`, consultado pelo
  `invalidateReadCache` do `googleSheetsService` — único ponto por onde toda escrita passa. Nenhum caminho de
  gravação precisa lembrar de invalidar nada. Teste estático reprova se o gancho sair.
- **Premiações, Acervo e Empirefork** no KV; **catálogo** (`/musicas`, `/albuns`, `/playlists`) lendo o espelho
  `musicas` do D1 com cache de 60 s por isolate, invalidado em `buildMusicaUpsertStatement`.
- **Rota do tópico do Fórum**: semanas no chart (2 faixas de 5.000 linhas) e mapa de fotos (aba `Usuários`
  inteira) saíram do cache por isolate para o KV; abas de comentário de `A:ZZ` para `A:H` (comparador prova
  comentário idêntico campo por campo); caminho rápido do álbum parou de ler a aba `Albuns` da planilha.
- **Bug latente corrigido**: `lancamentos-recentes` devolvia tela vazia quando o espelho do D1 estava vazio, em
  vez de cair na planilha.
- **Task 10** (teto gratuito): seção 8 nova em `2026-11-27-orcamento-d1-e-requisicoes.md` — sino de ~15.000 para
  ~5.000 pedidos/dia, KV em 38% do teto de gravações, D1 em 11% das 5M linhas. Nenhum teto estourado a 500
  jogadores/dia.
- **Task 11** (Social): medido, **5 leituras de aba inteira e 0 D1**. É a entrega E1 da **fase 4**; a fase D não
  repete o trabalho dela.
- **Task 13**: catracas novas do `replace: true` com camada aberta e de cor sem token (`styles.css` com checagem
  dura, classes arbitrárias do Tailwind em catraca por arquivo).

Números da D-II: `/awards/todos` e `/acervo/revistas` vão a **0** leituras com o KV morno; `/forum/musicas/:id`
de **5 para 4** frio e **2** morno; `/forum/videos` e `/forum/albuns` de **3 para 2**. Catraca de leitura sem
faixa: **200 → 199**.

**Bloco do navegador FECHADO (08/12)** — item 1 da lista abaixo, feito: `bun run build` nas duas pastas, `:8799`
(app) e `:8796` (base da fase D, worktree novo em `/home/user/base-faseD` no merge-base `0e56c0a7`), e o
`conferir-tv.sh` inteiro. Resultado:
- **`anterior-igual`: 0 diferença nas 5 etapas, 68 combinações** (rota × largura × perfil), contra a base CERTA —
  `/tv`+`/`+`/perfil` (12), sino aberto (12), sala fixa (4), catálogo+charts+fórum (36), fórum `?id=` com o estado
  do Beta lento (4) — mais a prova do mecanismo. É a prova que faltava para o merge (decisão do dono, abaixo).
- **Padrões trocados**: `BASE_ANTERIOR` vai a `:8796` e `BASE_SALA` passa a apontar para a MESMA base — a sala fixa
  (`?sala=ao-vivo`) já existe em `0e56c0a7`, então uma base só serve às duas. As bases velhas (`c805f06` em `:8798`,
  `655e862` em `:8797`) provavam "idêntico à versão de duas fases atrás", não à de hoje. `laco.sh` documentado junto.
- **73 etapas, 1 reprova e ela não era código**: o `tv-beta-auditoria` deu 669/671 com um 500 num arquivo de
  `/assets/` — o `wrangler dev` morreu às 20:40 e o `laco.sh` o levantou em 2 s. Re-rodado sozinho: **674/674 OK**.
  Isso virou checagem automática (aprendizado 9 abaixo), não anotação.

**O que falta da fase D** (começar por aqui):
1. ~~**Bloco do navegador**~~ — FEITO, ver acima.
2. ~~**Task 12** (percepção de velocidade)~~ — FEITA (entrega **D-III**, 08/12). O achado: **11 das 18 telas do
   caminho de jogador ficavam com o miolo BRANCO aos 700 ms** com `/api/*` a 3 s — nem esqueleto nem texto. Causa
   única: `<Suspense fallback={<main className="min-h-[50vh]" />}>`, caixa vazia enquanto o pedaço (`lazy`) da tela
   chega. Peça nova `EsqueletoTela` (eager de propósito) em 10 lugares, todos no ramo Beta; **54/54** no roteiro
   novo `scripts/navegador/percepcao-d.mjs`, e versão anterior conferida depois (0 diferença). Duas checagens
   novas no `conferir-tv.sh`: o roteiro (o que a pessoa vê) e a catraca estática `bun scripts/suspense-vazio.ts`
   (pega a tela nova que ninguém pôs no roteiro; app inteiro em 0 caixas vazias). Tempo de cache do React Query
   por domínio já existia da fase 2+3 (`src/lib/consultas.ts`) — ver "Limites conhecidos (D-III)" no manual.
   Detalhes: `docs/beta-fundacoes.md`, seção **"Fase D — Entrega D-III"**.
**FASE D JUNTA AO MAIN (09/12)** — o dono autorizou o merge ("Merge, não mercê") e ele está feito:
`main` em `23cb711`, **fast-forward** da branch `claude/happy-volta-vwt27s`, ou seja a árvore do `main` é
idêntica bit a bit à que passou na conferência. A conferência que autorizou: `conferir-tv.sh` inteiro em
**TUDO OK, 58 etapas**, com uma repetição legítima (`meus-lancamentos-2-3`, servidor caiu no meio e a peneira
pegou) e as 5 etapas de `anterior-igual` em 0 diferença. Worktree `/home/user/base-faseD` removido e os
servidores do `laco.sh` parados.

Custou três conferências completas, e as duas primeiras reprovaram pela MESMA etapa sem ser regressão — daí
saíram quatro checagens novas (pré-voo dos servidores, controle de 5 pares do `anterior-igual`, subpasta de
artefatos por etapa, caixa+recorte dos pixels) e os aprendizados 14 a 18 abaixo.

**O que falta da fase D**, atualizado:
3. ~~**Task 14** (fechamento)~~ — FEITA. Capturas, tabela 8.5 do spec, cobertura e o merge, acima.

   Histórico do que a Task 14 pedia: capturas, auditoria, tabela 8 do spec e a **pergunta do merge ao dono**.
   **A prova que o dono pediu já existe** (08/12): `conferir-tv.sh` inteiro em **TUDO OK, 55 etapas, 0 reprova**,
   com as 5 de `anterior-igual` contra o merge-base `0e56c0a7` em 0 diferença. Falta só perguntar a ele.
   **Decisão do dono em 08/12, ao fim da D-II:** o merge ao main **espera o `anterior-igual` passar contra a base
   certa** (merge-base `0e56c0a7`) — ele perguntou se dava para juntar já, e a resposta foi esperar, porque a
   prova de "versão anterior idêntica" é exatamente a que faltava. Ou seja: rodar o item 1 desta lista, ver 0
   diferença, e só então juntar.
4. ~~**Revisão final de branch inteira**~~ — **GUARDADA PARA O FIM** (decisão do dono, 09/12: "deixa guardado
   pro final"). Não se perdeu: entra na **"Revisão geral do app inteiro"** em "Depois de tudo no main", que já
   pede fluidez, carregamento, economia e cache — os mesmos olhos, uma vez só, no app inteiro em vez de uma
   branch. O `finishing-a-development-branch` já rodou (merge feito, worktrees e servidores limpos).
5. ~~Limpar os worktrees e os servidores do `laco.sh`~~ — FEITO (09/12): `base-faseD` removido (status vazio,
   nada não commitado), `git worktree prune` passado, `:8799` e `:8796` parados. `base-anterior` e `base-sala`
   já não existiam (contêiner anterior descartado).

**Pendências nomeadas da fase D** (decididas, não esquecidas): espelho de `Comentarios_Musicas` no D1 (é do tamanho
da migração de álbuns; se o 503 voltar, é esse o próximo passo), `/api/busca` (3 abas por busca digitada; precisa
de ponto de invalidação no fluxo de publicação, que não existe), e `/social` (fase 4).

27. **Esqueleto não é "rápido": é a confissão de que não se levou nada junto.** A página do tópico mostrava
    esqueleto porque ninguém passava adiante o que a LISTA já tinha na mão (título, artista, capa — tudo já
    desenhado na linha que a pessoa tocou). Sempre que uma tela nova abrir por cima de outra, a primeira pergunta é
    "o que a tela de baixo já sabe?", e só depois "o que falta buscar". Virou checagem:
    `scripts/navegador/forum-abre-na-hora.mjs`.
28. **Catraca que aprova demais é catraca cega: `fallback={null}` tem dois significados.** A catraca
    `suspense-vazio` aceita `fallback={null}` porque para modal/portal é a escolha certa — e por isso deixou passar
    uma TELA CHEIA esperando em branco por segundos. Quando uma regra tem exceção legítima, a exceção precisa de
    uma segunda catraca que olhe só os casos em que ela não vale
    (`scripts/tela-cheia-sem-espera-branca.test.ts`), não de um alargamento da primeira.
29. **Enfeite com espera sem prazo é pane da tela inteira.** O tópico do Fórum tinha a música toda no D1 e mesmo
    assim abria vazio: o caminho esperava, SEM PRAZO, uma leitura da planilha que servia só pra decidir se podia
    dizer "a lista de comentários está completa". Duas regras saíram daí: (a) decisão que precisa do Google é
    calculada FORA do pedido (conferência de hora em hora grava a marca; o pedido só lê a marca); (b) no caminho de
    um pedido, tudo que não é o conteúdo essencial usa `comPrazo` com resposta padrão conservadora. Catraca:
    `scripts/forum-topico-custo.test.ts` abre o tópico com o Google travado em 20 s e exige a música na mão em
    menos de 2,5 s — e `expect(lidas).toEqual([])`, zero leitura da planilha.
30. **"Não deu para carregar" embaixo e "Sem áudio" em cima são o MESMO defeito.** Perdi uma rodada tratando falta
    de áudio como problema de dado (fui ao D1 conferir a linha, que estava perfeita). O botão só diz "Sem áudio no
    catálogo" depois que o pedido termina; com a mensagem de erro dos comentários logo abaixo, a leitura certa era
    "o pedido inteiro falhou", não "falta áudio". Ler a tela inteira antes de ir ao banco.

31. **O `wrangler dev` NÃO recarrega um `dist` trocado por baixo dele.** Em 12/12 (fase 4b) rodei a esteira depois de
    um `bun run build` novo e levei 20 asserções reprovadas, a página pedindo `/@id/virtual:...-dev-client-entry`
    (404) — nada disso era o código. Depois de todo build, **reiniciar o wrangler**
    (`pkill -f "wrangler dev -c dist/tanstack_start_app"`, que o `laco.sh` reergue). Virou catraca:
    `conferirServidorNoDist` (`comum.mjs`) compara o entry que a página pede com o `dist/client/assets` da pasta e
    para o roteiro com UMA mensagem clara (saída 2), em vez de deixá-lo reprovar por motivo falso.

32. **Relatório de construtor se verifica, sobretudo onde ele mexeu em produção.** O construtor da 4b entregou
    "213 OK / 1 FALHA" e foi honesto, mas duas coisas precisavam voltar: tinha mudado `useAcoesPost.ts` para aguentar
    uma resposta de curtir **sem** `likes` (a rota real sempre manda; o errado era o dado falso do roteiro) e tinha
    posto um portão de `IntersectionObserver` não pedido na mídia — que, de quebra, deixava a janela da mídia vazia
    durante a auditoria, o que faz asserção medir o que não carregou. Receita: diante de uma mudança de produção que
    nasceu de um teste, conferir **o contrato real** (o controller) antes de aceitar. E bloco escrito depois do
    componente (sem vermelho de partida) só vale depois de **prova por mutação** — quebrar de propósito e ver reprovar.

33. **`pkill` de servidor casa pela PORTA, nunca pelo caminho do `dist`.** O padrão óbvio,
    `pkill -f "wrangler dev -c dist/tanstack_start_app"`, casa com TODOS os servidores da máquina: o `-c` é
    caminho relativo e é o mesmo em qualquer pasta. Em 12/12 isso derrubou a base (:8798) no meio de uma
    comparação de 20 min com a versão anterior e fez 33 asserções reprovarem por conexão recusada — e eu
    ainda tinha passado esse padrão errado ao construtor. Virou ferramenta: `scripts/reiniciar-servidor.sh
    <porta>`, que casa `--port <porta>`, recusa portas sem laço (matar ali não traria o servidor de volta) e
    só devolve o controle quando a porta responde de novo.

34. **Arquivo compartilhado que a fase tocou pede estado de PIXEL, não só asserção de estrutura.** A 4b deu ao
    Beta a escolha de proporção dentro do `ImageCropModal.tsx`, que a versão anterior também usa. O roteiro provava
    "a versão anterior NÃO tem a fileira de proporções" (contagem de chips = 0) — verdade, mas estrutura não é
    aparência: o `ESTADOS_PIXEL` do `social-pecas-antigas.mjs` não tinha a moldura de recorte, então nada comparava
    o desenho dela ao da base. Entrou `['composer', 'recorte']` (anexa uma foto e compara a tela cheia). Receita:
    ao mexer num arquivo que as duas versões usam, conferir se existe um estado de pixel que ABRE aquela tela; se
    não, criá-lo antes de dizer que a versão anterior está provada.
35. **Exceção de auditoria tem de valer em qualquer base — e a base muda a cada fase.** A exceção `ganchos-r24`
    tirava os dois ganchos invisíveis do R14 só do lado DEPOIS, porque em 10/12 a base servida em :8798 era
    anterior ao R14. Na 4b a base passou a ser o merge-base da própria fase (`8bfc98c`), que já tem os ganchos: o
    ANTES ficava com eles, o DEPOIS sem, e a etapa `anterior-igual (Social, extração e peças)` reprovou em
    `/social?novo=1` nas 4 combinações — por causa da exceção, não do código. Receita: exceção que só NORMALIZA
    (ignora um gancho) se aplica aos DOIS lados; só exceção que descreve uma MUDANÇA aprovada é de um lado só. E o
    comentário do `conferir-tv.sh` diz a regra ("merge-base da fase em curso"), não um commit que envelhece. Virou
    checagem automática: `scripts/ganchos-r24.test.ts` (prova o que a exceção tira, prova que diferença de verdade
    continua reprovando e tem catraca de que o `anterior-igual.mjs` normaliza os dois lados).

### Aprendizados de processo da fase D (usar no plano seguinte)
1. **Medição de navegador não serve para custo de servidor.** `instalarRotas` responde `{}` a todo `/api/*`, então
   nenhum pedido chega ao servidor em roteiro nenhum. Medição de custo é **em processo** (`bun`, planilha e D1
   falsos). Quem planejar "roteiro que confere `x-custo`" está planejando algo impossível.
2. **O medidor tem de zerar TODOS os caches entre rotas.** Faltava zerar o cache curto por isolate: uma rota
   medida antes deixava o catálogo pronto para a seguinte e a seguinte saía barata sem motivo. Quatro rotas subiram
   no gravado quando isso foi corrigido — não era piora de código, era o número frio honesto aparecendo.
3. **Cache por isolate engana no Worker.** O isolate é trocado o tempo todo, então "60 s de cache" na prática é
   "quase todo pedido paga". Dado igual para todos vai para o KV; a conta que manda é a de **gravações** (1.000/dia),
   não a de leituras.
4. **Invalidação tem de ficar no ponto único de escrita**, não espalhada por quem lembra. Dois lugares assim
   apareceram nesta fase: `invalidateReadCache` (toda escrita na planilha) e `buildMusicaUpsertStatement` (toda
   gravação no catálogo). Registro dinâmico "cada controller registra a sua chave" **não** funciona: o isolate que
   gravou pode nunca ter carregado aquele controller.
5. **Comparador + prova de mutação, sempre nessa ordem.** Toda troca de fonte ou de faixa desta fase tem um teste
   que roda o código ANTIGO copiado literalmente e exige resposta idêntica, e em seguida uma mutação que prova que
   o teste reprova. Duas vezes a mutação "não aplicou" (indentação diferente do `sed`) e o teste pareceu
   não-vazio sem ser — conferir que a mutação de fato entrou no arquivo.
6. **`bun test scripts/` não é comando canônico.** Os arquivos com `mock.module` se atropelam quando rodam juntos
   (242 reprovas falsas). O canônico é `scripts/rodar-testes-isolados.sh`, que o `conferir-tv.sh` já chama.
7. **Teste que usa cache precisa zerar o cache no `beforeEach`.** O cache de 60 s do catálogo fez o primeiro caso
   responder pelos outros três — reprova que não tem nada a ver com o que o teste queria provar.
8. **Pedido do dono no meio da entrega entra como passo, não como fase nova.** A rota do tópico do Fórum virou
   quatro commits pequenos dentro da D-II, cada um medido e com catraca regravada.
9. **Comparar com a base velha não prova nada.** O `anterior-igual` rodava contra `c805f06`/`655e862`, bases de duas
   fases atrás: passar ali significava "igual à versão antiga", não "igual à versão de hoje". A base do
   `anterior-igual` é SEMPRE o merge-base da branch com o `main` (`git merge-base HEAD origin/main`), recriado por
   worktree a cada conversa nova — o contêiner é descartado, o worktree não sobrevive.
10. **Queda do servidor reprovando etapa de navegador agora é automática.** Numa conferência de ~1 h o
   `wrangler dev` cai e o `laco.sh` o levanta em 2 s; quem pega a janela falha por motivo que não é o código.
   Diagnosticar isso custou leitura do log do servidor à mão. Agora a peneira `servidor_caiu` do `conferir-tv.sh`
   reconhece a assinatura (500/`ERR_FAILED` em arquivo de `/assets/`, porta recusada) e **repete a etapa uma vez**;
   a peneira é estreita de propósito e tem prova própria (`scripts/checar-peneira-servidor-caiu.sh`, etapa do
   `conferir-tv.sh`, provada por mutação nos dois sentidos) — peneira larga aprovaria qualquer reprova, calada.
11. **Build e `bun install` das duas pastas em paralelo.** ~15 s cada, não ~2 min em fila; o worktree da base é
   `git worktree add /home/user/base-faseD <merge-base>` + `bun install` + `bun run build` + `scripts/laco.sh`.
12. **Checagem que mede tem de ser provada nos DOIS sentidos, e logo.** Três checagens desta conversa nasceram
   cegas e só a prova mostrou: a peneira `servidor_caiu` não casava com o log real da queda; a regra 2 do
   `percepcao-d.mjs` aprovava uma tela presa no esqueleto (comparava com a foto de antes de o pedaço `lazy`
   chegar, então o JavaScript chegando contava como "a tela andou"); e a catraca do `Suspense` vazio contava 47
   casos por pegar `fallback` de imagem e os comentários que a documentam. Nenhuma das três teria reprovado nada.
   A prova é parte da checagem, não um passo depois dela — e vira etapa do `conferir-tv.sh`.
13. **Esqueleto DENTRO da tela não resolve tela branca.** Os esqueletos já existiam (`EsqueletoLinhas`,
   `EsqueletoGrade`) e ainda assim 11 telas ficavam brancas: eles só desenham **depois** de o pedaço (`lazy`) da
   tela chegar, e o branco era antes disso. Quem desenha nessa janela é o `fallback` do `Suspense`, e ele tem de
   ser eager (nada de `lazy`, nada de peça pesada ali, senão troca branco por app mais lento).
14. **`bun run build` com os servidores de pé envenena a conferência inteira.** O `wrangler dev` reiniciou no
   meio de um build e ficou servindo um HTML que apontava para `/assets/index-B00E1C0o.js`, apagado pelo build
   que terminou depois: o `/` respondia 200, o bundle dava 404, o app nunca arrancava e as 10 etapas de TV
   reprovaram uma a uma por 30 s de espera cada. Uma hora perdida por um 404 de 2 s. Regra: **build com os
   servidores PARADOS, ou reiniciá-los depois** — e agora `scripts/checar-servidores.sh` (pré-voo do bloco do
   navegador) ABORTA a conferência quando o HTML aponta para um arquivo que não responde 200. Abortar, e não
   contar falha: seguir adiante só produz ~50 reprovações com o mesmo motivo escondido. A prova do pré-voo
   usa um `http.server` de mentira nas quatro direções (bundle ausente, presente, HTML sem assets, porta
   morta) — foi ela que achou um `curl | tr` cujo `$?` era do `tr`, não do `curl`.

15. **Flutuação de medida não se resolve repetindo mais vezes; se resolve com um CONTROLE.** O `anterior-igual`
   reprovou em `artistas-390-admin` com 9 px e HTML byte a byte igual — o ruído de rasterização do Chrome sem
   tela, que o roteiro já documentava, só que as 4 recapturas caíram todas na janela ruidosa (uma hora de
   conferência perdida; duas re-execuções depois deram 36/36 e 2/2 IGUAL). Aumentar o número de tentativas só
   diminui a chance. O que decide é comparar o **mesmo servidor com ele mesmo**: se ele difere de si mesmo em
   pelo menos tantos pixels, a medida não carrega informação; se dá 0 px, a diferença é real. Vale para o
   `casca-movimento` também (etapa de tempo que ganha "uma repetição"): a forma madura é medir a BASE no mesmo
   instante, não repetir e torcer. Toda absolvição por ruído precisa da prova de que ela **não** absolve o caso
   real (aqui: 8 testes do veredito + um 5º caso de ponta a ponta na prova do mecanismo).

16. **Um controle precisa de amostras bastantes para a afirmação que ele faz.** O controle de UM par (mesmo
   servidor contra ele mesmo) chamou ruído de "diferença real": medindo sob carga, aquela página difere de si
   mesma em ~38% dos pares, então um par limpo não prova determinismo — sai limpo ~62% das vezes mesmo numa
   página ruidosa. Agora são até 5 pares, vale o pior. Regra geral: antes de confiar num controle, MEDIR a taxa
   do fenômeno que ele deve detectar e dimensionar as amostras por ela; a conta fica escrita junto do código.
17. **Evidência de reprovação tem de sobreviver à etapa seguinte.** As cinco etapas de `anterior-igual`
   gravavam na mesma pasta e a seguinte apagava a prova da que reprovou — duas reprovações ficaram sem nenhuma
   captura para olhar, a ~1 h de conferência cada. Subpasta por etapa (`ETAPA=` no conferir-tv.sh), e ao
   reprovar grava a CAIXA dos pixels e um recorte dos dois lados: "9 px" não diz nada, "x 24..39, y 612..614"
   diz qual elemento é. Toda checagem que reprova tem de deixar para trás o que basta para decidir sem
   reproduzir.
18. **Reproduzir pede a condição, não só o comando.** `artistas-390-admin` dava IGUAL em 5 execuções isoladas e
   só reprovava dentro da conferência inteira. O que faltava era CARGA: com 3 roteiros em paralelo o ruído
   aparece em minutos. Quando algo só falha "no conjunto", procurar a condição do conjunto (carga, ordem,
   memória) em vez de repetir o comando sozinho ou de rodar a conferência de novo.

### Aprendizados de processo da fase 4 (usar no plano seguinte)
1. **Consulta que devolve `undefined` quebra no React Query v5.** O `queryFn` do post do link devolvia
   `undefined` quando não havia item e a consulta virava erro: links de News nunca eram reconhecidos. Sempre
   `?? null`. Só apareceu porque o roteiro do navegador testou o link de ponta a ponta.
2. **Roteiro que serve "a versão anterior" precisa apontar para o MESMO build do código novo.** Uma etapa
   apontava a anterior para o build velho (`:8798`) e não via meu código; as duas versões se alternam no
   mesmo app pela chave `versao`.
3. **Botão preso por `overflow-hidden` não ganha área de toque pelo `::after`.** Usar a variante
   `.toque-44-canto` (puxa a área para dentro) e conferir com a sonda de alvos.
4. **Cor com alfa em oklab/oklch não é medida pela sonda de contraste.** Na Beta usar a cor sem alfa; peças
   com tokens oklch são conferidas só em alvo e corte, e isso fica dito no manual.
5. **A comparação de HTML do `anterior-igual` tem ruído do framer-motion** (estilo `opacity: 1` residual nas
   capas), sem diferença de pixel. Foi visto também com controle (mesmo servidor nos dois lados). Resolvido (R32): o roteiro
   tem controle de HTML, e a 2ª chance de uma etapa depende de reinício observado do servidor (PID da porta).
6. **Peça antiga reaproveitada: o que muda é só visual, toque e voltar** (`toque-44`, `data-peca-social`,
   `peca-visual-beta`, histórico só na Beta). Cada regra nova entra no roteiro nos dois sentidos (mutação).
7. **Índice novo no serviço tem de entrar no `d1/schema.sql` também.** Três índices da fase 4
   (`idx_social_post_rede_data`, `idx_social_post_rede_atividade`, `idx_social_perfil_jogador`) ficaram só nos
   `CREATE` dos serviços: um banco montado do schema sairia sem eles e a lentidão consertada voltaria. Quem pegou
   foi a catraca `scripts/schema-vs-servico.ts` — ela existe para isso e não é decorativa. **Mexeu em índice →
   dois lugares.**
8. **`wrangler dev` morre sozinho e derruba etapa sã.** Causa raiz (11/12): o ProxyWorker dele leva um
   `Network connection lost` e o wrangler encerra com saída 0 — bug do wrangler, não do app, visível no log
   interno dele (`~/.config/.wrangler/logs/wrangler-*.log`: "Error in ProxyController: Error inside ProxyWorker").
   Aconteceu 5 vezes numa conferência de 2 h; `tv-beta-notificacoes` e `editor-2-3` gastaram as duas tentativas
   que tinham e reprovaram sem defeito nenhum (`editor-2-3` com 0 OK, morto na primeira navegação), e o
   `inventário 2+3` reprovou em cascata por falta da linha que o roteiro morto registraria. Resolvido: queda de
   servidor **comprovada** (PID da porta mudou, ou `/assets/` sem resposta) vale até 3 tentativas
   (`TENTATIVAS_SERVIDOR`); jitter de medição segue com 2; falha de produto segue reprovando na primeira.
   `scripts/checar-peneira-servidor-caiu.sh` prova os números (16 casos) e reprova se a tolerância for
   afrouxada. **Etapa que reprova: antes de caçar o defeito, ver se o servidor morreu no meio.**
   Duas hipóteses de causa foram **descartadas com evidência**, para ninguém gastar tempo nelas de novo:
   (a) *telemetria do wrangler barrada pela rede* — ao subir, o wrangler tenta `workers.cloudflare.com` e
   `sparrow.cloudflare.com` e o proxy do ambiente recusa com 403, mas isso só acontece na SUBIDA: nos logs
   internos das quedas não há nenhum 403 nem menção a esses hosts, então desligar métricas não conserta;
   (b) *falta de recurso* — nas quedas havia 12 GB de memória livre, 59 GB de disco e carga abaixo de 0,4.
   A hipótese que resta (não confirmada, e não vale instrumentar para confirmar porque a mitigação já está
   feita): o ProxyWorker do wrangler morre quando o Playwright fecha o contexto com requisição em voo — casa
   com as etapas que abrem e fecham mais contextos serem justamente as que mais derrubam o servidor.
   Desligar o proxy do ambiente para o wrangler poderia resolver, mas é configuração de segurança do
   contêiner e **não deve ser desmontada**.
9. **Checagem de teste que espera o próprio valor do script não prova nada.** A primeira versão do teste acima
   comparava as tentativas com `$TENTATIVAS_JITTER`, então acompanhava qualquer afrouxamento calada; a mutação
   "jitter ganha 3 tentativas" passava. Número esperado em teste vai **literal**, com uma checagem à parte de que
   o padrão do script é esse.
10. **Variável global setada dentro de `$( )` não sai do subshell.** O primeiro conserto da tolerância passava o
   tipo do motivo por variável global e ela voltava vazia, dando a tolerância grande a tudo. Em bash, o valor sai
   **impresso** (aqui: tipo + TAB + texto). Quem pegou foi o teste, antes de entrar no projeto.

### O que a fase D tem de varrer (levantar, medir e corrigir)
1. **Toda leitura que lê uma aba inteira para devolver uma linha.** O padrão do achado 1 se repete no app;
   levantar todas (grep de `readValues(` sem filtro + medição por tela) e atacar por impacto.
2. **Social:** cada curtida lê `SOCIAL_POSTS` inteira e reescreve uma célula; o feed carrega todos os posts sem
   paginação (`listarPostsSocial`). **A fase 4 já corrige isso** (D1 + paginação) — a fase D não repete o trabalho,
   só confere o número depois.
3. **Telas que pedem o catálogo inteiro para mostrar poucos itens** (home, página do artista): a 5.6.4 já manda
   pedir só o que mostra; conferir nas outras telas.
4. **Pedido repetido ao abrir/voltar/abrir** (armadilha achada na 2+3, I2): medir o uso repetido, não só a
   primeira carga.
5. **Percepção de velocidade**, não só milissegundos: esqueleto/placeholder em vez de tela branca, cache do React
   Query com tempo certo por domínio, nada de `refetchInterval` sem pausa quando a aba está escondida.
6. **Teto gratuito:** a correção não pode trocar "lento no Sheets" por "caro no D1". Cada mudança passa pelo
   `tetos-*.mjs` com o nº de jogadores de hoje.
7. **Checagem automática no fim** (regra de melhoria contínua): roteiro que reprova leitura de aba inteira num
   caminho de jogador e que fixa teto de pedidos por tela.

### Ordem combinada com o dono
A definir quando ele responder: fase D **antes** da fase 4 (Social fica para depois, mas o app inteiro fica rápido
primeiro), **depois** da fase 4 (a fase 4 já resolve o Social, que é o pedaço mais caro hoje) ou **em paralelo**,
com a fase D entrando entre as entregas da 4.

## Pendências que já têm dono (não esquecer)

Listas completas por fase em `docs/beta-fundacoes.md`: "Pendências conhecidas
(fase 1a / 1b / 1c)" e "Auditoria UX/UI da 1c". Destaques:

- **Catraca `original-intocado` vermelha no main (16/12, achado ao juntar):** os
  commits de integridade de álbum (`f66b9d11` e anteriores) mudaram
  `src/cronJobs.ts` (+8 linhas) e `src/server.ts` (+26) sem escrever o motivo
  na catraca, então `bun test scripts/original-intocado.test.ts` dá 2 falhas
  **no main puro** — provado rodando o teste num worktree em `f66b9d11`, antes
  de juntar. Não veio deste ramo: os dois arquivos aqui são byte a byte iguais
  aos do main. Conserto = escrever o motivo de cada um em `EXCECOES`, o que só
  quem fez a mudança sabe redigir.
- **Botões de ano no detalhe do Award:** 32 px, abaixo do alvo de 44 px. Resolver
  quando o detalhe for redesenhado.
- **Degradê serve de desculpa na auditoria de não-texto (15/12):** o `incerto()`
  de `scripts/navegador/contraste-nao-texto.mjs` manda todo `background-image`
  para "incertos", degradê incluído, enquanto o `fundoNaoMedivel` compartilhado
  parou de fazer isso em 14/12. Um ícone branco sobre degradê claro mede 1,07:1
  e escapa. A prova da sonda fixa o buraco com esse nome. Fechar é mexer no
  alcance da auditoria e remedir as 133 telas — fase própria.
- **Ícones da lista do Início no claro (15/12):** `Inicio/ListaPraFazer.tsx` usa
  `style={{ background: cor+'22', color: cor }}`; 5 ícones ficam abaixo de 3:1 no
  claro (passam no escuro). Arquivo idêntico ao publicado, defeito de desenho
  antigo, não do modo claro.
- **Bordas de controle a 1,1:1 (15/12):** `acesso-rapido` (8 botões) e
  `uso-do-app` (2) reprovam o 3:1 de contorno IGUAL nos dois temas. Telas que a
  auditoria de borda nunca tinha coberto.
- **Estados vazios sem ação:** Abertas agora e Awards.
- **Duplicidade de nomes:** "Votação do VMA aberta" e "Votação do VMA" (fase 6).
- **Pílulas:** a fileira corta o anel de foco (fase 6).
- **Mini da TV acima do Tocando agora:** acontece com o mini da TV flutuando e a
  música expandida ao mesmo tempo.
- **Itens para perguntar ao dono no fim, vindos do unslop:**
  - zoom desligado;
  - erros da API aparecendo como "vazio";
  - visual antigo do `GlobalLinkModal`;
  - "Sair" sem confirmação.

## Pós-lançamento (pedido do dono em 2026-12-03)

- **Barra de baixo no estilo "pílula que expande".** Referência do dono:
  - barra escura arredondada;
  - os itens são só ícones;
  - o item ativo vira uma pílula clara com ícone + nome ("Home", "Profile");
  - ao tocar noutro item, a pílula desliza até ele e o nome aparece.

  Pediu "transições incríveis e lindas" e o processo superpowers completo: brainstorming, depois plano, depois execução.

  Notas para o brainstorming:
  - pílula com `layoutId` do motion e mola de `src/lib/movimento.ts`;
  - nome com fade/largura animada;
  - "reduzir movimento" = troca sem deslizar;
  - nome no `aria-label` de todos os ícones;
  - alvo de toque ≥ 44 px;
  - conferir se 5 abas cabem em 320 px com o nome aberto;
  - os ícones sem nome podem confundir quem usa pouco: o tutorial do Beta precisa mostrar os nomes.

## Pedido do dono em 2026-12-04: lembrete de missão

- **Shows de turnê nos Próximos eventos ficam sem sino** (decisão do dono; o
  sininho "Lembrar" é só dos programas da TV, como na Task 14 da 1d).
- **Novo: lembrar a pessoa de fazer a missão e notificá-la.** Pode ser feito.
  Passa pelo processo completo (brainstorming → spec → plano → execução) depois
  da 1d, reaproveitando o que a 1d criou: aviso no sino via
  `registrarNotificacao`, push (`webPushService`), cron `*/10` em lotes que
  caibam no limite por execução, e a tela Notificações do Beta (Task 15).
  Perguntas para o brainstorming: quais missões (diárias, semanais, de evento);
  quando avisar (hora fixa, X h antes de expirar, só se ainda não fez); se a
  pessoa liga/desliga em "O que receber no celular"; custo D1 (nada por pessoa
  a cada poucos segundos).

## Depois de tudo no main

1. **Unslop.** Passar o unslop-anything (github.com/erkamyaman/unslop-anything)
   no app inteiro. Começar da branch estacionada `claude/unslop-beta`, que tem
   `.unslop-anything/chart.md` e o relatório de visitas.
   - **Junto com o unslop: liquid glass** (pedido do dono em 13/12, com o endereço
     `https://liquidglass.onemorethink.dev/docs`). Palavras dele: *"em conjunto pra evitar coisa
     genérica, onde e como for pertinente, sem perder a essência e a beleza que o app construiu
     (me mostrando antes, claro)"*. Ou seja: **brainstorming + plano + capturas antes de aplicar
     nada**, como em toda fase; o unslop tira o genérico, o liquid glass entra onde ele deixar
     buraco — não em tudo.
     O que a documentação diz (lida em 13/12, v3.4 Beta, **MIT**, de bilalgursen): são componentes
     **React desenhados em WebGL2**, sem pacote no npm — copiam-se os arquivos para dentro do
     projeto. Um único contexto WebGL2 desenha todas as superfícies de vidro da página (Slider,
     Switch e Checkbox têm um segundo contexto próprio); o vidro é um canvas ATRÁS do nosso
     próprio DOM, então rota, markup e estilo continuam valendo; o laço de desenho roda só
     enquanto uma mola se move e para de todo em repouso; sem WebGL2, ou antes do 1º quadro, cada
     componente fica com a aparência CSS simples (nunca caixa vazia); com movimento reduzido as
     molas ficam paradas. Componentes: Button, Action Button, Tabs, Badge, Slide to Confirm, Card,
     Slider, Switch, Checkbox, Select, Button Group, Dropdown Menu, Popover, Menu, Search, Input,
     Dialog, Accordion, Toast, Date Reel, Sweep. Tem página "For AI agents" e `llms.txt`.
     **Pontos a resolver no plano, antes de qualquer código:** (a) a regra da biblioteca é "copie
     os arquivos VERBATIM; a aparência vive nas constantes do shader" — o contrário da nossa regra
     de pegar a estrutura e não a pele, e o caminho mais curto para "coisa genérica"; decidir com
     o dono quais 2 ou 3 lugares merecem vidro de verdade e manter cor, fonte e tokens do Empire;
     (b) o comportamento (teclado, foco, formulário, ARIA) vem de uma dependência chamada "UI
     SDK" — conferir o que é, tamanho e licença antes de entrar; (c) custo no celular (WebGL2 +
     bateria + peso do bundle) medido com os roteiros da fase D, e o que fazer onde já existe
     `backdrop-blur` nosso; (d) é **Beta** (v3.4), então fixar a versão copiada e anotar de onde
     veio; (e) conferir que o vidro não briga com o único elemento que rola (`#app-scroll`) nem
     com as molas do `motion/react`.
2. **Vídeo de lançamento** em motion graphics, com as referências que o dono vai
   trazer.
3. **Revisão geral do app inteiro** (pedido do dono em 2026-12-07), depois do vídeo e da
   análise com ffmpeg dos vídeos de referência que o dono vai trazer. **Carrega também a revisão final da
   fase D**, que o dono mandou guardar para cá em 09/12 (branch `claude/happy-volta-vwt27s`, 48 commits, hoje
   no main até `8b817f0`). Itens:
   - **Fluidez:** navegação sem travar em todo o app (troca de aba, voltar, abrir e fechar
     camadas, sem tela "carregando sem parar"; ex.: Fórum › tópico › Início › Fórum, relato
     de 07/12, ainda não reproduzido).
   - **Carregamento rápido:** medir o tempo até a 1ª tela e entre telas; esqueletos no lugar
     de espera em branco; pedidos em paralelo e pré-carregamento onde valer.
   - **Uso econômico:** pedidos por tela dentro dos tetos (`tetos-*.json`), nada por pessoa a
     cada poucos segundos, custo do Worker/D1 no plano gratuito (manual da sala, medição de uso).
   - **Cache:** revisar o que fica guardado (React Query, service worker, `sessionStorage`,
     KV) e por quanto tempo; nada velho preso depois de publicar.
   - **Opção de limpar o cache para o jogador:** um botão (ex.: em Meu Império › App) que
     limpa o que o app guardou no aparelho e recarrega, sem sair da conta.
   - **Mascote nos carregamentos:** o dono já montou um plano e vai trazer; usar o mascote
     nos estados de carregamento seguindo esse plano.
   Processo de sempre: plano, construtor barato, uma revisão cara no fim, checagens
   automáticas novas para cada item (ex.: tempo de carregamento e "sem carregar para
   sempre" nos roteiros), capturas e OK do dono antes do main.

11. **Dois estados opostos com o mesmo nome escondem a diferença entre sorte e qualidade.**
    O medidor da fase D chamava de "miolo branco" tanto a tela que apareceu vazia (defeito)
    quanto a tela que nem começou a aparecer (contêiner lento). A diferença está na casca
    (cabeçalho e barra de baixo, que ficam fora do `<main>`): casca na tela e miolo vazio é
    defeito, e reprova na primeira; casca 0 é foto que não mediu nada, e aí sim repete. Quando
    uma checagem for afrouxada para tolerar o ambiente, o afrouxamento tem de ser **amarrado a
    uma evidência objetiva** do ambiente — e provado por mutação que o defeito de verdade
    continua reprovando sem repetição. Vale para qualquer tolerância nova (ver também o 8).

12. **Número de linha que vem da tela não é identidade** (caso "Troublemaker", 22/12). A conferência de álbuns não
    acusou nada porque comparava só títulos, e o título errado tinha sido gravado nas DUAS abas. Checagem entre
    cópias do mesmo dado precisa cruzar também um campo que o defeito não toca (aqui, ACT PRINCIPAL e a letra), e
    rodar contra o catálogo real antes de publicar, para medir alarme falso. Ver CLAUDE.md, "Número de linha não é
    identidade".

## Aprendizados de processo

- **`npx tsc --noEmit` mente quando as dependências não estão instaladas**
  (23/12). Sem `bun install`, o tsc para no primeiro erro
  (`Cannot find type definition file for 'vite/client'`) e **não checa mais
  nada** — nem o backend. Passei a sessão lendo "0 erros" de uma checagem que
  nunca olhou os arquivos. Dar arquivos na linha de comando também não resolve:
  havendo `tsconfig.json`, o tsc recusa com `TS5112` e **sai com código 0**, o
  que parece sucesso. Antes de confiar em qualquer checagem de tipos: rodar
  `bun install`, e provar a checagem com um erro proposital
  (`const x: number = "texto";`) para ver se ela realmente acusa.
- **O que vale é `npx vite build`**, que compila o backend junto. Rodar isso
  antes de dizer que uma rota nova está pronta.
- **Auditoria de contraste que lê `oklch` com regex de números não mede nada**
  (24/12). O app pinta em `oklch()`, e **nem o canvas nem `getComputedStyle`
  convertem para rgb**: os dois devolvem a string como veio. O
  `(s.match(/\d+/g)).slice(0,3)` que os scripts de navegador usam lê
  `oklch(0.98 0.01 250)` como `[0.98, 0.01, 250]` e produz um número de
  contraste inventado — ora 1,00:1 em texto perfeitamente legível, ora o
  contrário. Some a isso o fundo semitransparente dos cards
  (`bg-superficie-1`), que precisa ser **composto camada a camada** e não usado
  direto, e a auditoria passa limpa com a tela fora de AA. Foi o que escondeu o
  número da medalha do 1º lugar em 2,96:1 no modo claro. A conversão correta
  agora é peça do projeto: `scripts/navegador/cor.mjs` (`paraRgb`,
  `luminancia`, `contraste`), travada por `scripts/cor-navegador.test.ts`.
  **Os outros scripts de navegador ainda usam o parser antigo** (ver
  `unslop-erro-visivel.mjs`, `social-4b.mjs`, `sonda-cor.mjs`): migrar quando
  mexer em cada um.
- **Dá para auditar a rota logada no worker local** (24/12). Sem
  `SESSION_TOKEN_SECRET`, o worker cai no segredo de desenvolvimento declarado
  em `backend/src/services/sessionService.ts`, então um token HMAC gerado aqui
  vale **só no local**. Com ele em `EMPIRE_TOKEN`, mais o estado do Beta em
  `localStorage` (`empireBetaEstado:<id>`), a auditoria enxerga a tela de
  verdade em vez de parar no login — que é como três falhas de contraste
  ficaram invisíveis até agora. Ver o cabeçalho de
  `scripts/navegador/wrapped-auditoria.mjs`. Lembrar que o modo claro **só vale
  no Beta** (`temaEfetivo` força escuro na versão anterior) e que a classe do
  tema vai no `<html>` **e** no `<body>`.

### Aprendizados de processo — identidade do Wrapped (24/12)

**`palettegen` mente se não desligar a cor reservada.** Sem
`reserve_transparent=0` o filtro guarda uma entrada `#00ff00` que não existe na
imagem. Medindo as 33 referências, as 33 "tinham" acento verde puro — resultado
falso que custou uma rodada inteira. Virou nota em
`docs/wrapped/analise-ffmpeg-referencias.md`.

**Medição de contraste cega a gradiente acusa o que está certo.** O auditor lia
`backgroundColor`, que é transparente num elemento pintado com
`background-image: linear-gradient(...)`: a pilha atravessava o gradiente e
comparava o texto com a camada lá de baixo. A carta do Wrapped, com texto
escuro perfeitamente legível sobre a aba creme, apareceu como 1,05:1 — e, pior,
escondeu o que era falha de verdade no meio de sete falsos positivos.
`scripts/navegador/wrapped-auditoria.mjs` agora lê as paradas do gradiente e
exige que o texto passe contra **todas**. Quem escrever auditoria nova de cor
começa daí.

**`fullPage` não basta nesta casca.** Quem rola é um container interno, então o
documento tem sempre a altura do viewport e a captura saía cortada no primeiro
dobra — nenhuma das cenas de categoria aparecia, e eu quase concluí que não
estavam renderizando. O auditor agora cresce o viewport até a altura do que
rola antes de capturar.

**Fidelidade proporcional precisa de piso.** Reproduzir as medidas de um
protótipo em `cqw` é o jeito certo de ser fiel em qualquer largura, mas a
referência era de 1080px e a peça no celular tem 224px: 2,9cqw virou 6,5px.
Texto pequeno de peça escalável vai com `max(<piso>, <proporção>)`.

**Dois caminhos entregando o mesmo campo em formatos diferentes é bug
esperando.** A rota da categoria parseava o `detalhe`, a da edição mandava a
string do banco; enquanto nenhuma tela mostrava aquele campo, ninguém viu. A
cena nova exibiu, e o JSON cru foi parar na tela do jogador. Travado em
`scripts/wrapped-detalhe.test.ts`.

### Aprendizados de processo — a aurora e a medição de contraste (24/12)

**Medir contraste pelo CSS não funciona, e falha de três jeitos diferentes.**
A conferência do Wrapped tentou deduzir o fundo subindo pela árvore e lendo
`backgroundColor`. Isso erra quando o fundo é um gradiente (a cor computada é
transparente), erra quando é uma imagem (não há cor para ler) e erra feio
quando o elemento que pinta o fundo **não é ancestral do texto** — a aurora do
Wrapped é um irmão do conteúdo, então nenhuma subida pela árvore a encontra.
Com essa dedução, texto coral em cima da banda coral da aurora passava como se
estivesse sobre o preto do palco.

`scripts/navegador/wrapped-auditoria.mjs` agora mede **no pixel**: esconde todo
o texto, tira uma foto, e compara com a foto normal. O que mudou entre as duas é
letra; o que não mudou é fundo. Só vale o fundo a até três pixels de alguma
letra — medir a caixa inteira acusa o que está certo, porque a caixa de um texto
girado dentro de um cartão inclinado é um retângulo folgado que pega o fundo dos
dois lados. É a medição a copiar em qualquer conferência de cor nova.

**Toda checagem nova precisa de um teste de controle.** A primeira versão da
medição por pixel deu "zero falhas" — e estava morta: o detector de fundo por
imagem nunca encontrava a aurora. Só apareceu porque, em vez de comemorar o
zero, voltei a tela ao estado errado de propósito para ver se acusava. Não
acusou. Checagem que passa sem nunca ter reprovado nada é pior que nenhuma, por
dar confiança falsa. Agora o roteiro é: quebrar de propósito, ver acusar,
consertar, ver passar.

**Campo procedural que satura vira mancha chapada.** Vale para qualquer fundo
gerado: onde o valor é cortado no 0 ou no 255 a derivada vira zero, e nasce uma
área lisa que parece erro de renderização. A faixa do campo tem de caber na
rampa com folga — e encolher demais mata o alcance junto. Detalhes e os números
em `docs/wrapped/analise-ffmpeg-referencias.md`, seção 4b.

### Pendência: o Wrapped de cada jogador (pedido do dono, 24/12)

**Depois que a premiação estiver montada**, o Wrapped no app ganha um botão
para o jogador **escolher os seus artistas e ver o ano de cada um** — o
retrospecto por artista, não só os campeões gerais.

Não é desta fase e não entra no plano da cerimônia. Quando chegar a vez, passa
pelo mesmo caminho das outras: brainstorming, direcionamento, plano. O que já
existe e serve de base: as categorias por artista em
`backend/src/services/wrapped/categorias.ts`, a `CartaWrapped` (que já aceita
`foto` e ninguém passa ainda) e a apuração por artista de `docs/wrapped/`.

### Aprendizados de processo — Ver como e compartilhar (26/12)

- **Folha que recebe objeto como propriedade não pode zerar escolha pelo objeto, só pelo conteúdo.** A página de
  lançamento monta `dados` a cada redesenho; com a música tocando, o "Postar como" voltava sozinho para o artista da
  tela e o post sairia no perfil errado. Travado em `BLOCOS=postarcomo node scripts/navegador/lancamento-2-3.mjs`.
- **Somar uma lista que já foi cortada (top 5) ou agrupada (por parceiro) dá número errado no cartão.** Total se conta
  na origem, antes do corte (`divididas` e `desde` em `historia.ts`).
- **Tela que muda conforme o artista se confere com todos os artistas**, não com um exemplo:
  `DADOS=anos.json node scripts/navegador/wrapped-ver-como.mjs` passa pelos 73 e acusa texto cortado.
- **Teste novo que falha no main também pode ser meu.** Duas catracas (player coberto e leitura sem faixa) estavam
  vermelhas desde a primeira publicação do Wrapped. Rodar cada arquivo de teste isolado e comparar com o main.

### Wrapped: navegação por discos (26/12)

- **Mapa.** A aba do Wrapped mostra três portas (`Wrapped/PortasWrapped.tsx`); cada uma abre a página do lado
  (`Wrapped/PaginaLado.tsx`), com um submenu por vez. O que entra em cada submenu, a ordem e as explicações ficam só
  em `src/lib/wrappedGrupos.ts`. Categoria nova sem grupo derruba `scripts/wrapped-grupos.test.ts`.
- **Conferir:** `node scripts/navegador/wrapped-navegacao.mjs` (nos dois temas e em três tamanhos: texto cortado ou em
  cima do disco, contraste no pixel, as 53 alcançáveis e o voltar).
- **`useLayoutEffect(() => el.scrollTo(0, 0))` derruba a tela na segunda vez** em navegador novo: `scrollTo` passou a
  devolver uma promessa e o React tenta chamá-la como limpeza. Sempre com chaves.
- **Peça comum dentro de página sempre escura precisa das cores da página.** A sombra da `ScrollRow` saía branca no
  modo claro; a classe `sobre-palco` resolve.
- **Medir contraste com barra fixa na tela mede a barra.** Aumentar a altura da janela antes.

### Performance: a peça tem de ter lógica de cena (28/12)

A performance da Clara foi entregue bonita e devolvida pelo dono: num corte
ela estava ao piano, no outro em pé, e nunca se via ela levantar.

83. **Catalogar o que a pessoa faz não basta; tem de catalogar onde ela
    está.** O catálogo classificava por "está cantando" ou "não está" e por
    quanto da boca dava para ler. O agendador não tinha como saber que
    sentar ao piano e andar pelo convés são lugares diferentes, então a peça
    ia e voltava a vida toda. O eixo que faltava é `momento`, e o vídeo base
    tinha a resposta o tempo todo: ele mostra ela levantando, aos 43,6 s.
84. **Ler o vídeo antes de editar, e escrever o roteiro.** Pedido do dono,
    nestas palavras: "imagina primeiro você ler o vídeo. Fazer um roteiro.
    Depois editar. Assim você entende a lógica dela no cenário." Três quadros
    por plano, folhas de contato, e um documento que diga onde a pessoa está
    em cada plano e o que o vídeo mostra mudando.
85. **Numa folha de 24 quadros não se vê pulseira nem anel.** A mão no
    teclado parecia poder ser do pianista de uniforme vermelho; só recortando
    e ampliando ficou claro que é dela (manga de vestido drapeado, pulseira,
    anel). Quando um detalhe decide alguma coisa, ampliar aquele pedaço.
86. **Continuidade não entra no conjunto de regras que se afrouxam.** O
    agendador relaxa regra por regra quando o material aperta. O filtro de
    momento mora antes disso, no pool: é o que a peça é, não uma preferência.
87. **Onde a mudança de lugar cai sai de conta.** O ponto que iguala o reuso
    dos dois lados, levado ao silêncio da voz mais próximo. Os planos sem a
    pessoa servem aos dois atos, então entram na conta:
    `T = dur·(m1+r)/(m1+m2+2r)`. Dividir só pelo canto dava 4,2× contra 3,1×;
    com os respiros na conta, 3,4× contra 3,9×.
88. **O mesmo erro existe na luz.** O sol se põe durante o vídeo base: medida
    a temperatura de cada plano pelo quanto o vermelho passa do azul, os dois
    de abertura dão +0,65 e +0,66 e o próximo mais quente cai para +0,33. Os
    dois apareciam no meio da peça, entre planos frios. Um eixo de
    continuidade descoberto costuma ter irmãos: procurar.
89. **Perguntar sobre cada marca, mostrando o quadro.** Cinco planos estavam
    fora por marca. Perguntado, o dono liberou a do piano — e aquele plano
    era justamente o que faltava ao lado magro do catálogo. Excesso de zelo
    também é decisão tomada no lugar do dono.

90. **A conta de reuso escolhe o agendador, e os dois são incompatíveis.**
    Material útil dividido pela duração da música. Em 3x ou mais falta
    material, e o que importa é espalhar as repetições: o agendador pergunta
    "qual pedaço está há mais tempo sem aparecer". Perto de 1x não falta
    nada, e o que importa é a ordem: ele pergunta "onde a cena está agora" e
    carrega um ponteiro que só anda para a frente. Usar o primeiro onde cabe
    o segundo espalha a coreografia ao acaso — e essa foi exatamente a
    queixa do dono na peça anterior, por outro motivo.

91. **Janela de busca sem teto desfaz o motor inteiro.** Na primeira vez em
    que o tipo pedido faltava perto do ponteiro, a busca saltava para o fim
    do material, o piso subia junto e a peça passava o resto presa lá: 17
    planos dos 33, um pedaço usado 31 vezes, enquanto os testes de ordem
    continuavam verdes (a ordem *estava* certa; o que quebrou foi a marcha).
    Teste de propriedade quer um companheiro que meça distribuição.

92. **Medidor que erra calado erra duas vezes.** O detector de frases tinha
    degrau fixo de 9 dB acima do piso; numa mistura comprimida a voz inteira
    cabe em 12,6 dB e passaram 15% dos quadros. O mapa saiu com "silêncios"
    de 19, 23 e 31 segundos no meio de uma música que canta 64% do tempo,
    sem erro nenhum. O docstring do próprio arquivo já mandava conferir
    contra o espectrograma — e a conferência só aconteceu porque o número
    (27% cantado) não batia com o que a música aparentava ser. **Todo
    limiar fixo em dB é um limiar calibrado numa mistura só.**

93. **Cobrir, não apagar.** `delogo` colado na marca interpola a partir de
    bordas que ainda são marca e só a atenua — as letras continuam legíveis.
    Com folga a marca some, mas sobre fundo texturizado devolve um retângulo
    liso que destoa mais do que o logo. Blur é pior. E caixa a 90% de
    opacidade não cobre nada: o nome original vazava por baixo.

94. **O que é do jogo entra depois do zoom; o que é da imagem, antes.** Mas
    o original viaja com a imagem, então cobrir no quadro parado não basta:
    a peça de cobertura tem de conter o original em todo ponto da rampa.
    Essa conta é que decide o zoom máximo — a 1,06 um selo de 252x96 passeia
    por 288x148 e quem o esconde fica desproporcional; a 1,04 cabe.

95. **Dizer não quando o "sim" ficaria mal feito.** O dono autorizou
    desenhar o título novo sobre o telão do palco *se ficasse perfeito*, e
    mandou não fazer nada se não ficasse. Não ficaria: a câmera dá zoom, as
    letras mudam de tamanho e posição a cada quadro, têm relevo e seguem a
    curvatura do painel. A saída não exigia nenhuma das duas coisas — os
    dois planos entraram com janela limpa, usando só o trecho antes de o
    texto subir. Antes de escolher entre duas opções ruins, procure a
    terceira nos eixos que o catálogo já tem.
