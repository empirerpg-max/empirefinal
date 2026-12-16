Empire Hub — começar a ENTREGA 2 da FASE 8 (vídeo, álbum e o painel de entrada
da Gestão no Beta).

A entrega 1 já está no main: `/empire-play/gestao?tab=musica` no Beta abre a tela
nova (`src/components/Gestao/beta/TelaNovaMusica.tsx`), com 178 verificações nos
dois temas, 19 testes puros, 3 cenas nas auditorias e etapa na esteira. Esta
entrega continua de onde ela parou, dentro da mesma área Criar/Gestão.

Antes de qualquer coisa, leia:
- CLAUDE.md
- docs/superpowers/specs/2026-12-15-fase-8-nova-musica-design.md — o desenho da
  entrega 1. Os **não-objetivos** dela (seção 2) são exatamente o escopo desta:
  as abas vídeo e álbum, o painel de entrada (`/empire-play/gestao` sem `?tab=`)
  e as telas de banners/Empire TV. A seção 3 tem os limites que já valem.
- docs/superpowers/projetos/telas-antigas-no-beta.md — o projeto da fase, com as
  28 telas por área e a ordem sugerida
- docs/superpowers/proximos-passos.md — "Aprendizados de processo" (são 53), a
  linha da fase 8 na tabela "Onde estamos" e "Pendências que já têm dono"
- docs/beta-fundacoes.md
- docs/superpowers/projetos/aposentar-versao-anterior.md (para NÃO fazer nada do
  que está lá dentro: a versão anterior continua no ar)

Como eu quero trabalhar (vale sempre, não precisa eu repetir):
- Modo econômico: commits pequenos a cada passo verificado; tudo que uma revisão
  achar à mão vira checagem automática; uma revisão no modelo caro só no fim.
- Fidelidade ao que já existe. NÃO mexer no que não foi pedido. Se achar um
  problema fora do escopo, me conta e me deixa decidir — não conserta por conta
  própria.
- Antes de me pedir autorização, diga exatamente O QUE muda, ONDE e em QUANTOS
  lugares. Um "sim" meu a uma pergunta vaga não é autorização.
- Não juntar nada ao main sem o meu OK.
- Para rodar a esteira (scripts/conferir-tv.sh): uma só de cada vez, e conferir se
  está viva com `pgrep -af` (com -f!).
- Toda tela nova nasce nos DOIS temas (ORIGINAL e claro) e entra nas auditorias no
  mesmo commit.
- Barra de tabs nova é fileira rolável, nunca `grid-cols-N` com texto cortado.
- Toda camada por cima de outra usa `useHistoryOverlay`: voltar fecha UMA tela.

Começa pela skill de brainstorming (superpowers:brainstorming) e me faça as
perguntas antes de escrever qualquer plano. Me mostre o desenho antes do código.

O que já está decidido e não se discute de novo:

- **Nunca editar `Gestao.tsx` nem as outras telas antigas.** Tela nova do Beta +
  desvio por versão na rota, como a entrega 1 fez. A versão anterior continua no
  ar vendo exatamente a tela de hoje.
- **Mexer na rota pede exceção escrita** em `scripts/original-intocado.test.ts`,
  com o motivo — eu já aprovei esse mecanismo na fase 7 e na entrega 1. A rota
  `empire-play.gestao.index.tsx` já tem a dela; se esta entrega precisar de outra,
  me diga qual e por quê antes.
- **Cada entrega:** tela nova + desvio, cena em `scripts/navegador/cenas-beta.mjs`
  nos dois temas, roteiro próprio na esteira, e `anterior-igual` rodado para provar
  que a versão anterior não mudou um pixel.
- **O painel de entrada NÃO some.** Já ficou escrito na entrega 1 (seção 7,
  correção 1): ele carrega `AvisoPerfilArtistas` e `MeusSpotlightBanners`, que é o
  destino do item "Meus Spotlight Banners" do Meu Império. Redesenhar preservando
  esses dois blocos é um passo desta entrega, não uma remoção.

Perguntas que já sei que existem, e que são minhas para responder:

1. **Vídeo e álbum juntos ou separados.** As duas abas saem da mesma `Gestao.tsx`
   e a de música já virou molde. Me diga se dá para entregar vídeo primeiro, com o
   desvio ligado só nessa aba, e se o álbum tem alguma regra a mais (faixas,
   Código único em EDIÇÃO CHARTS) que mude o tamanho do trabalho.

2. **O que cada uma escreve hoje.** Antes de desenhar, quero a lista por aba: qual
   endpoint, quais abas da planilha, quais colunas, em que ordem. Lembrando que em
   EDIÇÃO CHARTS o app só grava de A até Q — da R em diante são fórmulas, e o
   Código único em BD não se escreve nunca.

3. **O painel de entrada.** Me mostre como ele fica no Beta com os dois blocos
   preservados, e o que acontece com os quadrados que o menu Criar já repete. Não
   quero duas portas para a mesma coisa nem um item do Meu Império sem destino.

4. **"Material antigo".** A decisão 2 da entrega 1 propôs virar campo opcional
   dentro do formulário em vez de modo escolhido antes. Me diga se isso já valeu
   para música e se vale igual para álbum, onde existe a rota própria
   `/empire-play/gestao/album-antigo`.

