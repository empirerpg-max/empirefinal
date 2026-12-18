# Fase 8, entrega 3b — plano (Substituir nos Charts)

Levantamento: `docs/superpowers/specs/2026-12-18-fase-8-substituir-album-3b.md`.
Decisão do dono (18/12): **dois modos na mesma tela**, com o seletor "O que você
quer fazer?", como é hoje.

## Como fica por dentro

A tela nova vira o hospedeiro dos dois modos. O modo Registrar é o que a 3a já
construiu; o Substituir entra ao lado, em arquivos próprios, para não inchar
nada:

| Arquivo | O quê | Novo? |
|---|---|---|
| `src/lib/gestao/substituirAlbum.ts` | regras puras (validar, encartes finais, resumo, payload) | novo |
| `src/components/Gestao/beta/useSubstituirAlbum.ts` | estado e `salvar` | novo |
| `src/components/Gestao/beta/SubstituirAlbum.tsx` | o formulário | novo |
| `src/components/Gestao/beta/TelaNovoAlbum.tsx` | ganha o seletor e escolhe o modo | muda |
| `src/routes/empire-play.gestao.index.tsx` | perde a trava `substituindo` | muda |

O título da tela acompanha o modo ("Novo álbum" / "Substituir nos Charts") em
vez de dizer "Novo álbum" enquanto se substitui. É divergência mínima, para
registrar no código.

## As tarefas

### Grupo 1 — a base (tarefas 1 e 2)

**1. Regras puras + testes.** `substituirAlbum.ts`: `validarSubstituicao`
(álbum escolhido; cada faixa nova com título, áudio e foco quando exigido — as
mesmas mensagens de hoje, faixa por faixa), `encartesFinais` (o que sobrou das
miniaturas + o que for enviado; **ausente ≠ vazio**, a diferença que deixa
limpar o encarte), `montarResumoSubstituicao`, `montarPayloadSubstituicao`,
`mensagemSucessoSubstituicao`. Reaproveita `faixaExigeFoco` e
`ajustarQuantidade` da 3a.
*Verificação:* `bun test src/lib/gestao/substituirAlbum.test.ts` — cobrindo o
`[]` que limpa contra o `undefined` que não mexe, já que é a regra que o
servidor lê de formas diferentes.

**2. O seletor e a rota.** Os dois cartões no topo da tela nova, como
`role="radio"` de verdade (hoje são `<div onClick>`, sem teclado), o modo
inicial vindo de `?acao=substituir`, e a trava `substituindo` da rota removida —
o desvio volta a ser `tab === "album"`.
*Verificação:* roteiro novo conferindo que `?acao=substituir` abre no modo
Substituir, que `?tab=album` abre no Registrar, que o seletor troca os dois nos
dois sentidos, e que **voltar (popstate) para a entrada do Substituir continua
no Substituir** — o limite conhecido que a 3b resolve.

### Grupo 2 — escolher o álbum (tarefas 3 e 4)

**3. A busca.** Campo, lista de até 20 resultados dos álbuns dos artistas
vinculados, escolha vira cartão com "Trocar". Ao escolher, carrega o encarte
atual daquele álbum.
*Verificação:* roteiro — digitar filtra, escolher fecha a lista e mostra o
cartão, "Trocar" volta ao campo, e nenhuma sugestão fica cobrindo o botão.

**4. Quando a lista não chega.** Erro visível com "tentar de novo"
(`LoadErrorState`), em vez do silêncio de hoje, e um estado vazio honesto para
quem não tem álbum nenhum — hoje os dois casos parecem a mesma coisa.
*Verificação:* roteiro com a rota respondendo 500 e com ela respondendo `[]`,
conferindo que os dois dizem coisas diferentes.

### Grupo 3 — o conteúdo (tarefas 5 e 6)

**5. O encarte atual, editável.** Miniaturas do que já existe, cada uma com
remover (alvo de toque de 44 px — o de hoje tem 24), e o aviso de quantas
imagens novas foram escolhidas.
*Verificação:* roteiro — remover uma miniatura tira só ela; remover todas e
salvar manda `[]` (limpa); não mexer em nada não manda o campo.

**6. Faixas novas e nova capa.** Quantidade de 0 a 30 (opcional, começa em 0),
`FaixaAlbum` reaproveitado sem mudança, capa por arquivo ou link, com o link
ganhando do arquivo como na 3a.
*Verificação:* roteiro — 0 faixas é válido; a faixa inédita exige áudio; a já
existente vem do chart; o progresso nomeia cada arquivo.

### Grupo 4 — fechar (tarefas 7 e 8)

**7. Folha e salvar de verdade.** Mesma folha de confirmação da 3a (resumo do
que muda: álbum, capa nova, quantas imagens ficam, quantas faixas entram),
`POST /api/gestao/album/substituir`, progresso por arquivo, foco das faixas
novas no disco 1, e a mensagem do servidor aparecendo inteira quando ele recusa
(duplicata com a lista de títulos, pre-save em andamento).
*Verificação:* roteiro comparando o corpo do POST campo a campo (com a
serialização que ordena chaves, aprendizado 61) e conferindo as duas recusas de
409 com a mensagem do servidor na tela.

**8. As cenas nas auditorias.** Cenas novas em `cenas-beta.mjs`
(`gestao-substituir-album`, `-escolhido`, `-confirmar`), entrando na auditoria
de contraste do Beta e na de não-texto, nos dois temas, no mesmo commit.
*Verificação:* `tv-beta-auditoria` e `contraste-nao-texto` nos dois temas, e
`rota-sem-cena.test.ts`.

## A cada passo

Commit pequeno por grupo verificado. Ao fim de cada grupo: `bun test
src/lib/gestao/`, `original-intocado`, `cor-sem-token --conferir` e o roteiro
novo inteiro. Ao fim da entrega: `anterior-igual` (a versão anterior não pode
mudar), as duas auditorias nos dois temas, e uma revisão de IA só, no fim, como
o modo econômico pede.

**Esperas em roteiro:** por condição, nunca por relógio — o flake de 18/12
(`6ca26e31`) nasceu de um `waitForTimeout` de 2,5 s que o envio de três
arquivos estourou. Reaproveitar o `confirmar` do roteiro do álbum.

## O que esta entrega NÃO faz

As cinco pendências do levantamento continuam de pé, menos as duas que o
trabalho resolve por tabela (o silêncio da lista, na tarefa 4; o seletor sem
teclado, na tarefa 2). Em especial: duplicata segue impeditiva (quem recusa é o
servidor), e o campo de quantidade segue apagando o preenchido quando se digita,
como na tela de hoje e na 3a.
