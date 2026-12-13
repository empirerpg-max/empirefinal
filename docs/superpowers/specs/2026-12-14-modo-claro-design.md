# Fase 5 — Modo claro (desenho)

> **Estado: esperando o OK do dono.** Nada de código até ele aprovar.

## O que é

O jogador escolhe entre tema escuro (o de hoje) e tema claro, e o app inteiro
do Beta muda. A versão anterior não muda em nada.

## Por que agora

É a última fase de aparência antes da limpeza (fase 6). As fases 1 a 4b já
deixaram os tokens de cor definidos; falta ligá-los.

## O que eu encontrei (e muda o tamanho da fase)

1. **O claro já está escrito, mas pela metade.** `src/styles.css` tem um bloco
   `.tema-claro` com 20 tokens do Beta (`--superficie-1`, `--texto-secundario`,
   `--linha`, `--destaque`, `--alta`, `--queda`, `--ouro`…), todos com valores
   que já passam contraste AA. Mas ele **não** define os tokens de base
   (`--background`, `--foreground`, `--card`, `--popover`, `--muted-foreground`,
   `--border`, `--input`, `--secondary`). Ligar o `.tema-claro` hoje deixaria o
   fundo da página preto com texto escuro por cima.
2. **O `dark` é fixo, e está em DOIS lugares.** `src/routes/__root.tsx:456`
   tem `<html lang="pt-BR" className="dark">` e a linha 486 tem
   `<body className="dark bg-background text-foreground">`. O bloco `.dark`
   do `styles.css` troca a paleta inteira (é ele que manda hoje, não o
   `:root`). Medido na prévia: tirar o `dark` só do `<html>` **não muda nada**,
   porque o `.dark` do `<body>` redefine as variáveis para a página inteira.
   Quem for construir tem de mexer nos dois.
3. **O trabalho de verdade não são os tokens: são as cores cruas.** Medido
   agora, no `src/`: **5.056 classes de cor cruas** (`text-white`,
   `border-white/10`, `bg-neutral-900`, `text-neutral-400`…) em **156
   arquivos**, mais **142 cores em hexadecimal**. São o triplo da estimativa de
   "~2.800" anotada no `proximos-passos.md`. Essas classes não olham para token
   nenhum: enquanto existirem, trocar o tema não muda nada nelas.
4. **Mas elas se repetem muito.** São só **331 classes distintas**, e as 25 mais
   usadas cobrem **3.614 das 5.056 ocorrências (71%)**:

   | Classe | Vezes | | Classe | Vezes |
   |---|---:|---|---|---:|
   | `border-white/10` | 652 | | `text-neutral-300` | 99 |
   | `text-white` | 563 | | `bg-white/10` | 84 |
   | `bg-white/5` | 278 | | `text-red-400` | 82 |
   | `text-neutral-400` | 263 | | `border-emerald-500` | 65 |
   | `text-neutral-500` | 216 | | `text-amber-400` | 62 |
   | `bg-white` | 208 | | `bg-neutral-800` | 61 |
   | `text-emerald-400` | 181 | | `bg-neutral-950` | 54 |
   | `bg-neutral-900` | 159 | | `text-neutral-600` | 53 |
   | `border-white/5` | 133 | | `placeholder-neutral-500` | 50 |
   | `text-black` | 102 | | `bg-emerald-500` | 46 |

5. **O projeto já tem as duas provas de que essa fase precisa**, e nenhuma
   delas gasta token de IA:
   - `scripts/navegador/anterior-igual.mjs` compara dois servidores e exige
     HTML igual e **0 pixel diferente**;
   - `scripts/navegador/tv-beta-auditoria.mjs` mede **contraste calculado de
     verdade** (`cr < 4.5`, ou 3 para texto grande — linha 110) em ~50 cenas que
     cobrem o Beta inteiro.

## Prévia medida (14/12)

Antes de escrever o desenho eu liguei o tema claro **no app de verdade**,
injetando CSS pelo navegador (nada mudado no repositório;
script descartável). Três estados, na `/social` e na `/charts`, a 390 px:

| Estado | O que dá |
|---|---|
| `.tema-claro` como está hoje | Superfícies clareiam, **textos continuam brancos**: "Vídeos", "Tá na Mídia", "Explorar" e "Artista Teste" somem. É o problema. |
| \+ tokens de base | Fundo e cartão clareiam; ainda sobram as classes cruas. |
| \+ as 25 classes cruas mais usadas → token | **Fica bom.** Trilho de ações e legenda sobre a foto continuam escuros, que é o certo. |

Isso é a prova de que a abordagem B funciona e de que 25 linhas de
mapeamento já entregam a maior parte do resultado.

## Objetivos

