Empire Hub — começar a FASE 8 (as telas que o Beta ainda mostra antigas).

Antes de qualquer coisa, leia:
- CLAUDE.md
- docs/superpowers/projetos/telas-antigas-no-beta.md — é o projeto desta fase,
  escrito em 15/12 depois de eu abrir `/empire-play/gestao?tab=musica` pelo botão
  Criar do Beta e achar a tela de sempre. Tem a lista das 28 telas por área, o
  padrão a usar, a ordem sugerida e o que NÃO entra.
- docs/superpowers/proximos-passos.md — em especial "Aprendizados de processo"
  (são 49), a tabela "Onde estamos" (linhas das fases 7 e 8) e
  "Pendências que já têm dono"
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
- Barra de tabs nova é fileira rolável, nunca `grid-cols-N` com texto cortado.
- Toda camada por cima de outra usa `useHistoryOverlay`: voltar fecha UMA tela.

Começa pela skill de brainstorming (superpowers:brainstorming) e me faça as
perguntas antes de escrever qualquer plano. Estas telas são de CRIAR e ADMINISTRAR
conteúdo, não de consumir: são formulários longos, com upload, planilha e regra de
negócio atrás. Quero ver o desenho antes de qualquer código.

O que já está decidido e não se discute de novo:

- **Nunca editar a tela antiga.** Ou nasce tela nova do Beta com desvio por versão
  (o padrão de `src/components/Catalogo/DesvioCatalogo.tsx`, da fase 2+3), ou não
  se toca. A versão anterior continua no ar e mostra essas mesmas telas.
- **Cada entrega:** tela nova + desvio, cena em `scripts/navegador/cenas-beta.mjs`
  nos dois temas, e `anterior-igual` rodado para provar que a versão anterior não
  mudou um pixel.
- **Ordem sugerida** (seção 5 do projeto): 1) Criar/Gestão, começando por
  `?tab=musica`; 2) Premiações e Ponto; 3) Turnês e Market; 4) Catálogo antigo e
  avulsas, com `/gestao-usuarios` por último.

Perguntas que já sei que existem, e que são minhas para responder:

1. **Por onde começar e com que fatia.** `Gestao.tsx` sozinho tem 3.444 linhas e
   três abas (música, vídeo, álbum). Me diga se dá para entregar uma aba de cada
   vez com o desvio ligado só nela, ou se as três têm de ir juntas — e, se der uma
   de cada vez, me mostre a de música antes de começar a de vídeo.

2. **O que essas telas fazem HOJE que eu não posso perder.** Antes de desenhar
   qualquer coisa, quero a lista do que cada tela escreve: quais abas da planilha,
   quais colunas, qual ordem. Em EDIÇÃO CHARTS o app só grava de A até Q — da R em
   diante são fórmulas e escrever lá quebra o Código único. Se a tela nova mexer
   nisso, me mostre onde antes.

3. **Protótipo.** O protótipo de 25/11 não cobre tela de criar. Me diga se você
   propõe desenhar em cima das peças que já existem no Beta (folha, fileira
   rolável, deslize para confirmar da fase 7) ou se quer que eu aprove um desenho
   novo antes. Não quero nada genérico.

4. **Upload e progresso.** A fase 7 colocou porcentagem real em três envios de
   arquivo. Me diga se os envios dessas telas usam a mesma peça ou se são outro
   caminho — e, se forem outro, o que custa unificar.

5. **A conta do tamanho.** 28 telas e ~14.900 linhas não cabem numa fase. Me diga
   quantas entregas você propõe, o que entra em cada uma, e onde você acha que eu
   devo parar e olhar antes de seguir.

Duas coisas que esta fase RESOLVE de quebra, e eu quero ver medido no fim:
- 49 campos sem rótulo e 23 botões só-ícone sem nome (45% dos 159 achados de
  acessibilidade do unslop) estão nessas telas. Tela nova nasce com rótulo e com
  nome; quero o número antes e depois.
- O "Álbum undefined" do Meu Império (2 lugares, seção 7 do projeto): consertar
  junto quando a fase tocar essas telas, e escrever a **regra 6 do detector**
  (`scripts/unslop-detector.ts`) para interpolação que imprime `undefined`/`null`
  em texto visível — assim os outros casos aparecem de uma vez.

O que eu NÃO quero que você toque nesta fase:
- As falhas de contraste do app ESCURO (pré-existentes, decisão minha em 13/12).
- Qualquer coisa do projeto "aposentar a versão anterior" (caminho A).
- As 6 rotas de teste e diagnóstico (`/tv-teste-hls`, `/tv-teste-som`,
  `/beta-peca-envio`, `/acesso-rapido`, `/uso-do-app`,
  `/registro-album-pendente`): não são tela de jogador.

