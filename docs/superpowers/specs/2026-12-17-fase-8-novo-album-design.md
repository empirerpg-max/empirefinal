# Fase 8, entrega 3 — "Novo álbum" no Beta (desenho)

Data: 17/12/2026. Molde: as entregas 1 (Nova música) e 2 (Novo vídeo).

Objetivo: a aba **Álbum** da Gestão de hoje (`src/components/EmpirePlay/Gestao.tsx`)
passa a ter uma tela própria do Beta, como já têm música e vídeo, **sem mudar
nada no comportamento** — mesmos campos, mesmas travas, mesmos endpoints,
mesmas mensagens.

## 1. O que existe hoje (levantamento)

### Tamanho

| Peça | Linhas | Onde |
|---|---|---|
| Interface da aba (os dois formulários) | **695** | 2749–3443 |
| `handleSubmitAlbum` (registrar) | 198 | 1339–1537 |
| `handleSubstituirAlbum` (substituir) | 131 | 1537–1668 |
| `FaixaEditor` (editor de uma faixa) | 205 | 242–446 |
| Ajudantes puros (`TrackConfig`, `faixaExigeFoco`, `salvarFocosFaixas`, `recalcularOrdemPorDisco`, `TIPOS_ALBUM`, `TIPOS_ALBUM_MULTIDISCO`) | 92 | 69–160 |

Para comparar: o vídeo tinha **369** linhas de interface e **um** formulário.
O álbum é **quase o dobro** e tem **dois**.

### Dois formulários na mesma aba

`albumObjetivo` escolhe qual aparece:

- `"a"` **Registrar** → `<form onSubmit={handleSubmitAlbum}>` (linha 2846)
- `"b"` **Substituir nos Charts** → `<form onSubmit={handleSubstituirAlbum}>` (linha 3128)

Entra em `"b"` direto pelo atalho `?acao=substituir`.

**Guarda morta:** `handleSubmitAlbum` começa com

```ts
if (albumObjetivo === "b") {
  setErrorMsg('Substituir álbum nos charts ainda não está disponível — use "Registrar" por enquanto.');
  return;
}
```

Essas 5 linhas **nunca rodam**: quando `albumObjetivo === "b"` o formulário
que chama `handleSubmitAlbum` nem é renderizado. O "Substituir" funciona,
pelo handler próprio. A mensagem é resíduo de quando o modo não existia.

### Estados (686–735)

`albumObjetivo`, `tituloAlbum`, `tipoAlbum` (padrão `"Álbum"`),
`encartesFiles: File[]`, `totalFaixasCount` (padrão **3**, mín. 1, máx. 30),
`faixasConfig: TrackConfig[]`, `albumRetroativo`, `dataLancamentoRetroativo`,
`albumSubstQuery`, `albumSubstSelecionado: MeuAlbum | null`,
`substNovasFaixasCount` (padrão 0), `substNovasFaixas: TrackConfig[]`,
`encarteAtual: string[]`.

Compartilhados com as outras abas: `artistaResponsavel`, `capaFile`,
`capaPreview`, `capaUrlAlbumInput`, `extraAlbum`, `materialAntigo`,
`dataLancamentoAntigo`.

Dois efeitos sincronizam contagem → lista (850–873), **preservando**
`mediaFile` e `letra` das faixas já preenchidas (correção de um bug real
registrado no comentário: mexer na quantidade apagava áudio e letra de todas
as faixas, sem aviso).

### Material antigo liga o retroativo

Efeito da linha 718: `materialAntigo && activeTab === "album"` →
`setAlbumRetroativo(true)` e copia a data. O álbum **não** tem campo de data
próprio para material antigo: reaproveita o mecanismo do retroativo.

### `TrackConfig` e as regras de faixa

Campos: `num`, `titulo`, `inedita`, `tipoSingle`, `tipoMusica`,
`participantes` (até 5), `mediaUrl`, `mediaFile`, `letra`, `abrirTopico`,
`buscaQuery` (só UI), `disco`, `foco`.

```ts
function faixaExigeFoco(f: TrackConfig, retroativo = false): boolean {
  return !retroativo && f.inedita && !!f.abrirTopico &&
    (f.tipoSingle || "TRACKLIST ALBUM") !== "TRACKLIST ALBUM";
}
```