- O jogador escolhe Claro ou Escuro e o Beta inteiro obedece.
- O escuro continua **exatamente** como está hoje, pixel por pixel.
- Todo texto do claro passa contraste AA, provado por script e não por olho.
- A escolha vale antes da primeira pintura (sem piscar escuro e depois clarear)
  e **sem nenhuma leitura no D1**.

## Não-objetivos

- A versão anterior não ganha tema claro (continua com `dark` fixo).
- O escuro não é redesenhado nem "melhorado" de passagem.
- Não é um ajuste de admin: é por jogador, no aparelho dele.

## Anti-objetivos (o que faria a fase fracassar mesmo "funcionando")

- Uma tela que fica ilegível no claro (texto branco sobre fundo claro).
- Qualquer pixel do escuro mudar.
- O tema custar leitura no servidor a cada tela.
- Texto que está **em cima de foto ou vídeo** virar escuro e sumir.

## Restrições

- Versão anterior idêntica byte e pixel (`anterior-igual.mjs`).
- Nenhuma cor nova fora de token (`scripts/cor-sem-token.ts --conferir`).
- Regra do voltar: a folha de escolha usa `useHistoryOverlay`/`Folha`.
- Plano gratuito: o tema não pode gerar pedido ao servidor.

## Abordagens

**A — Tela a tela, à mão** (o que o `proximos-passos.md` supunha).
156 arquivos, revisão humana por tela. Caro em token, lento, e uma classe
esquecida só aparece quando um jogador abre aquela tela. Recusada.

**B — Substituição automática + duas provas automáticas. ← a que eu faria.**
Uma tabela que liga classe crua → token (`border-white/10` → `border-linha`,
`bg-neutral-900` → `bg-superficie-1`, `text-neutral-400` →
`text-texto-secundario`…), um script que reescreve os arquivos, e duas provas:
  - **no escuro**, `anterior-igual` entre o app antes e depois da substituição:
    0 pixel diferente;
  - **no claro**, a auditoria de contraste nas ~50 cenas: nenhum texto abaixo de
    AA.

O que faz isso funcionar: **o valor escuro de cada token tem de ser igual ao da
classe que ele substitui**. Aí a substituição é, por construção, um nada no
escuro — e isso é mecanicamente verificável. Uma substituição errada aparece na
hora, como pixel diferente.

### Correção importante (leitura de 14/12): hoje só 20% casam

Eu tinha escrito que "o valor escuro de cada token já é igual ao de hoje". **Medido,
não é.** Só três classes casam exatamente com um token existente, porque os tokens
foram escritos com o mesmo valor delas:

| Classe | Vezes | Token | Valor escuro do token |
|---|---:|---|---|
| `border-white/10` | 652 | `--linha` | `color-mix(in oklab, white 10%, transparent)` |
| `bg-white/5` | 278 | `--superficie-1` | `color-mix(in oklab, white 5%, transparent)` |
| `bg-white/10` | 84 | `--superficie-2` | `color-mix(in oklab, white 10%, transparent)` |

São **1.013 das 5.056 ocorrências (20%)** (o levantamento dizia 1.014; o substituidor e um `grep` independente dão 1.013 — erro de um na medição à mão). Nas outras o token mais próximo tem outro
valor: `text-neutral-400` é `#a3a3a3`, mas `--texto-secundario` no escuro é
`oklch(0.704 0.04 256.788)` (mais escuro e puxado para o azul); `text-emerald-400` não é
o `--alta` (`#10b981`, que é o emerald-500); `bg-neutral-900` (`#171717`) não é o
`--background` do `.dark` (um quase-preto azulado). Trocar assim **mudaria o escuro** em
centenas de lugares — e "nenhum pixel do escuro muda" é anti-objetivo desta fase.

### A regra que resolve: um token por valor escuro, valor claro compartilhado

Cada classe crua vira um token **cujo valor escuro é exatamente a cor que ela tem
hoje**. Vários tokens podem (e devem) apontar para o **mesmo** valor no claro.

Exemplo: `text-neutral-300`, `-400`, `-500` e `-600` viram quatro tokens com quatro
valores escuros diferentes (idênticos aos de hoje, logo zero pixel mudado) e **o mesmo**
`#565068` no claro. O escuro fica intacto e a paleta clara continua pequena e coerente —
que é o que o dono pediu ("coerência com a identidade visual").

O custo disso é mais nomes no `@theme`, não mais trabalho de desenho.

**C — Claro por filtro de inversão no CSS.** Barato de escrever e péssimo de
olhar: inverte foto, capa de álbum e os gradientes de artista. Recusada.

## As três famílias de cor (é aqui que mora o julgamento)

A substituição não é cega. Cada uma das 331 classes cai em uma destas:

1. **Vira com o tema** — superfície, texto secundário, linha, campo.
   Mapeamento direto para token. É a maioria.