5. **Onde esta entrega para.** Depois de vídeo, álbum e painel ainda restam
   `GestaoPreSave` (2.043 linhas), `album-antigo`, `PlaylistEditor`, `/album/$id/editar`
   e as áreas de Premiações, Ponto, Turnês e Market. Me diga o que entra nesta e
   onde você acha que eu devo parar e olhar antes de seguir.

O que eu NÃO quero que você toque nesta entrega:
- As falhas de contraste do app ESCURO (pré-existentes, decisão minha em 13/12).
- Qualquer coisa do projeto "aposentar a versão anterior" (caminho A).
- As 6 rotas de teste e diagnóstico (`/tv-teste-hls`, `/tv-teste-som`,
  `/beta-peca-envio`, `/acesso-rapido`, `/uso-do-app`, `/registro-album-pendente`).

O que quero ver medido no fim:
- **Acessibilidade:** 49 campos sem rótulo e 23 botões só-ícone sem nome (45% dos
  159 achados do unslop) estão nas telas desta fase. Tela nova nasce com rótulo e
  com nome; quero o número antes e depois de cada entrega.
- **O "Álbum undefined" do Meu Império** (seção 7 do projeto, 2 lugares): consertar
  quando a entrega tocar essas telas, e escrever a **regra 6 do detector**
  (`scripts/unslop-detector.ts`) para interpolação que imprime `undefined`/`null`
  em texto visível, para os outros casos aparecerem de uma vez.

## O número da auditoria (medido em 16/12, parcial)

Rodei `node scripts/navegador/tv-beta-auditoria.mjs` depois de juntar a caçada da
camada; o navegador local caiu perto do fim, então a rodada parou em **1.335
vereditos dos 1.768**, com **1.197 OK e 138 falhas**: 89 de alvo de toque, 40 de
contraste AA e 9 de texto cortado. As duas contagens que fecharam — **89 de alvo de
toque e 9 de texto cortado** — são exatamente as de 15/12, então **não houve
regressão** com a fase 7 nem com o conserto da camada; o contraste parou em 40 das
62 porque a rodada não chegou ao fim. Esse parcial é de ANTES da entrega 1, que
cadastrou 3 cenas novas.

**Vale rodar a auditoria inteira no começo desta entrega** e me dar o número
fechado: o 1608/1768 é de 15/12 e já não é a referência.

## Correção ao projeto, medida em 16/12

O projeto diz "71 rotas, 38 cenas; a auditoria não as enxerga". Isso já não valia
antes mesmo desta fase: a varredura do Modo claro cadastrou cenas novas e eram **85
cenas cobrindo 41 rotas**, com **16 das 28 telas da lista já medidas** (`/acoes/*`,
`/tours`, `/market*`, `/premiacoes*`, `/ponto/valores`, `/ponto/distribuir`,
`/ponto/playlists`, `/empire-play/playlists/nova`, `/empire-play/albuns-antigos` e
`/artistas`). Elas já reprovam — é de onde vem boa parte do salto da auditoria de
1119/1128 para 1608/1768.

As que **ainda não** têm cena são as maiores que faltam:
`/empire-play/gestao-presave` (2.043 linhas), `/empire-play/gestao/album-antigo`,
`/album/$id/editar`, `/empire-play/playlists/$id/editar`, `/tours/$nome` (1.164),
`/ponto/playlists/planilha`, `/ponto/distribuir/planilha`,
`/empire-play/presave/$id`, `/gestao-usuarios` e `/festivais/inscricao`. Cadastrar a
cena de cada uma **antes** de redesenhar dá o número "antes" de graça.

## Pendências que ficam (nenhuma é desta entrega, a menos que eu diga)

- **Catraca `original-intocado` vermelha no main**, achada em 16/12: os commits de
  integridade de álbum mudaram `src/cronJobs.ts` e `src/server.ts` sem escrever o
  motivo, então `bun test scripts/original-intocado.test.ts` dá 2 falhas **no main
  puro**. Quem fez a mudança redige o motivo; não inventar.
- **10 arquivos mortos (425 linhas)** travados pela catraca "arquivo morto" da fase
  6. Só apaga se eu pedir.
- **Causa de origem da camada do player** (16/12): o conserto fez a camada nascer
  visível e fechar sempre (0 reprovações em 9 rodadas), mas **por que** o
  framer-motion não inicia a animação de entrada daquele elemento continua sem
  resposta. O encaixe do vídeo do YouTube (`LugarDoVideo`) depende de `assentou`.
- **casca-beta:** 6 reprovações em `[Links diretos]` e 15 em `[Criar]` — várias são
  exatamente as telas desta fase.
- **casca-1c:** dois pontos frágeis, `Clipe Teste` (linha 1271) e `abrirMenu`.
- **Sonda de contraste:** `fundoEImagem` ainda manda para `incertos` tudo que tem
  ancestral com `background-image`.
- **Meus passos, que só eu posso dar:** publicar e testar a mensagem pela prévia e
  rodar o SQL da 1d.2; abrir `/tv-teste-hls` numa transmissão (Task 17 da 1d);
  ligar a leitura do Social no D1 pelo painel da Gestão.
- **Avulsas:** ramo `claude/seguranca-editar-1796647443` esperando revisão;
  duplicidade "Votação do VMA aberta" / "Votação do VMA"; regravar a base do
  `cor-sem-token`; `cobertura-funcionalidades.md` linhas 266-272 ainda falam da
  Bolsa; tokens `--sidebar-*` e `--chart-*` órfãos.