`recalcularOrdemPorDisco` reinicia `num` em 1 a cada disco (estilo Spotify).
Multidisco só aparece em `TIPOS_ALBUM_MULTIDISCO = ["Deluxe", "Edição Especial"]`.

`salvarFocosFaixas` grava o foco **depois** do POST, casando disco + número +
título com os códigos únicos devolvidos; falha não desfaz o álbum, só troca a
mensagem para *"Música registrada, mas o foco não foi salvo. Defina na edição."*

### Validação — Registrar

1. Artista do Álbum
2. Título do Álbum
3. Data, se retroativo
4. Por faixa, nesta ordem: título (mensagem diferente para inédita × existente),
   link **ou** arquivo de áudio se inédita, foco se `faixaExigeFoco`

### Validação — Substituir

1. Álbum selecionado
2. Por faixa nova: título, áudio se inédita, foco (`faixaExigeFoco` **sem** o
   retroativo)

### Uploads

| O quê | Pasta | Nome |
|---|---|---|
| Capa | `musica` | `CAPA_ALBUM_{artista}_{titulo}_{ts}.jpg` |
| Encarte (um por vez, progresso "encarte N de M") | `album` | `ENCARTE_{i+1}_{artista}_{titulo}_{ts}.jpg` |
| Áudio de faixa inédita | `musicaAudio` | `AUDIO_{artista}_{titulo da faixa}_{ts}` |

`capaUrlAlbumInput` (link colado) **tem prioridade** sobre `capaFile`.