2. **Fica igual nos dois** — o que está **sobre foto ou vídeo**: legenda de
   post, trilho de ações em vidro, véu, selo, e os 10 gradientes de artista.
   Os tokens já existem e já estão iguais nos dois temas de propósito
   (`--texto-sobre-midia`, `--veu-midia`, `--vidro-acoes`, `--vidro-selo`).
3. **Semântica** — Ao vivo, alta, queda, ouro, destaque. Tokens já existem, com
   valor claro já escolhido para passar AA.

O caso perigoso é um só: **`text-white` (563 vezes)**. Sobre uma superfície ele
tem de virar `text-foreground`; sobre uma foto tem de continuar branco. Decidir isso
olhando o código são 563 palpites.

**Então não se decide no escuro: deixa-se o `text-white` de fora da primeira passada.**
No claro ele fica branco sobre fundo claro, e a auditoria de contraste **lista exatamente
quais** estão errados — contraste perto de 1:1 não escapa. A lista medida substitui os
563 palpites por um punhado de casos reais, e só esses mudam. Mesma coisa para
`bg-white` (208) e `text-black` (102).

## O que o jogador vê

A folha do selo **BETA** já tem três linhas ("Reportar um problema", "Como
usar", "Voltar para a versão anterior"). Ganha uma quarta:

```
┌──────────────────────────────────┐
│  Você está no Beta test       ✕  │
├──────────────────────────────────┤
│ 🐞  Reportar um problema       › │
│ 📖  Como usar                  › │
│ 🎨  Aparência                  › │   ← nova
│      Escuro                      │
│ ↩️  Voltar para a versão anterior│
└──────────────────────────────────┘
```

Tocar em Aparência abre outra folha por cima (voltar fecha só ela):

```
┌──────────────────────────────────┐
│  ‹  Aparência                 ✕  │
├──────────────────────────────────┤
│  ◉  Escuro                       │
│     Como o app é hoje            │
│  ○  Claro                        │
└──────────────────────────────────┘
```

Escolheu, muda na hora, sem recarregar.

## Como fica por dentro (minhas decisões)

- **Onde guarda:** `localStorage`, chave `empire_tema`, valores `escuro` e `claro`. Mesmo formato das outras preferências de aparelho do app.
  Zero pedido ao servidor, zero linha lida no D1.
- **Quando aplica:** um pedaço curto de script no `__root.tsx`, antes da
  primeira pintura, põe `tema-claro` e tira `dark` **no `<html>` E no `<body>`**
  (medido: mexer só no `<html>` não muda nada). Sem isso a tela pisca escura e clareia.
- **Padrão:** Escuro. Ninguém acorda com o app diferente sem ter pedido.
- **Duas opções, não três** (decisão do dono): Escuro e Claro. A chave aceita um terceiro
  valor para o dia em que o "Automático" entrar.
- **`.tema-claro` ganha os tokens de base que faltam** (`--background`,
  `--foreground`, `--card`, `--popover`, `--muted`, `--muted-foreground`,
  `--border`, `--input`, `--secondary`, `--ring`) e **os que já existem mudam de valor**,
  para a paleta B da seção acima.
- **A versão anterior nunca recebe a classe**, mesmo com o jogador no claro.

## Respostas à leitura de fora (14/12)

Um engenheiro que não viu a conversa leu este desenho e listou o que ainda o faria
adivinhar. As respostas, e o que é decisão minha:

**Quem recebe o tema claro, e quando (o script antes da primeira pintura).** O claro é do
Beta. O script no `__root.tsx` lê do `localStorage` a escolha de versão do jogador (a
mesma que a casca já usa) e **só** aplica `tema-claro` se ele estiver no Beta. Sem
ninguém logado, no primeiro acesso e em qualquer dúvida: **escuro**. Trocar de versão sem
recarregar reaplica a classe nos dois elementos (`<html>` e `<body>`). É o que mantém a
promessa de que a versão anterior nunca fica clara.

**"App inteiro" inclui arquivo compartilhado com a versão anterior?** Inclui. A
restrição nunca foi "não encoste no compartilhado", é "a versão anterior fica idêntica" —
e como ela continua com `dark`, trocar classe crua por token lá é um nada comprovável.
A prova é o `anterior-igual`, **com a lista de rotas ampliada** para cobrir o que a fase
tocar; rota que a substituição toca e o `anterior-igual` não cobre é buraco, e entra na
lista.

**O que o substituidor NÃO pega.** Medido: 29 `style={{...}}` com cor, 60 `rgb()/rgba()`
em TSX, 2 classes `dark:` e **zero** `fill=`/`stroke=` fixo. São 91 pontos, contáveis a
mão, e cada um é decidido na revisão da fase. Regra: **o que não está na tabela de
mapeamento fica como está** e aparece (ou não) na auditoria do claro.

**Tokens com transparência.** Já resolvidos: `--linha`, `--superficie-1` e
`--superficie-2` são literalmente `white 10%`, `white 5%` e `white 10%`. Para os que
faltarem, o token nasce com o mesmo `color-mix` da classe que substitui.

**A auditoria de contraste basta como critério de pronto?** Não sozinha. Ela mede
**texto**, então borda e ícone que somem no claro passariam batido. Esta fase acrescenta
uma checagem automática nova: **contraste de borda e de ícone contra o fundo atrás deles**
(mínimo 3:1, que é o que a WCAG pede para elemento não textual). Pela regra 2 do modo
econômico, isso nasce como script e serve às fases seguintes. As cenas da auditoria também
crescem para cobrir o que a fase tocar.

**Fora da árvore normal.** Entram: `<meta name="theme-color">` (senão a barra do celular
fica escura num app claro), a propriedade `color-scheme` (barra de rolagem e campos
nativos) e a tela de carregamento. Folha e modal com portal herdam, porque a classe está
no `<html>`.

**Onde a escolha aparece.** Só na folha do selo BETA. A versão anterior não tem tema
claro, então não precisa de interruptor — e não ter um lá é o que impede o jogador de
pedir algo que ela não faz.

## O que fica para quem construir

- A tabela completa das 331 classes → token (as 25 maiores já estão medidas
  acima; o resto sai do mesmo levantamento).
- A ordem das telas, se a substituição for em lotes.
- O texto exato das linhas da folha.

## Decisões do dono (14/12)

1. **O claro vale no app inteiro**, não só nas telas que o Beta redesenhou: *"é uma
   mudança de visualização geral mesmo. Então tem que ter coerência com a identidade
   visual e continuar bonito."* (A versão anterior continua escura e idêntica — isso é
   regra do projeto, não escolha desta fase.)
