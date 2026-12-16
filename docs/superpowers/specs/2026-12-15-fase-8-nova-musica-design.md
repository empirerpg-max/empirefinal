# Fase 8, entrega 1 — "Nova música" no Beta

Data: 15/12/2026 · Estado: desenho, aguardando o OK do dono
Projeto: `docs/superpowers/projetos/telas-antigas-no-beta.md`

---

## 1. Por que

O dono abriu `/empire-play/gestao?tab=musica` pelo botão **Criar** do Beta e achou a tela
de sempre. Fotografada nos dois temas, ela está pior do que "antiga":

- **No modo claro o título some** — "NOVA MÚSICA" é `text-white` em fundo claro — e todo
  `<select>`/`<input>` fica cinza com texto branco por dentro. São 62 cores cruas em
  `Gestao.tsx`, já registradas em `scripts/navegador/cor-sem-token.json`.
- Isso está no ar para o jogador do Beta hoje, e contraria a regra permanente do projeto
  ("tela nova nasce nos DOIS temas", CLAUDE.md, pedido do dono em 13/12).

É também a tela mais usada da área Criar/Gestão, e o molde das outras duas (vídeo e
álbum) que vêm depois.

## 2. O que esta entrega faz

**Uma tela nova do Beta para `/empire-play/gestao?tab=musica`**, com os mesmos campos, a
mesma ordem e as mesmas regras de jogo da de hoje, vestida com as peças do Beta e
funcionando nos dois temas. A versão anterior continua vendo exatamente a tela de hoje.

### Objetivos

1. O jogador do Beta consegue cadastrar uma música sem encontrar texto invisível nem
   campo ilegível, nos dois temas.
2. Nenhuma regra do jogo muda: os mesmos campos, as mesmas validações, o mesmo payload
   para `POST /api/gestao/musica`, o mesmo duplo aviso antes de publicar.
3. A tela entra nas auditorias automáticas no mesmo commit (cena em `cenas-beta.mjs`),
   para que a próxima fase não precise descobri-la de novo.

### Não-objetivos (ficam para passos seguintes da fase 8)

- O painel de entrada da Gestão (`/empire-play/gestao` sem `?tab=`), as abas vídeo e
  álbum, e as telas de banners/Empire TV. Continuam as de hoje.
- `GestaoPreSave`, `album-antigo`, `PlaylistEditor` e as outras 27 telas do projeto.

### Anti-objetivos (o que faria desta entrega um fracasso mesmo "funcionando")

- Mexer em `Gestao.tsx`. É compartilhado com a versão anterior, que continua no ar.
- Mudar o que o jogo aceita: tirar um campo, trocar a ordem das opções de chart, afrouxar
  uma validação, mudar o payload. A tela é roupa nova no mesmo corpo.
- A versão anterior sair diferente em um pixel que seja.

## 3. Limites que o desenho tem de respeitar

| Limite | Consequência |
|---|---|
| `Gestao.tsx` é do app original e a catraca `original-intocado` só deixa trocar cor por token ali | A tela nova é arquivo novo. Nada de extrair lógica de dentro do arquivo antigo: o que for compartilhado é copiado para o arquivo novo ou já existe em `src/lib/`. |
| A rota `empire-play.gestao.index.tsx` também é do app original | Mexer nela exige **uma exceção escrita** em `original-intocado`, como a que o dono aprovou na fase 7 para `uploadsEditor.ts`. É a decisão dele, e está pedida na seção 7. |
| `anterior-igual` compara `/empire-play/*` byte a byte e por pixel | A versão anterior tem de sair idêntica. O desvio é só um `if` na rota; o ramo anterior renderiza `<Gestao>` como hoje. |
| "Meus Spotlight Banners" (Meu Império) e `AvisoPerfilArtistas` vivem no painel de entrada da Gestão | O painel **não sai** nesta entrega. Ver seção 7, correção 1. |
| Regra permanente dos dois temas | Nenhuma cor crua na tela nova; só tokens. Cena nova nas auditorias no mesmo commit. |
| Regra permanente das barras de abas | Nada de `grid-cols-N` com texto cortado; fileira rolável onde precisar. |

## 4. Caminhos considerados

**(A) Pintar a tela de hoje com tokens.** Trocar as 62 cores cruas de `Gestao.tsx` por
tokens e parar por aí. Resolveria o modo claro em um commit curto.
*Descartado:* é um conserto de cor, não o redesenho que o dono pediu; deixa os `<select>`
nativos e o resto do visual antigo no Beta; e, como `Gestao.tsx` é compartilhado, mudaria
também a aparência da versão anterior — exatamente o que a catraca existe para impedir.