**A capa do álbum não passa pelo recorte** — decisão registrada em comentário
no código ("capa de música/álbum fica de fora do editor de recorte, por pedido
explícito"). Só a capa de vídeo recorta (16:9). Nada de recorte nesta entrega.

### Endpoints

- Registrar: `POST /api/gestao/album`
- Substituir: `POST /api/gestao/album/substituir`

O de registrar devolve `codigoUnico`, `codigosFaixasIneditas`,
`faixasIneditasEsperadas` e `faixasIneditasGravadas`. A diferença entre as
duas últimas vira o aviso *"ATENÇÃO: N de M faixa(s) inédita(s) não foram
gravadas (provável limite da API do Sheets)…"* — outro bug real já corrigido
na tela de hoje (álbum de 12 faixas publicando 5 em silêncio).

### Catálogo

`myAlbuns` (linha 558) = `meusAlbunsLancados` filtrado pelos artistas do
jogador. Busca por `label`, 20 primeiros, vazio mostra *"Nenhum álbum
encontrado."* Selecionar carrega `encarteAtual` do álbum.

No Substituir, a lista final do encarte é `encarteAtual` (o que o jogador não
removeu) **+** os novos enviados — nunca mais o upload cego que trocava tudo.

### Limpeza após publicar

**Registrar:** título, capa (arquivo, link, prévia), encartes, extra,
retroativo, as duas datas. **Não** limpa artista nem `faixasConfig`.

**Substituir:** álbum selecionado, busca, contagem de faixas novas, capa,
encartes, `encarteAtual`.

### O que o álbum NÃO tem

A folha de confirmação antes de publicar (`setConfirmacao`) existe **só** para
música (1035) e vídeo (1220). O álbum publica direto no clique.

## 2. O que proponho

Mesmo molde das duas entregas: módulo puro + hook + tela, nada tocado em
`Gestao.tsx`.

| Arquivo | O quê |
|---|---|
| `src/lib/gestao/novoAlbum.ts` | regras puras: tipos, validação dos dois modos, `montarPayload` × 2, `subirArquivosAlbum`, mensagens |
| `src/lib/gestao/novoAlbum.test.ts` | testes do módulo + travas que leem `Gestao.tsx` |
| `src/components/Gestao/beta/useNovoAlbum.ts` | estado e envio dos dois modos |
| `src/components/Gestao/beta/TelaNovoAlbum.tsx` | a tela |
| `src/components/Gestao/beta/FaixaAlbum.tsx` | o `FaixaEditor` nas peças do Beta |
| `scripts/navegador/gestao-novo-album.mjs` | roteiro |
| `src/routes/empire-play.gestao.index.tsx` | 1 linha: `tab === "album"` → `TelaNovoAlbum` |

## 3. Duas decisões para o dono

### (a) Uma entrega ou duas?

695 linhas de interface e dois formulários independentes. Dividir em
**3a = Registrar** e **3b = Substituir nos Charts** deixa cada pedaço do
tamanho do vídeo (que fechou em 9 tarefas e 398 verificações) e dá um commit
verificado no meio, em vez de uma entrega longa que o limite de uso pode
derrubar pela metade.

Custo de dividir: enquanto a 3a estiver pronta e a 3b não, a aba Álbum no
Beta precisa decidir o que faz no modo "b" — ou mostra o formulário antigo
(misturar tela antiga e nova na mesma aba), ou a rota só desvia para o Beta
quando `albumObjetivo === "a"`.

### (b) O álbum ganha a folha de confirmação?

Música e vídeo mostram o resumo antes de publicar; o álbum não — e o álbum é
justamente o que mais tem para conferir (N faixas, encarte, discos). Posso:

- **Fidelidade:** publicar direto, como hoje.
- **Coerência:** dar a folha de confirmação ao álbum também, com o resumo das
  faixas.

A segunda é uma mudança de comportamento, não só de aparência — por isso não
decido sozinho.

### A guarda morta

Seja qual for a resposta, **não** levo as 5 linhas da mensagem *"ainda não
está disponível"* para o Beta: elas não rodam na tela de hoje. Fica anotado
aqui para a fidelidade ficar registrada.

## 4. Decisão do dono (17/12)

**1. Dividir:** entrega **3a = Registrar álbum**, entrega **3b = Substituir nos
Charts**.

**2. O álbum ganha a folha de confirmação.** Não é desenho novo: é a mesma peça
das entregas 1 e 2 (`montarResumo` no módulo puro, `pedirConfirmacao` /
`fecharResumo` no hook, `<Folha titulo="Confirmar publicação" movimento="beta">`
na tela, com "Publicar agora" e "Voltar e revisar"). É a única mudança de
comportamento desta entrega, e foi pedida.

### O resumo do álbum

Itens: Artista do Álbum, Título, Tipo, e a lista de faixas numerada (disco
quando multidisco), cada uma marcada como inédita ou existente e sinalizando
quais saem como single agora.

Aviso: só no retroativo / material antigo — *"o álbum entra nos charts já na
semana correspondente a essa data e todas as faixas entram como pendentes"*,
que é o que a tela de hoje já diz no próprio formulário. Sem aviso inventado
para os outros casos.

## 5. A condição da rota (achado que muda o desvio)

O menu Criar tem **três** entradas para o álbum (`src/lib/casca/criar.ts`
109–112):

| Item | Search |
|---|---|
| Registrar novo | `?tab=album` |
| Substituir nos Charts | `?tab=album&acao=substituir` |
| Retroativo | `?tab=album&acao=retroativo` |

Copiar o desvio do vídeo (`tab === "album" && !acao`) mandaria o **Retroativo**
para a tela antiga — e o retroativo é parte do Registrar, não um modo à parte.
Então na 3a:

```tsx
if (beta && tab === "album" && (!acao || acao === "retroativo")) return <TelaNovoAlbum … />;
```

com `retroativoInicial={acao === "retroativo"}`. Na 3b, `acao === "substituir"`
entra na mesma condição.

Até a 3b, "Substituir nos Charts" continua caindo na Gestão de hoje — é a
metade antiga que a divisão assume. Dentro da tela nova, escolher "Substituir
nos Charts" no seletor de objetivo navega para `?acao=substituir`, chegando no
mesmo formulário de hoje: nenhum texto novo inventado, e a 3b só troca esse
desvio pela tela nova.

## 6. Fora do escopo (registrado, não tocado)

`/empire-play/gestao/album-antigo` (`src/routes/empire-play.gestao.album-antigo.tsx`)
é uma **rota separada**, com formulário próprio, aberta pelo item "Material
antigo" do Criar — não é a aba Álbum e não tem nada em comum com ela. É mais
uma tela antiga dentro do Beta, para o projeto `telas-antigas-no-beta.md`.
Não entra nesta entrega.