## Correções ao projeto, medidas em 16/12 (ler antes de confiar na seção 1)

O projeto diz que "a auditoria não as enxerga: 71 rotas, 38 cenas". **Isso mudou.**
A varredura do Modo claro (14/12) cadastrou cenas novas, e hoje são **85 cenas
cobrindo 41 rotas distintas** — e **16 das 28 telas da lista já têm cena**:
`/acoes/album`, `/acoes/tour`, `/acoes/cinema`, `/tours`, `/market`,
`/market/leilao`, `/market/regras`, `/premiacoes`, `/premiacoes/votacao`,
`/premiacoes/indicar`, `/ponto/valores`, `/ponto/distribuir`, `/ponto/playlists`,
`/empire-play/playlists/nova`, `/empire-play/albuns-antigos` e `/artistas`.

Duas consequências:

1. **Elas já são medidas, e já reprovam.** Boa parte do salto da auditoria de
   1119/1128 para 1608/1768 (registrado na linha da fase 6) é exatamente isto: as
   telas antigas entraram na conta trazendo as falhas que sempre tiveram. Não é
   regressão de ninguém.
2. **As que ainda NÃO têm cena são as maiores e as mais importantes desta fase:**
   `/empire-play/gestao` (3.444 linhas), `/empire-play/gestao-presave` (2.043),
   `/empire-play/gestao/album-antigo`, `/album/$id/editar`,
   `/empire-play/playlists/$id/editar`, `/tours/$nome` (1.164),
   `/ponto/playlists/planilha`, `/ponto/distribuir/planilha`,
   `/empire-play/presave/$id`, `/gestao-usuarios` e `/festivais/inscricao`.
   Cadastrar a cena de cada uma **antes** de redesenhar dá o número "antes" que eu
   pedi acima, de graça.

**O número de hoje, medido em 16/12 (parcial).** Rodei
`node scripts/navegador/tv-beta-auditoria.mjs` depois do merge; o navegador local
caiu perto do fim, então a rodada parou em **1.335 vereditos dos 1.768**, com
**1.197 OK e 138 falhas**: 89 de alvo de toque, 40 de contraste AA e 9 de texto
cortado. As duas contagens que já fecharam — **89 de alvo de toque e 9 de texto
cortado** — são exatamente as de 15/12, então **não há regressão**; o contraste
parou em 40 das 62 porque a rodada não chegou ao fim.

**Primeira coisa a fazer na fase, antes de desenhar:** rodar essa auditoria inteira
numa máquina limpa e me dar o número fechado. Vale lembrar que o 1608/1768 é de
15/12, de antes da fase 7 e das correções de 16/12 (a prova da sonda de contraste
passou de 19/21 para 22/22), então o número fechado de hoje é que vira a
referência — sem ele não dá para provar melhora nenhuma.

## Pendências que ficam (nenhuma é desta fase, a menos que eu diga)

- **Catraca `original-intocado` vermelha no main**, achada ao juntar em 16/12: os
  commits de integridade de álbum mudaram `src/cronJobs.ts` e `src/server.ts` sem
  escrever o motivo na catraca, então `bun test scripts/original-intocado.test.ts`
  dá 2 falhas **no main puro**. Quem fez a mudança redige o motivo; não inventar.
- **10 arquivos mortos (425 linhas)** travados pela catraca "arquivo morto" da
  fase 6. Só apaga se eu pedir.
- **Causa de origem da camada do player** (16/12): o conserto fez a camada nascer
  visível e fechar sempre (0 reprovações em 9 rodadas), mas **por que** o
  framer-motion não inicia a animação de entrada daquele elemento continua sem
  resposta. Enquanto isso, o encaixe do vídeo do YouTube na camada
  (`LugarDoVideo`) depende de `assentou`.
- **casca-beta:** 6 reprovações em `[Links diretos]` e 15 em `[Criar]` — várias
  delas são exatamente as telas desta fase.
- **casca-1c:** dois pontos frágeis, `Clipe Teste` (linha 1271) e `abrirMenu`.
- **Sonda de contraste:** `fundoEImagem` ainda manda para `incertos` tudo que tem
  ancestral com `background-image`.
- **Meus passos, que só eu posso dar:** publicar e testar a mensagem pela prévia e
  rodar o SQL da 1d.2; abrir `/tv-teste-hls` numa transmissão (Task 17 da 1d);
  ligar a leitura do Social no D1 pelo painel da Gestão.
- **Avulsas:** ramo `claude/seguranca-editar-1796647443` esperando revisão;
  duplicidade "Votação do VMA aberta" / "Votação do VMA"; regravar a base do
  `cor-sem-token` (850 contra 852 na catraca); `cobertura-funcionalidades.md`
  linhas 266-272 ainda falam da Bolsa; tokens `--sidebar-*` e `--chart-*` órfãos.