**(B) Tela nova do Beta, com desvio por versão.** Arquivo novo, renderizado só no Beta;
a anterior continua com `Gestao.tsx` intacto. É o padrão que a fase 2+3 usou no Catálogo.
*Escolhido.* Custa mais que (A), mas é o único que entrega o redesenho sem tocar na
versão anterior, e o molde serve para vídeo e álbum depois.

**(C) Tela nova compartilhada pelas duas versões.** Uma tela só, nova, para todo mundo.
*Descartado:* muda a versão anterior, que o dono quer intacta enquanto o Beta não for o
oficial (`docs/superpowers/projetos/aposentar-versao-anterior.md`).

Escolha do dono em 15/12: **(B)**, e dentro dela a primeira entrega é **só "Nova
música"** — fecha num commit verificado e prova o molde antes de repetir duas vezes.

## 5. Como a tela fica

Mesmo endereço, mesmo conteúdo, roupa do Beta. Campo de texto continua campo de texto;
o que vira folha é **escolha** — é onde o `<select>` nativo é pior no celular (o sistema
desenha a lista do jeito dele, sem tema, sem tokens, sem rótulo legível).

```
┌─────────────────────────────────────┐
│ ←   Nova música                     │   cabeçalho do Beta; volta para
├─────────────────────────────────────┤   onde o Criar foi aberto
│ O LANÇAMENTO                        │
│  Artista responsável   Taylor Swift ›│  folha quando há mais de um
│  Título                             │
│  [ Ex: Anti-Hero                   ]│  campo direto
│  Só o nome da música — o artista já │  a mesma ajuda "certo/errado"
│  vem do campo acima.                │
│  Tipo de single        LEAD SINGLE ›│  folha (12 opções)
│  Tipo de música               SOLO ›│  folha (4 opções)
│  Data real de lançamento    definir ›│ opcional (ver correção 1)
├─────────────────────────────────────┤
│ NO CHART                            │
│  ( ) Lançamento novo                │  os 3 cartões de hoje, com
│  ( ) Substituir existente           │  ícone e texto próprios
│  ( ) Vincular comentários           │
│  ⚠ Achamos "Taylor Swift - Anti-    │  aviso de duplicata, igual
│    Hero" no seu catálogo. …         │
│  Foco do lançamento        Global › │  só em "Lançamento novo"
│  Qual música substituir?        … › │  só em substituir/vincular
├─────────────────────────────────────┤
│ QUEM PARTICIPA                      │
│  [ Artista participante #2       ]🗑│  até 5, igual hoje
│  + Adicionar participante           │
├─────────────────────────────────────┤
│ ARQUIVOS                            │
│  [capa]  Escolher capa              │
│  ▓▓▓▓▓▓░░░░ 62%                     │  FaixaEnvio, porcentagem real
│  Link (YouTube / Drive)             │
│  [ Cole o link…                    ]│
│  ou  Enviar arquivo                 │
├─────────────────────────────────────┤
│ EXTRAS                              │
│  Letra (opcional)   [            ]  │
│  Botões do tópico   Shop/Info/Visual│  ExtraMaterialEditor, como hoje
├─────────────────────────────────────┤
│        [ Publicar música ]          │
└─────────────────────────────────────┘
```

Ao tocar em Publicar abre o **duplo aviso de hoje**, agora como `Folha` do Beta: o mesmo
resumo (artista, título final, tipo de single, tipo de música, objetivo no chart, foco,
música referenciada, participantes) e os mesmos dois botões.

### Peças que a tela usa (todas já existem e já são auditadas)

| Peça | Onde | Para quê |
|---|---|---|
| `Grupo`, `LinhaCampo`, `Secao`, `CAMPO_EDITOR`, `AREA_EDITOR`, `BOTAO_PRI`, `Mensagem` | `components/Lancamento/beta/PecasEditor.tsx` | as seções, as linhas "rótulo · valor · ›" e os campos |
| `Folha` (`movimento="beta"`) | `components/Beta/Folha.tsx` | cada escolha e o duplo aviso |
| `FaixaEnvio` + `enviarParaDrive`/`fatia` | `components/Beta/FaixaEnvio.tsx`, `lib/envioComProgresso.ts` | capa e áudio com porcentagem real (fase 7) |
| `FocoSelect`, `ArtistaParticipanteInput`, `ExtraMaterialEditor` | app original, importados sem alteração | foco, participantes e os botões do tópico |
| `useHistoryOverlay` (dentro da `Folha`) | `hooks/useHistoryOverlay.ts` | voltar fecha só a folha de cima |