2. **"Automático" (seguir o celular) NÃO entra nesta fase.** Só Escuro e Claro. Dá para
   somar depois sem refazer nada: a chave guardada já aceita um terceiro valor.
3. **Paleta: a B, "violeta frio"** (escolhida vendo as três renderizadas no app).
4. **A linha "Aparência" nasce só para admin.** Ela entra na folha do BETA desde o
   começo da fase, atrás de `useIsAdmin()`, para o dono acompanhar o claro nascendo tela
   a tela e corrigir rumo enquanto é barato. Os jogadores só a veem quando as telas
   estiverem migradas e as duas auditorias (texto e borda/ícone) passarem — tirar o
   `useIsAdmin()` é o último passo da fase.

## A paleta (decidida vendo, em 14/12)

A exigência de "coerência com a identidade" descarta o que estava escrito no `styles.css`:
`#f2f2f7`/`#e5e5ea` é cinza de iOS puro. A identidade do Empire é o **roxo `#957AF8`**
(`--destaque`, a cor do logo), e o escuro de hoje **não é preto neutro** — é
`oklch(0.129 0.042 264.695)`, um quase-preto com matiz violeta. O claro é a inversão
dessa mesma família.

| Token | Claro (novo) | Era |
|---|---|---|
| `--background` | `#f6f5fc` | não existia no claro |
| `--card` / `--popover` / `--folha` | `#ffffff` | não existia no claro |
| `--superficie-1` / `--surface` | `#f1eff9` | `#f2f2f7` |
| `--superficie-2` / `--muted` / `--secondary` | `#e7e3f3` | `#e5e5ea` |
| `--foreground` | `#16131f` | não existia no claro |
| `--texto-secundario` / `--muted-foreground` | `#565068` | `#55555c` |
| `--linha` / `--border` / `--input` | `rgba(36,22,78,.13)` | `rgba(0,0,0,.1)` |
| `--destaque` / `--ring` | `#6c4ce8` | `#6c4ce8` (mantido) |

Os semânticos já escolhidos na fase 4b ficam como estão: `--alta #087a54`,
`--queda #d1323a`, `--ouro #92400e`, `--ao-vivo #d61f35`.

**Contraste medido** (WCAG, 14/12), os 15 pares que importam:

| Par | Contraste | | Par | Contraste |
|---|---:|---|---|---:|
| texto sobre fundo | 16,90 | | secundário sobre superfície 1 | 6,73 |
| texto sobre cartão | 18,31 | | secundário sobre superfície 2 | 6,08 |
| texto sobre superfície 1 | 16,09 | | destaque sobre fundo | 5,05 |
| texto sobre superfície 2 | 14,54 | | destaque sobre cartão | 5,47 |
| secundário sobre fundo | 7,07 | | destaque sobre superfície 1 | 4,81 |
| secundário sobre cartão | 7,66 | | alta / queda / ouro / ao vivo sobre fundo | 4,94 / 4,58 / 6,54 / 4,72 |

**Nenhum reprova AA (4,5:1).** O mais apertado é o destaque sobre superfície 1 (4,81),
que ainda sobra.

