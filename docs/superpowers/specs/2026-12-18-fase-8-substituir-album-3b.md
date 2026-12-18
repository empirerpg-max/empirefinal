# Fase 8, entrega 3b — "Substituir nos Charts" (levantamento)

O outro caminho da aba Álbum, o que sobrou da 3a. Hoje ele ainda abre a Gestão
antiga: o item **Substituir** do Criar manda `?tab=album&acao=substituir`, e a
rota segura essa combinação na tela de hoje (a trava `substituindo` em
`src/routes/empire-play.gestao.index.tsx`).

## O tamanho, medido

| Peça | Onde | Linhas |
|---|---|---|
| Formulário do Substituir | `Gestao.tsx` 3126–3347 | **222** |
| `handleSubstituirAlbum` | `Gestao.tsx` 1537–1672 | **136** |
| Seletor "O que você quer fazer?" | `Gestao.tsx` 2809–2842 | 34 |

É **um terço** da 3a (695 + 329). O editor de faixa, que era metade do trabalho
lá, já está pronto e é o mesmo.

## O que já existe e serve inteiro

Da 3a: `FaixaAlbum.tsx` (faixa inédita ou já em chart, com foco do lançamento),
e de `src/lib/gestao/novoAlbum.ts` o `faixaExigeFoco`, o `subirArquivosAlbum`, o
`casarFocosFaixas` e o `ajustarQuantidade`. Das peças do Beta: `Folha`,
`CAMPO_EDITOR`, `BOTAO_PRI`/`BOTAO_SEC`, `LoadErrorState`, `FaixaEnvio`.

## O que é novo, e só existe aqui

1. **Escolher qual álbum.** Campo de busca sobre `/api/gestao/meus-albuns`
   (`MeuAlbum`: `topicId`, `label`, `artist`, `title`, `capaUrl`, `encarte[]`),
   filtrado pelos artistas vinculados ao jogador, até 20 resultados. Escolhido,
   vira um cartão com "Trocar". Nada na 3a faz isso — o mais perto é a busca de
   música existente dentro do `FaixaAlbum`, e o padrão de lista dá para seguir.
2. **O encarte atual, editável.** Mostra as imagens já cadastradas em
   miniatura, cada uma com remover, e a lista final gravada é *o que sobrou + o
   que for enviado agora*. É a parte mais cuidadosa da tela de hoje (tem
   comentário explicando que antes anexava às cegas), e precisa chegar inteira.
3. **Faixas novas são opcionais** e começam em **0** (na 3a começam em 3): dá
   para salvar só trocando a capa.
4. **Não tem**: tipo de álbum, multidisco, retroativo, data, material extra,
   quantidade total de faixas. Só capa, encarte e faixas novas.

## O contrato do envio

`POST /api/gestao/album/substituir` → `completarAlbumExistente`
(`gestaoController.ts` 3157). Corpo: `albumTopicId`, `novaCapaUrl?`,
`novosEncartesUrls?`, `novasFaixas?`, `nomeJogador`, `jogadorId?`. Os campos
`dataLancamento` e `weeksOverride` existem no tipo mas **não são desta tela** —
são da migração de álbuns legados.

Detalhes que o servidor decide, e a tela só obedece:

- **`novosEncartesUrls` ausente ≠ vazio.** Ausente não mexe no encarte; `[]`
  limpa a coluna. É o que faz o "remover todas" funcionar.
- **Faixa inédita com título que já existe no álbum é recusada (409)**, com a
  lista de quais. É a proteção das três "Pretty Woman" da Jessica Johnson.
- **Álbum de pre-save em andamento é recusado (409)** para não duplicar o que
  o cron ainda vai gravar.
- O foco das faixas novas é gravado **sempre no disco 1** — a substituição não
  manda disco.

## Achados, para o dono decidir (nada consertado)

1. **A tela não diz quando a lista de álbuns não chegou.** O `fetch` de
   `/api/gestao/meus-albuns` cai num `console.error` e pronto: o jogador vê um
   campo de busca que nunca acha nada e não tem como saber se é porque ele não
   tem álbum, ou porque o app não conseguiu ler. Mesmo defeito que o chart
   tinha na 3a, onde virou erro visível com "tentar de novo".
2. **Duplicata aqui é impeditiva**, ao contrário do que foi pedido para a
   música na entrega 1 ("só retomar informando qual música existe, não
   impedir"). Aqui quem recusa é o servidor, e por um motivo registrado (as
   três cópias da mesma faixa). Mudar isso seria mexer no backend — fora do
   escopo desta entrega. A tela nova mostra a mensagem do servidor, com os
   títulos, como hoje.
3. **Os dois cartões do seletor são `<div onClick>`** — sem papel, sem foco, sem
   teclado. Na tela nova viram botões de verdade (`role="radio"`), o que é
   correção de acessibilidade, não desenho novo.
4. **O campo de quantidade tem o mesmo defeito da 3a** (digitar "15" com faixas
   preenchidas apaga o que estava escrito). Aqui o mínimo é 0, então digitar
   apaga *todas*. Está na mesma pendência já aberta.
5. **A lista de sugestões é `absolute z-10`** e cobre o que está embaixo —
   mesma pendência antiga da lista de participantes.

## O que a 3b resolve de graça

A trava `substituindo` da rota deixa de existir: com os dois modos na tela nova,
o desvio volta a ser `tab === "album"`, simples. Some junto o limite conhecido
que está escrito lá — voltar (popstate) para a entrada do Substituir cair no
Registrar, porque o `?acao=` já saiu da URL.

## A pergunta de desenho

Hoje os dois modos moram na **mesma** tela, escolhidos por um seletor "O que
você quer fazer?" no topo (`albumObjetivo`, que o `?acao=substituir` já inicia
em "Substituir"). A tela nova da 3a não tem esse seletor — nasceu só Registrar.

Duas saídas:

- **A — o seletor vem junto** (fidelidade ao que existe): a tela nova ganha os
  dois cartões no topo e os dois formulários, e o jogador troca de modo sem
  sair da tela, como hoje.
- **B — duas telas** (`TelaSubstituirAlbum` separada, aberta pelo atalho): mais
  simples por dentro, mas muda o que existe — quem entrou pelo Registrar não
  consegue mais trocar para Substituir sem voltar ao menu Criar.