## 6. Como o desvio funciona

Na rota `src/routes/empire-play.gestao.index.tsx`:

- **Beta, `?tab=musica`, sem `?acao=`** → tela nova.
- **Qualquer outro caso** (versão anterior; Beta sem `tab`; `tab=video`/`album`;
  qualquer `?acao=`) → `<Gestao …/>` exatamente como hoje, com as mesmas props.

O `?acao=` fica de fora de propósito: `editar`, `faixa-album`, `performance`,
`substituir`, `retroativo`, `banners` e `empiretv` abrem modais que moram dentro de
`Gestao.tsx`. Mandá-los para a tela nova quebraria o Criar.

Não usa `DesvioCatalogo`: aquele troca de URL (rota antiga ↔ rota nova). Aqui a URL é a
mesma e só o componente muda, então é um `if` na rota — sem navegação, sem `replace`, sem
risco com camada aberta.

## 7. Correções e decisões que precisam do dono

**Correção 1 — o painel de entrada NÃO sai (eu disse que sairia; estava errado).**
Ao propor, eu disse que no Beta o painel de entrada da Gestão sumiria, porque repete o
menu Criar. Fui conferir e ele carrega duas coisas que o Criar não tem:
`AvisoPerfilArtistas` (aviso dos artistas sem nacionalidade/estilo no perfil) e
`MeusSpotlightBanners` — que é o destino do item **"Meus Spotlight Banners"** do Meu
Império, uma tela do Beta. Tirar o painel deixaria esse item sem destino.
Então nesta entrega o painel fica como está, e redesenhá-lo (com esses dois blocos
preservados) vira um passo próprio da fase 8. **Nada a decidir, é só o aviso da correção.**

**Decisão 1 — a exceção na catraca.** Para o desvio existir, a rota
`empire-play.gestao.index.tsx` precisa de uma entrada em `EXCECOES` de
`scripts/original-intocado.test.ts`, com o motivo escrito, como a que você aprovou na
fase 7. A mudança lá é pequena e cercada: um `if` que só vale no Beta; o ramo da versão
anterior renderiza o mesmo `<Gestao>` com as mesmas props, e o `anterior-igual` prova por
pixel que a anterior não mudou.

**Decisão 2 — "Material antigo" vira campo, não modo.** Hoje a data real de lançamento só
aparece quando o jogador entra pelo quadrado "Material Antigo" do painel. No Beta esse
quadrado não existe (o "Material antigo" do Criar vai para outra rota,
`/empire-play/gestao/album-antigo`, que é a de álbum). Proponho dobrar isso num campo
opcional dentro do próprio formulário — "Data real de lançamento · definir" — em vez de
um modo escolhido antes de entrar. Não se perde nada e deixa de depender do painel.

## 8. O que fica a cargo de quem constrói

- Onde o arquivo mora: `src/components/Gestao/beta/` (pasta nova da área; `Gestao.tsx`
  fica onde está). Nome: `TelaNovaMusica.tsx`, com o estado em
  `useNovaMusica.ts` ao lado, no molde de `useEditorLancamento.ts`.
- Quais escolhas viram folha e quais ficam no corpo da tela, dentro do princípio da
  seção 5 (escolha → folha; texto livre → campo).
- Os textos de ajuda e de erro são os de hoje, palavra por palavra, salvo onde a seção 5
  mostra outro.
- A ordem interna de cada seção, desde que a ordem das seções seja a de hoje.

## 9. Como se prova que ficou certo

Tudo no mesmo commit da tela:

1. `anterior-igual` em `/empire-play/gestao` e `?tab=musica|video|album`, nas duas
   versões — **0 diferenças**, byte a byte e por pixel.
2. Cena nova em `scripts/navegador/cenas-beta.mjs` (`gestao-nova-musica`), que entra
   automaticamente em `tv-beta-auditoria` (contraste de texto nos dois temas),
   `contraste-nao-texto` (borda e ícone no claro) e `tema.mjs`.
3. `cor-sem-token.ts --conferir`: a tela nova entra com **0** cores cruas; o número de
   `Gestao.tsx` não muda (ninguém encostou nele).
4. `unslop-detector`: a tela nova nasce com 0 campo sem rótulo e 0 botão só-ícone sem
   nome — é a dívida que a fase 8 existe para derrubar.
5. Roteiro novo `scripts/navegador/gestao-nova-musica.mjs`: percorre o caminho do
   jogador (Criar › Nova música → preencher → Publicar → o duplo aviso aparece) e
   confere que o payload enviado é igual ao da tela de hoje para a mesma entrada.
6. `bash scripts/catracas.sh` inteiro.
